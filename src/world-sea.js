/* OMEGA / 虚空骑迹 — mirror void sea (planar reflection via three Reflector + custom ripple/fresnel shader). */
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { GLSL_NOISE, PAL_KEYS } from './world-shaders.js';

const SEA_SHADER = {
  name: 'VoidSea',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uTime: { value: 0 },
    uDrama: { value: 0 },
    uCamPos: { value: { x: 0, y: 0, z: 0 } },
    uPalTop: { value: null },
    uPalMid: { value: null },
    uPalHorizon: { value: null },
    uPalGlow: { value: null },
    uPalWarm: { value: null },
    uPalAccent: { value: null },
    uPalRose: { value: null },
    uPalViolet: { value: null }
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vReflCoord;
    varying vec3 vWorld;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      vReflCoord = textureMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform sampler2D tDiffuse;
    uniform vec3 color;
    uniform float uTime;
    uniform float uDrama;
    uniform vec3 uCamPos;
    uniform vec3 uPalTop;
    uniform vec3 uPalMid;
    uniform vec3 uPalHorizon;
    uniform vec3 uPalGlow;
    uniform vec3 uPalWarm;
    uniform vec3 uPalAccent;
    uniform vec3 uPalRose;
    uniform vec3 uPalViolet;
    varying vec4 vReflCoord;
    varying vec3 vWorld;
    ${GLSL_NOISE}

    void main() {
      vec2 p = vWorld.xz;
      float t = uTime;
      vec3 V = normalize(uCamPos - vWorld);
      float dist = distance(uCamPos, vWorld);
      float amp = 1.0 / (1.0 + dist * 0.014);

      // ---- ripple slope field (analytic swell + noise shimmer)
      vec2 slope = vec2(0.0);
      slope += vec2( 0.70,  0.35) * cos(dot(p, vec2( 0.105,  0.070)) + t * 0.55) * 0.55;
      slope += vec2(-0.45,  0.75) * cos(dot(p, vec2(-0.190,  0.230)) + t * 0.82) * 0.34;
      slope += vec2( 0.90, -0.50) * cos(dot(p, vec2( 0.410, -0.270)) + t * 1.35) * 0.16;
      slope += vec2(-0.60, -0.80) * cos(dot(p, vec2(-0.630, -0.520)) + t * 1.90) * 0.085;
      float nA = vnoise(p * 0.52 + vec2(t * 0.16, t * 0.11));
      float nB = vnoise(p * 1.70 + vec2(-t * 0.22, t * 0.18));
      slope += vec2(nA - 0.5, nB - 0.5) * 0.85;
      slope *= amp;

      // ---- mirror sample with ripple distortion
      vec2 uv = vReflCoord.xy / max(vReflCoord.w, 1e-4);
      float nearF = 1.0 - smoothstep(6.0, 150.0, dist);
      vec2 off = slope * mix(0.008, 0.024, nearF);
      off.y += (nB - 0.5) * 0.0045;
      vec2 uv0 = clamp(uv + off, vec2(0.002), vec2(0.998));
      vec2 uv1 = clamp(uv + off * 1.9 + vec2(0.0, 0.006), vec2(0.002), vec2(0.998));
      vec2 uv2 = clamp(uv + off * 0.35 - vec2(0.0, 0.005), vec2(0.002), vec2(0.998));
      vec3 refl = texture2D(tDiffuse, uv0).rgb * 0.58
                + texture2D(tDiffuse, uv1).rgb * 0.24
                + texture2D(tDiffuse, uv2).rgb * 0.18;

      // ---- fresnel + deep absorption
      float ndv = clamp(V.y, 0.0, 1.0);
      float F = 0.03 + 0.97 * pow(1.0 - ndv, 4.6);
      float reflAmt = clamp(F * 0.94 + 0.03, 0.0, 0.90);
      vec3 deep = uPalMid * 0.72 + uPalTop * 0.48 + uPalViolet * 0.025;
      deep += uPalGlow * 0.012 * (nA * 0.6 + nB * 0.4);
      vec3 tint = vec3(0.46) + uPalGlow * 0.03;
      vec3 col = mix(deep, refl * tint, reflAmt);

      // ---- bioluminescent crests
      float crest = smoothstep(0.52, 0.92, nA * 0.58 + nB * 0.42);
      col += uPalGlow * crest * 0.034 * (0.35 + 0.65 * exp(-dist * 0.012)) * (0.75 + 0.6 * uDrama);

      // ---- star glints on the wavelets
      float sp1 = pow(vnoise(p * 5.2 + vec2(t * 0.55, -t * 0.38)), 15.0);
      float sp2 = pow(vnoise(p * 10.5 - vec2(t * 0.42, t * 0.62) + 7.3), 20.0);
      float glint = (sp1 + sp2 * 0.75) * (0.25 + 0.75 * reflAmt) * (0.4 + 0.6 * nearF);
      col += (uPalAccent * 0.8 + uPalWarm * 0.55) * glint * 0.85 * (1.0 + 0.45 * uDrama);

      // ---- drifting luminous patches (sea light pools)
      float pool = smoothstep(0.50, 0.9, fbm(p * 0.026 + vec2(t * 0.011, -t * 0.007)));
      col += (uPalGlow * 0.48 + uPalWarm * 0.34 + uPalRose * 0.14) * pool * 0.12 * exp(-dist * 0.0035);

      // ---- horizon haze + glow band
      float hf = exp(-dist * 0.0021);
      vec3 hazeCol = uPalHorizon * 0.46 + uPalGlow * 0.032 + uPalWarm * 0.008 * uDrama;
      col = mix(col, hazeCol, clamp(hf * 0.92, 0.0, 0.94));
      col += (uPalGlow * 0.075 + uPalWarm * 0.05) * exp(-dist * 0.0042) * (0.55 + 0.45 * uDrama);

      // subtle dither
      col += (hash21(gl_FragCoord.xy + fract(t) * 13.7) - 0.5) * 0.004;
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `
};

export function createSea({ THREE, shared, width = 1600, height = 900, scale = 0.5 }) {
  const U = shared.U;
  const geo = new THREE.PlaneGeometry(6200, 6200, 1, 1);
  const reflector = new Reflector(geo, {
    textureWidth: Math.max(2, Math.round(width * scale)),
    textureHeight: Math.max(2, Math.round(height * scale)),
    clipBias: 0.0,
    multisample: 0,
    color: 0x050814,
    shader: SEA_SHADER
  });
  reflector.rotation.x = -Math.PI / 2;
  reflector.position.set(0, 0, 0);
  reflector.frustumCulled = false;
  reflector.name = 'void-sea';
  reflector.renderOrder = -5;
  reflector.matrixAutoUpdate = true;

  // Reflector clones shader uniforms; seed the palette colors so nothing is null.
  const mu = reflector.material.uniforms;
  mu.uCamPos.value = new THREE.Vector3();
  for (const k of PAL_KEYS) {
    const key = 'uPal' + k[0].toUpperCase() + k.slice(1);
    mu[key].value = new THREE.Color();
  }

  function applySize(w, h, qScale) {
    const s = qScale === undefined ? scale : qScale;
    scale = s;
    const rt = reflector.getRenderTarget();
    const rw = Math.max(2, Math.round(w * s));
    const rh = Math.max(2, Math.round(h * s));
    rt.setSize(rw, rh);
  }

  function update(camPos) {
    mu.uTime.value = U.uTime.value;
    mu.uDrama.value = U.uDrama.value;
    mu.uCamPos.value.copy(camPos);
    for (const k of PAL_KEYS) {
      const key = 'uPal' + k[0].toUpperCase() + k.slice(1);
      mu[key].value.copy(shared.cur[k]);
    }
    mu.color.value.copy(shared.cur.mid).multiplyScalar(0.6);
    reflector.position.x = camPos.x;
    reflector.position.z = camPos.z;
  }

  function dispose() {
    geo.dispose();
    reflector.dispose();
  }

  return { mesh: reflector, update, applySize, dispose };
}
