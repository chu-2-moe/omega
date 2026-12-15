/* OMEGA / 虚空骑迹 — shared core (Rust/WASM track + bike physics, with JS fallback).
 *
 * Usage:
 *   import { initCore } from './core.js';
 *   const core = await initCore();
 *   core.wasm            // true if the embedded Rust wasm is running, false for JS fallback
 *   core.trackX(s)       // track centre X (m) at distance s
 *   core.trackY(s)       // track centre Y offset (m, within ±1.2)
 *   const bike = core.createBike();            // s=60, lat=0, speed=23, boost=1
 *   core.stepBike(bike, dt, { steer: 0, throttle: 0.5, brake: 0, boost: false });
 *   core.resetBike(bike, s, lat, speed)        // optional convenience (wasm bike_reset)
 *
 * `bike` is a plain object:
 *   { s, lat, speed, latVel, lean, steer, boost, boosting, wheel, crank, wall,
 *     boostActive }
 *   - s        distance along track (m)
 *   - lat      lateral offset (m, + = right, clamped ±3.5)
 *   - speed    forward speed (m/s, 0..56)
 *   - latVel   lateral velocity (m/s)
 *   - lean     roll (rad, + = right, ±0.42)
 *   - steer    smoothed steering (-1..1)
 *   - boost    boost energy (0..1; writable — e.g. refill on gates)
 *   - boosting boolean: boost is firing this step
 *   - wheel    wheel angle (rad)
 *   - crank    crank angle (rad, fixie: wheel / 4.14)
 *   - wall     boundary-hit pulse (0..1, decays every step; useful for sparks)
 *   - boostActive boolean: boost input is currently held (may be empty)
 *
 * `input` = { steer:-1..1, throttle:0..1, brake:0..1, boost:boolean } (all optional).
 * `stepBike` returns 1 when the step was applied, 0 when dt <= 0 / non-finite.
 *
 * WASM: `globalThis.__OMEGA_WASM_B64__` (base64 injected by build.mjs) is decoded and
 * instantiated; if it is missing or fails, the behaviour-identical JS fallback runs.
 * The fallback mirrors rust/omega_core.rs formula-for-formula: f64 internal math with
 * f32 state storage at every step boundary, so both paths agree to ~1e-4.
 *
 * Physics (src/core.js and rust/omega_core.rs share these constants):
 *   speed target: brake>0 ? min(speed,7) : min(23 + throttle*18 + (boosting?15:0), 56)
 *   accel = clamp((target - speed) * 2.8, ±16) m/s²
 *   latVel -> steer*8.5 (smoothed), lat clamped ±3.5 with bounce (e=0.35) + wall pulse
 *   lean -> clamp(0.18*steer + 0.20*latVel/8.5 + curv*v²/9.81, ±0.42), smoothed 8/s
 *   boost: fires while held (and not braking) above 0.02 energy; drains 0.26/s;
 *          passive regen 0.035/s when the boost input is not held
 *   wheel += speed/0.34*dt;  crank += speed/(0.34*4.14)*dt
 *
 * Owned by rust-core; do not edit other modules here.
 */

const TAU = Math.PI * 2;

// --- track -----------------------------------------------------------------
// x(s) = Σ A sin(TAU*s/W + P), y(s) = Σ A sin(TAU*s/W + P).
// All wavelengths divide 2400 (the course length) so the track is seamless across
// the 2400 -> 0 lap wrap. trackY stays within ±1.2 m.
const TX_A = [11.0, 4.6, 1.25];
const TX_W = [800.0, 300.0, 150.0];
const TX_P = [0.35, 1.25, 2.4];
const TY_A = [0.72, 0.48];
const TY_W = [300.0, 150.0];
const TY_P = [0.6, 1.9];

function trackX64(s) {
  let x = 0;
  for (let i = 0; i < 3; i++) x += TX_A[i] * Math.sin((TAU * s) / TX_W[i] + TX_P[i]);
  return x;
}

function trackY64(s) {
  let y = 0;
  for (let i = 0; i < 2; i++) y += TY_A[i] * Math.sin((TAU * s) / TY_W[i] + TY_P[i]);
  return y;
}

// Signed analytic curvature (1/m, + = turning right): x'' / (1 + x'^2)^(3/2).
// Same formula as rust/omega_core.rs::track_curvature (used for lean).
function trackCurvature64(s) {
  let d1 = 0;
  let d2 = 0;
  for (let i = 0; i < 3; i++) {
    const k = TAU / TX_W[i];
    const phase = (TAU * s) / TX_W[i] + TX_P[i];
    const sn = Math.sin(phase);
    const cs = Math.cos(phase);
    d1 += TX_A[i] * k * cs;
    d2 += -TX_A[i] * k * k * sn;
  }
  const q = 1 + d1 * d1;
  return d2 / (q * Math.sqrt(q));
}

// --- physics constants (mirror rust/omega_core.rs) --------------------------
export const CORE_CONSTANTS = Object.freeze({
  wheelRadius: 0.34,
  gearRatio: 4.14,
  latMax: 3.5,
  latSpeedMax: 8.5,
  cruiseSpeed: 23,
  throttleGain: 18,
  boostBonus: 15,
  speedMax: 56,
  brakeSpeed: 7,
  accelResponse: 2.8,
  accelMax: 16,
  steerRate: 14,
  latRate: 13,
  leanRate: 8,
  leanMax: 0.42,
  leanSteerGain: 0.18,
  leanLatvelGain: 0.2,
  leanCurvMax: 0.38,
  gravity: 9.81,
  boostDrain: 0.26,
  boostRegen: 0.035,
  boostEngage: 0.02,
  wallBounce: 0.35,
  wallDecay: 7,
  wallMinImpact: 0.05,
  maxDt: 0.1,
  resetS: 60,
  resetSpeed: 23,
  stateLen: 16,
  trackLength: 2400,
  trackYMax: 1.2
});

const {
  wheelRadius: WHEEL_R,
  gearRatio: GEAR_RATIO,
  latMax: LAT_MAX,
  latSpeedMax: LAT_SPEED_MAX,
  cruiseSpeed: SPEED_CRUISE,
  throttleGain: THROTTLE_GAIN,
  boostBonus: BOOST_BONUS,
  speedMax: SPEED_MAX,
  brakeSpeed: BRAKE_SPEED,
  accelResponse: ACCEL_RESPONSE,
  accelMax: ACCEL_MAX,
  steerRate: STEER_RATE,
  latRate: LAT_RATE,
  leanRate: LEAN_RATE,
  leanMax: LEAN_MAX,
  leanSteerGain: LEAN_STEER_GAIN,
  leanLatvelGain: LEAN_LATVEL_GAIN,
  leanCurvMax: LEAN_CURV_MAX,
  gravity: GRAVITY,
  boostDrain: BOOST_DRAIN,
  boostRegen: BOOST_REGEN,
  boostEngage: BOOST_ENGAGE,
  wallBounce: WALL_BOUNCE,
  wallDecay: WALL_DECAY,
  wallMinImpact: WALL_MIN_IMPACT,
  maxDt: MAX_DT,
  resetS: RESET_S_DEFAULT,
  resetSpeed: RESET_SPEED_DEFAULT,
  stateLen: STATE_LEN
} = CORE_CONSTANTS;

// State layout, must match rust/omega_core.rs ST_* indices.
export const STATE_FIELDS = Object.freeze([
  's', 'lat', 'speed', 'latVel', 'lean', 'steer', 'boost', 'boosting',
  'wheel', 'crank', 'wall', 'boostActive', 'reserved', 'reserved', 'reserved', 'reserved'
]);

// --- helpers ----------------------------------------------------------------
const f32 = Math.fround;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function finiteOr(v, fallback) {
  v = +v;
  return Number.isFinite(v) ? v : fallback;
}

function sanitizeInput(v, lo, hi, fallback) {
  const n = +v;
  if (!Number.isFinite(n)) return fallback;
  return clamp(n, lo, hi);
}

function sanitizeBoost(v) {
  if (typeof v === 'number') return v > 0.5 ? 1 : 0;
  return v ? 1 : 0;
}

const EMPTY_INPUT = Object.freeze({ steer: 0, throttle: 0, brake: 0, boost: false });
const REQUIRED_WASM_EXPORTS = ['track_x', 'track_y', 'bike_state_ptr', 'bike_reset', 'bike_step', 'memory'];

// --- base64 + wasm loading ---------------------------------------------------
function decodeBase64(b64) {
  let s = String(b64).trim();
  if (s.startsWith('data:')) {
    const comma = s.indexOf(',');
    if (comma >= 0) s = s.slice(comma + 1);
  }
  s = s.replace(/\s+/g, '');
  if (typeof atob === 'function') {
    const bin = atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(s, 'base64');
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }
  throw new Error('no base64 decoder available');
}

async function instantiateWasm(b64) {
  if (typeof WebAssembly === 'undefined' || typeof WebAssembly.instantiate !== 'function') {
    throw new Error('WebAssembly unavailable');
  }
  let bytes;
  if (b64 instanceof ArrayBuffer) {
    bytes = new Uint8Array(b64);
  } else if (ArrayBuffer.isView(b64)) {
    bytes = new Uint8Array(b64.buffer, b64.byteOffset, b64.byteLength);
  } else {
    bytes = decodeBase64(b64);
  }
  if (!bytes || bytes.length < 8) throw new Error('empty wasm payload');
  const result = await WebAssembly.instantiate(bytes, {});
  const ex = result && result.instance ? result.instance.exports : result.exports;
  if (!ex) throw new Error('wasm instantiate returned no exports');
  for (const name of REQUIRED_WASM_EXPORTS) {
    if (name === 'memory') {
      if (!ex.memory || !(ex.memory.buffer instanceof ArrayBuffer)) throw new Error('wasm memory export missing');
    } else if (typeof ex[name] !== 'function') {
      throw new Error('wasm export missing: ' + name);
    }
  }
  // Smoke test: the module must actually work before we trust it.
  const ptr = ex.bike_state_ptr();
  const len = typeof ex.bike_state_len === 'function' ? ex.bike_state_len() : STATE_LEN;
  if (!Number.isInteger(ptr) || ptr <= 0 || ptr % 4 !== 0) throw new Error('bad bike_state_ptr');
  if (len !== STATE_LEN) throw new Error('unexpected wasm state length: ' + len);
  if (!Number.isFinite(ex.track_x(60)) || !Number.isFinite(ex.track_y(60))) throw new Error('track exports not finite');
  return ex;
}

let warnedFallback = false;
function warnFallback(err) {
  if (warnedFallback) return;
  warnedFallback = true;
  if (typeof console !== 'undefined' && console.warn) {
    console.warn('[omega] wasm core unavailable — using JS fallback:', err && err.message ? err.message : err);
  }
}

// --- fallback bike step (mirror of rust/omega_core.rs::bike_step) ------------
function stepBikeFallback(bike, dtIn, steerIn, throttleIn, brakeIn, boostIn) {
  // wasm passes arguments/state as f32; emulate with Math.fround.
  const dtRaw = f32(dtIn);
  if (!Number.isFinite(dtRaw) || dtRaw <= 0) return 0;
  const dt = Math.min(dtRaw, MAX_DT);

  const steerGoal = clamp(finiteOr(f32(steerIn), 0), -1, 1);
  const throttle = clamp(finiteOr(f32(throttleIn), 0), 0, 1);
  const brake = clamp(finiteOr(f32(brakeIn), 0), 0, 1);
  const holdBoost = finiteOr(f32(boostIn), 0) > 0.5;

  let s = finiteOr(f32(bike.s), RESET_S_DEFAULT);
  let lat = clamp(finiteOr(f32(bike.lat), 0), -LAT_MAX, LAT_MAX);
  let speed = clamp(finiteOr(f32(bike.speed), RESET_SPEED_DEFAULT), 0, SPEED_MAX);
  let latVel = clamp(finiteOr(f32(bike.latVel), 0), -LAT_SPEED_MAX * 2, LAT_SPEED_MAX * 2);
  let lean = clamp(finiteOr(f32(bike.lean), 0), -LEAN_MAX, LEAN_MAX);
  let steer = clamp(finiteOr(f32(bike.steer), 0), -1, 1);
  let boost = clamp(finiteOr(f32(bike.boost), 0), 0, 1);
  let wheel = finiteOr(f32(bike.wheel), 0);
  let crank = finiteOr(f32(bike.crank), 0);
  let wall = clamp(finiteOr(f32(bike.wall), 0), 0, 1);

  // track curvature at current s
  const curv = trackCurvature64(s);

  // steering smoothing
  steer += (steerGoal - steer) * (1 - Math.exp(-STEER_RATE * dt));

  // boost energy: fire while held (and not braking), drain or regen
  const wantBoost = holdBoost && brake <= 0;
  let boosting = wantBoost && boost > BOOST_ENGAGE;
  if (boosting) {
    boost -= BOOST_DRAIN * dt;
    if (boost <= BOOST_ENGAGE) {
      boost = 0;
      boosting = false;
    }
  } else if (!holdBoost) {
    boost += BOOST_REGEN * dt;
    if (boost > 1) boost = 1;
  }

  // forward speed
  let target;
  if (brake > 0) {
    target = Math.min(speed, BRAKE_SPEED);
  } else {
    let t = SPEED_CRUISE + throttle * THROTTLE_GAIN;
    if (boosting) t += BOOST_BONUS;
    target = Math.min(t, SPEED_MAX);
  }
  const dv = target - speed;
  const accel = clamp(dv * ACCEL_RESPONSE, -ACCEL_MAX, ACCEL_MAX);
  speed += accel * dt;
  speed = clamp(speed, 0, SPEED_MAX);

  // lateral control + boundary bounce + wall pulse
  const targetLatVel = steer * LAT_SPEED_MAX;
  latVel += (targetLatVel - latVel) * (1 - Math.exp(-LAT_RATE * dt));

  wall *= Math.exp(-WALL_DECAY * dt);

  lat += latVel * dt;
  if (lat > LAT_MAX) {
    const impact = Math.max(latVel, 0);
    lat = LAT_MAX;
    latVel = -impact * WALL_BOUNCE;
    if (impact > WALL_MIN_IMPACT) {
      const pulse = 0.35 + 0.65 * Math.min(impact / LAT_SPEED_MAX, 1);
      if (pulse > wall) wall = pulse;
    }
  } else if (lat < -LAT_MAX) {
    const impact = Math.max(-latVel, 0);
    lat = -LAT_MAX;
    latVel = impact * WALL_BOUNCE;
    if (impact > WALL_MIN_IMPACT) {
      const pulse = 0.35 + 0.65 * Math.min(impact / LAT_SPEED_MAX, 1);
      if (pulse > wall) wall = pulse;
    }
  }
  latVel = clamp(latVel, -LAT_SPEED_MAX * 2, LAT_SPEED_MAX * 2);
  wall = clamp(wall, 0, 1);

  // lean: steer + lateral velocity + track curvature (positive = right)
  const curvLean = clamp((curv * speed * speed) / GRAVITY, -LEAN_CURV_MAX, LEAN_CURV_MAX);
  const leanTarget = clamp(
    LEAN_STEER_GAIN * steer + LEAN_LATVEL_GAIN * (latVel / LAT_SPEED_MAX) + curvLean,
    -LEAN_MAX,
    LEAN_MAX
  );
  lean += (leanTarget - lean) * (1 - Math.exp(-LEAN_RATE * dt));

  // wheels / cranks / distance
  wheel += (speed / WHEEL_R) * dt;
  crank += (speed / (WHEEL_R * GEAR_RATIO)) * dt;
  s += speed * dt;

  // write back as f32 (mirrors wasm linear memory)
  bike.s = f32(s);
  bike.lat = f32(lat);
  bike.speed = f32(speed);
  bike.latVel = f32(latVel);
  bike.lean = f32(lean);
  bike.steer = f32(steer);
  bike.boost = f32(boost);
  bike.boosting = boosting;
  bike.wheel = f32(wheel);
  bike.crank = f32(crank);
  bike.wall = f32(wall);
  bike.boostActive = holdBoost;
  return 1;
}

function resetBikeFallback(bike, sIn, latIn, speedIn) {
  const s = finiteOr(f32(sIn), RESET_S_DEFAULT);
  const lat = clamp(finiteOr(f32(latIn), 0), -LAT_MAX, LAT_MAX);
  const speed = clamp(finiteOr(f32(speedIn), RESET_SPEED_DEFAULT), 0, SPEED_MAX);
  bike.s = f32(s);
  bike.lat = f32(lat);
  bike.speed = f32(speed);
  bike.latVel = 0;
  bike.lean = 0;
  bike.steer = 0;
  bike.boost = 1;
  bike.boosting = false;
  bike.wheel = 0;
  bike.crank = 0;
  bike.wall = 0;
  bike.boostActive = false;
  return bike;
}

// --- core factory ------------------------------------------------------------
function createCore(ex) {
  const usingWasm = !!ex;
  let stateView = null;
  let statePtr = 0;
  if (usingWasm) {
    statePtr = ex.bike_state_ptr();
    stateView = new Float32Array(ex.memory.buffer, statePtr, STATE_LEN);
  }

  function ensureState() {
    if (!stateView || stateView.buffer !== ex.memory.buffer) {
      stateView = new Float32Array(ex.memory.buffer, statePtr, STATE_LEN);
    }
    return stateView;
  }

  function trackX(s) {
    if (usingWasm) return ex.track_x(s);
    const s32 = f32(s);
    if (!Number.isFinite(s32)) return 0;
    return f32(trackX64(s32));
  }

  function trackY(s) {
    if (usingWasm) return ex.track_y(s);
    const s32 = f32(s);
    if (!Number.isFinite(s32)) return 0;
    return f32(trackY64(s32));
  }

  function readBike(bike, st) {
    bike.s = st[0];
    bike.lat = st[1];
    bike.speed = st[2];
    bike.latVel = st[3];
    bike.lean = st[4];
    bike.steer = st[5];
    bike.boost = st[6];
    bike.boosting = st[7] > 0.5;
    bike.wheel = st[8];
    bike.crank = st[9];
    bike.wall = st[10];
    bike.boostActive = st[11] > 0.5;
    return bike;
  }

  function writeBike(bike, st) {
    st[0] = bike.s;
    st[1] = bike.lat;
    st[2] = bike.speed;
    st[3] = bike.latVel;
    st[4] = bike.lean;
    st[5] = bike.steer;
    st[6] = bike.boost;
    st[8] = bike.wheel;
    st[9] = bike.crank;
    st[10] = bike.wall;
  }

  function emptyBike() {
    return {
      s: 0, lat: 0, speed: 0, latVel: 0, lean: 0, steer: 0, boost: 1,
      boosting: false, wheel: 0, crank: 0, wall: 0, boostActive: false
    };
  }

  function createBike(s = RESET_S_DEFAULT, lat = 0, speed = RESET_SPEED_DEFAULT) {
    return resetBike(emptyBike(), s, lat, speed);
  }

  function resetBike(bike, s = RESET_S_DEFAULT, lat = 0, speed = RESET_SPEED_DEFAULT) {
    if (!bike || typeof bike !== 'object') bike = emptyBike();
    if (usingWasm) {
      ex.bike_reset(s, lat, speed);
      readBike(bike, ensureState());
      return bike;
    }
    return resetBikeFallback(bike, s, lat, speed);
  }

  function stepBike(bike, dt, input) {
    if (!bike || typeof bike !== 'object') return 0;
    const inp = input || EMPTY_INPUT;
    const steer = sanitizeInput(inp.steer, -1, 1, 0);
    const throttle = sanitizeInput(inp.throttle, 0, 1, 0);
    const brake = sanitizeInput(inp.brake, 0, 1, 0);
    const boost = sanitizeBoost(inp.boost);

    if (usingWasm) {
      const st = ensureState();
      writeBike(bike, st);
      const r = ex.bike_step(dt, steer, throttle, brake, boost);
      readBike(bike, st);
      return r;
    }
    return stepBikeFallback(bike, dt, steer, throttle, brake, boost);
  }

  const core = {
    wasm: usingWasm,
    trackX,
    trackY,
    createBike,
    stepBike,
    resetBike,
    fields: STATE_FIELDS,
    stateFields: STATE_FIELDS,
    stateLen: STATE_LEN,
    constants: CORE_CONSTANTS,
    trackLength: CORE_CONSTANTS.trackLength,
    // Escape hatch for debugging / tests; null on the fallback path.
    exports: usingWasm ? ex : null
  };
  return core;
}

/**
 * Initialise the omega core. Prefers the embedded Rust wasm
 * (`globalThis.__OMEGA_WASM_B64__`); falls back to an identical JS implementation.
 *
 * Optional `options` (mainly for tests / tooling):
 *   { wasmB64?: string | Uint8Array | ArrayBuffer, forceFallback?: boolean }
 */
export async function initCore(options) {
  const opts = options || {};
  let ex = null;
  if (!opts.forceFallback) {
    const b64 = opts.wasmB64 !== undefined ? opts.wasmB64 : globalThis.__OMEGA_WASM_B64__;
    const hasPayload =
      (typeof b64 === 'string' && b64.length > 0) ||
      b64 instanceof ArrayBuffer ||
      (typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView(b64));
    if (hasPayload) {
      try {
        ex = await instantiateWasm(b64);
      } catch (err) {
        warnFallback(err);
        ex = null;
      }
    }
  }
  return createCore(ex);
}

export default initCore;
