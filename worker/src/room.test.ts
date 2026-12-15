import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AnonymousRoom, timingSafeEqualString } from './room.js';

const encoder = new TextEncoder();
const NativeResponse = globalThis.Response;

class MockWebSocket {
  readyState = 1;
  peer?: MockWebSocket;
  readonly sent: Array<Record<string, unknown>> = [];
  private attachmentRaw: string | null = null;
  private attachmentBytes = 0;

  serializeAttachment(value: unknown): void {
    const raw = JSON.stringify(value);
    const bytes = encoder.encode(raw).byteLength;
    if (bytes > 2048) {
      throw new Error(`Attachment exceeded Cloudflare 2048-byte limit: ${bytes}`);
    }
    this.attachmentRaw = raw;
    this.attachmentBytes = bytes;
  }

  deserializeAttachment(): unknown {
    return this.attachmentRaw === null ? null : JSON.parse(this.attachmentRaw);
  }

  getAttachmentByteLength(): number {
    return this.attachmentBytes;
  }

  send(payload: string | ArrayBuffer): void {
    if (this.readyState !== 1) throw new Error('WebSocket is not open');
    if (typeof payload === 'string') {
      const parsed = JSON.parse(payload) as Record<string, unknown>;
      this.sent.push(parsed);
    }
  }

  close(): void {
    this.readyState = 3;
    if (this.peer) this.peer.readyState = 3;
  }
}

class MockWebSocketPair {
  0: MockWebSocket;
  1: MockWebSocket;

  constructor() {
    const client = new MockWebSocket();
    const server = new MockWebSocket();
    client.peer = server;
    server.peer = client;
    this[0] = client;
    this[1] = server;
  }
}

class WorkersCompatResponse extends NativeResponse {
  override readonly webSocket: WebSocket | null;
  private readonly customStatus?: number;

  constructor(body?: BodyInit | null, init?: ResponseInit & { webSocket?: WebSocket | null }) {
    if (init?.status === 101) {
      const { status: _ignoredStatus, webSocket: _ws, ...rest } = init;
      super(null, { ...rest, status: 200 });
      this.customStatus = 101;
      this.webSocket = init.webSocket ?? null;
    } else {
      super(body, init);
      this.webSocket = null;
    }
  }

  override get status(): number {
    return this.customStatus ?? super.status;
  }
}

class MockDurableStorage {
  private readonly store = new Map<string, string>();

  async get<T = unknown>(key: string): Promise<T | undefined> {
    const raw = this.store.get(key);
    return raw === undefined ? undefined : (JSON.parse(raw) as T);
  }

  async put<T>(key: string, value: T): Promise<void> {
    this.store.set(key, JSON.stringify(value));
  }

  async delete(keyOrKeys: string | string[]): Promise<boolean | number> {
    if (Array.isArray(keyOrKeys)) {
      let deleted = 0;
      for (const key of keyOrKeys) {
        if (this.store.delete(key)) deleted++;
      }
      return deleted;
    }
    return this.store.delete(keyOrKeys);
  }

  async deleteAll(): Promise<void> {
    this.store.clear();
  }

  async list<T = unknown>(options?: { prefix?: string }): Promise<Map<string, T>> {
    const result = new Map<string, T>();
    for (const [key, raw] of this.store.entries()) {
      if (!options?.prefix || key.startsWith(options.prefix)) {
        result.set(key, JSON.parse(raw) as T);
      }
    }
    return result;
  }

  size(): number {
    return this.store.size;
  }
}

class MockRoomContext {
  readonly storage = new MockDurableStorage();
  readonly sockets: MockWebSocket[] = [];
  private gate: Promise<unknown> = Promise.resolve();

  readonly id = {
    name: 'ROOM01',
    toString: () => 'ROOM01',
    equals: () => false,
  };

  acceptWebSocket(ws: WebSocket): void {
    this.sockets.push(ws as unknown as MockWebSocket);
  }

  getWebSockets(): WebSocket[] {
    return [...this.sockets] as unknown as WebSocket[];
  }

  setWebSocketAutoResponse(): void {}

  blockConcurrencyWhile<T>(callback: () => Promise<T>): Promise<T> {
    const next = this.gate.then(callback);
    this.gate = next.catch(() => {});
    return next;
  }

  asState(): DurableObjectState {
    return this as unknown as DurableObjectState;
  }
}

async function joinPlayer(room: AnonymousRoom, ctx: MockRoomContext) {
  const socketIndex = ctx.sockets.length;
  const response = await room.fetch(
    new Request('https://room.internal/ws', { headers: { Upgrade: 'websocket' } }),
  );
  expect(response.status).toBe(101);
  const serverSocket = ctx.sockets[socketIndex]!;
  const welcome = serverSocket.sent.find(msg => msg.type === 'welcome')!;
  expect(welcome).toBeDefined();
  return {
    socket: serverSocket,
    ws: serverSocket as unknown as WebSocket,
    id: String(welcome.id),
    name: String(welcome.name),
    aiKey: String(welcome.aiKey),
    welcome,
  };
}

describe('AnonymousRoom Hibernation 与联机安全', () => {
  beforeAll(() => {
    (globalThis as Record<string, unknown>).WebSocketPair = MockWebSocketPair;
    globalThis.Response = WorkersCompatResponse as unknown as typeof Response;
  });

  afterAll(() => {
    delete (globalThis as Record<string, unknown>).WebSocketPair;
    globalThis.Response = NativeResponse;
  });

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-14T05:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('常量时间字符串比对精确区分合法密钥与不同长度密钥', () => {
    expect(timingSafeEqualString('abcdef012345', 'abcdef012345')).toBe(true);
    expect(timingSafeEqualString('abcdef012345', 'abcdef012346')).toBe(false);
    expect(timingSafeEqualString('abcdef012345', 'abcdef')).toBe(false);
    expect(timingSafeEqualString('', '')).toBe(false);
  });

  it('单名玩家生成满 24 个创造物 + 20 个 pending + lastAiReport 时 Attachment 始终 < 256B，且 Hibernation 重启 100% 恢复', async () => {
    const ctx = new MockRoomContext();
    const room = new AnonymousRoom(ctx.asState());
    const p1 = await joinPlayer(room, ctx);

    expect(p1.socket.getAttachmentByteLength()).toBeGreaterThan(0);
    expect(p1.socket.getAttachmentByteLength()).toBeLessThan(256);

    const kinds = ['tank', 'turret', 'drone', 'wall', 'crate', 'custom'] as const;
    for (let i = 0; i < 24; i++) {
      if (i === 15) vi.advanceTimersByTime(1_100);
      await room.webSocketMessage(
        p1.ws,
        JSON.stringify({
          type: 'entity_spawn',
          entity: {
            id: `${p1.id}-${kinds[i % kinds.length]}-${i}`,
            kind: kinds[i % kinds.length],
            p: [i * 2, 1, -i],
            yaw: 0.5,
            hp: 500,
            maxHp: 600,
            size: [2, 2, 2],
            damage: 45,
          },
        }),
      );
    }

    // 第 25 个造物超出上限，应被拒绝
    await room.webSocketMessage(
      p1.ws,
      JSON.stringify({
        type: 'entity_spawn',
        entity: { id: `${p1.id}-tank-overflow`, kind: 'tank', p: [0, 0, 0] },
      }),
    );

    // 先下发 1 条 AI 命令并回传完整 lastAiReport，随后再堆积满额 20 条 pending 命令
    let resolvedRequestId = '';
    for (let i = 0; i < 21; i++) {
      vi.advanceTimersByTime(800);
      const res = await room.fetch(
        new Request('https://room.internal/ai', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${p1.aiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ command: `spawn tank ${(i % 4) + 1}` }),
        }),
      );
      expect(res.status).toBe(202);
      const payload = (await res.json()) as { requestId: string };
      if (i === 1) resolvedRequestId = payload.requestId;
    }

    vi.advanceTimersByTime(1_100);
    await room.webSocketMessage(
      p1.ws,
      JSON.stringify({
        type: 'ai_result',
        requestId: resolvedRequestId,
        kills: 4,
        report: {
          weapon: 'sniper',
          credits: 12800,
          grenades: 3,
          gameState: 'playing',
          kills: 19,
          output: 'O'.repeat(500),
          error: 'E'.repeat(300),
          cheats: { god: true, ammo: true, onehit: false },
        },
      }),
    );
    // 再补发 1 条使 pending 严格维持满额 20 条
    vi.advanceTimersByTime(800);
    const topupRes = await room.fetch(
      new Request('https://room.internal/ai', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${p1.aiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ command: 'god on' }),
      }),
    );
    expect(topupRes.status).toBe(202);
    await room.webSocketMessage(p1.ws, JSON.stringify({ type: 'kill' }));

    // 核心断言：无论创造物、pending、report 多大，Attachment 始终小于 256 Bytes
    expect(p1.socket.getAttachmentByteLength()).toBeLessThan(256);

    // 注入一条无活跃连接的孤儿 storage 记录，模拟历史残留后触发 Hibernation 唤醒重建实例
    await ctx.storage.put('player:orphan99', { id: 'orphan99', name: '残留分身' });
    expect(await ctx.storage.get('player:orphan99')).toBeDefined();

    const awakenedRoom = new AnonymousRoom(ctx.asState());

    // 验证身份、aiKey、战绩与 lastAiReport 100% 恢复
    const aiStatus = await awakenedRoom.fetch(
      new Request('https://room.internal/ai', {
        headers: { Authorization: `Bearer ${p1.aiKey}` },
      }),
    );
    expect(aiStatus.status).toBe(200);
    const statusJson = (await aiStatus.json()) as {
      ok: boolean;
      player: { id: string; name: string; kills: number; aiKills: number; aiCommands: number; aiScore: number };
      report: { weapon: string; output: string; cheats: { god: boolean } };
    };
    expect(statusJson.ok).toBe(true);
    expect(statusJson.player).toMatchObject({
      id: p1.id,
      name: p1.name,
      kills: 1,
      aiKills: 4,
      aiCommands: 1,
      aiScore: 405,
    });
    expect(statusJson.report.weapon).toBe('sniper');
    expect(statusJson.report.output).toHaveLength(500);
    expect(statusJson.report.cheats.god).toBe(true);

    // 孤儿 storage key 已在 blockConcurrencyWhile 阶段被自动清理
    expect(await ctx.storage.get('player:orphan99')).toBeUndefined();

    // 新玩家加入唤醒后的房间，验证全部 24 个创造物完整恢复下发
    const p2 = await joinPlayer(awakenedRoom, ctx);
    const restoredEntities = p2.welcome.entities as Array<{ id: string }>;
    expect(restoredEntities).toHaveLength(24);
  });

  it('精确执行 40 条/秒入站总速率限制与 35ms action 动作冷却', async () => {
    const ctx = new MockRoomContext();
    const room = new AnonymousRoom(ctx.asState());
    const p1 = await joinPlayer(room, ctx);
    const p2 = await joinPlayer(room, ctx);

    p1.socket.sent.length = 0;
    p2.socket.sent.length = 0;

    // 同一秒内连发 45 条 ping，前 40 条返回 pong，第 41–45 条被精确丢弃
    for (let i = 0; i < 45; i++) {
      await room.webSocketMessage(p1.ws, JSON.stringify({ type: 'ping', sent: i }));
    }
    const pongs = p1.socket.sent.filter(msg => msg.type === 'pong');
    expect(pongs).toHaveLength(40);
    expect(pongs[39]?.sent).toBe(39);

    // 推进 1 秒重置速率窗口，验证 35ms 内连发 action 被冷却拦截
    vi.advanceTimersByTime(1_000);
    const validAction = { kind: 'shoot', p: [0, 1.5, 0], d: [0, 0, -1], weapon: 'rifle' };

    await room.webSocketMessage(p1.ws, JSON.stringify({ type: 'action', action: validAction }));
    vi.advanceTimersByTime(10); // < 35ms，应被冷却拦截
    await room.webSocketMessage(p1.ws, JSON.stringify({ type: 'action', action: validAction }));
    vi.advanceTimersByTime(30); // 距首条 40ms >= 35ms，应放行
    await room.webSocketMessage(p1.ws, JSON.stringify({ type: 'action', action: validAction }));

    const receivedActions = p2.socket.sent.filter(msg => msg.type === 'action');
    expect(receivedActions).toHaveLength(2);

    // 推进 1 秒后连发 40 条 action，第 41 条即使是 ping 也因总速率耗尽被丢弃
    vi.advanceTimersByTime(1_000);
    p1.socket.sent.length = 0;
    for (let i = 0; i < 40; i++) {
      await room.webSocketMessage(p1.ws, JSON.stringify({ type: 'action', action: validAction }));
    }
    await room.webSocketMessage(p1.ws, JSON.stringify({ type: 'ping', sent: 999 }));
    expect(p1.socket.sent.filter(msg => msg.type === 'pong')).toHaveLength(0);
  });

  it('将 24 个造物的 entity_states 合并为单条广播，杜绝广播风暴', async () => {
    const ctx = new MockRoomContext();
    const room = new AnonymousRoom(ctx.asState());
    const p1 = await joinPlayer(room, ctx);
    const p2 = await joinPlayer(room, ctx);

    const ids: string[] = [];
    for (let i = 0; i < 24; i++) {
      const id = `${p1.id}-tank-${i}`;
      ids.push(id);
      await room.webSocketMessage(
        p1.ws,
        JSON.stringify({ type: 'entity_spawn', entity: { id, kind: 'tank', p: [0, 0, 0] } }),
      );
    }

    vi.advanceTimersByTime(1_100);
    p2.socket.sent.length = 0;

    await room.webSocketMessage(
      p1.ws,
      JSON.stringify({
        type: 'entity_states',
        states: ids.map((id, idx) => ({ id, p: [idx, 0, -idx], yaw: 1.2, hp: 480 })),
      }),
    );

    const batchMessages = p2.socket.sent.filter(msg => msg.type === 'entity_states');
    const singleMessages = p2.socket.sent.filter(msg => msg.type === 'entity_state');
    expect(batchMessages).toHaveLength(1);
    expect((batchMessages[0]?.states as unknown[]).length).toBe(24);
    expect(singleMessages).toHaveLength(0);
  });

  it('拦截无 AI 上下文的 ai_score 刷榜、限制 kill 冷却并钳制 entity_hit 单次伤害 <= 500', async () => {
    const ctx = new MockRoomContext();
    const room = new AnonymousRoom(ctx.asState());
    const p1 = await joinPlayer(room, ctx);
    const p2 = await joinPlayer(room, ctx);

    // 未经服务端下发 AI 命令时客户端直接伪造 ai_score，得分必须保持为 0
    await room.webSocketMessage(p1.ws, JSON.stringify({ type: 'ai_score', kills: 10 }));
    const checkBefore = await room.fetch(
      new Request('https://room.internal/ai', { headers: { Authorization: `Bearer ${p1.aiKey}` } }),
    );
    expect(((await checkBefore.json()) as { player: { aiScore: number } }).player.aiScore).toBe(0);

    // 经服务端合法下发 AI 命令后，ai_score 受单次上限（<=3）和 250ms 冷却保护
    const cmdRes = await room.fetch(
      new Request('https://room.internal/ai', {
        method: 'POST',
        headers: { Authorization: `Bearer ${p1.aiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: 'spawn tank' }),
      }),
    );
    expect(cmdRes.status).toBe(202);

    await room.webSocketMessage(p1.ws, JSON.stringify({ type: 'ai_score', kills: 10 }));
    vi.advanceTimersByTime(50); // < 250ms 冷却中
    await room.webSocketMessage(p1.ws, JSON.stringify({ type: 'ai_score', kills: 2 }));

    const checkAfter = await room.fetch(
      new Request('https://room.internal/ai', { headers: { Authorization: `Bearer ${p1.aiKey}` } }),
    );
    expect(((await checkAfter.json()) as { player: { aiScore: number } }).player.aiScore).toBe(300);

    // kill 冷却限制
    await room.webSocketMessage(p1.ws, JSON.stringify({ type: 'kill' }));
    vi.advanceTimersByTime(50);
    await room.webSocketMessage(p1.ws, JSON.stringify({ type: 'kill' }));
    vi.advanceTimersByTime(300);
    await room.webSocketMessage(p1.ws, JSON.stringify({ type: 'kill' }));
    const checkKills = await room.fetch(
      new Request('https://room.internal/ai', { headers: { Authorization: `Bearer ${p1.aiKey}` } }),
    );
    expect(((await checkKills.json()) as { player: { kills: number } }).player.kills).toBe(2);

    // entity_hit 单次伤害上限 <= 500 + 50ms 冷却限制
    const entityId = `${p1.id}-wall-1`;
    await room.webSocketMessage(
      p1.ws,
      JSON.stringify({ type: 'entity_spawn', entity: { id: entityId, kind: 'wall', hp: 800, maxHp: 800 } }),
    );
    p1.socket.sent.length = 0;

    await room.webSocketMessage(p2.ws, JSON.stringify({ type: 'entity_hit', id: entityId, damage: 100000 }));
    vi.advanceTimersByTime(10); // < 50ms 冷却内连发
    await room.webSocketMessage(p2.ws, JSON.stringify({ type: 'entity_hit', id: entityId, damage: 500 }));

    const hits = p1.socket.sent.filter(msg => msg.type === 'entity_hit');
    expect(hits).toHaveLength(1);
    expect(hits[0]?.damage).toBe(500);
  });

  it('玩家断线关闭后广播不含僵尸分身，且 storage 精确清理不残留', async () => {
    const ctx = new MockRoomContext();
    const room = new AnonymousRoom(ctx.asState());
    const p1 = await joinPlayer(room, ctx);
    const p2 = await joinPlayer(room, ctx);

    expect(ctx.storage.size()).toBe(2);
    p2.socket.sent.length = 0;

    // 模拟 Cloudflare webSocketClose 触发瞬间：p1 仍在 ctx.getWebSockets() 中且尚未被 close()
    await room.webSocketClose(p1.ws, 1000, 'bye');

    const leaveMsg = p2.socket.sent.find(msg => msg.type === 'leave');
    const playersMsg = p2.socket.sent.find(msg => msg.type === 'players') as
      | { players: Array<{ id: string }>; leaderboard: Array<{ id: string }> }
      | undefined;

    expect(leaveMsg?.id).toBe(p1.id);
    expect(playersMsg).toBeDefined();
    expect(playersMsg!.players.map(player => player.id)).toEqual([p2.id]);
    expect(playersMsg!.leaderboard.map(player => player.id)).toEqual([p2.id]);

    // p1 存储已删除，p2 存储仍保留
    expect(await ctx.storage.get(`player:${p1.id}`)).toBeUndefined();
    expect(await ctx.storage.get(`player:${p2.id}`)).toBeDefined();

    // 最后一名玩家断开后，全房 storage 清零
    await room.webSocketClose(p2.ws, 1000, 'last leave');
    expect(ctx.storage.size()).toBe(0);
  });
});
