/* OMEGA / 虚空骑迹 — the luminous star causeway, its rails/keel, and all static
 * set dressing along the 2400 m course: support pillars, edge lamps, floating
 * crystals, monoliths, giant sector rings, arches, floating islands, light pillars.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PAL_GLSL, GLSL_NOISE, palUniforms } from './world-shaders.js';

export const ROAD_HALF = 4.6;
export const GATE_UP = 1.58;
export const RING_S = [0, 600, 1200, 1800, 2400];
export const ARCH_S = [300, 900, 1500, 2100];
export const RING_RADIUS = 20;

const S0 = -120;
const S1 = 2560;

function mrandom(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const _frame = { p: { x: 0, y: 0, z: 0 }, T: { x: 0, y: 0, z: 0 }, R: { x: 0, y: 0, z: 0 }, heading: 0, pitch: 0, curv: 0 };
function basisAt(track, s, lat, up, out) {
  const f = track.frame(s, _frame);
  const rx = f.R.x;
  const rz = f.R.z;
  const tx = f.T.x;
  const ty = f.T.y;
  const tz = f.T.z;
  // U = T x R
  const ux = ty * rz - tz * 0;
  const uy = tz * rx - tx * rz;
  const uz = tx * 0 - ty * rx;
  out.px = f.p.x + rx * lat + ux * up;
  out.py = f.p.y + uy * up;
  out.pz = f.p.z + rz * lat + uz * up;
  out.rx = rx; out.ry = 0; out.rz = rz;
  out.ux = ux; out.uy = uy; out.uz = uz;
  out.tx = tx; out.ty = ty; out.tz = tz;
  return out;
}
function setFrameMatrix(m, b, sx = 1, sy = 1, sz = 1) {
  m.set(
    b.rx * sx, b.ux * sy, b.tx * sz, b.px,
    b.ry * sx, b.uy * sy, b.ty * sz, b.py,
    b.rz * sx, b.uz * sy, b.tz * sz, b.pz,
    0, 0, 0, 1
  );
}

/* ================================================================== shaders */

const ROAD_VERT = /* glsl */ `
attribute float aLat;
attribute float aS;
varying vec3 vWorld;
varying float vLat;
varying float vS;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vLat = aLat;
  vS = aS;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const ROAD_FRAG = /* glsl */ `
precision highp float;
${PAL_GLSL}
uniform sampler2D uRuneTex;
varying vec3 vWorld;
varying float vLat;
varying float vS;
${GLSL_NOISE}

void main() {
  float lat = vLat;
  float s = vS;
  float t = uTime;
  float alat = abs(lat);
  vec3 V = normalize(uCamPos - vWorld);
  float dist = distance(uCamPos, vWorld);
  float farFade = 1.0 - smoothstep(55.0, 140.0, dist);

  // polished dark crystal base
  float broad = fbm(vec2(lat * 0.38 + 3.1, s * 0.09) + vec2(0.0, t * 0.014));
  float fine = vnoise(vec2(lat * 1.7 + 1.3, s * 0.5 - t * 0.25));
  vec3 albedo = mix(uPalTop * 2.0, uPalMid * 2.2, 0.22 + 0.78 * broad);
  albedo = mix(albedo, uPalHorizon * 0.85, smoothstep(0.55, 0.95, fine) * 0.32);

  // panels every 6 m + gutters
  float seamS = smoothstep(0.462, 0.5, abs(fract(s / 6.0) - 0.5));
  float gutter = smoothstep(0.055, 0.0, abs(alat - 1.36)) + smoothstep(0.055, 0.0, abs(alat - 3.3));
  albedo *= 1.0 - seamS * 0.5 - gutter * 0.32;

  // wet sheen / sky reflection
  float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 4.0);
  vec3 sheen = mix(uPalHorizon * 1.15, uPalGlow * 0.55, 0.35 + 0.35 * broad) * (0.25 + 0.75 * broad);
  float ripple = vnoise(vec2(lat * 2.3 + 0.7, s * 1.15 - t * 1.8));
  vec3 spec = (uPalAccent * 1.0 + uPalWarm * 0.55) * pow(ripple, 6.0) * (0.3 + 0.7 * fres);

  vec3 col = albedo * (0.68 + 0.45 * broad);
  col += sheen * (0.08 + 0.30 * fres);
  col += spec * 0.26;

  // central star river
  float river = smoothstep(1.35, 0.6, alat);
  float rf1 = vnoise(vec2(lat * 3.1 + 2.0, (s - t * 9.0) * 0.42));
  float rf2 = vnoise(vec2(lat * 6.8 + 4.0, (s - t * 14.0) * 0.85));
  float rivCore = smoothstep(0.42, 0.95, rf1 * 0.65 + rf2 * 0.35);
  float rivEdge = smoothstep(0.78, 0.98, river) * smoothstep(0.55, 1.05, alat);
  vec3 rivCol = mix(uPalGlow * 1.05, uPalAccent * 0.95, rf2 * 0.75);
  col += rivCol * river * (0.06 + 0.40 * rivCore) * (0.78 + 0.35 * uDrama + 0.45 * uBoost);
  col += (uPalGlow * 0.80 + uPalWarm * 0.35) * rivEdge * 0.16;

  // flowing rune glyphs inside the river
  float gs = (s - t * 6.5) / 4.6;
  float gi = floor(gs);
  float gv = fract(gs);
  float glat = (lat + 1.05) / 2.1;
  float gx = fract(glat);
  vec2 gq = vec2((gx - 0.5) / 0.35, (gv - 0.5) / 0.31);
  float inside = step(abs(gq.x), 1.0) * step(abs(gq.y), 1.0) * step(0.06, glat) * step(glat, 0.94);
  float cell = floor(hash11(gi * 7.31 + 2.0) * 8.0);
  vec2 acol = vec2(mod(cell, 4.0), floor(cell / 4.0));
  vec2 auv = vec2((acol.x + clamp(gq.x * 0.5 + 0.5, 0.0, 1.0)) * 0.25, (acol.y + clamp(gq.y * 0.5 + 0.5, 0.0, 1.0)) * 0.5);
  float glyph = texture2D(uRuneTex, auv).a * inside * farFade * smoothstep(1.5, 5.0, dist);
  vec3 glyphCol = mix(uPalAccent * 1.05, uPalGlow * 1.0, 0.35 + 0.35 * sin(gi * 1.7 + 1.0));
  col += glyphCol * glyph * (1.1 + 0.5 * uDrama + 0.4 * uBoost);

  // lane inlays + edge lines
  float laneLine = smoothstep(0.055, 0.015, abs(alat - 3.42));
  float dashPhase = fract((s - t * 12.0) / 6.0);
  float dash = smoothstep(0.0, 0.07, dashPhase) * (1.0 - smoothstep(0.55, 0.62, dashPhase));
  col += (uPalWarm * 0.95 + uPalAccent * 0.5) * laneLine * (0.35 + 1.0 * dash);
  float edgeLine = smoothstep(0.085, 0.025, abs(alat - 4.38));
  col += (uPalGlow * 1.0 + uPalAccent * 0.3) * edgeLine * (0.55 + 0.45 * sin(s * 1.3 - t * 5.0));

  // transverse energy arcs
  float ap = abs(fract((s - t * 8.0) / 16.0) - 0.5) * 2.0;
  float arc = smoothstep(0.945, 1.0, ap);
  col += uPalGlow * 0.6 * arc * (0.22 + 0.5 * (1.0 - alat / 4.6)) * farFade;

  // embedded star specks
  vec2 cellP = vec2(lat * 1.15, s * 1.15);
  vec2 ci = floor(cellP);
  vec2 cf = fract(cellP) - 0.5;
  float hh = hash21(ci + 3.7);
  vec2 jit = (hash22(ci + 9.1) - 0.5) * 0.65;
  float speck = smoothstep(0.16, 0.0, length(cf - jit)) * step(0.84, hh) * (0.55 + 0.45 * sin(t * 2.0 + hh * 20.0));
  col += mix(uPalGlow, uPalAccent, hh) * speck * 1.0 * (1.0 - smoothstep(18.0, 55.0, dist));

  float wet = smoothstep(0.56, 0.86, broad);
  col *= 0.9 + 0.28 * wet;

  float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  col = mix(col, uFogColor * 1.35 + uPalGlow * 0.025, clamp(fog, 0.0, 0.94));
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

const TRIM_VERT = /* glsl */ `
attribute float aLat;
attribute float aS;
attribute float aKind;
varying vec3 vWorld;
varying float vLat;
varying float vS;
varying float vKind;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vLat = aLat;
  vS = aS;
  vKind = aKind;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const TRIM_FRAG = /* glsl */ `
precision highp float;
${PAL_GLSL}
varying vec3 vWorld;
varying float vLat;
varying float vS;
varying float vKind;
${GLSL_NOISE}

void main() {
  float t = uTime;
  float s = vS;
  float al = abs(vLat);
  vec3 V = normalize(uCamPos - vWorld);
  float dist = distance(uCamPos, vWorld);
  float f1 = 0.5 + 0.5 * sin(s * 1.15 - t * 6.5);
  float f2 = 0.5 + 0.5 * sin(s * 0.72 + t * 4.2 + 1.7);
  vec3 col;
  if (vKind < 1.5) {
    float node = pow(0.5 + 0.5 * sin(s * 2.1 - t * 7.5), 8.0);
    col = mix(uPalWarm, uPalAccent, 0.45) * (0.62 + 0.28 * f1) + uPalAccent * node * 1.55;
  } else if (vKind < 2.5) {
    float node = pow(0.5 + 0.5 * sin(s * 1.75 + t * 6.0), 8.0);
    col = mix(uPalGlow, uPalAccent, 0.22) * (0.55 + 0.28 * f2) + uPalGlow * node * 1.3;
  } else if (vKind < 3.5) {
    vec3 base = mix(uPalGlow, uPalWarm, 0.28 + 0.24 * sin(s * 0.42 + t * 1.3));
    col = base * (0.19 + 0.12 * f1) + uPalViolet * 0.035;
  } else if (vKind < 4.5) {
    vec3 base = uPalTop * 1.9 + uPalMid * 1.5;
    float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0);
    col = base * (0.8 + 0.4 * fbm(vec2(s * 0.4, al * 2.0))) + uPalHorizon * 0.12 * fres + uPalGlow * 0.035 * f1;
  } else if (vKind < 5.5) {
    vec3 base = uPalTop * 1.7 + uPalMid * 1.5;
    float n = fbm(vec2(al * 1.6, s * 0.55));
    float seam = smoothstep(0.46, 0.5, abs(fract(s / 4.0) - 0.5));
    col = base * (0.65 + 0.6 * n) * (1.0 - seam * 0.45) + uPalGlow * 0.07 + uPalViolet * 0.06;
    col += uPalGlow * 0.12 * exp(-abs(al - 0.5) * 0.45) * (0.35 + 0.35 * f2);
  } else {
    float pulse = 0.55 + 0.45 * sin(s * 0.8 - t * 5.0);
    col = mix(uPalGlow * 1.0, uPalWarm * 0.95, 0.35 + 0.3 * sin(s * 0.31 + 1.0)) * pulse;
    col += uPalAccent * 0.3 * pow(pulse, 4.0);
  }
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  col = mix(col, uFogColor * 1.35 + uPalGlow * 0.03, clamp(fog, 0.0, 0.92));
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

/* ---- instanced crystal ---- */
const CRYSTAL_VERT = /* glsl */ `
uniform float uTime;
attribute float aPhase;
attribute float aSpin;
attribute float aTint;
varying vec3 vWorld;
varying vec3 vN;
varying vec3 vLocal;
varying float vTint;
void main() {
  vec3 p = position;
  float a = uTime * aSpin + aPhase;
  float ca = cos(a), sa = sin(a);
  p.xz = mat2(ca, -sa, sa, ca) * p.xz;
  mat4 im = instanceMatrix;
  vec4 wp = modelMatrix * im * vec4(p, 1.0);
  wp.y += sin(uTime * 0.55 + aPhase) * 0.45;
  vWorld = wp.xyz;
  vN = normalize(mat3(im) * normal);
  vLocal = position;
  vTint = aTint;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const CRYSTAL_FRAG = /* glsl */ `
precision highp float;
${PAL_GLSL}
varying vec3 vWorld;
varying vec3 vN;
varying vec3 vLocal;
varying float vTint;
${GLSL_NOISE}
void main() {
  vec3 V = normalize(uCamPos - vWorld);
  vec3 N = normalize(vN);
  float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float rim = pow(1.0 - ndv, 2.2);
  vec3 L = normalize(vec3(0.35, 0.72, 0.60));
  float facet = 0.25 + 0.75 * abs(dot(N, L));
  vec3 tint = mix(mix(uPalGlow, uPalAccent, 0.55), uPalRose, smoothstep(0.55, 0.95, vTint));
  tint = mix(tint, uPalViolet, 0.42 * (1.0 - vTint));
  vec3 col = tint * (0.24 + 0.48 * facet) + tint * rim * 0.82 + uPalWarm * rim * 0.16;
  col *= 0.82 + 0.30 * sin(uTime * 1.1 + vLocal.y * 3.0 + vTint * 9.0);
  float dist = distance(uCamPos, vWorld);
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  col = mix(col, uFogColor * 1.3 + uPalGlow * 0.02, clamp(fog, 0.0, 0.9));
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

/* ---- instanced monolith ---- */
const MONO_VERT = /* glsl */ `
attribute float aPhase;
attribute float aTint;
varying vec3 vWorld;
varying vec3 vN;
varying vec3 vLocal;
varying vec2 vUv;
varying float vTint;
void main() {
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vN = normalize(mat3(instanceMatrix) * normal);
  vLocal = position;
  vUv = uv;
  vTint = aTint;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const MONO_FRAG = /* glsl */ `
precision highp float;
${PAL_GLSL}
varying vec3 vWorld;
varying vec3 vN;
varying vec3 vLocal;
varying vec2 vUv;
varying float vTint;
${GLSL_NOISE}
void main() {
  vec3 V = normalize(uCamPos - vWorld);
  vec3 N = normalize(vN);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float rim = pow(1.0 - ndv, 2.6);
  float h = clamp(vUv.y, 0.0, 1.0);
  float n = fbm(vec2(vUv.x * 4.0, h * 7.0) + 2.0 + vTint * 3.0);
  vec3 rock = mix(uPalTop * 1.4, uPalMid * 1.6, n * 0.7 + 0.15) * (0.72 + 0.55 * n);
  vec3 tint = mix(uPalGlow, uPalWarm, 0.35 + 0.3 * sin(vUv.x * 6.283 + vTint * 5.0));
  vec3 col = rock;
  col += (uPalHorizon * 0.7 + tint * 0.16) * rim * 0.34;
  float band = smoothstep(0.035, 0.0, abs(h - 0.84));
  float mark = step(0.42, vnoise(vec2(vUv.x * 9.0 + vTint * 13.0, h * 40.0)));
  col += tint * band * (0.5 + 1.5 * mark) * 0.68;
  float cap = smoothstep(0.962, 1.0, h);
  col += tint * cap * 1.25;
  float dist = distance(uCamPos, vWorld);
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  col = mix(col, uFogColor * 1.3 + uPalGlow * 0.02, clamp(fog, 0.0, 0.94));
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

/* ---- instanced floating island ---- */
const ISLAND_VERT = /* glsl */ `
attribute float aTint;
varying vec3 vWorld;
varying vec3 vN;
varying vec3 vLocal;
varying float vTint;
void main() {
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vN = normalize(mat3(instanceMatrix) * normal);
  vLocal = position;
  vTint = aTint;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const ISLAND_FRAG = /* glsl */ `
precision highp float;
${PAL_GLSL}
varying vec3 vWorld;
varying vec3 vN;
varying vec3 vLocal;
varying float vTint;
${GLSL_NOISE}
void main() {
  vec3 V = normalize(uCamPos - vWorld);
  vec3 N = normalize(vN);
  float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float rim = pow(1.0 - ndv, 2.4);
  float n = fbm(vec2(vLocal.x * 2.4 + vTint * 7.0, vLocal.z * 2.4 + vLocal.y * 2.0));
  vec3 rock = mix(uPalTop * 1.5, uPalMid * 2.0, 0.28 + 0.6 * n);
  float h = vLocal.y;
  float top = smoothstep(0.02, 0.62, h);
  vec3 tint = mix(uPalGlow, uPalAccent, 0.45);
  vec3 col = rock + tint * top * (0.25 + 0.75 * n) * 0.72;
  col += (uPalHorizon * 1.0 + uPalGlow * 0.30) * rim * 0.62;
  float under = smoothstep(0.0, -0.8, h);
  col += uPalViolet * under * 0.36 + uPalGlow * under * 0.14;
  col += tint * smoothstep(0.72, 0.92, n) * top * 0.80;
  float dist = distance(uCamPos, vWorld);
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  col = mix(col, uFogColor * 1.3 + uPalGlow * 0.02, clamp(fog, 0.0, 0.95));
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

/* ---- additive light beam ---- */
const BEAM_VERT = /* glsl */ `
attribute float aTint;
attribute float aPhase;
varying float vH;
varying vec3 vWorld;
varying vec3 vN;
varying float vTint;
varying float vPhase;
void main() {
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vH = position.y;
  vN = normalize(mat3(instanceMatrix) * normal);
  vTint = aTint;
  vPhase = aPhase;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const BEAM_FRAG = /* glsl */ `
precision highp float;
${PAL_GLSL}
varying float vH;
varying vec3 vWorld;
varying vec3 vN;
varying float vTint;
varying float vPhase;
void main() {
  vec3 V = normalize(uCamPos - vWorld);
  float ndv = abs(dot(normalize(vN), V));
  float edge = pow(1.0 - ndv, 1.4);
  float flow = 0.62 + 0.38 * sin(vH * 14.0 - uTime * 3.2 + vPhase * 5.0);
  float topFade = 1.0 - smoothstep(0.72, 1.0, vH);
  float baseFade = smoothstep(0.0, 0.14, vH);
  vec3 tint = mix(uPalGlow, uPalWarm, vTint);
  tint = mix(tint, uPalViolet, smoothstep(0.7, 1.0, vTint) * 0.6);
  vec3 col = tint * (0.35 + 0.9 * edge) * flow * (0.35 + 0.65 * baseFade) * topFade * 0.42;
  float dist = distance(uCamPos, vWorld);
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  col *= 1.0 - clamp(fog, 0.0, 0.92);
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

/* ---- additive sea halo quad ---- */
const HALO_VERT = /* glsl */ `
attribute float aTint;
attribute float aPhase;
varying vec2 vUv;
varying vec3 vWorld;
varying float vTint;
varying float vPhase;
void main() {
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vUv = uv;
  vTint = aTint;
  vPhase = aPhase;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const HALO_FRAG = /* glsl */ `
precision highp float;
${PAL_GLSL}
varying vec2 vUv;
varying vec3 vWorld;
varying float vTint;
varying float vPhase;
void main() {
  vec2 q = vUv - 0.5;
  float r = length(q) * 2.0;
  float g = exp(-r * r * 3.4) * (1.0 - smoothstep(0.72, 1.0, r));
  g *= 0.72 + 0.28 * sin(r * 16.0 - uTime * 2.2 + vPhase);
  vec3 tint = mix(uPalGlow, uPalWarm, vTint);
  tint = mix(tint, uPalViolet, smoothstep(0.7, 1.0, vTint) * 0.5);
  float dist = distance(uCamPos, vWorld);
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  vec3 col = tint * g * 0.72 * (1.0 - clamp(fog, 0.0, 0.9));
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

/* ---- additive edge lamps ---- */
const LAMP_VERT = /* glsl */ `
uniform float uTime;
attribute float aPhase;
attribute float aTint;
attribute float aS;
varying vec3 vWorld;
varying vec3 vN;
varying float vTint;
varying float vPhase;
varying float vS;
void main() {
  vec3 p = position;
  float a = uTime * (0.5 + aTint * 0.6) + aPhase;
  float ca = cos(a), sa = sin(a);
  p.xz = mat2(ca, -sa, sa, ca) * p.xz;
  vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
  wp.y += sin(uTime * 1.3 + aPhase) * 0.06;
  vWorld = wp.xyz;
  vN = normalize(mat3(instanceMatrix) * normal);
  vTint = aTint;
  vPhase = aPhase;
  vS = aS;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const LAMP_FRAG = /* glsl */ `
precision highp float;
${PAL_GLSL}
varying vec3 vWorld;
varying vec3 vN;
varying float vTint;
varying float vPhase;
varying float vS;
void main() {
  vec3 V = normalize(uCamPos - vWorld);
  float ndv = clamp(abs(dot(normalize(vN), V)), 0.0, 1.0);
  float core = 0.55 + 0.75 * ndv;
  vec3 tint = mix(uPalGlow, uPalWarm, vTint);
  float tw = 0.62 + 0.38 * sin(uTime * (2.0 + vTint * 2.2) + vPhase + vS * 0.42);
  float dist = distance(uCamPos, vWorld);
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  vec3 col = tint * core * (1.05 + 0.8 * tw) * (1.0 + 0.3 * uDrama);
  col *= 1.0 - clamp(fog, 0.0, 0.94);
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

/* ---- arch arc (additive) ---- */
const ARCH_VERT = /* glsl */ `
varying vec3 vWorld;
varying vec3 vLocal;
void main() {
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vLocal = position;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const ARCH_FRAG = /* glsl */ `
precision highp float;
${PAL_GLSL}
varying vec3 vWorld;
varying vec3 vLocal;
${GLSL_NOISE}
void main() {
  vec2 q = vec2(vLocal.x, vLocal.y - 2.0);
  float ang = atan(q.y, q.x);
  float r = length(q);
  float t = uTime;
  float mainArc = 1.0 - smoothstep(0.10, 0.26, abs(r - 8.4));
  float outerArc = 1.0 - smoothstep(0.03, 0.075, abs(r - 8.85));
  float ticks = 0.55 + 0.45 * sin(ang * 22.0 - t * 2.4 + 0.6);
  float seg = pow(0.5 + 0.5 * sin(ang * 9.0 - t * 1.7), 4.0);
  vec3 tint = mix(uPalGlow, uPalWarm, 0.35 + 0.25 * sin(ang * 3.0 + 0.5));
  vec3 col = tint * mainArc * (0.9 + 0.8 * ticks) * 0.88;
  col += uPalAccent * mainArc * seg * 0.95;
  col += mix(uPalViolet, uPalGlow, 0.5) * outerArc * 0.74;
  col += mix(uPalGlow, uPalAccent, 0.4) * pow(seg, 3.0) * 0.56;
  float dist = distance(uCamPos, vWorld);
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  col *= 1.0 - clamp(fog, 0.0, 0.92);
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

/* ---- giant sector ring (opaque emissive) ---- */
const RING_VERT = /* glsl */ `
attribute float aPulse;
attribute float aSeed;
varying vec3 vLocal;
varying vec3 vWorld;
varying vec3 vN;
varying float vPulse;
varying float vSeed;
void main() {
  vec4 lp = vec4(position, 1.0);
  lp.xy *= 1.0 + aPulse * 0.018;
  vec4 wp = modelMatrix * instanceMatrix * lp;
  vWorld = wp.xyz;
  vN = normalize(mat3(instanceMatrix) * normal);
  vLocal = position;
  vPulse = aPulse;
  vSeed = aSeed;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const RING_FRAG = /* glsl */ `
precision highp float;
${PAL_GLSL}
varying vec3 vLocal;
varying vec3 vWorld;
varying vec3 vN;
varying float vPulse;
varying float vSeed;
${GLSL_NOISE}
void main() {
  float ang = atan(vLocal.y, vLocal.x);
  float r = length(vLocal.xy);
  float t = uTime;
  vec3 V = normalize(uCamPos - vWorld);
  float rim = pow(1.0 - clamp(abs(dot(normalize(vN), V)), 0.0, 1.0), 1.6);
  vec3 col;
  if (r > 23.0) {
    // gems
    col = mix(uPalAccent, uPalWarm, 0.5) * (1.25 + 0.72 * sin(t * 3.2 + ang * 14.0 + vSeed * 6.0));
  } else if (r > 21.2) {
    float a = pow(0.5 + 0.5 * sin(ang * 11.0 + t * 1.5 + vSeed * 3.0), 3.0);
    col = mix(uPalViolet * 0.80, uPalGlow * 0.95, 0.5 + 0.5 * sin(ang * 4.0 - t * 0.8)) * (0.40 + 0.90 * a);
  } else if (r > 18.8) {
    float ticks = 0.55 + 0.45 * sin(ang * 31.0 - t * 1.9 + vSeed * 4.0);
    float seg = pow(0.5 + 0.5 * sin(ang * 13.0 - t * 1.3 + vSeed * 2.0), 5.0);
    float grad = smoothstep(-20.0, 20.0, vLocal.y);
    vec3 base = mix(uPalGlow * 0.84, uPalWarm * 0.76, 0.18 + 0.55 * grad + 0.14 * sin(ang * 5.0 + vSeed * 7.0));
    col = base * (0.70 + 0.36 * ticks) + uPalAccent * seg * 0.98;
  } else {
    col = mix(uPalGlow * 0.82, uPalAccent * 0.72, 0.4 + 0.3 * sin(ang * 7.0 + t * 0.9)) * (0.60 + 0.42 * sin(ang * 19.0 - t * 2.6));
  }
  col += col * rim * 0.5;
  col = mix(col, vec3(1.45, 1.15, 0.75), clamp(vPulse, 0.0, 1.0) * 0.58) * (1.0 + vPulse * 0.8);
  float dist = distance(uCamPos, vWorld);
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  col = mix(col, uFogColor * 1.4 + uPalGlow * 0.04, clamp(fog, 0.0, 0.86));
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

/* ================================================================== geometry */

function buildRoadGeometry(track) {
  const lats = [-4.6, -4.0, -3.25, -2.4, -1.55, -0.8, 0, 0.8, 1.55, 2.4, 3.25, 4.0, 4.6];
  const step = 2;
  const rows = Math.floor((S1 - S0) / step) + 1;
  const cols = lats.length;
  const pos = new Float32Array(rows * cols * 3);
  const aLat = new Float32Array(rows * cols);
  const aS = new Float32Array(rows * cols);
  const f = track.frame(0, {});
  let vi = 0;
  for (let r = 0; r < rows; r++) {
    const s = S0 + r * step;
    track.frame(s, f);
    for (let c = 0; c < cols; c++) {
      const lat = lats[c];
      const crown = 0.055 * (1 - (lat / 4.6) * (lat / 4.6));
      pos[vi * 3] = f.p.x + f.R.x * lat;
      pos[vi * 3 + 1] = f.p.y + crown;
      pos[vi * 3 + 2] = f.p.z + f.R.z * lat;
      aLat[vi] = lat;
      aS[vi] = s;
      vi++;
    }
  }
  const idx = new Uint32Array((rows - 1) * (cols - 1) * 6);
  let ii = 0;
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = (r + 1) * cols + c;
      const c2 = r * cols + c + 1;
      const d = (r + 1) * cols + c + 1;
      idx[ii++] = a; idx[ii++] = b; idx[ii++] = c2;
      idx[ii++] = c2; idx[ii++] = b; idx[ii++] = d;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aLat', new THREE.BufferAttribute(aLat, 1));
  geo.setAttribute('aS', new THREE.BufferAttribute(aS, 1));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 1200), 1600);
  return geo;
}

function buildTrimGeometry(track) {
  const sideProfile = [
    [4.60, 0.00, 1],
    [4.62, 0.09, 1],
    [4.78, 0.09, 4],
    [4.80, -0.05, 4],
    [4.92, -0.05, 4],
    [4.92, 0.11, 4],
    [4.98, 0.11, 2],
    [5.14, 0.11, 2],
    [5.16, 0.11, 4],
    [5.18, -0.42, 4],
    [5.44, -0.80, 3],
    [5.78, -1.22, 3]
  ];
  const bellyProfile = [
    [-5.78, -1.22, 5],
    [-4.80, -1.14, 5],
    [-3.40, -1.48, 5],
    [-2.00, -1.98, 5],
    [-0.70, -2.34, 5],
    [0.00, -2.46, 6],
    [0.70, -2.34, 5],
    [2.00, -1.98, 5],
    [3.40, -1.48, 5],
    [4.80, -1.14, 5],
    [5.78, -1.22, 5]
  ];
  const strips = [];
  for (const sgn of [1, -1]) {
    for (let j = 0; j < sideProfile.length - 1; j++) {
      const a = sideProfile[j];
      const b = sideProfile[j + 1];
      strips.push({
        a: { lat: a[0] * sgn, y: a[1] },
        b: { lat: b[0] * sgn, y: b[1] },
        kind: a[2]
      });
    }
  }
  for (let j = 0; j < bellyProfile.length - 1; j++) {
    const a = bellyProfile[j];
    const b = bellyProfile[j + 1];
    strips.push({
      a: { lat: a[0], y: a[1] },
      b: { lat: b[0], y: b[1] },
      kind: a[2]
    });
  }

  const step = 4;
  const rows = Math.floor((S1 - S0) / step) + 1;
  // precompute frames
  const fx = new Float32Array(rows * 6);
  const f = track.frame(0, {});
  for (let r = 0; r < rows; r++) {
    track.frame(S0 + r * step, f);
    fx[r * 6] = f.p.x;
    fx[r * 6 + 1] = f.p.y;
    fx[r * 6 + 2] = f.p.z;
    fx[r * 6 + 3] = f.R.x;
    fx[r * 6 + 4] = f.R.z;
  }
  const perStrip = rows * 2;
  const vTotal = strips.length * perStrip;
  const pos = new Float32Array(vTotal * 3);
  const aLat = new Float32Array(vTotal);
  const aS = new Float32Array(vTotal);
  const aKind = new Float32Array(vTotal);
  const idx = new Uint32Array(strips.length * (rows - 1) * 6);
  let vBase = 0;
  let iBase = 0;
  for (const st of strips) {
    const { a, b, kind } = st;
    for (let r = 0; r < rows; r++) {
      const s = S0 + r * step;
      const px = fx[r * 6], py = fx[r * 6 + 1], pz = fx[r * 6 + 2], rx = fx[r * 6 + 3], rz = fx[r * 6 + 4];
      const v0 = vBase + r * 2;
      pos[v0 * 3] = px + rx * a.lat;
      pos[v0 * 3 + 1] = py + a.y;
      pos[v0 * 3 + 2] = pz + rz * a.lat;
      aLat[v0] = a.lat; aS[v0] = s; aKind[v0] = kind;
      pos[(v0 + 1) * 3] = px + rx * b.lat;
      pos[(v0 + 1) * 3 + 1] = py + b.y;
      pos[(v0 + 1) * 3 + 2] = pz + rz * b.lat;
      aLat[v0 + 1] = b.lat; aS[v0 + 1] = s; aKind[v0 + 1] = kind;
    }
    for (let r = 0; r < rows - 1; r++) {
      const v0 = vBase + r * 2;
      const v1 = v0 + 1;
      const v2 = v0 + 2;
      const v3 = v0 + 3;
      idx[iBase++] = v0; idx[iBase++] = v2; idx[iBase++] = v1;
      idx[iBase++] = v1; idx[iBase++] = v2; idx[iBase++] = v3;
    }
    vBase += perStrip;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aLat', new THREE.BufferAttribute(aLat, 1));
  geo.setAttribute('aS', new THREE.BufferAttribute(aS, 1));
  geo.setAttribute('aKind', new THREE.BufferAttribute(aKind, 1));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 1200), 1800);
  return geo;
}

function buildGiantRingGeo() {
  const parts = [];
  parts.push(new THREE.TorusGeometry(20, 0.62, 10, 128).toNonIndexed());
  parts.push(new THREE.TorusGeometry(22.4, 0.16, 6, 96).toNonIndexed());
  parts.push(new THREE.TorusGeometry(18.2, 0.09, 5, 96).toNonIndexed());
  const gem = new THREE.OctahedronGeometry(0.42, 0);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.19;
    const g = gem.clone();
    g.translate(Math.cos(a) * 23.8, Math.sin(a) * 23.8, 0);
    parts.push(g);
  }
  gem.dispose();
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged;
}

function buildArchGeo() {
  const parts = [];
  const main = new THREE.TorusGeometry(8.4, 0.19, 7, 64, Math.PI).toNonIndexed();
  main.translate(0, 2.0, 0);
  parts.push(main);
  const outer = new THREE.TorusGeometry(8.85, 0.055, 5, 64, Math.PI).toNonIndexed();
  outer.translate(0, 2.0, 0);
  parts.push(outer);
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged;
}

/* ================================================================== factory */

export function createRoad({ THREE, shared, track }) {
  const U = shared.U;
  const group = new THREE.Group();
  group.name = 'world-road';
  const disposables = [];
  const track_ = (g) => { disposables.push(g); return g; };

  /* ---- road ---- */
  const roadGeo = track_(buildRoadGeometry(track));
  const roadMat = track_(new THREE.ShaderMaterial({
    uniforms: { ...palUniforms(U), uRuneTex: { value: null } },
    vertexShader: ROAD_VERT,
    fragmentShader: ROAD_FRAG,
    side: THREE.DoubleSide,
    fog: false
  }));
  const road = new THREE.Mesh(roadGeo, roadMat);
  road.frustumCulled = false;
  road.name = 'star-causeway';
  group.add(road);

  /* ---- trim / rails / keel ---- */
  const trimGeo = track_(buildTrimGeometry(track));
  const trimMat = track_(new THREE.ShaderMaterial({
    uniforms: palUniforms(U),
    vertexShader: TRIM_VERT,
    fragmentShader: TRIM_FRAG,
    side: THREE.DoubleSide,
    fog: false
  }));
  const trim = new THREE.Mesh(trimGeo, trimMat);
  trim.frustumCulled = false;
  trim.name = 'causeway-rails';
  group.add(trim);

  const basis = { px: 0, py: 0, pz: 0, rx: 0, ry: 0, rz: 0, ux: 0, uy: 0, uz: 0, tx: 0, ty: 0, tz: 0 };
  const _m = new THREE.Matrix4();
  const _p = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _s = new THREE.Vector3();
  const rnd = mrandom(0x51a7c0de);

  /* ---- edge lamps ---- */
  {
    const mats = [];
    const phase = [];
    const tint = [];
    const sArr = [];
    for (let s = -36; s <= 2528; s += 7) {
      basisAt(track, s, 0, 0.34, basis);
      for (const sgn of [-1, 1]) {
        const lat = 5.19 * sgn;
        // re-evaluate at lateral offset
        basisAt(track, s, lat, 0.34, basis);
        const sc = 0.75 + rnd() * 0.7;
        _m.compose(_p.set(basis.px, basis.py, basis.pz), _q.identity(), _s.set(sc, sc * (1.0 + rnd() * 0.4), sc));
        mats.push(_m.clone());
        phase.push(rnd() * 6.28);
        const isGold = ((Math.round(s / 7) + (sgn > 0 ? 0 : 1)) & 1) === 0;
        tint.push(isGold ? 0.92 : 0.06);
        sArr.push(s);
      }
    }
    const geo = track_(new THREE.OctahedronGeometry(0.135, 0));
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(new Float32Array(phase), 1));
    geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(tint), 1));
    geo.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(sArr), 1));
    const mat = track_(new THREE.ShaderMaterial({
      uniforms: palUniforms(U),
      vertexShader: LAMP_VERT,
      fragmentShader: LAMP_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      fog: false
    }));
    const mesh = new THREE.InstancedMesh(geo, mat, mats.length);
    for (let i = 0; i < mats.length; i++) mesh.setMatrixAt(i, mats[i]);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    mesh.name = 'edge-lamps';
    group.add(mesh);
  }

  /* ---- support pillars + base halos ---- */
  const pillarInstances = [];
  {
    for (let s = -20; s <= 2530; s += 44) {
      const f = track.frame(s, {});
      const topY = f.p.y - 2.25;
      if (topY <= 0.4) continue;
      pillarInstances.push({ x: f.p.x, z: f.p.z, h: topY });
    }
    const mats = [];
    for (const p of pillarInstances) {
      _m.compose(_p.set(p.x, 0, p.z), _q.identity(), _s.set(1.0 + rnd() * 0.35, p.h, 1.0 + rnd() * 0.35));
      mats.push(_m.clone());
    }
    const geo = track_(new THREE.CylinderGeometry(0.42, 0.78, 1, 10, 1, true));
    geo.translate(0, 0.5, 0);
    geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(mats.map((_, i) => (i % 3 === 0 ? 0.9 : 0.1))), 1));
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(new Float32Array(mats.map((_, i) => i * 1.37)), 1));
    const mat = track_(new THREE.ShaderMaterial({
      uniforms: palUniforms(U),
      vertexShader: BEAM_VERT,
      fragmentShader: BEAM_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      fog: false
    }));
    const mesh = new THREE.InstancedMesh(geo, mat, mats.length);
    for (let i = 0; i < mats.length; i++) mesh.setMatrixAt(i, mats[i]);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    mesh.name = 'support-pillars';
    group.add(mesh);
  }

  /* ---- sea halos (pillar bases + giant ring pools + horizon) ---- */
  {
    const mats = [];
    const tint = [];
    const phase = [];
    const addHalo = (x, y, z, size, ti, ph) => {
      _q.setFromEuler(_e.set(-Math.PI / 2, 0, 0));
      _m.compose(_p.set(x, y, z), _q, _s.set(size, size, 1));
      mats.push(_m.clone());
      tint.push(ti);
      phase.push(ph);
    };
    for (const p of pillarInstances) addHalo(p.x, 0.06, p.z, 7.5 + rnd() * 2.5, rnd() * 0.35, rnd() * 6.28);
    for (const rs of RING_S) {
      const f = track.frame(rs, {});
      addHalo(f.p.x, 0.07, f.p.z, 52, 0.25, rs * 0.01);
      addHalo(f.p.x, 0.08, f.p.z, 30, 0.85, rs * 0.013);
    }
    const geo = track_(new THREE.PlaneGeometry(1, 1));
    geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(tint), 1));
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(new Float32Array(phase), 1));
    const mat = track_(new THREE.ShaderMaterial({
      uniforms: palUniforms(U),
      vertexShader: HALO_VERT,
      fragmentShader: HALO_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      fog: false
    }));
    const mesh = new THREE.InstancedMesh(geo, mat, mats.length);
    for (let i = 0; i < mats.length; i++) mesh.setMatrixAt(i, mats[i]);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    mesh.name = 'sea-halos';
    group.add(mesh);
  }

  /* ---- floating crystals ---- */
  {
    const mats = [];
    const phase = [];
    const tint = [];
    const spin = [];
    let s = -56;
    let k = 0;
    while (s < 2540) {
      const f = track.frame(s, basis);
      const side = k % 2 === 0 ? 1 : -1;
      const near = rnd() < 0.3;
      const lat = side * (near ? 7.4 + rnd() * 2.4 : 9.5 + rnd() * 22);
      const y = f.p.y + (near ? 0.9 + rnd() * 2.6 : 1.4 + rnd() * 11.5);
      const sx = 0.24 + rnd() * 0.6;
      const sy = 0.7 + rnd() * 1.65;
      const x = f.p.x + f.R.x * lat;
      const z = f.p.z + f.R.z * lat;
      _q.setFromEuler(_e.set((rnd() - 0.5) * 0.7, rnd() * 6.28, (rnd() - 0.5) * 0.7));
      _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sx));
      mats.push(_m.clone());
      phase.push(rnd() * 6.28);
      tint.push(rnd());
      spin.push((rnd() < 0.5 ? -1 : 1) * (0.1 + rnd() * 0.42));
      s += 13 + rnd() * 9;
      k++;
    }
    const geo = track_(new THREE.OctahedronGeometry(1, 0));
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(new Float32Array(phase), 1));
    geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(tint), 1));
    geo.setAttribute('aSpin', new THREE.InstancedBufferAttribute(new Float32Array(spin), 1));
    const mat = track_(new THREE.ShaderMaterial({
      uniforms: palUniforms(U),
      vertexShader: CRYSTAL_VERT,
      fragmentShader: CRYSTAL_FRAG,
      fog: false
    }));
    const mesh = new THREE.InstancedMesh(geo, mat, mats.length);
    for (let i = 0; i < mats.length; i++) mesh.setMatrixAt(i, mats[i]);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.name = 'floating-crystals';
    group.add(mesh);
  }

  /* ---- monoliths + arch pylons ---- */
  {
    const mats = [];
    const tint = [];
    const phase = [];
    const addMono = (x, z, h, sxz, ti) => {
      _q.setFromEuler(_e.set(0, rnd() * 6.28, 0));
      _m.compose(_p.set(x, -0.4, z), _q, _s.set(sxz, h + 0.4, sxz));
      mats.push(_m.clone());
      tint.push(ti);
      phase.push(rnd() * 6.28);
    };
    let s = -24;
    let k = 0;
    while (s < 2530) {
      const nearRing = RING_S.some((rs) => Math.abs(s - rs) < 16);
      const nearArch = ARCH_S.some((as) => Math.abs(s - as) < 7);
      if (!nearArch) {
        const f = track.frame(s, basis);
        const side = k % 2 === 0 ? 1 : -1;
        const lat = side * (nearRing ? 27 + rnd() * 14 : 15 + rnd() * 24);
        const h = 4.5 + rnd() * 13;
        addMono(f.p.x + f.R.x * lat, f.p.z + f.R.z * lat, h, 0.75 + rnd() * 1.0, rnd() < 0.35 ? 0.9 : rnd() * 0.3);
        k++;
      }
      s += 30 + rnd() * 12;
    }
    for (const as of ARCH_S) {
      basisAt(track, as, 0, 0, basis);
      for (const sgn of [-1, 1]) {
        const lat = 8.4 * sgn;
        const px = basis.px + basis.rx * lat;
        const pz = basis.pz + basis.rz * lat;
        // top of pylon should meet the arch spring point at road y + 2.0
        let topY = basis.py + 2.0;
        _q.setFromEuler(_e.set(0, 0, 0));
        _m.compose(_p.set(px, -0.4, pz), _q, _s.set(1.35, topY + 0.4 + 0.25, 1.35));
        mats.push(_m.clone());
        tint.push(0.85);
        phase.push(rnd() * 6.28);
      }
    }
    const geo = track_(new THREE.CylinderGeometry(0.55, 1.02, 1, 6, 1, false));
    geo.translate(0, 0.5, 0);
    geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(tint), 1));
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(new Float32Array(phase), 1));
    const mat = track_(new THREE.ShaderMaterial({
      uniforms: palUniforms(U),
      vertexShader: MONO_VERT,
      fragmentShader: MONO_FRAG,
      fog: false
    }));
    const mesh = new THREE.InstancedMesh(geo, mat, mats.length);
    for (let i = 0; i < mats.length; i++) mesh.setMatrixAt(i, mats[i]);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.name = 'monoliths';
    group.add(mesh);
  }

  /* ---- floating islands ---- */
  {
    const geo = track_(new THREE.SphereGeometry(1, 13, 8));
    {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const n = Math.sin(x * 5.1 + z * 3.7) * 0.5 + Math.sin(y * 6.3 + x * 2.2) * 0.5;
        const k = 1 + n * 0.16;
        p.setXYZ(i, x * k, y * (y < 0 ? 0.72 : 0.92) + n * 0.06, z * k);
      }
      geo.computeVertexNormals();
    }
    const mats = [];
    const tint = [];
    let s = 60;
    let k = 0;
    while (s < 2520) {
      const f = track.frame(s, {});
      const side = k % 2 === 0 ? 1 : -1;
      const near = k % 5 === 2;
      const lat = side * (near ? 30 + rnd() * 12 : 42 + rnd() * 78);
      const y = near ? 12 + rnd() * 6 : 17 + rnd() * 24;
      const sx = near ? 5.5 + rnd() * 3 : 7 + rnd() * 10;
      const sy = near ? 2.4 + rnd() * 1.6 : 3.2 + rnd() * 4.5;
      _q.setFromEuler(_e.set(0, rnd() * 6.28, (rnd() - 0.5) * 0.12));
      _m.compose(_p.set(f.p.x + f.R.x * lat, y, f.p.z + f.R.z * lat), _q, _s.set(sx, sy, sx * (0.8 + rnd() * 0.4)));
      mats.push(_m.clone());
      tint.push(rnd());
      s += 112 + rnd() * 46;
      k++;
    }
    geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(tint), 1));
    const mat = track_(new THREE.ShaderMaterial({
      uniforms: palUniforms(U),
      vertexShader: ISLAND_VERT,
      fragmentShader: ISLAND_FRAG,
      fog: false
    }));
    const mesh = new THREE.InstancedMesh(geo, mat, mats.length);
    for (let i = 0; i < mats.length; i++) mesh.setMatrixAt(i, mats[i]);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.name = 'floating-islands';
    group.add(mesh);
  }

  /* ---- arches ---- */
  {
    const geo = track_(buildArchGeo());
    const mats = [];
    for (const as of ARCH_S) {
      basisAt(track, as, 0, 0, basis);
      setFrameMatrix(_m, basis);
      mats.push(_m.clone());
    }
    const mat = track_(new THREE.ShaderMaterial({
      uniforms: palUniforms(U),
      vertexShader: ARCH_VERT,
      fragmentShader: ARCH_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      fog: false
    }));
    const mesh = new THREE.InstancedMesh(geo, mat, mats.length);
    for (let i = 0; i < mats.length; i++) mesh.setMatrixAt(i, mats[i]);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.renderOrder = 6;
    mesh.name = 'arches';
    group.add(mesh);
  }

  /* ---- giant sector rings ---- */
  const ringPulses = new Float32Array(RING_S.length);
  const ringArmed = new Uint8Array(RING_S.length).fill(1);
  let ringAttr, ringMesh;
  {
    const geo = track_(buildGiantRingGeo());
    const mats = [];
    const seeds = [];
    for (let i = 0; i < RING_S.length; i++) {
      basisAt(track, RING_S[i], 0, GATE_UP, basis);
      setFrameMatrix(_m, basis);
      mats.push(_m.clone());
      seeds.push(i * 1.73 + 0.4);
    }
    ringAttr = new THREE.InstancedBufferAttribute(new Float32Array(RING_S.length), 1);
    geo.setAttribute('aPulse', ringAttr);
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(seeds), 1));
    const mat = track_(new THREE.ShaderMaterial({
      uniforms: palUniforms(U),
      vertexShader: RING_VERT,
      fragmentShader: RING_FRAG,
      side: THREE.DoubleSide,
      fog: false
    }));
    ringMesh = new THREE.InstancedMesh(geo, mat, mats.length);
    for (let i = 0; i < mats.length; i++) ringMesh.setMatrixAt(i, mats[i]);
    ringMesh.instanceMatrix.needsUpdate = true;
    ringMesh.frustumCulled = false;
    ringMesh.name = 'giant-sector-rings';
    group.add(ringMesh);
  }

  /* ---- horizon light pillars ---- */
  {
    const mats = [];
    const tint = [];
    const phase = [];
    let s = 40;
    let k = 0;
    while (s < 2520) {
      const f = track.frame(s, {});
      const side = k % 2 === 0 ? 1 : -1;
      const lat = side * (58 + rnd() * 78);
      const h = 30 + rnd() * 56;
      const rad = 0.9 + rnd() * 1.8;
      _m.compose(
        _p.set(f.p.x + f.R.x * lat, 0, f.p.z + f.R.z * lat),
        _q.identity(),
        _s.set(rad, h, rad)
      );
      mats.push(_m.clone());
      tint.push(k % 4 === 0 ? 0.95 : rnd() * 0.5);
      phase.push(rnd() * 6.28);
      s += 95 + rnd() * 70;
      k++;
    }
    const geo = track_(new THREE.CylinderGeometry(0.65, 1.05, 1, 8, 1, true));
    geo.translate(0, 0.5, 0);
    geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(tint), 1));
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(new Float32Array(phase), 1));
    const mat = track_(new THREE.ShaderMaterial({
      uniforms: palUniforms(U),
      vertexShader: BEAM_VERT,
      fragmentShader: BEAM_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      fog: false
    }));
    const mesh = new THREE.InstancedMesh(geo, mat, mats.length);
    for (let i = 0; i < mats.length; i++) mesh.setMatrixAt(i, mats[i]);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    mesh.name = 'horizon-beams';
    group.add(mesh);
  }

  let ringAttrDirty = false;

  function update(dt, playerS) {
    // auto-pulse giant rings as the rider crosses sector boundaries
    let touched = false;
    for (let i = 0; i < RING_S.length; i++) {
      const d = Math.abs(playerS - RING_S[i]);
      if (ringArmed[i] && d < 4.5) {
        ringArmed[i] = 0;
        ringPulses[i] = 1;
        touched = true;
      } else if (!ringArmed[i] && d > 14) {
        ringArmed[i] = 1;
      }
      if (ringPulses[i] > 0.0005) {
        ringPulses[i] *= Math.exp(-dt * 1.6);
        if (ringPulses[i] < 0.0005) ringPulses[i] = 0;
        touched = true;
      }
    }
    if (touched) {
      const arr = ringAttr.array;
      for (let i = 0; i < RING_S.length; i++) arr[i] = ringPulses[i];
      ringAttr.needsUpdate = true;
    }
  }

  function setRuneTexture(tex) {
    roadMat.uniforms.uRuneTex.value = tex;
  }

  function dispose() {
    for (const d of disposables) d.dispose && d.dispose();
    group.clear();
  }

  return {
    group,
    update,
    setRuneTexture,
    dispose,
    landmarks: {
      ringS: RING_S.slice(),
      ringRadius: RING_RADIUS,
      archS: ARCH_S.slice(),
      archRadius: 8.4
    }
  };
}
