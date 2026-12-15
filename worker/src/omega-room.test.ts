import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { OmegaRoom } from './omega-room.js';
import {
  OMEGA_COLORS,
  type OmegaAttachment,
  type OmegaPlayer,
  type OmegaRide,
  type OmegaStats,
} from './omega-protocol.js';

const encoder = new TextEncoder();
const NativeResponse = globalThis.Response;

class MockWebSocket {
  readyState = 1;
  peer?: MockWebSocket;
  readonly sent: Array<Record<string, unknown>> = [];
  closedWith?: { code?: number; reason?: string };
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
      this.sent.push(JSON.parse(payload) as Record<string, unknown>);
    }
  }

  close(code?: number, reason?: string): void {
    this.closedWith = { code, reason };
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
  readonly id: { name: string; toString: () => string; equals: () => boolean };

  constructor(name = 'omega:ABCD') {
    this.id = {
      name,
      toString: () => name,
      equals: () => false,
    };
  }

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

interface WelcomeMessage extends Record<string, unknown> {
  t: 'welcome';
  code: string;
  max: number;
  you: { id: string; name: string; color: string; slot: number; char: string };
  players: Array<Record<string, unknown>>;
  stats: OmegaStats;
}

interface JoinedPlayer {
  socket: MockWebSocket;
  ws: WebSocket;
  welcome: WelcomeMessage;
  you: WelcomeMessage['you'];
  id: string;
  name: string;
  color: string;
  slot: number;
  char: string;
}

function createRoom(name = 'omega:ABCD'): { ctx: MockRoomContext; room: OmegaRoom } {
  const ctx = new MockRoomContext(name);
  const room = new OmegaRoom(ctx.asState());
  return { ctx, room };
}

async function openSocket(
  room: OmegaRoom,
  ctx: MockRoomContext,
): Promise<{ response: Response; socket?: MockWebSocket; ws?: WebSocket }> {
  const socketIndex = ctx.sockets.length;
  const code = ctx.id.name.startsWith('omega:') ? ctx.id.name.slice('omega:'.length) : 'ABCD';
  const response = await room.fetch(
    new Request(`https://omega.internal/ws?code=${code}`, { headers: { Upgrade: 'websocket' } }),
  );
  if (response.status !== 101) return { response };
  const socket = ctx.sockets[socketIndex];
  if (!socket) throw new Error('server socket was not accepted');
  return { response, socket, ws: socket as unknown as WebSocket };
}

async function openRaw(room: OmegaRoom, ctx: MockRoomContext): Promise<{ socket: MockWebSocket; ws: WebSocket }> {
  const opened = await openSocket(room, ctx);
  expect(opened.response.status).toBe(101);
  return { socket: opened.socket!, ws: opened.ws! };
}

async function joinPlayer(
  room: OmegaRoom,
  ctx: MockRoomContext,
  options: { name?: string; char?: string } = {},
): Promise<JoinedPlayer> {
  const opened = await openSocket(room, ctx);
  expect(opened.response.status).toBe(101);
  const socket = opened.socket!;
  const ws = opened.ws!;
  const hello: Record<string, unknown> = { t: 'hello' };
  if (options.name !== undefined) hello.name = options.name;
  if (options.char !== undefined) hello.char = options.char;
  await room.webSocketMessage(ws, JSON.stringify(hello));
  const welcome = socket.sent.find(message => message.t === 'welcome') as WelcomeMessage | undefined;
  expect(welcome).toBeDefined();
  const you = welcome!.you;
  return {
    socket,
    ws,
    welcome: welcome!,
    you,
    id: you.id,
    name: you.name,
    color: you.color,
    slot: you.slot,
    char: you.char,
  };
}

async function sendMessage(
  room: OmegaRoom,
  ws: WebSocket,
  payload: Record<string, unknown> | string,
): Promise<void> {
  await room.webSocketMessage(ws, typeof payload === 'string' ? payload : JSON.stringify(payload));
}

function playerIds(players: Array<Record<string, unknown>>): unknown[] {
  return players.map(player => player.id);
}

describe('OmegaRoom 匿名协同联机（Hibernation Durable Object）', () => {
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

  it('首条 hello 后回 welcome：默认星名/char/槽位/8 色/附件轻量；join 只发他人；名字清洗去重', async () => {
    const { ctx, room } = createRoom();

    // 首条 hello 之前不发送任何消息
    const p1 = await joinPlayer(room, ctx);
    expect(p1.welcome).toMatchObject({ t: 'welcome', code: 'ABCD', max: 8 });
    expect(p1.id).toMatch(/^[0-9a-f]{8}$/);
    expect(p1.name).toMatch(/^星旅-[0-9A-Z]{2}$/);
    expect(Array.from(p1.name).length).toBeLessThanOrEqual(12);
    expect(p1.you).toEqual({ id: p1.id, name: p1.name, color: OMEGA_COLORS[0], slot: 0, char: 'tihu' });
    expect(p1.welcome.stats).toEqual({ gates: 0, orbs: 0, resonance: 0, level: 1 });
    expect(p1.welcome.players).toEqual([
      { id: p1.id, name: p1.name, color: OMEGA_COLORS[0], slot: 0, char: 'tihu' },
    ]);
    // 自己只收到 welcome，不收到自己的 join
    expect(p1.socket.sent.map(message => message.t)).toEqual(['welcome']);

    // attachment 轻量且包含恢复所需身份
    expect(p1.socket.deserializeAttachment()).toEqual({
      id: p1.id,
      name: p1.name,
      color: p1.color,
      slot: 0,
      char: 'tihu',
      joined: true,
    });
    expect(p1.socket.getAttachmentByteLength()).toBeGreaterThan(0);
    expect(p1.socket.getAttachmentByteLength()).toBeLessThan(256);

    // 未 hello 的 socket：占槽位但不参与广播
    const raw = await openRaw(room, ctx);
    expect(raw.socket.sent).toHaveLength(0);
    expect((raw.socket.deserializeAttachment() as OmegaAttachment)).toMatchObject({
      slot: 1,
      color: OMEGA_COLORS[1],
      joined: false,
      name: '',
    });

    // 自定义名字：去控制字符/trim/char 清洗
    const p2 = await joinPlayer(room, ctx, { name: '  小\u0000明\u0007  ', char: 'DeepSeek' });
    expect(p2.name).toBe('小明');
    expect(p2.char).toBe('deepseek');
    expect(p2.slot).toBe(2);
    expect(p2.color).toBe(OMEGA_COLORS[2]);
    expect(p2.you).toEqual({ id: p2.id, name: '小明', color: OMEGA_COLORS[2], slot: 2, char: 'deepseek' });
    expect(playerIds(p2.welcome.players)).toEqual([p1.id, p2.id]); // 不含未 hello 的 raw
    expect(p1.socket.sent).toContainEqual({
      t: 'join',
      player: { id: p2.id, name: '小明', color: OMEGA_COLORS[2], slot: 2, char: 'deepseek' },
    });
    // p2 只收到 welcome（不收到自己的 join）
    expect(p2.socket.sent.map(message => message.t)).toEqual(['welcome']);
    expect(raw.socket.sent).toHaveLength(0);

    // 重名去重（大小写不敏感），主名保持原大小写
    const p3 = await joinPlayer(room, ctx, { name: '小明' });
    const p4 = await joinPlayer(room, ctx, { name: 'Alice' });
    const p5 = await joinPlayer(room, ctx, { name: 'alice' });
    const p6 = await joinPlayer(room, ctx, { name: 'x'.repeat(20) });
    const p7 = await joinPlayer(room, ctx, { name: '一二三四五六七八九十甲乙丙丁' });
    expect(p3.name).toBe('小明2');
    expect(p4.name).toBe('Alice');
    expect(p5.name).toBe('alice2');
    expect(p6.name).toBe('x'.repeat(12));
    expect(p7.name).toBe('一二三四五六七八九十甲乙');
    expect(Array.from(p7.name)).toHaveLength(12);
    expect([p1, p2, p3, p4, p5, p6, p7].every(player => player.char === 'tihu' || player.char === 'deepseek')).toBe(true);
    expect(p3.char).toBe('tihu');

    // 槽位/颜色一一对应；名字在房间内唯一（大小写不敏感）
    const joined = [p1, p2, p3, p4, p5, p6, p7];
    expect(new Set(joined.map(player => player.slot)).size).toBe(joined.length);
    expect(new Set(joined.map(player => player.name.toLowerCase())).size).toBe(joined.length);
    for (const player of joined) {
      expect(player.color).toBe(OMEGA_COLORS[player.slot]);
      expect(Array.from(player.name).length).toBeLessThanOrEqual(12);
    }
    expect(p1.socket.sent.filter(message => message.t === 'join')).toHaveLength(6);

    // 重复 hello 忽略：不改名、不广播、不重复 welcome
    p1.socket.sent.length = 0;
    p2.socket.sent.length = 0;
    await sendMessage(room, p2.ws, { t: 'hello', name: 'HACK', char: 'kimi' });
    expect(p1.socket.sent).toHaveLength(0);
    expect(p2.socket.sent).toHaveLength(0);
    expect((p2.socket.deserializeAttachment() as OmegaAttachment)).toMatchObject({
      name: '小明',
      char: 'deepseek',
      joined: true,
    });

    // 未 hello 的 raw 关闭：不广播 leave；释放槽位后新玩家复用 slot 1 与 palette[1]
    p1.socket.sent.length = 0;
    await room.webSocketClose(raw.ws, 1000, 'bye');
    expect(p1.socket.sent).toHaveLength(0);
    const p8 = await joinPlayer(room, ctx, { name: '😀'.repeat(13) });
    expect(p8.slot).toBe(1);
    expect(p8.color).toBe(OMEGA_COLORS[1]);
    expect(Array.from(p8.name)).toHaveLength(12);
    expect(p1.socket.sent).toContainEqual({
      t: 'join',
      player: { id: p8.id, name: '😀'.repeat(12), color: OMEGA_COLORS[1], slot: 1, char: 'tihu' },
    });
  });

  it('最多 8 人：第 9 个连接返回 409 且不创建 socket；离开后释放名额并复用槽位/颜色', async () => {
    const { ctx, room } = createRoom();
    const players: JoinedPlayer[] = [];
    for (let index = 0; index < 8; index++) {
      players.push(await joinPlayer(room, ctx, { name: `rider-${index}` }));
    }
    expect(players.map(player => player.slot)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(players.map(player => player.color)).toEqual([...OMEGA_COLORS]);

    const socketCount = ctx.sockets.length;
    const full = await openSocket(room, ctx);
    expect(full.response.status).toBe(409);
    expect(await full.response.json()).toEqual({ error: 'Room full', code: 'ROOM_FULL', maxPlayers: 8 });
    expect(full.socket).toBeUndefined();
    expect(ctx.sockets.length).toBe(socketCount);

    // 关闭 slot 2 的玩家：其他人收到 leave；新玩家复用 slot 2 / palette[2]
    const leaving = players[2]!;
    const observer = players[0]!;
    observer.socket.sent.length = 0;
    await room.webSocketClose(leaving.ws, 1000, 'bye');
    expect(observer.socket.sent).toEqual([{ t: 'leave', id: leaving.id }]);

    const ninth = await joinPlayer(room, ctx, { name: 'ninth' });
    expect(ninth.slot).toBe(2);
    expect(ninth.color).toBe(OMEGA_COLORS[2]);
    expect(ninth.id).not.toBe(leaving.id);
    expect(playerIds(ninth.welcome.players)).toEqual([
      players[0]!.id,
      players[1]!.id,
      ninth.id,
      players[3]!.id,
      players[4]!.id,
      players[5]!.id,
      players[6]!.id,
      players[7]!.id,
    ]);
    expect(observer.socket.sent).toContainEqual({
      t: 'join',
      player: { id: ninth.id, name: 'ninth', color: OMEGA_COLORS[2], slot: 2, char: 'tihu' },
    });

    // 再次满员
    const fullAgain = await openSocket(room, ctx);
    expect(fullAgain.response.status).toBe(409);
  });

  it('未 hello 的连接同样计入 8 人上限（防止绕过）', async () => {
    const { ctx, room } = createRoom();
    for (let index = 0; index < 7; index++) {
      await joinPlayer(room, ctx, { name: `rider-${index}` });
    }
    const raw = await openRaw(room, ctx);
    const full = await openSocket(room, ctx);
    expect(full.response.status).toBe(409);

    await sendMessage(room, raw.ws, { t: 'hello', name: 'late' });
    expect(raw.socket.sent.find(message => message.t === 'welcome')).toBeDefined();

    await room.webSocketClose(raw.ws, 1000);
    const replacement = await joinPlayer(room, ctx, { name: 'replacement' });
    expect(replacement.slot).toBe(7);
  });

  it('ride 只广播给其他已 hello 玩家，字段白名单夹取、未知字段丢弃、畸形消息忽略', async () => {
    const { ctx, room } = createRoom();
    const p1 = await joinPlayer(room, ctx, { name: 'p1' });
    const p2 = await joinPlayer(room, ctx, { name: 'p2' });
    const raw = await openRaw(room, ctx);
    p1.socket.sent.length = 0;
    p2.socket.sent.length = 0;

    await sendMessage(room, p1.ws, {
      t: 'ride',
      s: 99_999,
      lat: -99,
      speed: 999,
      lean: 9,
      boosting: true,
      score: 1e12,
      combo: 99,
      lap: 9_999,
      sector: 9,
      id: 'spoof',
      name: 'evil',
      extra: { nested: true },
    });
    expect(p2.socket.sent).toEqual([{
      t: 'ride',
      id: p1.id,
      s: 3_200,
      lat: -4,
      speed: 60,
      lean: 0.5,
      boosting: true,
      score: 9_999_999,
      combo: 8,
      lap: 999,
      sector: 3,
    }]);
    expect(p1.socket.sent).toHaveLength(0); // 不回发自己
    expect(raw.socket.sent).toHaveLength(0); // 未 hello 不接收
    expect(p2.socket.sent[0]).not.toHaveProperty('name');
    expect(p2.socket.sent[0]).not.toHaveProperty('extra');

    // 下界夹取
    p1.socket.sent.length = 0;
    p2.socket.sent.length = 0;
    await sendMessage(room, p2.ws, {
      t: 'ride',
      s: -50,
      lat: -99,
      speed: -5,
      lean: -9,
      boosting: false,
      score: -100,
      combo: 0,
      lap: 0,
      sector: -2,
    });
    expect(p1.socket.sent).toEqual([{
      t: 'ride',
      id: p2.id,
      s: 0,
      lat: -4,
      speed: 0,
      lean: -0.5,
      boosting: false,
      score: 0,
      combo: 1,
      lap: 1,
      sector: 0,
    }]);

    // 畸形 ride：缺位置 / 非数字位置 / 未知类型 → 不广播、不崩
    p1.socket.sent.length = 0;
    p2.socket.sent.length = 0;
    for (const bad of [
      { t: 'ride' },
      { t: 'ride', lat: 1 },
      { t: 'ride', s: 1 },
      { t: 'ride', s: 'bad', lat: 1 },
      { t: 'ride', s: null, lat: 1 },
      { t: 'ride', s: 1, lat: 'two' },
      { t: 'teleport', s: 1, lat: 1 },
    ]) {
      await sendMessage(room, p1.ws, bad);
    }
    expect(p2.socket.sent).toHaveLength(0);

    // 只带位置：其余字段用默认值
    await sendMessage(room, p1.ws, { t: 'ride', s: 100, lat: 2 });
    expect(p2.socket.sent).toEqual([{
      t: 'ride',
      id: p1.id,
      s: 100,
      lat: 2,
      speed: 0,
      lean: 0,
      boosting: false,
      score: 0,
      combo: 1,
      lap: 1,
      sector: 0,
    }]);

    // 畸形可选字段逐项回落默认；boosting 仅严格 true
    p2.socket.sent.length = 0;
    await sendMessage(room, p1.ws, {
      t: 'ride',
      s: 100.5,
      lat: 2,
      speed: 'fast',
      lean: null,
      boosting: 'yes',
      score: 'x',
      combo: null,
      lap: '3',
      sector: 99,
      extra: 'ignored',
    });
    expect(p2.socket.sent).toEqual([{
      t: 'ride',
      id: p1.id,
      s: 100.5,
      lat: 2,
      speed: 0,
      lean: 0,
      boosting: false,
      score: 0,
      combo: 1,
      lap: 1,
      sector: 3,
    }]);

    // 新玩家加入：welcome.players 带上已在场玩家的最新 ride 状态（可缺省）
    p1.socket.sent.length = 0;
    p2.socket.sent.length = 0;
    raw.socket.sent.length = 0;
    await sendMessage(room, raw.ws, { t: 'hello', name: 'p3' });
    const p3Welcome = raw.socket.sent.find(message => message.t === 'welcome') as WelcomeMessage;
    expect(p3Welcome).toBeDefined();
    const p3 = p3Welcome.you;
    expect(playerIds(p3Welcome.players)).toEqual([p1.id, p2.id, p3.id]);
    expect(p3Welcome.players[0]).toEqual({
      id: p1.id,
      name: 'p1',
      color: p1.color,
      slot: 0,
      char: 'tihu',
      s: 100.5,
      lat: 2,
      speed: 0,
      lean: 0,
      boosting: false,
      score: 0,
      combo: 1,
      lap: 1,
      sector: 3,
    });
    expect(p3Welcome.players[1]).toEqual({
      id: p2.id,
      name: 'p2',
      color: p2.color,
      slot: 1,
      char: 'tihu',
      s: 0,
      lat: -4,
      speed: 0,
      lean: -0.5,
      boosting: false,
      score: 0,
      combo: 1,
      lap: 1,
      sector: 0,
    });
    expect(p3Welcome.players[2]).toEqual({
      id: p3.id,
      name: 'p3',
      color: OMEGA_COLORS[2],
      slot: 2,
      char: 'tihu',
    });
    expect(p1.socket.sent).toContainEqual({
      t: 'join',
      player: { id: p3.id, name: 'p3', color: OMEGA_COLORS[2], slot: 2, char: 'tihu' },
    });
    expect(p2.socket.sent).toContainEqual({
      t: 'join',
      player: { id: p3.id, name: 'p3', color: OMEGA_COLORS[2], slot: 2, char: 'tihu' },
    });
  });

  it('event 累计 gates/orbs/resonance，≥100 升级（Lv.1 起），stats 广播给所有人并持久化', async () => {
    const { ctx, room } = createRoom();
    const p1 = await joinPlayer(room, ctx, { name: 'p1' });
    const p2 = await joinPlayer(room, ctx, { name: 'p2' });
    const raw = await openRaw(room, ctx);
    p1.socket.sent.length = 0;
    p2.socket.sent.length = 0;

    // 未 hello 的 event 被忽略，只有发送者收到 BAD_HELLO
    await sendMessage(room, raw.ws, { t: 'event', kind: 'orb' });
    expect(raw.socket.sent).toEqual([{ t: 'error', code: 'BAD_HELLO', message: 'Send hello first' }]);
    expect(p1.socket.sent).toHaveLength(0);
    expect(p2.socket.sent).toHaveLength(0);
    raw.socket.sent.length = 0;

    const expectStats = (
      stats: OmegaStats,
      evt: { kind: 'gate' | 'orb'; q: 0 | 1 | 2; by: string; resonance: boolean; level: number },
    ): void => {
      const expected = { t: 'stats', stats, evt };
      expect(p1.socket.sent.at(-1)).toEqual(expected);
      expect(p2.socket.sent.at(-1)).toEqual(expected);
    };

    await sendMessage(room, p1.ws, { t: 'event', kind: 'gate', q: 2 });
    expectStats({ gates: 1, orbs: 0, resonance: 8, level: 1 }, { kind: 'gate', q: 2, by: p1.id, resonance: false, level: 1 });

    await sendMessage(room, p1.ws, { t: 'event', kind: 'gate', q: 1 });
    expectStats({ gates: 2, orbs: 0, resonance: 12, level: 1 }, { kind: 'gate', q: 1, by: p1.id, resonance: false, level: 1 });

    await sendMessage(room, p1.ws, { t: 'event', kind: 'gate', q: 0 });
    expectStats({ gates: 3, orbs: 0, resonance: 12, level: 1 }, { kind: 'gate', q: 0, by: p1.id, resonance: false, level: 1 });

    await sendMessage(room, p1.ws, { t: 'event', kind: 'gate' });
    expectStats({ gates: 4, orbs: 0, resonance: 12, level: 1 }, { kind: 'gate', q: 0, by: p1.id, resonance: false, level: 1 });

    // 畸形 q 按 0 处理
    await sendMessage(room, p1.ws, { t: 'event', kind: 'gate', q: '2' });
    expectStats({ gates: 5, orbs: 0, resonance: 12, level: 1 }, { kind: 'gate', q: 0, by: p1.id, resonance: false, level: 1 });

    // orb：orbs+1、resonance+1，q 恒为 0（即使发送方带了 q）
    await sendMessage(room, p2.ws, { t: 'event', kind: 'orb', q: 2 });
    expectStats({ gates: 5, orbs: 1, resonance: 13, level: 1 }, { kind: 'orb', q: 0, by: p2.id, resonance: false, level: 1 });

    // 未知/缺失 kind 忽略，不改变 stats、不广播
    const countBefore = p1.socket.sent.length;
    const p2CountBefore = p2.socket.sent.length;
    await sendMessage(room, p1.ws, { t: 'event', kind: 'kill' });
    await sendMessage(room, p1.ws, { t: 'event' });
    expect(p1.socket.sent).toHaveLength(countBefore);
    expect(p2.socket.sent).toHaveLength(p2CountBefore);

    // 13 + 80 = 93；+4 = 97；再 3 个 orb → 100 触发升级（Lv.1 → Lv.2，resonance 归 0）
    for (let index = 0; index < 10; index++) {
      await sendMessage(room, p1.ws, { t: 'event', kind: 'gate', q: 2 });
    }
    expectStats({ gates: 15, orbs: 1, resonance: 93, level: 1 }, { kind: 'gate', q: 2, by: p1.id, resonance: false, level: 1 });

    await sendMessage(room, p1.ws, { t: 'event', kind: 'gate', q: 1 });
    expectStats({ gates: 16, orbs: 1, resonance: 97, level: 1 }, { kind: 'gate', q: 1, by: p1.id, resonance: false, level: 1 });

    await sendMessage(room, p1.ws, { t: 'event', kind: 'orb' });
    expectStats({ gates: 16, orbs: 2, resonance: 98, level: 1 }, { kind: 'orb', q: 0, by: p1.id, resonance: false, level: 1 });
    await sendMessage(room, p1.ws, { t: 'event', kind: 'orb' });
    expectStats({ gates: 16, orbs: 3, resonance: 99, level: 1 }, { kind: 'orb', q: 0, by: p1.id, resonance: false, level: 1 });
    await sendMessage(room, p1.ws, { t: 'event', kind: 'orb' });
    expectStats({ gates: 16, orbs: 4, resonance: 0, level: 2 }, { kind: 'orb', q: 0, by: p1.id, resonance: true, level: 2 });

    // 20 次合法事件 → p1/p2 各收到 20 条 stats（含 sender）；未 hello 的 raw 一条都没有
    expect(p1.socket.sent).toHaveLength(20);
    expect(p2.socket.sent).toHaveLength(20);
    expect(p1.socket.sent.every(message => message.t === 'stats')).toBe(true);
    expect(p2.socket.sent.every(message => message.t === 'stats')).toBe(true);
    expect(raw.socket.sent).toHaveLength(0);

    // 持久化到 DO storage
    expect(await ctx.storage.get('stats')).toEqual({ gates: 16, orbs: 4, resonance: 0, level: 2 });
    expect(ctx.storage.size()).toBe(1);

    // Hibernation 恢复：新 DO 实例从 storage 读回 stats，既有 socket 继续可用
    const awakened = new OmegaRoom(ctx.asState());
    p1.socket.sent.length = 0;
    p2.socket.sent.length = 0;
    raw.socket.sent.length = 0;
    const p4 = await joinPlayer(awakened, ctx, { name: 'p4' });
    expect(p4.welcome.code).toBe('ABCD');
    expect(p4.welcome.stats).toEqual({ gates: 16, orbs: 4, resonance: 0, level: 2 });
    expect(playerIds(p4.welcome.players)).toEqual([p1.id, p2.id, p4.id]);
    expect(p1.socket.sent).toContainEqual({
      t: 'join',
      player: expect.objectContaining({ id: p4.id, name: 'p4', slot: 3 }),
    });

    p1.socket.sent.length = 0;
    p2.socket.sent.length = 0;
    p4.socket.sent.length = 0;
    await sendMessage(awakened, p1.ws, { t: 'event', kind: 'orb' });
    const expected = {
      t: 'stats',
      stats: { gates: 16, orbs: 5, resonance: 1, level: 2 },
      evt: { kind: 'orb', q: 0, by: p1.id, resonance: false, level: 2 },
    };
    expect(p1.socket.sent).toEqual([expected]);
    expect(p2.socket.sent).toEqual([expected]);
    expect(p4.socket.sent).toEqual([expected]);
    expect(await ctx.storage.get('stats')).toEqual({ gates: 16, orbs: 5, resonance: 1, level: 2 });
  });

  it('emote 仅白名单 6 个预设、每人 1.2s 限频、广播给所有人（含 sender 与 from）', async () => {
    const { ctx, room } = createRoom();
    const p1 = await joinPlayer(room, ctx, { name: 'p1' });
    const p2 = await joinPlayer(room, ctx, { name: 'p2' });
    const raw = await openRaw(room, ctx);
    p1.socket.sent.length = 0;
    p2.socket.sent.length = 0;
    raw.socket.sent.length = 0;

    const emote = (id: string, player: JoinedPlayer) => ({
      t: 'emote',
      id,
      from: { id: player.id, name: player.name, color: player.color },
    });

    // 合法 emote：广播给所有人（含 sender），from 仅 id/name/color
    await sendMessage(room, p1.ws, { t: 'emote', id: 'go' });
    expect(p1.socket.sent).toEqual([emote('go', p1)]);
    expect(p2.socket.sent).toEqual([emote('go', p1)]);
    expect(raw.socket.sent).toHaveLength(0);
    expect(Object.keys((p2.socket.sent[0] as { from: Record<string, unknown> }).from).sort()).toEqual([
      'color', 'id', 'name',
    ]);

    // 非法 emote 不广播、也不消耗冷却
    p1.socket.sent.length = 0;
    p2.socket.sent.length = 0;
    for (const invalid of ['dance', 'GO', 'go ', '']) {
      await sendMessage(room, p2.ws, { t: 'emote', id: invalid });
    }
    await sendMessage(room, p2.ws, { t: 'emote', id: 123 });
    await sendMessage(room, p2.ws, { t: 'emote' });
    expect(p1.socket.sent).toHaveLength(0);
    expect(p2.socket.sent).toHaveLength(0);

    // 同一时刻 p2 仍可发送合法 emote（每名骑手独立冷却）
    await sendMessage(room, p2.ws, { t: 'emote', id: 'nice' });
    expect(p1.socket.sent).toEqual([emote('nice', p2)]);
    expect(p2.socket.sent).toEqual([emote('nice', p2)]);

    // 500ms / 1199ms 内被限频；恰好 1200ms 放行
    p1.socket.sent.length = 0;
    p2.socket.sent.length = 0;
    vi.advanceTimersByTime(500);
    await sendMessage(room, p1.ws, { t: 'emote', id: 'wait' });
    await sendMessage(room, p2.ws, { t: 'emote', id: 'help' });
    expect(p1.socket.sent).toHaveLength(0);
    expect(p2.socket.sent).toHaveLength(0);

    vi.advanceTimersByTime(699);
    await sendMessage(room, p1.ws, { t: 'emote', id: 'wait' });
    expect(p1.socket.sent).toHaveLength(0);

    vi.advanceTimersByTime(1);
    await sendMessage(room, p1.ws, { t: 'emote', id: 'boost' });
    await sendMessage(room, p2.ws, { t: 'emote', id: 'help' });
    expect(p1.socket.sent).toEqual([emote('boost', p1), emote('help', p2)]);
    expect(p2.socket.sent).toEqual([emote('boost', p1), emote('help', p2)]);

    // 冷却过后先发非法再发合法：非法不消耗冷却
    vi.advanceTimersByTime(5_000);
    p1.socket.sent.length = 0;
    p2.socket.sent.length = 0;
    await sendMessage(room, p1.ws, { t: 'emote', id: 'dance' });
    await sendMessage(room, p1.ws, { t: 'emote', id: 'love' });
    expect(p1.socket.sent).toEqual([emote('love', p1)]);
    expect(p2.socket.sent).toEqual([emote('love', p1)]);

    // 剩余预设 wait 也合法
    vi.advanceTimersByTime(1_200);
    p1.socket.sent.length = 0;
    p2.socket.sent.length = 0;
    await sendMessage(room, p2.ws, { t: 'emote', id: 'wait' });
    expect(p1.socket.sent).toEqual([emote('wait', p2)]);
    expect(p2.socket.sent).toEqual([emote('wait', p2)]);

    // 未 hello 的 raw 全程未收到任何 emote
    expect(raw.socket.sent).toHaveLength(0);
  });

  it('未 hello 的连接不参与任何广播；先发 ride/event/emote 只回 BAD_HELLO；hello 后恢复正常', async () => {
    const { ctx, room } = createRoom();
    const p1 = await joinPlayer(room, ctx, { name: 'p1' });
    const raw = await openRaw(room, ctx);
    p1.socket.sent.length = 0;

    await sendMessage(room, raw.ws, { t: 'ride', s: 1, lat: 0 });
    await sendMessage(room, raw.ws, { t: 'event', kind: 'orb' });
    await sendMessage(room, raw.ws, { t: 'emote', id: 'go' });
    // 坏 JSON / 非对象 / 未知类型在 hello 前静默忽略
    await sendMessage(room, raw.ws, 'not-json');
    await sendMessage(room, raw.ws, { t: 'teleport' });
    await sendMessage(room, raw.ws, '[]');

    const badHello = { t: 'error', code: 'BAD_HELLO', message: 'Send hello first' };
    expect(raw.socket.sent).toEqual([badHello, badHello, badHello]);
    expect(p1.socket.sent).toHaveLength(0);

    // 另一个玩家加入：players 不含未 hello 的 raw
    const p2 = await joinPlayer(room, ctx, { name: 'p2' });
    expect(p2.welcome.players.map(player => player.name)).toEqual(['p1', 'p2']);
    expect(raw.socket.sent).toHaveLength(3); // 未收到 welcome/join
    p2.socket.sent.length = 0;

    // raw 此时才 hello → 收到 welcome，其他人收到 join
    p1.socket.sent.length = 0;
    raw.socket.sent.length = 0;
    await sendMessage(room, raw.ws, { t: 'hello', name: 'late' });
    const welcome = raw.socket.sent.find(message => message.t === 'welcome') as WelcomeMessage;
    expect(welcome).toBeDefined();
    expect(welcome.players.map(player => player.name)).toEqual(['p1', 'late', 'p2']); // 按 slot 排序
    expect(welcome.you).toMatchObject({ name: 'late', slot: 1, color: OMEGA_COLORS[1], char: 'tihu' });
    expect(p1.socket.sent).toContainEqual({
      t: 'join',
      player: { id: welcome.you.id, name: 'late', color: OMEGA_COLORS[1], slot: 1, char: 'tihu' },
    });
    expect(p2.socket.sent).toContainEqual({
      t: 'join',
      player: { id: welcome.you.id, name: 'late', color: OMEGA_COLORS[1], slot: 1, char: 'tihu' },
    });
    expect(welcome.players[2]).toMatchObject({ id: p2.id, name: 'p2', slot: 2, color: OMEGA_COLORS[2] });
  });

  it('防滥用：坏 JSON/非对象/未知类型/二进制/超大（>8KB）静默忽略；≤30 msg/s 精确限流', async () => {
    const { ctx, room } = createRoom();
    const p1 = await joinPlayer(room, ctx, { name: 'p1' });
    const p2 = await joinPlayer(room, ctx, { name: 'p2' });
    p1.socket.sent.length = 0;
    p2.socket.sent.length = 0;

    const junk: Array<string | ArrayBuffer> = [
      'not-json',
      'null',
      '[]',
      '123',
      '"text"',
      JSON.stringify({ t: 'teleport', s: 1 }),
      JSON.stringify({ t: 'ride', s: 'bad', lat: 0 }),
      JSON.stringify({ t: 'ride' }),
      JSON.stringify({ t: 'emote', id: 'dance' }),
      JSON.stringify({ t: 'hello' }), // 重复 hello 忽略
      new Uint8Array([1, 2, 3]).buffer,
    ];
    for (const payload of junk) {
      await room.webSocketMessage(p1.ws, payload);
    }
    expect(p2.socket.sent).toHaveLength(0);
    expect(p1.socket.sent).toHaveLength(0);

    // 连接仍可用
    await sendMessage(room, p1.ws, { t: 'emote', id: 'go' });
    expect(p2.socket.sent).toHaveLength(1);
    p1.socket.sent.length = 0;
    p2.socket.sent.length = 0;

    // 8KB 边界：恰好 8192 字节放行，8193 字节忽略
    vi.advanceTimersByTime(1_000);
    const rideBase = { t: 'ride', s: 11, lat: 1, speed: 22, lean: 0, boosting: false, score: 33, combo: 2, lap: 1, sector: 0 };
    const rideJsonOfSize = (targetBytes: number): string => {
      const empty = JSON.stringify({ ...rideBase, pad: '' });
      const padLength = targetBytes - empty.length;
      return JSON.stringify({ ...rideBase, pad: 'x'.repeat(padLength) });
    };
    const exact = rideJsonOfSize(8_192);
    expect(encoder.encode(exact).byteLength).toBe(8_192);
    await room.webSocketMessage(p1.ws, exact);
    expect(p2.socket.sent).toHaveLength(1);
    expect(p2.socket.sent[0]).toMatchObject({ t: 'ride', id: p1.id, s: 11, lat: 1, speed: 22, score: 33, combo: 2 });
    expect(p2.socket.sent[0]).not.toHaveProperty('pad');

    const tooBig = rideJsonOfSize(8_193);
    expect(encoder.encode(tooBig).byteLength).toBe(8_193);
    p2.socket.sent.length = 0;
    await room.webSocketMessage(p1.ws, tooBig);
    expect(p2.socket.sent).toHaveLength(0);

    // 多字节字符：字符数 < 8192，但 UTF-8 字节数 > 8192 → 忽略
    const multibyte = JSON.stringify({ t: 'emote', id: 'go', pad: '汉'.repeat(2_800) });
    expect(multibyte.length).toBeLessThan(8_192);
    expect(encoder.encode(multibyte).byteLength).toBeGreaterThan(8_192);
    await room.webSocketMessage(p1.ws, multibyte);
    expect(p2.socket.sent).toHaveLength(0);

    // 30 条/秒：同一秒内 35 条 ride，前 30 条中继，第 31–35 条被丢弃
    vi.advanceTimersByTime(1_000);
    p2.socket.sent.length = 0;
    for (let index = 0; index < 35; index++) {
      await sendMessage(room, p1.ws, { ...rideBase, s: index });
    }
    const relayed = p2.socket.sent.filter(message => message.t === 'ride');
    expect(relayed).toHaveLength(30);
    expect(relayed.map(message => message.s)).toEqual(Array.from({ length: 30 }, (_, index) => index));

    // 畸形消息也消耗速率配额：30 条坏 JSON 后，第 31 条合法消息被限流
    vi.advanceTimersByTime(1_000);
    p2.socket.sent.length = 0;
    for (let index = 0; index < 30; index++) {
      await room.webSocketMessage(p1.ws, 'not-json');
    }
    await sendMessage(room, p1.ws, { ...rideBase, s: 999 });
    expect(p2.socket.sent).toHaveLength(0);

    // 新窗口恢复
    vi.advanceTimersByTime(1_000);
    p2.socket.sent.length = 0;
    await sendMessage(room, p1.ws, { ...rideBase, s: 999 });
    expect(p2.socket.sent).toHaveLength(1);
    expect(p2.socket.sent[0]).toMatchObject({ t: 'ride', s: 999 });
  });

  it('leave 只广播给其他已 hello 玩家；仍有骑手时保留 stats；最后一人离开/错误断开后重置并清空 storage', async () => {
    const { ctx, room } = createRoom();
    const p1 = await joinPlayer(room, ctx, { name: 'p1' });
    const p2 = await joinPlayer(room, ctx, { name: 'p2' });
    const raw = await openRaw(room, ctx);
    await sendMessage(room, p1.ws, { t: 'event', kind: 'gate', q: 2 });
    expect(await ctx.storage.get('stats')).toEqual({ gates: 1, orbs: 0, resonance: 8, level: 1 });
    p1.socket.sent.length = 0;
    p2.socket.sent.length = 0;
    raw.socket.sent.length = 0;

    // p1 离开：p2 收到 leave；未 hello 的 raw 不收到；stats 保留（仍有 p2）
    await room.webSocketClose(p1.ws, 1000, 'bye');
    expect(p1.socket.readyState).toBe(3);
    expect(p2.socket.sent).toEqual([{ t: 'leave', id: p1.id }]);
    expect(raw.socket.sent).toHaveLength(0);
    expect(await ctx.storage.get('stats')).toEqual({ gates: 1, orbs: 0, resonance: 8, level: 1 });
    expect(ctx.storage.size()).toBe(1);

    // p2 离开：房间已无已 hello 骑手（raw 尚未 hello）→ 重置 stats 并删除 storage
    p2.socket.sent.length = 0;
    await room.webSocketClose(p2.ws, 1000, 'bye');
    expect(raw.socket.sent).toHaveLength(0);
    expect(ctx.storage.size()).toBe(0);
    expect(await ctx.storage.get('stats')).toBeUndefined();

    // raw 随后 hello：看到空房重置后的初始 stats（Lv.1）
    await sendMessage(room, raw.ws, { t: 'hello', name: 'p3' });
    const welcome = raw.socket.sent.find(message => message.t === 'welcome') as WelcomeMessage;
    expect(welcome).toBeDefined();
    expect(welcome.stats).toEqual({ gates: 0, orbs: 0, resonance: 0, level: 1 });
    expect(welcome.players).toEqual([
      { id: welcome.you.id, name: 'p3', color: OMEGA_COLORS[2], slot: 2, char: 'tihu' },
    ]);

    // webSocketError：最后一人错误断开同样重置
    await sendMessage(room, raw.ws, { t: 'event', kind: 'orb' });
    expect(await ctx.storage.get('stats')).toEqual({ gates: 0, orbs: 1, resonance: 1, level: 1 });
    await room.webSocketError(raw.ws);
    expect(raw.socket.readyState).toBe(3);
    expect(ctx.storage.size()).toBe(0);

    // 错误断开的 leave 广播与 stats 保留：还有他人时
    const p4 = await joinPlayer(room, ctx, { name: 'p4' });
    const p5 = await joinPlayer(room, ctx, { name: 'p5' });
    p4.socket.sent.length = 0;
    p5.socket.sent.length = 0;
    await sendMessage(room, p4.ws, { t: 'event', kind: 'gate', q: 1 });
    expect(await ctx.storage.get('stats')).toEqual({ gates: 1, orbs: 0, resonance: 4, level: 1 });
    p5.socket.sent.length = 0;
    await room.webSocketError(p4.ws);
    expect(p5.socket.sent).toEqual([{ t: 'leave', id: p4.id }]);
    expect(await ctx.storage.get('stats')).toEqual({ gates: 1, orbs: 0, resonance: 4, level: 1 });
    expect(ctx.storage.size()).toBe(1);

    await room.webSocketClose(p5.ws, 1000, 'bye');
    expect(ctx.storage.size()).toBe(0);
  });

  it('Hibernation：新 DO 实例从既有 sockets/attachments/storage 恢复玩家与 stats，既有连接继续工作', async () => {
    const { ctx, room } = createRoom();
    const p1 = await joinPlayer(room, ctx, { name: 'p1', char: 'minimax-m4' });
    const p2 = await joinPlayer(room, ctx, { name: 'p2', char: 'qwen' });
    const raw = await openRaw(room, ctx); // slot 2，尚未 hello
    await sendMessage(room, p1.ws, {
      t: 'ride', s: 123.5, lat: -1.5, speed: 30, lean: 0.25, boosting: true, score: 500, combo: 3, lap: 2, sector: 1,
    });
    await sendMessage(room, p1.ws, { t: 'event', kind: 'gate', q: 2 });
    await sendMessage(room, p2.ws, { t: 'emote', id: 'love' });
    expect(await ctx.storage.get('stats')).toEqual({ gates: 1, orbs: 0, resonance: 8, level: 1 });
    for (const player of [p1, p2, raw]) {
      expect(player.socket.getAttachmentByteLength()).toBeGreaterThan(0);
      expect(player.socket.getAttachmentByteLength()).toBeLessThan(256);
    }

    // 模拟 Hibernation：同一 ctx（sockets + attachments + storage）上创建全新 DO 实例
    p1.socket.sent.length = 0;
    p2.socket.sent.length = 0;
    raw.socket.sent.length = 0;
    const awakened = new OmegaRoom(ctx.asState());

    // 新玩家加入：可见当前 players（ride 可缺省）与 stats；房间号来自 DO 对象名
    const p3 = await joinPlayer(awakened, ctx, { name: 'p3', char: 'deepseek' });
    expect(p3.welcome.code).toBe('ABCD');
    expect(p3.welcome.stats).toEqual({ gates: 1, orbs: 0, resonance: 8, level: 1 });
    expect(playerIds(p3.welcome.players)).toEqual([p1.id, p2.id, p3.id]);
    const p1Entry = p3.welcome.players.find(player => player.id === p1.id)!;
    const p2Entry = p3.welcome.players.find(player => player.id === p2.id)!;
    expect(p1Entry).toMatchObject({ id: p1.id, name: 'p1', color: p1.color, slot: 0, char: 'minimax-m4' });
    expect(p2Entry).toMatchObject({ id: p2.id, name: 'p2', color: p2.color, slot: 1, char: 'qwen' });
    expect(p1Entry).not.toHaveProperty('s'); // ride 状态仅内存，Hibernation 后可缺省
    expect(p2Entry).not.toHaveProperty('s');
    expect(p1.socket.sent).toContainEqual({
      t: 'join',
      player: expect.objectContaining({ id: p3.id, name: 'p3', color: OMEGA_COLORS[3], slot: 3, char: 'deepseek' }),
    });
    // p1/p2 的 sent 在清空后只收到了 p3 的 join（未再次收到 welcome）
    expect(p1.socket.sent.map(message => message.t)).toEqual(['join']);
    expect(p2.socket.sent.map(message => message.t)).toEqual(['join']);

    // 既有 socket 的 ride 经新实例继续中继（身份来自 attachment）
    p1.socket.sent.length = 0;
    p2.socket.sent.length = 0;
    p3.socket.sent.length = 0;
    await sendMessage(awakened, p1.ws, {
      t: 'ride', s: 200, lat: 2, speed: 40, lean: -0.25, boosting: false, score: 600, combo: 4, lap: 2, sector: 2,
    });
    const ride = {
      t: 'ride', id: p1.id, s: 200, lat: 2, speed: 40, lean: -0.25, boosting: false, score: 600, combo: 4, lap: 2, sector: 2,
    };
    expect(p2.socket.sent).toEqual([ride]);
    expect(p3.socket.sent).toEqual([ride]);
    expect(p1.socket.sent).toHaveLength(0);

    // 既有 socket 的 event 经新实例广播给所有人
    p2.socket.sent.length = 0;
    p3.socket.sent.length = 0;
    await sendMessage(awakened, p1.ws, { t: 'event', kind: 'orb' });
    const statsMessage = {
      t: 'stats',
      stats: { gates: 1, orbs: 1, resonance: 9, level: 1 },
      evt: { kind: 'orb', q: 0, by: p1.id, resonance: false, level: 1 },
    };
    expect(p1.socket.sent).toEqual([statsMessage]);
    expect(p2.socket.sent).toEqual([statsMessage]);
    expect(p3.socket.sent).toEqual([statsMessage]);

    // 既有 socket 的 emote 经新实例广播（from 来自 attachment）
    p1.socket.sent.length = 0;
    p2.socket.sent.length = 0;
    p3.socket.sent.length = 0;
    await sendMessage(awakened, p2.ws, { t: 'emote', id: 'help' });
    const helpMessage = {
      t: 'emote',
      id: 'help',
      from: { id: p2.id, name: 'p2', color: p2.color },
    };
    expect(p1.socket.sent).toEqual([helpMessage]);
    expect(p2.socket.sent).toEqual([helpMessage]);
    expect(p3.socket.sent).toEqual([helpMessage]);

    // 恢复前未 hello 的 raw 在恢复后仍保持未 hello；随后 hello 正常并带 char
    raw.socket.sent.length = 0;
    p1.socket.sent.length = 0;
    await sendMessage(awakened, raw.ws, { t: 'hello', name: 'p4', char: 'glm' });
    const rawWelcome = raw.socket.sent.find(message => message.t === 'welcome') as WelcomeMessage;
    expect(rawWelcome).toBeDefined();
    expect(rawWelcome.you).toMatchObject({ name: 'p4', slot: 2, color: OMEGA_COLORS[2], char: 'glm' });
    expect(playerIds(rawWelcome.players)).toEqual([p1.id, p2.id, rawWelcome.you.id, p3.id]);
    expect(p1.socket.sent).toContainEqual({
      t: 'join',
      player: expect.objectContaining({ id: rawWelcome.you.id, name: 'p4', slot: 2, char: 'glm' }),
    });

    // p2 离开：其余已 hello 玩家（含恢复前连接与恢复后连接）都收到 leave；stats 保留
    p1.socket.sent.length = 0;
    p3.socket.sent.length = 0;
    raw.socket.sent.length = 0;
    await awakened.webSocketClose(p2.ws, 1000, 'bye');
    expect(p1.socket.sent).toEqual([{ t: 'leave', id: p2.id }]);
    expect(p3.socket.sent).toEqual([{ t: 'leave', id: p2.id }]);
    expect(raw.socket.sent).toEqual([{ t: 'leave', id: p2.id }]);
    expect(await ctx.storage.get('stats')).toEqual({ gates: 1, orbs: 1, resonance: 9, level: 1 });

    await awakened.webSocketClose(p1.ws, 1000);
    expect(ctx.storage.size()).toBe(1); // 仍有 p3 与 raw
    await awakened.webSocketClose(p3.ws, 1000);
    expect(ctx.storage.size()).toBe(1); // 仍有 raw
    await awakened.webSocketClose(raw.ws, 1000);
    expect(ctx.storage.size()).toBe(0); // 最后一人离开 → 清空

    // 再唤醒：空房初始 stats
    const after = new OmegaRoom(ctx.asState());
    const p5 = await joinPlayer(after, ctx, { name: 'p5' });
    expect(p5.welcome.stats).toEqual({ gates: 0, orbs: 0, resonance: 0, level: 1 });
  });

  it('唤醒时无已 hello 骑手则清空历史 stats；损坏 attachment 恢复时忽略且不崩', async () => {
    // 1) storage 有残留 stats 但已无活跃连接 → 唤醒即清空
    const ctxA = new MockRoomContext('omega:WXYZ');
    const roomA = new OmegaRoom(ctxA.asState());
    const a1 = await joinPlayer(roomA, ctxA, { name: 'a1' });
    await sendMessage(roomA, a1.ws, { t: 'event', kind: 'gate', q: 2 });
    expect(await ctxA.storage.get('stats')).toEqual({ gates: 1, orbs: 0, resonance: 8, level: 1 });
    ctxA.sockets.length = 0; // 模拟连接已全部断开（最后一人未及触发 close）
    const awakenedA = new OmegaRoom(ctxA.asState());
    const a2 = await joinPlayer(awakenedA, ctxA, { name: 'a2' });
    expect(ctxA.storage.size()).toBe(0); // 恢复阶段已清空残留 stats
    expect(a2.welcome.stats).toEqual({ gates: 0, orbs: 0, resonance: 0, level: 1 });

    // 2) 损坏 attachment：恢复时忽略、不占 slot、不参与广播；其消息与关闭不崩、不误清他人 stats
    const ctxB = new MockRoomContext('omega:WXYZ');
    const roomB = new OmegaRoom(ctxB.asState());
    const broken = await openRaw(roomB, ctxB);
    broken.socket.serializeAttachment({ id: '!!bad!!', slot: 99, joined: true });
    const awakenedB = new OmegaRoom(ctxB.asState());

    const good = await joinPlayer(awakenedB, ctxB, { name: 'good' });
    expect(good.slot).toBe(0);
    expect(good.welcome.code).toBe('WXYZ');
    expect(good.welcome.players).toHaveLength(1);

    broken.socket.sent.length = 0;
    good.socket.sent.length = 0;
    await awakenedB.webSocketMessage(broken.ws, JSON.stringify({ t: 'hello', name: 'broken' }));
    await awakenedB.webSocketMessage(broken.ws, JSON.stringify({ t: 'ride', s: 1, lat: 0 }));
    expect(broken.socket.sent).toHaveLength(0);
    expect(good.socket.sent).toHaveLength(0);

    await sendMessage(awakenedB, good.ws, { t: 'event', kind: 'orb' });
    expect(await ctxB.storage.get('stats')).toEqual({ gates: 0, orbs: 1, resonance: 1, level: 1 });
    await awakenedB.webSocketClose(broken.ws, 1000);
    expect(ctxB.storage.size()).toBe(1); // 不因损坏 socket 关闭而误清
    await awakenedB.webSocketClose(good.ws, 1000);
    expect(ctxB.storage.size()).toBe(0);
  });

  it('玩家公开字段类型：welcome/join 带 char，ride 广播不带 char/name', async () => {
    const { ctx, room } = createRoom();
    const p1 = await joinPlayer(room, ctx, { name: 'player1', char: 'doubao' });
    const p2 = await joinPlayer(room, ctx, { name: 'player2', char: 'NOT VALID' });
    expect(p2.char).toBe('tihu');
    expect(p2.welcome.players[0]).toMatchObject({ id: p1.id, char: 'doubao' });
    expect(p2.welcome.players[1]).toMatchObject({ id: p2.id, char: 'tihu' });

    p1.socket.sent.length = 0;
    p2.socket.sent.length = 0;
    await sendMessage(room, p1.ws, { t: 'ride', s: 5, lat: 1, speed: 10, lean: 0, boosting: false, score: 0, combo: 1, lap: 1, sector: 0 });
    const ride = p2.socket.sent[0]!;
    expect(ride).toMatchObject({ t: 'ride', id: p1.id });
    expect(ride).not.toHaveProperty('char');
    expect(ride).not.toHaveProperty('name');
    expect(ride).not.toHaveProperty('color');
    expect(ride).not.toHaveProperty('slot');

    // 内部 Player 类型可携带 ride（仅内存；Hibernation 后可缺省）
    const playerShape: OmegaPlayer = {
      id: p1.id,
      name: p1.name,
      color: p1.color,
      slot: p1.slot,
      char: p1.char,
      joined: true,
      ride: {
        s: 5, lat: 1, speed: 10, lean: 0, boosting: false, score: 0, combo: 1, lap: 1, sector: 0,
      } satisfies OmegaRide,
    };
    expect(playerShape.ride?.s).toBe(5);
  });
});
