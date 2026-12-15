import {
  OMEGA_COLORS,
  OMEGA_EMOTE_COOLDOWN_MS,
  OMEGA_MAX_MESSAGES_PER_SEC,
  OMEGA_MAX_MESSAGE_BYTES,
  OMEGA_MAX_PLAYERS,
  OMEGA_MAX_STAT_VALUE,
  OMEGA_RATE_WINDOW_MS,
  cleanOmegaAttachment,
  cleanOmegaChar,
  cleanOmegaEmoteId,
  cleanOmegaEvent,
  cleanOmegaName,
  cleanOmegaRide,
  cleanOmegaStats,
  defaultOmegaStarName,
  emptyOmegaStats,
  normalizeOmegaCode,
  omegaCodeFromObjectName,
  uniqueOmegaName,
  type OmegaAttachment,
  type OmegaPlayer,
  type OmegaStats,
} from './omega-protocol.js';

const textEncoder = new TextEncoder();
const STATS_KEY = 'stats';
const ROOM_FALLBACK_CODE = 'OMEGA';

interface ConnectionRate {
  windowAt: number;
  count: number;
  lastEmoteAt: number;
}

function generatePlayerId(): string {
  const data = new Uint8Array(4);
  crypto.getRandomValues(data);
  return Array.from(data, value => value.toString(16).padStart(2, '0')).join('');
}

function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

function normalizeCloseCode(code: number | undefined): number {
  if (typeof code !== 'number' || !Number.isInteger(code)) return 1000;
  if (code < 1000 || code > 4999) return 1000;
  if (code === 1004 || code === 1005 || code === 1006 || code === 1015) return 1000;
  return code;
}

/**
 * OMEGA / 虚空骑迹 匿名协同联机 Durable Object（见 Omega-COOP.md）。
 *
 * - 每个 code 一个 DO（Worker 层用 `idFromName('omega:' + code)` 定位）。
 * - 采用 WebSocket Hibernation：`ctx.acceptWebSocket` + 轻量 attachment；
 *   已连接玩家从 `ctx.getWebSockets()` 的 attachment 恢复，stats 从 `ctx.storage` 恢复。
 * - 未完成 hello 的连接不参与任何广播；最后一名已 hello 玩家离开后清空 stats。
 */
export class OmegaRoom {
  private readonly players = new Map<string, OmegaPlayer>();
  private readonly rates = new Map<string, ConnectionRate>();
  private stats: OmegaStats = emptyOmegaStats();
  private restoreComplete = false;
  private readonly ready: Promise<void>;
  private code: string;

  constructor(private readonly ctx: DurableObjectState) {
    this.code = omegaCodeFromObjectName(ctx.id.name) ?? ROOM_FALLBACK_CODE;
    this.ready = this.ctx.blockConcurrencyWhile(async () => {
      await this.restore();
      this.restoreComplete = true;
    });
  }

  // ---------------------------------------------------------------- storage / restore

  private async restore(): Promise<void> {
    this.players.clear();
    this.rates.clear();
    this.stats = emptyOmegaStats();

    // 1) 已有 WebSocket 连接（Hibernation 后仍存活）→ 从 attachment 重建玩家。
    for (const socket of this.ctx.getWebSockets()) {
      if (socket.readyState !== 1) continue;
      const attachment = this.readAttachment(socket);
      if (!attachment || !attachment.joined) continue;
      if (this.players.has(attachment.id)) continue;
      this.players.set(attachment.id, {
        id: attachment.id,
        name: attachment.name,
        color: attachment.color,
        slot: attachment.slot,
        char: attachment.char,
        joined: true,
      });
    }

    // 2) 房间内没有任何已 hello 的骑手 → 视为空房，清空 stats 与历史残留。
    if (this.players.size === 0) {
      try {
        await this.ctx.storage.deleteAll();
      } catch (error) {
        console.error('[omega-room] failed to reset empty room storage', error);
      }
      return;
    }

    // 3) 读取持久化 stats（不存在则使用初始值 Lv.1）。
    let stored: unknown;
    try {
      stored = await this.ctx.storage.get<unknown>(STATS_KEY);
    } catch (error) {
      console.error('[omega-room] failed to read stats', error);
      stored = undefined;
    }
    this.stats = cleanOmegaStats(stored);
  }

  private async persistStats(): Promise<void> {
    try {
      await this.ctx.storage.put(STATS_KEY, { ...this.stats });
    } catch (error) {
      console.error('[omega-room] failed to persist stats', error);
    }
  }

  private async resetStats(): Promise<void> {
    this.stats = emptyOmegaStats();
    try {
      await this.ctx.storage.deleteAll();
    } catch (error) {
      console.error('[omega-room] failed to reset stats', error);
    }
  }

  // ---------------------------------------------------------------- socket helpers

  private readAttachment(socket: WebSocket): OmegaAttachment | null {
    try {
      return cleanOmegaAttachment(socket.deserializeAttachment());
    } catch {
      return null;
    }
  }

  private activeSockets(except?: WebSocket): WebSocket[] {
    return this.ctx.getWebSockets().filter(socket => socket !== except && socket.readyState === 1);
  }

  /** 已 hello 且仍在线的 socket（未 hello 的连接不在其中）。 */
  private joinedSockets(except?: WebSocket): WebSocket[] {
    const result: WebSocket[] = [];
    for (const socket of this.activeSockets(except)) {
      const attachment = this.readAttachment(socket);
      if (!attachment || !attachment.joined) continue;
      const player = this.players.get(attachment.id);
      if (player) result.push(socket);
    }
    return result;
  }

  private send(socket: WebSocket, payload: unknown): void {
    try {
      if (socket.readyState === 1) socket.send(JSON.stringify(payload));
    } catch {}
  }

  private broadcastJoined(payload: unknown, except?: WebSocket): void {
    let encoded: string;
    try {
      encoded = JSON.stringify(payload);
    } catch {
      return;
    }
    for (const socket of this.joinedSockets(except)) {
      try {
        socket.send(encoded);
      } catch {}
    }
  }

  private wirePlayer(player: OmegaPlayer): Record<string, unknown> {
    const wire: Record<string, unknown> = {
      id: player.id,
      name: player.name,
      color: player.color,
      slot: player.slot,
      char: player.char,
    };
    if (player.ride) {
      wire.s = player.ride.s;
      wire.lat = player.ride.lat;
      wire.speed = player.ride.speed;
      wire.lean = player.ride.lean;
      wire.boosting = player.ride.boosting;
      wire.score = player.ride.score;
      wire.combo = player.ride.combo;
      wire.lap = player.ride.lap;
      wire.sector = player.ride.sector;
    }
    return wire;
  }

  private playersList(): Array<Record<string, unknown>> {
    return [...this.players.values()]
      .sort((a, b) => a.slot - b.slot)
      .map(player => this.wirePlayer(player));
  }

  private rateFor(id: string, now: number): ConnectionRate {
    let rate = this.rates.get(id);
    if (!rate) {
      rate = { windowAt: now, count: 0, lastEmoteAt: 0 };
      this.rates.set(id, rate);
    }
    if (now < rate.windowAt || now - rate.windowAt >= OMEGA_RATE_WINDOW_MS) {
      rate.windowAt = now;
      rate.count = 0;
    }
    rate.count += 1;
    return rate;
  }

  /** 解析入站消息：仅接受 ≤8KB（UTF-8）的 JSON 对象文本；其余一律返回 null（静默忽略）。 */
  private parseClientMessage(message: string | ArrayBuffer): Record<string, unknown> | null {
    if (typeof message !== 'string') return null;
    // UTF-8 字节数 >= UTF-16 长度；先按长度快速拒绝，避免为超大消息分配编码缓冲。
    if (message.length > OMEGA_MAX_MESSAGE_BYTES) return null;
    if (textEncoder.encode(message).byteLength > OMEGA_MAX_MESSAGE_BYTES) return null;
    let parsed: unknown;
    try {
      parsed = JSON.parse(message);
    } catch {
      return null;
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  }

  // ---------------------------------------------------------------- HTTP / WS upgrade

  async fetch(request: Request): Promise<Response> {
    if (!this.restoreComplete) await this.ready;

    const url = new URL(request.url);
    if (url.pathname !== '/ws') return json({ error: 'Not Found' }, 404);

    const queryCode = normalizeOmegaCode(url.searchParams.get('code') ?? '');
    if (queryCode) this.code = queryCode;

    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return json({ error: 'WebSocket upgrade required' }, 426);
    }

    const roomFull = () =>
      json(
        { error: 'Room full', code: 'ROOM_FULL', maxPlayers: OMEGA_MAX_PLAYERS },
        409,
      );

    const active = this.activeSockets();
    if (active.length >= OMEGA_MAX_PLAYERS) return roomFull();

    const usedSlots = new Set<number>();
    const usedIds = new Set<string>(this.players.keys());
    for (const socket of active) {
      const attachment = this.readAttachment(socket);
      if (!attachment) continue;
      usedSlots.add(attachment.slot);
      usedIds.add(attachment.id);
    }

    let slot = 0;
    while (slot < OMEGA_MAX_PLAYERS && usedSlots.has(slot)) slot += 1;
    if (slot >= OMEGA_MAX_PLAYERS) return roomFull();

    let id = generatePlayerId();
    while (usedIds.has(id)) id = generatePlayerId();

    const attachment: OmegaAttachment = {
      id,
      name: '',
      color: OMEGA_COLORS[slot]!,
      slot,
      char: 'tihu',
      joined: false,
    };

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    this.ctx.acceptWebSocket(server);
    try {
      // 先写 attachment 再交付客户端，保证 Hibernation 恢复时身份已持久化。
      server.serializeAttachment(attachment);
    } catch (error) {
      console.error('[omega-room] failed to serialize attachment', error);
      try {
        server.close(1011, 'Attachment error');
      } catch {}
      return json({ error: 'Failed to open WebSocket' }, 500);
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  // ---------------------------------------------------------------- WS handlers

  async webSocketMessage(socket: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (!this.restoreComplete) await this.ready;
    if (socket.readyState !== 1) return;
    const attachment = this.readAttachment(socket);
    if (!attachment) return;

    const now = Date.now();
    const rate = this.rateFor(attachment.id, now);
    if (rate.count > OMEGA_MAX_MESSAGES_PER_SEC) return;

    const data = this.parseClientMessage(message);
    if (!data) return;
    const type = data.t;

    if (!attachment.joined) {
      if (type === 'hello') {
        this.handleHello(socket, attachment, data);
      } else if (type === 'ride' || type === 'event' || type === 'emote') {
        this.send(socket, { t: 'error', code: 'BAD_HELLO', message: 'Send hello first' });
      }
      return;
    }

    const player = this.players.get(attachment.id);
    if (!player) return;

    if (type === 'ride') {
      const ride = cleanOmegaRide(data);
      if (!ride) return;
      player.ride = ride;
      this.broadcastJoined({ t: 'ride', id: player.id, ...ride }, socket);
    } else if (type === 'event') {
      await this.handleEvent(player, data);
    } else if (type === 'emote') {
      this.handleEmote(player, data, rate, now);
    }
    // 重复 hello 与未知类型一律忽略。
  }

  private handleHello(
    socket: WebSocket,
    attachment: OmegaAttachment,
    data: Record<string, unknown>,
  ): void {
    if (this.players.has(attachment.id)) return;
    const baseName = cleanOmegaName(data.name) ?? defaultOmegaStarName(attachment.id);
    const name = uniqueOmegaName(
      baseName,
      Array.from(this.players.values(), player => player.name),
    );
    const char = cleanOmegaChar(data.char);
    const updated: OmegaAttachment = {
      id: attachment.id,
      name,
      color: attachment.color,
      slot: attachment.slot,
      char,
      joined: true,
    };
    try {
      socket.serializeAttachment(updated);
    } catch (error) {
      console.error('[omega-room] failed to persist hello attachment', error);
      return;
    }

    const player: OmegaPlayer = {
      id: updated.id,
      name: updated.name,
      color: updated.color,
      slot: updated.slot,
      char: updated.char,
      joined: true,
    };
    this.players.set(player.id, player);

    this.send(socket, {
      t: 'welcome',
      code: this.code,
      max: OMEGA_MAX_PLAYERS,
      you: {
        id: player.id,
        name: player.name,
        color: player.color,
        slot: player.slot,
        char: player.char,
      },
      players: this.playersList(),
      stats: { ...this.stats },
    });
    this.broadcastJoined({ t: 'join', player: this.wirePlayer(player) }, socket);
  }

  private async handleEvent(player: OmegaPlayer, data: Record<string, unknown>): Promise<void> {
    const event = cleanOmegaEvent(data);
    if (!event) return;

    if (event.kind === 'gate') {
      this.stats.gates = Math.min(OMEGA_MAX_STAT_VALUE, this.stats.gates + 1);
      if (event.q === 2) {
        this.stats.resonance += 8;
      } else if (event.q === 1) {
        this.stats.resonance += 4;
      }
    } else {
      this.stats.orbs = Math.min(OMEGA_MAX_STAT_VALUE, this.stats.orbs + 1);
      this.stats.resonance += 1;
    }

    let leveled = false;
    while (this.stats.resonance >= 100) {
      this.stats.level = Math.min(OMEGA_MAX_STAT_VALUE, this.stats.level + 1);
      this.stats.resonance -= 100;
      leveled = true;
    }

    const payload = {
      t: 'stats',
      stats: { ...this.stats },
      evt: {
        kind: event.kind,
        q: event.q,
        by: player.id,
        resonance: leveled,
        level: this.stats.level,
      },
    };
    await this.persistStats();
    this.broadcastJoined(payload);
  }

  private handleEmote(
    player: OmegaPlayer,
    data: Record<string, unknown>,
    rate: ConnectionRate,
    now: number,
  ): void {
    const emoteId = cleanOmegaEmoteId(data.id);
    if (!emoteId) return;
    if (rate.lastEmoteAt > 0 && now - rate.lastEmoteAt < OMEGA_EMOTE_COOLDOWN_MS) return;
    rate.lastEmoteAt = now;
    this.broadcastJoined({
      t: 'emote',
      id: emoteId,
      from: { id: player.id, name: player.name, color: player.color },
    });
  }

  async webSocketClose(socket: WebSocket, code?: number, reason?: string): Promise<void> {
    const safeReason = typeof reason === 'string' ? reason.slice(0, 100) : '';
    await this.removeSocket(socket, normalizeCloseCode(code), safeReason);
  }

  async webSocketError(socket: WebSocket): Promise<void> {
    await this.removeSocket(socket, 1011, 'WebSocket error');
  }

  private async removeSocket(socket: WebSocket, closeCode: number, closeReason: string): Promise<void> {
    if (!this.restoreComplete) await this.ready;

    const attachment = this.readAttachment(socket);
    if (attachment) {
      this.rates.delete(attachment.id);
      const player = this.players.get(attachment.id);
      if (player) {
        this.players.delete(player.id);
        this.broadcastJoined({ t: 'leave', id: player.id }, socket);
      }
    }

    // 最后一名已 hello 玩家离开（或房间从未有骑手）→ stats 归零并清空 storage。
    if (this.players.size === 0) {
      await this.resetStats();
    }

    try {
      socket.close(closeCode, closeReason);
    } catch {}
  }
}
