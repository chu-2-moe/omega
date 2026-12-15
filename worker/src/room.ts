import {
  MAX_PLAYERS,
  cleanAiReport,
  cleanAiCommand,
  cleanPlayerAction,
  cleanPlayerState,
  type AiReport,
  type PlayerState,
} from './protocol.js';
import { cleanEntitySpawn, cleanEntityState, type EntityVector, type SharedEntity } from './entities.js';

export interface SessionAttachment {
  id: string;
  name: string;
  aiKey: string;
  joinedAt: number;
}

export interface PersistedPlayerState {
  id: string;
  name: string;
  aiKey: string;
  joinedAt: number;
  lastAiAt: number;
  aiScoreQuota: number;
  aiScoreUntil: number;
  kills: number;
  aiKills: number;
  aiCommands: number;
  aiScore: number;
  state?: PlayerState;
  pending: Record<string, number>;
  entities: Record<string, SharedEntity>;
  lastAiReport?: AiReport;
}

export interface RoomPlayerState extends PersistedPlayerState {
  rateAt: number;
  rateCount: number;
  lastActionAt: number;
  lastHitAt: number;
  lastKillAt: number;
  lastAiScoreAt: number;
  lastPersistAt: number;
}

interface PublicPlayer {
  id: string;
  name: string;
  kills: number;
  aiKills: number;
  aiCommands: number;
  aiScore: number;
  state?: PlayerState;
}

const PLAYER_KEY_PREFIX = 'player:';
const MAX_ENTITIES_PER_PLAYER = 24;
const MAX_PENDING_AI = 20;
const PENDING_TTL_MS = 30_000;
const WS_MAX_MESSAGE_BYTES = 16_384;
const WS_RATE_WINDOW_MS = 1_000;
const WS_MAX_MESSAGES_PER_SEC = 40;
const ACTION_COOLDOWN_MS = 35;
const HIT_COOLDOWN_MS = 50;
const MAX_HIT_DAMAGE = 500;
const KILL_COOLDOWN_MS = 250;
const AI_COMMAND_COOLDOWN_MS = 700;
const AI_SCORE_COOLDOWN_MS = 250;
const AI_SCORE_WINDOW_MS = 180_000;
const AI_SCORE_QUOTA_PER_COMMAND = 25;
const AI_SCORE_MAX_QUOTA = 60;
const AI_SCORE_MAX_PER_MSG = 3;
const STATE_PERSIST_INTERVAL_MS = 5_000;

const textEncoder = new TextEncoder();

function token(bytes: number): string {
  const data = new Uint8Array(bytes);
  crypto.getRandomValues(data);
  return Array.from(data, value => value.toString(16).padStart(2, '0')).join('');
}

export function timingSafeEqualString(a: string, b: string): boolean {
  const bytesA = textEncoder.encode(a);
  const bytesB = textEncoder.encode(b);
  const maxLen = Math.max(bytesA.length, bytesB.length);
  let diff = bytesA.length ^ bytesB.length;
  for (let index = 0; index < maxLen; index++) {
    diff |= (bytesA[index] ?? 0) ^ (bytesB[index] ?? 0);
  }
  return diff === 0 && bytesA.length > 0;
}

function defaultPlayerState(): PlayerState {
  return {
    p: [0, 0, 0],
    yaw: 0,
    pitch: 0,
    weapon: 'rifle',
    hp: 100,
    anim: 'idle',
  };
}

function cloneEntity(entity: SharedEntity): SharedEntity {
  return {
    ...entity,
    p: [entity.p[0], entity.p[1], entity.p[2]],
    size: [entity.size[0], entity.size[1], entity.size[2]],
  };
}

function cloneEntities(entities: Record<string, SharedEntity> | undefined): Record<string, SharedEntity> {
  if (!entities) return {};
  const result: Record<string, SharedEntity> = {};
  for (const [id, entity] of Object.entries(entities)) {
    result[id] = cloneEntity(entity);
  }
  return result;
}

function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

export class AnonymousRoom {
  private readonly playersMap = new Map<string, RoomPlayerState>();
  private restoreComplete = false;
  private readonly ready: Promise<void>;

  constructor(private ctx: DurableObjectState) {
    if (typeof WebSocketRequestResponsePair === 'function' && typeof this.ctx.setWebSocketAutoResponse === 'function') {
      this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"type":"ping"}', '{"type":"pong"}'));
    }
    this.ready = this.ctx.blockConcurrencyWhile(async () => {
      await this.restoreFromStorage();
      this.restoreComplete = true;
    });
  }

  private readAttachment(socket: WebSocket): SessionAttachment | null {
    try {
      const raw = socket.deserializeAttachment() as Partial<SessionAttachment> | null | undefined;
      if (
        !raw ||
        typeof raw.id !== 'string' ||
        typeof raw.name !== 'string' ||
        typeof raw.aiKey !== 'string' ||
        typeof raw.joinedAt !== 'number'
      ) {
        return null;
      }
      return {
        id: raw.id,
        name: raw.name,
        aiKey: raw.aiKey,
        joinedAt: raw.joinedAt,
      };
    } catch {
      return null;
    }
  }

  private async restoreFromStorage(): Promise<void> {
    const now = Date.now();
    const activeAttachments: SessionAttachment[] = [];
    const activeIds = new Set<string>();

    for (const socket of this.ctx.getWebSockets()) {
      if (socket.readyState !== 1) continue;
      const attachment = this.readAttachment(socket);
      if (!attachment) continue;
      activeAttachments.push(attachment);
      activeIds.add(attachment.id);
    }

    const stored = await this.ctx.storage.list<PersistedPlayerState>();
    if (activeIds.size === 0) {
      if (stored.size > 0) await this.ctx.storage.deleteAll();
      return;
    }

    const orphanKeys: string[] = [];
    for (const key of stored.keys()) {
      const playerId = key.startsWith(PLAYER_KEY_PREFIX) ? key.slice(PLAYER_KEY_PREFIX.length) : '';
      if (!playerId || !activeIds.has(playerId)) {
        orphanKeys.push(key);
      }
    }
    if (orphanKeys.length > 0) {
      await this.ctx.storage.delete(orphanKeys);
    }

    for (const attachment of activeAttachments) {
      const saved = stored.get(PLAYER_KEY_PREFIX + attachment.id);
      this.playersMap.set(attachment.id, {
        id: attachment.id,
        name: attachment.name,
        aiKey: attachment.aiKey,
        joinedAt: attachment.joinedAt,
        lastAiAt: saved?.lastAiAt ?? 0,
        aiScoreQuota: saved?.aiScoreQuota ?? 0,
        aiScoreUntil: saved?.aiScoreUntil ?? 0,
        kills: saved?.kills ?? 0,
        aiKills: saved?.aiKills ?? 0,
        aiCommands: saved?.aiCommands ?? 0,
        aiScore: saved?.aiScore ?? 0,
        state: saved?.state ? cleanPlayerState(saved.state) : defaultPlayerState(),
        pending: saved?.pending ? { ...saved.pending } : {},
        entities: cloneEntities(saved?.entities),
        lastAiReport: saved?.lastAiReport ? cleanAiReport(saved.lastAiReport) : undefined,
        rateAt: now,
        rateCount: 0,
        lastActionAt: 0,
        lastHitAt: 0,
        lastKillAt: 0,
        lastAiScoreAt: 0,
        lastPersistAt: now,
      });
    }
  }

  private toPersistedState(player: RoomPlayerState): PersistedPlayerState {
    const snapshot: PersistedPlayerState = {
      id: player.id,
      name: player.name,
      aiKey: player.aiKey,
      joinedAt: player.joinedAt,
      lastAiAt: player.lastAiAt,
      aiScoreQuota: player.aiScoreQuota,
      aiScoreUntil: player.aiScoreUntil,
      kills: player.kills,
      aiKills: player.aiKills,
      aiCommands: player.aiCommands,
      aiScore: player.aiScore,
      pending: { ...player.pending },
      entities: cloneEntities(player.entities),
    };
    if (player.state) {
      snapshot.state = {
        ...player.state,
        p: [player.state.p[0], player.state.p[1], player.state.p[2]],
      };
    }
    if (player.lastAiReport) {
      snapshot.lastAiReport = {
        ...player.lastAiReport,
        cheats: { ...player.lastAiReport.cheats },
      };
    }
    return snapshot;
  }

  private async persistPlayer(player: RoomPlayerState, now = Date.now()): Promise<void> {
    if (!this.playersMap.has(player.id)) return;
    player.lastPersistAt = now;
    await this.ctx.storage.put(PLAYER_KEY_PREFIX + player.id, this.toPersistedState(player));
  }

  private async maybePersistPlayer(player: RoomPlayerState, now: number): Promise<void> {
    if (now - player.lastPersistAt >= STATE_PERSIST_INTERVAL_MS) {
      await this.persistPlayer(player, now);
    }
  }

  private activeSockets(except?: WebSocket): WebSocket[] {
    return this.ctx.getWebSockets().filter(socket => socket !== except && socket.readyState === 1);
  }

  private playerForSocket(socket: WebSocket): RoomPlayerState | undefined {
    const attachment = this.readAttachment(socket);
    if (!attachment) return undefined;
    return this.playersMap.get(attachment.id);
  }

  private publicPlayer(player: RoomPlayerState): PublicPlayer {
    return {
      id: player.id,
      name: player.name,
      kills: player.kills,
      aiKills: player.aiKills,
      aiCommands: player.aiCommands,
      aiScore: player.aiScore,
      state: player.state,
    };
  }

  private players(except?: WebSocket): PublicPlayer[] {
    const list: PublicPlayer[] = [];
    for (const socket of this.activeSockets(except)) {
      const player = this.playerForSocket(socket);
      if (player) list.push(this.publicPlayer(player));
    }
    return list;
  }

  private leaderboard(except?: WebSocket): PublicPlayer[] {
    return this.players(except).sort(
      (a, b) => b.aiScore - a.aiScore || b.kills - a.kills || a.name.localeCompare(b.name),
    );
  }

  private entities(except?: WebSocket): SharedEntity[] {
    const list: SharedEntity[] = [];
    for (const socket of this.activeSockets(except)) {
      const player = this.playerForSocket(socket);
      if (player) list.push(...Object.values(player.entities));
    }
    return list;
  }

  private findEntityOwner(entityId: string): { socket: WebSocket; player: RoomPlayerState } | null {
    for (const candidate of this.activeSockets()) {
      const owner = this.playerForSocket(candidate);
      if (owner && entityId.startsWith(owner.id + '-') && owner.entities[entityId]) {
        return { socket: candidate, player: owner };
      }
    }
    return null;
  }

  private send(socket: WebSocket, data: unknown): void {
    try {
      if (socket.readyState === 1) socket.send(JSON.stringify(data));
    } catch {}
  }

  private broadcast(data: unknown, except?: WebSocket): void {
    const encoded = JSON.stringify(data);
    for (const socket of this.activeSockets(except)) {
      try {
        socket.send(encoded);
      } catch {}
    }
  }

  private broadcastPlayers(except?: WebSocket): void {
    this.broadcast({
      type: 'players',
      players: this.players(except),
      leaderboard: this.leaderboard(except),
    }, except);
  }

  private async remove(closingSocket: WebSocket): Promise<void> {
    const attachment = this.readAttachment(closingSocket);
    const existed = attachment ? this.playersMap.delete(attachment.id) : false;

    if (attachment && existed) {
      const remainingLeaderboard = this.leaderboard(closingSocket);
      this.broadcast({ type: 'leave', id: attachment.id, leaderboard: remainingLeaderboard }, closingSocket);
      this.broadcast({ type: 'owner_leave', id: attachment.id }, closingSocket);
      this.broadcastPlayers(closingSocket);
    }

    if (this.playersMap.size === 0 || this.activeSockets(closingSocket).length === 0) {
      this.playersMap.clear();
      await this.ctx.storage.deleteAll();
    } else if (attachment) {
      await this.ctx.storage.delete(PLAYER_KEY_PREFIX + attachment.id);
    }
  }

  private async ai(request: Request): Promise<Response> {
    const authorization = request.headers.get('Authorization') || '';
    const key = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';

    let matchedSocket: WebSocket | undefined;
    let matchedPlayer: RoomPlayerState | undefined;
    if (key) {
      for (const candidate of this.activeSockets()) {
        const player = this.playerForSocket(candidate);
        if (player && timingSafeEqualString(player.aiKey, key)) {
          matchedSocket = candidate;
          matchedPlayer = player;
        }
      }
    }

    if (!matchedSocket || !matchedPlayer) {
      return json({ error: 'AI key invalid or player offline' }, 401);
    }

    if (request.method === 'GET') {
      return json({
        ok: true,
        player: this.publicPlayer(matchedPlayer),
        report: matchedPlayer.lastAiReport || null,
      });
    }
    if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

    let body: { command?: unknown };
    try {
      body = await request.json();
    } catch {
      return json({ error: 'JSON body required' }, 400);
    }
    const command = cleanAiCommand(body.command);
    if (!command) return json({ error: 'Command required (max 512 chars)' }, 400);

    const now = Date.now();
    if (now - matchedPlayer.lastAiAt < AI_COMMAND_COOLDOWN_MS) {
      return json({ error: 'AI command rate limit', retryAfterMs: AI_COMMAND_COOLDOWN_MS }, 429);
    }

    matchedPlayer.lastAiAt = now;
    matchedPlayer.aiScoreUntil = now + AI_SCORE_WINDOW_MS;
    matchedPlayer.aiScoreQuota = Math.min(AI_SCORE_MAX_QUOTA, matchedPlayer.aiScoreQuota + AI_SCORE_QUOTA_PER_COMMAND);

    const requestId = crypto.randomUUID();
    matchedPlayer.pending[requestId] = now;
    matchedPlayer.pending = Object.fromEntries(
      Object.entries(matchedPlayer.pending)
        .filter(([, createdAt]) => now - createdAt < PENDING_TTL_MS)
        .slice(-MAX_PENDING_AI),
    );

    await this.persistPlayer(matchedPlayer, now);
    this.send(matchedSocket, { type: 'ai_command', requestId, command });
    return json({ ok: true, accepted: true, requestId, command, player: matchedPlayer.name }, 202);
  }

  async fetch(request: Request): Promise<Response> {
    if (!this.restoreComplete) await this.ready;

    const url = new URL(request.url);
    if (url.pathname === '/ai') return this.ai(request);
    if (url.pathname !== '/ws') return json({ error: 'Not Found' }, 404);
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return json({ error: 'WebSocket upgrade required' }, 426);
    }
    if (this.activeSockets().length >= MAX_PLAYERS) {
      return json({ error: 'Room full', maxPlayers: MAX_PLAYERS }, 409);
    }

    const pair = new WebSocketPair();
    const client = pair[0];
    const socket = pair[1];
    const id = token(3);
    const now = Date.now();

    const attachment: SessionAttachment = {
      id,
      name: `匿名队员-${id.toUpperCase()}`,
      aiKey: token(24),
      joinedAt: now,
    };

    const player: RoomPlayerState = {
      ...attachment,
      lastAiAt: 0,
      aiScoreQuota: 0,
      aiScoreUntil: 0,
      kills: 0,
      aiKills: 0,
      aiCommands: 0,
      aiScore: 0,
      pending: {},
      entities: {},
      rateAt: now,
      rateCount: 0,
      lastActionAt: 0,
      lastHitAt: 0,
      lastKillAt: 0,
      lastAiScoreAt: 0,
      lastPersistAt: now,
    };

    this.ctx.acceptWebSocket(socket);
    socket.serializeAttachment(attachment);
    this.playersMap.set(id, player);
    await this.persistPlayer(player, now);

    this.send(socket, {
      type: 'welcome',
      id,
      name: player.name,
      aiKey: player.aiKey,
      room: this.ctx.id.name,
      players: this.players(),
      leaderboard: this.leaderboard(),
      entities: this.entities(),
    });
    this.broadcast({ type: 'join', player: this.publicPlayer(player) }, socket);
    this.broadcastPlayers();
    return new Response(null, { status: 101, webSocket: client });
  }

  private applyEntityState(
    player: RoomPlayerState,
    value: unknown,
  ): { id: string; p: EntityVector; yaw: number; hp: number } | null {
    const state = cleanEntityState(value, player.id);
    if (!state) return null;
    const entity = player.entities[state.id];
    if (!entity) return null;
    entity.p = state.p;
    entity.yaw = state.yaw;
    entity.hp = state.hp;
    return state;
  }

  async webSocketMessage(socket: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (!this.restoreComplete) await this.ready;
    if (socket.readyState !== 1) return;

    const player = this.playerForSocket(socket);
    if (!player) return;

    const now = Date.now();
    if (now - player.rateAt >= WS_RATE_WINDOW_MS) {
      player.rateAt = now;
      player.rateCount = 0;
    }
    if (++player.rateCount > WS_MAX_MESSAGES_PER_SEC) return;

    if (typeof message !== 'string' || message.length > WS_MAX_MESSAGE_BYTES) return;
    let data: Record<string, unknown>;
    try {
      const parsed = JSON.parse(message);
      if (!parsed || typeof parsed !== 'object') return;
      data = parsed as Record<string, unknown>;
    } catch {
      return;
    }

    if (data.type === 'state') {
      const hadState = !!player.state;
      player.state = cleanPlayerState(data.state);
      this.broadcast({ type: 'player', id: player.id, state: player.state }, socket);
      if (!hadState) await this.persistPlayer(player, now);
      else await this.maybePersistPlayer(player, now);
    } else if (data.type === 'action') {
      if (now - player.lastActionAt < ACTION_COOLDOWN_MS) return;
      const action = cleanPlayerAction(data.action);
      if (!action) return;
      player.lastActionAt = now;
      this.broadcast({ type: 'action', id: player.id, action }, socket);
    } else if (data.type === 'entity_spawn') {
      if (Object.keys(player.entities).length >= MAX_ENTITIES_PER_PLAYER) return;
      const entity = cleanEntitySpawn(data.entity, player.id);
      if (!entity || player.entities[entity.id]) return;
      entity.ai = entity.ai && now <= player.aiScoreUntil;
      player.entities[entity.id] = entity;
      await this.persistPlayer(player, now);
      this.broadcast({ type: 'entity_spawn', entity }, socket);
    } else if (data.type === 'entity_state') {
      const updated = this.applyEntityState(player, data.state);
      if (!updated) return;
      this.broadcast({ type: 'entity_state', state: updated }, socket);
      await this.maybePersistPlayer(player, now);
    } else if (data.type === 'entity_states' && Array.isArray(data.states)) {
      const updatedList: Array<{ id: string; p: EntityVector; yaw: number; hp: number }> = [];
      for (const item of data.states.slice(0, MAX_ENTITIES_PER_PLAYER)) {
        const updated = this.applyEntityState(player, item);
        if (updated) updatedList.push(updated);
      }
      if (updatedList.length === 0) return;
      this.broadcast({ type: 'entity_states', states: updatedList }, socket);
      await this.maybePersistPlayer(player, now);
    } else if (data.type === 'entity_hit') {
      if (now - player.lastHitAt < HIT_COOLDOWN_MS) return;
      const id = String(data.id || '');
      const rawDamage = Number(data.damage);
      if (!id || !Number.isFinite(rawDamage) || rawDamage <= 0) return;
      const ownerEntry = this.findEntityOwner(id);
      if (!ownerEntry) return;
      player.lastHitAt = now;
      const damage = Math.min(MAX_HIT_DAMAGE, rawDamage);
      const ai = !!data.ai && now <= player.aiScoreUntil;
      this.send(ownerEntry.socket, { type: 'entity_hit', id, damage, from: player.id, ai });
    } else if (data.type === 'entity_action') {
      const id = String(data.id || '');
      if (!player.entities[id]) return;
      const action = cleanPlayerAction(data.action);
      if (!action) return;
      this.broadcast({ type: 'entity_action', id, action }, socket);
    } else if (data.type === 'entity_destroy') {
      const id = String(data.id || '');
      if (!player.entities[id]) return;
      delete player.entities[id];
      await this.persistPlayer(player, now);
      this.broadcast({
        type: 'entity_destroy',
        id,
        by: String(data.by || '').slice(0, 20),
        ai: !!data.ai,
      }, socket);
    } else if (data.type === 'kill') {
      if (now - player.lastKillAt < KILL_COOLDOWN_MS) return;
      player.lastKillAt = now;
      player.kills++;
      await this.persistPlayer(player, now);
      this.broadcastPlayers();
    } else if (data.type === 'ai_score') {
      if (now > player.aiScoreUntil || player.aiScoreQuota <= 0) return;
      if (now - player.lastAiScoreAt < AI_SCORE_COOLDOWN_MS) return;
      const kills = Math.min(
        player.aiScoreQuota,
        Math.min(AI_SCORE_MAX_PER_MSG, Math.max(0, Math.trunc(Number(data.kills) || 0))),
      );
      if (kills <= 0) return;
      player.lastAiScoreAt = now;
      player.aiScoreQuota -= kills;
      player.aiKills += kills;
      player.aiScore += kills * 100;
      await this.persistPlayer(player, now);
      this.broadcastPlayers();
    } else if (data.type === 'ai_result') {
      const requestId = String(data.requestId || '');
      const createdAt = player.pending[requestId];
      if (!createdAt || now - createdAt >= PENDING_TTL_MS) {
        if (createdAt) delete player.pending[requestId];
        return;
      }
      delete player.pending[requestId];
      const aiKills = Math.min(50, Math.max(0, Math.trunc(Number(data.kills) || 0)));
      player.aiKills += aiKills;
      player.aiCommands++;
      player.aiScore += aiKills * 100 + 5;
      player.lastAiReport = cleanAiReport(data.report);
      await this.persistPlayer(player, now);
      this.send(socket, { type: 'ai_ack', requestId, ok: true });
      this.broadcastPlayers();
    } else if (data.type === 'ping') {
      this.send(socket, { type: 'pong', at: now, sent: data.sent });
    }
  }

  async webSocketClose(socket: WebSocket, code?: number, reason?: string): Promise<void> {
    if (!this.restoreComplete) await this.ready;
    await this.remove(socket);
    try {
      socket.close(code || 1000, reason || '');
    } catch {}
  }

  async webSocketError(socket: WebSocket): Promise<void> {
    if (!this.restoreComplete) await this.ready;
    await this.remove(socket);
    try {
      socket.close(1011, 'WebSocket error');
    } catch {}
  }
}
