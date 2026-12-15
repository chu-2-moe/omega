/* OMEGA v2.1 「幻想狂咲」 — star tunnels, sky/wall/ceiling rings and dreamy tunnel FX.
 *
 * Owned by world-3d. Integrated from world.js only (root never imports this file
 * directly):
 *   createTunnelWorld({ THREE, shared, track, course, quality }) → {
 *     group, update(dt, t, state, camPos, playerPos, playerS, mode, boostVis),
 *     triggerRing(i), resetRings(), ringCenter(i, out), ringColor(i),
 *     hasRing(i), getRingState(i), setQuality(q), dispose()
 *   }
 *
 * Geometry is derived from the *shared* ride surface (`track.surface(s, lat)`
 * / `track.surfacePoint(s, lat, h)`), so the tunnel wall IS the surface the rider
 * climbs: outer lanes curl up a 2.6 m arc (TUNNEL_MAX_ANGLE ≈ 165°) and the crown
 * bridges the two arc tops over the centre corridor. Everything is merged or
 * instanced: +8 draw calls total (vault, portal veils, pads, tunnel dust, wall
 * trail sparks, ring body, ring halo, ring orbit dust).
 *
 * Three art themes keyed by track tunnel id (M4 brief):
 *   tide   (潮汐星隧) — blue-violet tide climbing the walls, foam & bubble swirls
 *   aurora (极光回廊) — breathing aurora drapes hanging from the vault, tilted by lean
 *   mirror (镜海天穹) — inverted mirror sea; the crown mirrors another star bridge
 *                        and a rose tail-light follows the rider across the ceiling
 */
import * as THREE from 'three';
import { PAL_GLSL, GLSL_NOISE, palUniforms } from './world-shaders.js';
import { TUNNELS as TRACK_TUNNELS, TUNNEL_FLAT, TUNNEL_R, TUNNEL_MAX_ANGLE, TUNNEL_RAMP } from './track.js';

const TAU = Math.PI * 2;

/* Cross-section constants derived from the shared surface contract. */
const FLAT = TUNNEL_FLAT;
const LAT_TOP = 3.5;
const R_ARC = TUNNEL_R;
const A_MAX = TUNNEL_MAX_ANGLE;
const RAMP = TUNNEL_RAMP;
const WALL_OFF = -0.02; // wall mesh sits 2 cm "under" the true ride surface
const END_LAT = FLAT + R_ARC * Math.sin(A_MAX);
const END_Y = R_ARC * (1 - Math.cos(A_MAX));
const CROWN_LAT = END_LAT - WALL_OFF * Math.sin(A_MAX);
const CROWN_Y0 = END_Y + WALL_OFF * Math.cos(A_MAX);
const CROWN_RISE = 0.76;
const RING_R = 1.34;
const HALO_HALF = 2.2;
const DUST_PER_RING = 4;
const TUNNEL_DUST = 44; // per tunnel
const TRAIL_MAX = 120;

const RING_KIND = { air: 0, wall: 1, ceil: 2 };
const RING_COLOR = { air: 0xffd27a, wall: 0x7ff6e4, ceil: 0xff6fd0 };

function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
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

/** Map a tunnel zone to its art theme: 0 tide, 1 aurora, 2 mirror. */
function themeOf(zone, fallbackIndex) {
  const id = String((zone && zone.id) || '').toLowerCase();
  if (id.indexOf('tide') >= 0) return 0;
  if (id.indexOf('aurora') >= 0) return 1;
  if (id.indexOf('mirror') >= 0) return 2;
  return fallbackIndex % 3;
}

/* ================================================================== shaders */

const VAULT_VERT = /* glsl */ `
attribute vec3 aN;
attribute float aS;
attribute float aU;
attribute float aSide;
attribute float aKind;
attribute float aTun;
attribute float aRamp;
varying vec3 vWorld;
varying vec3 vN;
varying float vS;
varying float vU;
varying float vSide;
varying float vKind;
varying float vTun;
varying float vRamp;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vN = aN;
  vS = aS;
  vU = aU;
  vSide = aSide;
  vKind = aKind;
  vTun = aTun;
  vRamp = aRamp;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const VAULT_FRAG = /* glsl */ `
precision highp float;
${PAL_GLSL}
uniform float uFlow;
uniform float uTilt;
uniform float uPlayerS;
uniform float uPlayerU;
varying vec3 vWorld;
varying vec3 vN;
varying float vS;
varying float vU;
varying float vSide;
varying float vKind;
varying float vTun;
varying float vRamp;
${GLSL_NOISE}

void main() {
  vec3 V = normalize(uCamPos - vWorld);
  vec3 N = normalize(vN);
  float face = dot(N, V);
  float inside = smoothstep(-0.06, 0.14, face);
  float fres = pow(1.0 - clamp(abs(face), 0.0, 1.0), 3.0);
  float t = uTime;
  float s = vS;
  float u = vU;
  float side = vSide;
  float kind = vKind;
  float tun = vTun;
  float dist = distance(uCamPos, vWorld);
  float sp = 11.0 + 15.0 * uFlow;

  // ---- cosmic glass base
  float n1 = fbm(vec2(s * 0.18, u * 3.4 + side * 1.9 + kind * 6.0) + vec2(-t * 0.02, 0.0));
  float n2 = fbm(vec2(s * 0.42 + 7.0, u * 6.2 + side * 2.7) + vec2(-t * 0.045, 1.3));
  vec3 base = mix(uPalTop * 0.50, uPalMid * 0.68, 0.25 + 0.75 * n1);
  base = mix(base, uPalHorizon * 0.30, smoothstep(0.5, 0.95, n2) * 0.28);
  vec3 col = base * (0.62 + 0.38 * n1);
  col += uPalGlow * 0.014 * n2;

  // ---- per-tunnel theme overlay
  if (tun < 0.5) {
    // TIDE — blue-violet water climbing the walls, caustics, foam and bubbles
    float tideH = 0.40 + 0.17 * sin(s * 0.10 - t * 0.8 + side * 0.8) + 0.09 * sin(s * 0.27 + t * 1.2 + kind * 1.3);
    float tide = smoothstep(0.20, 0.0, abs(u - tideH));
    float below = smoothstep(tideH + 0.16, tideH - 0.06, u);
    float caust = 0.5 + 0.5 * sin(s * 0.9 + u * 15.0 - t * 2.2 + sin(s * 0.35 + t * 0.4) * 2.5);
    float caust2 = 0.5 + 0.5 * sin(s * 1.7 - u * 9.0 - t * 3.1 + n2 * 5.0);
    vec3 water = mix(vec3(0.08, 0.28, 0.95), uPalViolet, 0.42) + uPalGlow * 0.32;
    col += water * (tide * 0.19 + below * 0.17) * (0.42 + 0.58 * caust * (0.6 + 0.4 * caust2)) * (0.72 + 0.5 * uDrama);
    col += water * 0.075 * smoothstep(tideH + 0.55, tideH + 0.04, u) * (0.45 + 0.55 * caust);
    float sw = 0.5 + 0.5 * sin(s * 0.7 + u * 26.0 - t * 2.6 + side * 2.0);
    float foam = pow(sw, 9.0) * smoothstep(0.26, 0.0, abs(u - tideH));
    col += mix(uPalGlow, uPalAccent, 0.6) * foam * 0.24;
    vec2 bq = vec2(s * 0.8, u * 8.0 + side * 3.0);
    vec2 bi = floor(bq);
    vec2 bf = fract(bq) - 0.5;
    vec2 bj = (hash22(bi + 2.3) - 0.5) * 0.6;
    float br = length((bf - bj) * vec2(0.8, 1.0));
    float bub = smoothstep(0.16, 0.09, br) * (0.45 + 0.55 * sin(t * 2.0 + bi.x * 3.0)) * step(0.52, hash21(bi + 5.1));
    col += mix(uPalGlow, vec3(0.8, 0.9, 1.0), 0.5) * bub * (0.18 + 0.16 * below);
  } else if (tun < 1.5) {
    // AURORA — breathing drapes hanging from the vault, sheared by the bike lean
    float vv = kind > 0.5 ? abs(u - 0.5) * 2.0 : (1.0 - u);
    float ss = s + uTilt * (kind > 0.5 ? (u - 0.5) : (u - 0.35)) * 2.6;
    float hang = 0.46 + 0.26 * sin(ss * 0.17 + side * 1.4 + 0.6) + 0.12 * sin(ss * 0.41 + 2.2 + kind * 1.7);
    float drape = smoothstep(hang, hang * 0.25, vv + 0.02);
    float breathe = 0.62 + 0.38 * sin(t * (1.0 + 0.25 * sin(s * 0.08)) + ss * 0.06 + side);
    float rayA = 0.5 + 0.5 * sin(ss * 2.7 + fbm(vec2(ss * 0.55, vv * 4.0 + t * 0.12)) * 8.0 + t * 0.5);
    float rayB = 0.5 + 0.5 * sin(ss * 6.1 - t * 0.9 + vv * 6.0);
    float cur = drape * (0.35 + 0.65 * smoothstep(0.3, 0.92, rayA * 0.6 + rayB * 0.4));
    vec3 ac = mix(uPalGlow, uPalViolet, 0.38 + 0.25 * sin(ss * 0.13 + side));
    ac = mix(ac, uPalRose, 0.36 * smoothstep(0.4, 1.0, rayB));
    col += ac * cur * breathe * (0.30 + 0.22 * uDrama);
    float hang2 = 0.30 + 0.20 * sin(ss * 0.29 + 2.8 + side * 0.7);
    col += mix(uPalRose, uPalViolet, 0.5) * smoothstep(hang2, hang2 * 0.2, vv) * 0.085 * (0.5 + 0.5 * sin(ss * 3.4 + t * 0.8));
    col += uPalGlow * exp(-pow(u / 0.24, 2.0)) * 0.10;
    col += mix(uPalViolet, uPalGlow, 0.5) * exp(-(1.0 - u) * 5.0) * 0.055;
  } else {
    // MIRROR — inverted mirror sea: glossy dark vault, mirrored bridge & tail-light
    float refl = 0.5 + 0.5 * sin(s * 0.6 + t * 0.9 + n1 * 5.0);
    col += mix(uPalHorizon * 0.6, uPalGlow * 0.35, 0.5) * refl * 0.09;
    vec2 sq = vec2(s * 0.7, u * 7.0 + side * 4.0 + kind * 9.0);
    vec2 si = floor(sq);
    vec2 sf = fract(sq) - 0.5;
    vec2 sj = (hash22(si + 8.3 + tun * 3.0) - 0.5) * 0.62;
    float rstar = smoothstep(0.12, 0.0, length(sf - sj)) * step(0.62, hash21(si + 4.4)) * (0.55 + 0.45 * sin(t * 2.2 + hash21(si) * 19.0));
    col += mix(uPalGlow, uPalAccent, hash21(si + 1.3)) * rstar * 0.55;
    if (kind > 0.5) {
      float bu = (u - 0.5) / 0.36;
      float au = abs(bu);
      float onBridge = 1.0 - smoothstep(0.86, 1.02, au);
      float rail = exp(-pow((au - 0.82) / 0.055, 2.0));
      float lane = exp(-pow((au - 0.46) / 0.035, 2.0));
      float river = exp(-pow(bu / 0.28, 2.0)) * (0.4 + 0.6 * n2);
      float dash = 0.5 + 0.5 * sin(s * 1.7 - t * (6.0 + 6.0 * uFlow));
      col = mix(col, uPalTop * 0.85 + uPalMid * 0.95, onBridge * 0.74);
      col += mix(uPalWarm, uPalAccent, 0.5) * rail * (1.0 + 0.35 * dash) * 0.50;
      col += uPalGlow * lane * (0.7 + 0.4 * sin(s * 1.3 - t * 5.0)) * 0.32;
      col += mix(uPalGlow, uPalAccent, 0.5) * river * 0.22 * (0.6 + 0.4 * dash);
      float gd = abs(fract(s / 4.6) - 0.5);
      float glyph = smoothstep(0.24, 0.06, abs(au - 0.22)) * smoothstep(0.30, 0.12, gd);
      col += uPalAccent * glyph * 0.32;
      // reflected tail-light on the ceiling ("抬头就能看见自己的尾灯")
      float dS = s - uPlayerS;
      float dU = u - uPlayerU;
      float tOn = smoothstep(16.0, 6.0, abs(uPlayerS - 72.0) + 1.0) * step(-50.0, uPlayerS);
      float tl = exp(-(dS * dS) / 1.5 - (dU * dU) / 0.011);
      vec3 tlCol = mix(uPalRose, vec3(1.0, 0.42, 0.30), 0.35) + uPalAccent * 0.2;
      col += tlCol * tl * 1.25 * tOn;
      float trailT = exp(-max(-dS, 0.0) * 0.55) * step(dS, 0.8) * exp(-(dU * dU) / 0.02);
      col += tlCol * trailT * 0.38 * tOn;
    } else {
      float streak = pow(0.5 + 0.5 * sin(u * 24.0 + s * 0.7 + t * 1.1 + side * 2.0), 8.0);
      col += mix(uPalGlow, uPalAccent, 0.5) * streak * exp(-u * 2.2) * 0.10;
      col += mix(uPalWarm, uPalAccent, 0.5) * exp(-pow((u - 0.98) / 0.06, 2.0)) * 0.12;
    }
  }

  // ---- soft glass fills so the wall never reads as a black band at grazing angles
  float seam0 = exp(-u * 7.0);
  float seam1 = exp(-(1.0 - u) * 6.5);
  col += (uPalGlow * 0.6 + uPalHorizon * 0.9) * seam0 * 0.07;
  col += (uPalGlow * 0.5 + uPalViolet * 0.7) * seam1 * 0.055;
  col += mix(uPalHorizon * 1.5, uPalGlow * 0.5, 0.4) * (0.45 + 0.55 * n1) * 0.03;

  // ---- luminous ramp: the lower wall strip (u 0..0.3) that connects the corridor
  //      to the ride wall; gives wall/ceiling views a readable "ground" instead of a dark trench.
  float lowBand = smoothstep(0.34, 0.02, u) * (1.0 - kind);
  col += mix(uPalGlow, uPalAccent, 0.35) * lowBand * 0.075 * (0.55 + 0.45 * sin(s * 0.9 - t * sp * 0.55 + u * 16.0));
  float rcell = floor(s / 4.0);
  float rdot = smoothstep(0.15, 0.03, abs(fract(s / 4.0) - 0.5));
  col += mix(uPalAccent, uPalGlow, hash11(rcell * 2.7 + side)) * rdot
       * (exp(-pow((u - 0.065) / 0.022, 2.0)) + exp(-pow((u - 0.23) / 0.022, 2.0))) * 0.55;

  // ---- neon rails (wall + crown) — the "贴墙霓虹导轨"
  float pulse = 0.62 + 0.38 * sin(s * 1.3 - t * sp * 0.75 + side * 1.7 + tun * 1.1);
  if (kind < 0.5) {
    float e0 = exp(-pow(u / 0.022, 2.0));
    float e1 = exp(-pow((u - 0.10) / 0.014, 2.0));
    float e2 = exp(-pow((u - 0.52) / 0.012, 2.0));
    float e3 = exp(-pow((u - 0.985) / 0.014, 2.0));
    col += mix(uPalGlow, uPalAccent, 0.35) * e0 * 0.22 * pulse;
    col += uPalAccent * e1 * 0.30 * (0.55 + 0.45 * sin(s * 2.1 - t * sp * 1.0 + 1.0));
    col += uPalGlow * e2 * 0.26 * (0.55 + 0.45 * sin(s * 1.7 - t * sp * 0.85 + 2.0));
    col += mix(uPalWarm, uPalAccent, 0.5) * e3 * 0.28 * pulse;
    float cell = floor(s / 3.2);
    float cf = fract(s / 3.2);
    float tick = smoothstep(0.09, 0.02, abs(cf - 0.5)) * step(0.38, hash11(cell * 3.7 + side + tun * 5.0));
    col += uPalAccent * (e1 * 0.55 + e3 * 0.5) * tick * 0.50;
  } else {
    float eEnd = exp(-pow(u / 0.032, 2.0)) + exp(-pow((1.0 - u) / 0.032, 2.0));
    float eMid = exp(-pow((u - 0.5) / 0.016, 2.0));
    col += mix(uPalWarm, uPalAccent, 0.55) * eEnd * 0.28 * pulse;
    col += uPalGlow * eMid * (tun > 1.5 ? 0.10 : 0.24) * (0.55 + 0.45 * sin(s * 1.5 - t * sp * 0.8 + 2.2));
  }

  // ---- ribs / ticks / star-gate bands (shared across wall & crown)
  // three slim structural ribs only (36 / 72 / 108 m): thin, low energy, never a "portal ring"
  float ribD = abs(s - floor(s / 48.0 + 0.5) * 48.0);
  float ribOK = step(60.0, s) * step(s, 84.0);   // a single slim rib at mid-tunnel
  float rib = exp(-pow(ribD / 0.045, 2.0)) * ribOK;
  col *= 1.0 - (1.0 - smoothstep(0.05, 0.26, ribD)) * 0.12;
  col += mix(uPalGlow, uPalViolet, 0.35) * rib * 0.16 * (0.8 + 0.2 * sin(t * 1.6 + s * 0.2));
  col += uPalAccent * exp(-pow((ribD - 0.22) / 0.03, 2.0)) * 0.04 * ribOK;
  float tickD = abs(fract(s / 2.0) - 0.5) * 2.0;
  float tickS = smoothstep(0.14, 0.05, tickD) * step(0.62, hash11(floor(s / 2.0) * 2.3 + 7.0));
  col += uPalGlow * tickS * (0.06 + 0.10 * u * u);

  // star-gate: two thin luminous edges framing the throat (no thick bright arch)
  float gateD = min(abs(s - 14.0), abs(s - 130.0));
  float gateGlow = exp(-pow(gateD / 1.1, 2.0));
  float gateLine1 = exp(-pow(gateD / 0.075, 2.0));
  float gateLine2 = exp(-pow((gateD - 0.36) / 0.055, 2.0));
  vec3 gateCol = mix(uPalWarm, uPalAccent, 0.5) + uPalGlow * 0.3;
  col += gateCol * gateGlow * 0.04 * (0.7 + 0.3 * sin(t * 2.4 + s * 0.6));
  col += gateCol * (gateLine1 * 0.62 + gateLine2 * 0.22) * (0.78 + 0.22 * sin(t * 2.4 + s * 0.6));
  col += uPalAccent * gateLine1 * 0.20 * step(0.6, hash11(floor(u * 24.0) + 3.0 + tun * 5.0));

  // ---- embedded star specks + fast flow streaks
  vec2 sc = vec2(s * 0.85, u * 8.5 + side * 4.0 + kind * 11.0);
  vec2 ci = floor(sc);
  vec2 cf2 = fract(sc) - 0.5;
  float hh = hash21(ci + 3.1 + tun * 7.0);
  vec2 jit = (hash22(ci + 9.7) - 0.5) * 0.62;
  float speck = smoothstep(0.13, 0.0, length(cf2 - jit)) * step(0.76, hh) * (0.55 + 0.45 * sin(t * 2.2 + hh * 21.0));
  col += mix(uPalGlow, uPalAccent, hh) * speck * 0.42;
  float strk = pow(0.5 + 0.5 * sin(s * 1.5 - t * sp * 1.6 + u * 19.0 + side * 2.5 + kind * 4.0), 18.0);
  col += mix(uPalAccent, uPalGlow, 0.5) * strk * (0.14 + 0.34 * uFlow) * 0.10;

  // ---- star map on the ceiling (tide / aurora crown)
  if (kind > 0.5 && tun < 1.5) {
    float cm = smoothstep(0.46, 0.14, abs(u - 0.5));
    vec2 cp = vec2(s * 0.52, (u - 0.5) * 11.0);
    vec2 cci = floor(cp);
    vec2 ccf = fract(cp) - 0.5;
    vec2 cjit = (hash22(cci + 4.2 + tun * 3.0) - 0.5) * 0.7;
    float cstar = smoothstep(0.11, 0.0, length(ccf - cjit)) * step(0.32, hash21(cci + 7.7));
    vec3 cc = mix(uPalAccent, uPalGlow, hash21(cci + 1.7));
    col += cc * cstar * cm * (0.50 + 0.32 * sin(t * 2.0 + hash21(cci) * 18.0));
    col += mix(uPalGlow, uPalViolet, 0.5) * cm * (0.2 + 0.3 * n1) * 0.18;
  }

  // ---- outer hull (back faces, seen from outside / reflected in the sea)
  vec3 hull = uPalTop * 1.45 + uPalMid * 1.15;
  hull *= 0.62 + 0.62 * n1;
  hull += (uPalGlow * 0.45 + uPalViolet * 0.35) * fres * 0.9;
  hull += uPalAccent * (exp(-pow((u - 1.0) / 0.035, 2.0)) + exp(-pow(u / 0.035, 2.0))) * 0.55;
  col = mix(hull, col * 0.44, inside);

  // ---- fog + dither
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  col = mix(col, uFogColor * 1.35 + uPalGlow * 0.03, clamp(fog, 0.0, 0.9));
  col += (hash21(gl_FragCoord.xy + fract(t) * 13.1) - 0.5) * 0.003;
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

/* ---- portal veil ---- */
const VEIL_VERT = /* glsl */ `
attribute vec2 aLocal;
attribute float aTun;
attribute float aPhase;
varying vec2 vLocal;
varying vec3 vWorld;
varying float vTun;
varying float vPhase;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vLocal = aLocal;
  vTun = aTun;
  vPhase = aPhase;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const VEIL_FRAG = /* glsl */ `
precision highp float;
${PAL_GLSL}
varying vec2 vLocal;
varying vec3 vWorld;
varying float vTun;
varying float vPhase;
${GLSL_NOISE}
void main() {
  vec2 q = vLocal - vec2(0.0, 2.75);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float t = uTime;
  float swirl = 0.5 + 0.5 * sin(ang * 5.0 + r * 3.2 - t * 2.2 + vPhase);
  float rays = 0.5 + 0.5 * sin(ang * 13.0 + t * 1.1 + vPhase * 2.0);
  float rim = smoothstep(1.5, 2.7, r) * (1.0 - smoothstep(4.6, 5.7, r));
  float mid = exp(-r * r * 0.09);
  float rings = exp(-pow((r - 1.9) / 0.09, 2.0)) + exp(-pow((r - 2.75) / 0.06, 2.0));
  float a = rings * 0.32 + mid * 0.14 * (0.4 + 0.6 * swirl) + rim * 0.42 * (0.35 + 0.65 * rays) + exp(-r * r * 0.025) * 0.05;
  vec3 c;
  if (vTun < 0.5) c = mix(uPalGlow, vec3(0.34, 0.52, 1.0), 0.48) + uPalViolet * 0.16;
  else if (vTun < 1.5) c = mix(uPalGlow, uPalViolet, 0.45) + uPalRose * 0.14;
  else c = mix(uPalGlow, uPalRose, 0.4) + uPalAccent * 0.24;
  vec3 col = c * a * (0.40 + 0.12 * uDrama);
  col += uPalAccent * rings * 0.05;
  float dz = abs(vWorld.z - uCamPos.z);
  float fade = smoothstep(4.5, 15.0, dz);
  float dist = distance(uCamPos, vWorld);
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  col *= fade * (1.0 - clamp(fog, 0.0, 0.9));
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

/* ---- ring docking pads (wall/ceil curved strips + air quads) ---- */
const PAD_VERT = /* glsl */ `
attribute vec2 aLocal;
attribute float aKind;
attribute float aPhase;
varying vec2 vLocal;
varying vec3 vWorld;
varying float vKind;
varying float vPhase;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vLocal = aLocal;
  vKind = aKind;
  vPhase = aPhase;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const PAD_FRAG = /* glsl */ `
precision highp float;
${PAL_GLSL}
varying vec2 vLocal;
varying vec3 vWorld;
varying float vKind;
varying float vPhase;
void main() {
  float r = length(vLocal);
  float t = uTime;
  float a2 = atan(vLocal.y, vLocal.x) + t * 0.55 + vPhase;
  float pulse = 0.70 + 0.30 * sin(t * 2.1 + vPhase * 3.0);
  float ring1 = exp(-pow((r - 1.10) / 0.035, 2.0));
  float ring2 = exp(-pow((r - 0.72) / 0.022, 2.0)) * (0.55 + 0.45 * sin(a2 * 8.0));
  float ticks = exp(-pow((r - 1.28) / 0.05, 2.0)) * step(0.35, fract(a2 / 6.2831853 * 16.0));
  float glow = exp(-r * r * 1.1) * 0.22;
  vec3 cAir = mix(vec3(1.0, 0.72, 0.30), uPalWarm, 0.32);
  vec3 cWall = mix(vec3(0.24, 0.86, 0.95), uPalGlow, 0.36);
  vec3 cCeil = mix(vec3(1.0, 0.34, 0.78), uPalRose, 0.28);
  vec3 c = mix(mix(cAir, cWall, step(0.5, vKind)), cCeil, step(1.5, vKind));
  float a = (ring1 * 0.62 + ring2 * 0.44 + ticks * 0.32 + glow * 0.6) * (1.0 - smoothstep(1.45, 1.72, r));
  float dist = distance(uCamPos, vWorld);
  float near = 0.55 + 0.35 * exp(-dist * 0.045);
  vec3 col = c * a * pulse * near * 0.32;
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  col *= 1.0 - clamp(fog, 0.0, 0.9);
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

/* ---- luminous tunnel floor overlay (lifts the corridor floor out of the dark) ---- */
const FLOOR_VERT = /* glsl */ `
attribute float aS;
attribute float aU;
attribute float aTun;
attribute float aRamp;
varying float vS;
varying float vU;
varying float vTun;
varying float vRamp;
varying vec3 vWorld;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vS = aS;
  vU = aU;
  vTun = aTun;
  vRamp = aRamp;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const FLOOR_FRAG = /* glsl */ `
precision highp float;
${PAL_GLSL}
uniform float uFlow;
varying float vS;
varying float vU;
varying float vTun;
varying float vRamp;
varying vec3 vWorld;
${GLSL_NOISE}
void main() {
  float s = vS;
  float u = vU;
  float au = abs(u);
  float t = uTime;
  float sp = 11.0 + 15.0 * uFlow;
  float dist = distance(uCamPos, vWorld);
  vec3 col = vec3(0.0);
  // thin edge rails where the deck meets the wall arcs (kept dim: the road stays dark)
  float edgeBand = exp(-pow((au - 0.94) / 0.045, 2.0));
  float edgeIn = exp(-pow((au - 0.80) / 0.03, 2.0));
  float pulse = 0.65 + 0.35 * sin(s * 1.2 - t * sp * 0.8 + vTun);
  col += mix(uPalWarm, uPalAccent, 0.5) * edgeBand * 0.42 * pulse;
  col += mix(uPalGlow, uPalAccent, 0.3) * edgeIn * 0.24 * (0.6 + 0.4 * sin(s * 1.8 - t * sp * 1.0));
  // runway dots along the ramp
  float cell = floor(s / 4.0);
  float rdot = smoothstep(0.15, 0.03, abs(fract(s / 4.0) - 0.5));
  col += mix(uPalAccent, uPalGlow, hash11(cell * 2.7 + 1.0)) * rdot
       * (exp(-pow((au - 0.06) / 0.02, 2.0)) + exp(-pow((au - 0.24) / 0.02, 2.0))) * 0.34;
  // faint theme shimmer on the deck (very low: the real road details sit underneath)
  float n1 = fbm(vec2(s * 0.22, u * 3.0 + 1.7) + vec2(-t * 0.02, 0.0));
  if (vTun < 0.5) {
    float w = 0.5 + 0.5 * sin(s * 1.05 + u * 4.2 - t * 1.9 + n1 * 4.5);
    col += (vec3(0.06, 0.18, 0.55) + uPalViolet * 0.2) * w * w * 0.07;
  } else if (vTun < 1.5) {
    col += mix(uPalGlow, uPalRose, 0.45) * (0.04 + 0.05 * n1) * 0.30;
  } else {
    float sheen = 0.5 + 0.5 * sin(s * 0.8 - t * 1.2 + u * 3.0);
    col += mix(uPalHorizon * 1.2, uPalGlow * 0.5, 0.5) * (0.04 + 0.05 * sheen);
  }
  col *= smoothstep(0.02, 0.35, vRamp);
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  col *= 1.0 - clamp(fog, 0.0, 0.9);
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;
const RING_VERT = /* glsl */ `
uniform float uTime;
attribute float aKind;
attribute float aPhase;
attribute float aVis;
attribute float aBurst;
varying vec3 vLocal;
varying vec3 vWorld;
varying vec3 vN;
varying float vKind;
varying float vPhase;
varying float vVis;
varying float vBurst;
void main() {
  vec3 p = position;
  float rr = length(p.xy);
  if (rr > 1.6) {
    float a = uTime * (0.5 + aKind * 0.14) + aPhase;
    float ca = cos(a), sa = sin(a);
    p.xy = mat2(ca, -sa, sa, ca) * p.xy;
  }
  float sc = (1.0 + 0.03 * sin(uTime * 2.1 + aPhase * 2.0) + aBurst * 0.22) * smoothstep(0.0, 0.35, aVis);
  p.xy *= sc;
  vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
  vWorld = wp.xyz;
  vN = normalize(mat3(instanceMatrix) * normal);
  vLocal = position;
  vKind = aKind;
  vPhase = aPhase;
  vVis = aVis;
  vBurst = aBurst;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const RING_FRAG = /* glsl */ `
precision highp float;
${PAL_GLSL}
varying vec3 vLocal;
varying vec3 vWorld;
varying vec3 vN;
varying float vKind;
varying float vPhase;
varying float vVis;
varying float vBurst;
${GLSL_NOISE}
void main() {
  float ang = atan(vLocal.y, vLocal.x);
  float r = length(vLocal.xy);
  float t = uTime;
  vec3 cAir = mix(vec3(1.0, 0.70, 0.28), uPalWarm, 0.32) + uPalAccent * 0.15;
  vec3 cWall = mix(vec3(0.22, 0.86, 0.95), uPalGlow, 0.38);
  vec3 cCeil = mix(vec3(1.0, 0.32, 0.78), uPalRose, 0.30) + uPalViolet * 0.12;
  vec3 base = mix(cAir, cWall, step(0.5, vKind));
  base = mix(base, cCeil, step(1.5, vKind));
  float grad = smoothstep(-1.5, 1.5, vLocal.y);
  vec3 col;
  if (r > 1.62) {
    col = mix(uPalAccent, uPalWarm, 0.5) * (1.65 + 1.0 * sin(t * 4.0 + ang * 8.0 + vPhase * 6.0));
  } else if (r > 1.46) {
    float a = pow(0.5 + 0.5 * sin(ang * 6.0 + t * 2.2 + vPhase * 5.0), 3.0);
    col = base * (0.55 + 1.2 * a) * 1.12;
  } else if (r > 1.25) {
    float ticks = 0.55 + 0.45 * sin(ang * 10.0 - t * 3.0 + vPhase * 6.0);
    float seg = pow(0.5 + 0.5 * sin(ang * 4.0 + t * 1.6 + vPhase * 3.0), 5.0);
    col = base * (0.82 + 0.5 * ticks + 0.22 * grad) + mix(base, vec3(1.0), 0.5) * seg * 1.05;
  } else {
    col = base * (0.62 + 0.48 * sin(ang * 7.0 - t * 2.4 + vPhase * 4.0)) * 0.9;
  }
  vec3 V = normalize(uCamPos - vWorld);
  float rim = pow(1.0 - clamp(abs(dot(normalize(vN), V)), 0.0, 1.0), 1.6);
  col += col * rim * 0.55;
  float dist = distance(uCamPos, vWorld);
  float near = 0.55 + 0.45 * exp(-dist * 0.055);
  col *= near * (0.84 + 0.16 * sin(t * 2.4 + vPhase * 2.0));
  col = mix(col, vec3(1.8, 1.5, 1.1) + base * 0.8, clamp(vBurst, 0.0, 1.0) * 0.62) * (1.0 + vBurst * 1.25);
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  col = mix(col, uFogColor * 1.3 + uPalGlow * 0.02, clamp(fog, 0.0, 0.9));
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

/* ---- ring halo / shockwave (instanced quad in ring plane) ---- */
const HALO_VERT = /* glsl */ `
attribute float aKind;
attribute float aPhase;
attribute float aVis;
attribute float aBurst;
varying vec2 vUv;
varying vec3 vWorld;
varying float vKind;
varying float vPhase;
varying float vVis;
varying float vBurst;
void main() {
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vUv = uv;
  vKind = aKind;
  vPhase = aPhase;
  vVis = aVis;
  vBurst = aBurst;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const HALO_FRAG = /* glsl */ `
precision highp float;
${PAL_GLSL}
varying vec2 vUv;
varying vec3 vWorld;
varying float vKind;
varying float vPhase;
varying float vVis;
varying float vBurst;
void main() {
  vec2 q = vUv - 0.5;
  float r = length(q) * 2.0;
  float ang = atan(q.y, q.x);
  float t = uTime;
  vec3 cAir = mix(vec3(1.0, 0.70, 0.28), uPalWarm, 0.32);
  vec3 cWall = mix(vec3(0.22, 0.86, 0.95), uPalGlow, 0.38);
  vec3 cCeil = mix(vec3(1.0, 0.32, 0.78), uPalRose, 0.30) + uPalViolet * 0.10;
  vec3 base = mix(cAir, cWall, step(0.5, vKind));
  base = mix(base, cCeil, step(1.5, vKind));
  float dist = distance(uCamPos, vWorld);
  float near = 0.48 + 0.40 * exp(-dist * 0.055);
  float ringR = 1.34 / 2.35;
  float ring = exp(-pow((r - ringR) / 0.05, 2.0));
  float glow = exp(-r * r * 4.4) * 0.42;
  float swirl = 0.55 + 0.45 * sin(ang * 4.0 + r * 10.0 - t * 2.0 + vPhase * 5.0);
  float a = ring * 0.42 + glow * 0.34 + exp(-pow((r - 0.74) / 0.13, 2.0)) * 0.10 * swirl;
  vec3 col = base * a * (0.55 + 0.35 * swirl) * near * (vVis + vBurst * 0.8);
  float waveR = 0.56 + (1.0 - vBurst) * 0.38;
  float wave = exp(-pow((r - waveR) / 0.035, 2.0)) * smoothstep(0.0, 0.12, vBurst);
  col += mix(base, vec3(1.0, 0.92, 0.75), 0.65) * wave * (0.8 + 1.6 * vBurst) * 1.5;
  col += base * exp(-r * r * 11.0) * vBurst * 1.1;
  col *= 1.0 - smoothstep(0.9, 1.0, r);
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  col *= 1.0 - clamp(fog, 0.0, 0.9);
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

/* ---- ring orbit stardust (points) ---- */
const RDUST_VERT = /* glsl */ `
uniform float uTime;
uniform float uPixelRatio;
uniform vec3 uPalGlow;
uniform vec3 uPalWarm;
uniform vec3 uPalAccent;
uniform vec3 uPalRose;
attribute vec3 aR;
attribute vec3 aU;
attribute float aAngle;
attribute float aRadius;
attribute float aSpeed;
attribute float aKind;
attribute float aPhase;
attribute float aSize;
attribute float aVis;
varying vec3 vCol;
varying float vFade;
void main() {
  float a = aAngle + uTime * aSpeed;
  vec3 T = normalize(cross(aR, aU));
  vec3 wp = position + (aR * cos(a) + aU * sin(a)) * (aRadius + 0.14 * sin(uTime * 1.7 + aPhase * 3.0)) + T * (0.45 * sin(uTime * 1.3 + aPhase * 2.0));
  vec4 mv = viewMatrix * vec4(wp, 1.0);
  float dist = max(-mv.z, 0.1);
  gl_Position = projectionMatrix * mv;
  float tw = 0.5 + 0.5 * sin(uTime * 2.4 + aPhase * 5.0);
  gl_PointSize = clamp(aSize * (0.7 + 0.5 * tw) * 120.0 * uPixelRatio / dist, 1.2, 14.0 * uPixelRatio);
  vec3 cAir = mix(vec3(1.0, 0.72, 0.3), uPalWarm, 0.3);
  vec3 cWall = mix(vec3(0.25, 0.86, 0.95), uPalGlow, 0.35);
  vec3 cCeil = mix(vec3(1.0, 0.34, 0.78), uPalRose, 0.28);
  vec3 c = mix(mix(cAir, cWall, step(0.5, aKind)), cCeil, step(1.5, aKind));
  vCol = c * (0.65 + 0.55 * tw);
  vFade = aVis * (0.4 + 0.6 * tw);
}
`;

const RDOT_FRAG = /* glsl */ `
precision highp float;
varying vec3 vCol;
varying float vFade;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float d = length(p) * 2.0;
  if (d > 1.0) discard;
  float a = exp(-d * d * 6.0) * 0.8 + exp(-d * d * 24.0) * 0.7;
  gl_FragColor = vec4(vCol * a * vFade, 1.0);
}
`;

/* ---- tunnel drifting stardust (points) ---- */
const TDUST_VERT = /* glsl */ `
uniform float uTime;
uniform float uFlow;
uniform float uPixelRatio;
uniform float uDrama;
uniform vec3 uPalGlow;
uniform vec3 uPalAccent;
uniform vec3 uPalRose;
attribute vec3 aT;
attribute float aPhase;
attribute float aRate;
attribute float aTint;
attribute float aSize;
attribute float aTun;
varying vec3 vCol;
varying float vFade;
void main() {
  float adv = fract(aPhase + uTime * (0.028 + 0.048 * uFlow) * aRate);
  vec3 wp = position + aT * (adv * 34.0 - 11.0);
  float edge = smoothstep(0.0, 0.12, adv) * (1.0 - smoothstep(0.86, 1.0, adv));
  vec4 mv = viewMatrix * vec4(wp, 1.0);
  float dist = max(-mv.z, 0.1);
  gl_Position = projectionMatrix * mv;
  float tw = 0.5 + 0.5 * sin(uTime * 2.0 + aPhase * 17.0);
  gl_PointSize = clamp(aSize * (0.65 + 0.5 * tw) * 135.0 * uPixelRatio / dist, 1.2, 16.0 * uPixelRatio);
  vec3 tint = mix(uPalGlow, uPalAccent, smoothstep(0.2, 0.7, aTint));
  tint = mix(tint, uPalRose, smoothstep(0.72, 1.0, aTint) * 0.6);
  if (aTun < 0.5) tint = mix(tint, vec3(0.42, 0.62, 1.0), 0.34);
  else if (aTun < 1.5) tint = mix(tint, vec3(0.62, 1.0, 0.78), 0.30);
  else tint = mix(tint, vec3(0.72, 0.95, 1.0), 0.30);
  vCol = tint * (0.45 + 0.55 * tw) * (1.0 + 0.35 * uDrama);
  vFade = edge * (0.35 + 0.65 * tw) * (1.0 - smoothstep(42.0, 72.0, dist));
}
`;

const TDOT_FRAG = /* glsl */ `
precision highp float;
varying vec3 vCol;
varying float vFade;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float d = length(p) * 2.0;
  if (d > 1.0) discard;
  float a = exp(-d * d * 6.5) * 0.75 + exp(-d * d * 28.0) * 0.8;
  gl_FragColor = vec4(vCol * a * vFade, 1.0);
}
`;

/* ---- wall-ride trail sparks (points pool) ---- */
const TRAIL_VERT = /* glsl */ `
uniform float uPixelRatio;
attribute vec3 aColor;
attribute float aSize;
attribute float aLife;
varying vec3 vCol;
varying float vFade;
void main() {
  vec4 mv = viewMatrix * vec4(position, 1.0);
  float dist = max(-mv.z, 0.1);
  gl_Position = projectionMatrix * mv;
  float l = clamp(aLife, 0.0, 1.0);
  gl_PointSize = clamp(aSize * (0.55 + 0.6 * l) * 190.0 * uPixelRatio / dist, 0.0, 26.0 * uPixelRatio);
  vCol = aColor * (0.8 + 1.35 * l);
  vFade = smoothstep(0.0, 0.25, l);
}
`;

const TRAIL_FRAG = /* glsl */ `
precision highp float;
varying vec3 vCol;
varying float vFade;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float d = length(p) * 2.0;
  if (d > 1.0) discard;
  float a = exp(-d * d * 7.0) * 0.8 + exp(-d * d * 32.0);
  gl_FragColor = vec4(vCol * a * vFade, 1.0);
}
`;

/* ================================================================== builders */

function buildVaultGeometry(track, tunnels) {
  const pos = [];
  const nor = [];
  const aS = [];
  const aU = [];
  const aSide = [];
  const aKind = [];
  const aTun = [];
  const aRamp = [];
  const idx = [];
  const W_STEP = 2;
  const W_COLS = 15;
  const C_STEP = 2;
  const C_COLS = 13;
  const sp = {};
  const f = {};
  const _v = { x: 0, y: 0, z: 0 };

  for (let ti = 0; ti < tunnels.length; ti++) {
    const z = tunnels[ti];
    // ---- walls (both sides), exactly on track.surface(s, lat)
    for (const side of [1, -1]) {
      const base = pos.length / 3;
      const rows = Math.round((z.s1 - z.s0) / W_STEP) + 1;
      for (let r = 0; r < rows; r++) {
        const s = Math.min(z.s1, z.s0 + r * W_STEP);
        for (let c = 0; c < W_COLS; c++) {
          const u = c / (W_COLS - 1);
          const lat = side * (FLAT + u * (LAT_TOP - FLAT));
          const p = track.surface(s, lat, sp);
          pos.push(
            p.p.x + p.U.x * WALL_OFF,
            p.p.y + p.U.y * WALL_OFF,
            p.p.z + p.U.z * WALL_OFF
          );
          nor.push(p.U.x, p.U.y, p.U.z);
          aS.push(s - z.s0);
          aU.push(u);
          aSide.push(side);
          aKind.push(0);
          aTun.push(themeOf(z, ti));
          aRamp.push(p.tunnel);
        }
      }
      for (let r = 0; r < rows - 1; r++) {
        for (let c = 0; c < W_COLS - 1; c++) {
          const a = base + r * W_COLS + c;
          const b = base + (r + 1) * W_COLS + c;
          const c2 = base + r * W_COLS + c + 1;
          const d = base + (r + 1) * W_COLS + c + 1;
          idx.push(a, b, c2, c2, b, d);
        }
      }
    }
    // ---- crown vault (full-height zone only), arches from wall end to wall end
    {
      const cs0 = z.s0 + RAMP;
      const cs1 = z.s1 - RAMP;
      const rows = Math.round((cs1 - cs0) / C_STEP) + 1;
      const base = pos.length / 3;
      for (let r = 0; r < rows; r++) {
        const s = Math.min(cs1, cs0 + r * C_STEP);
        track.frame(s, f);
        for (let c = 0; c < C_COLS; c++) {
          const t = -1 + (2 * c) / (C_COLS - 1);
          const lat = CROWN_LAT * t;
          const yy = CROWN_Y0 + CROWN_RISE * (1 - t * t);
          pos.push(f.p.x + f.R.x * lat, f.p.y + yy, f.p.z + f.R.z * lat);
          let nl = -2 * CROWN_RISE * t;
          let ny = -CROWN_LAT;
          const nlen = Math.hypot(nl, ny) || 1;
          nl /= nlen;
          ny /= nlen;
          nor.push(f.R.x * nl, ny, f.R.z * nl);
          aS.push(s - z.s0);
          aU.push((t + 1) * 0.5);
          aSide.push(0);
          aKind.push(1);
          aTun.push(themeOf(z, ti));
          aRamp.push(1);
        }
      }
      for (let r = 0; r < rows - 1; r++) {
        for (let c = 0; c < C_COLS - 1; c++) {
          const a = base + r * C_COLS + c;
          const b = base + (r + 1) * C_COLS + c;
          const c2 = base + r * C_COLS + c + 1;
          const d = base + (r + 1) * C_COLS + c + 1;
          idx.push(a, b, c2, c2, b, d);
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aN', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 1));
  geo.setAttribute('aU', new THREE.Float32BufferAttribute(aU, 1));
  geo.setAttribute('aSide', new THREE.Float32BufferAttribute(aSide, 1));
  geo.setAttribute('aKind', new THREE.Float32BufferAttribute(aKind, 1));
  geo.setAttribute('aTun', new THREE.Float32BufferAttribute(aTun, 1));
  geo.setAttribute('aRamp', new THREE.Float32BufferAttribute(aRamp, 1));
  geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 6, 1200), 1600);
  return geo;
}

/** Cross-section boundary (lat, y) of the full vault, offset inward for the veil. */
function vaultBoundary(inset) {
  const pts = [];
  const push = (lat, y) => {
    pts.push([lat * (1 - inset), 2.75 + (y - 2.75) * (1 - inset)]);
  };
  // floor (corridor)
  for (const lat of [-2.0, -1.0, 0, 1.0, 2.0]) push(lat, 0.07);
  // right wall arc bottom → top
  for (let k = 1; k <= 10; k++) {
    const a = (A_MAX * k) / 10;
    push(FLAT + R_ARC * Math.sin(a), R_ARC * (1 - Math.cos(a)) + 0.02);
  }
  // crown right → left
  for (let k = 1; k <= 8; k++) {
    const t = 1 - (2 * k) / 9;
    push(CROWN_LAT * t, CROWN_Y0 + CROWN_RISE * (1 - t * t));
  }
  // left wall arc top → bottom
  for (let k = 9; k >= 0; k--) {
    const a = (A_MAX * k) / 10;
    push(-(FLAT + R_ARC * Math.sin(a)), R_ARC * (1 - Math.cos(a)) + 0.02);
  }
  return pts;
}

function buildVeilGeometry(track, tunnels) {
  const pos = [];
  const aLocal = [];
  const aTun = [];
  const aPhase = [];
  const idx = [];
  const f = {};
  const boundary = vaultBoundary(0.018);
  const cx = 0;
  const cy = 2.75;
  for (let ti = 0; ti < tunnels.length; ti++) {
    const z = tunnels[ti];
    const theme = themeOf(z, ti);
    for (const kind of [0, 1]) {
      const s = kind === 0 ? z.s0 + RAMP : z.s1 - RAMP;
      track.frame(s, f);
      const base = pos.length / 3;
      pos.push(f.p.x + f.R.x * cx, f.p.y + cy, f.p.z + f.R.z * cx);
      aLocal.push(cx, cy);
      aTun.push(theme);
      aPhase.push(ti * 1.7 + kind * 0.9);
      for (const b of boundary) {
        pos.push(f.p.x + f.R.x * b[0], f.p.y + b[1], f.p.z + f.R.z * b[0]);
        aLocal.push(b[0], b[1]);
        aTun.push(theme);
        aPhase.push(ti * 1.7 + kind * 0.9);
      }
      const n = boundary.length;
      for (let i = 0; i < n - 1; i++) {
        idx.push(base, base + 1 + i, base + 2 + i);
      }
      idx.push(base, base + n, base + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aLocal', new THREE.Float32BufferAttribute(aLocal, 2));
  geo.setAttribute('aTun', new THREE.Float32BufferAttribute(aTun, 1));
  geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(aPhase, 1));
  geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 6, 1200), 1600);
  return geo;
}

function buildPadGeometry(track, rings) {
  const pos = [];
  const aLocal = [];
  const aKind = [];
  const aPhase = [];
  const idx = [];
  const sp = {};
  const addQuad = (center, R, U, T, hx, hy, kind, phase) => {
    const base = pos.length / 3;
    const corners = [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]];
    for (const [cx, cy] of corners) {
      pos.push(
        center.x + R.x * cx + T.x * cy + U.x * 0.0,
        center.y + R.y * cx + T.y * cy + U.y * 0.0,
        center.z + R.z * cx + T.z * cy + U.z * 0.0
      );
      aLocal.push(cx, cy);
      aKind.push(kind);
      aPhase.push(phase);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  const addWallStrip = (ring, kind, phase) => {
    const sign = ring.lat >= 0 ? 1 : -1;
    const uc = (Math.abs(ring.lat) - FLAT) / (LAT_TOP - FLAT);
    const halfU = 1.78 / 7.5; // ±1.78 m in arc length
    const halfS = 1.78;
    const cols = 7;
    const rows = 7;
    const base = pos.length / 3;
    for (let r = 0; r < rows; r++) {
      const ds = -halfS + (2 * halfS * r) / (rows - 1);
      const s = ring.s + ds;
      for (let c = 0; c < cols; c++) {
        const du = -halfU + (2 * halfU * c) / (cols - 1);
        const u = Math.max(0.01, Math.min(0.99, uc + du));
        const lat = sign * (FLAT + u * (LAT_TOP - FLAT));
        const p = track.surface(s, lat, sp);
        pos.push(
          p.p.x + p.U.x * 0.045,
          p.p.y + p.U.y * 0.045,
          p.p.z + p.U.z * 0.045
        );
        aLocal.push(ds, du * 7.5);
        aKind.push(kind);
        aPhase.push(phase);
      }
    }
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = base + r * cols + c;
        const b = base + (r + 1) * cols + c;
        const c2 = base + r * cols + c + 1;
        const d = base + (r + 1) * cols + c + 1;
        idx.push(a, b, c2, c2, b, d);
      }
    }
  };
  for (let i = 0; i < rings.length; i++) {
    const ring = rings[i];
    const kind = RING_KIND[ring.kind] === undefined ? 0 : RING_KIND[ring.kind];
    const phase = i * 1.37 + 0.4;
    // Only air rings get a floor jump pad; wall/ceiling rings are marked by the
    // rings themselves (extra wall pads read as "portal hoops" and are omitted).
    if (kind !== 0) continue;
    const p = track.surfacePoint(ring.s, ring.lat, 0.075, sp);
    const c = { x: p.x, y: p.y, z: p.z };
    addQuad(c, p.R, p.U, p.T, 1.85, 1.85, 0, phase);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aLocal', new THREE.Float32BufferAttribute(aLocal, 2));
  geo.setAttribute('aKind', new THREE.Float32BufferAttribute(aKind, 1));
  geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(aPhase, 1));
  geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 6, 1200), 1600);
  return geo;
}

function buildFloorGeometry(track, tunnels) {
  const pos = [];
  const aS = [];
  const aU = [];
  const aTun = [];
  const aRamp = [];
  const idx = [];
  const STEP = 2;
  const COLS = 9;
  const HALF = 2.18;
  const sp = {};
  for (let ti = 0; ti < tunnels.length; ti++) {
    const z = tunnels[ti];
    const theme = themeOf(z, ti);
    const rows = Math.round((z.s1 - z.s0) / STEP) + 1;
    const base = pos.length / 3;
    for (let r = 0; r < rows; r++) {
      const s = Math.min(z.s1, z.s0 + r * STEP);
      for (let c = 0; c < COLS; c++) {
        const u = -1 + (2 * c) / (COLS - 1);
        const p = track.surfacePoint(s, u * HALF, 0.075, sp);
        pos.push(p.x, p.y, p.z);
        aS.push(s - z.s0);
        aU.push(u);
        aTun.push(theme);
        aRamp.push(p.tunnel);
      }
    }
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < COLS - 1; c++) {
        const a = base + r * COLS + c;
        const b = base + (r + 1) * COLS + c;
        const c2 = base + r * COLS + c + 1;
        const d = base + (r + 1) * COLS + c + 1;
        idx.push(a, b, c2, c2, b, d);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 1));
  geo.setAttribute('aU', new THREE.Float32BufferAttribute(aU, 1));
  geo.setAttribute('aTun', new THREE.Float32BufferAttribute(aTun, 1));
  geo.setAttribute('aRamp', new THREE.Float32BufferAttribute(aRamp, 1));
  geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 6, 1200), 1600);
  return geo;
}

function buildRingGeometry() {
  const parts = [];
  parts.push(new THREE.TorusGeometry(RING_R, 0.06, 7, 60).toNonIndexed());
  parts.push(new THREE.TorusGeometry(RING_R + 0.18, 0.024, 5, 44).toNonIndexed());
  parts.push(new THREE.TorusGeometry(RING_R - 0.16, 0.018, 4, 44).toNonIndexed());
  const gem = new THREE.OctahedronGeometry(0.075, 0);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + 0.2;
    const g = gem.clone();
    g.translate(Math.cos(a) * (RING_R + 0.36), Math.sin(a) * (RING_R + 0.36), 0);
    parts.push(g);
  }
  gem.dispose();
  // merge manually (all non-indexed, position/normal/uv)
  let total = 0;
  for (const p of parts) total += p.attributes.position.count;
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  let o = 0;
  for (const p of parts) {
    pos.set(p.attributes.position.array, o * 3);
    nor.set(p.attributes.normal.array, o * 3);
    o += p.attributes.position.count;
    p.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return geo;
}

/* ================================================================== factory */

export function createTunnelWorld({ THREE: _THREE, shared, track, course, quality }) {
  const U = shared.U;
  const group = new THREE.Group();
  group.name = 'world-tunnel';
  const disposables = [];
  const keep = (x) => { disposables.push(x); return x; };
  const rnd = mrandom(0x7a1e5eed);

  const tunnels = (track && track.tunnels && track.tunnels.length) ? track.tunnels : (TRACK_TUNNELS || []);
  const rings = (course && course.rings) ? course.rings : [];
  const nR = rings.length;
  const nT = tunnels.length;

  /* ---------------- own uniforms (shared refs for palette/time/fog) ---------------- */
  const own = {
    uFlow: { value: 0.6 },
    uTilt: { value: 0 },
    uPlayerS: { value: -999 },
    uPlayerU: { value: 0.5 },
    uFloorU: { value: 0 }
  };
  const basePal = () => ({ ...palUniforms(U), ...own });

  /* ---------------- vault ---------------- */
  const vaultGeo = keep(buildVaultGeometry(track, tunnels));
  const vaultMat = keep(new THREE.ShaderMaterial({
    uniforms: basePal(),
    vertexShader: VAULT_VERT,
    fragmentShader: VAULT_FRAG,
    side: THREE.DoubleSide,
    fog: false
  }));
  const vault = new THREE.Mesh(vaultGeo, vaultMat);
  vault.frustumCulled = false;
  vault.name = 'star-tunnel-vault';
  group.add(vault);

  /* ---------------- luminous corridor floor ---------------- */
  {
    const geo = keep(buildFloorGeometry(track, tunnels));
    const mat = keep(new THREE.ShaderMaterial({
      uniforms: basePal(),
      vertexShader: FLOOR_VERT,
      fragmentShader: FLOOR_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      fog: false
    }));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    mesh.name = 'tunnel-floor-glow';
    // NOTE: disabled in v2.1 final — the additive deck overlay washed the road out
    // under tunnel exposure; the real road + wall-ramp runway lights carry the deck.
    mesh.visible = false;
    group.add(mesh);
  }

  /* ---------------- portal veils ---------------- */
  {
    const geo = keep(buildVeilGeometry(track, tunnels));
    const mat = keep(new THREE.ShaderMaterial({
      uniforms: basePal(),
      vertexShader: VEIL_VERT,
      fragmentShader: VEIL_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      fog: false
    }));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    mesh.name = 'tunnel-portal-veils';
    group.add(mesh);
  }

  /* ---------------- ring data: centers + matrices ---------------- */
  const ringCenters = new Float32Array(nR * 3);
  const ringKinds = new Uint8Array(nR);
  const ringPhase = new Float32Array(nR);
  const ringMats = [];
  const sp = {};
  const _m = new THREE.Matrix4();
  {
    for (let i = 0; i < nR; i++) {
      const r = rings[i];
      const p = track.surfacePoint(r.s, r.lat, r.h, sp);
      ringCenters[i * 3] = p.x;
      ringCenters[i * 3 + 1] = p.y;
      ringCenters[i * 3 + 2] = p.z;
      ringKinds[i] = RING_KIND[r.kind] === undefined ? 0 : RING_KIND[r.kind];
      ringPhase[i] = i * 1.73 + 0.55;
      const sc = (r.radius || RING_R) / RING_R;
      const T = p.T, R = p.R, Uv = p.U;
      _m.set(
        R.x * sc, Uv.x * sc, T.x * sc, p.x,
        R.y * sc, Uv.y * sc, T.y * sc, p.y,
        R.z * sc, Uv.z * sc, T.z * sc, p.z,
        0, 0, 0, 1
      );
      ringMats.push(_m.clone());
    }
  }

  /* ---------------- ring docking pads ---------------- */
  {
    const geo = keep(buildPadGeometry(track, rings));
    const mat = keep(new THREE.ShaderMaterial({
      uniforms: basePal(),
      vertexShader: PAD_VERT,
      fragmentShader: PAD_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      fog: false
    }));
    if (geo.attributes.position.count > 0) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 4;
      mesh.name = 'ring-pads';
      group.add(mesh);
    }
  }

  /* ---------------- ring state arrays (shared by ring body + halo) ---------------- */
  const ringVis = new Float32Array(nR).fill(1);
  const ringVisTarget = new Float32Array(nR).fill(1);
  const ringBurst = new Float32Array(nR);
  const ringAttrs = []; // attributes referencing ringVis / ringBurst
  const ringGeoAttrs = (geo, extra) => {
    const kind = new Float32Array(nR);
    const phase = new Float32Array(nR);
    for (let i = 0; i < nR; i++) { kind[i] = ringKinds[i]; phase[i] = ringPhase[i]; }
    geo.setAttribute('aKind', new THREE.InstancedBufferAttribute(kind, 1));
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1));
    const vis = new THREE.InstancedBufferAttribute(ringVis, 1);
    const burst = new THREE.InstancedBufferAttribute(ringBurst, 1);
    geo.setAttribute('aVis', vis);
    geo.setAttribute('aBurst', burst);
    ringAttrs.push(vis, burst);
    if (extra) extra(geo);
  };

  /* ---------------- ring body (instanced) ---------------- */
  {
    const geo = keep(buildRingGeometry());
    ringGeoAttrs(geo);
    const mat = keep(new THREE.ShaderMaterial({
      uniforms: basePal(),
      vertexShader: RING_VERT,
      fragmentShader: RING_FRAG,
      side: THREE.DoubleSide,
      fog: false
    }));
    if (nR > 0) {
      const mesh = new THREE.InstancedMesh(geo, mat, nR);
      for (let i = 0; i < nR; i++) mesh.setMatrixAt(i, ringMats[i]);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.frustumCulled = false;
      mesh.name = 'sky-rings';
      group.add(mesh);
    }
  }

  /* ---------------- ring halo (instanced quad) ---------------- */
  {
    const geo = keep(new THREE.PlaneGeometry(HALO_HALF * 2, HALO_HALF * 2));
    ringGeoAttrs(geo);
    const mat = keep(new THREE.ShaderMaterial({
      uniforms: basePal(),
      vertexShader: HALO_VERT,
      fragmentShader: HALO_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      fog: false
    }));
    if (nR > 0) {
      const mesh = new THREE.InstancedMesh(geo, mat, nR);
      for (let i = 0; i < nR; i++) mesh.setMatrixAt(i, ringMats[i]);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.frustumCulled = false;
      mesh.renderOrder = 6;
      mesh.name = 'ring-halos';
      group.add(mesh);
    }
  }

  /* ---------------- ring orbit stardust ---------------- */
  const ringDustVis = new Float32Array(nR * DUST_PER_RING).fill(1);
  let ringDustGeo = null;
  let ringDustVisAttr = null;
  let ringDustCount = 0;
  {
    const maxN = nR * DUST_PER_RING;
    const posA = new Float32Array(maxN * 3);
    const aR = new Float32Array(maxN * 3);
    const aU = new Float32Array(maxN * 3);
    const aAngle = new Float32Array(maxN);
    const aRadius = new Float32Array(maxN);
    const aSpeed = new Float32Array(maxN);
    const aKind = new Float32Array(maxN);
    const aPhase = new Float32Array(maxN);
    const aSize = new Float32Array(maxN);
    let k = 0;
    for (let i = 0; i < nR; i++) {
      const sp2 = track.surfacePoint(rings[i].s, rings[i].lat, rings[i].h, {});
      for (let d = 0; d < DUST_PER_RING; d++) {
        posA[k * 3] = sp2.x;
        posA[k * 3 + 1] = sp2.y;
        posA[k * 3 + 2] = sp2.z;
        aR[k * 3] = sp2.R.x; aR[k * 3 + 1] = sp2.R.y; aR[k * 3 + 2] = sp2.R.z;
        aU[k * 3] = sp2.U.x; aU[k * 3 + 1] = sp2.U.y; aU[k * 3 + 2] = sp2.U.z;
        aAngle[k] = (d / DUST_PER_RING) * TAU + rnd() * 0.5;
        aRadius[k] = RING_R + 0.16 + rnd() * 0.62;
        aSpeed[k] = (rnd() < 0.5 ? -1 : 1) * (0.35 + rnd() * 0.9);
        aKind[k] = ringKinds[i];
        aPhase[k] = rnd() * TAU;
        aSize[k] = 0.45 + rnd() * 0.55;
        k++;
      }
    }
    ringDustCount = k;
    const geo = keep(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(posA, 3));
    geo.setAttribute('aR', new THREE.BufferAttribute(aR, 3));
    geo.setAttribute('aU', new THREE.BufferAttribute(aU, 3));
    geo.setAttribute('aAngle', new THREE.BufferAttribute(aAngle, 1));
    geo.setAttribute('aRadius', new THREE.BufferAttribute(aRadius, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(aSpeed, 1));
    geo.setAttribute('aKind', new THREE.BufferAttribute(aKind, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(aPhase, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
    const visAttr = new THREE.BufferAttribute(ringDustVis, 1);
    visAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aVis', visAttr);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 6, 1200), 1600);
    ringDustGeo = geo;
    ringDustVisAttr = visAttr;
    const mat = keep(new THREE.ShaderMaterial({
      uniforms: {
        uTime: U.uTime,
        uPixelRatio: U.uPixelRatio,
        uPalGlow: U.uPalGlow,
        uPalWarm: U.uPalWarm,
        uPalAccent: U.uPalAccent,
        uPalRose: U.uPalRose
      },
      vertexShader: RDUST_VERT,
      fragmentShader: RDOT_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      fog: false
    }));
    if (ringDustCount > 0) {
      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false;
      pts.renderOrder = 9;
      pts.name = 'ring-orbit-dust';
      group.add(pts);
    }
  }

  /* ---------------- tunnel stardust ---------------- */
  let tDustGeo = null;
  let tDustCount = 0;
  {
    const maxN = nT * TUNNEL_DUST;
    const posA = new Float32Array(maxN * 3);
    const aT = new Float32Array(maxN * 3);
    const aPhase = new Float32Array(maxN);
    const aRate = new Float32Array(maxN);
    const aTint = new Float32Array(maxN);
    const aSize = new Float32Array(maxN);
    const aTun = new Float32Array(maxN);
    let k = 0;
    for (let ti = 0; ti < nT; ti++) {
      const z = tunnels[ti];
      const theme = themeOf(z, ti);
      for (let d = 0; d < TUNNEL_DUST; d++) {
        const s = z.s0 + 10 + rnd() * (z.s1 - z.s0 - 20);
        let lat;
        let h;
        if (rnd() < 0.62) {
          // hugging the wall / ceiling
          const side = rnd() < 0.5 ? 1 : -1;
          const u = 0.06 + rnd() * 0.9;
          lat = side * (FLAT + u * (LAT_TOP - FLAT));
          h = 0.22 + rnd() * 1.15;
        } else {
          // floating in the corridor volume
          lat = (rnd() * 2 - 1) * 1.9;
          h = 0.5 + rnd() * 4.1;
        }
        const p = track.surfacePoint(s, lat, h, {});
        posA[k * 3] = p.x;
        posA[k * 3 + 1] = p.y;
        posA[k * 3 + 2] = p.z;
        aT[k * 3] = p.T.x; aT[k * 3 + 1] = p.T.y; aT[k * 3 + 2] = p.T.z;
        aPhase[k] = rnd();
        aRate[k] = 0.55 + rnd() * 0.9;
        aTint[k] = rnd();
        aSize[k] = 0.42 + Math.pow(rnd(), 2) * 0.85;
        aTun[k] = theme;
        k++;
      }
    }
    tDustCount = k;
    const geo = keep(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(posA, 3));
    geo.setAttribute('aT', new THREE.BufferAttribute(aT, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(aPhase, 1));
    geo.setAttribute('aRate', new THREE.BufferAttribute(aRate, 1));
    geo.setAttribute('aTint', new THREE.BufferAttribute(aTint, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
    geo.setAttribute('aTun', new THREE.BufferAttribute(aTun, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 6, 1200), 1600);
    tDustGeo = geo;
    const mat = keep(new THREE.ShaderMaterial({
      uniforms: {
        uTime: U.uTime,
        uFlow: own.uFlow,
        uPixelRatio: U.uPixelRatio,
        uDrama: U.uDrama,
        uPalGlow: U.uPalGlow,
        uPalWarm: U.uPalWarm,
        uPalAccent: U.uPalAccent,
        uPalRose: U.uPalRose
      },
      vertexShader: TDUST_VERT,
      fragmentShader: TDOT_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      fog: false
    }));
    if (tDustCount > 0) {
      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false;
      pts.renderOrder = 11;
      pts.name = 'tunnel-stardust';
      group.add(pts);
    }
  }

  /* ---------------- wall-ride trail sparks (pool) ---------------- */
  const trailPos = new Float32Array(TRAIL_MAX * 3);
  const trailVel = new Float32Array(TRAIL_MAX * 3);
  const trailLife = new Float32Array(TRAIL_MAX);
  const trailMax = new Float32Array(TRAIL_MAX);
  const trailSize = new Float32Array(TRAIL_MAX);
  const trailCol = new Float32Array(TRAIL_MAX * 3);
  const trailPosAttrA = new Float32Array(TRAIL_MAX * 3);
  const trailColAttrA = new Float32Array(TRAIL_MAX * 3);
  const trailLifeAttrA = new Float32Array(TRAIL_MAX);
  const trailSizeAttrA = new Float32Array(TRAIL_MAX);
  let trailHead = 0;
  let trailActive = false;
  let trailAcc = 0;
  let trailCap = TRAIL_MAX;
  let tPosAttr, tColAttr, tLifeAttr, tSizeAttr;
  {
    const geo = keep(new THREE.BufferGeometry());
    tPosAttr = new THREE.BufferAttribute(trailPosAttrA, 3);
    tPosAttr.setUsage(THREE.DynamicDrawUsage);
    tColAttr = new THREE.BufferAttribute(trailColAttrA, 3);
    tColAttr.setUsage(THREE.DynamicDrawUsage);
    tLifeAttr = new THREE.BufferAttribute(trailLifeAttrA, 1);
    tLifeAttr.setUsage(THREE.DynamicDrawUsage);
    tSizeAttr = new THREE.BufferAttribute(trailSizeAttrA, 1);
    tSizeAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', tPosAttr);
    geo.setAttribute('aColor', tColAttr);
    geo.setAttribute('aLife', tLifeAttr);
    geo.setAttribute('aSize', tSizeAttr);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 6, 1200), 1600);
    const mat = keep(new THREE.ShaderMaterial({
      uniforms: { uPixelRatio: U.uPixelRatio },
      vertexShader: TRAIL_VERT,
      fragmentShader: TRAIL_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      fog: false
    }));
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 13;
    pts.name = 'wall-trail-sparks';
    group.add(pts);
  }

  /* ---------------- state ---------------- */
  let flow = 0.6;
  let tilt = 0;
  let ringDirty = false;
  let ringSettled = false;
  const _col = new THREE.Color();

  /* ---------------- update ---------------- */
  function update(dt, t, state, camPos, playerPos, playerS, mode, boostVis) {
    const d = Number.isFinite(dt) ? Math.max(0, Math.min(0.1, dt)) : 0.016;
    state = state || {};
    const bike = state.bike || {};
    const s = Number.isFinite(playerS) ? playerS : (Number.isFinite(bike.s) ? bike.s : 0);
    const lat = Number.isFinite(bike.lat) ? bike.lat : 0;
    const speed = Number.isFinite(bike.speed) ? bike.speed : 0;
    const paused = mode === 'pause';

    // flow / tilt / mirrored tail-light anchor
    const flowTarget = paused ? 0.12 : Math.min(1.45, 0.22 + speed / 34 + (boostVis || 0) * 0.85 + (mode === 'pv' ? 0.25 : 0));
    flow += (flowTarget - flow) * (1 - Math.exp(-d * 2.6));
    own.uFlow.value = flow;
    tilt += (Math.max(-3.5, Math.min(3.5, lat)) - tilt) * (1 - Math.exp(-d * 4.0));
    own.uTilt.value = tilt;
    let mirrorLocal = -999;
    for (let i = 0; i < nT; i++) {
      const z = tunnels[i];
      if (s >= z.s0 && s <= z.s1) {
        if (themeOf(z, i) === 2) mirrorLocal = s - z.s0;
        break;
      }
    }
    own.uPlayerS.value = mirrorLocal;
    own.uPlayerU.value = 0.5 + Math.max(-1, Math.min(1, lat / 3.5)) * 0.34;
    own.uFloorU.value = Math.max(-1, Math.min(1, lat / 2.18));

    // ---- rings
    if (nR > 0) {
      let dirty = false;
      for (let i = 0; i < nR; i++) {
        let v = ringVis[i];
        const tg = ringVisTarget[i];
        if (v !== tg) {
          v += (tg - v) * (1 - Math.exp(-d * 16));
          if (Math.abs(v - tg) < 0.02) v = tg;
          ringVis[i] = v;
          dirty = true;
        }
        if (ringBurst[i] > 0.001) {
          ringBurst[i] *= Math.exp(-d * 3.0);
          if (ringBurst[i] < 0.001) ringBurst[i] = 0;
          dirty = true;
        }
      }
      if (dirty || ringDirty) {
        for (let a = 0; a < ringAttrs.length; a++) ringAttrs[a].needsUpdate = true;
        if (ringDustVisAttr) {
          const arr = ringDustVisAttr.array;
          for (let i = 0; i < nR; i++) {
            const v = Math.max(0, Math.min(1, ringVis[i] + ringBurst[i] * 0.55));
            for (let k = 0; k < DUST_PER_RING; k++) arr[i * DUST_PER_RING + k] = v;
          }
          ringDustVisAttr.needsUpdate = true;
        }
        ringDirty = false;
      }
    }

    // ---- wall-ride trail sparks
    const tw = track.tunnelWeight ? track.tunnelWeight(s) : 0;
    const absLat = Math.abs(lat);
    const onWall = tw > 0.16 && absLat > 2.06;
    if (onWall && !paused && speed > 2.5) {
      const rate = 18 + Math.min(38, speed * 0.55) * (0.65 + 0.6 * (boostVis || 0));
      trailAcc += d * rate * (trailCap / TRAIL_MAX);
      let guard = 0;
      while (trailAcc >= 1 && guard++ < 8) {
        trailAcc -= 1;
        const u = Math.max(0, Math.min(1, (absLat - FLAT) / (LAT_TOP - FLAT)));
        const sign = lat >= 0 ? 1 : -1;
        const p = track.surface(s - rnd() * 0.5, sign * (FLAT + u * (LAT_TOP - FLAT)), {});
        // prefer real rider position when available (handles air / jump)
        const useP = playerPos && Number.isFinite(playerPos.x) && !(state.airActive) && rnd() < 0.75;
        const px = useP ? playerPos.x + (rnd() - 0.5) * 0.3 : p.p.x + p.U.x * 0.1;
        const py = useP ? playerPos.y + 0.25 + rnd() * 0.4 : p.p.y + p.U.y * 0.1;
        const pz = useP ? playerPos.z + (rnd() - 0.5) * 0.3 : p.p.z + p.U.z * 0.1;
        const i = trailHead;
        trailHead = (trailHead + 1) % trailCap;
        trailPos[i * 3] = px;
        trailPos[i * 3 + 1] = py;
        trailPos[i * 3 + 2] = pz;
        const back = 1.6 + rnd() * 3.6;
        const out = 0.4 + rnd() * 1.5;
        const sideV = (rnd() - 0.5) * 2.0;
        trailVel[i * 3] = -p.T.x * back + p.U.x * out + p.R.x * sideV;
        trailVel[i * 3 + 1] = -p.T.y * back + p.U.y * out + p.R.y * sideV + 0.4;
        trailVel[i * 3 + 2] = -p.T.z * back + p.U.z * out + p.R.z * sideV;
        trailLife[i] = 0.32 + rnd() * 0.5;
        trailMax[i] = trailLife[i];
        trailSize[i] = 0.5 + rnd() * 0.75;
        const nearCeil = Math.abs(p.bank) > 1.55;
        if (nearCeil) _col.copy(shared.cur.warm).lerp(shared.cur.rose, 0.5);
        else if (sign > 0) _col.copy(shared.cur.glow).lerp(shared.cur.accent, 0.4);
        else _col.copy(shared.cur.rose).lerp(shared.cur.violet, 0.35);
        trailCol[i * 3] = _col.r * 1.1 + 0.16;
        trailCol[i * 3 + 1] = _col.g * 1.1 + 0.13;
        trailCol[i * 3 + 2] = _col.b * 1.1 + 0.12;
      }
      trailActive = true;
    } else {
      trailAcc = 0;
    }
    let anyTrail = false;
    if (trailActive) {
      for (let i = 0; i < trailCap; i++) {
        if (trailLife[i] <= 0) continue;
        anyTrail = true;
        trailLife[i] -= d;
        const k = Math.exp(-d * 2.0);
        trailVel[i * 3] *= k;
        trailVel[i * 3 + 1] = trailVel[i * 3 + 1] * k - 1.4 * d;
        trailVel[i * 3 + 2] *= k;
        trailPos[i * 3] += trailVel[i * 3] * d;
        trailPos[i * 3 + 1] += trailVel[i * 3 + 1] * d;
        trailPos[i * 3 + 2] += trailVel[i * 3 + 2] * d;
        const l = Math.max(0, trailLife[i] / trailMax[i]);
        trailPosAttrA[i * 3] = trailPos[i * 3];
        trailPosAttrA[i * 3 + 1] = trailPos[i * 3 + 1];
        trailPosAttrA[i * 3 + 2] = trailPos[i * 3 + 2];
        trailColAttrA[i * 3] = trailCol[i * 3];
        trailColAttrA[i * 3 + 1] = trailCol[i * 3 + 1];
        trailColAttrA[i * 3 + 2] = trailCol[i * 3 + 2];
        trailLifeAttrA[i] = l;
        trailSizeAttrA[i] = trailSize[i];
        if (trailLife[i] <= 0) trailLifeAttrA[i] = 0;
      }
      if (anyTrail || trailActive) {
        tPosAttr.needsUpdate = true;
        tColAttr.needsUpdate = true;
        tLifeAttr.needsUpdate = true;
        tSizeAttr.needsUpdate = true;
      }
      trailActive = anyTrail;
    }
  }

  /* ---------------- public actions ---------------- */
  function hasRing(i) {
    const idx = i | 0;
    return idx >= 0 && idx < nR;
  }
  function triggerRing(i) {
    const idx = i | 0;
    if (idx < 0 || idx >= nR) return false;
    if (ringVisTarget[idx] === 0) return false;
    ringVisTarget[idx] = 0;
    ringBurst[idx] = 1;
    ringDirty = true;
    return true;
  }
  function resetRings() {
    for (let i = 0; i < nR; i++) {
      ringVis[i] = 1;
      ringVisTarget[i] = 1;
      ringBurst[i] = 0;
    }
    for (let a = 0; a < ringAttrs.length; a++) ringAttrs[a].needsUpdate = true;
    if (ringDustVisAttr) {
      ringDustVisAttr.array.fill(1);
      ringDustVisAttr.needsUpdate = true;
    }
    ringDirty = false;
  }
  function ringCenter(i, out) {
    out = out || new THREE.Vector3();
    const idx = i | 0;
    if (idx < 0 || idx >= nR) return out.set(0, 0, 0);
    return out.set(ringCenters[idx * 3], ringCenters[idx * 3 + 1], ringCenters[idx * 3 + 2]);
  }
  function ringColor(i) {
    const idx = i | 0;
    if (idx < 0 || idx >= nR) return 0xffd27a;
    return RING_COLOR[rings[idx].kind] || 0xffd27a;
  }
  function getRingState(i) {
    const idx = i | 0;
    if (idx < 0 || idx >= nR) return { vis: 0, target: 0 };
    return { vis: ringVis[idx], target: ringVisTarget[idx], burst: ringBurst[idx] };
  }

  function setQuality(q) {
    const f = { ultra: 1, high: 1, balanced: 0.72, eco: 0.46, lite: 0.25 }[q] || 1;
    if (tDustGeo) tDustGeo.setDrawRange(0, Math.floor(tDustCount * f));
    if (ringDustGeo) ringDustGeo.setDrawRange(0, Math.floor(ringDustCount * f));
    trailCap = Math.max(24, Math.floor(TRAIL_MAX * f));
  }

  function dispose() {
    for (const d of disposables) d && d.dispose && d.dispose();
    group.clear();
  }

  setQuality(quality || 'ultra');

  return {
    group,
    update,
    triggerRing,
    resetRings,
    ringCenter,
    ringColor,
    hasRing,
    getRingState,
    setQuality,
    dispose,
    ringCount: nR,
    tunnelCount: nT
  };
}
