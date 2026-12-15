/* OMEGA v2.1 「幻想狂咲」— pure air / trick / star-hoop rules.
 * No DOM, no Three.js, deterministic: shared by main.js and dev tests.
 * M4 director's rules (dev/m4-v21-brief.md):
 *   星旋 STAR SPIN +240×combo · 星翻 STAR FLIP +360×combo · 双花式 TWIN TRICK +720×combo
 *   稳落 +40 · 倒悬落地 +80 · 侧壁骑 +180（每 0.5s +30，封顶 +360）· 天顶骑 +320
 *   星圈 SKY HOOP: air +160×combo, wall +180×combo, ceiling +240×combo
 */

export const AIR_GRAVITY = 23.5;
export const JUMP_V = 9.9;
export const JUMP_BOOST_V = 11.9;
export const SPIN_RATE = 8.0;
export const FLIP_RATE = 8.4;
export const SPIN_MAX = Math.PI * 2;
export const FLIP_MAX = Math.PI * 2;
export const SPIN_DONE = SPIN_MAX * 0.9;   // honest ~360° label: ≥324° counts as a full rotation
export const FLIP_DONE = FLIP_MAX * 0.9;
export const WALL_ANGLE = 1.0;         // ~57°: on the wall
export const CEIL_ANGLE = 1.75;        // ~100°: past vertical, near ceiling
export const WALL_MIN_T = 0.28;        // seconds on wall before award
export const WALL_TICK = 0.5;
export const WALL_TICK_BONUS = 30;
export const WALL_TICK_CAP = 360;
export const TRICK_BONUS = Object.freeze({
  spin: 240, flip: 360, twin: 720, clean: 40, ceilingLand: 80,
  wall: 180, ceil: 320, wallTick: 30, wallCap: 360
});

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function createAir() {
  return { y: 0, vy: 0, active: false, t: 0, spin: 0, flip: 0, jumpAt: 0, landedAt: 0 };
}

export function resetAir(air) {
  if (!air) return;
  air.y = 0; air.vy = 0; air.active = false; air.t = 0; air.spin = 0; air.flip = 0; air.landedAt = 0;
}

/** Launch if grounded. boostJump makes a higher jump (Shift held at take-off). */
export function launchAir(air, speed, boostJump, now) {
  const kmhBoost = clamp(((Number(speed) || 0) - 23) / 33, 0, 1) * 0.6;
  air.active = true;
  air.y = 0.001;
  air.vy = (boostJump ? JUMP_BOOST_V : JUMP_V) + kmhBoost;
  air.t = 0;
  air.spin = 0;
  air.flip = 0;
  air.jumpAt = now || 0;
  air.landedAt = 0;
  return air;
}

/**
 * Advance airborne physics + trick rotation. Returns true on the landing frame.
 * input: { steer:-1..1, boost:boolean } (steer spins, boost flips).
 */
export function stepAir(air, input, dt) {
  if (!air || !air.active) return false;
  air.t += dt;
  air.vy -= AIR_GRAVITY * dt;
  air.y += air.vy * dt;
  if (input) {
  const sIn = clamp((input.steer || 0) / 0.72, -1, 1); // keyboard steer is scaled to 0.72; normalize for tricks
  if (Math.abs(sIn) > 0.1) {
    air.spin = clamp(air.spin + sIn * SPIN_RATE * dt, -SPIN_MAX, SPIN_MAX);
    }
    if (input.boost) air.flip = clamp(air.flip + FLIP_RATE * dt, 0, FLIP_MAX);
  }
  if (air.y <= 0 && air.vy < 0) {
    air.y = 0; air.vy = 0; air.active = false; air.landedAt = air.t;
    return true;
  }
  return false;
}

/** Evaluate landing trick: twin > spin > flip; plus clean/ceiling bonuses. */
export function trickResult(air, ceiling) {
  const spin = Math.abs(air.spin) >= SPIN_DONE ? 1 : 0;
  const flip = air.flip >= FLIP_DONE ? 1 : 0;
  const twin = spin && flip ? 1 : 0;
  let base = 0;
  let label = '';
  let en = '';
  if (twin) { base = TRICK_BONUS.twin; label = '双花式 · 星旋 + 星翻'; en = 'TWIN TRICK'; }
  else if (spin) { base = TRICK_BONUS.spin; label = '星旋 360°'; en = 'STAR SPIN'; }
  else if (flip) { base = TRICK_BONUS.flip; label = '星翻 360°'; en = 'STAR FLIP'; }
  const airTime = air.landedAt || air.t || 0;
  let clean = 0;
  if (airTime >= 0.2) clean = TRICK_BONUS.clean;
  let ceil = 0;
  if (Math.abs(ceiling || 0) >= CEIL_ANGLE) ceil = TRICK_BONUS.ceilingLand;
  return {
    spin, flip, twin, base, label, en,
    clean, ceiling: ceil,
    airTime: +airTime.toFixed(2),
    total: base + clean + ceil,
    hasTrick: !!(spin || flip)
  };
}

/** Does this star hoop connect with the rider at the current (post-step) state? */
export function ringTouches(ring, bike, air) {
  if (!ring || !bike) return false;
  const airRing = ring.kind === 'air';
  const latTol = airRing ? 1.7 : 1.35;
  const hTol = airRing ? 1.6 : 1.55;
  const h = air ? Math.max(0, air.y || 0) : 0;
  if (Math.abs(bike.lat - ring.lat) > latTol) return false;
  if (Math.abs(h - ring.h) > hTol) return false;
  if (airRing && h < 0.8) return false;
  return true;
}

/** Wall/ceiling ride award state per tunnel + side. */
export function createWallState() {
  return { tunnel: null, side: 0, t: 0, wall: false, ceil: false, tickT: 0, tickPaid: 0, level: 0 };
}

export function resetWallState(ws) {
  if (!ws) return;
  ws.tunnel = null; ws.side = 0; ws.t = 0; ws.wall = false; ws.ceil = false;
  ws.tickT = 0; ws.tickPaid = 0; ws.level = 0;
}

/**
 * Track wall/ceiling ride time and return one-shot awards for this frame.
 * ctx: { tunnelId, side, angle, tunnelWeight }
 * Returns { wall, ceil, tick, level } where each is 0 or 1 (award flags).
 */
export function stepWallAward(ws, ctx, dt) {
  const out = { wall: 0, ceil: 0, tick: 0, level: 0 };
  const active = ctx && ctx.tunnelWeight > 0.55 && ctx.angle >= WALL_ANGLE && ctx.side !== 0;
  if (!active) {
    ws.t = Math.max(0, ws.t - dt * 2.5);
    if (ws.t <= 0) {
      ws.tunnel = null; ws.side = 0; ws.wall = false; ws.ceil = false; ws.tickT = 0; ws.tickPaid = 0; ws.level = 0;
    }
    return out;
  }
  if (ws.tunnel !== ctx.tunnelId || ws.side !== ctx.side) {
    ws.tunnel = ctx.tunnelId; ws.side = ctx.side; ws.t = 0; ws.wall = false; ws.ceil = false;
    ws.tickT = 0; ws.tickPaid = 0; ws.level = 0;
  }
  ws.t += dt;
  if (ws.t >= WALL_MIN_T && !ws.wall) { ws.wall = true; out.wall = 1; out.level = 1; }
  if (ws.t >= WALL_MIN_T && ctx.angle >= CEIL_ANGLE && !ws.ceil) { ws.ceil = true; out.ceil = 1; out.level = 2; }
  if (ws.wall) {
    ws.tickT += dt;
    while (ws.tickT >= WALL_TICK && ws.tickPaid < WALL_TICK_CAP) {
      ws.tickT -= WALL_TICK;
      ws.tickPaid += WALL_TICK_BONUS;
      out.tick = 1;
    }
  }
  return out;
}
