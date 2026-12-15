import { normalizeRoomCode } from './protocol.js';

/**
 * OMEGA / 虚空骑迹 匿名协同联机协议（见 Omega-COOP.md）。
 * 这里只放纯函数与常量，供 Worker 路由、OmegaRoom Durable Object 与测试共用。
 */

export const OMEGA_MAX_PLAYERS = 8;
export const OMEGA_MAX_NAME_CODE_POINTS = 12;
export const OMEGA_MAX_MESSAGE_BYTES = 8_192;
export const OMEGA_RATE_WINDOW_MS = 1_000;
export const OMEGA_MAX_MESSAGES_PER_SEC = 30;
export const OMEGA_EMOTE_COOLDOWN_MS = 1_200;

export const OMEGA_COLORS = [
  '#8fffe0',
  '#ffd58a',
  '#ff8b6b',
  '#b79bff',
  '#ff8fc4',
  '#7ad4ff',
  '#ffe9b0',
  '#d6c2ff',
] as const;

export const OMEGA_EMOTE_IDS = ['go', 'nice', 'wait', 'boost', 'love', 'help'] as const;
export type OmegaEmoteId = (typeof OMEGA_EMOTE_IDS)[number];

export const OMEGA_ROOM_NAME_PREFIX = 'omega:';

/** 角色 id（前端展示用）：默认 `tihu`，只接受 1..16 位小写字母/数字/连字符。 */
export const OMEGA_DEFAULT_CHAR = 'tihu';
export const OMEGA_MAX_CHAR_LENGTH = 16;

export const normalizeOmegaCode = normalizeRoomCode;

export function omegaRoomObjectName(code: string): string {
  return `${OMEGA_ROOM_NAME_PREFIX}${code}`;
}

export function omegaCodeFromObjectName(name: string | undefined): string | null {
  if (typeof name !== 'string' || !name) return null;
  const raw = name.startsWith(OMEGA_ROOM_NAME_PREFIX)
    ? name.slice(OMEGA_ROOM_NAME_PREFIX.length)
    : name;
  return normalizeOmegaCode(raw);
}

export interface OmegaRide {
  s: number;
  lat: number;
  speed: number;
  lean: number;
  boosting: boolean;
  score: number;
  combo: number;
  lap: number;
  sector: number;
}

export interface OmegaStats {
  gates: number;
  orbs: number;
  resonance: number;
  level: number;
}

export interface OmegaEvent {
  kind: 'gate' | 'orb';
  q: 0 | 1 | 2;
}

/**
 * WebSocket attachment：只保留轻量会话身份（< 2KB，实测 < 256B）。
 * - joined=false 表示连接已建立但尚未收到 hello，此时不参与任何广播。
 * - char 为角色 id（默认 `tihu`），随 hello 一起确定，供 Player/welcome/join 展示。
 */
export interface OmegaAttachment {
  id: string;
  name: string;
  color: string;
  slot: number;
  char: string;
  joined: boolean;
}

export interface OmegaPlayer extends OmegaAttachment {
  /** 最近一次 ride（仅内存；Hibernation 恢复后可缺省）。 */
  ride?: OmegaRide;
}

export const OMEGA_RIDE_DEFAULTS: OmegaRide = {
  s: 0,
  lat: 0,
  speed: 0,
  lean: 0,
  boosting: false,
  score: 0,
  combo: 1,
  lap: 1,
  sector: 0,
};

/** 初始/空房重置后的 stats：等级从 Lv.1 起。 */
export function emptyOmegaStats(): OmegaStats {
  return { gates: 0, orbs: 0, resonance: 0, level: 1 };
}

const CHAR_PATTERN = new RegExp(`^[a-z0-9-]{1,${OMEGA_MAX_CHAR_LENGTH}}$`);

/**
 * 清洗角色 id：trim + 小写后必须匹配 `[a-z0-9-]{1,16}`；缺失/非法一律回退 `tihu`。
 */
export function cleanOmegaChar(value: unknown): string {
  if (typeof value !== 'string') return OMEGA_DEFAULT_CHAR;
  const normalized = value.trim().toLowerCase();
  return CHAR_PATTERN.test(normalized) ? normalized : OMEGA_DEFAULT_CHAR;
}

export function truncateCodePoints(value: string, max: number): string {
  if (max <= 0) return '';
  const points = Array.from(value);
  return points.length <= max ? value : points.slice(0, max).join('');
}

// C0/C1 控制字符、零宽/双向控制、BOM、行分隔符：全部从名字里剔除。
const CONTROL_CHARS =
  /[\u0000-\u001F\u007F-\u009F\u061C\u180E\u200B-\u200F\u2028\u2029\u202A-\u202E\u2060-\u2069\uFEFF]/g;

/** 清洗玩家传入的名字；非法/清空后返回 null（调用方回退到默认星名）。 */
export function cleanOmegaName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const stripped = value.replace(CONTROL_CHARS, '').trim();
  if (!stripped) return null;
  const truncated = truncateCodePoints(stripped, OMEGA_MAX_NAME_CODE_POINTS).trim();
  return truncated.length > 0 ? truncated : null;
}

/** 默认匿名星名：`星旅-XX`（XX 为两位大写字母数字，由随机 id 派生）。 */
export function defaultOmegaStarName(id: string): string {
  const hex = /^[0-9a-fA-F]+$/.test(id) ? id : '00';
  const source = hex.length >= 4 ? hex.slice(0, 4) : hex.slice(0, 2).padEnd(2, '0');
  const suffix = (parseInt(source, 16) % 1296).toString(36).toUpperCase().padStart(2, '0');
  return `星旅-${suffix}`;
}

/**
 * 房间内去重（大小写不敏感）：重名时在截断后的名字末尾追加 2、3…，总长仍 ≤ 12 code points。
 * 房间最多 8 人，数字后缀 2..99 一定够用；末尾随机兜底仅用于极端异常。
 */
export function uniqueOmegaName(base: string, takenNames: Iterable<string>): string {
  const taken = new Set<string>();
  for (const name of takenNames) taken.add(name.toLowerCase());
  const fallbackBase = cleanOmegaName(base) ?? '星旅-00';
  if (!taken.has(fallbackBase.toLowerCase())) return fallbackBase;
  for (let suffixNumber = 2; suffixNumber <= 99; suffixNumber++) {
    const suffix = String(suffixNumber);
    const budget = Math.max(1, OMEGA_MAX_NAME_CODE_POINTS - suffix.length);
    const candidate = `${truncateCodePoints(fallbackBase, budget).trimEnd()}${suffix}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
  for (let attempt = 0; attempt < 100; attempt++) {
    const suffix = `-${Math.floor(Math.random() * 1296).toString(36).padStart(2, '0')}`;
    const candidate = `${truncateCodePoints(fallbackBase, OMEGA_MAX_NAME_CODE_POINTS - suffix.length).trimEnd()}${suffix}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
  return `${truncateCodePoints(fallbackBase, OMEGA_MAX_NAME_CODE_POINTS - 2)}99`;
}

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function clampInt(value: number, min: number, max: number): number {
  return Math.trunc(clamp(value, min, max));
}

/**
 * 白名单 + 夹取 ride。
 * - 位置 `s`、`lat` 必须为有限数字，否则整条 ride 视为畸形并忽略；
 * - 其余字段缺失/畸形时使用默认值（speed 0、lean 0、boosting false、score 0、combo 1、lap 1、sector 0）；
 * - 未知字段（含伪造的 id/name/t）一律丢弃；
 * - boosting 仅严格 `true` 为 true。
 */
export function cleanOmegaRide(value: unknown): OmegaRide | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  const s = numberOrNull(input.s);
  const lat = numberOrNull(input.lat);
  if (s === null || lat === null) return null;
  const speed = numberOrNull(input.speed) ?? OMEGA_RIDE_DEFAULTS.speed;
  const lean = numberOrNull(input.lean) ?? OMEGA_RIDE_DEFAULTS.lean;
  const score = numberOrNull(input.score) ?? OMEGA_RIDE_DEFAULTS.score;
  const combo = numberOrNull(input.combo) ?? OMEGA_RIDE_DEFAULTS.combo;
  const lap = numberOrNull(input.lap) ?? OMEGA_RIDE_DEFAULTS.lap;
  const sector = numberOrNull(input.sector) ?? OMEGA_RIDE_DEFAULTS.sector;
  return {
    s: clamp(s, 0, 3_200),
    lat: clamp(lat, -4, 4),
    speed: clamp(speed, 0, 60),
    lean: clamp(lean, -0.5, 0.5),
    boosting: input.boosting === true,
    score: clampInt(score, 0, 9_999_999),
    combo: clampInt(combo, 1, 8),
    lap: clampInt(lap, 1, 999),
    sector: clampInt(sector, 0, 3),
  };
}

/**
 * `event`：gate 的 q 只认 2/1，其余（含缺失/畸形）按 0；orb 的 q 恒为 0。
 * 未知 kind 返回 null（忽略）。
 */
export function cleanOmegaEvent(value: unknown): OmegaEvent | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  if (input.kind === 'gate') {
    const q = input.q === 2 ? 2 : input.q === 1 ? 1 : 0;
    return { kind: 'gate', q };
  }
  if (input.kind === 'orb') return { kind: 'orb', q: 0 };
  return null;
}

const EMOTE_ID_SET: ReadonlySet<string> = new Set(OMEGA_EMOTE_IDS);

export function cleanOmegaEmoteId(value: unknown): OmegaEmoteId | null {
  return typeof value === 'string' && EMOTE_ID_SET.has(value)
    ? (value as OmegaEmoteId)
    : null;
}

export const OMEGA_MAX_STAT_VALUE = 999_999_999;

function statInt(value: unknown, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.min(max, Math.max(0, Math.trunc(value)));
}

/**
 * 恢复/持久化校验 stats：非负整数，resonance 归一到 0..99（若历史数据 ≥100 则进位到 level）。
 */
export function cleanOmegaStats(value: unknown): OmegaStats {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return emptyOmegaStats();
  const input = value as Record<string, unknown>;
  const gates = statInt(input.gates, OMEGA_MAX_STAT_VALUE);
  const orbs = statInt(input.orbs, OMEGA_MAX_STAT_VALUE);
  let resonance = statInt(input.resonance, OMEGA_MAX_STAT_VALUE);
  let level = statInt(input.level, OMEGA_MAX_STAT_VALUE);
  if (level < 1) level = 1;
  if (resonance >= 100) {
    level = Math.min(OMEGA_MAX_STAT_VALUE, level + Math.floor(resonance / 100));
    resonance %= 100;
  }
  return { gates, orbs, resonance, level };
}

/**
 * 校验 WebSocket attachment（Hibernation 恢复时用）。损坏的 attachment 返回 null 而不是抛错。
 */
export function cleanOmegaAttachment(value: unknown): OmegaAttachment | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  const id = typeof input.id === 'string' ? input.id.trim() : '';
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(id)) return null;
  const slot = typeof input.slot === 'number' && Number.isInteger(input.slot) ? input.slot : -1;
  if (slot < 0 || slot >= OMEGA_MAX_PLAYERS) return null;
  if (typeof input.joined !== 'boolean') return null;
  const joined = input.joined;
  const name = cleanOmegaName(input.name);
  if (joined && !name) return null;
  const color =
    typeof input.color === 'string' && (OMEGA_COLORS as readonly string[]).includes(input.color)
      ? input.color
      : OMEGA_COLORS[slot]!;
  return {
    id,
    name: joined ? name! : '',
    color,
    slot,
    char: cleanOmegaChar(input.char),
    joined,
  };
}
