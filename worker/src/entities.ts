export type EntityKind = 'tank' | 'turret' | 'drone' | 'wall' | 'crate' | 'custom';
export type EntityVector = [number, number, number];

export interface SharedEntity {
  id: string;
  owner: string;
  kind: EntityKind;
  p: EntityVector;
  yaw: number;
  hp: number;
  maxHp: number;
  color: number;
  size: EntityVector;
  damage: number;
  speed: number;
  range: number;
  ai: boolean;
}

const kinds = new Set(['tank', 'turret', 'drone', 'wall', 'crate', 'custom']);

function finite(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

function vector(value: unknown, fallback: EntityVector, min: number, max: number): EntityVector {
  const input = Array.isArray(value) ? value : [];
  return [
    finite(input[0], fallback[0], min, max),
    finite(input[1], fallback[1], min, max),
    finite(input[2], fallback[2], min, max),
  ];
}

export function cleanEntitySpawn(value: unknown, owner: string): SharedEntity | null {
  const input = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const id = String(input.id || '');
  const kind = String(input.kind) as EntityKind;
  if (!/^[\w-]{8,80}$/.test(id) || !id.startsWith(owner + '-') || !kinds.has(kind)) return null;
  const maxHp = Math.trunc(finite(input.maxHp, kind === 'tank' ? 600 : 200, 1, 100000));
  return {
    id,
    owner,
    kind,
    p: vector(input.p, [0, 0, 0], -200, 200),
    yaw: finite(input.yaw, 0, -20, 20),
    hp: Math.trunc(finite(input.hp, maxHp, 1, maxHp)),
    maxHp,
    color: Math.trunc(finite(input.color, 0x78d99a, 0, 0xffffff)),
    size: vector(input.size, [1, 1, 1], 0.05, 20),
    damage: finite(input.damage, kind === 'tank' ? 42 : 24, 1, 9999),
    speed: finite(input.speed, kind === 'drone' ? 5 : 3.5, 0, 30),
    range: finite(input.range, 38, 1, 150),
    ai: !!input.ai,
  };
}

export function cleanEntityState(value: unknown, owner: string): { id: string; p: EntityVector; yaw: number; hp: number } | null {
  const input = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const id = String(input.id || '');
  if (!id.startsWith(owner + '-')) return null;
  return {
    id,
    p: vector(input.p, [0, 0, 0], -200, 200),
    yaw: finite(input.yaw, 0, -20, 20),
    hp: Math.trunc(finite(input.hp, 1, 0, 100000)),
  };
}
