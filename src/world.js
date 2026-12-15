/* OMEGA / 虚空骑迹 — 3D world owner.
 *
 * createWorld({ THREE, canvas, core, track, course, quality }) owns the WebGL2
 * renderer, scene, camera, post-processing chain and the whole void environment:
 * deep-space sky (nebula / aurora / eclipse / stars / meteors), mirror void sea,
 * luminous star causeway, gate rings, stardust orbs, floating crystals / monoliths
 * / islands / giant rings, particles, lights + PMREM environment, and 4 sector
 * palettes with smooth transitions.
 *
 * main owns the camera transform (position / lookAt / FOV); the world only makes
 * the sky and sea follow the camera and drives camera-relative FX.
 */
import * as THREE_NS from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { createSharedState, makeRuneAtlas, makeSigilTexture } from './world-shaders.js';
import { createSky } from './world-sky.js';
import { createSea } from './world-sea.js';
import { createRoad, RING_S, ARCH_S, RING_RADIUS, GATE_UP } from './world-road.js';
import { createGates } from './world-gates.js';
import { createFx } from './world-fx.js';
import { createTunnelWorld } from './world-tunnel.js';

/* Quality tiers. pixel-ratio caps follow ARCH: 1.5 / 1.25 / 1.0 / 0.85. */
const QUALITY = {
  ultra: {
    dprCap: 1.5, refl: 0.55, bloom: 0.55,
    bloomStrength: 0.52, bloomRadius: 0.50, bloomThreshold: 0.88,
    grain: 0.034, ca: 0.0036, vignette: 0.72, sat: 1.16, contrast: 1.09
  },
  high: {
    dprCap: 1.25, refl: 0.5, bloom: 0.5,
    bloomStrength: 0.49, bloomRadius: 0.48, bloomThreshold: 0.90,
    grain: 0.030, ca: 0.0034, vignette: 0.70, sat: 1.15, contrast: 1.08
  },
  balanced: {
    dprCap: 1.0, refl: 0.40, bloom: 0.42,
    bloomStrength: 0.45, bloomRadius: 0.46, bloomThreshold: 0.92,
    grain: 0.026, ca: 0.0028, vignette: 0.68, sat: 1.14, contrast: 1.07
  },
  eco: {
    dprCap: 0.85, refl: 0.30, bloom: 0.32,
    bloomStrength: 0.40, bloomRadius: 0.42, bloomThreshold: 0.96,
    grain: 0.020, ca: 0.0022, vignette: 0.64, sat: 1.12, contrast: 1.05
  },
  // v2.2 low-end tier: 0.7× resolution, tiny reflection/bloom, sparse particles.
  // Keeps the star-sea silhouette & rider silhouette readable on integrated GPUs / old laptops.
  lite: {
    dprCap: 0.68, refl: 0.14, bloom: 0.20,
    bloomStrength: 0.30, bloomRadius: 0.38, bloomThreshold: 1.04,
    grain: 0.012, ca: 0.0, vignette: 0.58, sat: 1.10, contrast: 1.04
  }
};

const FINAL_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FINAL_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tDiffuse;
uniform vec2 uRes;
uniform vec2 uTexel;
uniform float uTime;
uniform float uCA;
uniform float uGrain;
uniform float uVignette;
uniform float uSat;
uniform float uContrast;
uniform float uFlash;
uniform float uDrama;
uniform vec3 uFlashColor;
varying vec2 vUv;
float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
void main() {
  vec2 uv = vUv;
  vec2 c = uv - 0.5;
  float r2 = dot(c, c);
  vec2 dir = c * (0.4 + r2 * 2.2);
  float ca = uCA * (0.65 + 0.65 * uDrama);
  // --- lightweight edge-aware AA (FXAA-like, loop-free) on the tonemapped image
  vec3 col = texture2D(tDiffuse, uv).rgb;
  vec3 cn = texture2D(tDiffuse, uv + vec2(0.0, uTexel.y)).rgb;
  vec3 cs = texture2D(tDiffuse, uv - vec2(0.0, uTexel.y)).rgb;
  vec3 ce = texture2D(tDiffuse, uv + vec2(uTexel.x, 0.0)).rgb;
  vec3 cw = texture2D(tDiffuse, uv - vec2(uTexel.x, 0.0)).rgb;
  float lc = dot(col, vec3(0.299, 0.587, 0.114));
  float ln = dot(cn, vec3(0.299, 0.587, 0.114));
  float ls = dot(cs, vec3(0.299, 0.587, 0.114));
  float le = dot(ce, vec3(0.299, 0.587, 0.114));
  float lw = dot(cw, vec3(0.299, 0.587, 0.114));
  float lmin = min(lc, min(min(ln, ls), min(le, lw)));
  float lmax = max(lc, max(max(ln, ls), max(le, lw)));
  float contrast = lmax - lmin;
  if (contrast > 0.085) {
    vec3 ne = texture2D(tDiffuse, uv + vec2(uTexel.x, uTexel.y)).rgb;
    vec3 nw = texture2D(tDiffuse, uv + vec2(-uTexel.x, uTexel.y)).rgb;
    vec3 se = texture2D(tDiffuse, uv + vec2(uTexel.x, -uTexel.y)).rgb;
    vec3 sw = texture2D(tDiffuse, uv + vec2(-uTexel.x, -uTexel.y)).rgb;
    vec3 blur = (col * 2.0 + cn + cs + ce + cw + (ne + nw + se + sw) * 0.7) / 8.8;
    float k = clamp((contrast - 0.085) * 2.4, 0.0, 0.58);
    col = mix(col, blur, k);
  }
  // chromatic aberration (radial, R/B only)
  vec3 caR = texture2D(tDiffuse, clamp(uv + dir * ca, 0.0005, 0.9995)).rgb;
  vec3 caB = texture2D(tDiffuse, clamp(uv - dir * ca, 0.0005, 0.9995)).rgb;
  col.r = caR.r;
  col.b = caB.b;
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(luma), col, uSat);
  col = (col - 0.5) * uContrast + 0.5;
  col = max(col - 0.006, 0.0) * 1.012;
  // split-tone: cool indigo shadows / warm highlights
  col += vec3(-0.012, 0.002, 0.030) * (1.0 - smoothstep(0.0, 0.45, luma));
  col += vec3(0.018, 0.007, -0.008) * smoothstep(0.45, 1.0, luma);
  // vignette
  vec2 vc = c * vec2(1.0, 0.86);
  float l = length(vc);
  float vig = 1.0 - uVignette * smoothstep(0.24, 0.72, l);
  col *= vig;
  // animated film grain (luma-weighted)
  vec2 gp = vUv * uRes + vec2(uTime * 41.0, uTime * 67.0);
  float g = hash21(gp) + hash21(gp * 0.47 + 13.7) - 1.0;
  col += g * uGrain * (0.6 + 0.4 * (1.0 - luma));
  // collect / gate flash
  col += uFlashColor * uFlash;
  col = clamp(col, 0.0, 1.0);
  col += (hash21(vUv * uRes + 3.7) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}
`;

const _WHITE = { r: 1, g: 1, b: 1 };

export function createWorld(ctx) {
  const THREE = ctx.THREE || THREE_NS;
  const canvas = ctx.canvas;
  const track = ctx.track;
  const course = ctx.course;
  const sectors = course.SECTORS || [];
  const shared = createSharedState(THREE, sectors.length ? sectors : [{ palette: { top: '#040515', mid: '#0a1230', horizon: '#16365c', glow: '#7ff6e4', warm: '#ffb45a', accent: '#ffcf8a', rose: '#ff6b8a', violet: '#9b7bff' } }]);
  const U = shared.U;
  shared.applySector(0, true);

  /* ---------------------------------------------------------------- renderer */
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    stencil: false,
    depth: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false
  });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.86;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x02030a, 1);
  renderer.autoClear = true;
  renderer.info.autoReset = false;

  /* ---------------------------------------------------------------- scene + camera */
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x050a18, 0.00135);
  const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.08, 6000);
  camera.position.set(0, 8, 60);
  camera.lookAt(0, 4, 120);

  const root = new THREE.Group();
  root.name = 'world-root';
  scene.add(root);

  /* ---------------------------------------------------------------- procedural assets */
  const runeTex = makeRuneAtlas(THREE);
  const sigilTex = makeSigilTexture(THREE);

  /* ---------------------------------------------------------------- environment modules */
  const sky = createSky({ THREE, shared });
  root.add(sky.group);

  const sea = createSea({ THREE, shared });
  root.add(sea.mesh);

  const road = createRoad({ THREE, shared, track });
  road.setRuneTexture(runeTex);
  root.add(road.group);

  const gates = createGates({ THREE, shared, track, course, runeTex, sigilTex });
  root.add(gates.group);

  const fx = createFx({ THREE, shared, track });
  root.add(fx.group);

  const tunnel = createTunnelWorld({ THREE, shared, track, course, quality: QUALITY[ctx.quality] ? ctx.quality : 'ultra' });
  root.add(tunnel.group);

  /* ---------------------------------------------------------------- lights */
  const hemi = new THREE.HemisphereLight(0x9fd8ff, 0x0a1024, 1.0);
  hemi.position.set(0, 40, 0);
  const keyLight = new THREE.DirectionalLight(0xffd6a0, 2.3);
  keyLight.position.set(10, 16, 20);
  const rimLight = new THREE.DirectionalLight(0x7ff6e4, 1.6);
  rimLight.position.set(-9, 8, -12);
  root.add(hemi, keyLight, keyLight.target, rimLight, rimLight.target);
  const gateLights = [
    new THREE.PointLight(0xffffff, 0, 22, 1.7),
    new THREE.PointLight(0xffffff, 0, 22, 1.7)
  ];
  const bridgeLights = [
    new THREE.PointLight(0xffc37a, 0, 14, 1.7),
    new THREE.PointLight(0x7ff6e4, 0, 14, 1.7)
  ];
  for (const l of gateLights) root.add(l);
  for (const l of bridgeLights) root.add(l);

  /* ---------------------------------------------------------------- PMREM environment */
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = null;
  function rebuildEnv() {
    // bake from the *target* palette so reflections lead the sky transition
    const backup = {};
    for (const k of shared.keys) {
      backup[k] = shared.cur[k].clone();
      shared.cur[k].copy(shared.tgt[k]);
    }
    const fxB = { e: shared.curFx.eclipse, a: shared.curFx.aurora, d: shared.curFx.dawn };
    shared.curFx.eclipse = shared.tgtFx.eclipse;
    shared.curFx.aurora = shared.tgtFx.aurora;
    shared.curFx.dawn = shared.tgtFx.dawn;
    U.uEclipse.value = shared.curFx.eclipse;
    U.uAurora.value = shared.curFx.aurora;
    U.uDawn.value = shared.curFx.dawn;
    let rt = null;
    try {
      rt = pmrem.fromScene(sky.envScene, 0.02, 0.1, 120);
    } catch (e) {
      rt = null;
    }
    for (const k of shared.keys) shared.cur[k].copy(backup[k]);
    shared.curFx.eclipse = fxB.e;
    shared.curFx.aurora = fxB.a;
    shared.curFx.dawn = fxB.d;
    U.uEclipse.value = fxB.e;
    U.uAurora.value = fxB.a;
    U.uDawn.value = fxB.d;
    if (rt) {
      if (envRT) envRT.dispose();
      envRT = rt;
      scene.environment = envRT.texture;
      if ('environmentIntensity' in scene) scene.environmentIntensity = 0.9;
    }
  }
  rebuildEnv();

  /* ---------------------------------------------------------------- post-processing */
  const composerRT = new THREE.WebGLRenderTarget(2, 2, {
    type: THREE.HalfFloatType,
    samples: 0,
    depthBuffer: true,
    stencilBuffer: false,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter
  });
  composerRT.texture.name = 'omega-composer';
  const composer = new EffectComposer(renderer, composerRT);
  const renderPass = new RenderPass(scene, camera);
  const bloom = new UnrealBloomPass(new THREE.Vector2(800, 450), 0.52, 0.50, 0.88);
  const outputPass = new OutputPass();
  const finalPass = new ShaderPass({
    name: 'OmegaFinal',
    uniforms: {
      tDiffuse: { value: null },
      uRes: { value: new THREE.Vector2(1600, 900) },
      uTexel: { value: new THREE.Vector2(1 / 1600, 1 / 900) },
      uTime: { value: 0 },
      uCA: { value: 0.0036 },
      uGrain: { value: 0.04 },
      uVignette: { value: 0.62 },
      uSat: { value: 1.1 },
      uContrast: { value: 1.05 },
      uFlash: { value: 0 },
      uDrama: { value: 0 },
      uFlashColor: { value: new THREE.Color(1, 0.86, 0.62) }
    },
    vertexShader: FINAL_VERT,
    fragmentShader: FINAL_FRAG
  });
  finalPass.material.depthTest = false;
  finalPass.material.depthWrite = false;
  composer.addPass(renderPass);
  composer.addPass(bloom);
  composer.addPass(outputPass);
  composer.addPass(finalPass);
  const fu = finalPass.material.uniforms;

  /* ---------------------------------------------------------------- state */
  let quality = QUALITY[ctx.quality] ? ctx.quality : 'ultra';
  let qp = QUALITY[quality];
  let cssW = 1600;
  let cssH = 900;
  let reqDpr = 1;
  let pixelRatio = 1;
  let dprScale = 1;
  let time = 0;
  let drama = 0;
  let boostVis = 0;
  let flash = 0;
  let playerS = (course.LAP_START || 28);
  let lastState = null;
  let didUpdate = false;
  let disposed = false;

  const _camPos = new THREE.Vector3();
  const _camFwd = new THREE.Vector3(0, 0, 1);
  const _focus = new THREE.Vector3();
  const _tmpV = new THREE.Vector3();
  const _tmpV2 = new THREE.Vector3();
  const _flashCol = new THREE.Color(1.0, 0.86, 0.62);

  /* ---------------------------------------------------------------- sizing */
  function applySize() {
    // floor the short side (~420 css px) so a lite tier on a 1366×768 laptop or a
    // narrow phone never collapses into a blurry mosaic; small screens keep native width.
    const minShort = Math.min(1, 420 / Math.max(2, Math.min(cssW, cssH)));
    const pr = Math.min(reqDpr, Math.max(qp.dprCap * dprScale, minShort));
    pixelRatio = pr;
    renderer.setPixelRatio(pr);
    renderer.setSize(cssW, cssH, false);
    camera.aspect = cssW / cssH;
    camera.updateProjectionMatrix();
    composer.setPixelRatio(pr);
    composer.setSize(cssW, cssH);
    const pw = Math.max(2, Math.round(cssW * pr));
    const ph = Math.max(2, Math.round(cssH * pr));
    bloom.setSize(Math.max(2, Math.round(pw * qp.bloom)), Math.max(2, Math.round(ph * qp.bloom)));
    bloom.threshold = qp.bloomThreshold;
    bloom.radius = qp.bloomRadius;
    sea.applySize(pw, ph, qp.refl);
    U.uPixelRatio.value = pr * (cssH / 900);
    fu.uRes.value.set(pw, ph);
    fu.uTexel.value.set(1 / pw, 1 / ph);
    fu.uCA.value = qp.ca;
    fu.uGrain.value = qp.grain;
    fu.uVignette.value = qp.vignette;
    fu.uSat.value = qp.sat;
    fu.uContrast.value = qp.contrast;
    sky.applyQuality(quality);
    fx.setQuality(quality);
    tunnel.setQuality(quality);
  }

  function resize(w, h, dpr) {
    cssW = Math.max(2, Math.round(Number(w) || 1600));
    cssH = Math.max(2, Math.round(Number(h) || 900));
    reqDpr = Math.max(0.5, Math.min(3, Number(dpr) || 1));
    applySize();
  }

  function setQuality(q) {
    if (!QUALITY[q]) q = 'high';
    quality = q;
    qp = QUALITY[q];
    applySize();
  }
  function setDprScale(s) {
    dprScale = Math.max(0.55, Math.min(1, Number(s) || 1));
    applySize();
  }

  /* ---------------------------------------------------------------- lights */
  function syncLightColors() {
    const c = shared.cur;
    hemi.color.copy(c.glow).lerp(c.horizon, 0.42).multiplyScalar(1.55);
    hemi.groundColor.copy(c.mid).lerp(c.violet, 0.22).multiplyScalar(3.6);
    hemi.intensity = 0.95 + 0.15 * drama;
    keyLight.color.copy(c.warm).lerp(c.accent, 0.42);
    keyLight.intensity = 2.0 + 0.25 * drama;
    rimLight.color.copy(c.glow).lerp(c.violet, 0.28);
    rimLight.intensity = 1.55 + 0.4 * boostVis;
  }

  function syncLights(state) {
    // key from ahead-right (eclipse side), rim from behind-left
    keyLight.position.set(_focus.x + 9, _focus.y + 15, _focus.z + 17);
    keyLight.target.position.set(_focus.x, _focus.y + 0.8, _focus.z + 3);
    rimLight.position.set(_focus.x - 8, _focus.y + 7, _focus.z - 13);
    rimLight.target.position.set(_focus.x, _focus.y + 0.9, _focus.z + 2);

    // two nearest gates ahead feed a pair of point lights
    const gs = course.gates || [];
    let b1 = 1e9, b2 = 1e9, i1 = -1, i2 = -1;
    for (let i = 0; i < gs.length; i++) {
      const ds = gs[i].s - playerS;
      if (ds < -16) continue;
      const ad = Math.abs(ds);
      if (ad < b1) { b2 = b1; i2 = i1; b1 = ad; i1 = i; }
      else if (ad < b2) { b2 = ad; i2 = i; }
    }
    const useGateLight = (light, idx) => {
      if (idx < 0) { light.intensity = 0; return; }
      gates.gateCenter(idx, _tmpV);
      light.position.set(_tmpV.x, _tmpV.y - 0.4, _tmpV.z);
      const pulse = gates.getGatePulse(idx);
      light.color.copy(shared.cur.glow).lerp(shared.cur.accent, 0.35 + 0.55 * pulse);
      light.intensity = 9 + 26 * pulse + 2 * drama;
      light.distance = 22;
      light.decay = 1.7;
    };
    useGateLight(gateLights[0], i1);
    useGateLight(gateLights[1], i2);

    // edge rail glow lights hugging the rider
    const sAhead = playerS + 1.6;
    const pGold = track.point(sAhead, 5.35, 1.15);
    bridgeLights[0].position.set(pGold.x, pGold.y, pGold.z);
    bridgeLights[0].color.copy(shared.cur.warm).lerp(shared.cur.accent, 0.5);
    bridgeLights[0].intensity = 8 + 7 * boostVis;
    const pCyan = track.point(sAhead, -5.35, 1.15);
    bridgeLights[1].position.set(pCyan.x, pCyan.y, pCyan.z);
    bridgeLights[1].color.copy(shared.cur.glow);
    bridgeLights[1].intensity = 7 + 6 * boostVis;
  }

  /* ---------------------------------------------------------------- tick */
  function tick(dt, t, state) {
    state = state || lastState || {};
    lastState = state;
    const d = Number.isFinite(dt) ? Math.max(0, Math.min(0.1, dt)) : 0.016;
    time = Number.isFinite(t) ? t : time + d;
    U.uTime.value = time;

    // camera follow (main owns the transform; we only read it)
    camera.updateMatrixWorld();
    _camPos.setFromMatrixPosition(camera.matrixWorld);
    const me = camera.matrixWorld.elements;
    _camFwd.set(-me[8], -me[9], -me[10]).normalize();
    U.uCamPos.value.copy(_camPos);
    sky.update(_camPos);
    sea.update(_camPos);

    // sector palette + fog
    shared.tick(d);
    scene.fog.color.copy(shared.cur.horizon).multiplyScalar(0.46);
    U.uFogColor.value.copy(shared.cur.horizon).multiplyScalar(0.42);

    // mood / boost / flash
    const mode = state.mode || 'play';
    const targetDrama = mode === 'pv' ? 1.0 : (mode === 'pause' ? 0.24 : 0.3);
    drama += (targetDrama - drama) * (1 - Math.exp(-d * 2.4));
    U.uDrama.value = drama;
    const boosting = !!(state.bike && state.bike.boosting);
    const targetBoost = boosting ? 1 : (mode === 'pv' ? 0.18 : 0);
    boostVis += (targetBoost - boostVis) * (1 - Math.exp(-d * 6.5));
    U.uBoost.value = boostVis;
    flash *= Math.exp(-d * 9.0);
    if (flash < 0.0004) flash = 0;
    U.uFlash.value = flash;

    // player anchor
    if (state.bike && Number.isFinite(state.bike.s)) playerS = state.bike.s;
    const tunnelW = track.tunnelWeight ? track.tunnelWeight(playerS) : 0;
    if (state.playerPos && Number.isFinite(state.playerPos.x)) {
      _focus.set(state.playerPos.x, state.playerPos.y, state.playerPos.z);
    } else if (state.bike && Number.isFinite(state.bike.s)) {
      const p = track.point(state.bike.s, state.bike.lat || 0, 0.9);
      _focus.set(p.x, p.y, p.z);
    } else {
      _focus.set(_camPos.x + _camFwd.x * 8, _camPos.y + _camFwd.y * 8, _camPos.z + _camFwd.z * 8);
    }

    // world modules
    road.update(d, playerS);
    gates.update(d);
    syncLightColors();
    syncLights(state);
    const speed = state.bike && Number.isFinite(state.bike.speed) ? state.bike.speed : (mode === 'pv' ? 17 : 0);
    fx.update(d, state, camera, _camPos, _camFwd, _focus, speed, boostVis, mode, tunnelW);
    tunnel.update(d, time, state, _camPos, _focus, playerS, mode, boostVis);

    // post uniforms
    fu.uTime.value = time;
    fu.uDrama.value = drama;
    fu.uFlash.value = flash;
    fu.uFlashColor.value.copy(_flashCol);
    bloom.strength = qp.bloomStrength * (mode === 'pv' ? 0.84 : 0.94) * (1 + 0.06 * boostVis) * (1 - 0.72 * tunnelW);
    bloom.threshold = qp.bloomThreshold + 0.42 * tunnelW;
    renderer.toneMappingExposure = 0.86 + 0.04 * drama - 0.24 * tunnelW;
  }

  function update(dt, t, state) {
    if (disposed) return;
    tick(dt, t, state);
    didUpdate = true;
  }

  function render(dt, t, state) {
    if (disposed) return;
    if (!didUpdate) tick(dt, t, state);
    didUpdate = false;
    renderer.info.reset();
    // lite: bypass the 15-pass composer (Bloom/FXAA/CA/grain) and draw straight to
    // the ACES + sRGB backbuffer — the single biggest win on integrated GPUs.
    if (quality === 'lite') {
      renderer.render(scene, camera);
    } else {
      composer.render(Number.isFinite(dt) ? Math.max(0, dt) : 0.016);
    }
  }

  /* ---------------------------------------------------------------- public actions */
  function setSector(i, immediate) {
    shared.applySector(i, immediate ? true : false);
    scene.fog.color.copy(shared.cur.horizon).multiplyScalar(0.46);
    U.uFogColor.value.copy(shared.cur.horizon).multiplyScalar(0.42);
    rebuildEnv();
  }

  function triggerGate(i, qualityArg) {
    const idx = i | 0;
    const g = course.gates && course.gates[idx];
    if (!g) return;
    gates.triggerGate(idx, qualityArg);
    const perfect = qualityArg === 'perfect' || qualityArg === 2 || qualityArg === true;
    gates.gateCenter(idx, _tmpV);
    fx.burst(_tmpV, perfect ? 0xffd9a0 : 0x9ff6e8, perfect ? 1.35 : 0.85);
    flash = Math.max(flash, perfect ? 0.045 : 0.028);
    _flashCol.copy(shared.cur.accent).lerp(shared.cur.glow, perfect ? 0.15 : 0.55);
  }

  function triggerOrb(i) {
    const idx = i | 0;
    const o = course.orbs && course.orbs[idx];
    if (!o) return;
    gates.triggerOrb(idx);
    gates.orbCenter(idx, _tmpV);
    fx.burst(_tmpV, 0xffe6b8, 0.9);
    flash = Math.max(flash, 0.04);
    _flashCol.copy(shared.cur.accent).lerp(shared.cur.glow, 0.35);
  }

  function burst(pos, color, power) {
    fx.burst(pos, color, power);
  }

  function resetOrbs() {
    gates.resetOrbs();
  }

  function resetGates() {
    gates.resetGates();
    flash = 0;
  }

  function triggerRing(i) {
    const idx = i | 0;
    if (!tunnel.hasRing(idx)) return;
    if (!tunnel.triggerRing(idx)) return;
    tunnel.ringCenter(idx, _tmpV);
    fx.burst(_tmpV, tunnel.ringColor(idx), 1.05);
    flash = Math.max(flash, 0.032);
    _flashCol.copy(shared.cur.accent).lerp(shared.cur.glow, 0.35);
  }

  function resetRings() {
    tunnel.resetRings();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    try { road.dispose(); } catch (e) {}
    try { gates.dispose(); } catch (e) {}
    try { fx.dispose(); } catch (e) {}
    try { tunnel.dispose(); } catch (e) {}
    try { sky.dispose(); } catch (e) {}
    try { sea.dispose(); } catch (e) {}
    try {
      for (const t of [runeTex, sigilTex]) t && t.dispose && t.dispose();
    } catch (e) {}
    try { if (envRT) envRT.dispose(); } catch (e) {}
    try { pmrem.dispose(); } catch (e) {}
    try { bloom.dispose(); } catch (e) {}
    try { outputPass.dispose(); } catch (e) {}
    try { finalPass.dispose(); } catch (e) {}
    try { renderPass.dispose(); } catch (e) {}
    try { composer.dispose(); } catch (e) {}
    scene.environment = null;
    scene.fog = null;
    try { root.clear(); scene.remove(root); } catch (e) {}
    try { renderer.dispose(); } catch (e) {}
  }

  // initial sizing (main will also call resize() with the real viewport)
  const initW = Math.max(2, Math.round(canvas.clientWidth || (typeof window !== 'undefined' && window.innerWidth) || 1600));
  const initH = Math.max(2, Math.round(canvas.clientHeight || (typeof window !== 'undefined' && window.innerHeight) || 900));
  const initDpr = (typeof window !== 'undefined' && window.devicePixelRatio) ? Math.min(window.devicePixelRatio, 1.5) : 1;
  resize(initW, initH, initDpr);

  // initial light state (so the warm-compile frame is not black)
  syncLightColors();

  const world = {
    /* contract */
    scene,
    camera,
    renderer,
    composer,
    update,
    render,
    setSector,
    triggerGate,
    triggerOrb,
    burst,
    resetOrbs,
    resetGates,
    triggerRing,
    resetRings,
    resize,
    setQuality,
    setDprScale,
    dispose,
    /* extras (non-breaking) */
    uniforms: U,
    landmarks: {
      gateUp: GATE_UP,
      ringS: RING_S.slice(),
      ringRadius: RING_RADIUS,
      archS: ARCH_S.slice(),
      archRadius: 8.4,
      roadHalf: track.roadHalf || 4.6,
      ringCount: tunnel.ringCount,
      tunnelCount: tunnel.tunnelCount
    },
    getRingState(i) { return tunnel.getRingState(i); },
    get quality() { return quality; },
    get pixelRatio() { return pixelRatio; },
    getStats() {
      return {
        quality,
        pixelRatio,
        size: { w: cssW, h: cssH },
        drawingBuffer: { w: Math.round(cssW * pixelRatio), h: Math.round(cssH * pixelRatio) },
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures
      };
    }
  };

  // warm the pipeline once so the first visible frame does not hitch
  try {
    tick(0, 0, { mode: 'pv', bike: { s: 78, lat: 0, speed: 18, boost: 0, boosting: false, lean: 0 }, playerPos: null });
    composer.render(0.016);
  } catch (e) {
    try { console.warn('[OMEGA world] warm-up failed:', e); } catch (x) {}
  }

  return world;
}
