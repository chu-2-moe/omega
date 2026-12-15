/* OMEGA / 虚空骑迹 — star gates (course.gates) and stardust orbs (course.orbs). */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PAL_GLSL, GLSL_NOISE, palUniforms } from './world-shaders.js';

export const GATE_UP = 1.58;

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

/* ---------------------------------------------------------------- ring shader */

const RING_VERT = /* glsl */ `
attribute float aGate;
attribute float aPulse;
attribute float aSeed;
varying vec3 vLocal;
varying vec3 vWorld;
varying vec3 vN;
varying float vPulse;
varying float vGate;
varying float vSeed;
void main() {
  vec4 lp = vec4(position, 1.0);
  lp.xy *= 1.0 + aPulse * 0.045;
  vec4 wp = modelMatrix * instanceMatrix * lp;
  vWorld = wp.xyz;
  vN = normalize(mat3(instanceMatrix) * normal);
  vLocal = position;
  vPulse = aPulse;
  vGate = aGate;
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
varying float vGate;
varying float vSeed;
${GLSL_NOISE}
void main() {
  float ang = atan(vLocal.y, vLocal.x);
  float r = length(vLocal.xy);
  float t = uTime;
  vec3 V = normalize(uCamPos - vWorld);
  float rim = pow(1.0 - clamp(abs(dot(normalize(vN), V)), 0.0, 1.0), 1.6);
  vec3 col;
  if (r > 3.28) {
    // orbiting gems
    col = mix(uPalAccent, uPalWarm, 0.5) * (1.30 + 0.80 * sin(t * 3.6 + ang * 12.0 + vSeed * 6.0));
  } else if (r > 3.0) {
    // outer thin ring with flowing arcs
    float a = pow(0.5 + 0.5 * sin(ang * 7.0 + t * 1.8 + vSeed * 4.0), 3.0);
    col = mix(uPalViolet * 0.78, uPalGlow * 0.95, 0.5 + 0.5 * sin(ang * 3.0 - t + vSeed)) * (0.42 + 0.95 * a);
  } else if (r > 2.55) {
    // main ring: gradient body with motion ticks
    float grad = smoothstep(-2.6, 2.6, vLocal.y);
    float ticks = 0.55 + 0.45 * sin(ang * 13.0 - t * 2.8 + vSeed * 6.0);
    float seg = pow(0.5 + 0.5 * sin(ang * 5.0 + t * 1.4 + vSeed * 2.0), 5.0);
    vec3 base = mix(uPalGlow * 0.82, uPalWarm * 0.72, 0.16 + 0.58 * grad + 0.12 * sin(ang * 4.0 + vSeed * 5.0));
    col = base * (0.72 + 0.38 * ticks) + uPalAccent * seg * 0.95;
  } else {
    // inner ring
    col = mix(uPalGlow * 0.85, uPalAccent * 0.72, 0.4 + 0.3 * sin(ang * 5.0 + t * 1.2)) * (0.62 + 0.44 * sin(ang * 9.0 - t * 2.2 + vSeed * 3.0));
  }
  col += col * rim * 0.5;
  col = mix(col, vec3(1.25, 0.95, 0.6) + uPalAccent * 0.42, clamp(vPulse, 0.0, 1.0) * 0.46) * (1.0 + vPulse * 0.5);
  float dist = distance(uCamPos, vWorld);
  col *= smoothstep(0.6, 2.4, dist);
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  col = mix(col, uFogColor * 1.4 + uPalGlow * 0.04, clamp(fog, 0.0, 0.88));
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

/* ---------------------------------------------------------------- rune shader */

const RUNE_VERT = /* glsl */ `
uniform float uTime;
attribute float aGate;
attribute float aAngle;
attribute float aRadius;
attribute float aGlyph;
attribute float aDir;
attribute float aSize;
attribute float aPulse;
varying vec2 vUv;
varying vec3 vWorld;
varying float vPulse;
varying float vGate;
varying float vAngle;
varying float vGlyph;
void main() {
  float ang = aAngle + uTime * aDir * 0.34;
  float ca = cos(ang), sa = sin(ang);
  vec3 radial = vec3(ca, sa, 0.0);
  vec3 tang = vec3(-sa, ca, 0.0);
  vec3 center = radial * aRadius;
  float sz = 0.44 * aSize * (1.0 + 0.3 * aPulse);
  vec3 lp = center + tang * position.x * sz + radial * position.y * sz * 1.3 + vec3(0.0, 0.0, 0.075);
  vec4 wp = modelMatrix * instanceMatrix * vec4(lp, 1.0);
  vWorld = wp.xyz;
  vUv = uv;
  vPulse = aPulse;
  vGate = aGate;
  vAngle = aAngle;
  vGlyph = aGlyph;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const RUNE_FRAG = /* glsl */ `
precision highp float;
${PAL_GLSL}
uniform sampler2D uAtlas;
varying vec2 vUv;
varying vec3 vWorld;
varying float vPulse;
varying float vGate;
varying float vAngle;
varying float vGlyph;
void main() {
  float col = mod(vGlyph, 4.0);
  float row = floor(vGlyph / 4.0);
  vec2 auv = vec2((col + vUv.x) * 0.25, (1.0 - row) * 0.5 + vUv.y * 0.5);
  float a = texture2D(uAtlas, auv).a;
  if (a < 0.02) discard;
  vec3 tint = mix(uPalAccent * 0.98, uPalGlow * 0.92, 0.35 + 0.32 * sin(vGate * 2.7 + vAngle));
  tint = mix(tint, vec3(1.15, 0.88, 0.56), clamp(vPulse, 0.0, 1.0) * 0.44);
  float dist = distance(uCamPos, vWorld);
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  float fade = 1.0 - clamp(fog, 0.0, 0.88);
  float tw = 0.72 + 0.28 * sin(uTime * 2.1 + vGate * 1.9 + vAngle * 3.0);
  gl_FragColor = vec4(tint * a * (1.0 + 0.55 * vPulse) * tw * fade * smoothstep(0.7, 3.0, dist), 1.0);
}
`;

/* ---------------------------------------------------------------- glow shader */

const GLOW_VERT = /* glsl */ `
attribute float aPulse;
attribute float aGate;
attribute float aSeed;
varying vec2 vUv;
varying vec3 vWorld;
varying float vPulse;
varying float vGate;
varying float vSeed;
void main() {
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vUv = uv;
  vPulse = aPulse;
  vGate = aGate;
  vSeed = aSeed;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const GLOW_FRAG = /* glsl */ `
precision highp float;
${PAL_GLSL}
varying vec2 vUv;
varying vec3 vWorld;
varying float vPulse;
varying float vGate;
varying float vSeed;
void main() {
  vec2 q = vUv - 0.5;
  float r = length(q) * 2.0;
  float ang = atan(q.y, q.x);
  float ring1 = exp(-pow((r - 0.579) / 0.028, 2.0));
  float ring2 = exp(-pow((r - 0.676) / 0.07, 2.0));
  float swirl = 0.5 + 0.5 * sin(ang * 5.0 - r * 12.0 + uTime * 2.0 + vSeed * 5.0);
  float membrane = (1.0 - smoothstep(0.0, 0.60, r)) * (0.28 + 0.22 * sin(ang * 6.0 + uTime * 1.5 + vSeed * 4.0)) * (0.45 + 0.55 * swirl);
  float halo = exp(-r * r * 3.0) * 0.5;
  float a = ring1 * 0.46 + ring2 * 0.18 + membrane * 0.20 + halo * 0.26;
  vec3 tint = mix(uPalGlow, uPalAccent, 0.35 + 0.22 * sin(vGate * 3.1 + 0.5));
  vec3 col = tint * a * (0.34 + 0.55 * vPulse + 0.10 * uDrama);
  float waveR = 0.58 + (1.0 - vPulse) * 0.40;
  float wave = exp(-pow((r - waveR) / 0.038, 2.0)) * smoothstep(0.0, 0.10, vPulse);
  col += (uPalAccent * 0.85 + vec3(0.4)) * wave * (0.45 + 0.7 * vPulse);
  col *= 1.0 - smoothstep(0.92, 1.0, r);
  float dist = distance(uCamPos, vWorld);
  col *= smoothstep(0.55, 2.6, dist);
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  col *= 1.0 - clamp(fog, 0.0, 0.92);
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

/* ---------------------------------------------------------------- decal shader */

const DECAL_VERT = /* glsl */ `
attribute float aGate;
attribute float aPulse;
attribute float aSeed;
varying vec2 vUv;
varying vec3 vWorld;
varying float vPulse;
varying float vGate;
varying float vSeed;
void main() {
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vUv = uv;
  vPulse = aPulse;
  vGate = aGate;
  vSeed = aSeed;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const DECAL_FRAG = /* glsl */ `
precision highp float;
${PAL_GLSL}
uniform sampler2D uSigil;
varying vec2 vUv;
varying vec3 vWorld;
varying float vPulse;
varying float vGate;
varying float vSeed;
void main() {
  vec2 q = vUv - 0.5;
  float a = uTime * 0.20 + vSeed * 3.0;
  float ca = cos(a), sa = sin(a);
  q = mat2(ca, -sa, sa, ca) * q;
  q *= 1.0 + 0.04 * sin(uTime * 1.3 + vSeed * 5.0);
  vec2 uv = q + 0.5;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) discard;
  float sig = texture2D(uSigil, uv).a;
  if (sig < 0.01) discard;
  float pulse = clamp(vPulse, 0.0, 1.0);
  vec3 tint = mix(uPalGlow, uPalAccent, 0.38 + 0.3 * sin(vGate * 2.3));
  float dist = distance(uCamPos, vWorld);
  float fade = 1.0 - smoothstep(45.0, 130.0, dist) * 0.7;
  vec3 col = tint * sig * (0.46 + 0.24 * sin(uTime * 2.0 + vGate)) * fade;
  col = mix(col, vec3(1.0, 0.78, 0.5) + uPalAccent * 0.45, pulse * 0.46) * (1.0 + pulse * 0.55);
  col *= smoothstep(0.9, 3.4, dist);
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  col *= 1.0 - clamp(fog, 0.0, 0.9);
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

/* ---------------------------------------------------------------- orb shader */

const ORB_VERT = /* glsl */ `
uniform float uTime;
uniform float uPixelRatio;
uniform float uDrama;
uniform vec3 uPalGlow;
uniform vec3 uPalAccent;
uniform vec3 uPalWarm;
attribute float aPhase;
attribute float aTint;
attribute float aVis;
attribute float aPulse;
attribute float aSize;
varying vec3 vCol;
varying float vFade;
void main() {
  vec3 wp = position;
  wp.y += sin(uTime * 1.6 + aPhase) * 0.13;
  wp.x += sin(uTime * 0.9 + aPhase * 1.7) * 0.09;
  vec4 mv = viewMatrix * vec4(wp, 1.0);
  float dist = max(-mv.z, 0.1);
  float vis = clamp(aVis, 0.0, 1.0);
  float fade = smoothstep(0.0, 0.3, vis + aPulse * 0.8);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(aSize * 860.0 * uPixelRatio / dist, 2.0, 140.0) * (1.0 + 0.9 * aPulse) * fade;
  vec3 tint = mix(uPalAccent, uPalGlow, 0.35 + 0.3 * aTint);
  tint = mix(tint, uPalWarm, smoothstep(0.72, 1.0, aTint) * 0.55);
  float tw = 0.78 + 0.22 * sin(uTime * 2.4 + aPhase * 2.0);
  vCol = tint * (0.82 + 0.34 * tw) * (1.0 + 0.30 * uDrama) * (1.0 + 0.9 * aPulse);
  vFade = fade;
}
`;

const ORB_FRAG = /* glsl */ `
precision highp float;
varying vec3 vCol;
varying float vFade;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float d = length(p) * 2.0;
  if (d > 1.0) discard;
  float core = exp(-d * d * 38.0);
  float glow = exp(-d * d * 5.0) * 0.55;
  float star = (exp(-abs(p.x) * 46.0) * exp(-abs(p.y) * 9.0) + exp(-abs(p.y) * 46.0) * exp(-abs(p.x) * 9.0)) * 0.42;
  float a = core * 0.98 + glow * 0.34 + star * 0.68;
  gl_FragColor = vec4(vCol * a * vFade, 1.0);
}
`;

/* ================================================================== factory */

export function createGates({ THREE, shared, track, course, runeTex, sigilTex }) {
  const U = shared.U;
  const group = new THREE.Group();
  group.name = 'world-gates';
  const disposables = [];
  const keep = (x) => { disposables.push(x); return x; };
  const rnd = mrandom(0x9e3779b1);

  const gates = course.gates;
  const nG = gates.length;
  const gatePos = new Float32Array(nG * 3);
  const gateMats = [];
  const gateSeed = new Float32Array(nG);
  const gatePulse = new Float32Array(nG);
  const basis = { px: 0, py: 0, pz: 0, rx: 0, ry: 0, rz: 0, ux: 0, uy: 0, uz: 0, tx: 0, ty: 0, tz: 0 };
  const _f = { p: { x: 0, y: 0, z: 0 }, T: { x: 0, y: 0, z: 0 }, R: { x: 0, y: 0, z: 0 }, heading: 0, pitch: 0, curv: 0 };

  function computeBasis(s, lat, up) {
    const f = track.frame(s, _f);
    const rx = f.R.x, rz = f.R.z;
    const tx = f.T.x, ty = f.T.y, tz = f.T.z;
    const ux = ty * rz;
    const uy = tz * rx - tx * rz;
    const uz = -ty * rx;
    basis.px = f.p.x + rx * lat + ux * up;
    basis.py = f.p.y + uy * up;
    basis.pz = f.p.z + rz * lat + uz * up;
    basis.rx = rx; basis.ry = 0; basis.rz = rz;
    basis.ux = ux; basis.uy = uy; basis.uz = uz;
    basis.tx = tx; basis.ty = ty; basis.tz = tz;
    return basis;
  }
  function basisMatrix(m, b) {
    m.set(
      b.rx, b.ux, b.tx, b.px,
      b.ry, b.uy, b.ty, b.py,
      b.rz, b.uz, b.tz, b.pz,
      0, 0, 0, 1
    );
  }

  const _m = new THREE.Matrix4();
  for (let i = 0; i < nG; i++) {
    const g = gates[i];
    computeBasis(g.s, g.lat, GATE_UP + 0.04);
    gatePos[i * 3] = basis.px;
    gatePos[i * 3 + 1] = basis.py;
    gatePos[i * 3 + 2] = basis.pz;
    basisMatrix(_m, basis);
    gateMats.push(_m.clone());
    gateSeed[i] = rnd() * 6.28;
  }

  /* ---- gate ring ---- */
  {
    const geo = keep((() => {
      const parts = [];
      parts.push(new THREE.TorusGeometry(2.72, 0.075, 8, 96).toNonIndexed());
      parts.push(new THREE.TorusGeometry(2.48, 0.02, 5, 72).toNonIndexed());
      parts.push(new THREE.TorusGeometry(3.18, 0.03, 6, 80).toNonIndexed());
      const gem = new THREE.OctahedronGeometry(0.085, 0);
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2 + 0.26;
        const gm = gem.clone();
        gm.translate(Math.cos(a) * 3.42, Math.sin(a) * 3.42, 0);
        parts.push(gm);
      }
      gem.dispose();
      const merged = mergeGeometries(parts, false);
      for (const p of parts) p.dispose();
      return merged;
    })());
    geo.setAttribute('aGate', new THREE.InstancedBufferAttribute(new Float32Array(gates.map((_, i) => i)), 1));
    geo.setAttribute('aPulse', new THREE.InstancedBufferAttribute(gatePulse, 1));
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(gateSeed, 1));
    const mat = keep(new THREE.ShaderMaterial({
      uniforms: palUniforms(U),
      vertexShader: RING_VERT,
      fragmentShader: RING_FRAG,
      side: THREE.DoubleSide,
      fog: false
    }));
    const mesh = new THREE.InstancedMesh(geo, mat, nG);
    for (let i = 0; i < nG; i++) mesh.setMatrixAt(i, gateMats[i]);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.name = 'gate-rings';
    group.add(mesh);
  }

  /* ---- gate runes ---- */
  let runePulseAttr = null;
  const runeGateIdx = [];
  {
    const quads = 14;
    const count = nG * quads;
    const angle = new Float32Array(count);
    const radius = new Float32Array(count);
    const glyph = new Float32Array(count);
    const dir = new Float32Array(count);
    const size = new Float32Array(count);
    const pulse = new Float32Array(count);
    const gate = new Float32Array(count);
    let q = 0;
    for (let i = 0; i < nG; i++) {
      for (let k = 0; k < 8; k++) {
        angle[q] = (k / 8) * Math.PI * 2 + rnd() * 0.18;
        radius[q] = 3.62 + rnd() * 0.08;
        glyph[q] = Math.floor(rnd() * 8);
        dir[q] = k % 2 === 0 ? 1 : -1;
        size[q] = 0.9 + rnd() * 0.4;
        gate[q] = i;
        runeGateIdx.push(i);
        q++;
      }
      for (let k = 0; k < 6; k++) {
        angle[q] = (k / 6) * Math.PI * 2 + 0.3 + rnd() * 0.15;
        radius[q] = 2.28;
        glyph[q] = Math.floor(rnd() * 8);
        dir[q] = k % 2 === 0 ? -1 : 1;
        size[q] = 0.72 + rnd() * 0.28;
        gate[q] = i;
        runeGateIdx.push(i);
        q++;
      }
    }
    const geo = keep(new THREE.PlaneGeometry(1, 1));
    geo.setAttribute('aGate', new THREE.InstancedBufferAttribute(gate, 1));
    geo.setAttribute('aAngle', new THREE.InstancedBufferAttribute(angle, 1));
    geo.setAttribute('aRadius', new THREE.InstancedBufferAttribute(radius, 1));
    geo.setAttribute('aGlyph', new THREE.InstancedBufferAttribute(glyph, 1));
    geo.setAttribute('aDir', new THREE.InstancedBufferAttribute(dir, 1));
    geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 1));
    runePulseAttr = new THREE.InstancedBufferAttribute(pulse, 1);
    geo.setAttribute('aPulse', runePulseAttr);
    const mat = keep(new THREE.ShaderMaterial({
      uniforms: { ...palUniforms(U), uAtlas: { value: runeTex } },
      vertexShader: RUNE_VERT,
      fragmentShader: RUNE_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      fog: false
    }));
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    // all runes of gate i share gate i's transform
    for (let i = 0; i < count; i++) mesh.setMatrixAt(i, gateMats[runeGateIdx[i]]);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.renderOrder = 7;
    mesh.name = 'gate-runes';
    group.add(mesh);
  }

  /* ---- gate glow / membrane / shockwave quad ---- */
  {
    const geo = keep(new THREE.PlaneGeometry(9.4, 9.4));
    geo.setAttribute('aGate', new THREE.InstancedBufferAttribute(new Float32Array(gates.map((_, i) => i)), 1));
    geo.setAttribute('aPulse', new THREE.InstancedBufferAttribute(gatePulse, 1));
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(gateSeed, 1));
    const mat = keep(new THREE.ShaderMaterial({
      uniforms: palUniforms(U),
      vertexShader: GLOW_VERT,
      fragmentShader: GLOW_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      fog: false
    }));
    const mesh = new THREE.InstancedMesh(geo, mat, nG);
    for (let i = 0; i < nG; i++) mesh.setMatrixAt(i, gateMats[i]);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    mesh.name = 'gate-glow';
    group.add(mesh);
  }

  /* ---- gate floor sigil decal ---- */
  {
    const geo = keep(new THREE.PlaneGeometry(5.9, 5.9));
    const decalMats = [];
    for (let i = 0; i < nG; i++) {
      const g = gates[i];
      computeBasis(g.s, g.lat, 0.085);
      // local X -> right, local Y -> tangent, local Z -> up-ish (DoubleSide, winding irrelevant)
      _m.set(
        basis.rx, basis.tx, basis.ux, basis.px,
        0, basis.ty, basis.uy, basis.py,
        basis.rz, basis.tz, basis.uz, basis.pz,
        0, 0, 0, 1
      );
      decalMats.push(_m.clone());
    }
    geo.setAttribute('aGate', new THREE.InstancedBufferAttribute(new Float32Array(gates.map((_, i) => i)), 1));
    geo.setAttribute('aPulse', new THREE.InstancedBufferAttribute(gatePulse, 1));
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(gateSeed, 1));
    const mat = keep(new THREE.ShaderMaterial({
      uniforms: { ...palUniforms(U), uSigil: { value: sigilTex } },
      vertexShader: DECAL_VERT,
      fragmentShader: DECAL_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      fog: false
    }));
    const mesh = new THREE.InstancedMesh(geo, mat, nG);
    for (let i = 0; i < nG; i++) mesh.setMatrixAt(i, decalMats[i]);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    mesh.name = 'gate-decals';
    group.add(mesh);
  }

  /* ---- orbs ---- */
  const orbs = course.orbs;
  const nO = orbs.length;
  const orbPositions = new Float32Array(nO * 3);
  const orbPhase = new Float32Array(nO);
  const orbTint = new Float32Array(nO);
  const orbSize = new Float32Array(nO);
  const orbVis = new Float32Array(nO).fill(1);
  const orbVisTarget = new Float32Array(nO).fill(1);
  const orbPulse = new Float32Array(nO);
  let orbVisAttr, orbPulseAttr;
  {
    for (let i = 0; i < nO; i++) {
      const o = orbs[i];
      const p = track.point(o.s, o.lat, o.y + 0.05);
      orbPositions[i * 3] = p.x;
      orbPositions[i * 3 + 1] = p.y;
      orbPositions[i * 3 + 2] = p.z;
      orbPhase[i] = i * 0.73 + 0.4;
      orbTint[i] = rnd();
      orbSize[i] = 0.52 + rnd() * 0.22;
    }
    const geo = keep(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(orbPositions, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(orbPhase, 1));
    geo.setAttribute('aTint', new THREE.BufferAttribute(orbTint, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(orbSize, 1));
    orbVisAttr = new THREE.BufferAttribute(orbVis, 1);
    orbVisAttr.setUsage(THREE.DynamicDrawUsage);
    orbPulseAttr = new THREE.BufferAttribute(orbPulse, 1);
    orbPulseAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aVis', orbVisAttr);
    geo.setAttribute('aPulse', orbPulseAttr);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 4, 1200), 1600);
    const mat = keep(new THREE.ShaderMaterial({
      uniforms: {
        uTime: U.uTime,
        uDrama: U.uDrama,
        uPixelRatio: U.uPixelRatio,
        uPalGlow: U.uPalGlow,
        uPalAccent: U.uPalAccent,
        uPalWarm: U.uPalWarm
      },
      vertexShader: ORB_VERT,
      fragmentShader: ORB_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      fog: false
    }));
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 9;
    pts.name = 'stardust-orbs';
    group.add(pts);
  }

  /* ---- pulse bookkeeping ---- */
  let anyPulse = false;
  let attrGatePulse = null;
  // find the attribute objects which reference gatePulse; geometry attributes were created
  // with the same Float32Array (no copy), so mutate in place and flag needsUpdate.
  const pulseAttrs = [];
  group.traverse((o) => {
    if (o.isInstancedMesh && o.geometry && o.geometry.attributes.aPulse) {
      const a = o.geometry.attributes.aPulse;
      if (a.array === gatePulse) pulseAttrs.push(a);
    }
  });

  function triggerGate(i, quality) {
    const idx = i | 0;
    if (idx < 0 || idx >= nG) return;
    let p = 0.72;
    if (quality === 'perfect' || quality === 2 || quality === true) p = 1.0;
    else if (typeof quality === 'number') p = Math.max(0.45, Math.min(1, quality / 2));
    gatePulse[idx] = Math.max(gatePulse[idx], p);
    anyPulse = true;
  }

  function triggerOrb(i) {
    const idx = i | 0;
    if (idx < 0 || idx >= nO) return;
    orbVisTarget[idx] = 0;
    orbPulse[idx] = Math.max(orbPulse[idx], 1);
    orbPulseAttr.needsUpdate = true;
  }

  function resetOrbs() {
    for (let i = 0; i < nO; i++) {
      orbVisTarget[i] = 1;
      orbVis[i] = 1;
      orbPulse[i] = 0;
    }
    orbVisAttr.needsUpdate = true;
    orbPulseAttr.needsUpdate = true;
  }

  function resetGates() {
    for (let i = 0; i < nG; i++) gatePulse[i] = 0;
    for (const a of pulseAttrs) a.needsUpdate = true;
    if (runePulseAttr) {
      runePulseAttr.array.fill(0);
      runePulseAttr.needsUpdate = true;
    }
    anyPulse = false;
  }

  function update(dt) {
    // gates
    let changed = false;
    if (anyPulse) {
      let live = false;
      for (let i = 0; i < nG; i++) {
        if (gatePulse[i] > 0.0008) {
          gatePulse[i] *= Math.exp(-dt * 2.3);
          if (gatePulse[i] < 0.0008) gatePulse[i] = 0;
          else live = true;
          changed = true;
        }
      }
      for (const a of pulseAttrs) a.needsUpdate = true;
      // runes
      if (runePulseAttr) {
        const arr = runePulseAttr.array;
        for (let q = 0; q < arr.length; q++) arr[q] = gatePulse[runeGateIdx[q]];
        runePulseAttr.needsUpdate = true;
      }
      anyPulse = live;
    }
    // orbs
    let orbDirty = false;
    for (let i = 0; i < nO; i++) {
      let v = orbVis[i];
      const t = orbVisTarget[i];
      if (v !== t) {
        v += (t - v) * (1 - Math.exp(-dt * 14));
        if (Math.abs(v - t) < 0.01) v = t;
        orbVis[i] = v;
        orbDirty = true;
      }
      if (orbPulse[i] > 0.001) {
        orbPulse[i] *= Math.exp(-dt * 3.6);
        if (orbPulse[i] < 0.001) orbPulse[i] = 0;
        orbDirty = true;
      }
    }
    if (orbDirty) {
      orbVisAttr.needsUpdate = true;
      orbPulseAttr.needsUpdate = true;
    }
  }

  function gateCenter(i, out) {
    out = out || new THREE.Vector3();
    return out.set(gatePos[i * 3], gatePos[i * 3 + 1], gatePos[i * 3 + 2]);
  }
  function orbCenter(i, out) {
    out = out || new THREE.Vector3();
    return out.set(orbPositions[i * 3], orbPositions[i * 3 + 1], orbPositions[i * 3 + 2]);
  }
  function getGatePulse(i) {
    return gatePulse[i] || 0;
  }

  function dispose() {
    for (const d of disposables) d.dispose && d.dispose();
    group.clear();
  }

  return {
    group,
    update,
    triggerGate,
    triggerOrb,
    resetOrbs,
    resetGates,
    gateCenter,
    orbCenter,
    getGatePulse,
    dispose
  };
}
