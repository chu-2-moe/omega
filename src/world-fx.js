/* OMEGA / 虚空骑迹 — ambience & speed FX: drifting stardust, airflow streaks, burst sparks. */
import * as THREE from 'three';
import { PAL_GLSL, palUniforms } from './world-shaders.js';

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

/* ------------------------------------------------------------ dust */

const DUST_VERT = /* glsl */ `
uniform float uTime;
uniform float uPixelRatio;
uniform float uDrama;
uniform float uDim;
uniform vec3 uCamPos;
uniform vec3 uPalGlow;
uniform vec3 uPalAccent;
uniform vec3 uPalWarm;
attribute float aSize;
attribute float aPhase;
attribute float aTint;
attribute float aKind;
varying vec3 vCol;
varying float vFade;
void main() {
  vec3 wp = position;
  if (aKind < 0.5) {
    // camera-wrapped near motes (tile 84 x 84 m around the camera)
    wp.xz = mod(wp.xz - uCamPos.xz + 42.0, 84.0) - 42.0 + uCamPos.xz;
    wp.y = mod(wp.y - 0.4, 15.0) + 0.4;
    wp.y += sin(uTime * 0.5 + aPhase) * 0.65;
    wp.x += sin(uTime * 0.34 + aPhase * 1.7) * 0.85;
    wp.z += cos(uTime * 0.42 + aPhase * 0.9) * 0.7;
  } else {
    wp.y += sin(uTime * 0.7 + aPhase) * 0.35;
    wp.x += cos(uTime * 0.4 + aPhase) * 0.5;
  }
  vec4 mv = viewMatrix * vec4(wp, 1.0);
  float dist = max(-mv.z, 0.1);
  gl_Position = projectionMatrix * mv;
  float sz = aSize * 105.0 * uPixelRatio / dist;
  gl_PointSize = clamp(sz, 1.0, 30.0 * uPixelRatio) * (1.0 + 0.25 * uDrama);
  vec3 tint = mix(uPalGlow, uPalAccent, smoothstep(0.25, 0.72, aTint));
  tint = mix(tint, uPalWarm, smoothstep(0.72, 1.0, aTint));
  tint = mix(tint, vec3(0.9, 0.95, 1.0), smoothstep(0.4, 0.0, aTint) * 0.45);
  float tw = 0.55 + 0.45 * sin(uTime * (0.8 + aTint * 1.9) + aPhase);
  float nearFade = smoothstep(1.0, 4.5, dist);
  float farFade = 1.0 - smoothstep(46.0, 88.0, dist);
  vCol = tint * (0.85 + 1.35 * tw) * (1.0 + 0.55 * uDrama) * uDim;
  vFade = nearFade * farFade * (0.42 + 0.58 * tw) * (aKind < 0.5 ? 1.0 : 0.65);
}
`;

const DUST_FRAG = /* glsl */ `
precision highp float;
varying vec3 vCol;
varying float vFade;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float d = length(p) * 2.0;
  if (d > 1.0) discard;
  float a = exp(-d * d * 6.5) * 0.7 + exp(-d * d * 26.0) * 0.9;
  gl_FragColor = vec4(vCol * a * vFade, 1.0);
}
`;

/* ------------------------------------------------------------ streaks */

const STREAK_VERT = /* glsl */ `
attribute float aFade;
attribute float aTint;
varying float vFade;
varying float vTint;
void main() {
  vFade = aFade;
  vTint = aTint;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}
`;

const STREAK_FRAG = /* glsl */ `
precision highp float;
uniform float uOpacity;
uniform float uBoost;
uniform float uDrama;
uniform vec3 uPalGlow;
uniform vec3 uPalWarm;
uniform vec3 uPalAccent;
varying float vFade;
varying float vTint;
void main() {
  vec3 c = mix(uPalGlow, uPalAccent, 0.35 + 0.45 * vTint);
  c = mix(c, uPalWarm, smoothstep(0.65, 1.0, vTint));
  float a = pow(1.0 - vFade, 1.7);
  gl_FragColor = vec4(c * (1.2 + 1.3 * uBoost + 0.4 * uDrama), a * uOpacity);
}
`;

/* ------------------------------------------------------------ sparks */

const SPARK_VERT = /* glsl */ `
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
  gl_PointSize = clamp(aSize * (0.55 + 0.6 * l) * 210.0 * uPixelRatio / dist, 0.0, 38.0 * uPixelRatio);
  vCol = aColor * (1.3 + 1.8 * l);
  vFade = smoothstep(0.0, 0.22, l);
}
`;

const SPARK_FRAG = /* glsl */ `
precision highp float;
varying vec3 vCol;
varying float vFade;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float d = length(p) * 2.0;
  if (d > 1.0) discard;
  float a = exp(-d * d * 7.0) * 0.85 + exp(-d * d * 34.0);
  gl_FragColor = vec4(vCol * a * vFade, 1.0);
}
`;

export function createFx({ THREE, shared, track }) {
  const U = shared.U;
  const group = new THREE.Group();
  group.name = 'world-fx';
  const disposables = [];
  const keep = (x) => { disposables.push(x); return x; };
  const rnd = mrandom(0x1234abcd);

  /* ---------------- dust ---------------- */
  const FAR = 2000;
  const NEAR = 1400;
  const DUST_MAX = FAR + NEAR;
  let dustGeo = null;
  let dustMat = null;
  {
    const pos = new Float32Array(DUST_MAX * 3);
    const aSize = new Float32Array(DUST_MAX);
    const aPhase = new Float32Array(DUST_MAX);
    const aTint = new Float32Array(DUST_MAX);
    const aKind = new Float32Array(DUST_MAX);
    for (let i = 0; i < FAR; i++) {
      const s = -40 + rnd() * 2580;
      const f = track.frame(s, {});
      const lat = (rnd() * 2 - 1) * (6 + rnd() * 24);
      pos[i * 3] = f.p.x + f.R.x * lat;
      pos[i * 3 + 1] = 0.8 + rnd() * 14;
      pos[i * 3 + 2] = f.p.z + f.R.z * lat;
      aSize[i] = 0.32 + Math.pow(rnd(), 2) * 0.85;
      aPhase[i] = rnd() * 6.28;
      aTint[i] = rnd();
      aKind[i] = 1;
    }
    for (let i = FAR; i < DUST_MAX; i++) {
      pos[i * 3] = (rnd() * 2 - 1) * 42;
      pos[i * 3 + 1] = 0.4 + rnd() * 14.6;
      pos[i * 3 + 2] = (rnd() * 2 - 1) * 42;
      aSize[i] = 0.36 + Math.pow(rnd(), 2) * 0.95;
      aPhase[i] = rnd() * 6.28;
      aTint[i] = rnd();
      aKind[i] = 0;
    }
    const geo = keep(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(aPhase, 1));
    geo.setAttribute('aTint', new THREE.BufferAttribute(aTint, 1));
    geo.setAttribute('aKind', new THREE.BufferAttribute(aKind, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5, 1200), 1800);
    const mat = keep(new THREE.ShaderMaterial({
      uniforms: {
        uTime: U.uTime,
        uDrama: U.uDrama,
        uDim: { value: 1 },
        uPixelRatio: U.uPixelRatio,
        uCamPos: U.uCamPos,
        uPalGlow: U.uPalGlow,
        uPalAccent: U.uPalAccent,
        uPalWarm: U.uPalWarm
      },
      vertexShader: DUST_VERT,
      fragmentShader: DUST_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      fog: false
    }));
    dustMat = mat;
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 12;
    pts.name = 'stardust-motes';
    group.add(pts);
    dustGeo = geo;
  }

  /* ---------------- airflow streaks ---------------- */
  const SMAX = 180;
  let streakActive = 80;
  const sHead = new Float32Array(SMAX * 3);
  const sLife = new Float32Array(SMAX);
  const sSpd = new Float32Array(SMAX);
  const sLen = new Float32Array(SMAX);
  const sTint = new Float32Array(SMAX);
  const sPos = new Float32Array(SMAX * 6);
  const sFade = new Float32Array(SMAX * 2);
  const sTintV = new Float32Array(SMAX * 2);
  let streakGeo, streakMat;
  {
    for (let i = 0; i < SMAX; i++) {
      sSpd[i] = 0.65 + rnd() * 0.9;
      sLife[i] = 0;
      sTint[i] = rnd();
      sTintV[i * 2] = sTint[i];
      sTintV[i * 2 + 1] = sTint[i];
      sFade[i * 2] = 0;
      sFade[i * 2 + 1] = 1;
    }
    const geo = keep(new THREE.BufferGeometry());
    const posAttr = new THREE.BufferAttribute(sPos, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', posAttr);
    geo.setAttribute('aFade', new THREE.BufferAttribute(sFade, 1));
    geo.setAttribute('aTint', new THREE.BufferAttribute(sTintV, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5, 1200), 4000);
    streakMat = keep(new THREE.ShaderMaterial({
      uniforms: {
        uOpacity: { value: 0.6 },
        uBoost: U.uBoost,
        uDrama: U.uDrama,
        uPalGlow: U.uPalGlow,
        uPalWarm: U.uPalWarm,
        uPalAccent: U.uPalAccent
      },
      vertexShader: STREAK_VERT,
      fragmentShader: STREAK_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      fog: false
    }));
    streakGeo = geo;
    const lines = new THREE.LineSegments(geo, streakMat);
    lines.frustumCulled = false;
    lines.renderOrder = 16;
    lines.name = 'airflow-streaks';
    group.add(lines);
  }

  function respawnStreak(i, camPos, fwd, right, up, boost) {
    const ahead = 7 + rnd() * 42;
    const lat = (rnd() * 2 - 1) * 8.5;
    const vert = (rnd() * 2 - 1) * 4.6;
    sHead[i * 3] = camPos.x + fwd.x * ahead + right.x * lat + up.x * vert;
    sHead[i * 3 + 1] = Math.max(0.35, camPos.y + fwd.y * ahead + right.y * lat + up.y * vert);
    sHead[i * 3 + 2] = camPos.z + fwd.z * ahead + right.z * lat + up.z * vert;
    sLen[i] = (1.1 + rnd() * 3.0) * (1 + boost * 0.9);
    sLife[i] = 2.0 + rnd() * 3.0;
  }

  /* ---------------- burst sparks ---------------- */
  const BMAX = 420;
  const bPos = new Float32Array(BMAX * 3);
  const bVel = new Float32Array(BMAX * 3);
  const bLife = new Float32Array(BMAX);
  const bMax = new Float32Array(BMAX);
  const bSize = new Float32Array(BMAX);
  const bCol = new Float32Array(BMAX * 3);
  const bPosAttr = new Float32Array(BMAX * 3);
  const bColAttr = new Float32Array(BMAX * 3);
  const bLifeAttr = new Float32Array(BMAX);
  const bSizeAttr = new Float32Array(BMAX);
  let bHead = 0;
  let bActive = 0;
  let sparkGeo, sparkPosAttr, sparkColAttr, sparkLifeAttr, sparkSizeAttr;
  {
    const geo = keep(new THREE.BufferGeometry());
    sparkPosAttr = new THREE.BufferAttribute(bPosAttr, 3);
    sparkPosAttr.setUsage(THREE.DynamicDrawUsage);
    sparkColAttr = new THREE.BufferAttribute(bColAttr, 3);
    sparkColAttr.setUsage(THREE.DynamicDrawUsage);
    sparkLifeAttr = new THREE.BufferAttribute(bLifeAttr, 1);
    sparkLifeAttr.setUsage(THREE.DynamicDrawUsage);
    sparkSizeAttr = new THREE.BufferAttribute(bSizeAttr, 1);
    sparkSizeAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', sparkPosAttr);
    geo.setAttribute('aColor', sparkColAttr);
    geo.setAttribute('aLife', sparkLifeAttr);
    geo.setAttribute('aSize', sparkSizeAttr);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5, 1200), 4000);
    sparkGeo = geo;
    const mat = keep(new THREE.ShaderMaterial({
      uniforms: { uPixelRatio: U.uPixelRatio },
      vertexShader: SPARK_VERT,
      fragmentShader: SPARK_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      fog: false
    }));
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 14;
    pts.name = 'burst-sparks';
    group.add(pts);
  }
  const _col = new THREE.Color();
  const _col2 = new THREE.Color();

  function spawnSpark(x, y, z, vx, vy, vz, life, size, cr, cg, cb) {
    const i = bHead;
    bHead = (bHead + 1) % BMAX;
    bPos[i * 3] = x; bPos[i * 3 + 1] = y; bPos[i * 3 + 2] = z;
    bVel[i * 3] = vx; bVel[i * 3 + 1] = vy; bVel[i * 3 + 2] = vz;
    bLife[i] = life; bMax[i] = life; bSize[i] = size;
    bCol[i * 3] = cr; bCol[i * 3 + 1] = cg; bCol[i * 3 + 2] = cb;
    bActive = 1;
  }

  function burst(pos, color, power) {
    if (!pos) return;
    const px = pos.x || 0, py = pos.y || 0, pz = pos.z || 0;
    const p = Math.max(0.25, Math.min(3, power === undefined ? 1 : Number(power) || 1));
    try {
      if (color !== undefined && color !== null) _col.set(color);
      else _col.copy(shared.cur.accent);
    } catch (e) {
      _col.copy(shared.cur.accent);
    }
    // keep release colors linear & bright regardless of input space
    const n = Math.max(6, Math.min(46, Math.round(8 + 20 * p)));
    for (let k = 0; k < n; k++) {
      // random unit-ish direction
      let dx = rnd() * 2 - 1, dy = rnd() * 2 - 1, dz = rnd() * 2 - 1;
      const dl = Math.hypot(dx, dy, dz) || 1;
      dx /= dl; dy /= dl; dz /= dl;
      const sp = (1.6 + rnd() * 6.2) * p;
      const life = 0.42 + rnd() * 0.85;
      const white = 0.25 + rnd() * 0.55;
      _col2.copy(_col).lerp(WHITE, white * 0.55);
      // add a hint of the current accent for cohesion
      _col2.lerp(shared.cur.accent, rnd() * 0.35);
      spawnSpark(
        px + dx * 0.35, py + dy * 0.35, pz + dz * 0.35,
        dx * sp, dy * sp + 1.0 + rnd() * 1.6, dz * sp,
        life, (0.55 + rnd() * 1.15) * (0.7 + 0.45 * p),
        _col2.r * 0.9, _col2.g * 0.9, _col2.b * 0.9
      );
    }
  }
  const WHITE = new THREE.Color(1, 1, 1);

  /* ---------------- update ---------------- */
  const _fwd = new THREE.Vector3();
  const _right = new THREE.Vector3();
  const _up = new THREE.Vector3();
  const _cam = new THREE.Vector3();
  let boostAcc = 0;

  function update(dt, state, camera, camPos, camFwd, playerPos, speed, boostVis, mode, tunnelW = 0) {
    // ---- dust draw range
    if (dustMat) dustMat.uniforms.uDim.value = 1 - 0.88 * tunnelW;
    // ---- streaks
    const m = camera.matrixWorld.elements;
    _right.set(m[0], m[1], m[2]);
    _up.set(m[4], m[5], m[6]);
    _fwd.copy(camFwd);
    const activeTarget = Math.round(SMAX * Math.max(0.16, Math.min(1, 0.28 + boostVis * 0.5 + speed / 95 + (mode === 'pv' ? 0.35 : 0))));
    if (activeTarget > streakActive) {
      for (let i = streakActive; i < activeTarget; i++) respawnStreak(i, camPos, _fwd, _right, _up, boostVis);
      streakActive = activeTarget;
    } else if (activeTarget < streakActive) {
      streakActive = activeTarget;
    }
    const moving = mode === 'pause' ? 0.15 : 1;
    const moveSpeed = (speed * 1.35 + (mode === 'pv' ? 13 : 0) + 3.5) * moving;
    for (let i = 0; i < streakActive; i++) {
      let hx = sHead[i * 3], hy = sHead[i * 3 + 1], hz = sHead[i * 3 + 2];
      sLife[i] -= dt;
      const sp = moveSpeed * sSpd[i];
      hx -= _fwd.x * sp * dt;
      hy -= _fwd.y * sp * dt;
      hz -= _fwd.z * sp * dt;
      const ahead = (hx - camPos.x) * _fwd.x + (hy - camPos.y) * _fwd.y + (hz - camPos.z) * _fwd.z;
      if (sLife[i] <= 0 || ahead < 0.8 || ahead > 70) {
        respawnStreak(i, camPos, _fwd, _right, _up, boostVis);
        hx = sHead[i * 3]; hy = sHead[i * 3 + 1]; hz = sHead[i * 3 + 2];
      } else {
        sHead[i * 3] = hx; sHead[i * 3 + 1] = hy; sHead[i * 3 + 2] = hz;
      }
      const len = sLen[i];
      const o = i * 6;
      sPos[o] = hx; sPos[o + 1] = hy; sPos[o + 2] = hz;
      sPos[o + 3] = hx + _fwd.x * len;
      sPos[o + 4] = hy + _fwd.y * len;
      sPos[o + 5] = hz + _fwd.z * len;
    }
    streakGeo.attributes.position.needsUpdate = true;
    streakGeo.setDrawRange(0, streakActive * 2);
    let opacity = Math.min(1, 0.14 + speed / 46 + boostVis * 0.8);
    if (mode === 'pv') opacity = Math.max(opacity, 0.42);
    if (mode === 'pause') opacity *= 0.35;
    opacity *= 1 - 0.85 * tunnelW;
    streakMat.uniforms.uOpacity.value = opacity;

    // ---- burst sparks
    let anySpark = false;
    for (let i = 0; i < BMAX; i++) {
      if (bLife[i] <= 0) continue;
      anySpark = true;
      bLife[i] -= dt;
      const k = Math.exp(-dt * 1.7);
      bVel[i * 3] *= k;
      bVel[i * 3 + 1] = bVel[i * 3 + 1] * k - 2.2 * dt;
      bVel[i * 3 + 2] *= k;
      bPos[i * 3] += bVel[i * 3] * dt;
      bPos[i * 3 + 1] += bVel[i * 3 + 1] * dt;
      bPos[i * 3 + 2] += bVel[i * 3 + 2] * dt;
      const l = Math.max(0, bLife[i] / bMax[i]);
      bPosAttr[i * 3] = bPos[i * 3];
      bPosAttr[i * 3 + 1] = bPos[i * 3 + 1];
      bPosAttr[i * 3 + 2] = bPos[i * 3 + 2];
      bColAttr[i * 3] = bCol[i * 3];
      bColAttr[i * 3 + 1] = bCol[i * 3 + 1];
      bColAttr[i * 3 + 2] = bCol[i * 3 + 2];
      bLifeAttr[i] = l;
      bSizeAttr[i] = bSize[i];
      if (bLife[i] <= 0) bLifeAttr[i] = 0;
    }
    if (anySpark || bActive) {
      sparkPosAttr.needsUpdate = true;
      sparkColAttr.needsUpdate = true;
      sparkLifeAttr.needsUpdate = true;
      sparkSizeAttr.needsUpdate = true;
      bActive = anySpark ? 1 : 0;
    }

    // ---- boost trail sparks
    if (boostVis > 0.35 && mode !== 'pause' && playerPos) {
      boostAcc += dt * (16 + 26 * boostVis);
      while (boostAcc >= 1) {
        boostAcc -= 1;
        const spread = 0.5;
        spawnSpark(
          playerPos.x - _fwd.x * 1.2 + (rnd() - 0.5) * spread,
          playerPos.y + 0.35 + rnd() * 0.5,
          playerPos.z - _fwd.z * 1.2 + (rnd() - 0.5) * spread,
          -_fwd.x * (2 + rnd() * 5) + (rnd() - 0.5) * 2.2,
          0.6 + rnd() * 2.2,
          -_fwd.z * (2 + rnd() * 5) + (rnd() - 0.5) * 2.2,
          0.35 + rnd() * 0.55,
          0.55 + rnd() * 0.8,
          shared.cur.warm.r * 2.2 + 0.6,
          shared.cur.warm.g * 1.8 + 0.5,
          shared.cur.warm.b * 1.4 + 0.35
        );
        bActive = 1;
      }
    } else {
      boostAcc = 0;
    }
    if (bActive) {
      sparkPosAttr.needsUpdate = true;
      sparkColAttr.needsUpdate = true;
      sparkLifeAttr.needsUpdate = true;
      sparkSizeAttr.needsUpdate = true;
    }
  }

  function setQuality(q) {
    const f = { ultra: 1, high: 1, balanced: 0.72, eco: 0.46, lite: 0.25 }[q] || 1;
    dustGeo.setDrawRange(0, Math.floor(FAR * f) + Math.floor(NEAR * f));
  }

  function dispose() {
    for (const d of disposables) d.dispose && d.dispose();
    group.clear();
  }

  return { group, update, burst, setQuality, dispose };
}
