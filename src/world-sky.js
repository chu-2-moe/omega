/* OMEGA / 虚空骑迹 — deep-space sky: nebula, aurora, eclipse, stars, meteors + PMREM env source. */
import { GLSL_NOISE, PAL_GLSL, palUniforms } from './world-shaders.js';

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vDir = wp.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const SKY_FRAG = /* glsl */ `
precision highp float;
${PAL_GLSL}
uniform vec3 uEclipseDir;
varying vec3 vDir;
${GLSL_NOISE}

float meteor(vec3 d, vec3 A, vec3 B, float seed) {
  float period = 9.5 + seed * 5.0;
  float ph = fract(uTime / period + seed * 0.37);
  float travel = ph / 0.085;
  float act = smoothstep(0.0, 0.10, travel) * (1.0 - smoothstep(0.84, 1.0, travel));
  if (act <= 0.001) return 0.0;
  vec3 ab = B - A;
  float u = clamp(dot(d - A, ab) / dot(ab, ab), 0.0, 1.0);
  float head = clamp(travel, 0.0, 1.0);
  float trail = smoothstep(head - 0.17, head, u) * (1.0 - smoothstep(head, head + 0.015, u));
  vec3 near = normalize(mix(A, B, u));
  float ang = acos(clamp(dot(d, near), -1.0, 1.0));
  float core = exp(-pow(ang / 0.009, 2.0));
  float halo = exp(-ang / 0.040);
  return (core + halo * 0.22) * trail * act;
}

void main() {
  vec3 d = normalize(vDir);
  float el = max(d.y, 0.0);
  float az = atan(d.x, d.z);
  float hz = exp(-el * 6.0);
  float z = smoothstep(0.0, 0.62, el);

  // ---- base gradient
  vec3 col = mix(uPalMid * 0.72, uPalTop * 0.55, z);
  col = mix(col, uPalHorizon * 0.62, hz * 0.82);
  col += uPalGlow * 0.030 * hz * hz;   // cool teal lift right on the horizon

  // ---- nebula (projected upper hemisphere, no seam)
  vec2 np = d.xz / (el + 0.36);
  float n1 = fbm(np * 0.80 + vec2(uTime * 0.005, 0.0));
  float n2 = fbm(np * 2.05 - vec2(uTime * 0.008, 3.7));
  float n3 = fbm(np * 4.70 + vec2(1.3, -uTime * 0.011));
  float nebula = smoothstep(0.43, 0.86, n1 * 0.62 + n2 * 0.38);
  float wisps = smoothstep(0.34, 0.88, n2 * 0.60 + n3 * 0.40);
  vec3 nebCol = mix(uPalViolet * 0.115, uPalRose * 0.075, smoothstep(0.30, 0.82, n2));
  nebCol += uPalGlow * 0.04 * smoothstep(0.58, 0.96, n3);
  col += nebCol * nebula * (0.55 + 0.85 * wisps) * (0.30 + 0.70 * smoothstep(0.01, 0.34, el)) * (1.0 + 0.55 * uDrama);
  col *= mix(1.0, 0.58, smoothstep(0.52, 0.92, n3) * 0.55);

  // ---- aurora: tall curtains made of vertical rays
  float aurMask = smoothstep(0.015, 0.09, el) * (1.0 - smoothstep(0.72, 1.0, el));
  float aBase = 0.125 + 0.055 * sin(az * 2.3 + uTime * 0.10) + 0.028 * sin(az * 5.1 - uTime * 0.17 + 1.4);
  float hAbove = el - aBase;
  float topR = 0.13 + 0.13 * vnoise(vec2(az * 3.6 - uTime * 0.12, 2.0));
  float curtain = smoothstep(-0.012, 0.030, hAbove) * exp(-max(hAbove, 0.0) * 9.0);
  curtain *= 1.0 - smoothstep(topR * 0.55, topR * 1.35, hAbove);
  float rayN = fbm(vec2(az * 9.0 + uTime * 0.22, hAbove * 6.0 - uTime * 0.30));
  float rayH = 0.55 + 0.45 * sin(az * 24.0 + rayN * 12.0 + uTime * 0.85);
  float rayV = 0.55 + 0.45 * vnoise(vec2(az * 20.0 + uTime * 0.32, hAbove * 7.0 - uTime * 0.55));
  float curtainI = curtain * (0.22 + 0.78 * smoothstep(0.40, 0.92, rayH * 0.52 + rayV * 0.48));
  vec3 aurCol = mix(uPalGlow, uPalViolet, 0.20 + 0.22 * sin(az * 2.0 + 0.6));
  col += aurCol * curtainI * aurMask * uAurora * (0.46 + 0.30 * uDrama);

  float aBase2 = 0.36 + 0.09 * sin(az * 1.7 - uTime * 0.08 + 2.2);
  float h2 = el - aBase2;
  float curtain2 = smoothstep(-0.02, 0.03, h2) * exp(-max(h2, 0.0) * 11.0);
  float ray2 = 0.5 + 0.5 * sin(az * 17.0 - uTime * 0.55 + fbm(vec2(az * 7.0, h2 * 6.0 + uTime * 0.1)) * 7.0);
  col += mix(uPalRose, uPalViolet, 0.55) * curtain2 * ray2 * aurMask * uAurora * (0.18 + 0.16 * uDrama);

  // low horizon aurora glow
  float lowA = exp(-pow((el - 0.05) / 0.075, 2.0)) * (0.5 + 0.5 * sin(az * 13.0 + uTime * 0.3 + fbm(vec2(az * 4.0, uTime * 0.05)) * 5.0));
  col += mix(uPalGlow, uPalAccent, 0.22) * lowA * aurMask * 0.10 * uAurora;

  // ---- eclipse / dying sun
  vec3 ed = normalize(uEclipseDir);
  float ang = acos(clamp(dot(d, ed), -1.0, 1.0));
  float r0 = 0.052 + 0.014 * uEclipse;
  float disc = 1.0 - smoothstep(r0 - 0.004, r0 + 0.004, ang);
  float rim = exp(-pow((ang - r0) / 0.007, 2.0));
  float corona = exp(-max(ang - r0, 0.0) * 16.0) * (0.55 + 0.45 * vnoise(vec2(az * 16.0, el * 16.0 + uTime * 0.10)));
  float halo = exp(-ang * 3.4);
  col = mix(col, vec3(0.002, 0.003, 0.008), disc * uEclipse * 0.98);
  vec3 eclCol = mix(uPalWarm, uPalAccent, 0.58) + uPalGlow * 0.28;
  col += eclCol * (rim * 3.4 + corona * 0.50) * uEclipse;
  // wide halo is kept cool (violet/glow) so the horizon stays deep indigo/teal
  col += mix(uPalGlow, uPalViolet, 0.45) * halo * 0.085 * uEclipse;
  vec3 ed2 = normalize(ed + vec3(0.062, 0.070, 0.0));
  float dspot = exp(-pow(acos(clamp(dot(d, ed2), -1.0, 1.0)) / 0.016, 2.0));
  col += vec3(1.0, 0.86, 0.62) * dspot * 2.5 * uEclipse;

  // ---- dawn warmth (sector 3)
  float dawnBand = exp(-el * (5.0 - 2.2 * uDawn)) * exp(-pow(az / 1.15, 2.0));
  col += mix(uPalWarm, uPalAccent, 0.5) * dawnBand * (0.03 + 0.34 * uDawn);
  float dawnHaze = exp(-el * 15.0) * (0.35 + 0.65 * exp(-pow(az / 1.8, 2.0)));
  col += mix(uPalWarm, uPalRose, 0.35) * dawnHaze * (0.02 + 0.13 * uDawn);

  // ---- meteors
  float mm = 0.0;
  mm += meteor(d, normalize(vec3(0.82, 0.60, 0.28)), normalize(vec3(0.10, 0.19, 0.97)), 0.35);
  mm += meteor(d, normalize(vec3(-0.72, 0.55, 0.32)), normalize(vec3(-0.12, 0.17, 0.97)), 0.83);
  mm *= smoothstep(0.03, 0.14, d.y);
  col += vec3(1.0, 0.88, 0.72) * mm * (2.2 + 1.0 * uDrama);

  // below horizon fallback (mostly hidden by the sea)
  col = mix(col, uPalHorizon * 0.45, smoothstep(0.0, -0.22, d.y));

  // dither to break up dark gradients
  col += (hash21(gl_FragCoord.xy + fract(uTime) * 31.7) - 0.5) * 0.003;
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

const STAR_VERT = /* glsl */ `
uniform float uTime;
uniform float uPixelRatio;
uniform float uDrama;
uniform vec3 uPalAccent;
uniform vec3 uPalGlow;
attribute float aSize;
attribute float aBright;
attribute float aPhase;
attribute float aTw;
attribute float aTint;
varying vec3 vCol;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * viewMatrix * wp;
  float tw = 0.68 + 0.32 * sin(uTime * aTw + aPhase);
  gl_PointSize = aSize * uPixelRatio * (0.72 + 0.42 * tw) * (1.0 + 0.22 * uDrama) * (900.0 / 900.0);
  vec3 base = mix(vec3(0.82, 0.90, 1.0), uPalAccent, aTint * 0.85);
  base = mix(base, uPalGlow, smoothstep(0.55, 0.95, aTint) * 0.5);
  vCol = base * aBright * (0.55 + 0.85 * tw) * (1.0 + 0.35 * uDrama);
}
`;

const STAR_FRAG = /* glsl */ `
precision highp float;
varying vec3 vCol;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float d = length(p) * 2.0;
  float a = exp(-d * d * 6.5);
  float core = exp(-d * d * 26.0);
  vec3 c = vCol * (a * 0.85 + core * 1.5);
  if (d > 1.0) discard;
  gl_FragColor = vec4(c, 1.0);
}
`;

const ENV_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vDir = wp.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const ENV_FRAG = /* glsl */ `
precision highp float;
${PAL_GLSL}
uniform vec3 uEclipseDir;
varying vec3 vDir;
${GLSL_NOISE}
void main() {
  vec3 d = normalize(vDir);
  float el = max(d.y, 0.0);
  float az = atan(d.x, d.z);
  vec3 col = mix(uPalMid * 5.0, uPalTop * 3.6, smoothstep(0.0, 0.6, el));
  col = mix(col, uPalHorizon * 3.6, exp(-el * 6.5) * 0.9);
  // aurora band
  float a1 = 0.20 + 0.08 * sin(az * 3.0) + 0.04 * sin(az * 7.0 + 1.3);
  float band1 = exp(-pow((el - a1) / 0.075, 2.0));
  col += mix(uPalGlow, uPalViolet, 0.3) * band1 * (0.8 + 0.6 * vnoise(vec2(az * 24.0, el * 5.0))) * 2.6 * uAurora;
  float band2 = exp(-pow((el - 0.44) / 0.10, 2.0));
  col += mix(uPalRose, uPalViolet, 0.4) * band2 * 1.4 * uAurora;
  // eclipse blaze
  float ang = acos(clamp(dot(d, normalize(uEclipseDir)), -1.0, 1.0));
  col += (mix(uPalWarm, uPalAccent, 0.6) + uPalGlow * 0.3) * (exp(-ang * 9.0) * 9.0 + exp(-ang * 2.2) * 2.2) * uEclipse;
  // warm ground bounce / bridge glow band toward -Y
  col += uPalGlow * 0.35 * exp(-pow((el - 0.02) / 0.05, 2.0)) * exp(-pow(az / 1.0, 2.0));
  col += mix(uPalWarm, uPalRose, 0.4) * 0.5 * (1.0 - smoothstep(0.0, -0.4, d.y)) * 0.4;
  // dark nadir so PBR reflections have contrast
  col *= mix(1.0, 0.12, smoothstep(0.0, -0.35, d.y));
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createSky({ THREE, shared, maxStars = 4200 }) {
  const U = shared.U;
  const group = new THREE.Group();
  group.name = 'world-sky';

  // ---- sky dome
  const domeGeo = new THREE.SphereGeometry(2800, 48, 28);
  const domeMat = new THREE.ShaderMaterial({
    uniforms: {
      ...palUniforms(U),
      uEclipseDir: { value: new THREE.Vector3(0.27, 0.33, 0.90).normalize() }
    },
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false
  });
  const dome = new THREE.Mesh(domeGeo, domeMat);
  dome.frustumCulled = false;
  dome.renderOrder = -1000;
  dome.matrixAutoUpdate = false;
  dome.name = 'sky-dome';
  group.add(dome);

  // ---- stars
  const rnd = mulberry32(0x0f3a91);
  const bandN = new THREE.Vector3(0.46, 0.72, -0.22).normalize();
  const pos = new Float32Array(maxStars * 3);
  const aSize = new Float32Array(maxStars);
  const aBright = new Float32Array(maxStars);
  const aPhase = new Float32Array(maxStars);
  const aTw = new Float32Array(maxStars);
  const aTint = new Float32Array(maxStars);
  let n = 0;
  let guard = 0;
  while (n < maxStars && guard++ < maxStars * 24) {
    // random direction on sphere
    const u = rnd() * 2 - 1;
    const th = rnd() * Math.PI * 2;
    const r = Math.sqrt(Math.max(0, 1 - u * u));
    const dx = r * Math.cos(th);
    const dy = u;
    const dz = r * Math.sin(th);
    if (dy < 0.012) continue;
    const band = Math.exp(-Math.pow((dx * bandN.x + dy * bandN.y + dz * bandN.z) / 0.24, 2));
    if (rnd() > 0.22 + 0.78 * band) continue;
    const R = 2620;
    pos[n * 3] = dx * R;
    pos[n * 3 + 1] = dy * R;
    pos[n * 3 + 2] = dz * R;
    const big = Math.pow(rnd(), 4.0);
    aSize[n] = 0.85 + big * 4.2;
    aBright[n] = 0.42 + Math.pow(rnd(), 2.4) * 1.9 + big * 1.3;
    aPhase[n] = rnd() * Math.PI * 2;
    aTw[n] = 0.4 + rnd() * 2.2;
    aTint[n] = rnd();
    n++;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
  starGeo.setAttribute('aBright', new THREE.BufferAttribute(aBright, 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(aPhase, 1));
  starGeo.setAttribute('aTw', new THREE.BufferAttribute(aTw, 1));
  starGeo.setAttribute('aTint', new THREE.BufferAttribute(aTint, 1));
  starGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3000);
  const starUniforms = {
    uTime: U.uTime,
    uPixelRatio: U.uPixelRatio,
    uDrama: U.uDrama,
    uPalAccent: U.uPalAccent,
    uPalGlow: U.uPalGlow
  };
  const starMat = new THREE.ShaderMaterial({
    uniforms: starUniforms,
    vertexShader: STAR_VERT,
    fragmentShader: STAR_FRAG,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    fog: false
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  stars.renderOrder = -900;
  stars.name = 'sky-stars';
  group.add(stars);

  // ---- env scene (used by world to bake PMREM)
  const envScene = new THREE.Scene();
  const envGeo = new THREE.SphereGeometry(40, 32, 20);
  const envMat = new THREE.ShaderMaterial({
    uniforms: {
      ...palUniforms(U),
      uEclipseDir: { value: new THREE.Vector3(0.27, 0.33, 0.90).normalize() }
    },
    vertexShader: ENV_VERT,
    fragmentShader: ENV_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false
  });
  const envMesh = new THREE.Mesh(envGeo, envMat);
  envMesh.frustumCulled = false;
  envScene.add(envMesh);

  const maxCount = n;
  let qualityFactor = 1;
  function applyQuality(q) {
    const f = { ultra: 1, high: 1, balanced: 0.74, eco: 0.5, lite: 0.25 }[q] || 1;
    qualityFactor = f;
    starGeo.setDrawRange(0, Math.floor(maxCount * f));
  }
  applyQuality('high');

  function update(camPos) {
    group.position.copy(camPos);
  }

  function dispose() {
    group.remove(dome);
    group.remove(stars);
    domeGeo.dispose();
    domeMat.dispose();
    starGeo.dispose();
    starMat.dispose();
    envGeo.dispose();
    envMat.dispose();
    group.clear();
  }

  return { group, dome, stars, envScene, envMesh, update, applyQuality, dispose };
}
