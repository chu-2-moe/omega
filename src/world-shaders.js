/* OMEGA / 虚空骑迹 — shared shader chunks, palette state and procedural textures.
 * world-3d owns this file; main only imports world.js.
 */

export const PAL_KEYS = ['top', 'mid', 'horizon', 'glow', 'warm', 'accent', 'rose', 'violet'];

/* Per-sector atmosphere drivers: eclipse strength, aurora strength, dawn warmth. */
export const SECTOR_FX = [
  { eclipse: 0.78, aurora: 0.95, dawn: 0.02 },
  { eclipse: 0.52, aurora: 1.38, dawn: 0.04 },
  { eclipse: 1.00, aurora: 0.78, dawn: 0.08 },
  { eclipse: 0.86, aurora: 0.58, dawn: 0.82 }
];

/* Value-noise / hash toolkit shared by every world shader. */
export const GLSL_NOISE = /* glsl */ `
float hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}
float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
float hash31(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
             mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < 4; i++) {
    s += a * vnoise(p);
    p = p * 2.03 + vec2(17.3, 9.1);
    a *= 0.5;
  }
  return s;
}
float sat(float x) { return clamp(x, 0.0, 1.0); }
`;

/* Shared palette + global uniforms. All world materials reference these uniform
 * objects directly (only the Reflector needs its own copies, because its shader
 * uniforms are cloned by the addon). */
export function createSharedState(THREE, sectors) {
  const keys = PAL_KEYS;
  const cur = {};
  const tgt = {};
  for (const k of keys) {
    cur[k] = new THREE.Color();
    tgt[k] = new THREE.Color();
  }
  const curFx = { eclipse: 0.78, aurora: 0.95, dawn: 0.10 };
  const tgtFx = { eclipse: 0.78, aurora: 0.95, dawn: 0.10 };
  const U = {
    uTime: { value: 0 },
    uDrama: { value: 0 },
    uBoost: { value: 0 },
    uCamPos: { value: new THREE.Vector3() },
    uFogColor: { value: new THREE.Color() },
    uFogDensity: { value: 0.00135 },
    uPixelRatio: { value: 1 },
    uFlash: { value: 0 },
    uEclipse: { value: curFx.eclipse },
    uAurora: { value: curFx.aurora },
    uDawn: { value: curFx.dawn }
  };
  for (const k of keys) {
    U['uPal' + k[0].toUpperCase() + k.slice(1)] = { value: cur[k] };
  }
  function applySector(i, immediate) {
    const n = sectors.length;
    const idx = ((i % n) + n) % n;
    const p = sectors[idx].palette;
    for (const k of keys) tgt[k].set(p[k]);
    const fx = SECTOR_FX[idx % SECTOR_FX.length];
    tgtFx.eclipse = fx.eclipse;
    tgtFx.aurora = fx.aurora;
    tgtFx.dawn = fx.dawn;
    if (immediate) {
      for (const k of keys) cur[k].copy(tgt[k]);
      curFx.eclipse = tgtFx.eclipse;
      curFx.aurora = tgtFx.aurora;
      curFx.dawn = tgtFx.dawn;
      U.uEclipse.value = curFx.eclipse;
      U.uAurora.value = curFx.aurora;
      U.uDawn.value = curFx.dawn;
    }
    return idx;
  }
  function tick(dt, speed = 1.7) {
    const k = dt <= 0 ? 0 : 1 - Math.exp(-dt * speed);
    for (const key of keys) cur[key].lerp(tgt[key], k);
    curFx.eclipse += (tgtFx.eclipse - curFx.eclipse) * k;
    curFx.aurora += (tgtFx.aurora - curFx.aurora) * k;
    curFx.dawn += (tgtFx.dawn - curFx.dawn) * k;
    U.uEclipse.value = curFx.eclipse;
    U.uAurora.value = curFx.aurora;
    U.uDawn.value = curFx.dawn;
    U.uFogColor.value.copy(cur.horizon).multiplyScalar(0.42);
  }
  U.uFogColor.value.setRGB(0.02, 0.04, 0.08);
  return { keys, cur, tgt, curFx, tgtFx, U, applySector, tick };
}

/* Uniform object referencing the shared uniforms (spread into ShaderMaterial). */
export function palUniforms(U) {
  return {
    uTime: U.uTime,
    uDrama: U.uDrama,
    uBoost: U.uBoost,
    uCamPos: U.uCamPos,
    uFogColor: U.uFogColor,
    uFogDensity: U.uFogDensity,
    uPixelRatio: U.uPixelRatio,
    uFlash: U.uFlash,
    uEclipse: U.uEclipse,
    uAurora: U.uAurora,
    uDawn: U.uDawn,
    uPalTop: U.uPalTop,
    uPalMid: U.uPalMid,
    uPalHorizon: U.uPalHorizon,
    uPalGlow: U.uPalGlow,
    uPalWarm: U.uPalWarm,
    uPalAccent: U.uPalAccent,
    uPalRose: U.uPalRose,
    uPalViolet: U.uPalViolet
  };
}

/* GLSL declarations matching palUniforms() (subset per shader). */
export const PAL_GLSL = /* glsl */ `
uniform float uTime;
uniform float uDrama;
uniform float uBoost;
uniform vec3 uCamPos;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uPixelRatio;
uniform float uFlash;
uniform float uEclipse;
uniform float uAurora;
uniform float uDawn;
uniform vec3 uPalTop;
uniform vec3 uPalMid;
uniform vec3 uPalHorizon;
uniform vec3 uPalGlow;
uniform vec3 uPalWarm;
uniform vec3 uPalAccent;
uniform vec3 uPalRose;
uniform vec3 uPalViolet;
`;

/* ------------------------------------------------------------------ */
/* Procedural canvas textures (runtime generated, zero external URLs). */
/* ------------------------------------------------------------------ */

/** 4x2 atlas of rune glyphs, white on transparent. */
export function makeRuneAtlas(THREE) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  g.strokeStyle = '#ffffff';
  g.fillStyle = '#ffffff';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const cells = 4;
  const cw = 128;
  const ch = 128;
  const draw = (cx, cy, s) => {
    g.save();
    g.translate(cx, cy);
    g.scale(s, s);
    g.lineWidth = 8;
    return () => g.restore();
  };
  const shapes = [
    // 0: four-point star + ring
    (g) => {
      g.beginPath(); g.arc(0, 0, 26, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(0, -44); g.lineTo(10, -10); g.lineTo(44, 0); g.lineTo(10, 10); g.lineTo(0, 44); g.lineTo(-10, 10); g.lineTo(-44, 0); g.lineTo(-10, -10); g.closePath(); g.stroke();
      g.beginPath(); g.arc(0, 0, 5, 0, Math.PI * 2); g.fill();
    },
    // 1: crescent + dot
    (g) => {
      g.beginPath(); g.arc(-6, 0, 34, 0.35, Math.PI * 2 - 0.35); g.stroke();
      g.beginPath(); g.arc(14, 0, 18, 0.9, Math.PI * 2 - 0.9); g.stroke();
      g.beginPath(); g.arc(28, 0, 6, 0, Math.PI * 2); g.fill();
    },
    // 2: vertical rune + branches
    (g) => {
      g.beginPath(); g.moveTo(0, -42); g.lineTo(0, 42); g.stroke();
      g.beginPath(); g.moveTo(0, -22); g.lineTo(26, -38); g.stroke();
      g.beginPath(); g.moveTo(0, -6); g.lineTo(-26, -24); g.stroke();
      g.beginPath(); g.moveTo(0, 14); g.lineTo(24, 34); g.stroke();
      g.beginPath(); g.arc(0, 42, 5, 0, Math.PI * 2); g.fill();
    },
    // 3: ring with ticks
    (g) => {
      g.beginPath(); g.arc(0, 0, 28, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(0, 0, 9, 0, Math.PI * 2); g.fill();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        g.beginPath();
        g.moveTo(Math.cos(a) * 33, Math.sin(a) * 33);
        g.lineTo(Math.cos(a) * 44, Math.sin(a) * 44);
        g.stroke();
      }
    },
    // 4: triangle + bar
    (g) => {
      g.beginPath(); g.moveTo(0, -40); g.lineTo(36, 30); g.lineTo(-36, 30); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(0, -12); g.lineTo(0, 26); g.stroke();
      g.beginPath(); g.arc(0, 8, 6, 0, Math.PI * 2); g.fill();
    },
    // 5: double wave
    (g) => {
      g.beginPath(); g.moveTo(-38, -6); g.bezierCurveTo(-18, -36, 0, 22, 20, -8); g.bezierCurveTo(30, -24, 38, -26, 42, -26); g.stroke();
      g.beginPath(); g.moveTo(-38, 22); g.bezierCurveTo(-18, -8, 0, 46, 20, 18); g.stroke();
      g.beginPath(); g.arc(-40, -22, 5, 0, Math.PI * 2); g.fill();
    },
    // 6: X + orbit
    (g) => {
      g.beginPath(); g.moveTo(-30, -32); g.lineTo(30, 32); g.stroke();
      g.beginPath(); g.moveTo(30, -32); g.lineTo(-30, 32); g.stroke();
      g.beginPath(); g.arc(0, 0, 22, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(0, 0, 6, 0, Math.PI * 2); g.fill();
    },
    // 7: omega / portal
    (g) => {
      g.beginPath(); g.arc(0, -2, 32, Math.PI * 0.08, Math.PI * 0.92, true); g.stroke();
      g.beginPath(); g.moveTo(-33, -8); g.lineTo(-40, 26); g.stroke();
      g.beginPath(); g.moveTo(33, -8); g.lineTo(40, 26); g.stroke();
      g.beginPath(); g.arc(0, -2, 8, 0, Math.PI * 2); g.fill();
    }
  ];
  for (let i = 0; i < 8; i++) {
    const col = i % cells;
    const row = Math.floor(i / cells);
    const cx = col * cw + cw / 2;
    const cy = row * ch + ch / 2;
    g.save();
    g.translate(cx, cy);
    const restore = draw(cx, cy, 1);
    g.translate(-cx, -cy);
    shapes[i](g);
    restore();
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Circular sigil decal for gate floor / far sea halos. White on transparent, 512². */
export function makeSigilTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 512, 512);
  g.translate(256, 256);
  g.strokeStyle = '#ffffff';
  g.fillStyle = '#ffffff';
  g.lineCap = 'round';
  // rings
  const ring = (r, w, a = 1) => {
    g.globalAlpha = a;
    g.lineWidth = w;
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke();
  };
  ring(236, 5, 0.95);
  ring(216, 2, 0.7);
  ring(176, 7, 0.95);
  ring(140, 2, 0.6);
  ring(92, 3, 0.85);
  ring(52, 3, 0.8);
  // radial ticks
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const r0 = i % 4 === 0 ? 190 : 204;
    const r1 = i % 4 === 0 ? 232 : 222;
    g.globalAlpha = i % 4 === 0 ? 0.95 : 0.55;
    g.lineWidth = i % 4 === 0 ? 5 : 2.5;
    g.beginPath();
    g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    g.stroke();
  }
  // 8-point star / compass
  g.globalAlpha = 0.7;
  g.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = i % 2 === 0 ? 168 : 112;
    g.beginPath();
    g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    const a2 = ((i + 1) / 8) * Math.PI * 2;
    const r2 = (i + 1) % 2 === 0 ? 168 : 112;
    g.lineTo(Math.cos(a2) * r2, Math.sin(a2) * r2);
    g.stroke();
  }
  // rune ticks on the ring
  g.globalAlpha = 0.85;
  g.lineWidth = 4;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    g.save();
    g.rotate(a);
    g.translate(0, -196);
    g.beginPath();
    g.moveTo(0, -9); g.lineTo(0, 9);
    g.moveTo(0, -4); g.lineTo(7, -8);
    g.moveTo(0, 4); g.lineTo(-7, 8);
    g.stroke();
    g.restore();
  }
  // center diamond
  g.globalAlpha = 0.9;
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(0, -36); g.lineTo(36, 0); g.lineTo(0, 36); g.lineTo(-36, 0); g.closePath();
  g.stroke();
  g.beginPath(); g.arc(0, 0, 6, 0, Math.PI * 2); g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Soft radial glow sprite used by far light pools / sea halos. 128². */
export function makeGlowTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.62)');
  grd.addColorStop(0.55, 'rgba(255,255,255,0.18)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}
