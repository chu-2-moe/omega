export const MAX_PLAYERS = 8;

export type Vec3 = [number, number, number];

export interface PlayerState {
  p: Vec3;
  yaw: number;
  pitch: number;
  weapon: string;
  hp: number;
  anim: string;
}

export interface PlayerAction {
  kind: 'shoot' | 'grenade' | 'melee';
  p: Vec3;
  d: Vec3;
  weapon: string;
}

export interface AiReport {
  weapon: string;
  credits: number;
  grenades: number;
  gameState: string;
  kills: number;
  output: string;
  error: string;
  cheats: { god: boolean; ammo: boolean; onehit: boolean };
}

const weapons = new Set(['rifle', 'pistol', 'shotgun', 'sniper']);
const animations = new Set(['idle', 'firing', 'reloading', 'switching', 'melee', 'sprinting', 'inspect']);
const actions = new Set(['shoot', 'grenade', 'melee']);

export function normalizeRoomCode(value: string): string | null {
  const code = value.trim().toUpperCase();
  return /^[A-Z0-9]{4,8}$/.test(code) ? code : null;
}

function number(value: unknown, min: number, max: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : 0;
}

function vector(value: unknown, min = -1000, max = 1000): Vec3 {
  const input = Array.isArray(value) ? value : [];
  return [number(input[0], min, max), number(input[1], min, max), number(input[2], min, max)];
}

export function cleanPlayerState(value: unknown): PlayerState {
  const input = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  return {
    p: vector(input.p, -200, 200),
    yaw: number(input.yaw, -20, 20),
    pitch: number(input.pitch, -2, 2),
    weapon: weapons.has(String(input.weapon)) ? String(input.weapon) : 'rifle',
    hp: number(input.hp, 0, 1000),
    anim: animations.has(String(input.anim)) ? String(input.anim) : 'idle',
  };
}

export function cleanPlayerAction(value: unknown): PlayerAction | null {
  const input = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const kind = String(input.kind);
  if (!actions.has(kind)) return null;
  const direction = vector(input.d, -1, 1);
  const length = Math.hypot(...direction);
  return {
    kind: kind as PlayerAction['kind'],
    p: vector(input.p, -200, 200),
    d: length > 0.001 ? direction.map(component => component / length) as Vec3 : [0, 0, -1],
    weapon: weapons.has(String(input.weapon)) ? String(input.weapon) : 'rifle',
  };
}

export function cleanAiCommand(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const command = value.trim();
  return command.length > 0 && command.length <= 512 && !command.includes('\0') ? command : null;
}

export function cleanAiReport(value: unknown): AiReport {
  const input = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const cheats = input.cheats && typeof input.cheats === 'object' ? input.cheats as Record<string, unknown> : {};
  return {
    weapon: weapons.has(String(input.weapon)) ? String(input.weapon) : 'rifle',
    credits: Math.trunc(number(input.credits, 0, 9999999)),
    grenades: Math.trunc(number(input.grenades, 0, 99)),
    gameState: String(input.gameState || 'unknown').slice(0, 20),
    kills: Math.trunc(number(input.kills, 0, 999999)),
    output: String(input.output || '').slice(0, 500),
    error: String(input.error || '').slice(0, 300),
    cheats: { god: !!cheats.god, ammo: !!cheats.ammo, onehit: !!cheats.onehit },
  };
}
