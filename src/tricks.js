/* OMEGA v3.0 「幻想狂想曲」— pure air / trick / star-hoop rules.
 * No DOM, no Three.js, deterministic: shared by main.js and dev tests.
 *
 * v2.1 baseline (M4 director's rules):
 *   星旋 +240×combo · 星翻 +360×combo · 双花式 +720×combo
 *   稳落 +40 · 倒悬落地 +80 · 侧壁骑 +180（每 0.5s +30，封顶 +360）· 天顶骑 +320
 *   星圈 SKY HOOP: air +160×combo, wall +180×combo, ceiling +240×combo
 * v3.0 additions:
 *   多段星旋 360/720/1080 · 多段星翻 360/720 · 三花式 / 四花式
 *   二段跳 / 三段跳（特性）· 超级跳 · 星落猛击 +120 · 星翼滑翔（减重力）
 *   前空翻 / 后空翻（↑ / ↓）与星翻（K）统一计入翻转
 */

export const AIR_GRAVITY = 23.5;
export const JUMP_V = 9.9;
export const JUMP_BOOST_V = 11.9;      // legacy export; now "super jump" (W/↑ + Space)
export const AIR_JUMP_V = 9.35;        // double / triple jump impulse
export const SLAM_VY = -19.5;
export const GLIDE_FALL_CAP = -4.6;
export const SPIN_RATE = 8.0;
export const FLIP_RATE = 8.4;
export const SPIN_MAX = Math.PI * 6;   // up to 3 rotations (1080°)
export const FLIP_MAX = Math.PI * 4;   // up to 2 flips (720°)
export const SPIN_DONE = Math.PI * 2 * 0.9;   // ≥324° counts as one full rotation
export const FLIP_DONE = Math.PI * 2 * 0.9;
export const WALL_ANGLE = 1.0;         // ~57°: on the wall
export const CEIL_ANGLE = 1.75;        // ~100°: past vertical, near ceiling
export const WALL_MIN_T = 0.28;        // seconds on wall before award
export const WALL_TICK = 0.5;
export const WALL_TICK_BONUS = 30;
export const WALL_TICK_CAP = 360;
export const TRICK_BONUS = Object.freeze({
  spin: 240, flip: 360, twin: 720, twinBonus: 120,
  clean: 40, ceilingLand: 80, slam: 120,
  wall: 180, ceil: 320, wallTick: 30, wallCap: 360
});

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const TAU = Math.PI * 2;

export function createAir() {
  return {
    y: 0, vy: 0, active: false, t: 0, spin: 0, flip: 0, jumpAt: 0, landedAt: 0,
    jumps: 0, slam: false, glideT: 0, gliding: false, flipStyle: 'star'
  };
}

export function resetAir(air) {
  if (!air) return;
  air.y = 0; air.vy = 0; air.active = false; air.t = 0; air.spin = 0; air.flip = 0; air.landedAt = 0;
  air.jumps = 0; air.slam = false; air.glideT = 0; air.gliding = false;
}

/** Launch if grounded. boostJump = super jump (W/↑ held at take-off). */
export function launchAir(air, speed, boostJump, now) {
  const kmhBoost = clamp(((Number(speed) || 0) - 23) / 33, 0, 1) * 0.6;
  air.active = true;
  air.y = 0.001;
  air.vy = (boostJump ? JUMP_BOOST_V : JUMP_V) + kmhBoost;
  air.t = 0;
  air.spin = 0;
  air.flip = 0;
  air.flipStyle = 'star';
  air.jumpAt = now || 0;
  air.landedAt = 0;
  air.jumps = 1;
  air.slam = false;
  air.glideT = 0;
  air.gliding = false;
  return air;
}

/** Second (or third, with extraJump) air jump. Returns true if it fired. */
export function airJump(air, speed, superJump, maxJumps = 2) {
  if (!air || !air.active) return false;
  if ((air.jumps || 1) >= maxJumps) return false;
  const kmhBoost = clamp(((Number(speed) || 0) - 23) / 33, 0, 1) * 0.45;
  air.jumps = (air.jumps || 1) + 1;
  air.vy = Math.max(air.vy, 0) * 0.25 + (superJump ? JUMP_BOOST_V * 0.9 : AIR_JUMP_V) + kmhBoost;
  air.slam = false;
  air.y = Math.max(air.y, 0.02);
  return true;
}

/** Begin a dive / star slam (S/↓ + Space while airborne). */
export function startSlam(air) {
  if (!air || !air.active) return false;
  air.slam = true;
  air.vy = Math.min(air.vy, SLAM_VY);
  air.y = Math.max(air.y, 0.02);
  return true;
}

/**
 * Advance airborne physics + trick rotation. Returns true on the landing frame.
 * input: { steer:-1..1, flip:boolean, glide:boolean, glideFactor:0.2..1 }
 * Legacy callers may pass { boost:true } for flip — supported when flip is undefined.
 */
export function stepAir(air, input, dt) {
  if (!air || !air.active) return false;
  air.t += dt;
  // v3.0 — a star slam always wins over glide (Codex review): no fall-speed cap while diving.
  const gliding = !!(input && input.glide && !air.slam && air.vy <= 0.5);
  air.gliding = gliding;
  let g = AIR_GRAVITY;
  if (gliding) {
    const gf = clamp(Number(input.glideFactor) || 0.42, 0.18, 1);
    g *= gf;
    air.glideT += dt;
  }
  air.vy -= g * dt;
  if (gliding && air.vy < GLIDE_FALL_CAP) air.vy = GLIDE_FALL_CAP;
  air.y += air.vy * dt;
  if (input) {
    const sIn = clamp((input.steer || 0) / 0.72, -1, 1); // keyboard steer is scaled to 0.72; normalize for tricks
    if (Math.abs(sIn) > 0.1) {
      air.spin = clamp(air.spin + sIn * SPIN_RATE * dt, -SPIN_MAX, SPIN_MAX);
    }
    const wantFlip = input.flip !== undefined ? !!input.flip : !!(input.boost);
    if (wantFlip) {
      // signed flip: +1 = 前空翻/星翻, -1 = 后空翻 (Codex review: ↑/↓ must not feel identical)
      const dir = Number(input.flipDir) < 0 ? -1 : 1;
      if (input.flipStyle) air.flipStyle = input.flipStyle;
      air.flip = clamp(air.flip + dir * FLIP_RATE * dt, -FLIP_MAX, FLIP_MAX);
    }
  }
  if (air.y <= 0 && air.vy < 0) {
    air.y = 0; air.vy = 0; air.active = false; air.landedAt = air.t;
    return true;
  }
  return false;
}

/** Evaluate landing trick: multi-tier spin/flip + combos + slam + clean/ceiling. */
export function trickResult(air, ceiling) {
  const spinCount = Math.min(3, Math.floor((Math.abs(air.spin) + 0.1 * TAU) / TAU));
  const flipAbs = Math.abs(air.flip || 0);
  const flipCount = Math.min(2, Math.floor((flipAbs + 0.1 * TAU) / TAU));
  const flipStyle = air.flipStyle || 'star';
  const flipName = flipStyle === 'back' ? '后空翻' : flipStyle === 'front' ? '前空翻' : '星翻';
  const flipEn = flipStyle === 'back' ? 'BACK FLIP' : flipStyle === 'front' ? 'FRONT FLIP' : 'STAR FLIP';
  const twin = !!(spinCount && flipCount);
  const slam = !!air.slam;
  let base = spinCount * TRICK_BONUS.spin + flipCount * TRICK_BONUS.flip;
  if (twin) base += TRICK_BONUS.twinBonus;
  if (slam) base += TRICK_BONUS.slam;
  let label = '';
  let en = '';
  if (twin) {
    if (spinCount >= 2 && flipCount >= 2) { label = '四花式 · 星旋 720 + 双翻'; en = 'QUAD TRICK'; }
    else if (spinCount + flipCount >= 3) {
      label = spinCount >= 2 ? `三花式 · 星旋 720 + ${flipName}` : '三花式 · 星旋 + 双翻';
      en = 'TRIPLE TRICK';
    }
    else { label = `双花式 · 星旋 + ${flipName}`; en = 'TWIN TRICK'; }
  } else if (spinCount >= 3) { label = '星旋 1080°'; en = 'STAR SPIN ×3'; }
  else if (spinCount === 2) { label = '星旋 720°'; en = 'STAR SPIN ×2'; }
  else if (spinCount === 1) { label = '星旋 360°'; en = 'STAR SPIN'; }
  else if (flipCount >= 2) { label = `${flipName} 720°`; en = `${flipEn} ×2`; }
  else if (flipCount === 1) { label = `${flipName} 360°`; en = flipEn; }
  if (slam) {
    if (label) { label += ' + 星落猛击'; en += ' + STAR SLAM'; }
    else { label = '星落猛击 · STAR SLAM'; en = 'STAR SLAM'; }
  }
  const airTime = air.landedAt || air.t || 0;
  let clean = 0;
  // v3.0 (Kimi review) — 稳落 requires the bike to actually land upright: the remaining
  // partial rotation after the last full turn must be within ~40°, otherwise it's a
  // mid-flip landing and no clean bonus is granted.
  // (Kimi review) use the nearest full turn even when count is 0, so a half flip /
  // sub-360° partial rotation never counts as an upright landing.
  const spinRes = Math.abs(Math.abs(air.spin || 0) - Math.round(Math.abs(air.spin || 0) / TAU) * TAU);
  const flipRes = Math.abs(Math.abs(air.flip || 0) - Math.round(Math.abs(air.flip || 0) / TAU) * TAU);
  const upright = spinRes <= 0.7 && flipRes <= 0.7;
  if (airTime >= 0.2 && upright) clean = TRICK_BONUS.clean;
  let ceil = 0;
  if (Math.abs(ceiling || 0) >= CEIL_ANGLE) ceil = TRICK_BONUS.ceilingLand;
  return {
    spin: spinCount ? 1 : 0, flip: flipCount ? 1 : 0, twin,
    spinCount, flipCount, slam,
    base, label, en,
    clean, ceiling: ceil,
    airTime: +airTime.toFixed(2),
    glideT: +(air.glideT || 0).toFixed(2),
    total: base + clean + ceil,
    hasTrick: !!(spinCount || flipCount || slam)
  };
}

/** Does this star hoop connect with the rider at the current (post-step) state? */
export function ringTouches(ring, bike, air, radiusMul = 1) {
  if (!ring || !bike) return false;
  const rm = clamp(Number(radiusMul) || 1, 0.8, 1.6);
  const airRing = ring.kind === 'air';
  const latTol = (airRing ? 1.7 : 1.35) * rm;
  const hTol = (airRing ? 1.6 : 1.55) * rm;
  const h = air ? Math.max(0, air.y || 0) : 0;
  if (Math.abs(bike.lat - ring.lat) > latTol) return false;
  if (Math.abs(h - ring.h) > hTol) return false;
  if (airRing && h < 0.8 / rm) return false;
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
