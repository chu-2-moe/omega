/* ============================================================================
 * OMEGA / 虚空骑迹 — celestial wonders (celestial-3d)
 *
 *   createCelestial(ctx)   ctx = { THREE, world, course, track }
 *     -> { update(dt, t, state), setSector(i, immediate), pulseGate(i),
 *          pulsePass(pos), getDebug(), dispose(), group }
 *
 * Owns: star-whale (主鲸) + star-calf (幼鲸), comet wake, constellation net,
 *       star-lotus blooms at the colossal rings / beside gates / in the sky,
 *       floating crystal clusters, sky constellations, ambient fireflies,
 *       occasional 3D meteors.
 *
 * Adds everything to world.scene. Owns NO renderer / camera / postprocessing.
 * Shader convention: raw LINEAR HDR output (no tone map / colorspace includes) so
 * the world composer (RenderPass -> UnrealBloom -> OutputPass(ACES+sRGB) -> final)
 * does the grading; reflections (mirror pass) pick the materials up automatically.
 *
 * state = { mode:'pv'|'play'|'pause', bike:{s,lat,speed,boost}, playerPos,
 *           firstPerson, sector, pvT? }
 *   - pvT is accepted normalised (0..1) or in seconds (0..10.8).
 *   - sector auto-follows state.sector; setSector(i) can be called explicitly.
 * ========================================================================== */

const TAU = Math.PI * 2;

/* ------------------------------------------------------------------ math -- */
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
};
const damp = (lambda, dt) => 1 - Math.exp(-lambda * dt);
const fract = (x) => x - Math.floor(x);
function hash1(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/* Catmull-Rom over non-uniform knots: knots = [[x, v0, v1...], ...] */
function crEval(knots, x) {
  const n = knots.length;
  const m = knots[0].length - 1;
  const out = new Array(m);
  if (x <= knots[0][0]) {
    for (let k = 0; k < m; k++) out[k] = knots[0][k + 1];
    return out;
  }
  if (x >= knots[n - 1][0]) {
    for (let k = 0; k < m; k++) out[k] = knots[n - 1][k + 1];
    return out;
  }
  let i = 0;
  while (i < n - 2 && x > knots[i + 1][0]) i++;
  const k0 = knots[Math.max(0, i - 1)];
  const k1 = knots[i];
  const k2 = knots[i + 1];
  const k3 = knots[Math.min(n - 1, i + 2)];
  const t = (x - k1[0]) / (k2[0] - k1[0] || 1e-6);
  const t2 = t * t;
  const t3 = t2 * t;
  for (let k = 0; k < m; k++) {
    const v0 = k0[k + 1], v1 = k1[k + 1], v2 = k2[k + 1], v3 = k3[k + 1];
    out[k] =
      0.5 *
      (2 * v1 + (-v0 + v2) * t + (2 * v0 - 5 * v1 + 4 * v2 - v3) * t2 + (-v0 + 3 * v1 - 3 * v2 + v3) * t3);
  }
  return out;
}

/* -------------------------------------------------------- whale constants -- */
const WHALE_LEN = 40; // nose z=+20 -> peduncle z=-20
const WHALE_AMAX = 0.32;
const WHALE_AMAY = 1.9;
const WHALE_BEND_U0 = 0.28;
const WHALE_SWIM_SPEED = 1.45;

const WHALE_PROFILE = [
  [0.0, 0.02], [0.012, 0.22], [0.03, 0.43], [0.058, 0.6], [0.095, 0.74],
  [0.145, 0.86], [0.215, 0.95], [0.31, 1.0], [0.43, 1.0], [0.545, 0.94],
  [0.645, 0.82], [0.735, 0.65], [0.815, 0.47], [0.885, 0.32], [0.945, 0.23],
  [0.985, 0.18], [1.0, 0.145], [1.02, 0.012]
];
const PHI = 1.02;

function profile(u) {
  const v = crEval(WHALE_PROFILE, clamp(u, 0, PHI))[0];
  return clamp(v, 0.01, 1.06);
}
function bodySurface(u, a, out) {
  const r = profile(u);
  const tail = smoothstep(0.62, 0.95, u);
  const rx = r * 4.35 * (1 - 0.34 * tail);
  const ry = r * 4.65 * (1 + 0.10 * tail);
  const ca = Math.cos(a), sa = Math.sin(a);
  const e = 0.82;
  const sx = Math.sign(ca) * Math.pow(Math.abs(ca), e);
  const sy = Math.sign(sa) * Math.pow(Math.abs(sa), e);
  let x = rx * sx;
  let y = ry * sy;
  // fuller throat/belly, slightly flatter back in the front half
  const front = 1 - smoothstep(0.45, 0.82, u);
  if (y < 0) { y *= 1 + 0.10 * front; x *= 1 + 0.045 * front; }
  else { y *= 1 - 0.045 * front; }
  out.x = x;
  out.y = y;
  out.z = 20 - 40 * u;
  return out;
}
/* CPU mirror of the shader swim bend (used for star-net / scatter / trail). */
function bendLocal(x, y, z, u, swim, out) {
  const t = clamp((u - WHALE_BEND_U0) / (1 - WHALE_BEND_U0), 0, 1);
  const w = t * t * (3 - 2 * t);
  const ph = u * 4.6 - swim;
  out.x = x + WHALE_AMAX * w * w * Math.sin(ph * 0.55 + 0.6);
  out.y = y + WHALE_AMAY * w * w * Math.sin(ph);
  out.z = z;
  return out;
}

/* ------------------------------------------------------------- fallbacks -- */
const SECTOR_FALLBACK = [
  { deep: '#07122e', mid: '#1b5f86', rim: '#8ff8ea', gold: '#ffc98a', nebA: '#7a5cff', nebB: '#ff6b8a', star: '#fff3d6' },
  { deep: '#140d33', mid: '#5b2b9e', rim: '#b7a2ff', gold: '#ffc9a0', nebA: '#ff7ac2', nebB: '#7cffb0', star: '#fff0e0' },
  { deep: '#05152f', mid: '#1f5fa8', rim: '#86e6ff', gold: '#ffb26d', nebA: '#ff6696', nebB: '#6f8cff', star: '#fff2d8' },
  { deep: '#2a1026', mid: '#a34a63', rim: '#ffd58a', gold: '#ff9b6a', nebA: '#ff6f9a', nebB: '#7ff0e0', star: '#fff6e2' }
];

/* Sector trajectory biases for the main whale: [lat, up, lead]. */
const SECTOR_TRAJ = [
  { lat: 15, up: 23, lead: 64, side: 1 },
  { lat: -16, up: 25, lead: 70, side: -1 },
  { lat: 9, up: 23, lead: 56, side: 1 },
  { lat: 14, up: 26, lead: 78, side: 1 }
];

/* PV choreography. Main whale: far ahead-right/high -> sweeps in -> companion.
 * Calf: behind the rider so the front-facing PV shot (3.4-6.8 s, camera looks
 * back at the rider) has a star-whale in the background, then catches up and
 * swoops past on the right as the camera settles back to chase. */
const PV_MAIN_KNOTS = [
  [0.0, 104, 28, 18],
  [0.14, 92, 22, 18],
  [0.32, 78, 16, 18],
  [0.5, 68, 13, 19],
  [0.7, 63, 13, 21],
  [0.88, 64, 14, 23]
];
const PV_CALF_KNOTS = [
  [0.0, -22, 9, 10.5],
  [0.28, -27, 9, 10],
  [0.56, -36, 10, 11.5],
  [0.68, -35, 11, 11.5]
];

/* -------------------------------------------------- sky / lotus placement -- */
/* Note: world-3d's colossal sector rings sit at s=600/1200/1800/2400, centred on
 * the road at up=1.58 with r~19-22.5m. Ring crowns hug those; sky lotuses keep
 * clear of the whale corridor. Gate-side lotuses sit >=9m lateral from gates. */
const RING_CROWNS = [
  { s: 600, petal: 9.4, r0: 25.0, phase: 0.0 },
  { s: 1200, petal: 9.4, r0: 25.0, phase: 1.7 },
  { s: 1800, petal: 9.4, r0: 25.0, phase: 3.1 },
  { s: 2400, petal: 9.8, r0: 25.2, phase: 4.6 }
];
const SKY_LOTUS = [
  { s: 166, lat: -13.5, up: 16.5, size: 4.0, phase: 0.4 },
  { s: 300, lat: -30, up: 26, size: 6.6, phase: 1.3 },
  { s: 880, lat: 31, up: 28, size: 6.8, phase: 2.2 },
  { s: 1470, lat: -30, up: 27, size: 6.2, phase: 3.4 },
  { s: 2080, lat: 31, up: 29, size: 7.0, phase: 4.2 }
];
const GATE_LOTUS = [
  { gate: 2, side: 1, off: 9.4 },
  { gate: 6, side: -1, off: 9.0 },
  { gate: 10, side: 1, off: 9.6 },
  { gate: 14, side: -1, off: 8.9 },
  { gate: 18, side: 1, off: 9.3 }
];
const CRYSTAL_SPOTS = [
  { s: 140, lat: -13.5, up: 4.2, phase: 0.3 },
  { s: 430, lat: 11.6, up: 3.7, phase: 1.2 },
  { s: 760, lat: -12.2, up: 5.0, phase: 2.1 },
  { s: 1080, lat: 13.0, up: 3.4, phase: 3.0 },
  { s: 1400, lat: -11.6, up: 4.5, phase: 3.9 },
  { s: 1640, lat: 12.4, up: 5.2, phase: 4.7 },
  { s: 2000, lat: -13.0, up: 3.9, phase: 5.3 },
  { s: 2210, lat: 11.2, up: 4.7, phase: 0.9 }
];
const SKY_CONSTELLATIONS = [
  { pattern: 'whale', s: 150, lat: 21, up: 24, scale: 1.9, phase: 0.2, spin: 0.05 },
  { pattern: 'dipper', s: 520, lat: -37, up: 43, scale: 2.6, phase: 1.1, spin: -0.05 },
  { pattern: 'lotus', s: 990, lat: 36, up: 40, scale: 2.7, phase: 2.0, spin: 0.045 },
  { pattern: 'koi', s: 1560, lat: -34, up: 44, scale: 2.6, phase: 2.9, spin: 0.055 },
  { pattern: 'crown', s: 2060, lat: 32, up: 40, scale: 2.8, phase: 3.8, spin: -0.05 },
  { pattern: 'whale', s: 2330, lat: -30, up: 33, scale: 3.0, phase: 4.6, spin: 0.04 }
];

/* Constellation patterns: nodes [x, y], lines [a, b], big = bright anchors. */
const PATTERNS = {
  whale: {
    nodes: [[5.2, 0.4], [4.0, 2.0], [2.2, 2.4], [0.9, 3.5], [-0.4, 2.2], [-2.6, 1.4], [-4.2, 2.9], [-5.3, 0.6], [-3.6, -1.0], [-1.4, -1.8], [1.2, -2.2], [3.6, -1.6], [4.3, -0.2], [2.0, -0.6], [1.4, -3.8], [3.0, 0.8]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 0], [1, 15], [15, 12], [2, 14], [14, 10], [5, 13], [13, 15], [9, 13]],
    big: [0, 3, 6, 7, 11, 15]
  },
  dipper: {
    nodes: [[-3.6, 1.2], [-2.2, 1.9], [-0.8, 1.6], [0.4, 0.9], [1.6, 0.2], [3.3, 0.8], [3.8, 2.4], [2.2, 3.2], [2.0, 1.7], [0.2, 2.2]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 5], [8, 9], [9, 3], [2, 9]],
    big: [0, 3, 4, 6, 7]
  },
  lotus: {
    nodes: [[0, 1.6], [0.2, 0.1], [1.6, 0.9], [2.6, 0.2], [1.9, -1.2], [0.7, -0.8], [-0.8, -0.6], [-2.5, -1.0], [-2.2, 0.9], [-0.7, 0.6], [0, 3.1], [1.0, 2.2], [-1.1, 2.3]],
    lines: [[0, 11], [11, 1], [0, 12], [12, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 1], [1, 6], [6, 7], [7, 8], [8, 9], [9, 1], [0, 10]],
    big: [0, 3, 7, 10]
  },
  koi: {
    nodes: [[4.2, 0.2], [2.8, 1.3], [1.0, 1.5], [-0.8, 1.0], [-2.2, 1.8], [-3.6, 1.0], [-4.6, -0.3], [-3.4, -1.3], [-1.6, -1.4], [0.4, -1.2], [2.2, -1.2], [3.6, -0.6], [0.2, 2.6], [-0.4, -2.4]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 0], [2, 12], [12, 4], [9, 13], [13, 7], [3, 9]],
    big: [0, 3, 6, 9, 12]
  },
  crown: {
    nodes: [[-2.6, 0.2], [-1.7, 1.6], [-0.8, 0.7], [0, 2.5], [0.8, 0.7], [1.7, 1.6], [2.6, 0.2], [0, -0.3], [0, -1.6]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [2, 7], [4, 7], [7, 8], [0, 7], [6, 7]],
    big: [0, 3, 6, 8]
  }
};

/* ========================================================================== */
export function createCelestial(ctx = {}) {
  const { THREE, world, course, track } = ctx || {};
  const noopApi = {
    update() {}, setSector() {}, pulseGate() { return false; }, pulsePass() { return false; },
    getDebug() { return { available: false }; }, dispose() {}, group: null
  };
  if (!THREE || !world || !world.scene) {
    console.warn('[celestial] missing THREE/world.scene — celestial layer disabled');
    return noopApi;
  }

  const scene = world.scene;
  const root = new THREE.Group();
  root.name = 'celestial';
  scene.add(root);

  /* Fallback track if none supplied (preview / integration safety). */
  const fakeFrame = { p: { x: 0, y: 3.2, z: 0 }, T: { x: 0, y: 0, z: 1 }, R: { x: 1, y: 0, z: 0 }, heading: 0, pitch: 0, curv: 0 };
  const trk = track && typeof track.frame === 'function'
    ? track
    : { sMax: 2400, baseY: 3.2, frame: (s, out) => { out = out || {}; out.p = { x: 0, y: 3.2, z: s }; out.T = { x: 0, y: 0, z: 1 }; out.R = { x: 1, y: 0, z: 0 }; out.heading = 0; out.pitch = 0; out.curv = 0; return out; } };
  const baseY = Number.isFinite(trk.baseY) ? trk.baseY : 3.2;
  const sMax = Number.isFinite(trk.sMax) ? trk.sMax : 2400;
  const _tf = { p: { x: 0, y: 0, z: 0 }, T: { x: 0, y: 0, z: 0 }, R: { x: 0, y: 0, z: 0 }, heading: 0, pitch: 0, curv: 0 };
  function trackPos(s, lat, up, out) {
    const f = trk.frame(s, _tf);
    out.x = f.p.x + f.R.x * (lat || 0);
    out.y = f.p.y + (up || 0);
    out.z = f.p.z + f.R.z * (lat || 0);
    return out;
  }

  const SECTOR_COUNT = Math.max(1, (course && course.SECTORS && course.SECTORS.length) || 4);
  const wrapSector = (i) => ((Math.round(i) % SECTOR_COUNT) + SECTOR_COUNT) % SECTOR_COUNT;
  const sectorDefs = [];
  for (let i = 0; i < SECTOR_COUNT; i++) sectorDefs.push(buildPalette(i));

  function buildPalette(i) {
    const P = course && course.SECTORS && course.SECTORS[i] && course.SECTORS[i].palette;
    const fb = SECTOR_FALLBACK[i % SECTOR_FALLBACK.length];
    const C = (hex) => new THREE.Color(hex);
    const pick = (v, f) => (typeof v === 'string' && v.length ? C(v) : C(f));
    const rim = pick(P && P.glow, fb.rim);
    const gold = pick(P && P.warm, fb.gold);
    const nebA = pick(P && P.violet, fb.nebA);
    const nebB = pick(P && P.rose, fb.nebB);
    const star = pick(P && P.accent, fb.star).clone().lerp(C('#ffffff'), 0.42);
    const mid = pick(P && P.horizon, fb.mid).clone().lerp(rim, 0.46);
    const deep = pick(P && P.mid, fb.deep).clone().multiplyScalar(0.42).lerp(pick(P && P.top, fb.deep), 0.45);
    return { deep, mid, rim, gold, nebA, nebB, star };
  }

  const curPal = clonePal(sectorDefs[0]);
  let sectorTarget = wrapSector(Number.isFinite(ctx.sector) ? ctx.sector : 0);
  let sectorPulse = 0.6;
  function clonePal(p) {
    return { deep: p.deep.clone(), mid: p.mid.clone(), rim: p.rim.clone(), gold: p.gold.clone(), nebA: p.nebA.clone(), nebB: p.nebB.clone(), star: p.star.clone() };
  }
  function copyPal(dst, src) {
    dst.deep.copy(src.deep); dst.mid.copy(src.mid); dst.rim.copy(src.rim); dst.gold.copy(src.gold);
    dst.nebA.copy(src.nebA); dst.nebB.copy(src.nebB); dst.star.copy(src.star);
  }
  function lerpPal(dst, src, k) {
    dst.deep.lerp(src.deep, k); dst.mid.lerp(src.mid, k); dst.rim.lerp(src.rim, k); dst.gold.lerp(src.gold, k);
    dst.nebA.lerp(src.nebA, k); dst.nebB.lerp(src.nebB, k); dst.star.lerp(src.star, k);
  }

  /* trajectory state (smoothed) */
  const traj = { lat: SECTOR_TRAJ[0].lat, up: SECTOR_TRAJ[0].up, lead: SECTOR_TRAJ[0].lead, side: SECTOR_TRAJ[0].side };

  /* ------------------------------------------------------------ uniforms -- */
  const U = {
    uTime: { value: 0 },
    uSwim: { value: 0 },
    uPulse: { value: 0 },
    uBright: { value: 1 },
    uGain: { value: 0.55 },
    uRim: { value: new THREE.Color() },
    uGold: { value: new THREE.Color() },
    uStar: { value: new THREE.Color() },
    uDeep: { value: new THREE.Color() },
    uMid: { value: new THREE.Color() },
    uNebA: { value: new THREE.Color() },
    uNebB: { value: new THREE.Color() },
    uPixelScale: { value: 800 }
  };
  function syncPaletteUniforms() {
    U.uRim.value.copy(curPal.rim);
    U.uGold.value.copy(curPal.gold);
    U.uStar.value.copy(curPal.star);
    U.uDeep.value.copy(curPal.deep);
    U.uMid.value.copy(curPal.mid);
    U.uNebA.value.copy(curPal.nebA);
    U.uNebB.value.copy(curPal.nebB);
  }
  syncPaletteUniforms();
  if (ctx && Number.isFinite(ctx.gain)) U.uGain.value = clamp(ctx.gain, 0.1, 2.0);

  /* ------------------------------------------------------------- textures -- */
  function makeFlareTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 128, 128);
    const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    rg.addColorStop(0.0, 'rgba(255,255,255,1)');
    rg.addColorStop(0.12, 'rgba(255,255,255,0.98)');
    rg.addColorStop(0.28, 'rgba(255,255,255,0.45)');
    rg.addColorStop(0.55, 'rgba(255,255,255,0.10)');
    rg.addColorStop(1.0, 'rgba(255,255,255,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, 128, 128);
    g.globalCompositeOperation = 'lighter';
    const spike = (horiz) => {
      const lg = horiz ? g.createLinearGradient(0, 0, 128, 0) : g.createLinearGradient(0, 0, 0, 128);
      lg.addColorStop(0, 'rgba(255,255,255,0)');
      lg.addColorStop(0.42, 'rgba(255,255,255,0.10)');
      lg.addColorStop(0.5, 'rgba(255,255,255,0.85)');
      lg.addColorStop(0.58, 'rgba(255,255,255,0.10)');
      lg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = lg;
      if (horiz) g.fillRect(0, 62, 128, 4);
      else g.fillRect(62, 0, 4, 128);
    };
    spike(true);
    spike(false);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  }
  function makeGlowTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    rg.addColorStop(0, 'rgba(255,255,255,0.95)');
    rg.addColorStop(0.22, 'rgba(255,255,255,0.55)');
    rg.addColorStop(0.52, 'rgba(255,255,255,0.16)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  }
  const texFlare = makeFlareTexture();
  const texGlow = makeGlowTexture();

  const owned = []; // { geometry, material, texture }
  const own = (o) => { owned.push(o); return o; };

  /* ====================================================================== *
   *  MATERIALS
   * ====================================================================== */
  const NOISE_GLSL = `
    float hash13(vec3 p3) {
      p3 = fract(p3 * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }
    float vnoise(vec3 p) {
      vec3 i = floor(p);
      vec3 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = mix(hash13(i), hash13(i + vec3(1.0, 0.0, 0.0)), f.x);
      float b = mix(hash13(i + vec3(0.0, 1.0, 0.0)), hash13(i + vec3(1.0, 1.0, 0.0)), f.x);
      float c = mix(hash13(i + vec3(0.0, 0.0, 1.0)), hash13(i + vec3(1.0, 0.0, 1.0)), f.x);
      float d = mix(hash13(i + vec3(0.0, 1.0, 1.0)), hash13(i + vec3(1.0, 1.0, 1.0)), f.x);
      return mix(mix(a, b, f.y), mix(c, d, f.y), f.z);
    }
    float fbm2(vec3 p) { return 0.62 * vnoise(p) + 0.38 * vnoise(p * 2.17 + 5.3); }
  `;
  const BEND_GLSL = `
    vec3 whaleBendPos(vec3 p, float u) {
      float t = clamp((u - 0.28) / 0.72, 0.0, 1.0);
      float w = t * t * (3.0 - 2.0 * t);
      float ph = u * 4.6 - uSwim;
      p.y += 1.9 * w * w * sin(ph);
      p.x += 0.32 * w * w * sin(ph * 0.55 + 0.6);
      return p;
    }
    vec3 whaleBendNormal(vec3 n, float u) {
      float t = clamp((u - 0.28) / 0.72, 0.0, 1.0);
      float w = t * t * (3.0 - 2.0 * t);
      float dw = 6.0 * t * (1.0 - t) / 0.72;
      float ph = u * 4.6 - uSwim;
      float phx = ph * 0.55 + 0.6;
      float dydz = 1.9 * (2.0 * w * dw * sin(ph) + w * w * cos(ph) * 4.6) * (-0.025);
      float dxdz = 0.32 * (2.0 * w * dw * sin(phx) + w * w * cos(phx) * 4.6 * 0.55) * (-0.025);
      return normalize(vec3(n.x, n.y, n.z - dxdz * n.x - dydz * n.y));
    }
  `;

  const BODY_VERT = `
    attribute float aU;
    uniform float uSwim;
    varying vec3 vLocal;
    varying vec3 vWorld;
    varying vec3 vNormalW;
    varying float vU;
    ${BEND_GLSL}
    void main() {
      vec3 p = whaleBendPos(position, aU);
      vec3 n = whaleBendNormal(normal, aU);
      vec4 wp = modelMatrix * vec4(p, 1.0);
      vWorld = wp.xyz;
      vLocal = position;
      vU = aU;
      vNormalW = normalize(mat3(modelMatrix) * n);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;
  const BODY_FRONT_FRAG = `
    uniform float uTime;
    uniform float uPulse;
    uniform float uGain;
    uniform vec3 uDeep;
    uniform vec3 uMid;
    uniform vec3 uRim;
    uniform vec3 uGold;
    uniform vec3 uNebA;
    uniform vec3 uNebB;
    uniform vec3 uStar;
    varying vec3 vLocal;
    varying vec3 vWorld;
    varying vec3 vNormalW;
    varying float vU;
    ${NOISE_GLSL}
    void main() {
      vec3 N = normalize(vNormalW);
      vec3 V = normalize(cameraPosition - vWorld);
      float ndv = clamp(dot(N, V), 0.0, 1.0);
      float fres = pow(1.0 - ndv, 2.1);
      float fres2 = pow(1.0 - ndv, 5.0);
      float theta = atan(vLocal.y, abs(vLocal.x) + 0.0001);
      vec3 np = vLocal * vec3(0.42, 0.42, 0.17);
      np.z -= uTime * 0.22;
      float n1 = fbm2(np + vec3(0.0, 0.0, 1.3));
      float n2 = fbm2(np * 1.9 + vec3(3.1, 1.7, 2.4));
      float cloud = smoothstep(0.26, 0.80, n1);
      vec3 base = mix(uDeep * 1.35, uMid * 0.64, cloud);
      base = mix(base, uNebA, smoothstep(0.58, 0.96, n2) * 0.38);
      base += uNebB * smoothstep(0.72, 1.0, n1 * n2 * 1.7) * 0.16;
      base *= 0.50 + 0.78 * smoothstep(-0.35, 0.95, N.y);

      vec3 sp = vLocal * vec3(1.12, 1.12, 0.80);
      vec3 sc = floor(sp);
      float h = hash13(sc);
      float star = smoothstep(0.13, 0.0, length(fract(sp) - 0.5)) * step(0.90, h);
      star *= 0.6 + 0.4 * sin(uTime * 1.9 + h * 43.0);
      vec3 sp2 = vLocal * vec3(2.6, 2.6, 1.7) + 9.0;
      vec3 sc2 = floor(sp2);
      float h2 = hash13(sc2 + 4.7);
      float star2 = smoothstep(0.20, 0.0, length(fract(sp2) - 0.5)) * step(0.94, h2);
      star2 *= 0.55 + 0.45 * sin(uTime * 2.4 + h2 * 31.0);

      float mouthT = -0.62 + 0.52 * smoothstep(0.015, 0.235, vU);
      float md = (theta - mouthT) / 0.055;
      float mouth = exp(-md * md);
      mouth *= smoothstep(0.0, 0.04, vU) * (1.0 - smoothstep(0.225, 0.28, vU));
      mouth *= smoothstep(0.12, 0.42, abs(vLocal.x));

      float pleatMask = (1.0 - smoothstep(-0.95, -0.42, theta)) * smoothstep(0.03, 0.09, vU) * (1.0 - smoothstep(0.36, 0.46, vU));
      float pleat = 0.5 + 0.5 * cos(theta * 26.0);

      float rimPulse = 0.76 + 0.24 * sin(vU * 8.0 - uTime * 1.5 + theta * 2.0 + 0.6);
      vec3 rim = uRim * fres * 1.25 * rimPulse + uGold * fres2 * 1.15;
      vec3 col = base + rim;
      // starry dorsal ridge
      float sd = (theta - 1.5708) / 0.13;
      float spine = exp(-sd * sd) * smoothstep(0.03, 0.14, vU) * (1.0 - smoothstep(0.80, 0.97, vU));
      col += uRim * spine * (0.36 + 0.30 * sin(vU * 15.0 - uTime * 2.2));
      col += uGold * spine * 0.16;
      // slow bioluminescent bands along the flank
      float flowB = sin(vU * 13.0 - uTime * 1.4 + theta * 2.0 + n1 * 3.0) * 0.5 + 0.5;
      float band = smoothstep(0.74, 1.0, flowB) * smoothstep(0.30, 0.85, cloud);
      col += uNebB * band * 0.42 + uRim * band * 0.22;
      col += uStar * (star * 1.9 + star2 * 1.0);
      col += uGold * mouth * 0.95;
      col += uRim * (0.12 + 0.07 * pleat) * pleatMask;
      col += uRim * uPulse * (0.3 + 0.7 * fres);
      float alpha = 0.26 + 0.26 * (1.0 - ndv) + 0.44 * fres + star * 0.55 + mouth * 0.45 + 0.08 * cloud + spine * 0.16;
      alpha = clamp(alpha, 0.0, 0.97);
      gl_FragColor = vec4(col * uGain, alpha);
    }
  `;
  const BODY_BACK_FRAG = `
    uniform float uTime;
    uniform float uPulse;
    uniform float uGain;
    uniform vec3 uDeep;
    uniform vec3 uMid;
    uniform vec3 uRim;
    uniform vec3 uNebA;
    uniform vec3 uNebB;
    uniform vec3 uStar;
    varying vec3 vLocal;
    varying vec3 vWorld;
    varying vec3 vNormalW;
    varying float vU;
    ${NOISE_GLSL}
    void main() {
      vec3 N = normalize(vNormalW);
      vec3 V = normalize(cameraPosition - vWorld);
      float ndv = abs(dot(N, V));
      float fres = pow(1.0 - ndv, 2.0);
      vec3 np = vLocal * vec3(0.36, 0.36, 0.15);
      np.z -= uTime * 0.18;
      float n1 = fbm2(np + vec3(0.0, 0.0, 1.3));
      float n2 = fbm2(np * 1.7 + vec3(3.1, 1.7, 2.4));
      float cloud = smoothstep(0.28, 0.82, n1);
      vec3 c = uDeep * 1.0 + uMid * (0.30 * cloud);
      c += uNebA * (0.24 * cloud * smoothstep(0.5, 0.95, n2));
      c += uNebB * 0.09 * smoothstep(0.7, 1.0, n1 * n2 * 1.7);
      c += uRim * (0.08 + 0.22 * fres);
      vec3 sp = vLocal * vec3(1.2, 1.2, 0.85) + 4.0;
      vec3 sc = floor(sp);
      float h = hash13(sc);
      float star = smoothstep(0.18, 0.0, length(fract(sp) - 0.5)) * step(0.88, h);
      star *= 0.55 + 0.45 * sin(uTime * 1.6 + h * 37.0);
      c += uStar * star * 1.0;
      c *= 0.55 + 0.45 * uPulse;
      gl_FragColor = vec4(c * uGain, 1.0);
    }
  `;
  const FIN_VERT = `
    attribute float aSpan;
    attribute float aChord;
    varying vec3 vWorld;
    varying vec3 vNormalW;
    varying vec2 vF;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      vF = vec2(aSpan, aChord);
      vNormalW = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;
  const FIN_FRAG = `
    uniform float uTime;
    uniform float uPulse;
    uniform float uGain;
    uniform vec3 uDeep;
    uniform vec3 uMid;
    uniform vec3 uRim;
    uniform vec3 uGold;
    uniform vec3 uNebA;
    uniform vec3 uStar;
    varying vec3 vWorld;
    varying vec3 vNormalW;
    varying vec2 vF;
    void main() {
      vec3 N = normalize(vNormalW);
      if (!gl_FrontFacing) N = -N;
      vec3 V = normalize(cameraPosition - vWorld);
      float ndv = clamp(dot(N, V), 0.0, 1.0);
      float fres = pow(1.0 - ndv, 1.7);
      float span = vF.x;
      float chord = vF.y;
      float rays = pow(clamp(0.5 + 0.5 * cos((chord - 0.5) * 24.0 + span * 1.5), 0.0, 1.0), 5.0);
      float lead = smoothstep(0.22, 0.0, chord);
      float trailEdge = smoothstep(0.86, 1.0, chord);
      float tip = smoothstep(0.68, 1.0, span);
      float flow = 0.74 + 0.26 * sin(span * 7.0 - uTime * 1.7 + chord * 3.0);
      vec3 base = mix(uDeep * 1.3, uMid * 0.68, 0.28 + 0.5 * span);
      base = mix(base, uNebA, 0.25 * smoothstep(0.4, 1.0, span));
      vec3 col = base * 0.75;
      col += uRim * (fres * 1.15 * flow + rays * 0.30 * (0.25 + span) * flow);
      col += uGold * (lead * 0.8 + tip * 0.45 + trailEdge * 0.18);
      col += uStar * rays * tip * 0.45;
      col += uRim * uPulse * (0.2 + 0.5 * fres);
      float alpha = 0.24 + 0.38 * fres + 0.30 * rays * (0.2 + 0.8 * span) + 0.38 * lead + 0.28 * tip;
      alpha = clamp(alpha, 0.0, 0.96);
      gl_FragColor = vec4(col * uGain, alpha);
    }
  `;
  const EYE_VERT = `
    attribute float aPart;
    varying vec3 vWorld;
    varying vec3 vNormalW;
    varying float vPart;
    varying float vFacing;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      vNormalW = normalize(mat3(modelMatrix) * normal);
      vPart = aPart;
      vec3 eyeCenter = (modelMatrix * vec4(0.0, -0.50, 13.86, 1.0)).xyz;
      vFacing = dot(normalize(wp.xyz - eyeCenter), normalize(cameraPosition - eyeCenter));
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;
  const EYE_FRAG = `
    uniform float uTime;
    uniform float uPulse;
    uniform float uGain;
    uniform vec3 uRim;
    uniform vec3 uGold;
    varying vec3 vWorld;
    varying vec3 vNormalW;
    varying float vPart;
    varying float vFacing;
    void main() {
      if (vFacing < 0.05) discard;
      if (vPart < 0.5) {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorld);
        float rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.0);
        vec3 c = vec3(0.003, 0.010, 0.022) + uRim * rim * 0.22;
        gl_FragColor = vec4(c, 0.96);
      } else {
        vec3 c = (vPart > 1.5 ? uGold : uRim) * (2.4 + 0.6 * sin(uTime * 2.0 + 0.6)) * (1.0 + uPulse * 0.8);
        gl_FragColor = vec4(c * uGain, 1.0);
      }
    }
  `;
  const STAR_VERT = `
    attribute vec3 aMix;
    attribute float aSize;
    attribute float aPhase;
    attribute float aAlpha;
    uniform float uTime;
    uniform float uPixelScale;
    uniform float uPulse;
    uniform float uGain;
    uniform vec3 uRim;
    uniform vec3 uGold;
    uniform vec3 uStar;
    varying vec3 vColor;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      float dist = max(-mv.z, 1.0);
      gl_PointSize = clamp(aSize * uPixelScale / dist, 1.0, 256.0);
      float tw = 0.64 + 0.36 * sin(uTime * (0.7 + fract(aPhase) * 1.9) + aPhase * 6.2831);
      vec3 base = (uRim * aMix.x + uGold * aMix.y + uStar * aMix.z) * 1.95;
      vColor = base * aAlpha * (0.34 + 0.72 * tw) * (1.0 + uPulse * 0.45) * uGain;
    }
  `;
  const STAR_FRAG = `
    uniform sampler2D uMap;
    varying vec3 vColor;
    void main() {
      float a = texture2D(uMap, gl_PointCoord).a;
      gl_FragColor = vec4(vColor * a, 1.0);
    }
  `;
  const LINE_VERT = `
    attribute vec3 aMix;
    attribute float aPhase;
    attribute float aFrac;
    uniform float uTime;
    uniform float uPulse;
    uniform float uGain;
    uniform vec3 uRim;
    uniform vec3 uGold;
    uniform vec3 uStar;
    varying vec3 vColor;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      float tw = 0.5 + 0.5 * sin(uTime * 0.9 + aFrac * 9.0 + aPhase * 6.2831);
      vec3 base = (uRim * aMix.x + uGold * aMix.y + uStar * aMix.z) * 1.62;
      vColor = base * (0.26 + 0.50 * tw) * (1.0 + uPulse * 0.4) * uGain;
    }
  `;
  const LINE_FRAG = `
    varying vec3 vColor;
    void main() { gl_FragColor = vec4(vColor, 1.0); }
  `;
  const TRAIL_VERT = `
    attribute float aT;
    attribute float aSide;
    attribute float aKind;
    varying float vT;
    varying float vSide;
    varying float vKind;
    void main() {
      vT = aT; vSide = aSide; vKind = aKind;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;
  const TRAIL_FRAG = `
    uniform float uTime;
    uniform float uPulse;
    uniform float uGain;
    uniform vec3 uRim;
    uniform vec3 uGold;
    uniform vec3 uStar;
    varying float vT;
    varying float vSide;
    varying float vKind;
    void main() {
      float edge = 1.0 - abs(vSide);
      float edgeSoft = smoothstep(0.0, 0.75, edge);
      float invT = clamp(1.0 - vT, 0.0, 1.0);
      float fade = invT * sqrt(invT) * (0.30 + 0.70 * edgeSoft);
      float shimmer = 0.72 + 0.28 * sin(vT * 30.0 - uTime * 4.0 + vSide * 2.0);
      vec3 base;
      if (vKind > 0.5) {
        base = mix(uStar * 1.7, uGold * 1.05, smoothstep(0.08, 0.8, vT));
        fade *= 1.25;
      } else {
        base = mix(uRim * 1.0, uGold * 0.8, smoothstep(0.2, 0.95, vT));
      }
      vec3 c = base * fade * shimmer * (0.85 + 0.35 * uPulse) * uGain;
      gl_FragColor = vec4(c, 1.0);
    }
  `;
  const PETAL_VERT = `
    attribute float aU;
    attribute float aV;
    attribute float aPhase;
    attribute float aHue;
    attribute float aLayer;
    uniform float uTime;
    uniform float uPulse;
    uniform float uGain;
    uniform vec3 uRim;
    uniform vec3 uGold;
    uniform vec3 uStar;
    varying vec3 vWorld;
    varying vec3 vNormalW;
    varying float vU;
    varying float vV;
    varying float vPhase;
    varying float vHue;
    varying float vLayer;
    void main() {
      vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
      vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      mat3 rot = mat3(instanceMatrix);
      rot[0] /= max(sc.x, 1e-5);
      rot[1] /= max(sc.y, 1e-5);
      rot[2] /= max(sc.z, 1e-5);
      vec3 n = normalize(normal / max(sc, vec3(1e-5)));
      vWorld = wp.xyz;
      vNormalW = normalize(mat3(modelMatrix) * rot * n);
      vU = aU; vV = aV; vPhase = aPhase; vHue = aHue; vLayer = aLayer;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;
  const PETAL_FRAG = `
    uniform float uTime;
    uniform float uPulse;
    uniform float uGain;
    uniform vec3 uDeep;
    uniform vec3 uMid;
    uniform vec3 uRim;
    uniform vec3 uGold;
    uniform vec3 uNebA;
    uniform vec3 uStar;
    varying vec3 vWorld;
    varying vec3 vNormalW;
    varying float vU;
    varying float vV;
    varying float vPhase;
    varying float vHue;
    varying float vLayer;
    void main() {
      vec3 N = normalize(vNormalW);
      if (!gl_FrontFacing) N = -N;
      vec3 V = normalize(cameraPosition - vWorld);
      float ndv = clamp(dot(N, V), 0.0, 1.0);
      float fres = pow(1.0 - ndv, 1.6);
      float edge = smoothstep(0.35, 1.0, abs(vV));
      float tip = smoothstep(0.55, 1.0, vU);
      float base = smoothstep(0.0, 0.35, vU);
      float veins = pow(clamp(0.5 + 0.5 * cos(vV * 15.0 + vPhase * 6.2831), 0.0, 1.0), 9.0);
      veins *= 0.35 + 0.65 * vU;
      vec3 cA = mix(uRim, uGold, vHue);
      vec3 cB = mix(uStar, uGold, 0.32 + 0.28 * vHue);
      vec3 col = mix(uDeep * 1.25, uMid * 0.62, 0.30 + 0.55 * vU);
      col = mix(col, uNebA, 0.30 * (1.0 - vU) * (0.5 + 0.5 * vHue));
      col += cA * (fres * 0.95 + edge * 0.40 * (0.3 + 0.7 * vU));
      col += cA * veins * 0.42;
      col += cB * tip * 0.62;
      col += uStar * pow(edge, 3.0) * tip * 0.42;
      col += cA * uPulse * (0.18 + 0.4 * tip + 0.25 * fres);
      float alpha = 0.18 + 0.28 * base + 0.30 * tip + 0.24 * edge + 0.22 * fres + 0.16 * veins;
      alpha = clamp(alpha, 0.0, 0.96);
      gl_FragColor = vec4(col * uGain, alpha);
    }
  `;
  const CRYSTAL_VERT = `
    attribute float aY;
    attribute float aPhase;
    attribute float aTint;
    varying vec3 vWorld;
    varying vec3 vNormalW;
    varying float vY;
    varying float vPhase;
    varying float vTint;
    void main() {
      vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
      vY = aY; vPhase = aPhase; vTint = aTint;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;
  const CRYSTAL_FRAG = `
    uniform float uTime;
    uniform float uPulse;
    uniform float uGain;
    uniform vec3 uDeep;
    uniform vec3 uMid;
    uniform vec3 uRim;
    uniform vec3 uGold;
    uniform vec3 uNebA;
    uniform vec3 uStar;
    varying vec3 vWorld;
    varying vec3 vNormalW;
    varying float vY;
    varying float vPhase;
    varying float vTint;
    void main() {
      vec3 N = normalize(vNormalW);
      vec3 V = normalize(cameraPosition - vWorld);
      float ndv = clamp(dot(N, V), 0.0, 1.0);
      float fres = pow(1.0 - ndv, 2.0);
      vec3 L = normalize(vec3(0.35, 0.85, -0.4));
      float diff = clamp(dot(N, L), 0.0, 1.0);
      vec3 H = normalize(L + V);
      float spec = pow(clamp(dot(N, H), 0.0, 1.0), 28.0);
      float tw = 0.72 + 0.28 * sin(uTime * 1.3 + vPhase * 6.2831);
      float yy = clamp(vY * 0.5 + 0.5, 0.0, 1.0);
      vec3 base = mix(uDeep * 1.15, uMid * 0.65, 0.22 + 0.55 * yy);
      base = mix(base, uNebA, 0.36 * smoothstep(0.15, 0.9, yy) * (0.4 + 0.6 * vTint));
      vec3 col = base * (0.5 + 0.55 * diff) * tw;
      col += uRim * fres * 1.05 * tw;
      col += uStar * spec * 1.5;
      col += uGold * (pow(yy, 3.0) * 0.5 + 0.1 * spec);
      col += uRim * uPulse * (0.2 + 0.45 * fres);
      float alpha = clamp(0.42 + 0.42 * fres + 0.26 * spec, 0.0, 0.95);
      gl_FragColor = vec4(col * uGain, alpha);
    }
  `;
  const MOTE_VERT = `
    uniform float uTime;
    uniform float uPixelScale;
    uniform float uAnchor;
    uniform float uTrackX;
    uniform float uTrackSlope;
    uniform float uBaseY;
    uniform float uSpan;
    uniform float uGain;
    uniform vec3 uRim;
    uniform vec3 uGold;
    uniform vec3 uStar;
    attribute float aS;
    attribute float aLat;
    attribute float aUp;
    attribute float aSize;
    attribute float aPhase;
    attribute float aMixF;
    varying vec3 vColor;
    void main() {
      float s = uAnchor - 26.0 + mod(aS - uAnchor + 26.0, uSpan);
      vec3 p;
      p.z = s;
      p.x = uTrackX + uTrackSlope * (s - uAnchor) + aLat + 1.4 * sin(uTime * 0.42 + aPhase * 6.2831);
      p.y = uBaseY + aUp + 0.9 * sin(uTime * 0.33 + aPhase * 9.7);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      float dist = max(-mv.z, 1.0);
      gl_PointSize = clamp(aSize * uPixelScale / dist, 1.0, 64.0);
      float tw = 0.45 + 0.55 * sin(uTime * (0.8 + fract(aPhase) * 1.8) + aPhase * 6.2831);
      vec3 base = mix(uRim, uGold, aMixF);
      vColor = mix(uStar, base, 0.58) * (0.55 + 0.85 * tw) * 0.85 * uGain;
    }
  `;
  const MOTE_FRAG = `
    uniform sampler2D uMap;
    varying vec3 vColor;
    void main() {
      float a = texture2D(uMap, gl_PointCoord).a;
      gl_FragColor = vec4(vColor * a, 1.0);
    }
  `;

  const S = (obj) => Object.assign({}, U, obj);
  const matBodyFront = own({ material: new THREE.ShaderMaterial({ uniforms: S({ uMap: { value: texFlare } }), vertexShader: BODY_VERT, fragmentShader: BODY_FRONT_FRAG, transparent: true, depthWrite: false, side: THREE.FrontSide, blending: THREE.NormalBlending }) });
  const matBodyBack = own({ material: new THREE.ShaderMaterial({ uniforms: S({}), vertexShader: BODY_VERT, fragmentShader: BODY_BACK_FRAG, transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending }) });
  const matFin = own({ material: new THREE.ShaderMaterial({ uniforms: S({}), vertexShader: FIN_VERT, fragmentShader: FIN_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending }) });
  const matEye = own({ material: new THREE.ShaderMaterial({ uniforms: S({}), vertexShader: EYE_VERT, fragmentShader: EYE_FRAG, transparent: true, depthWrite: false, side: THREE.FrontSide, blending: THREE.NormalBlending }) });
  const matStar = own({ material: new THREE.ShaderMaterial({ uniforms: S({ uMap: { value: texFlare } }), vertexShader: STAR_VERT, fragmentShader: STAR_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }) });
  const matLine = own({ material: new THREE.ShaderMaterial({ uniforms: S({}), vertexShader: LINE_VERT, fragmentShader: LINE_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }) });
  const matTrail = own({ material: new THREE.ShaderMaterial({ uniforms: S({}), vertexShader: TRAIL_VERT, fragmentShader: TRAIL_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }) });
  const matPetal = own({ material: new THREE.ShaderMaterial({ uniforms: S({}), vertexShader: PETAL_VERT, fragmentShader: PETAL_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending }) });
  const matCrystal = own({ material: new THREE.ShaderMaterial({ uniforms: S({}), vertexShader: CRYSTAL_VERT, fragmentShader: CRYSTAL_FRAG, transparent: true, depthWrite: false, side: THREE.FrontSide, blending: THREE.NormalBlending }) });
  const motesMat = own({
    material: new THREE.ShaderMaterial({
      uniforms: S({
        uMap: { value: texFlare },
        uAnchor: { value: 0 }, uTrackX: { value: 0 }, uTrackSlope: { value: 0 }, uBaseY: { value: baseY }, uSpan: { value: 164 }
      }),
      vertexShader: MOTE_VERT, fragmentShader: MOTE_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    })
  });
  const auraMat = own({ material: new THREE.SpriteMaterial({ map: texGlow, color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.34 }) });

  /* ====================================================================== *
   *  GEOMETRY HELPERS
   * ====================================================================== */
  function mergeParts(parts) {
    let total = 0;
    const prepared = [];
    for (const part of parts) {
      let g = part.geom.index ? part.geom.toNonIndexed() : part.geom.clone();
      if (part.matrix) g.applyMatrix4(part.matrix);
      const pos = g.getAttribute('position');
      const nor = g.getAttribute('normal');
      prepared.push({ pos, nor, part: part.part || 0 });
      total += pos.count;
    }
    const positions = new Float32Array(total * 3);
    const normals = new Float32Array(total * 3);
    const aPart = new Float32Array(total);
    let o = 0;
    for (const pr of prepared) {
      const p = pr.pos.array;
      const n = pr.nor ? pr.nor.array : null;
      positions.set(p, o * 3);
      if (n) normals.set(n, o * 3);
      for (let i = 0; i < pr.pos.count; i++) aPart[o + i] = pr.part;
      o += pr.pos.count;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('aPart', new THREE.BufferAttribute(aPart, 1));
    // free intermediates
    for (const part of parts) { try { part.geom.dispose(); } catch (e) {} }
    return own({ geometry: geo }).geometry;
  }

  function sheetGeometry(spanSeg, chordSeg, pointFn, spanFn) {
    const cols = chordSeg + 1;
    const rows = spanSeg + 1;
    const n = rows * cols;
    const positions = new Float32Array(n * 3);
    const aSpan = new Float32Array(n);
    const aChord = new Float32Array(n);
    let k = 0;
    for (let i = 0; i < rows; i++) {
      const t = i / spanSeg;
      for (let j = 0; j < cols; j++) {
        const c = j / chordSeg;
        const p = pointFn(t, c);
        positions[k * 3] = p[0];
        positions[k * 3 + 1] = p[1];
        positions[k * 3 + 2] = p[2];
        aSpan[k] = spanFn ? spanFn(t, c) : t;
        aChord[k] = c;
        k++;
      }
    }
    const indices = [];
    for (let i = 0; i < spanSeg; i++) {
      for (let j = 0; j < chordSeg; j++) {
        const a = i * cols + j;
        const b = (i + 1) * cols + j;
        const c = (i + 1) * cols + j + 1;
        const d = i * cols + j + 1;
        indices.push(a, b, c, a, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    geo.setAttribute('aSpan', new THREE.BufferAttribute(aSpan, 1));
    geo.setAttribute('aChord', new THREE.BufferAttribute(aChord, 1));
    return own({ geometry: geo }).geometry;
  }

  /* ---- whale body ------------------------------------------------------- */
  function buildBodyGeometry() {
    const uSeg = 64, aSeg = 40;
    const rows = uSeg + 1;
    const n = rows * aSeg;
    const positions = new Float32Array(n * 3);
    const aU = new Float32Array(n);
    const tmp = { x: 0, y: 0, z: 0 };
    let k = 0;
    for (let i = 0; i < rows; i++) {
      const u = (i / uSeg) * PHI;
      for (let j = 0; j < aSeg; j++) {
        const a = (j / aSeg) * TAU;
        bodySurface(u, a, tmp);
        positions[k * 3] = tmp.x;
        positions[k * 3 + 1] = tmp.y;
        positions[k * 3 + 2] = tmp.z;
        aU[k] = u;
        k++;
      }
    }
    const indices = [];
    for (let i = 0; i < uSeg; i++) {
      for (let j = 0; j < aSeg; j++) {
        const j1 = (j + 1) % aSeg;
        const a = i * aSeg + j;
        const b = (i + 1) * aSeg + j;
        const c = (i + 1) * aSeg + j1;
        const d = i * aSeg + j1;
        indices.push(a, b, c, a, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    geo.setAttribute('aU', new THREE.BufferAttribute(aU, 1));
    return own({ geometry: geo }).geometry;
  }

  /* ---- flukes: swept two-lobed tail with central notch ------------------ */
  function buildFlukeGeometry() {
    const halfSpan = 8.8;
    const zLead = (t) => 1.0 - 4.3 * Math.pow(t, 1.4) - 1.1 * t * t;
    const zTrail = (t) => -2.4 - 3.0 * Math.pow(t, 0.85);
    const fn = (s, c) => {
      const side = s < 0.5 ? -1 : 1;
      const tt = Math.abs(s * 2 - 1); // 0 root -> 1 tip
      const zl = zLead(tt);
      const zt = zTrail(tt);
      const z = lerp(zl, zt, c);
      const x = side * halfSpan * tt;
      const y = 0.42 * Math.sin(Math.PI * c) * (1 - 0.4 * tt) + 0.55 * tt * tt;
      return [x, y, z];
    };
    return sheetGeometry(20, 12, fn, (s) => Math.abs(s * 2 - 1));
  }

  /* ---- pectoral fin: long humpback wing with scalloped leading edge ----- */
  function buildPectoralGeometry() {
    const fn = (t, c) => {
      const chordLen = 3.0 * (1 - 0.72 * Math.pow(t, 1.4));
      const leadShift = 0.24 * Math.sin(t * Math.PI * 6.0) * smoothstep(0.08, 0.3, t);
      const x = 12.2 * t;
      const py = -2.4 * t * t + 0.9 * Math.sin(Math.PI * t) - 0.3 * t;
      const pz = -0.5 - 4.6 * t - 2.6 * t * t;
      const z = pz + (0.5 - c) * chordLen + (1 - c) * leadShift;
      const y = py + 0.42 * Math.sin(Math.PI * c) * (0.35 + 0.65 * (1 - t)) + 0.24 * Math.sin(Math.PI * t);
      return [x, y, z];
    };
    return sheetGeometry(16, 10, fn, null);
  }

  /* ---- dorsal fin ------------------------------------------------------- */
  function buildDorsalGeometry() {
    const fn = (t, c) => {
      const chordLen = 2.6 * (1 - 0.88 * Math.pow(t, 1.5)) + 0.1;
      const y = 4.05 + 2.45 * t + 0.2 * Math.sin(Math.PI * t);
      const z = -4.4 - 2.7 * Math.pow(t, 1.2) + (0.5 - c) * chordLen;
      const x = 0.28 * Math.sin(Math.PI * t) * Math.sin(Math.PI * c);
      return [x, y, z];
    };
    return sheetGeometry(12, 8, fn, null);
  }

  /* ---- eyes: merged dark socket + glowing ring + inner glow ------------- */
  function buildEyeGeometry() {
    const parts = [];
    const sphere = new THREE.SphereGeometry(0.62, 18, 12);
    const ring = new THREE.TorusGeometry(0.30, 0.07, 8, 24);
    const glow = new THREE.SphereGeometry(0.14, 12, 8);
    for (const side of [1, -1]) {
      const mS = new THREE.Matrix4().compose(
        new THREE.Vector3(side * 3.55, -0.50, 13.86),
        new THREE.Quaternion(),
        new THREE.Vector3(0.72, 1.0, 1.0)
      );
      parts.push({ geom: sphere, matrix: mS, part: 0 });
      const qR = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), side * Math.PI * 0.5);
      const mR = new THREE.Matrix4().compose(new THREE.Vector3(side * 4.08, -0.48, 13.86), qR, new THREE.Vector3(1, 1, 1));
      parts.push({ geom: ring, matrix: mR, part: 1 });
      const mG = new THREE.Matrix4().makeTranslation(side * 4.15, -0.48, 13.86);
      parts.push({ geom: glow, matrix: mG, part: 2 });
    }
    return mergeParts(parts);
  }

  const whaleGeo = {
    body: buildBodyGeometry(),
    fluke: buildFlukeGeometry(),
    pectoral: buildPectoralGeometry(),
    dorsal: buildDorsalGeometry(),
    eye: buildEyeGeometry()
  };

  /* ---- star-net on the whale's flank ------------------------------------ */
  const FLANK_U = [0.06, 0.13, 0.21, 0.30, 0.40, 0.51, 0.62, 0.73, 0.83, 0.92];
  const FLANK_TH = [0.19, 0.58, 1.02];
  const constNodes = []; // { local:{x,y,z}, u, size, mix:[r,g,s], alpha, phase }
  const constLines = []; // [i, j]
  (function buildConstellation() {
    const mk = (u, theta, sizeMul, mix, alpha) => {
      const a = theta;
      const local = bodySurface(u, a, { x: 0, y: 0, z: 0 });
      local.x *= 1.015; local.y *= 1.015;
      const h = hash1(u * 71.3 + theta * 13.7);
      constNodes.push({
        local, u,
        size: (0.34 + 0.36 * h) * sizeMul,
        mix,
        alpha,
        phase: h
      });
    };
    for (const side of [1, -1]) {
      const base = constNodes.length;
      const arcOffsets = [];
      for (let arc = 0; arc < FLANK_TH.length; arc++) {
        arcOffsets.push(constNodes.length);
        for (let i = 0; i < FLANK_U.length; i++) {
          const u = FLANK_U[i] + 0.012 * Math.sin(i * 2.3 + arc * 1.7 + side);
          let theta = FLANK_TH[arc] + 0.055 * Math.sin(u * 23.0 + arc * 2.1 + side * 0.7);
          if (side < 0) theta = Math.PI - theta;
          const h = hash1(u * 71.3 + theta * 13.7 + side * 5.1);
          const big = i === 1 || i === 4 || i === 7 || i === 9;
          const mix = big ? [0.18, 0.32, 0.50] : [0.42, 0.10, 0.48];
          mk(u, theta, big ? 1.5 : 0.9, mix, big ? 1.12 : 0.82);
        }
      }
      // along arcs
      for (let arc = 0; arc < FLANK_TH.length; arc++) {
        const o = arcOffsets[arc];
        for (let i = 0; i < FLANK_U.length - 1; i++) constLines.push([o + i, o + i + 1]);
      }
      // cross-links: rungs + diagonals
      for (let i = 0; i < FLANK_U.length; i += 2) {
        const a0 = arcOffsets[0] + i;
        const a1 = arcOffsets[1] + Math.min(FLANK_U.length - 1, i + 1);
        if (i < FLANK_U.length - 1) constLines.push([a0, a1]);
        if (i + 1 < FLANK_U.length) constLines.push([arcOffsets[1] + i + 1, arcOffsets[2] + i + 1]);
      }
      const rungs = [[1, 1], [5, 5], [8, 8]];
      for (const [i, j] of rungs) {
        constLines.push([arcOffsets[0] + i, arcOffsets[1] + j]);
      }
      const rungs2 = [[0, 0], [3, 3], [6, 6], [9, 9]];
      for (const [i, j] of rungs2) {
        constLines.push([arcOffsets[1] + i, arcOffsets[2] + j]);
      }
      // anchor chain from the first arc towards the belly
      constLines.push([base + 0, base + 1]);
      constLines.push([base + 2, base + 5]);
    }
  })();

  /* body scatter stars */
  const scatter = [];
  (function buildScatter() {
    for (let i = 0; i < 46; i++) {
      const u = 0.05 + hash1(i * 3.7 + 1.1) * 0.88;
      const side = i % 2 === 0 ? 1 : -1;
      let a = -0.45 + hash1(i * 5.3 + 2.7) * 2.1;
      if (side < 0) a = Math.PI - a;
      const local = bodySurface(u, a, { x: 0, y: 0, z: 0 });
      local.x *= 1.012; local.y *= 1.012;
      scatter.push({
        local, u,
        size: 0.16 + hash1(i * 8.1 + 4.4) * 0.30,
        mix: [0.5, 0.18, 0.32],
        alpha: 0.35 + hash1(i * 2.2) * 0.45,
        phase: hash1(i * 9.9 + 3.3)
      });
    }
  })();

  /* whale-local halo / wake particles */
  const haloN = 132;
  const halo = [];
  (function buildHalo() {
    const tmp = { x: 0, y: 0, z: 0 };
    for (let i = 0; i < haloN; i++) {
      let x, y, z;
      if (i < haloN * 0.56) {
        // wake cone behind the flukes
        const k = hash1(i * 4.1 + 0.7);
        z = -20 - k * 26 - hash1(i * 2.3 + 1.9) * 6;
        const ang = hash1(i * 7.7 + 3.1) * TAU;
        const rad = 1.0 + Math.pow(hash1(i * 9.1 + 5.3), 0.7) * 9.0;
        x = Math.cos(ang) * rad;
        y = Math.sin(ang) * rad * 0.72;
      } else {
        // dust cloud around the body
        const u = 0.04 + hash1(i * 5.9 + 0.3) * 0.94;
        const a = hash1(i * 3.3 + 2.1) * TAU;
        bodySurface(u, a, tmp);
        const out = 1.5 + hash1(i * 11.3 + 6.2) * 7.5;
        const l = Math.hypot(tmp.x, tmp.y) || 1;
        x = tmp.x + (tmp.x / l) * out;
        y = tmp.y + (tmp.y / l) * out;
        z = tmp.z + (hash1(i * 6.7 + 4.8) - 0.5) * 8;
      }
      const big = hash1(i * 13.1 + 7.7) > 0.86;
      halo.push({
        local: { x, y, z },
        size: big ? 0.50 + hash1(i * 2.9) * 0.34 : 0.11 + hash1(i * 6.1) * 0.26,
        mix: [0.45 + 0.3 * hash1(i * 8.3), 0.25 + 0.35 * hash1(i * 4.7), 0.3 - 0.15 * hash1(i * 5.1)],
        alpha: big ? 0.68 : 0.24 + 0.32 * hash1(i * 4.9),
        phase: hash1(i * 7.3 + 9.1),
        drift: 0.5 + hash1(i * 3.1) * 1.4,
        dt: hash1(i * 1.7 + 2.6) * TAU
      });
    }
  })();

  /* ====================================================================== *
   *  WHALE RIG
   * ====================================================================== */
  function makeWhale(scale) {
    const g = new THREE.Group();
    g.name = 'star-whale';
    root.add(g);
    const body = new THREE.Group();
    g.add(body);

    const add = (geo, mat, order, shadow) => {
      const m = new THREE.Mesh(geo, mat);
      m.frustumCulled = false;
      m.renderOrder = order;
      body.add(m);
      return m;
    };
    add(whaleGeo.body, matBodyBack.material, 10);
    add(whaleGeo.body, matBodyFront.material, 11);

    const flukes = new THREE.Group();
    flukes.position.set(0, 0, -20);
    body.add(flukes);
    const flukeMesh = new THREE.Mesh(whaleGeo.fluke, matFin.material);
    flukeMesh.frustumCulled = false;
    flukeMesh.renderOrder = 12;
    flukes.add(flukeMesh);

    const pecR = new THREE.Group();
    pecR.position.set(3.25, -2.7, 9.1);
    body.add(pecR);
    const pecRMesh = new THREE.Mesh(whaleGeo.pectoral, matFin.material);
    pecRMesh.frustumCulled = false; pecRMesh.renderOrder = 12;
    pecR.add(pecRMesh);

    const pecL = new THREE.Group();
    pecL.position.set(-3.25, -2.7, 9.1);
    pecL.scale.x = -1;
    body.add(pecL);
    const pecLMesh = new THREE.Mesh(whaleGeo.pectoral, matFin.material);
    pecLMesh.frustumCulled = false; pecLMesh.renderOrder = 12;
    pecL.add(pecLMesh);

    const dorsal = new THREE.Mesh(whaleGeo.dorsal, matFin.material);
    dorsal.frustumCulled = false; dorsal.renderOrder = 12;
    body.add(dorsal);

    const eye = new THREE.Mesh(whaleGeo.eye, matEye.material);
    eye.frustumCulled = false; eye.renderOrder = 13;
    body.add(eye);

    if (scale && scale !== 1) { g.scale.setScalar(scale); body.scale.setScalar(1); }

    return { root: g, body, flukes, pecR, pecL, dorsal, eye, scale: scale || 1 };
  }

  const mainWhale = makeWhale(1);
  const calfWhale = makeWhale(0.34);
  calfWhale.root.name = 'star-calf';

  /* aura sprites */
  const auraMain = new THREE.Sprite(auraMat.material);
  auraMain.scale.setScalar(64);
  auraMain.position.set(0, 0, -4);
  auraMain.renderOrder = 8;
  mainWhale.body.add(auraMain);
  const auraCalf = new THREE.Sprite(auraMat.material);
  auraCalf.scale.setScalar(27);
  auraCalf.position.set(0, 0, -2);
  auraCalf.renderOrder = 8;
  calfWhale.body.add(auraCalf);

  /* ====================================================================== *
   *  STAR BUILDER (single points buffer + single lines buffer)
   * ====================================================================== */
  const SB = {
    pPos: [], pMix: [], pSize: [], pPhase: [], pAlpha: [],
    lPos: [], lMix: [], lPhase: [], lFrac: [],
    addPoint(x, y, z, mix, size, alpha, phase) {
      const idx = this.pPos.length / 3;
      this.pPos.push(x, y, z);
      this.pMix.push(mix[0], mix[1], mix[2]);
      this.pSize.push(size);
      this.pAlpha.push(alpha);
      this.pPhase.push(phase);
      return idx;
    },
    reservePoints(n) {
      const start = this.pPos.length / 3;
      for (let i = 0; i < n; i++) this.addPoint(0, -9999, 0, [0, 0, 1], 0.1, 0, 0);
      return start;
    },
    reserveLines(n) {
      const start = this.lPos.length / 6; // line index
      for (let i = 0; i < n; i++) {
        this.lPos.push(0, -9999, 0, 0, -9999, 0);
        this.lMix.push(0, 0, 1, 0, 0, 1);
        this.lPhase.push(0, 0);
        this.lFrac.push(0, 1);
      }
      return start;
    },
    setPoint(idx, x, y, z) {
      const o = idx * 3;
      this.pPos[o] = x; this.pPos[o + 1] = y; this.pPos[o + 2] = z;
    },
    setLineVertex(lineIdx, k, x, y, z) {
      const o = (lineIdx * 2 + k) * 3;
      this.lPos[o] = x; this.lPos[o + 1] = y; this.lPos[o + 2] = z;
    },
    setPointMeta(idx, mix, size, alpha, phase) {
      const o = idx * 3;
      this.pMix[o] = mix[0]; this.pMix[o + 1] = mix[1]; this.pMix[o + 2] = mix[2];
      this.pSize[idx] = size; this.pAlpha[idx] = alpha; this.pPhase[idx] = phase;
    },
    setLineMeta(lineIdx, mix, phase) {
      for (let k = 0; k < 2; k++) {
        const o = (lineIdx * 2 + k) * 3;
        this.lMix[o] = mix[0]; this.lMix[o + 1] = mix[1]; this.lMix[o + 2] = mix[2];
        this.lPhase[lineIdx * 2 + k] = phase;
        this.lFrac[lineIdx * 2 + k] = k;
      }
    }
  };

  /* reserve per-whale dynamic slots */
  function reserveWhale() {
    const w = { nodes: SB.reservePoints(constNodes.length), lines: SB.reserveLines(constLines.length), eyes: SB.reservePoints(2), scatter: SB.reservePoints(scatter.length), halo: SB.reservePoints(haloN), haloStart: 0 };
    return w;
  }
  const mainSlots = reserveWhale();
  const calfSlots = reserveWhale();
  const whaleSlots = [{ slots: mainSlots, whale: mainWhale, haloN, scale: 1 }, { slots: calfSlots, whale: calfWhale, haloN, scale: 0.42 }];
  // static star metadata for each whale
  for (const w of whaleSlots) {
    const sl = w.slots;
    const ks = w.scale < 1 ? 0.56 : 1;
    for (let i = 0; i < constNodes.length; i++) SB.setPointMeta(sl.nodes + i, constNodes[i].mix, constNodes[i].size * ks, constNodes[i].alpha, constNodes[i].phase);
    for (let i = 0; i < constLines.length; i++) SB.setLineMeta(sl.lines + i, [0.42, 0.18, 0.40], (i * 0.37) % 1);
    // eye flares
    SB.setPointMeta(sl.eyes + 0, [0.12, 0.55, 0.33], 1.75 * ks, 1.25, 0.13);
    SB.setPointMeta(sl.eyes + 1, [0.12, 0.55, 0.33], 1.75 * ks, 1.25, 0.63);
    for (let i = 0; i < scatter.length; i++) SB.setPointMeta(sl.scatter + i, scatter[i].mix, scatter[i].size * ks, scatter[i].alpha, scatter[i].phase);
    for (let i = 0; i < haloN; i++) SB.setPointMeta(sl.halo + i, halo[i].mix, halo[i].size * ks, halo[i].alpha, halo[i].phase);
  }

  /* ---- sky constellations (dynamic: slow spin / yaw) -------------------- */
  const skyConst = [];
  for (const def of SKY_CONSTELLATIONS) {
    const pat = PATTERNS[def.pattern] || PATTERNS.whale;
    const nodes = [];
    for (let i = 0; i < pat.nodes.length; i++) {
      const big = pat.big.indexOf(i) >= 0;
      const h = hash1(i * 9.1 + def.s);
      nodes.push({ x: pat.nodes[i][0], y: pat.nodes[i][1], big });
      SB.addPoint(0, -9999, 0, big ? [0.22, 0.30, 0.48] : [0.38, 0.16, 0.46], (big ? 0.95 : 0.56) * (0.82 + 0.38 * h), big ? 1.02 : 0.72, h);
    }
    const pointStart = SB.pPos.length / 3 - nodes.length;
    const lineStart = SB.lPos.length / 6;
    for (const ln of pat.lines) {
      SB.lPos.push(0, -9999, 0, 0, -9999, 0);
      SB.lMix.push(0.40, 0.16, 0.44, 0.40, 0.16, 0.44);
      SB.lPhase.push((ln[0] * 0.31 + def.phase) % 1, (ln[1] * 0.31 + def.phase) % 1);
      SB.lFrac.push(0, 1);
    }
    skyConst.push({ def, nodes, pointStart, lineStart, lineCount: pat.lines.length, lines: pat.lines, pos: { x: 0, y: 0, z: 0 }, phase: def.phase });
  }

  /* ---- crystal clusters + mini constellation ----------------------------- */
  const crystalStations = [];
  for (let ci = 0; ci < CRYSTAL_SPOTS.length; ci++) {
    const spot = CRYSTAL_SPOTS[ci];
    const pos = { x: 0, y: 0, z: 0 };
    trackPos(spot.s, spot.lat, spot.up, pos);
    crystalStations.push({ pos, spot });
    // mini constellation above
    const pat = PATTERNS.crown;
    const cpos = { x: 0, y: 0, z: 0 };
    trackPos(spot.s, spot.lat * 0.72, spot.up + 8.6, cpos);
    const pts = [];
    for (let i = 0; i < pat.nodes.length; i++) {
      const big = pat.big.indexOf(i) >= 0;
      const x = cpos.x + pat.nodes[i][0] * 1.45;
      const y = cpos.y + pat.nodes[i][1] * 1.45;
      const z = cpos.z;
      pts.push([x, y, z]);
      SB.addPoint(x, y, z, big ? [0.2, 0.35, 0.45] : [0.42, 0.12, 0.46], big ? 0.76 : 0.44, big ? 0.92 : 0.66, hash1(i * 3.1 + ci * 7.7));
    }
    for (const ln of pat.lines) {
      const a = pts[ln[0]], b = pts[ln[1]];
      SB.lPos.push(a[0], a[1], a[2], b[0], b[1], b[2]);
      SB.lMix.push(0.42, 0.16, 0.42, 0.42, 0.16, 0.42);
      SB.lPhase.push(hash1(ci * 2.1 + ln[0]), hash1(ci * 3.3 + ln[1]));
      SB.lFrac.push(0, 1);
    }
  }

  /* ---- lotus glows / stamens -------------------------------------------- */
  const lotusGlowSlots = [];
  function reserveLotusGlow(haloSize, coreSize, stamenN, stamenRadius, tint) {
    const start = SB.reservePoints(1 + 1 + stamenN);
    SB.setPointMeta(start + 0, [tint[0], tint[1], tint[2]], haloSize, 0.28, 0.21);
    SB.setPointMeta(start + 1, [0.25, 0.55, 0.20], coreSize, 1.0, 0.47);
    const st = [];
    for (let i = 0; i < stamenN; i++) {
      const a = (i / stamenN) * TAU + 0.4;
      const r = stamenRadius * (0.72 + 0.28 * hash1(i * 4.3 + 1.2));
      const y = 0.5 + 0.5 * hash1(i * 2.7 + 3.1);
      const h = hash1(i * 5.1 + 2.2);
      SB.setPointMeta(start + 2 + i, [0.15 + 0.25 * h, 0.72 - 0.2 * h, 0.14 + 0.1 * h], 0.18 + 0.22 * h, 0.72 + 0.3 * h, h);
      st.push({ angle: a, radius: r, y, phase: h });
    }
    return { start, stamenN, stamenRadius, st, tint };
  }

  /* lotus descriptors (reserve their star slots BEFORE the buffers are built) */
  const LOTUS_LAYERS = [
    { count: 10, r0: 0.10, len: 1.0, width: 0.52, tiltOpen: 0.28, tiltClose: 1.18, y: 0.08, dir: 1 },
    { count: 7, r0: 0.07, len: 0.74, width: 0.46, tiltOpen: 0.62, tiltClose: 1.40, y: 0.12, dir: -1 },
    { count: 5, r0: 0.04, len: 0.50, width: 0.38, tiltOpen: 0.95, tiltClose: 1.58, y: 0.16, dir: 1 }
  ];
  const CROWN_LAYERS = [
    { count: 14, r0: 25.0, len: 1.0, width: 0.38, tiltOpen: 0.22, tiltClose: 0.85, dir: 1 },
    { count: 8, r0: 24.2, len: 0.66, width: 0.33, tiltOpen: 0.45, tiltClose: 1.05, dir: -1 }
  ];
  const lotuses = [];
  function makeLotus(kind, opts) {
    const l = {
      kind, s: opts.s, lat: opts.lat || 0, up: opts.up || 0, size: opts.size || opts.petal || 8,
      phase: opts.phase || 0, side: opts.side || (opts.lat >= 0 ? 1 : -1),
      pos: { x: 0, y: 0, z: 0 }, ring: null, layers: kind === 'crown' ? CROWN_LAYERS : LOTUS_LAYERS,
      pulse: 0, open: 0.42, glow: null, tiltX: 0, tiltZ: 0, spinRate: 0.1 + (opts.phase || 0) * 0.02
    };
    trackPos(l.s, l.lat, l.up, l.pos);
    if (kind === 'crown') {
      // ring centre = colossal ring centre; ring basis in the plane facing the camera
      const f = trk.frame(l.s, _tf);
      l.ring = {
        center: { x: f.p.x, y: f.p.y + 1.58, z: f.p.z },
        R: { x: f.R.x, y: 0, z: f.R.z },
        T: { x: f.T.x, y: f.T.y, z: f.T.z }
      };
      l.pos.x = l.ring.center.x; l.pos.y = l.ring.center.y; l.pos.z = l.ring.center.z;
      l.glow = reserveLotusGlow(7.0, 0, 10, 23.5, [0.42, 0.42, 0.16]);
    } else {
      l.glow = reserveLotusGlow(opts.size * 1.0, opts.size * 0.36, 7, opts.size * 0.9, [0.4, 0.42, 0.18]);
    }
    lotuses.push(l);
    return l;
  }
  for (const c of RING_CROWNS) makeLotus('crown', { s: c.s, petal: c.petal, r0: c.r0, phase: c.phase });
  for (const c of SKY_LOTUS) makeLotus('sky', { s: c.s, lat: c.lat, up: c.up, size: c.size, phase: c.phase });
  for (const g of GATE_LOTUS) {
    const gate = course && course.gates && course.gates[g.gate];
    if (!gate) continue;
    makeLotus('gate', { s: gate.s + 3.0, lat: gate.lat + g.side * g.off, up: 6.0, size: 2.2, phase: g.gate * 0.7, side: g.side });
  }

  /* ---- comet heads ------------------------------------------------------ */
  const COMETS = 4;
  const cometHeadStart = SB.reservePoints(COMETS);
  for (let i = 0; i < COMETS; i++) SB.setPointMeta(cometHeadStart + i, [0.28, 0.36, 0.36], 2.6 + i * 0.4, 1.25, 0.1 * i);

  /* ---- build star buffers ----------------------------------------------- */
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SB.pPos), 3).setUsage(THREE.DynamicDrawUsage));
  starGeo.setAttribute('aMix', new THREE.BufferAttribute(new Float32Array(SB.pMix), 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(SB.pSize), 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(new Float32Array(SB.pPhase), 1));
  starGeo.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(SB.pAlpha), 1));
  starGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 20, 1200), 4000);
  own({ geometry: starGeo });
  const starPoints = new THREE.Points(starGeo, matStar.material);
  starPoints.frustumCulled = false;
  starPoints.renderOrder = 16;
  root.add(starPoints);

  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SB.lPos), 3).setUsage(THREE.DynamicDrawUsage));
  lineGeo.setAttribute('aMix', new THREE.BufferAttribute(new Float32Array(SB.lMix), 3));
  lineGeo.setAttribute('aPhase', new THREE.BufferAttribute(new Float32Array(SB.lPhase), 1));
  lineGeo.setAttribute('aFrac', new THREE.BufferAttribute(new Float32Array(SB.lFrac), 1));
  lineGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 20, 1200), 4000);
  own({ geometry: lineGeo });
  const starLines = new THREE.LineSegments(lineGeo, matLine.material);
  starLines.frustumCulled = false;
  starLines.renderOrder = 15;
  root.add(starLines);

  const pPos = starGeo.getAttribute('position');
  const lPos = lineGeo.getAttribute('position');
  const pArr = pPos.array;
  const lArr = lPos.array;

  /* ====================================================================== *
   *  TRAIL RIBBON (whale wakes + meteor tails in one mesh)
   * ====================================================================== */
  const TRAIL_N = 44;
  const METEOR_N = 14;
  const trailSegs = 2; // main whale + calf
  const ribbonCount = trailSegs + COMETS;
  const ribbonVerts = (TRAIL_N + METEOR_N) * 2; // per ribbon (over-alloc)
  const ribbonGeo = new THREE.BufferGeometry();
  {
    const total = (trailSegs * TRAIL_N + COMETS * METEOR_N) * 2;
    const pos = new Float32Array(total * 3);
    const aT = new Float32Array(total);
    const aSide = new Float32Array(total);
    const aKind = new Float32Array(total);
    const idx = [];
    let v = 0;
    for (let r = 0; r < ribbonCount; r++) {
      const segs = r < trailSegs ? TRAIL_N : METEOR_N;
      const base = v;
      const kind = r < trailSegs ? 0 : 1;
      for (let i = 0; i < segs; i++) {
        const t = i / (segs - 1);
        pos[(v) * 3 + 1] = -9999;
        aT[v] = t; aSide[v] = -1; aKind[v] = kind; v++;
        pos[(v) * 3 + 1] = -9999;
        aT[v] = t; aSide[v] = 1; aKind[v] = kind; v++;
      }
      for (let i = 0; i < segs - 1; i++) {
        const a = base + i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    ribbonGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    ribbonGeo.setAttribute('aT', new THREE.BufferAttribute(aT, 1));
    ribbonGeo.setAttribute('aSide', new THREE.BufferAttribute(aSide, 1));
    ribbonGeo.setAttribute('aKind', new THREE.BufferAttribute(aKind, 1));
    ribbonGeo.setIndex(idx);
  }
  own({ geometry: ribbonGeo });
  const trailMesh = new THREE.Mesh(ribbonGeo, matTrail.material);
  trailMesh.frustumCulled = false;
  trailMesh.renderOrder = 9;
  root.add(trailMesh);
  const ribbonPos = ribbonGeo.getAttribute('position');
  const ribbonArr = ribbonPos.array;
  const ribbonBase = [0, TRAIL_N * 2, (TRAIL_N + TRAIL_N) * 2]; // main, calf, meteors
  const cometBase = ribbonBase[2];

  /* ====================================================================== *
   *  PETALS (one InstancedMesh: sky lotuses + gate lotuses + ring crowns)
   * ====================================================================== */
  function buildPetalGeometry() {
    const spanSeg = 9, chordSeg = 7;
    const rows = spanSeg + 1, cols = chordSeg + 1;
    const n = rows * cols;
    const pos = new Float32Array(n * 3);
    const aU = new Float32Array(n);
    const aV = new Float32Array(n);
    let k = 0;
    for (let i = 0; i < rows; i++) {
      const u = i / spanSeg;
      const halfW = 0.5 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 0.72);
      for (let j = 0; j < cols; j++) {
        const v = (j / chordSeg) * 2 - 1;
        const x = v * halfW;
        const y = 0.24 * v * v * Math.sin(Math.PI * Math.min(1, u * 1.12)) + 0.30 * u * u * u - 0.08 * Math.sin(Math.PI * u);
        const z = u;
        pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
        aU[k] = u; aV[k] = v; k++;
      }
    }
    const idx = [];
    for (let i = 0; i < spanSeg; i++) {
      for (let j = 0; j < chordSeg; j++) {
        const a = i * cols + j, b = (i + 1) * cols + j, c = (i + 1) * cols + j + 1, d = i * cols + j + 1;
        idx.push(a, b, c, a, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    geo.setAttribute('aU', new THREE.BufferAttribute(aU, 1));
    geo.setAttribute('aV', new THREE.BufferAttribute(aV, 1));
    return own({ geometry: geo }).geometry;
  }
  const petalGeo = buildPetalGeometry();

  // petal instance count & mapping
  let petalCount = 0;
  for (const l of lotuses) for (const layer of l.layers) petalCount += layer.count;
  const petalMesh = new THREE.InstancedMesh(petalGeo, matPetal.material, petalCount);
  petalMesh.frustumCulled = false;
  petalMesh.renderOrder = 14;
  petalMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  {
    const aPhase = new Float32Array(petalCount);
    const aHue = new Float32Array(petalCount);
    const aLayer = new Float32Array(petalCount);
    let inst = 0;
    for (let li = 0; li < lotuses.length; li++) {
      const l = lotuses[li];
      l.instStart = inst;
      let layerIdx = 0;
      for (const layer of l.layers) {
        for (let k = 0; k < layer.count; k++) {
          aPhase[inst] = hash1(li * 13.3 + layerIdx * 7.1 + k * 3.7);
          aHue[inst] = 0.2 + 0.6 * hash1(li * 5.7 + k * 2.3 + layerIdx);
          aLayer[inst] = l.kind === 'crown' ? (layerIdx === 0 ? 3 : 4) : layerIdx;
          inst++;
        }
        layerIdx++;
      }
    }
    petalGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(aPhase, 1));
    petalGeo.setAttribute('aHue', new THREE.InstancedBufferAttribute(aHue, 1));
    petalGeo.setAttribute('aLayer', new THREE.InstancedBufferAttribute(aLayer, 1));
  }
  root.add(petalMesh);

  /* ====================================================================== *
   *  CRYSTAL CLUSTERS
   * ====================================================================== */
  function buildCrystalGeometry() {
    const SIDES = 6;
    const rings = [
      { y: -0.42, r: 0.36, jitter: 0.9 },
      { y: 0.32, r: 0.27, jitter: 0.85 }
    ];
    const verts = [];
    const aY = [];
    const addTri = (p0, p1, p2) => {
      const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
      const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l;
      for (const p of [p0, p1, p2]) {
        verts.push(p[0], p[1], p[2], nx, ny, nz);
        aY.push(clamp(p[1], -1, 1));
      }
    };
    const ringPts = (ri) => {
      const out = [];
      for (let i = 0; i < SIDES; i++) {
        const a = (i / SIDES) * TAU + ri * 0.14;
        const rr = rings[ri].r * (rings[ri].jitter + 0.2 * hash1(i * 3.1 + ri * 7.7));
        out.push([Math.cos(a) * rr, rings[ri].y + (ri === 0 ? -0.02 : 0.02) * Math.sin(i * 2.1), Math.sin(a) * rr]);
      }
      return out;
    };
    const low = ringPts(0), high = ringPts(1);
    const bottomTip = [0.02, -0.98, 0];
    const topTip = [-0.02, 0.94, 0];
    for (let i = 0; i < SIDES; i++) {
      const j = (i + 1) % SIDES;
      addTri(bottomTip, low[j], low[i]);
      addTri(low[i], low[j], high[j]);
      addTri(low[i], high[j], high[i]);
      addTri(high[i], high[j], topTip);
    }
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(verts.length / 2 * 3);
    const normals = new Float32Array(verts.length / 2 * 3);
    for (let i = 0; i < verts.length / 6; i++) {
      positions[i * 3] = verts[i * 6]; positions[i * 3 + 1] = verts[i * 6 + 1]; positions[i * 3 + 2] = verts[i * 6 + 2];
      normals[i * 3] = verts[i * 6 + 3]; normals[i * 3 + 1] = verts[i * 6 + 4]; normals[i * 3 + 2] = verts[i * 6 + 5];
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('aY', new THREE.BufferAttribute(new Float32Array(aY), 1));
    return own({ geometry: geo }).geometry;
  }
  const crystalGeo = buildCrystalGeometry();
  const SHARDS_PER_CLUSTER = 8;
  const crystalCount = crystalStations.length * SHARDS_PER_CLUSTER;
  const crystalMesh = new THREE.InstancedMesh(crystalGeo, matCrystal.material, crystalCount);
  crystalMesh.frustumCulled = false;
  crystalMesh.renderOrder = 12;
  crystalMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const shards = [];
  {
    const aPhase = new Float32Array(crystalCount);
    const aTint = new Float32Array(crystalCount);
    let inst = 0;
    for (let ci = 0; ci < crystalStations.length; ci++) {
      const st = crystalStations[ci];
      for (let k = 0; k < SHARDS_PER_CLUSTER; k++) {
        let ox, oy, oz, sc, rx, ry, rz;
        if (k === 0) {
          ox = 0; oy = 0; oz = 0; sc = 2.3 + 0.7 * hash1(ci * 3.1); rx = 0.10; ry = hash1(ci * 5.3) * TAU; rz = 0.16 * (hash1(ci * 7.1) - 0.5);
        } else if (k < 6) {
          const a = ((k - 1) / 5) * TAU + ci * 0.7;
          const rad = 0.9 + 1.5 * hash1(ci * 11.3 + k * 2.7);
          ox = Math.cos(a) * rad; oz = Math.sin(a) * rad * 0.8;
          oy = -0.8 + 1.6 * hash1(ci * 4.1 + k * 8.3);
          sc = 0.75 + 1.05 * hash1(ci * 9.7 + k * 3.1);
          rx = 0.35 * (hash1(ci * 2.3 + k * 5.9) - 0.5); ry = hash1(ci * 6.7 + k * 1.7) * TAU; rz = 0.5 * (hash1(ci * 8.9 + k * 4.3) - 0.5);
        } else {
          ox = (hash1(ci * 3.9 + k) - 0.5) * 4.2; oy = 2.2 + 1.8 * hash1(ci * 5.1 + k * 2.3); oz = (hash1(ci * 7.3 + k) - 0.5) * 3.2;
          sc = 0.55 + 0.55 * hash1(ci * 6.3 + k);
          rx = 0.5 * (hash1(ci * 1.9 + k) - 0.5); ry = hash1(ci * 4.7 + k) * TAU; rz = 0.5 * (hash1(ci * 2.7 + k) - 0.5);
        }
        shards.push({ ci, ox, oy, oz, sc, rx, ry, rz, phase: hash1(ci * 12.7 + k * 3.3), spin: (k % 2 ? 1 : -1) * (0.06 + 0.08 * hash1(ci * 3.3 + k)) });
        aPhase[inst] = hash1(ci * 14.3 + k * 5.1);
        aTint[inst] = hash1(ci * 2.9 + k * 7.3);
        inst++;
      }
    }
    crystalGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(aPhase, 1));
    crystalGeo.setAttribute('aTint', new THREE.InstancedBufferAttribute(aTint, 1));
  }
  root.add(crystalMesh);

  /* ====================================================================== *
   *  AMBIENT MOTES (GPU-wrapped around the player)
   * ====================================================================== */
  const MOTE_N = 520;
  const MOTE_SPAN = 164;
  {
    const pos = new Float32Array(MOTE_N * 3);
    const aS = new Float32Array(MOTE_N), aLat = new Float32Array(MOTE_N), aUp = new Float32Array(MOTE_N);
    const aSize = new Float32Array(MOTE_N), aPhase = new Float32Array(MOTE_N), aMixF = new Float32Array(MOTE_N);
    for (let i = 0; i < MOTE_N; i++) {
      const h = hash1(i * 3.17 + 0.7);
      aS[i] = hash1(i * 7.31 + 2.1) * MOTE_SPAN;
      const low = hash1(i * 5.23 + 9.4) < 0.5;
      const sgn = hash1(i * 11.7 + 1.3) < 0.5 ? -1 : 1;
      if (low) {
        aLat[i] = sgn * (2.0 + Math.pow(hash1(i * 2.71 + 4.4), 1.3) * 9.0);
        aUp[i] = 0.8 + hash1(i * 9.19 + 3.7) * 5.8;
      } else {
        aLat[i] = sgn * (10.0 + Math.pow(hash1(i * 2.71 + 4.4), 1.3) * 38.0);
        aUp[i] = 8.0 + hash1(i * 9.19 + 3.7) * 28.0;
      }
      const big = h > 0.9;
      aSize[i] = big ? 0.28 + 0.20 * hash1(i * 8.1) : 0.045 + 0.16 * hash1(i * 4.9);
      aPhase[i] = hash1(i * 6.13 + 5.9);
      aMixF[i] = hash1(i * 1.37 + 8.3);
      pos[i * 3] = 0; pos[i * 3 + 1] = 0; pos[i * 3 + 2] = 0;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aS', new THREE.BufferAttribute(aS, 1));
    g.setAttribute('aLat', new THREE.BufferAttribute(aLat, 1));
    g.setAttribute('aUp', new THREE.BufferAttribute(aUp, 1));
    g.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
    g.setAttribute('aPhase', new THREE.BufferAttribute(aPhase, 1));
    g.setAttribute('aMixF', new THREE.BufferAttribute(aMixF, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 20, 1200), 4000);
    own({ geometry: g });
    const m = new THREE.Points(g, motesMat.material);
    m.frustumCulled = false;
    m.renderOrder = 7;
    root.add(m);
  }

  /* ====================================================================== *
   *  METEORS
   * ====================================================================== */
  const comets = [];
  for (let i = 0; i < COMETS; i++) {
    comets.push({ active: false, age: 0, life: 1, start: new THREE.Vector3(), dir: new THREE.Vector3(), gravity: -5.5, tail: 0.5, width: 1, seed: 0 });
  }
  let cometTimer = 3.0;
  let pvComet1 = false, pvComet2 = false;

  /* ====================================================================== *
   *  LOCAL SCRATCH
   * ====================================================================== */
  const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3();
  const V4 = new THREE.Vector3(), V5 = new THREE.Vector3(), V6 = new THREE.Vector3();
  const Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion();
  const M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), M3 = new THREE.Matrix4();
  const E1 = new THREE.Euler();
  const dummy = new THREE.Object3D();
  const camPos = new THREE.Vector3(0, 8, -10);
  const UP = new THREE.Vector3(0, 1, 0);
  const ZAXIS = new THREE.Vector3(0, 0, 1);
  const XAXIS = new THREE.Vector3(1, 0, 0);

  /* whale tracking state */
  const mainPos = new THREE.Vector3();
  const calfPos = new THREE.Vector3();
  const mainTarget = new THREE.Vector3();
  const calfTarget = new THREE.Vector3();
  const prevMainTarget = new THREE.Vector3();
  const prevCalfTarget = new THREE.Vector3();
  const mainFwd = new THREE.Vector3(0, 0, 1);
  const calfFwd = new THREE.Vector3(0, 0, 1);
  const mainFwdT = new THREE.Vector3(0, 0, 1);
  const calfFwdT = new THREE.Vector3(0, 0, 1);
  let mainBank = 0, calfBank = 0;
  let inited = false;
  let simT = 0;
  let pvClock = 0;
  let pvEndSim = null;
  let pulse = 0;
  let pendingComet = 0;
  let lastMainRec = -1, lastCalfRec = -1;
  let anchorSmooth = 0;
  const mainHist = [];
  const calfHist = [];
  for (let i = 0; i < TRAIL_N; i++) { mainHist.push(new THREE.Vector3(0, 30, 80)); calfHist.push(new THREE.Vector3(10, 18, 50)); }
  const tailTmp = new THREE.Vector3();
  let frameCount = 0;
  let drawCallsEstimate = 0;

  /* ====================================================================== *
   *  TARGET PATHS
   * ====================================================================== */
  function companionMain(out, anchor, phase, sector) {
    let lead = traj.lead + 11 * Math.sin(phase * 0.13 + 0.7);
    let lat = traj.lat + 6.5 * Math.sin(phase * 0.085 + 0.3) + 2.2 * Math.sin(phase * 0.19 + 1.4);
    let up = traj.up + 4.2 * Math.sin(phase * 0.115 + 0.9) + 1.5 * Math.sin(phase * 0.23);
    if (sector === 2) {
      lat = traj.lat + 8.5 * Math.sin(phase * 0.13 + 0.5) + 1.6 * Math.sin(phase * 0.31);
      up = traj.up + 4.8 * Math.sin(phase * 0.11 + 0.9);
      lead = traj.lead + 9 * Math.sin(phase * 0.12 + 0.3);
    }
    const p = { x: 0, y: 0, z: 0 };
    trackPos(anchor + lead, lat, up, p);
    out.set(p.x, p.y, p.z);
    return out;
  }
  function companionCalf(out, anchor, phase, sector) {
    const side = traj.side;
    const lead = 38 + 6 * Math.sin(phase * 0.21 + 1.0);
    const lat = side * (17.5 + 3.5 * Math.sin(phase * 0.17 + 0.6));
    const up = 10.5 + 2.2 * Math.sin(phase * 0.19 + 2.2);
    const p = { x: 0, y: 0, z: 0 };
    trackPos(anchor + lead, lat, up, p);
    out.set(p.x, p.y, p.z);
    return out;
  }
  const PV_MAIN_BASE = Object.freeze({ lead: 64, lat: 15, up: 26 });

  function computeTargets(anchor, phase, pvT, pvMode, sector) {
    if (pvMode) {
      const base = companionMain(V5, anchor, 0, sector);
      const cr = crEval(PV_MAIN_KNOTS, pvT);
      const w = smoothstep(0.80, 1.0, pvT);
      const p = { x: 0, y: 0, z: 0 };
      trackPos(anchor + cr[0], cr[1], cr[2], p);
      mainTarget.set(lerp(p.x, base.x, w), lerp(p.y, base.y, w), lerp(p.z, base.z, w));
      const cbase = companionCalf(V6, anchor, 0, sector);
      const crc = crEval(PV_CALF_KNOTS, pvT);
      const wc = smoothstep(0.70, 1.0, pvT);
      const pc = { x: 0, y: 0, z: 0 };
      trackPos(anchor + crc[0], crc[1], crc[2], pc);
      calfTarget.set(lerp(pc.x, cbase.x, wc), lerp(pc.y, cbase.y, wc), lerp(pc.z, cbase.z, wc));
    } else {
      companionMain(mainTarget, anchor, phase, sector);
      companionCalf(calfTarget, anchor, phase, sector);
    }
  }

  /* ====================================================================== *
   *  ORIENTATION
   * ====================================================================== */
  function updateOrientation(whale, pos, target, prevTarget, fwd, bankRef, dt, lambda) {
    // velocity from the target path (smooth, unaffected by damping lag)
    V1.copy(target).sub(prevTarget);
    const inv = dt > 1e-4 ? 1 / dt : 0;
    V1.multiplyScalar(inv);
    const speed = V1.length();
    if (speed > 0.6) {
      V1.multiplyScalar(1 / speed);
      fwd.lerp(V1, damp(3.0, dt)).normalize();
    }
    // bank from lateral velocity in whale frame
    V2.crossVectors(UP, fwd);
    const rl = V2.length();
    if (rl > 1e-4) V2.multiplyScalar(1 / rl);
    const latVel = V1.dot(V2);
    const bankTarget = clamp(-latVel * 0.030, -0.55, 0.55) + 0.075 * Math.sin(simT * 0.42 + whale.root.id * 0.1);
    bankRef.value = lerp(bankRef.value, bankTarget, damp(2.2, dt));
    // basis
    V3.crossVectors(UP, fwd);
    if (V3.lengthSq() < 1e-5) V3.set(1, 0, 0);
    V3.normalize();
    V4.crossVectors(fwd, V3).normalize(); // up
    M1.makeBasis(V3, V4, fwd);
    Q1.setFromRotationMatrix(M1);
    Q2.setFromAxisAngle(ZAXIS, bankRef.value);
    Q1.multiply(Q2);
    whale.root.quaternion.slerp(Q1, damp(lambda, dt));
    whale.root.position.copy(pos);
  }

  /* ====================================================================== *
   *  UPDATE HELPERS
   * ====================================================================== */
  const _bendTmp = { x: 0, y: 0, z: 0 };
  function writeWhaleStars(w, swim) {
    const sl = w.slots;
    const body = w.whale.body;
    const mw = body.matrixWorld;
    const scale = w.whale.scale;
    // constellation nodes (bent local -> world)
    const nodeWorld = writeWhaleStars._nw || (writeWhaleStars._nw = new Float32Array(constNodes.length * 3));
    for (let i = 0; i < constNodes.length; i++) {
      const n = constNodes[i];
      bendLocal(n.local.x, n.local.y, n.local.z, n.u, swim, _bendTmp);
      V1.set(_bendTmp.x, _bendTmp.y, _bendTmp.z).applyMatrix4(mw);
      const o = i * 3;
      nodeWorld[o] = V1.x; nodeWorld[o + 1] = V1.y; nodeWorld[o + 2] = V1.z;
      const p = (sl.nodes + i) * 3;
      pArr[p] = V1.x; pArr[p + 1] = V1.y; pArr[p + 2] = V1.z;
    }
    for (let i = 0; i < constLines.length; i++) {
      const ln = constLines[i];
      const a = ln[0] * 3, b = ln[1] * 3;
      const la = sl.lines + i;
      let o = (la * 2) * 3;
      lArr[o] = nodeWorld[a]; lArr[o + 1] = nodeWorld[a + 1]; lArr[o + 2] = nodeWorld[a + 2];
      o = (la * 2 + 1) * 3;
      lArr[o] = nodeWorld[b]; lArr[o + 1] = nodeWorld[b + 1]; lArr[o + 2] = nodeWorld[b + 2];
    }
    // eye flares
    for (let s = 0; s < 2; s++) {
      const side = s === 0 ? 1 : -1;
      V1.set(side * 4.2, -0.46, 13.86).applyMatrix4(mw);
      V2.set(0, -0.5, 13.86).applyMatrix4(mw);
      V3.copy(camPos).sub(V2);
      const facing = V1.clone().sub(V2).normalize().dot(V3.normalize());
      const p = (sl.eyes + s) * 3;
      if (facing > 0.06) {
        pArr[p] = V1.x; pArr[p + 1] = V1.y; pArr[p + 2] = V1.z;
      } else {
        pArr[p] = 0; pArr[p + 1] = -9999; pArr[p + 2] = 0;
      }
    }
    // scatter
    for (let i = 0; i < scatter.length; i++) {
      const n = scatter[i];
      bendLocal(n.local.x, n.local.y, n.local.z, n.u, swim, _bendTmp);
      V1.set(_bendTmp.x, _bendTmp.y, _bendTmp.z).applyMatrix4(mw);
      const p = (sl.scatter + i) * 3;
      pArr[p] = V1.x; pArr[p + 1] = V1.y; pArr[p + 2] = V1.z;
    }
    // halo / wake
    for (let i = 0; i < haloN; i++) {
      const h = halo[i];
      const ph = h.dt;
      const dr = h.drift;
      V1.set(
        h.local.x + Math.sin(simT * 0.42 * dr + ph) * 1.5,
        h.local.y + Math.cos(simT * 0.36 * dr + ph * 1.7) * 1.2,
        h.local.z + Math.sin(simT * 0.31 * dr + ph * 2.3) * 1.9
      ).applyMatrix4(mw);
      const p = (sl.halo + i) * 3;
      pArr[p] = V1.x; pArr[p + 1] = V1.y; pArr[p + 2] = V1.z;
    }
  }

  function writeSkyConstellations() {
    for (const sc of skyConst) {
      const def = sc.def;
      const f = trk.frame(def.s, _tf);
      const px = f.p.x + f.R.x * def.lat;
      const py = f.p.y + def.up;
      const pz = f.p.z + f.R.z * def.lat;
      const yaw = Math.sin(simT * 0.18 + def.phase) * 0.22;
      const spin = simT * def.spin + def.phase;
      const cs = Math.cos(spin), sn = Math.sin(spin);
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      const nw = writeSkyConstellations._nw || (writeSkyConstellations._nw = new Float32Array(sc.nodes.length * 3));
      for (let i = 0; i < sc.nodes.length; i++) {
        const n = sc.nodes[i];
        let lx = (n.x * cs - n.y * sn) * def.scale;
        let ly = (n.x * sn + n.y * cs) * def.scale;
        // yaw around vertical axis (world y): x extends slightly along track forward (z)
        const wx = px + f.R.x * (lx * cy);
        const wy = py + ly;
        const wz = pz + f.R.z * (lx * cy) + f.T.z * (lx * sy);
        nw[i * 3] = wx; nw[i * 3 + 1] = wy; nw[i * 3 + 2] = wz;
        const p = (sc.pointStart + i) * 3;
        pArr[p] = wx; pArr[p + 1] = wy; pArr[p + 2] = wz;
      }
      for (let i = 0; i < sc.lines.length; i++) {
        const ln = sc.lines[i];
        const a = ln[0] * 3, b = ln[1] * 3;
        const la = sc.lineStart + i;
        let o = (la * 2) * 3;
        lArr[o] = nw[a]; lArr[o + 1] = nw[a + 1]; lArr[o + 2] = nw[a + 2];
        o = (la * 2 + 1) * 3;
        lArr[o] = nw[b]; lArr[o + 1] = nw[b + 1]; lArr[o + 2] = nw[b + 2];
      }
    }
  }

  /* shared dummy transform for petals / crystals */
  const _qA = new THREE.Quaternion(), _qB = new THREE.Quaternion(), _qC = new THREE.Quaternion();
  const _eA = new THREE.Euler();
  const _mP = new THREE.Matrix4();
  const _mLocal = new THREE.Matrix4();
  const _mRing = new THREE.Matrix4();
  const _vP = new THREE.Vector3();
  const _sP = new THREE.Vector3();
  const _radial = new THREE.Vector3(), _xG = new THREE.Vector3(), _yG = new THREE.Vector3(), _zG = new THREE.Vector3();
  const _basis = new THREE.Matrix4();

  function updateLotuses(dt, anchor, pvMode) {
    let inst = 0;
    const arr = petalMesh.instanceMatrix.array;
    for (let li = 0; li < lotuses.length; li++) {
      const l = lotuses[li];
      l.pulse = Math.max(0, l.pulse - dt * 1.25);
      // approach bloom: how close the rider is to the lotus / ring
      const dist = Math.abs(anchor - l.s);
      let appr;
      if (l.kind === 'crown') appr = 1 - smoothstep(60, 320, dist);
      else if (l.kind === 'gate') appr = 1 - smoothstep(18, 90, dist);
      else appr = 0.35 * (1 - smoothstep(40, 180, dist));
      const breath = 0.5 + 0.5 * Math.sin(simT * (0.34 + 0.04 * (li % 3)) + l.phase);
      let open = 0.34 + 0.34 * breath + 0.34 * appr + 0.55 * sectorPulse + 0.7 * l.pulse + 0.25 * pulse;
      if (pvMode) open += 0.16;
      open = clamp(open, -0.1, 1.35);
      l.open = open;
      const spin = simT * l.spinRate + l.phase * 0.7 + (l.kind === 'crown' ? 0 : Math.sin(simT * 0.11 + l.phase) * 0.18);

      if (l.kind === 'crown') {
        // ring basis: X = R, Y = up, Z = tangent; petals face the approaching camera
        _xG.set(l.ring.R.x, 0, l.ring.R.z);
        _yG.set(0, 1, 0);
        _zG.set(l.ring.T.x, l.ring.T.y, l.ring.T.z);
        _mRing.makeBasis(_xG, _yG, _zG);
        _mRing.setPosition(l.ring.center.x, l.ring.center.y, l.ring.center.z);
        l.open = clamp(0.42 + 0.28 * breath + 0.36 * appr + 0.5 * sectorPulse + 0.6 * l.pulse + 0.25 * pulse + (pvMode ? 0.15 : 0), -0.1, 1.35);
        for (let layerIdx = 0; layerIdx < l.layers.length; layerIdx++) {
          const layer = l.layers[layerIdx];
          for (let k = 0; k < layer.count; k++) {
            const ph = (k / layer.count) * TAU + (layerIdx === 1 ? Math.PI / layer.count : 0) + (layerIdx === 1 ? -simT * 0.10 : 0);
            const wob = 0.06 * Math.sin(simT * 0.7 + k * 1.7 + layerIdx * 2.1);
            const tilt = lerp(layer.tiltClose, layer.tiltOpen, clamp(l.open, 0, 1)) + wob;
            _radial.set(Math.cos(ph), Math.sin(ph), 0);
            // root position in ring space: R*(r0*cos) + up*(r0*sin)
            _vP.copy(_radial).multiplyScalar(layer.r0);
            // basis: X=(sin a, -cos a, 0), Y=(0,0,-1), Z=(cos a, sin a,0) in ring space
            _xG.set(Math.sin(ph), -Math.cos(ph), 0);
            _yG.set(0, 0, -1);
            _zG.set(Math.cos(ph), Math.sin(ph), 0);
            _basis.makeBasis(_xG, _yG, _zG);
            _eA.set(-tilt, 0, 0);
            _qA.setFromEuler(_eA);
            _mLocal.makeRotationFromQuaternion(_qA);
            _mLocal.premultiply(_basis);
            _mLocal.setPosition(_vP);
            const lenS = layer.len * l.size * (0.95 + 0.07 * Math.sin(simT * 0.5 + k));
            _mP.makeScale(lenS * layer.width, lenS * 0.85, lenS);
            _mLocal.multiply(_mP);
            _mLocal.premultiply(_mRing);
            _mLocal.toArray(arr, inst * 16);
            inst++;
          }
        }
      } else {
        // horizontal floating lotus
        _qA.setFromEuler(_eA.set(-0.12, spin, 0.22 * l.side, 'YXZ'));
        _mP.compose(_vP.set(l.pos.x, l.pos.y + 0.4 * Math.sin(simT * 0.5 + l.phase), l.pos.z), _qA, _sP.set(1, 1, 1));
        for (let layerIdx = 0; layerIdx < l.layers.length; layerIdx++) {
          const layer = l.layers[layerIdx];
          for (let k = 0; k < layer.count; k++) {
            const ph = (k / layer.count) * TAU + layerIdx * 0.42 + simT * 0.08 * layer.dir + l.phase;
            const wob = 0.055 * Math.sin(simT * 0.8 + k * 1.9 + layerIdx * 2.3 + l.phase);
            const tilt = lerp(layer.tiltClose, layer.tiltOpen, clamp(l.open, 0, 1)) + wob;
            const r0 = layer.r0 * l.size;
            dummy.position.set(Math.cos(ph) * r0, layer.y * l.size + 0.10 * l.size * Math.sin(simT * 0.6 + k), Math.sin(ph) * r0);
            dummy.rotation.set(-tilt, ph, 0.10 * Math.sin(simT * 0.55 + k * 1.3 + layerIdx), 'YXZ');
            const lenS = layer.len * l.size * (0.96 + 0.06 * Math.sin(simT * 0.5 + k * 1.1 + layerIdx));
            dummy.scale.set(lenS * layer.width, lenS * 0.85, lenS);
            dummy.updateMatrix();
            _mLocal.multiplyMatrices(_mP, dummy.matrix);
            _mLocal.toArray(arr, inst * 16);
            inst++;
          }
        }
      }
      l._instEnd = inst;
    }
    petalMesh.instanceMatrix.needsUpdate = true;
  }

  function updateCrystals() {
    const arr = crystalMesh.instanceMatrix.array;
    for (let i = 0; i < shards.length; i++) {
      const sh = shards[i];
      const st = crystalStations[sh.ci];
      const t = simT;
      dummy.position.set(
        st.pos.x + sh.ox + 0.25 * Math.sin(t * 0.35 + sh.phase * 6.28),
        st.pos.y + sh.oy + 0.55 * Math.sin(t * 0.42 + sh.phase * 9.1),
        st.pos.z + sh.oz + 0.25 * Math.cos(t * 0.31 + sh.phase * 5.1)
      );
      dummy.rotation.set(
        sh.rx + 0.09 * Math.sin(t * 0.4 + sh.phase * 4.2),
        sh.ry + t * sh.spin,
        sh.rz + 0.08 * Math.cos(t * 0.37 + sh.phase * 3.3)
      );
      dummy.scale.setScalar(sh.sc);
      dummy.updateMatrix();
      dummy.matrix.toArray(arr, i * 16);
    }
    crystalMesh.instanceMatrix.needsUpdate = true;
  }

  function updateLotusGlows(anchor) {
    const put = (idx, x, y, z) => { const o = idx * 3; pArr[o] = x; pArr[o + 1] = y; pArr[o + 2] = z; };
    for (const l of lotuses) {
      if (!l.glow) continue;
      const g = l.glow;
      const start = g.start;
      const open = clamp(l.open, 0, 1);
      // lotus world transform (approximate same as petal parent)
      let px, py, pz, spin, tiltZ, tiltX;
      if (l.kind === 'crown') {
        px = l.ring.center.x; py = l.ring.center.y; pz = l.ring.center.z;
        spin = 0;
        tiltZ = 0; tiltX = 0;
      } else {
        px = l.pos.x; py = l.pos.y + 0.4 * Math.sin(simT * 0.5 + l.phase); pz = l.pos.z;
        spin = simT * l.spinRate + l.phase * 0.7;
        tiltZ = 0.22 * l.side; tiltX = -0.12;
      }
      // halo (slot 0): at lotus centre, lifted slightly with bloom
      const lift = l.kind === 'crown' ? 0 : 0.9 * l.size * (0.25 + 0.55 * open);
      put(start + 0, px, py + lift, pz);
      // core (slot 1)
      put(start + 1, px, py + (l.kind === 'crown' ? 0 : 0.75 * l.size * (0.3 + 0.5 * open)), pz);
      // stamens
      for (let i = 0; i < g.stamenN; i++) {
        const st = g.st[i];
        const a = st.angle + spin + simT * 0.25;
        const rr = l.kind === 'crown' ? st.radius : st.radius * (0.55 + 0.55 * open);
        if (l.kind === 'crown') {
          // ring plane: x along R, y up, z along T
          put(
            start + 2 + i,
            px + l.ring.R.x * Math.cos(a) * rr,
            py + Math.sin(a) * rr * 0.95,
            pz + l.ring.R.z * Math.cos(a) * rr + l.ring.T.z * Math.sin(a) * 1.2
          );
        } else {
          const ca = Math.cos(a), sa = Math.sin(a);
          const rad = rr;
          const yy = 0.35 * l.size + st.y * 0.85 * l.size * (0.35 + 0.55 * open);
          put(start + 2 + i, px + ca * rad, py + yy, pz + sa * rad);
        }
      }
    }
  }

  /* ---- trail ------------------------------------------------------------ */
  const _sideV = new THREE.Vector3();
  function pushHistory(hist, p, lastT, nowT, force) {
    if (force || lastT < 0 || nowT - lastT > 0.045) {
      for (let i = TRAIL_N - 1; i > 0; i--) hist[i].copy(hist[i - 1]);
      hist[0].copy(p);
      return nowT;
    }
    return lastT;
  }
  function writeWhaleRibbon(base, hist, width0, width1, pulseAmt) {
    const posArr = ribbonArr;
    for (let i = 0; i < TRAIL_N; i++) {
      const p = hist[i];
      const t = i / (TRAIL_N - 1);
      // tangent
      const pPrev = hist[Math.max(0, i - 1)];
      const pNext = hist[Math.min(TRAIL_N - 1, i + 1)];
      V1.copy(pPrev).sub(pNext);
      if (V1.lengthSq() < 1e-8) V1.set(0, 0, 1);
      V2.copy(camPos).sub(p);
      V3.crossVectors(V1, V2);
      if (V3.lengthSq() < 1e-8) V3.set(1, 0, 0);
      V3.normalize();
      const w = (width0 + (width1 - width0) * Math.pow(t, 0.85)) * (1 + 0.35 * pulseAmt);
      const o = (base + i * 2) * 3;
      posArr[o] = p.x - V3.x * w; posArr[o + 1] = p.y - V3.y * w; posArr[o + 2] = p.z - V3.z * w;
      posArr[o + 3] = p.x + V3.x * w; posArr[o + 4] = p.y + V3.y * w; posArr[o + 5] = p.z + V3.z * w;
    }
  }

  /* ---- meteors ---------------------------------------------------------- */
  function spawnComet(anchor, forced) {
    let c = null;
    for (let i = 0; i < comets.length; i++) if (!comets[i].active) { c = comets[i]; c._i = i; break; }
    if (!c) return;
    const r1 = hash1(simT * 13.7 + 1.1), r2 = hash1(simT * 7.3 + 4.7), r3 = hash1(simT * 3.1 + 9.2), r4 = hash1(simT * 5.9 + 2.3);
    const side = forced === 'L' ? -1 : forced === 'R' ? 1 : r1 < 0.5 ? -1 : 1;
    const sStart = anchor + 100 + r2 * 70;
    const lat = -side * (26 + r3 * 46);
    const up = 34 + r4 * 24;
    const p = { x: 0, y: 0, z: 0 };
    trackPos(sStart, lat, up, p);
    c.start.set(p.x, p.y, p.z);
    c.dir.set(side * (46 + r1 * 34), -(10 + r2 * 18), 18 + r3 * 16);
    c.gravity = -5.0 - r4 * 4.0;
    c.life = 1.05 + r2 * 0.55;
    c.age = 0;
    c.tail = 0.34 + r3 * 0.22;
    c.width = 0.65 + r4 * 0.55;
    c.active = true;
    c.seed = r1 * 17.0;
  }
  function writeMeteorRibbon() {
    const posArr = ribbonArr;
    for (let ci = 0; ci < COMETS; ci++) {
      const c = comets[ci];
      const base = cometBase + ci * METEOR_N * 2;
      if (!c.active) {
        for (let j = 0; j < METEOR_N * 2; j++) {
          const o = (base + j) * 3;
          posArr[o] = 0; posArr[o + 1] = -9999; posArr[o + 2] = 0;
        }
        // park head
        const hp = (cometHeadStart + ci) * 3;
        pArr[hp] = 0; pArr[hp + 1] = -9999; pArr[hp + 2] = 0;
        continue;
      }
      const tHead = c.age;
      const hx = c.start.x + c.dir.x * tHead;
      const hy = c.start.y + c.dir.y * tHead + 0.5 * c.gravity * tHead * tHead;
      const hz = c.start.z + c.dir.z * tHead;
      const hp = (cometHeadStart + ci) * 3;
      pArr[hp] = hx; pArr[hp + 1] = hy; pArr[hp + 2] = hz;

      const tailDur = c.tail;
      for (let j = 0; j < METEOR_N; j++) {
        const f = j / (METEOR_N - 1);
        const tb = Math.max(0, tHead - f * tailDur);
        const x = c.start.x + c.dir.x * tb;
        const y = c.start.y + c.dir.y * tb + 0.5 * c.gravity * tb * tb;
        const z = c.start.z + c.dir.z * tb;
        // tangent point ahead/behind
        const ta = Math.max(0, tb - 0.02);
        V1.set(c.start.x + c.dir.x * ta, c.start.y + c.dir.y * ta + 0.5 * c.gravity * ta * ta, c.start.z + c.dir.z * ta);
        V2.set(x, y, z);
        V3.copy(V2).sub(V1);
        if (V3.lengthSq() < 1e-8) V3.copy(c.dir);
        V4.set(camPos.x - x, camPos.y - y, camPos.z - z);
        V5.crossVectors(V3, V4);
        if (V5.lengthSq() < 1e-8) V5.set(1, 0, 0);
        V5.normalize();
        const w = (0.18 + 1.15 * Math.pow(f, 0.9)) * c.width;
        const o = (base + j * 2) * 3;
        posArr[o] = x - V5.x * w; posArr[o + 1] = y - V5.y * w; posArr[o + 2] = z - V5.z * w;
        posArr[o + 3] = x + V5.x * w; posArr[o + 4] = y + V5.y * w; posArr[o + 5] = z + V5.z * w;
      }
    }
  }

  /* ====================================================================== *
   *  PUBLIC API
   * ====================================================================== */
  function setSector(i, immediate) {
    const s = wrapSector(i);
    if (s === sectorTarget && !immediate) return;
    sectorTarget = s;
    if (immediate) {
      copyPal(curPal, sectorDefs[s]);
      syncPaletteUniforms();
      const t = SECTOR_TRAJ[s % SECTOR_TRAJ.length];
      traj.lat = t.lat; traj.up = t.up; traj.lead = t.lead; traj.side = t.side;
      sectorPulse = 0;
    } else {
      sectorPulse = 1.0;
      pendingComet = 0.4;
    }
  }

  function pulseGate(i) {
    pulse = Math.min(1.35, pulse + 0.9);
    let gs = null;
    if (course && course.gates && Number.isFinite(i) && course.gates[i]) gs = course.gates[i].s;
    if (gs != null) {
      let best = null, bd = 1e9;
      for (const l of lotuses) {
        const d = Math.abs(l.s - gs);
        if (d < bd) { bd = d; best = l; }
      }
      if (best && bd < 160) best.pulse = 1.0;
      // pulse the nearest ring crown too
      let bc = null, bcd = 1e9;
      for (const l of lotuses) {
        if (l.kind !== 'crown') continue;
        const d = Math.abs(l.s - gs);
        if (d < bcd) { bcd = d; bc = l; }
      }
      if (bc && bcd < 320) bc.pulse = Math.max(bc.pulse, 0.7);
    }
    return true;
  }
  function pulsePass(pos) {
    pulse = Math.min(1.35, pulse + 0.85);
    if (pos && Number.isFinite(pos.z)) {
      let best = null, bd = 1e9;
      for (const l of lotuses) {
        const d = Math.abs(l.s - pos.z);
        if (d < bd) { bd = d; best = l; }
      }
      if (best && bd < 140) best.pulse = 1.0;
    }
    return true;
  }

  function update(dt, t, state) {
    dt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    const mode = (state && state.mode) || 'play';
    const pvMode = mode === 'pv';
    const paused = mode === 'pause';

    if (state && Number.isFinite(state.sector) && state.sector !== sectorTarget) setSector(state.sector);

    const ts = paused ? 0.22 : 1;
    const dtS = dt * ts;
    simT += dtS;
    U.uTime.value = simT;
    U.uSwim.value = simT * WHALE_SWIM_SPEED;
    pulse = Math.max(0, pulse - dt * 1.3);
    sectorPulse = Math.max(0, sectorPulse - dt * 0.52);
    U.uPulse.value = clamp(pulse * 0.9 + sectorPulse * 0.6, 0, 1.5);

    // palette
    lerpPal(curPal, sectorDefs[sectorTarget], damp(2.2, dt));
    syncPaletteUniforms();
    auraMat.material.color.copy(curPal.rim).multiplyScalar(0.40).addScalar(0.03);
    auraMat.material.opacity = 0.085 + 0.035 * Math.sin(simT * 0.6) + 0.05 * U.uPulse.value;

    // smoothed trajectory biases
    const tt = SECTOR_TRAJ[sectorTarget % SECTOR_TRAJ.length];
    const k = damp(0.9, dt);
    traj.lat = lerp(traj.lat, tt.lat, k);
    traj.up = lerp(traj.up, tt.up, k);
    traj.lead = lerp(traj.lead, tt.lead, k);
    traj.side = lerp(traj.side, tt.side, k);

    // anchor
    const bikeS = state && state.bike && Number.isFinite(state.bike.s) ? state.bike.s : NaN;
    const pz = state && state.playerPos && Number.isFinite(state.playerPos.z) ? state.playerPos.z : NaN;
    const camZ = world.camera && world.camera.position && Number.isFinite(world.camera.position.z) ? world.camera.position.z : NaN;
    let anchor = 0;
    if (Number.isFinite(bikeS)) anchor = bikeS;
    else if (Number.isFinite(pz)) anchor = pz;
    else if (Number.isFinite(camZ)) anchor = camZ;
    // in PV, follow the camera if it flies ahead of the bike
    if (pvMode && Number.isFinite(camZ)) anchor = Math.max(anchor, camZ - 4.0);
    if (!Number.isFinite(anchorSmooth) || !inited) anchorSmooth = anchor;
    anchorSmooth = lerp(anchorSmooth, anchor, damp(8.0, dt));
    anchor = anchorSmooth;

    // PV progress: main passes pvT in seconds (0..10.8, PV.duration). Normalise.
    let pvT = 1;
    if (pvMode) {
      const raw = state && Number.isFinite(state.pvT) ? state.pvT : NaN;
      if (Number.isFinite(raw)) pvT = clamp(raw / 10.8, 0, 1);
      else { pvClock += dt / 10.8; pvT = clamp(pvClock, 0, 1); }
      if (pvT >= 0.995 && pvEndSim == null) pvEndSim = simT;
      if (pvT < 0.9) pvEndSim = null;
    } else {
      pvClock = 0;
      pvT = 1;
    }
    const phaseT = pvEndSim != null ? Math.max(0, simT - pvEndSim) : simT;

    // targets
    computeTargets(anchor, phaseT, pvT, pvMode, sectorTarget);
    if (!inited) {
      prevMainTarget.copy(mainTarget);
      prevCalfTarget.copy(calfTarget);
      mainPos.copy(mainTarget);
      calfPos.copy(calfTarget);
      inited = true;
    }
    // orientation uses target delta (before damping)
    const lambdaMain = pvMode ? 4.6 : 3.0;
    const lambdaCalf = pvMode ? 4.8 : 3.2;
    V1.copy(mainTarget).sub(prevMainTarget).multiplyScalar(dtS > 1e-4 ? 1 / dtS : 0);
    V2.copy(calfTarget).sub(prevCalfTarget).multiplyScalar(dtS > 1e-4 ? 1 / dtS : 0);
    const mainSpeed = V1.length();
    const calfSpeed = V2.length();
    if (mainSpeed > 0.8) { V1.multiplyScalar(1 / mainSpeed); mainFwdT.lerp(V1, damp(3.0, dtS)).normalize(); }
    if (calfSpeed > 0.8) { V2.multiplyScalar(1 / calfSpeed); calfFwdT.lerp(V2, damp(3.0, dtS)).normalize(); }

    mainPos.lerp(mainTarget, damp(lambdaMain, dtS));
    calfPos.lerp(calfTarget, damp(lambdaCalf, dtS));
    prevMainTarget.copy(mainTarget);
    prevCalfTarget.copy(calfTarget);

    // bank
    const bankMainT = clamp(-V1.dot(V3.crossVectors(UP, mainFwdT).normalize()) * 0.030, -0.55, 0.55) + 0.07 * Math.sin(simT * 0.42);
    mainBank = lerp(mainBank, bankMainT, damp(2.2, dtS));
    const bankCalfT = clamp(-V2.dot(V3.crossVectors(UP, calfFwdT).normalize()) * 0.030, -0.55, 0.55) + 0.08 * Math.sin(simT * 0.47 + 1.1);
    calfBank = lerp(calfBank, bankCalfT, damp(2.2, dtS));

    // apply transforms
    const applyWhale = (w, pos, fwd, bank, lambda) => {
      V3.crossVectors(UP, fwd);
      if (V3.lengthSq() < 1e-5) V3.set(1, 0, 0);
      V3.normalize();
      V4.crossVectors(fwd, V3).normalize();
      M1.makeBasis(V3, V4, fwd);
      Q1.setFromRotationMatrix(M1);
      Q2.setFromAxisAngle(ZAXIS, bank);
      Q1.multiply(Q2);
      w.root.position.copy(pos);
      w.root.quaternion.slerp(Q1, damp(lambda, dtS));
    };
    applyWhale(mainWhale, mainPos, mainFwdT, mainBank, pvMode ? 5.5 : 4.0);
    applyWhale(calfWhale, calfPos, calfFwdT, calfBank, pvMode ? 5.5 : 4.0);

    // procedural body animation: bob / roll / pitch + tail + fins
    const swim = simT * WHALE_SWIM_SPEED;
    const ph = 4.6 - swim;
    const tailY = WHALE_AMAY * Math.sin(ph);
    const tailX = WHALE_AMAX * Math.sin(ph * 0.55 + 0.6);
    for (const w of [mainWhale, calfWhale]) {
      const body = w.body;
      const s = w.scale;
      body.position.set(0, (0.42 + 0.20 * Math.sin(simT * 0.5 + 0.4)) * Math.sin(simT * 0.8 + (s < 1 ? 1.3 : 0)), 0);
      body.rotation.set(0.035 * Math.sin(simT * 0.62 + (s < 1 ? 0.8 : 0)), 0.02 * Math.sin(simT * 0.37), 0.055 * Math.sin(simT * 0.5 + (s < 1 ? 1.7 : 0)), 'YXZ');
      w.flukes.position.set(tailX, tailY, -20);
      w.flukes.rotation.set(0.40 * Math.sin(ph - 0.75) + 0.07 * Math.sin(ph * 0.5), 0.05 * Math.sin(ph * 0.5 + 0.3), 0.05 * Math.sin(ph + 0.4));
      // pectoral flap: right fin (geometry extends +X)
      const flap = Math.sin(simT * 1.02 + (s < 1 ? 0.6 : 0));
      const flap2 = Math.sin(simT * 1.02 + 0.9 + (s < 1 ? 0.6 : 0));
      w.pecR.rotation.set(0.10 + 0.12 * Math.sin(simT * 0.84 + 1.0), 0.06 * Math.sin(simT * 0.7), 0.12 + 0.16 * flap);
      w.pecL.rotation.set(0.10 + 0.12 * Math.sin(simT * 0.84 + 1.0), -0.06 * Math.sin(simT * 0.7), -(0.12 + 0.16 * flap));
      // dorsal slight sway
      w.dorsal.rotation.set(0.05 * Math.sin(simT * 0.8), 0, 0.06 * Math.sin(simT * 0.55));
      // eye dilation via mesh scale (subtle)
      const eyeBase = s < 1 ? 1.35 : 1;
      w.eye.scale.setScalar(eyeBase * (1 + 0.05 * Math.sin(simT * 1.7 + (s < 1 ? 0.9 : 0)) + 0.12 * U.uPulse.value));
    }

    root.updateMatrixWorld(true);

    // camera & pixel scale
    if (world.camera && world.camera.position) camPos.copy(world.camera.position);
    else camPos.set(0, 8, anchor - 8);
    {
      let h = 900;
      const r = world.renderer;
      if (r && typeof r.getDrawingBufferSize === 'function') {
        const sz = r.getDrawingBufferSize(V6);
        h = sz.y || 900;
      } else if (r && r.domElement && r.domElement.height) h = r.domElement.height;
      const fov = world.camera && Number.isFinite(world.camera.fov) ? world.camera.fov : 58;
      U.uPixelScale.value = (h * 0.5) / Math.tan((fov * Math.PI) / 360);
    }

    // star buffers
    writeWhaleStars(whaleSlots[0], swim);
    writeWhaleStars(whaleSlots[1], swim);
    writeSkyConstellations();
    updateLotuses(dt, anchor, pvMode);
    updateLotusGlows(anchor);
    updateCrystals();

    // trail history
    mainWhale.body.localToWorld(tailTmp.set(0, tailY - 0.15, -24.2));
    let nowRec = simT;
    if (lastMainRec < 0 || nowRec - lastMainRec > 0.045 || tailTmp.distanceToSquared(mainHist[0]) > 6.0) {
      for (let i = TRAIL_N - 1; i > 0; i--) mainHist[i].copy(mainHist[i - 1]);
      mainHist[0].copy(tailTmp);
      lastMainRec = nowRec;
    }
    calfWhale.body.localToWorld(tailTmp.set(0, tailY * 0.42 - 0.1, -24.2));
    if (lastCalfRec < 0 || nowRec - lastCalfRec > 0.045 || tailTmp.distanceToSquared(calfHist[0]) > 6.0) {
      for (let i = TRAIL_N - 1; i > 0; i--) calfHist[i].copy(calfHist[i - 1]);
      calfHist[0].copy(tailTmp);
      lastCalfRec = nowRec;
    }
    writeWhaleRibbon(ribbonBase[0], mainHist, 0.55, 2.0, U.uPulse.value);
    writeWhaleRibbon(ribbonBase[1], calfHist, 0.26, 0.9, U.uPulse.value * 0.7);

    // meteors
    if (pvMode) {
      if (pvT < 0.05) { pvComet1 = false; pvComet2 = false; }
      if (!pvComet1 && pvT > 0.08) { spawnComet(anchor, 'R'); pvComet1 = true; }
      if (!pvComet2 && pvT > 0.72) { spawnComet(anchor, 'L'); pvComet2 = true; }
    } else {
      cometTimer -= dt * (paused ? 0 : 1);
      if (pendingComet > 0) { pendingComet -= dt; if (pendingComet <= 0) spawnComet(anchor); }
      if (cometTimer <= 0) {
        const act = comets.filter((c) => c.active).length;
        if (act < 2) spawnComet(anchor);
        cometTimer = 4.2 + hash1(simT * 3.7) * 4.4;
      }
    }
    for (const c of comets) {
      if (!c.active) continue;
      c.age += dtS;
      if (c.age > c.life) c.active = false;
    }
    writeMeteorRibbon();

    // motes
    motesMat.material.uniforms.uAnchor.value = anchor;
    const f0 = trk.frame(anchor, _tf);
    motesMat.material.uniforms.uTrackX.value = f0.p.x;
    const fA = trk.frame(anchor + 26, _tf);
    const fB = trk.frame(anchor - 26, _tf);
    motesMat.material.uniforms.uTrackSlope.value = (fA.p.x - fB.p.x) / 52;
    motesMat.material.uniforms.uBaseY.value = baseY;

    // flush dynamic buffers
    pPos.needsUpdate = true;
    lPos.needsUpdate = true;
    ribbonPos.needsUpdate = true;
    frameCount++;
  }

  function getDebug() {
    return {
      available: true,
      sector: sectorTarget,
      anchor: anchorSmooth,
      simT,
      pulse: U.uPulse.value,
      gain: U.uGain.value,
      whale: { x: mainWhale.root.position.x, y: mainWhale.root.position.y, z: mainWhale.root.position.z },
      calf: { x: calfWhale.root.position.x, y: calfWhale.root.position.y, z: calfWhale.root.position.z },
      whaleForward: { x: mainFwdT.x, y: mainFwdT.y, z: mainFwdT.z },
      lotuses: lotuses.map((l) => ({ kind: l.kind, s: l.s, lat: l.lat, up: l.up, size: l.size, open: l.open, pos: { x: l.pos.x, y: l.pos.y, z: l.pos.z } })),
      crystals: crystalStations.map((c) => ({ pos: c.pos, s: c.spot.s })),
      counts: {
        starPoints: SB.pPos.length / 3, starLines: SB.lPos.length / 6,
        petals: petalCount, crystals: crystalCount, motes: MOTE_N, comets: COMETS, halo: haloN
      },
      frames: frameCount
    };
  }

  function dispose() {
    scene.remove(root);
    root.traverse((o) => {
      if (o.isMesh || o.isPoints || o.isLineSegments || o.isSprite) {
        // geometries/materials disposed below via owned list
      }
    });
    // remove instanced / sprite resources first
    try { petalMesh.dispose(); } catch (e) {}
    try { crystalMesh.dispose(); } catch (e) {}
    const seenG = new Set(), seenM = new Set(), seenT = new Set();
    for (const o of owned) {
      if (o.geometry && !seenG.has(o.geometry)) { seenG.add(o.geometry); try { o.geometry.dispose(); } catch (e) {} }
      if (o.material && !seenM.has(o.material)) { seenM.add(o.material); try { o.material.dispose(); } catch (e) {} }
      if (o.texture && !seenT.has(o.texture)) { seenT.add(o.texture); try { o.texture.dispose(); } catch (e) {} }
    }
    for (const t of [texFlare, texGlow]) { if (!seenT.has(t)) { seenT.add(t); try { t.dispose(); } catch (e) {} } }
  }

  /* initial sector sync */
  if (Number.isFinite(ctx.sector)) setSector(ctx.sector, true);
  else setSector(sectorTarget, true);
  // pre-warm: initialize sky constellation buffers so first frame isn't empty
  writeSkyConstellations();
  updateCrystals();

  return {
    update,
    setSector,
    pulseGate,
    pulsePass,
    setGain: (v) => { if (Number.isFinite(v)) U.uGain.value = clamp(v, 0.1, 2.0); return U.uGain.value; },
    getGain: () => U.uGain.value,
    spawnComet: (side) => { spawnComet(anchorSmooth || 0, side || (hash1(simT * 3.3) < 0.5 ? 'L' : 'R')); return true; },
    getDebug,
    dispose,
    group: root,
    whale: mainWhale,
    calf: calfWhale
  };
}

export default createCelestial;
