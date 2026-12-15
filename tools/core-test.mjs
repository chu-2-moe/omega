#!/usr/bin/env node
/* OMEGA core test — runs the Rust/WASM path and the JS fallback side by side.
 *
 *   node tools/core-test.mjs          (from omega/, or any cwd)
 *
 * Covers:
 *   - trackX/trackY: range, smoothness, 2400 m periodicity, wasm == fallback
 *   - scenarios: standstill/cruise/full throttle/boost/hard steer/wall hit/boost
 *     depletion/brake, with wasm vs fallback comparison tables
 *   - 30 s rides at 10 Hz and 120 Hz, s/speed printed
 *   - invariants: no NaN, lat within ±3.5, speed sane, boost 0..1, lean bounded
 *   - wasm size < 50 KB, export/layout checks, fallback triggers
 *
 * Exits non-zero on any failed assertion.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initCore, CORE_CONSTANTS, STATE_FIELDS } from '../src/core.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const WASM_PATH = path.join(ROOT, 'rust', 'omega_core.wasm');

// ---------------------------------------------------------------------------
// tiny test harness
// ---------------------------------------------------------------------------
let passed = 0;
const failures = [];

function check(name, cond, detail) {
  if (cond) {
    passed++;
  } else {
    failures.push(name + (detail ? ` — ${detail}` : ''));
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function fmt(v, digits = 4) {
  if (typeof v !== 'number') return String(v);
  if (!Number.isFinite(v)) return String(v);
  const s = v.toFixed(digits);
  return s === '-0.0000' ? '0.0000' : s;
}

function pad(s, n) {
  s = String(s);
  return s.length >= n ? s : s + ' '.repeat(n - s.length);
}

function padLeft(s, n) {
  s = String(s);
  return s.length >= n ? s : ' '.repeat(n - s.length) + s;
}

function section(title) {
  console.log('\n' + '─'.repeat(100));
  console.log(title);
  console.log('─'.repeat(100));
}

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------
const BIKE_KEYS = STATE_FIELDS.slice(0, 12);
const NUM_KEYS = ['s', 'lat', 'speed', 'latVel', 'lean', 'steer', 'boost', 'wheel', 'crank', 'wall'];

function validateBike(bike, where) {
  const problems = [];
  for (const k of NUM_KEYS) {
    const v = bike[k];
    if (typeof v !== 'number' || !Number.isFinite(v)) problems.push(`${k} not finite (${v})`);
  }
  if (typeof bike.boosting !== 'boolean') problems.push('boosting not boolean');
  if (typeof bike.boostActive !== 'boolean') problems.push('boostActive not boolean');
  if (Number.isFinite(bike.lat) && Math.abs(bike.lat) > CORE_CONSTANTS.latMax + 1e-5) {
    problems.push(`lat ${fmt(bike.lat)} outside ±${CORE_CONSTANTS.latMax}`);
  }
  if (Number.isFinite(bike.speed) && (bike.speed < -1e-5 || bike.speed > CORE_CONSTANTS.speedMax + 1e-4)) {
    problems.push(`speed ${fmt(bike.speed)} outside 0..${CORE_CONSTANTS.speedMax}`);
  }
  if (Number.isFinite(bike.boost) && (bike.boost < -1e-6 || bike.boost > 1 + 1e-6)) {
    problems.push(`boost ${fmt(bike.boost)} outside 0..1`);
  }
  if (Number.isFinite(bike.lean) && Math.abs(bike.lean) > CORE_CONSTANTS.leanMax + 1e-5) {
    problems.push(`lean ${fmt(bike.lean)} outside ±${CORE_CONSTANTS.leanMax}`);
  }
  if (Number.isFinite(bike.steer) && Math.abs(bike.steer) > 1 + 1e-5) {
    problems.push(`steer ${fmt(bike.steer)} outside ±1`);
  }
  if (Number.isFinite(bike.wall) && (bike.wall < -1e-6 || bike.wall > 1 + 1e-6)) {
    problems.push(`wall ${fmt(bike.wall)} outside 0..1`);
  }
  if (problems.length) return { ok: false, where, problems };
  return { ok: true };
}

/**
 * Run a scripted ride on one core.
 * input(t) -> { steer, throttle, brake, boost }
 */
function runScript(core, { s = 60, lat = 0, speed = 23, duration = 5, hz = 120, input }) {
  const dt = 1 / hz;
  const steps = Math.round(duration * hz);
  const bike = core.createBike(s, lat, speed);
  const trace = [];
  const invalid = [];
  const ext = {
    latMin: Infinity, latMax: -Infinity,
    speedMin: Infinity, speedMax: -Infinity,
    leanMin: Infinity, leanMax: -Infinity,
    boostMin: Infinity, boostMax: -Infinity,
    wallMax: 0, bounces: 0, boostFrames: 0,
    latVelMin: Infinity, latVelMax: -Infinity
  };
  let prevLatVel = bike.latVel;
  let prevS = bike.s;
  let prevWheel = bike.wheel;
  let prevCrank = bike.crank;
  for (let i = 0; i < steps; i++) {
    const t = i * dt;
    const inp = input ? input(t) || {} : {};
    const r = core.stepBike(bike, dt, inp);
    if (r !== 1) invalid.push(`step ${i}: return ${r}`);
    const v = validateBike(bike, `step ${i} t=${fmt(t, 3)}`);
    if (!v.ok) invalid.push(...v.problems);
    // detect edge bounces: latVel flips from outward to inward while pinned at edge
    if (Math.abs(bike.lat) >= CORE_CONSTANTS.latMax - 1e-3 && Math.sign(bike.latVel) !== Math.sign(prevLatVel) && Math.abs(prevLatVel) > 0.1) {
      ext.bounces++;
    }
    if (bike.s < prevS - 1e-4 || bike.wheel < prevWheel - 1e-4 || bike.crank < prevCrank - 1e-4) {
      invalid.push(`step ${i}: non-monotonic s/wheel/crank`);
    }
    if (bike.boosting) ext.boostFrames++;
    ext.latMin = Math.min(ext.latMin, bike.lat);
    ext.latMax = Math.max(ext.latMax, bike.lat);
    ext.speedMin = Math.min(ext.speedMin, bike.speed);
    ext.speedMax = Math.max(ext.speedMax, bike.speed);
    ext.leanMin = Math.min(ext.leanMin, bike.lean);
    ext.leanMax = Math.max(ext.leanMax, bike.lean);
    ext.boostMin = Math.min(ext.boostMin, bike.boost);
    ext.boostMax = Math.max(ext.boostMax, bike.boost);
    ext.latVelMin = Math.min(ext.latVelMin, bike.latVel);
    ext.latVelMax = Math.max(ext.latVelMax, bike.latVel);
    ext.wallMax = Math.max(ext.wallMax, bike.wall);
    prevLatVel = bike.latVel;
    prevS = bike.s;
    prevWheel = bike.wheel;
    prevCrank = bike.crank;
    trace.push({ t, ...bike });
  }
  return { bike, trace, ext, invalid, dt, steps };
}

function compareRuns(a, b) {
  const maxDiff = {};
  const finalDiff = {};
  for (const k of NUM_KEYS) {
    maxDiff[k] = 0;
    finalDiff[k] = Math.abs(a.bike[k] - b.bike[k]);
  }
  const n = Math.min(a.trace.length, b.trace.length);
  for (let i = 0; i < n; i++) {
    for (const k of NUM_KEYS) {
      const d = Math.abs(a.trace[i][k] - b.trace[i][k]);
      if (d > maxDiff[k]) maxDiff[k] = d;
    }
  }
  maxDiff.boosting = a.trace.filter((x, i) => i < n && x.boosting !== b.trace[i].boosting).length;
  return { maxDiff, finalDiff, n };
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------
console.log('OMEGA core test — Rust/WASM vs JS fallback');
console.log('node', process.version, '| wasm:', path.relative(ROOT, WASM_PATH));

// ---- 0. wasm size -----------------------------------------------------------
section('0. wasm artifact');
const wasmStat = fs.statSync(WASM_PATH);
const wasmKb = wasmStat.size / 1024;
console.log(`wasm size: ${wasmStat.size} bytes (${fmt(wasmKb, 2)} KB)`);
check('wasm size < 50 KB', wasmStat.size < 50 * 1024, `${wasmStat.size} bytes`);

// ---- 1. init paths ----------------------------------------------------------
section('1. initCore paths');
const wasmB64 = fs.readFileSync(WASM_PATH).toString('base64');
globalThis.__OMEGA_WASM_B64__ = wasmB64;
const wasmCore = await initCore();
delete globalThis.__OMEGA_WASM_B64__;
const jsCore = await initCore();

console.log(`wasm path:     core.wasm = ${wasmCore.wasm}`);
console.log(`fallback path: core.wasm = ${jsCore.wasm}`);
check('globalThis.__OMEGA_WASM_B64__ → wasm path', wasmCore.wasm === true);
check('no base64 → JS fallback', jsCore.wasm === false);
check('fallback exposes no exports', jsCore.exports === null);

// broken base64 must fall back, not throw
const savedWarn = console.warn;
const warnCalls = [];
console.warn = (...args) => warnCalls.push(args.join(' '));
globalThis.__OMEGA_WASM_B64__ = '';
const emptyCore = await initCore();
delete globalThis.__OMEGA_WASM_B64__;
check('empty base64 (wasm missing at build) → JS fallback', emptyCore.wasm === false);
check('empty base64 does not warn', warnCalls.length === 0, JSON.stringify(warnCalls));
globalThis.__OMEGA_WASM_B64__ = '!!!not-a-valid-wasm-payload!!!';
const brokenCore = await initCore();
delete globalThis.__OMEGA_WASM_B64__;
console.warn = savedWarn;
check('broken base64 → JS fallback', brokenCore.wasm === false);
check('broken base64 fallback still tracks', Number.isFinite(brokenCore.trackX(100)));
check('broken base64 logs one fallback warning', warnCalls.length === 1 && /JS fallback/.test(warnCalls[0]), JSON.stringify(warnCalls));

// explicit override
const forced = await initCore({ wasmB64, forceFallback: true });
check('forceFallback → JS fallback', forced.wasm === false);
const explicit = await initCore({ wasmB64 });
check('explicit wasmB64 → wasm path', explicit.wasm === true);
const bytesCore = await initCore({ wasmB64: fs.readFileSync(WASM_PATH) });
check('explicit wasm bytes → wasm path', bytesCore.wasm === true && Number.isFinite(bytesCore.trackX(100)));

// wasm module sanity: no imports, required exports
const modInfo = WebAssembly.Module.imports(new WebAssembly.Module(fs.readFileSync(WASM_PATH)));
console.log('wasm imports:', modInfo.length === 0 ? '(none)' : JSON.stringify(modInfo));
check('wasm has no imports (offline-safe)', modInfo.length === 0);
const expNames = WebAssembly.Module.exports(new WebAssembly.Module(fs.readFileSync(WASM_PATH))).map((e) => e.name);
for (const need of ['track_x', 'track_y', 'bike_state_ptr', 'state_ptr', 'bike_reset', 'bike_step', 'bike_state_len', 'memory']) {
  check(`wasm exports ${need}`, expNames.includes(need), expNames.join(','));
}

// api shape
for (const m of ['trackX', 'trackY', 'createBike', 'stepBike']) {
  check(`core.${m} is function`, typeof wasmCore[m] === 'function');
}
check('STATE_FIELDS matches contract order', STATE_FIELDS.slice(0, 11).join(',') === 's,lat,speed,latVel,lean,steer,boost,boosting,wheel,crank,wall');

// ---- 2. track ---------------------------------------------------------------
section('2. trackX / trackY');
{
  let maxDx = 0, maxDy = 0;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  let maxStepX = 0, maxStepY = 0;
  let prevX = wasmCore.trackX(0), prevY = wasmCore.trackY(0);
  let nonFinite = 0;
  let drift = 0;
  for (let s = 0; s <= 2500; s += 1) {
    const xw = wasmCore.trackX(s), yw = wasmCore.trackY(s);
    const xj = jsCore.trackX(s), yj = jsCore.trackY(s);
    if (![xw, yw, xj, yj].every(Number.isFinite)) nonFinite++;
    maxDx = Math.max(maxDx, Math.abs(xw - xj));
    maxDy = Math.max(maxDy, Math.abs(yw - yj));
    minX = Math.min(minX, xw); maxX = Math.max(maxX, xw);
    minY = Math.min(minY, yw); maxY = Math.max(maxY, yw);
    if (s > 0) {
      maxStepX = Math.max(maxStepX, Math.abs(xw - prevX));
      maxStepY = Math.max(maxStepY, Math.abs(yw - prevY));
    }
    prevX = xw; prevY = yw;
    if (s === 0 || s === 300 || s === 600 || s === 900 || s === 1200 || s === 1500 || s === 1800 || s === 2100 || s === 2400 || s === 2500) {
      const d = Math.abs(wasmCore.trackY(s + 2400) - wasmCore.trackY(s));
      drift = Math.max(drift, d);
    }
  }
  let maxDriftX = 0;
  for (let s = 0; s <= 2500; s += 37) {
    maxDriftX = Math.max(maxDriftX, Math.abs(wasmCore.trackX(s + 2400) - wasmCore.trackX(s)));
  }
  // finite-difference curvature (same scheme as track.js) for reference
  let maxCurv = 0;
  const eps = 0.45;
  for (let s = 0; s <= 2500; s += 2) {
    const h1 = Math.atan2(wasmCore.trackX(s - eps + 1) - wasmCore.trackX(s - eps - 1), 2);
    const h2 = Math.atan2(wasmCore.trackX(s + eps + 1) - wasmCore.trackX(s + eps - 1), 2);
    maxCurv = Math.max(maxCurv, Math.abs((h2 - h1) / (2 * eps)));
  }
  console.log(`x range: [${fmt(minX, 2)}, ${fmt(maxX, 2)}] m   y range: [${fmt(minY, 2)}, ${fmt(maxY, 2)}] m`);
  console.log(`max |dx| per 1 m: ${fmt(maxStepX, 4)}   max |dy| per 1 m: ${fmt(maxStepY, 4)}   max |curvature|: ${fmt(maxCurv, 5)} 1/m`);
  console.log(`wasm vs fallback: max |Δx| = ${maxDx.toExponential(2)}  max |Δy| = ${maxDy.toExponential(2)}`);
  console.log(`periodicity over 2400 m: max |Δx| = ${maxDriftX.toExponential(2)}  max |Δy| = ${drift.toExponential(2)}`);
  console.log(`sample: x(60)=${fmt(wasmCore.trackX(60), 3)}  y(60)=${fmt(wasmCore.trackY(60), 3)}  x(600)=${fmt(wasmCore.trackX(600), 3)}  y(600)=${fmt(wasmCore.trackY(600), 3)}  x(2258)=${fmt(wasmCore.trackX(2258), 3)}`);
  check('track finite over 0..2500', nonFinite === 0);
  check('trackY within ±1.2 m', maxY <= 1.2 + 1e-5 && minY >= -1.2 - 1e-5, `[${fmt(minY)}, ${fmt(maxY)}]`);
  check('trackX within ±17 m', maxX <= 17.0001 && minX >= -17.0001, `[${fmt(minX)}, ${fmt(maxX)}]`);
  check('track smooth (|Δx| ≤ 0.30 / m)', maxStepX <= 0.3, fmt(maxStepX));
  check('track smooth (|Δy| ≤ 0.05 / m)', maxStepY <= 0.05, fmt(maxStepY));
  check('track periodic over 2400 m', maxDriftX < 0.005 && drift < 0.005, `dx=${maxDriftX}, dy=${drift}`);
  check('track curvature gentle (≤ 0.006 /m)', maxCurv <= 0.006, fmt(maxCurv, 5));
  check('trackX wasm ≈ fallback (|Δ| < 1e-4)', maxDx < 1e-4, maxDx.toExponential(2));
  check('trackY wasm ≈ fallback (|Δ| < 1e-4)', maxDy < 1e-4, maxDy.toExponential(2));
  check('track non-finite s → 0', wasmCore.trackX(NaN) === 0 && jsCore.trackX(NaN) === 0 && wasmCore.trackY(Infinity) === 0 && jsCore.trackY(Infinity) === 0);
}

// ---- 3. API / state layout --------------------------------------------------
section('3. bike API, layout & robustness');
{
  for (const core of [wasmCore, jsCore]) {
    const tag = core.wasm ? 'wasm' : 'js';
    const b0 = core.createBike();
    check(`[${tag}] createBike() defaults`, b0.s === 60 && b0.lat === 0 && b0.speed === 23 && b0.boost === 1 && b0.wheel === 0 && b0.crank === 0 && b0.wall === 0 && b0.lean === 0 && b0.steer === 0 && b0.boosting === false, JSON.stringify({ s: b0.s, lat: b0.lat, speed: b0.speed, boost: b0.boost }));
    check(`[${tag}] bike has all contract fields`, BIKE_KEYS.every((k) => k in b0), BIKE_KEYS.filter((k) => !(k in b0)).join(','));
    const b1 = core.createBike(123.4, 2.5, 38);
    check(`[${tag}] createBike(s, lat, speed)`, Math.abs(b1.s - 123.4) < 1e-3 && Math.abs(b1.lat - 2.5) < 1e-5 && Math.abs(b1.speed - 38) < 1e-4);
    const bClamp = core.createBike(10, 99, 999);
    check(`[${tag}] createBike clamps lat/speed`, Math.abs(bClamp.lat) <= 3.5 && bClamp.speed <= 56 && bClamp.speed >= 0, `lat=${bClamp.lat} speed=${bClamp.speed}`);

    // invalid dt: ignored, state untouched
    const b2 = core.createBike(80, 1, 30);
    const snap = JSON.stringify(b2);
    check(`[${tag}] dt=0 returns 0`, core.stepBike(b2, 0, { throttle: 1 }) === 0);
    check(`[${tag}] dt<0 returns 0`, core.stepBike(b2, -1 / 60, { throttle: 1 }) === 0);
    check(`[${tag}] dt=NaN returns 0`, core.stepBike(b2, NaN, { throttle: 1 }) === 0);
    check(`[${tag}] invalid dt leaves state untouched`, JSON.stringify(b2) === snap);

    // huge dt clamps to 0.1 s
    const b3 = core.createBike(80, 0, 23);
    const b4 = core.createBike(80, 0, 23);
    core.stepBike(b3, 5, { throttle: 1 });
    core.stepBike(b4, 0.1, { throttle: 1 });
    check(`[${tag}] dt=5 clamps to 0.1 s`, Math.abs(b3.s - b4.s) < 1e-4 && Math.abs(b3.speed - b4.speed) < 1e-4, `s ${b3.s} vs ${b4.s}`);

    // NaN input sanitization
    const b5 = core.createBike(80, 0, 23);
    core.stepBike(b5, 1 / 60, { steer: NaN, throttle: NaN, brake: NaN, boost: NaN });
    check(`[${tag}] NaN inputs sanitized`, validateBike(b5, 'nan-input').ok, JSON.stringify(b5));

    // resetBike
    const b6 = core.createBike();
    core.stepBike(b6, 0.5, { throttle: 1, steer: 1, boost: true });
    core.resetBike(b6, 100, 1, 30);
    check(`[${tag}] resetBike`, b6.s === 100 && b6.lat === 1 && b6.speed === 30 && b6.boost === 1 && b6.wheel === 0 && b6.crank === 0 && b6.wall === 0 && b6.latVel === 0 && b6.lean === 0 && b6.steer === 0 && b6.boosting === false, JSON.stringify(b6));
  }

  // wasm state memory matches the JS bike object exactly
  const mem = wasmCore.exports.memory;
  const ptr = wasmCore.exports.bike_state_ptr();
  const view = new Float32Array(mem.buffer, ptr, STATE_FIELDS.length);
  const bw = wasmCore.createBike(77, 0.5, 25);
  for (let i = 0; i < 30; i++) wasmCore.stepBike(bw, 1 / 60, { steer: 0.7, throttle: 1, boost: i < 10 });
  check('wasm bike_state_ptr aligned & in bounds', ptr > 0 && ptr % 4 === 0 && ptr + STATE_FIELDS.length * 4 <= mem.buffer.byteLength);
  check('wasm state[0..11] === bike object', BIKE_KEYS.every((k, i) => {
    const val = view[i];
    if (k === 'boosting' || k === 'boostActive') return (val > 0.5) === bw[k];
    return Object.is(val, bw[k]);
  }), JSON.stringify({ memory: Array.from(view.slice(0, 12)), bike: BIKE_KEYS.map((k) => bw[k]) }));
  check('wasm reserved slots 12..15 are 0', Array.from(view.slice(12)).every((v) => v === 0));
  // alias export
  check('state_ptr aliases bike_state_ptr', wasmCore.exports.state_ptr() === ptr);

  // Interleaved bikes on one core: the wrapper must round-trip every persistent
  // field through the bike object (wasm state is shared, no hidden per-bike state).
  {
    const wa = wasmCore.createBike(60, 0, 23), wb = wasmCore.createBike(200, -2, 40);
    const fa = jsCore.createBike(60, 0, 23), fb = jsCore.createBike(200, -2, 40);
    for (let i = 0; i < 600; i++) {
      const inA = { steer: 0.5 * Math.sin(i / 25), throttle: 1, boost: i % 90 < 40 };
      const inB = { steer: -0.7 * Math.sin(i / 17), brake: i % 120 > 100, throttle: 0.4 };
      wasmCore.stepBike(wa, 1 / 120, inA); jsCore.stepBike(fa, 1 / 120, inA);
      wasmCore.stepBike(wb, 1 / 120, inB); jsCore.stepBike(fb, 1 / 120, inB);
    }
    const diffA = Math.max(...NUM_KEYS.map((k) => Math.abs(wa[k] - fa[k])));
    const diffB = Math.max(...NUM_KEYS.map((k) => Math.abs(wb[k] - fb[k])));
    check('interleaved bikes A: wasm ≈ fallback', diffA < 0.02 && wa.boosting === fa.boosting, diffA.toExponential(2));
    check('interleaved bikes B: wasm ≈ fallback', diffB < 0.02 && wb.boosting === fb.boosting, diffB.toExponential(2));
    check('interleaved bikes: distinct states preserved', Math.abs(wa.s - wb.s) > 5 && Math.abs(wa.speed - wb.speed) > 1, `s ${fmt(wa.s, 1)} vs ${fmt(wb.s, 1)}`);
  }
}

// ---- 4. scenarios -----------------------------------------------------------
section('4. scenario coverage & wasm/fallback comparison (dt = 1/120 s)');
const SCENARIOS = [
  {
    name: '静止起步 (speed=0, 无输入 → 自动巡航)',
    speed: 0,
    duration: 5,
    input: () => ({})
  },
  {
    name: '自动巡航 (speed=23, 无输入)',
    duration: 5,
    input: () => ({})
  },
  {
    name: '全油门 (throttle=1)',
    duration: 6,
    input: () => ({ throttle: 1 })
  },
  {
    name: 'boost 全油门 3.5 s',
    duration: 3.5,
    input: () => ({ throttle: 1, boost: true })
  },
  {
    name: '急转 右 1.1 s → 左 1.1 s',
    duration: 2.2,
    input: (t) => ({ steer: t < 1.1 ? 1 : -1 })
  },
  {
    name: '撞边 (steer=1 持续 2.5 s)',
    duration: 2.5,
    input: () => ({ steer: 1 })
  },
  {
    name: '掉 boost (全油门+boost 6 s → 松 3 s → 再按 0.3 s → 松 0.7 s)',
    duration: 10,
    input: (t) => {
      if (t < 6) return { throttle: 1, boost: true };
      if (t < 9) return {};
      if (t < 9.3) return { throttle: 1, boost: true };
      return {};
    }
  },
  {
    name: '刹车 (全油门 1 s → brake=1 3.5 s)',
    duration: 4.5,
    input: (t) => (t < 1 ? { throttle: 1 } : { brake: 1 })
  },
  {
    name: '松油滑行 (throttle=1 3 s → 无输入 3 s)',
    duration: 6,
    input: (t) => (t < 3 ? { throttle: 1 } : {})
  }
];

const scenarioResults = [];
for (const sc of SCENARIOS) {
  const a = runScript(wasmCore, sc);
  const b = runScript(jsCore, sc);
  const cmp = compareRuns(a, b);
  scenarioResults.push({ sc, a, b, cmp });

  console.log(`\n▸ ${sc.name}`);
  console.log(`  ${pad('field', 10)} ${padLeft('wasm', 14)} ${padLeft('js fallback', 14)} ${padLeft('|Δ|', 11)}`);
  for (const k of ['s', 'lat', 'speed', 'latVel', 'lean', 'steer', 'boost', 'wheel', 'crank', 'wall']) {
    const d = cmp.finalDiff[k];
    console.log(`  ${pad(k, 10)} ${padLeft(fmt(a.bike[k], 5), 14)} ${padLeft(fmt(b.bike[k], 5), 14)} ${padLeft(d.toExponential(2), 11)}`);
  }
  console.log(`  ${pad('boosting', 10)} ${padLeft(String(a.bike.boosting), 14)} ${padLeft(String(b.bike.boosting), 14)}`);
  console.log(`  extrema wasm: lat [${fmt(a.ext.latMin, 3)}, ${fmt(a.ext.latMax, 3)}]  speed [${fmt(a.ext.speedMin, 3)}, ${fmt(a.ext.speedMax, 3)}]  lean [${fmt(a.ext.leanMin, 3)}, ${fmt(a.ext.leanMax, 3)}]  boost [${fmt(a.ext.boostMin, 3)}, ${fmt(a.ext.boostMax, 3)}]  wallMax ${fmt(a.ext.wallMax, 3)}  bounces ${a.ext.bounces}  boostFrames ${a.ext.boostFrames}`);
  const maxStep = Math.max(...NUM_KEYS.map((k) => cmp.maxDiff[k]));
  console.log(`  max per-step |Δ| over ${cmp.n} steps: ${maxStep.toExponential(2)}`);

  check(`[${sc.name}] wasm: no invalid state`, a.invalid.length === 0, a.invalid.slice(0, 3).join('; '));
  check(`[${sc.name}] js: no invalid state`, b.invalid.length === 0, b.invalid.slice(0, 3).join('; '));
  check(`[${sc.name}] wasm vs js final |Δ| < 0.02`, Math.max(...NUM_KEYS.map((k) => cmp.finalDiff[k])) < 0.02, `max ${maxStep.toExponential(2)}`);
  check(`[${sc.name}] wasm vs js per-step |Δ| < 0.02`, maxStep < 0.02, `max ${maxStep.toExponential(2)}`);
  check(`[${sc.name}] boosting flags agree`, cmp.maxDiff.boosting === 0, `${cmp.maxDiff.boosting} differing steps`);
}

// qualitative expectations
{
  const byName = (needle) => scenarioResults.find((r) => r.sc.name.startsWith(needle));
  const standstill = byName('静止起步');
  const cruise = byName('自动巡航');
  const throttle = byName('全油门');
  const boost = byName('boost 全油门');
  const hard = byName('急转');
  const wall = byName('撞边');
  const drain = byName('掉 boost');
  const brake = byName('刹车');
  const coast = byName('松油滑行');

  section('5. feel / physics expectations');
  const expect = (label, cond, detail) => {
    console.log(`  ${cond ? '✓' : '✗'} ${label}${detail ? ` — ${detail}` : ''}`);
    check(label, cond, detail);
  };

  expect('静止起步: 自动巡航到 23 m/s', Math.abs(standstill.a.bike.speed - 23) < 0.2, `speed=${fmt(standstill.a.bike.speed)}`);
  expect('静止起步: 前进约 5 s × 23 m/s', standstill.a.bike.s > 110 && standstill.a.bike.s < 170, `s=${fmt(standstill.a.bike.s, 2)}`);
  expect('自动巡航: 速度保持 23 m/s', Math.abs(cruise.a.bike.speed - 23) < 1e-3, `speed=${fmt(cruise.a.bike.speed)}`);
  expect('自动巡航: 5 s 后 s ≈ 60 + 115 m', Math.abs(cruise.a.bike.s - 175) < 0.2, `s=${fmt(cruise.a.bike.s, 3)}`);
  expect('自动巡航: lat=0，lean 仅由轨道曲率产生 (≤0.15 rad)', Math.abs(cruise.a.bike.lat) < 0.01 && Math.abs(cruise.a.bike.lean) < 0.15, `lat=${fmt(cruise.a.bike.lat, 4)} lean=${fmt(cruise.a.bike.lean, 4)}`);
  expect('全油门: 速度到 41 m/s', Math.abs(throttle.a.bike.speed - 41) < 0.05, `speed=${fmt(throttle.a.bike.speed, 4)}`);
  expect('全油门: 速度不超过 41', throttle.a.ext.speedMax <= 41.0001, `max=${fmt(throttle.a.ext.speedMax, 4)}`);
  expect('boost: 3.5 s 内冲到 ~56 m/s 上限', boost.a.bike.speed > 55 && boost.a.bike.speed <= 56.0001, `speed=${fmt(boost.a.bike.speed, 3)}`);
  expect('boost: 能量按 0.26/s 消耗', Math.abs(boost.a.bike.boost - (1 - 0.26 * 3.5)) < 0.02, `boost=${fmt(boost.a.bike.boost, 4)}`);
  expect('boost: 3.5 s 时仍在 boost', boost.a.bike.boosting === true);
  expect('急转: 左右都打到边界 (撞右墙再撞左墙)', hard.a.ext.latMax > 3.4 && hard.a.ext.latMin < -3.4, `lat [${fmt(hard.a.ext.latMin, 3)}, ${fmt(hard.a.ext.latMax, 3)}]`);
  expect('急转: 右转 lean 为正', hard.a.trace.some((x) => x.lean > 0.15), `max=${fmt(hard.a.ext.leanMax, 3)}`);
  expect('急转: 左转 lean 为负', hard.a.ext.leanMin < -0.15, `min=${fmt(hard.a.ext.leanMin, 3)}`);
  expect('撞边: lat 不越界', Math.abs(wall.a.ext.latMax) <= 3.5001 && Math.abs(wall.a.ext.latMin) <= 3.5001, `[${fmt(wall.a.ext.latMin, 3)}, ${fmt(wall.a.ext.latMax, 3)}]`);
  expect('撞边: 触发 wall 脉冲', wall.a.ext.wallMax >= 0.5, `wallMax=${fmt(wall.a.ext.wallMax, 3)}`);
  expect('撞边: 触发边界反弹 (latVel 反向)', wall.a.ext.bounces > 0, `bounces=${wall.a.ext.bounces}`);
  expect('撞边: wall 每步衰减 (结束趋近 0)', wall.a.bike.wall < wall.a.ext.wallMax, `final=${fmt(wall.a.bike.wall, 4)}`);
  expect('撞边: 持续右转 lean 为正且封顶 ≤ 0.42', wall.a.ext.leanMax > 0.3 && wall.a.ext.leanMax <= 0.4201, `max=${fmt(wall.a.ext.leanMax, 3)}`);

  // boost depletion trace
  const dep = drain.a.trace;
  const at = (t) => dep[Math.min(dep.length - 1, Math.round(t * 120))];
  expect('掉boost: 6 s 内耗尽 (boost → 0)', Math.abs(drain.a.bike.boost) < 1e-6 || at(5.9).boost < 0.005, `boost@5.9=${fmt(at(5.9).boost, 4)} final=${fmt(drain.a.bike.boost, 4)}`);
  expect('掉boost: 耗尽后 boosting=false', at(4.2).boosting === false, `boosting@4.2=${at(4.2).boosting}`);
  expect('掉boost: 持续按住时不回充', at(5.9).boost <= 0.001, `boost@5.9=${fmt(at(5.9).boost, 5)}`);
  expect('掉boost: 松开后回充 (3 s ≈ +0.105)', Math.abs(at(8.9).boost - 0.105) < 0.01, `boost@8.9=${fmt(at(8.9).boost, 4)}`);
  expect('掉boost: 再按 boost 重新点火', at(9.2).boosting === true, `boosting@9.2=${at(9.2).boosting} boost@9.2=${fmt(at(9.2).boost, 4)}`);
  expect('掉boost: 速度先冲高再回落到 ~41', drain.a.ext.speedMax > 55 && at(5.9).speed < 42, `max=${fmt(drain.a.ext.speedMax, 2)} @5.9=${fmt(at(5.9).speed, 2)}`);
  expect('刹车: 从 >23 降到 ~7 m/s', Math.abs(brake.a.bike.speed - 7) < 0.05, `speed=${fmt(brake.a.bike.speed, 4)}`);
  expect('刹车: 刹车阶段速度单调不增', brake.a.trace.slice(120).every((x, i, arr) => i === 0 || x.speed <= arr[i - 1].speed + 1e-6));
  expect('刹车: 2 s 内已从 ~38 降到 <9 m/s', brake.a.trace[Math.round(3 * 120)].speed < 9, `speed@t=3=${fmt(brake.a.trace[Math.round(3 * 120)].speed, 3)}`);
  expect('松油滑行: 从 41 回落到 ~23', Math.abs(coast.a.bike.speed - 23) < 0.05, `speed=${fmt(coast.a.bike.speed, 4)}`);
  expect('松油滑行: 不消耗 boost、不触发 boosting', coast.a.ext.boostMax <= 1 && coast.a.ext.boostFrames === 0);

  // brake from rest should not accelerate
  const rest = wasmCore.createBike(60, 0, 0);
  for (let i = 0; i < 120; i++) wasmCore.stepBike(rest, 1 / 120, { brake: 1 });
  expect('刹车: 静止踩刹车保持 0 m/s', rest.speed === 0, `speed=${rest.speed}`);
  // boost disabled while braking
  const bb = wasmCore.createBike(60, 0, 23);
  for (let i = 0; i < 60; i++) wasmCore.stepBike(bb, 1 / 120, { brake: 1, boost: true });
  expect('刹车: 同时按 boost 不点火、不掉能量', bb.boost === 1 && bb.boosting === false && bb.boostActive === true, `boost=${bb.boost} boosting=${bb.boosting} active=${bb.boostActive}`);
}

// ---- 6. 30 s at 10 Hz / 120 Hz ----------------------------------------------
section('6. 30 s ride @ 10 Hz and 120 Hz');
function thirtyInput(t) {
  const throttle = t < 8 ? 1 : t < 18 ? 0.55 : t < 22 ? 0 : 0.9;
  const steer = 0.75 * Math.sin(t * 0.9) + 0.25 * Math.sin(t * 2.3);
  const boost = t >= 10 && t < 13.5;
  const brake = t >= 20 && t < 21.5;
  return { steer, throttle, brake, boost };
}
const ride30 = {};
for (const [label, core] of [['wasm', wasmCore], ['js', jsCore]]) {
  for (const hz of [10, 120]) {
    const key = `${label}@${hz}`;
    const r = runScript(core, { s: 60, lat: 0, speed: 23, duration: 30, hz, input: thirtyInput });
    ride30[key] = r;
    check(`[30s ${key}] no invalid state`, r.invalid.length === 0, r.invalid.slice(0, 3).join('; '));
    check(`[30s ${key}] lat within ±3.5`, r.ext.latMin >= -3.5001 && r.ext.latMax <= 3.5001, `[${fmt(r.ext.latMin, 3)}, ${fmt(r.ext.latMax, 3)}]`);
    check(`[30s ${key}] speed within 0..56`, r.ext.speedMin >= -1e-5 && r.ext.speedMax <= 56.0001, `[${fmt(r.ext.speedMin, 3)}, ${fmt(r.ext.speedMax, 3)}]`);
    check(`[30s ${key}] boost within 0..1`, r.ext.boostMin >= -1e-6 && r.ext.boostMax <= 1.0001, `[${fmt(r.ext.boostMin, 3)}, ${fmt(r.ext.boostMax, 3)}]`);
  }
}
const cmp30 = {
  '10Hz': compareRuns(ride30['wasm@10'], ride30['js@10']),
  '120Hz': compareRuns(ride30['wasm@120'], ride30['js@120'])
};
console.log('\n  wasm vs fallback (30 s):');
for (const hz of ['10Hz', '120Hz']) {
  console.log(`  ${pad(hz, 6)} final |Δ| s=${cmp30[hz].finalDiff.s.toExponential(2)} lat=${cmp30[hz].finalDiff.lat.toExponential(2)} speed=${cmp30[hz].finalDiff.speed.toExponential(2)} lean=${cmp30[hz].finalDiff.lean.toExponential(2)} boost=${cmp30[hz].finalDiff.boost.toExponential(2)} wheel=${cmp30[hz].finalDiff.wheel.toExponential(2)} crank=${cmp30[hz].finalDiff.crank.toExponential(2)}  maxStep s=${cmp30[hz].maxDiff.s.toExponential(2)}  boostFlagMismatch=${cmp30[hz].maxDiff.boosting}`);
  check(`[30s ${hz}] wasm vs fallback |Δs| < 0.02`, cmp30[hz].finalDiff.s < 0.02, cmp30[hz].finalDiff.s.toExponential(2));
  check(`[30s ${hz}] wasm vs fallback per-step |Δ| < 0.02`, Math.max(...NUM_KEYS.map((k) => cmp30[hz].maxDiff[k])) < 0.02, Math.max(...NUM_KEYS.map((k) => cmp30[hz].maxDiff[k])).toExponential(2));
  check(`[30s ${hz}] wasm vs fallback boosting flags agree`, cmp30[hz].maxDiff.boosting === 0, `${cmp30[hz].maxDiff.boosting} steps`);
}

console.log('\n  30 s ride (wasm path, 120 Hz), 每 5 s 采样:');
console.log(`  ${pad('t (s)', 7)} ${padLeft('s (m)', 10)} ${padLeft('speed (m/s)', 12)} ${padLeft('speed (km/h)', 12)} ${padLeft('lat (m)', 9)} ${padLeft('lean', 8)} ${padLeft('boost', 7)} ${padLeft('boosting', 9)}`);
const r120 = ride30['wasm@120'];
const r10 = ride30['wasm@10'];
for (let t = 0; t <= 30; t += 5) {
  const i = Math.min(r120.trace.length - 1, Math.round(t * 120));
  const x = r120.trace[i];
  console.log(`  ${pad(t.toFixed(1), 7)} ${padLeft(fmt(x.s, 2), 10)} ${padLeft(fmt(x.speed, 3), 12)} ${padLeft(fmt(x.speed * 3.6, 1), 12)} ${padLeft(fmt(x.lat, 3), 9)} ${padLeft(fmt(x.lean, 3), 8)} ${padLeft(fmt(x.boost, 3), 7)} ${padLeft(String(x.boosting), 9)}`);
}

console.log('\n  30 s final state comparison:');
console.log(`  ${pad('rate / path', 14)} ${padLeft('s', 11)} ${padLeft('speed', 9)} ${padLeft('lat', 9)} ${padLeft('lean', 8)} ${padLeft('boost', 8)} ${padLeft('wheel', 10)} ${padLeft('crank', 9)} ${padLeft('wall', 7)}`);
for (const [label, r] of [['10Hz wasm', ride30['wasm@10']], ['10Hz js', ride30['js@10']], ['120Hz wasm', ride30['wasm@120']], ['120Hz js', ride30['js@120']]]) {
  const b = r.bike;
  console.log(`  ${pad(label, 14)} ${padLeft(fmt(b.s, 3), 11)} ${padLeft(fmt(b.speed, 4), 9)} ${padLeft(fmt(b.lat, 4), 9)} ${padLeft(fmt(b.lean, 4), 8)} ${padLeft(fmt(b.boost, 4), 8)} ${padLeft(fmt(b.wheel, 2), 10)} ${padLeft(fmt(b.crank, 2), 9)} ${padLeft(fmt(b.wall, 4), 7)}`);
}
const ds = Math.abs(r120.bike.s - r10.bike.s);
const dv = Math.abs(r120.bike.speed - r10.bike.speed);
console.log(`  rate sensitivity: |Δs| 10Hz vs 120Hz = ${fmt(ds, 3)} m, |Δspeed| = ${fmt(dv, 3)} m/s`);
check('30 s: 10 Hz vs 120 Hz |Δs| < 2 m (rate-stable integration)', ds < 2, fmt(ds, 3));
check('30 s: 10 Hz vs 120 Hz |Δspeed| < 1 m/s', dv < 1, fmt(dv, 3));
check('30 s: distance plausible (> 900 m, < 1500 m)', r120.bike.s > 900 && r120.bike.s < 1500, fmt(r120.bike.s, 1));
check('30 s: final speed plausible (20..50 m/s)', r120.bike.speed > 20 && r120.bike.speed < 50, fmt(r120.bike.speed, 2));
check('30 s: hit the wall at least once (steer script)', r120.ext.wallMax > 0.5, `wallMax=${fmt(r120.ext.wallMax, 3)}`);
check('30 s: boost fired then drained', r120.ext.boostFrames > 0 && r120.ext.boostMin < 0.4, `frames=${r120.ext.boostFrames} min=${fmt(r120.ext.boostMin, 3)}`);
check('30 s: wall pulse decays between hits', r120.trace.some((x, i, arr) => i > 0 && x.wall < arr[i - 1].wall));

// ---- 7. summary -------------------------------------------------------------
section('SUMMARY');
console.log(`assertions passed: ${passed}, failed: ${failures.length}`);
if (failures.length) {
  console.log('\nFAILED:');
  for (const f of failures) console.log('  ✗ ' + f);
  process.exitCode = 1;
} else {
  console.log('✓ ALL CORE TESTS PASSED — wasm and JS fallback agree within tolerance.');
}
