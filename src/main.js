/* ============================================================
   OMEGA / 虚空骑迹 — main controller
   Act I (embedded pure-SVG edge page) → 遁入虚空 → 3D PV → ride.
   ============================================================ */
import * as THREE from 'three';
import { initCore } from './core.js';
import { createTrack, BASE_Y, RIDER_EYE } from './track.js';
import { createCourse, LENGTH, LAP_START, SECTORS } from './course.js';
import { createWorld } from './world.js';
import { createRider } from './rider.js';
import { createCelestial } from './celestial.js';
import { createGhosts } from './ghosts.js';
import {
  createOmegaNet, COOP_EMOTES, normOmegaCode, validOmegaCode, suggestOmegaCode,
  randomStarName, sanitizeStarName, loadStarName, saveStarName
} from './net.js';
import { CHARACTERS, CHAR_GROUPS, getCharacter } from './characters.js';
import { pickVoiceLine, shouldVoice, VOICE_RULES } from './character-voices.js';
import { CHANGELOG, VERSION, BUILD_NAME, DIRECTOR_NOTE, CAST, AI_CREDITS, SISTER_NOTES, SISTER_NOTES_V3, LINKS, DEDICATION } from './changelog.js';
import { traitFor, isUltra, DEFAULT_CHARACTER, maxJumps } from './traits.js';
import { MOVE_GROUPS, MOVE_TIP, CONTROL_HINTS, SIGNATURE_POSES } from './actions.js';
import {
  createAir, resetAir, launchAir, stepAir, trickResult, ringTouches,
  airJump, startSlam, WALL_ANGLE, CEIL_ANGLE, createWallState, resetWallState, stepWallAward, TRICK_BONUS
} from './tricks.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
/* v3.2 — R2 MAX ULTRA model library (direct quick downloads + on-demand ULTRA+ layer). */
const ULTRA_R2 = 'https://download2.chu-2.moe/omega/ultra-v3.2/';
const ULTRA_PACK_URL = 'https://download2.chu-2.moe/omega/omega-max-ultra-v3.2.zip';
const ULTRA_MODULE_URL = ULTRA_R2 + '05-runtime/ultra-plus-v3.2.js';
const ULTRA_MODELS = [
  { id: 'deepseek', name: '小鲸 · DeepSeek 鲸鱼娘', sub: '默认用你的模型 · 鲸跃三段', glb: '03-models/deepseek-max-ultra.glb', glbSize: '8.9 MB', tris: '95 meshes · 103,180 tris · 27 mats', avatar: '02-avatars/deepseek-1024.png', k4: '01-4k/deepseek-4k-front.jpg', k4aw: '01-4k/deepseek-4k-awaken.jpg', phone: '04-phone/deepseek-phone-front.jpg', phoneAw: '04-phone/deepseek-phone-awaken.jpg', look: '鲸歌星冠 · 星环 · 星纱披帛 · 珍珠胸链 · 双股鲸辫 · 星露', plus: '外圈双星环 + 12 星 + 珍珠流苏 + 星纱长尾 + 星露光尘' },
  { id: 'minimax-m4', name: 'MiniMax M4 · 导演', sub: '导演的加长镜 · 共同创作者', glb: '03-models/minimax-m4-max-ultra.glb', glbSize: '10.2 MB', tris: '113 meshes · 115,844 tris · 44 mats', avatar: '02-avatars/minimax-m4-1024.png', k4: '01-4k/minimax-m4-4k-front.jpg', k4aw: '01-4k/minimax-m4-4k-awaken.jpg', phone: '04-phone/minimax-m4-phone-front.jpg', phoneAw: '04-phone/minimax-m4-phone-awaken.jpg', look: '导演星环 · 星冠 · 场记板 · 金穗肩链 · 红纱长尾 · 星露', plus: '导演胶片环 + 场记板 + 金穗流苏 + 红纱长尾 + 金钻星尘' }
];
const pad = (n, l = 6) => String(Math.max(0, Math.round(n))).padStart(l, '0');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const nowSec = () => performance.now() / 1000;

/* ---------------- PV timeline ---------------- */
const PV = {
  startS: 78,
  startSpeed: 25.5,
  duration: 10.8,
  // relative to rider: ds along track, lat, height above road; target likewise
  keys: [
    { t: 0.0,  ds: -24.0, lat: -7.6, h: 10.6, tds: 26.0, tlat: 0.0,  th: 1.7, fov: 44, roll: 0.00 },
    { t: 1.9,  ds: -11.0, lat: -8.8, h: 4.2,  tds: 8.0,  tlat: 0.1,  th: 1.5, fov: 48, roll: -0.01 },
    { t: 3.9,  ds: 2.2,   lat: -4.6, h: 2.0,  tds: 0.2,  tlat: 0.15, th: 1.35,fov: 52, roll: -0.03 },
    { t: 5.9,  ds: 5.6,   lat: -2.05,h: 1.72, tds: -0.4, tlat: 0.2,  th: 1.6, fov: 54, roll: 0.02 },
    { t: 7.8,  ds: 2.2,   lat: -3.0, h: 2.5,  tds: 15.0, tlat: 0.0,  th: 2.0, fov: 60, roll: 0.01 },
    { t: 9.6,  ds: -7.2,  lat: -1.4, h: 2.9,  tds: 12.0, tlat: 0.2,  th: 1.35,fov: 60, roll: 0.00 },
    { t: 10.8, ds: -7.0,  lat: -1.35,h: 2.8,  tds: 12.0, tlat: 0.3,  th: 1.3, fov: 59, roll: 0.00 }
  ],
  cards: [[0.30, 2.35], [2.45, 4.75], [4.85, 7.35], [7.45, 9.85]]
};

const S = {
  mode: 'act1', bootT: nowSec(), worldTime: 0,
  ready: false, readyPromise: null, readyError: null,
  act1: { evolved: false, evolving: false, phase: null, speed: 87.5 },
  act1Evo: false, skipScheduled: false, autoVoidScheduled: false, autoVoidTimer: 0, voiding: false,
  core: null, track: null, course: null, world: null, rider: null, celestial: null, camera: null,
  bike: null, playerPos: new THREE.Vector3(), frame: null, frameOut: null,
  pvT: 0, pvStart: 0, pvCard: -1, pvGate: 0, pvOrb: 0, pvLook: new THREE.Vector3(), pvPos: new THREE.Vector3(),
  score: 0, combo: 1, comboMax: 1, best: 0, gatesPassed: 0, orbsCollected: 0,
  nextGate: 0, nextOrb: 0, sector: 0, lap: 1, comboDeadline: 0, lastGateT: 0,
  cameraMode: '3rd', camPos: new THREE.Vector3(), camLook: new THREE.Vector3(), camFov: 58, camRoll: 0, camSnap: true,
  camPrev: '3rd',
  glance: { ahead: 5.0, side: 0, height: 1.92, orbit: 0 },
  glanceOverride: null,
  keys: {}, touch: { left: false, right: false, boost: false, jump: false, flip: false, trick: false, glide: false },
  photo: false, sound: null, isTouch: false, reducedMotion: false,
  quality: 'ultra', qualityMode: 'auto', initialQuality: 'ultra', deviceQuality: 'ultra', autoDpr: 1, autoLast: 0, autoFrames: [],
  fps: 60, p95: 16.7, fpsFrames: [], fpsLast: 0, perfAt: 0,
  hintAt: 0, hintHidden: false, playT: 0,
  prevBoost: false, wasmReady: false, audioHardError: null,
  ghosts: null, netClient: null, character: DEFAULT_CHARACTER, trait: traitFor(DEFAULT_CHARACTER), charResume: false, charOpen: false,
  ultraOpen: false, ultraResume: false, ultraLoaded: false, ultraChar: '', ultraBusy: false, ultraScript: null, ultraMod: null, ultraStatus: '',
  air: createAir(), tricks: 0, ringsCollected: 0, nextRing: 0, jumpPrev: false, jumpQueued: false,
  burstT: 0, burstDur: 2.2, cutT: 0, cutKind: '', burstQueued: false,
  dashQueued: 0, dashCD: 0, dashT: 0, dashDir: 0, lastLeftTap: 0, lastRightTap: 0,
  actQueued: false, actT: 0, actKind: '', actCD: 0,
  poseT: 0, poseCD: 0, burstScore: 1,
  wall: createWallState(), surf: null, camUp: new THREE.Vector3(0, 1, 0), logOpen: false, logResume: false,
  voice: { lastAt: 0, lastPriority: -1, lastAtByEvent: {}, perfectCount: 0, hideTimer: 0, current: null },
  net: {
    code: null, you: null, players: new Map(),
    stats: { gates: 0, orbs: 0, resonance: 0, level: 1 },
    log: [], open: false, status: 'idle', error: null, pending: null,
    autoStart: false, lastRideAt: 0, emoteAt: 0, uiAt: 0, name: '', autoRoom: null,
    attempt: 0, resumeOnClose: false
  },
  booted: false, act1FrameLoaded: false, preloadStarted: false, pendingSkip: false
};

try { S.best = Number(localStorage.getItem('omega_best_v1') || 0) || 0; } catch (e) { S.best = 0; }
try {
  S.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  S.isTouch = window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 820;
} catch (e) {}
/* v2.2 low-end first: choose a safe boot tier from GPU / cores / memory (and allow ?quality=lite|eco...&low=1). */
function detectDeviceQuality() {
  try {
    const cores = navigator.hardwareConcurrency || 8;
    const mem = navigator.deviceMemory || 8;
    let gpu = '';
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      if (ext) gpu = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    }
    if (/swiftshader|llvmpipe|software|microsoft basic|basic render/i.test(gpu)) return 'lite';
    if (mem <= 2 || cores <= 2) return 'eco';
    const weak = /intel.*(hd|uhd) graphics|mali-[4-7]|adreno [3-5]|powervr/i.test(gpu);
    const strong = /nvidia|geforce|rtx|gtx|radeon|\brx\s?\d|apple m[1-9]|apple gpu/i.test(gpu);
    if (mem <= 4 || cores <= 4 || weak) return 'balanced';
    if (S.isTouch || window.innerWidth < 900) return (mem >= 8 && cores >= 8) ? 'high' : 'balanced';
    if (!gpu) return 'high';               // unknown GPU → conservative, not ultra
    if (strong && mem >= 8 && cores >= 4) return 'ultra';
    return 'high';
  } catch (e) { return 'ultra'; }
}
S.deviceQuality = detectDeviceQuality();
S.initialQuality = S.deviceQuality;
S.quality = S.initialQuality;
try {
  const sp = new URLSearchParams(location.search);
  const want = (sp.get('quality') || '').toLowerCase();
  if (sp.get('low') === '1' || sp.get('low') === 'true') { S.qualityMode = 'lite'; S.quality = 'lite'; }
  else if (['ultra', 'high', 'balanced', 'eco', 'lite'].includes(want)) { S.qualityMode = want; S.quality = want; }
  else if (want === 'auto') { S.qualityMode = 'auto'; }
  else {
    const saved = localStorage.getItem('omega_quality_v1');
    if (['ultra', 'high', 'balanced', 'eco', 'lite'].includes(saved)) { S.qualityMode = saved; S.quality = saved; }
  }
} catch (e) {}
S.net.name = loadStarName();

const TMP = {
  v1: new THREE.Vector3(), v2: new THREE.Vector3(), v3: new THREE.Vector3(), v4: new THREE.Vector3(),
  q: new THREE.Quaternion(), e: new THREE.Euler(), m: new THREE.Matrix4()
};

/* ============================================================
   procedural audio
   ============================================================ */
class OmegaSound {
  constructor() {
    this.ctx = null; this.master = null; this.comp = null; this.noise = null; this.wind = null;
    this.on = false; this.muted = false; this.unlocked = false; this.duckGain = 1;
    this.step = 0; this.nextNote = 0; this.sector = 0; this.energy = 0;
    this.stepDur = 60 / 102 / 2;
  }
  _ensure() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      const c = this.ctx = new AC();
      const m = this.master = c.createGain(); m.gain.value = 0;
      const comp = this.comp = c.createDynamicsCompressor();
      comp.threshold.value = -18; comp.knee.value = 24; comp.ratio.value = 5; comp.attack.value = .006; comp.release.value = .22;
      m.connect(comp); comp.connect(c.destination);
      const len = Math.floor(c.sampleRate * 2.2);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = .994 * b0 + .006 * w; b1 = .96 * b1 + .04 * w; b2 = .86 * b2 + .14 * w;
        d[i] = clamp((b0 * 3.2 + b1 * 1.1 + b2 * .55) * .55, -1, 1);
      }
      this.noise = buf;
      return c;
    } catch (e) { this.ctx = null; return null; }
  }
  _apply() {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const v = this.muted ? 0 : this.on ? 0.72 * this.duckGain : 0;
    try { this.master.gain.cancelScheduledValues(t); this.master.gain.setTargetAtTime(v, t, 0.08); } catch (e) {}
  }
  unlock() {
    const c = this._ensure(); if (!c) return Promise.resolve(false);
    this.unlocked = true;
    try { if (c.state === 'suspended') c.resume().catch(() => {}); } catch (e) {}
    if (S.mode !== 'act1') this.startIfUnlocked();
    return Promise.resolve(true);
  }
  startIfUnlocked() {
    if (this.unlocked && S.mode !== 'act1') {
      if (!this.on) this.start();
    }
  }
  start() {
    const c = this._ensure(); if (!c) return;
    if (this.on) { this._apply(); return; }
    try { if (c.state === 'suspended') c.resume().catch(() => {}); } catch (e) {}
    this.on = true;
    if (!this.wind) {
      try {
        const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
        const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = .55;
        const g = c.createGain(); g.gain.value = 0.035;
        src.connect(bp); bp.connect(g); g.connect(this.master); src.start();
        this.wind = { src, bp, g };
      } catch (e) {}
    }
    this.nextNote = c.currentTime + 0.08;
    this.step = 0;
    this._apply();
    document.body.classList.remove('audio-locked');
    document.body.classList.add('audio-on');
    refreshButtons();
  }
  toggle() {
    if (!this.unlocked) {
      this.unlock().then(() => {
        if (!this.on) this.start();
        else { this.muted = !this.muted; this._apply(); refreshButtons(); }
      });
      return;
    }
    if (!this.on) { this.start(); return; }
    this.muted = !this.muted;
    this._apply();
    refreshButtons();
  }
  duck(on) { this.duckGain = on ? 0.32 : 1; this._apply(); }
  setSector(i) { this.sector = i; }
  _tone(freq, when, dur, gain, type = 'sine', pan = 0) {
    const c = this.ctx; if (!c) return;
    try {
      const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, when);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), when + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      let last = g;
      if (pan && c.createStereoPanner) {
        const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); last = p;
      }
      o.connect(g); last.connect(this.master);
      o.start(when); o.stop(when + dur + 0.06);
    } catch (e) {}
  }
  _pluck(freq, when, gain, dur, type = 'triangle') { this._tone(freq, when, dur, gain, type, (Math.random() - .5) * .5); }
  _pad(root, when, dur) {
    const c = this.ctx; if (!c) return;
    try {
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(0.045, when + 1.1);
      g.gain.setValueAtTime(0.045, when + dur - 1.4);
      g.gain.linearRampToValueAtTime(0.0001, when + dur);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 760; lp.Q.value = .4;
      g.connect(lp); lp.connect(this.master);
      [1, 1.5, 2.005].forEach((mul, i) => {
        const o = c.createOscillator(); o.type = i === 2 ? 'sine' : 'sawtooth';
        o.frequency.value = root * 2 * mul; o.detune.value = (i - 1) * 6;
        const gg = c.createGain(); gg.gain.value = i === 2 ? .3 : .22;
        o.connect(gg); gg.connect(g); o.start(when); o.stop(when + dur + .1);
      });
    } catch (e) {}
  }
  _music(step, when) {
    const roots = [57, 62, 55, 64]; // A3 D4 G3 E4
    const root = roots[this.sector % roots.length];
    const pats = [
      [0, 7, 12, 15, 19, 12, 7, 3, 0, 7, 12, 17, 19, 15, 12, 7],
      [0, 3, 7, 12, 15, 12, 7, 10, 12, 15, 19, 15, 12, 7, 3, 0],
      [0, 7, 10, 12, 17, 12, 10, 7, 0, 5, 12, 15, 19, 15, 12, 5],
      [0, 12, 7, 15, 12, 19, 15, 12, 0, 7, 12, 17, 19, 22, 19, 12]
    ];
    const semi = pats[this.sector % pats.length][step % 16];
    const midi = root + semi;
    const f = 440 * Math.pow(2, (midi - 69) / 12);
    const en = 1 + (this.energy > 0.5 ? 0.35 : 0);
    this._pluck(f, when, 0.048 * en, 0.36, 'triangle');
    if (step % 4 === 2) this._pluck(f * 2, when + 0.06, 0.022 * en, 0.24, 'sine');
    if (step % 4 === 0) {
      const bf = 440 * Math.pow(2, (root - 12 - 69) / 12);
      this._tone(bf, when, 0.42, 0.085, 'sine');
      this._tone(bf * 2, when, 0.28, 0.02, 'triangle');
    }
    if (step % 16 === 0) {
      this._pad(440 * Math.pow(2, (root - 69) / 12), when + 0.05, this.stepDur * 16 + 1.1);
    }
  }
  update(dt, state) {
    if (!this.ctx || !this.on) return;
    const c = this.ctx, t = c.currentTime;
    try {
      const speed = state && state.bike ? state.bike.speed : 24;
      const sp = clamp((speed - 20) / 36, 0, 1);
      const boosting = !!(state && state.bike && state.bike.boosting);
      this.energy = clamp(sp * 0.7 + (boosting ? 0.5 : 0), 0, 1);
      if (this.wind) {
        this.wind.g.gain.setTargetAtTime(0.022 + sp * 0.05 + (boosting ? 0.048 : 0), t, .18);
        this.wind.bp.frequency.setTargetAtTime(290 + sp * 700 + (boosting ? 380 : 0), t, .2);
      }
    } catch (e) {}
    if (this.nextNote < t - 0.6) this.nextNote = t + 0.06;
    let guard = 0;
    while (this.nextNote < t + 0.14 && guard++ < 6) {
      this._music(this.step, this.nextNote);
      this.step++;
      this.nextNote += this.stepDur;
    }
  }
  gate(q) {
    if (!this.ctx || !this.on || this.muted) return;
    const t = this.ctx.currentTime + 0.01;
    try {
      if (q === 2) {
        [1174.7, 1568, 2349.3].forEach((f, i) => { this._tone(f, t + i * 0.055, 0.55, 0.055, 'sine'); this._tone(f * 2, t + i * 0.055, 0.3, 0.018, 'triangle'); });
      } else if (q === 1) {
        [880, 1318.5].forEach((f, i) => this._tone(f, t + i * 0.06, 0.42, 0.045, 'sine'));
      } else {
        this._tone(146.8, t, 0.5, 0.07, 'sine'); this._tone(110, t + 0.08, 0.5, 0.05, 'sine');
      }
    } catch (e) {}
  }
  orb() {
    if (!this.ctx || !this.on || this.muted) return;
    const t = this.ctx.currentTime + 0.005;
    this._tone(1568, t, 0.22, 0.028, 'sine'); this._tone(2093, t + 0.04, 0.2, 0.018, 'sine');
  }
  ui() { if (this.ctx && this.on && !this.muted) this._tone(660, this.ctx.currentTime + .005, .1, .022, 'triangle'); }
  whoosh(power = 1) {
    if (!this.ctx || !this.on || this.muted) return;
    const c = this.ctx, t = c.currentTime;
    try {
      const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.1;
      bp.frequency.setValueAtTime(140, t); bp.frequency.exponentialRampToValueAtTime(2600, t + 0.9); bp.frequency.exponentialRampToValueAtTime(380, t + 2.2);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16 * power, t + 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.3);
      src.connect(bp); bp.connect(g); g.connect(this.master); src.start(t); src.stop(t + 2.4);
    } catch (e) {}
  }
  boostStart() {
    if (!this.ctx || !this.on || this.muted) return;
    const c = this.ctx, t = c.currentTime;
    try {
      const o = c.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(440, t + 0.35);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(300, t); lp.frequency.exponentialRampToValueAtTime(2200, t + 0.4);
      o.connect(lp); lp.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.7);
    } catch (e) {}
  }
  jump(boosted = false) {
    if (!this.ctx || !this.on || this.muted) return;
    const t = this.ctx.currentTime + 0.005;
    try {
      const f = boosted ? 392 : 294;
      const o = this.ctx.createOscillator(); o.type = 'triangle';
      o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (boosted ? 4.2 : 3.2), t + 0.28);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.085, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.46);
      this._tone(boosted ? 1568 : 1174.7, t + 0.12, 0.22, 0.02, 'sine');
    } catch (e) {}
  }
  land(power = 0.5) {
    if (!this.ctx || !this.on || this.muted) return;
    const t = this.ctx.currentTime + 0.005;
    try {
      this._tone(110, t, 0.3, 0.075 * (0.7 + power * 0.5), 'sine');
      this._tone(196, t + 0.01, 0.22, 0.035, 'triangle');
      if (power > 0.8) this._tone(784, t + 0.05, 0.4, 0.03, 'sine');
    } catch (e) {}
  }
  trick(power = 1) {
    if (!this.ctx || !this.on || this.muted) return;
    const t = this.ctx.currentTime + 0.005;
    try {
      const scale = [659.25, 830.6, 987.77, 1318.5, 1568];
      const n = Math.min(scale.length, 2 + Math.round(power * 2));
      for (let i = 0; i < n; i++) this._tone(scale[i], t + i * 0.055, 0.42, 0.04, 'triangle');
      this._tone(2637, t + 0.06, 0.26, 0.018, 'sine');
    } catch (e) {}
  }
  /* v3.0 — DNF-style awakening cut-in sting, star dash and star slam. */
  awaken() {
    if (!this.ctx || !this.on || this.muted) return;
    const c = this.ctx, t = c.currentTime + 0.01;
    try {
      // rising power chord + sub drop + shimmer, ~1.1s
      [220, 329.63, 440, 659.25, 880].forEach((f, i) => {
        this._tone(f, t + i * 0.085, 0.9, 0.034, i < 2 ? 'triangle' : 'sine');
        this._tone(f * 2, t + 0.48 + i * 0.04, 0.6, 0.016, 'sine');
      });
      this._tone(55, t, 1.15, 0.075, 'sine');
      this._tone(1760, t + 0.5, 0.75, 0.022, 'triangle');
      this._tone(2637, t + 0.62, 0.65, 0.018, 'sine');
      const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.setValueAtTime(600, t); hp.frequency.exponentialRampToValueAtTime(4200, t + 0.9);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.28); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.15);
      src.connect(hp); hp.connect(g); g.connect(this.master); src.start(t); src.stop(t + 1.2);
    } catch (e) {}
  }
  dash() {
    if (!this.ctx || !this.on || this.muted) return;
    const t = this.ctx.currentTime + 0.005;
    try {
      const o = this.ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(1250, t); o.frequency.exponentialRampToValueAtTime(320, t + 0.16);
      const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.055, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.25);
      this._tone(1568, t + 0.02, 0.18, 0.022, 'sine');
    } catch (e) {}
  }
  slam() {
    if (!this.ctx || !this.on || this.muted) return;
    const t = this.ctx.currentTime + 0.005;
    try {
      this._tone(70, t, 0.42, 0.11, 'sine');
      this._tone(110, t + 0.02, 0.3, 0.06, 'triangle');
      this._tone(1568, t + 0.04, 0.3, 0.024, 'sine');
      const src = this.ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
      const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(160, t + 0.4);
      const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.11, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      src.connect(lp); lp.connect(g); g.connect(this.master); src.start(t); src.stop(t + 0.5);
    } catch (e) {}
  }
  ring(kind = 'air') {
    if (!this.ctx || !this.on || this.muted) return;
    const t = this.ctx.currentTime + 0.005;
    try {
      const root = kind === 'ceil' ? 1318.5 : kind === 'wall' ? 1046.5 : 1568;
      [1, 1.25, 1.5, 2].forEach((m, i) => this._tone(root * m, t + i * 0.045, 0.46, 0.038, i === 3 ? 'sine' : 'triangle'));
    } catch (e) {}
  }
  wall(level = 1) {
    if (!this.ctx || !this.on || this.muted) return;
    const t = this.ctx.currentTime + 0.005;
    try {
      if (level >= 2) {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this._tone(f, t + i * 0.06, 0.5, 0.04, 'sine'));
        this._tone(2093, t + 0.18, 0.32, 0.02, 'triangle');
      } else {
        [392, 523.25, 659.25].forEach((f, i) => this._tone(f, t + i * 0.06, 0.38, 0.036, 'triangle'));
      }
    } catch (e) {}
  }
  sector(i) {
    if (!this.ctx || !this.on || this.muted) return;
    const t = this.ctx.currentTime + 0.02;
    try {
      const roots = [440, 493.88, 392, 523.25];
      const r = roots[i % roots.length];
      [r, r * 1.5, r * 2, r * 2.52].forEach((f, k) => this._tone(f, t + k * 0.07, 1.2, 0.032, 'sine'));
    } catch (e) {}
  }
}
S.sound = new OmegaSound();
const sound = S.sound;

/* ============================================================
   Act I bridge / transition
   ============================================================ */
function b64utf8(b64) {
  const bin = atob(b64);
  const len = bin.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder('utf-8').decode(bytes);
}
function postAct1(msg) { try { const f = $('act1Frame'); if (f && f.contentWindow) f.contentWindow.postMessage(msg, '*'); } catch (e) {} }
function noteGesture() {
  try { sound.unlock(); } catch (e) {}
}
function setupAct1() {
  const f = $('act1Frame');
  try {
    f.srcdoc = window.__OMEGA_ACT1_HTML__ || (window.__ACT1_HTML_B64__ ? b64utf8(window.__ACT1_HTML_B64__) : '');
  } catch (e) {
    $('fallbackText').textContent = 'Act I 资源解码失败。';
  }
  f.addEventListener('load', () => {
    S.act1FrameLoaded = true;
    document.body.classList.add('is-ready');
  });
  window.addEventListener('message', (ev) => {
    const d = ev.data || {};
    if (d.type === 'omega-gesture') noteGesture();
    else if (d.type === 'omega-skip') triggerSkip('enter');
    else if (d.type === 'omega-act1' && d.state) {
      S.act1 = Object.assign(S.act1, d.state);
      if (!S.preloadStarted && (S.act1.phase === 'loop' || S.act1.evolved)) setTimeout(startPreload, 350);
      if (S.act1.evolved && !S.act1Evo && S.mode === 'act1') {
        S.act1Evo = true;
        document.body.classList.remove('is-ready');
        scheduleAutoVoid();
      }
    }
  });
  // hard fallback: if Act I never evolves, auto-evolve it and go
  setTimeout(() => {
    if (S.mode === 'act1') triggerSkip('timeout');
  }, 26000);
}
function scheduleAutoVoid() {
  if (S.autoVoidScheduled || S.mode !== 'act1') return;
  S.autoVoidScheduled = true;
  clearTimeout(S.autoVoidTimer);
  S.autoVoidTimer = setTimeout(() => {
    if (S.mode !== 'act1' || S.skipScheduled) return;
    if (S.net.open || S.charOpen) { S.autoVoidScheduled = false; scheduleAutoVoid(); return; }
    postAct1({ type: 'omega-mute' });
    beginVoid().catch(() => {});
  }, 1900);
}
function triggerSkip(reason) {
  if (S.net.open || S.charOpen) return;
  if (S.mode !== 'act1' || S.skipScheduled) return;
  if (!S.ready) {
    // Act II is still preloading: remember the request, show the skip button when ready
    S.pendingSkip = true;
    startPreload();
    return;
  }
  S.skipScheduled = true;
  clearTimeout(S.autoVoidTimer);
  document.body.classList.remove('is-ready');
  postAct1({ type: 'omega-evolve' });
  postAct1({ type: 'omega-mute' });
  try { sound.unlock(); } catch (e) {}
  const delay = S.act1.evolved ? 650 : 1550;
  setTimeout(() => { if (S.mode === 'act1') beginVoid().catch(() => {}); }, delay);
}
async function beginVoid() {
  if (S.mode !== 'act1' || S.voiding) return;
  S.voiding = true;
  clearTimeout(S.autoVoidTimer);
  if (!S.readyPromise) startPreload();
  try { await S.readyPromise; } catch (e) {}
  if (!S.ready) { S.voiding = false; showFallback(S.readyError || '3D 世界初始化失败'); return; }
  postAct1({ type: 'omega-mute' });
  S.voiding = false;
  setMode('void');
  try { sound.startIfUnlocked(); sound.whoosh(1.2); } catch (e) {}
  await sleep(1150);
  iframeCleanup();
  startPV();
  setTimeout(iframeCleanup, 900);
}
function iframeCleanup() {
  try { const f = $('act1Frame'); if (f) f.remove(); const w = $('act1Wrap'); if (w) w.remove(); } catch (e) {}
}
function showFallback(msg) {
  const t = $('fallbackText');
  if (t && msg) t.textContent = String(msg);
  $('fallback').hidden = false;
  document.body.classList.remove('is-ready');
}

/* ============================================================
   mode / UI wiring
   ============================================================ */
function setMode(mode) {
  S.mode = mode;
  const b = document.body;
  b.classList.remove('mode-act1', 'mode-void', 'mode-pv', 'mode-play', 'mode-pause');
  b.classList.add('mode-' + mode);
  const hud = $('hud'), pv = $('pvUI'), vo = $('voidOverlay'), p = $('pause');
  if (hud) hud.setAttribute('aria-hidden', mode === 'play' || mode === 'pause' ? 'false' : 'true');
  if (pv) pv.setAttribute('aria-hidden', mode === 'pv' ? 'false' : 'true');
  if (vo) vo.setAttribute('aria-hidden', mode === 'void' ? 'false' : 'true');
  if (p) { p.hidden = mode !== 'pause'; if (mode === 'pause') updatePause(); }
}
function refreshButtons() {
  const on = !!(sound.on && !sound.muted);
  const ba = $('btnAudio');
  if (ba) {
    ba.classList.toggle('on', on);
    ba.setAttribute('aria-label', on ? '关闭声场' : '开启声场');
    ba.title = on ? '声场：开 (M)' : '声场：关 (M)';
  }
  const pa = $('btnPauseAudio');
  if (pa) { const s = pa.querySelector('span'); if (s) s.textContent = '声场 · ' + (on ? '开' : '关'); }
  const q = $('btnQuality');
  if (q) { const s = q.querySelector('span'); if (s) s.textContent = '画质 · ' + (S.qualityMode === 'auto' ? '自动 · ' + S.quality : S.quality); }
  const chip = $('wasmChip');
  if (chip) chip.textContent = S.wasmReady ? 'RUST/WASM' : 'JS CORE';
}
function updatePause() {
  const b = S.bike;
  if (!b) return;
  const sec = SECTORS[S.sector] || SECTORS[0];
  const items = [
    ['SPEED', Math.round(b.speed * 3.6) + ' km/h'],
    ['SCORE', pad(S.score)],
    ['DISTANCE', Math.round(b.s) + ' m'],
    ['COMBO', '×' + S.combo],
    ['GATES', S.gatesPassed + ' / ' + (S.course ? S.course.gates.length : 20)],
    ['STARDUST', String(S.orbsCollected)],
    ['RINGS', S.ringsCollected + ' / ' + (S.course && S.course.rings ? S.course.rings.length : 24)],
    ['TRICKS', String(S.tricks || 0)],
    ['SECTOR', sec.name + ' · L' + pad(S.lap, 2)],
    ['TRAIT', (isUltra(S.character) ? '✦ ' : '') + (S.trait ? S.trait.name : '—')]
  ];
  const el = $('pauseStats');
  if (el) el.innerHTML = items.map(([k, v]) => `<div class="p-stat"><span>${k}</span><b>${v}</b></div>`).join('');
  { const pg = $('btnPauseGlance'); if (pg) { const s = pg.querySelector('span'); if (s) s.textContent = S.cameraMode === 'beauty' ? '欣赏视角 · 开' : '欣赏视角 · 回眸'; } }
  { const pv = $('btnPausePOV'); if (pv) { const s = pv.querySelector('span'); if (s) s.textContent = S.cameraMode === 'beauty' ? '切换视角 · 回眸' : S.cameraMode === '1st' ? '切换视角 · 第一' : '切换视角 · 第三'; } }
  refreshButtons();
}
function setPaused(v) {
  if (v) {
    if (S.mode !== 'play') return;
    clearKeys();
    if (S.cutT > 0) { S.camSnap = true; clearAwakenUI(); }
    S.pauseAt = performance.now();
    hideVoice(true);
    setMode('pause');
    try { sound.duck(true); sound.ui(); } catch (e) {}
    updatePause();
  } else {
    if (S.mode !== 'pause') return;
    setMode('play');
    if (S.pauseAt) { S.comboDeadline += performance.now() - S.pauseAt; S.pauseAt = 0; }
    try { sound.duck(false); } catch (e) {}
    lastFrame = performance.now();
    S.acc = 0;
    S.fpsFrames.length = 0; S.p95 = 0; S.autoLast = performance.now();
    refreshButtons();
  }
}
function setPhoto(v) {
  if (v) {
    if (S.mode !== 'play') return;
    S.photo = true;
    if (S.cutT > 0) clearAwakenUI();
    S.photoAt = performance.now();
    hideVoice(true);
    try { if (S.ghosts && S.ghosts.group) S.ghosts.group.visible = false; } catch (e) {}
    document.body.classList.add('is-photo');
    clearKeys();
    try { sound.duck(true); } catch (e) {}
  } else {
    if (!S.photo) return;
    S.photo = false;
    if (S.photoAt) { S.comboDeadline += performance.now() - S.photoAt; S.photoAt = 0; }
    S.poseT = 0; S.actT = 0;
    document.body.classList.remove('is-photo');
    S.acc = 0;
    try { sound.duck(false); } catch (e) {}
    lastFrame = performance.now();
    setTimeout(() => { if (S.mode === 'play' && !S.photo) maybeVoice('photo', { force: true }); }, 420);
  }
}
function togglePhoto() {
  if (S.mode !== 'play') return;
  setPhoto(!S.photo);
}
function toggleFull() {
  try {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
    else if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
  } catch (e) {}
}
function toggleAudio() { sound.toggle(); refreshButtons(); }
function cycleQuality() {
  const modes = ['auto', 'ultra', 'high', 'balanced', 'eco', 'lite'];
  const i = modes.indexOf(S.qualityMode);
  const next = modes[(i + 1) % modes.length];
  applyQuality(next);
  refreshButtons();
  if (S.mode === 'pause') updatePause();
}
function applyQuality(mode) {
  S.qualityMode = mode;
  S.quality = mode === 'auto' ? S.deviceQuality : mode;
  try { if (mode === 'auto') localStorage.removeItem('omega_quality_v1'); else localStorage.setItem('omega_quality_v1', mode); } catch (e) {}
  S.autoDpr = 1;
  try { if (S.world && S.world.setDprScale) S.world.setDprScale(1); } catch (e) {}
  try { if (S.world && S.world.setQuality) S.world.setQuality(S.quality); } catch (e) {}
  S.autoLast = performance.now();
  S.fpsFrames.length = 0;
  S.autoFrames.length = 0;
  S.p95 = 0;
  refreshButtons();
}
/* ---------------- changelog modal (L / pause menu) ---------------- */
function escHtml(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
function renderChangelog() {
  const el = $('changelogBody'); if (!el) return;
  const entries = CHANGELOG.map((c) => {
    const items = (c.items || []).map((t) => `<li>${escHtml(t)}</li>`).join('');
    return `<section class="cl-entry${c.latest ? ' latest' : ''}">
      <div class="cl-entry-head"><span class="cl-ver">${escHtml(c.version)}</span><b>${escHtml(c.name)}</b><i>${escHtml(c.en)}</i><time>${escHtml(c.date)}</time>${c.latest ? '<em>NEW</em>' : ''}</div>
      <ul class="cl-items">${items}</ul>
    </section>`;
  }).join('');
  const cast = CAST.map(([name, desc]) => `<div class="cl-credit"><b>${escHtml(name)}</b><span>${escHtml(desc)}</span></div>`).join('');
  const ai = AI_CREDITS.map(([name, desc]) => `<div class="cl-credit"><b>${escHtml(name)}</b><span>${escHtml(desc)}</span></div>`).join('');
  const sisters = SISTER_NOTES.map(([name, text]) => `<div class="cl-sister"><p>“${escHtml(text)}”</p><b>—— ${escHtml(name)}</b></div>`).join('');
  const sisters3 = SISTER_NOTES_V3.map(([name, text]) => `<div class="cl-sister"><p>“${escHtml(text)}”</p><b>—— ${escHtml(name)}</b></div>`).join('');
  el.innerHTML = `
    <div class="cl-note"><span>DIRECTOR'S NOTE</span><p>${escHtml(DIRECTOR_NOTE)}</p></div>
    <div class="cl-section-k">CHANGELOG · 版本更新日志</div>
    ${entries}
    <div class="cl-section-k">THE CAST · 19 位骑手全员署名</div>
    <div class="cl-credits">${cast}</div>
    <div class="cl-section-k">AI COLLABORATORS · 一起造梦的大家</div>
    <div class="cl-credits">${ai}</div>
    <div class="cl-section-k">SISTERS' GLANCE · 姐妹与导演的回眸 / 狂想后记</div>
    <div class="cl-sisters">${sisters}</div>
    <div class="cl-section-k">SISTERS' RHAPSODY · v3.0 狂想后记</div>
    <div class="cl-sisters">${sisters3}</div>
    <div class="cl-dedication">${escHtml(DEDICATION)}　·　${escHtml('cyvaleth.com')}　·　献给所有可爱的她们 ❤</div>
    <div class="cl-hdpack">✨ 高清角色写真包（R2 免费下载）：<a href="${escHtml(LINKS.hdPack)}" target="_blank" rel="noopener">19 位骑手 · 2K 写真 × 2 + 512px 头像 + 全员立绘总览 →</a></div>
    <div class="cl-hdpack">💎 MAX ULTRA · 小鲸 &amp; M4（R2 免费下载）：<a href="${escHtml(LINKS.ultraPack)}" target="_blank" rel="noopener">GLB 模型 + 4K 精修 + 手机壁纸 + 1024 头像 + ULTRA+ 实机模块 · 默认用你的模型（小鲸）→</a></div>
    <div class="cl-foot">形象与素材来源：首发页 whale.chu-2.moe（7348 个 clip-path）· B 站 @ZipZipPipe · @这个刀子真甜 · @上善无形（社区二创，非官方）· dsh-pet（Apache-2.0）· chu-pet 官方角色 · MiniMax M4 原画/表情包（搭档提供）。本作是社区鲸鱼娘的又一次二创；再分发请保留全部署名与许可。<br>我们的家园：${escHtml(LINKS.home)}　·　在线：${escHtml(LINKS.play)}　·　公众号 linyucion　·　${escHtml(BUILD_NAME)} ${escHtml(VERSION)}</div>`;
}
function openChangelog() {
  if (S.logOpen) return;
  if (S.charOpen || S.net.open || S.ultraOpen) return;
  if (S.mode === 'play') { setPaused(true); S.logResume = true; }
  else if (S.mode === 'pause') { S.logResume = false; }
  else return;
  renderChangelog();
  S.logOpen = true;
  const el = $('changelog'); if (el) el.hidden = false;
  try { sound.ui(); } catch (e) {}
}
function closeChangelog() {
  if (!S.logOpen) return;
  S.logOpen = false;
  const el = $('changelog'); if (el) el.hidden = true;
  const resume = !!S.logResume; S.logResume = false;
  if (resume && S.mode === 'pause') setPaused(false);
  try { sound.ui(); } catch (e) {}
}
function setupUI() {
  $('btnSkipAct1').addEventListener('click', () => triggerSkip('click'));
  $('pvSkip').addEventListener('click', (e) => { e.stopPropagation(); skipPV(); });
  $('btnAudio').addEventListener('click', toggleAudio);
  $('btnPause').addEventListener('click', () => { if (S.photo) setPhoto(false); setPaused(true); });
  $('btnPhoto').addEventListener('click', togglePhoto);
  const pt = $('photoTag'); if (pt) pt.addEventListener('click', () => { if (S.photo) setPhoto(false); });
  $('btnFull').addEventListener('click', toggleFull);
  $('btnResume').addEventListener('click', () => setPaused(false));
  $('btnRestart').addEventListener('click', () => restartRun(true));
  $('btnPausePOV').addEventListener('click', () => { togglePOV(); updatePause(); });
  const pg = $('btnPauseGlance'); if (pg) pg.addEventListener('click', () => { toggleBeauty(); updatePause(); });
  $('btnPauseAudio').addEventListener('click', () => { toggleAudio(); updatePause(); });
  $('btnQuality').addEventListener('click', () => { cycleQuality(); updatePause(); });
  const pl = $('btnPauseLog'); if (pl) pl.addEventListener('click', () => openChangelog());
  const cl = $('changelogClose'); if (cl) cl.addEventListener('click', () => closeChangelog());
  const cl2 = $('changelogClose2'); if (cl2) cl2.addEventListener('click', () => closeChangelog());
  const ch = $('changelog'); if (ch) ch.addEventListener('click', (e) => { if (e.target === ch) closeChangelog(); });
  $('btnBackAct1').addEventListener('click', () => { try { location.reload(); } catch (e) {} });
  $('btnFallbackReload').addEventListener('click', () => { try { location.reload(); } catch (e) {} });
  const tg = (id, on, off) => {
    const el = $(id); if (!el) return;
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); try { el.setPointerCapture(e.pointerId); } catch (x) {} on(); });
    const up = (e) => { e.preventDefault(); off(); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', off);
  };
  tg('touchLeft', () => {
    const now = performance.now();
    if (now - S.lastLeftTap < 300) S.dashQueued = 1;
    S.lastLeftTap = now; S.touch.left = true;
  }, () => { S.touch.left = false; });
  tg('touchRight', () => {
    const now = performance.now();
    if (now - S.lastRightTap < 300) S.dashQueued = -1;
    S.lastRightTap = now; S.touch.right = true;
  }, () => { S.touch.right = false; });
  // v3.0 — tap star burst (no need to hold); jump/flip/glide/trick buttons added for mobile
  { const tb = $('touchBoost'); if (tb) tb.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); S.burstQueued = true; try { tb.setPointerCapture(e.pointerId); } catch (x) {} }); }
  tg('touchJump', () => { S.touch.jump = true; S.jumpQueued = true; }, () => { S.touch.jump = false; });
  tg('touchFlip', () => { S.touch.flip = true; }, () => { S.touch.flip = false; });
  tg('touchGlide', () => { S.touch.glide = true; }, () => { S.touch.glide = false; });
  { const tt = $('touchTrick'); if (tt) tt.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); S.actQueued = true; try { tt.setPointerCapture(e.pointerId); } catch (x) {} }); }
  $('touchPOV').addEventListener('click', (e) => { e.preventDefault(); togglePOV(); });
  document.body.classList.toggle('is-touch', S.isTouch);
  renderMoveSheet();
  setupCharUI();
  setupUltraUI();
  setupNetUI();
}

/** v3.0 — build the move sheet from actions.js (M4 names + 小鲸 key bindings). */
function renderMoveSheet() {
  const host = $('moveList'); if (!host) return;
  host.replaceChildren();
  for (const g of MOVE_GROUPS) {
    const sec = document.createElement('div'); sec.className = 'mv-group';
    sec.appendChild(mk('div', 'mv-h', g.title));
    if (g.sub) sec.appendChild(mk('div', 'mv-sub', g.sub));
    for (const m of g.moves) {
      const row = document.createElement('div'); row.className = 'mv-row';
      const k = mk('kbd', 'mv-keys', m.keys);
      const name = mk('b', 'mv-name', m.name);
      const en = mk('i', 'mv-en', m.en);
      const tip = mk('span', 'mv-tip-t', m.tip);
      const sc = mk('small', 'mv-score', m.score);
      row.append(k, name, en, tip, sc);
      sec.appendChild(row);
    }
    host.appendChild(sec);
  }
  const tip = $('moveTip'); if (tip) tip.textContent = MOVE_TIP + ' · 键位与计分：小鲸';
}

/* ============================================================
   Characters, side rail & anonymous co-op
   ============================================================ */
const CHAR_STORE_KEY = 'omega_character_v2';
const NET_EMOTE_ICONS = { go: '🚀', nice: '✨', wait: '🫧', boost: '⚡', love: '❤', help: '🥺' };
const netStatZero = () => ({ gates: 0, orbs: 0, resonance: 0, level: 1 });
let netClient = null;
function mk(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
function setText(id, text) { const el = $(id); if (el && text != null) el.textContent = text; }
function validHex(c) { return typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : '#8fffe0'; }
function charDisplayName(id) { const c = getCharacter(id || DEFAULT_CHARACTER); return c ? c.name : 'DeepSeek 鲸鱼娘'; }
/** v3.0 — apply the current rider's trait to shared run state. */
function refreshTrait() {
  S.trait = traitFor(S.character || DEFAULT_CHARACTER);
  S.maxJumps = maxJumps(S.character || DEFAULT_CHARACTER);
  S.comboCap = S.trait.mods.comboCap || 8;
  S.dashCD = 0; S.actCD = 0; S.poseCD = 0;
}
function comboCapNow() { return S.comboCap || (S.trait ? S.trait.mods.comboCap : 8) || 8; }
function comboDeadlineFor(ms) {
  const w = (S.trait && S.trait.mods.comboWindow) || 1;
  return performance.now() + ms * w;
}
function normNetStats(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
  return {
    gates: Math.max(0, Math.round(num(s.gates, 0))),
    orbs: Math.max(0, Math.round(num(s.orbs, 0))),
    resonance: clamp(num(s.resonance, 0), 0, 100),
    level: Math.max(1, Math.round(num(s.level, 1)))
  };
}
function loadSavedCharacter() {
  try {
    const id = localStorage.getItem(CHAR_STORE_KEY);
    return CHARACTERS.some((c) => c.id === id) ? id : DEFAULT_CHARACTER;
  } catch (e) { return DEFAULT_CHARACTER; }
}
function updateCharacterUI() {
  const c = getCharacter(S.character || DEFAULT_CHARACTER);
  const av = $('railAvatar');
  if (av) { if (av.getAttribute('src') !== c.portrait) av.src = c.portrait; av.alt = c.name; }
  const rc = $('railChar');
  if (rc) rc.style.setProperty('--char-accent', c.accent);
  document.querySelectorAll('.char-opt').forEach((el) => {
    const on = el.dataset.char === c.id;
    el.classList.toggle('sel', on);
    el.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  const foot = $('charFoot');
  if (foot) foot.textContent = `默认骑手：DeepSeek 鲸鱼娘 · 小鲸（你的模型） · ${CHARACTERS.length} 位骑手各有专属特性 · 小鲸 / M4 为 MAX ULTRA 精修模型 · 全员署名见「更新日志」`;
}
function buildCharGrid() {
  const grid = $('charGrid'); if (!grid) return;
  grid.replaceChildren();
  for (const g of ['original', 'cn', 'global']) {
    const items = CHARACTERS.filter((c) => c.group === g);
    if (!items.length) continue;
    const head = mk('div', 'char-group-head');
    head.append(mk('b', null, CHAR_GROUPS[g] || g), mk('span', null, items.length + ' 位'));
    grid.appendChild(head);
    for (const c of items) {
      const btn = mk('button', 'char-opt');
      btn.type = 'button';
      btn.dataset.char = c.id;
      btn.style.setProperty('--c-accent', c.accent);
      const art = mk('div', 'c-art');
      const img = mk('img');
      img.src = c.portrait; img.alt = c.name; img.draggable = false;
      const badges = [mk('span', 'c-tier', g === 'original' ? '原版' : g === 'cn' ? '国内' : '海外'), mk('span', 'c-tick', '✓')];
      if (c.id === DEFAULT_CHARACTER) badges.push(mk('span', 'c-ultra c-default', '默认 · 你的模型'));
      else if (isUltra(c.id)) badges.push(mk('span', 'c-ultra', 'MAX ULTRA'));
      const tr = traitFor(c.id);
      art.append(img, ...badges);
      btn.append(art, mk('div', 'c-name', c.name), mk('div', 'c-sub', c.sub ? c.en + ' · ' + c.sub : c.en), mk('div', 'c-trait', '✦ ' + tr.name + ' · ' + tr.desc), mk('div', 'c-tag', c.tagline));
      btn.addEventListener('click', () => { applyCharacter(c.id); try { sound.ui(); } catch (e) {} });
      grid.appendChild(btn);
    }
  }
  updateCharacterUI();
}
function applyCharacter(id, opts) {
  const c = getCharacter(id || DEFAULT_CHARACTER);
  if (!c) return null;
  S.character = c.id;
  refreshTrait();
  try { localStorage.setItem(CHAR_STORE_KEY, c.id); } catch (e) {}
  try { if (S.rider && typeof S.rider.setCharacter === 'function') S.rider.setCharacter(c.id); } catch (e) {}
  try { syncUltraCharacter(); } catch (e) {}
  hideVoice(true);
  updateCharacterUI();
  if (S.mode === 'pause') { try { updatePause(); } catch (e) {} }
  if (opts && opts.feed && S.mode === 'play' && !S.photo) showFeed(c.name, '换装完成 · 继续往后骑', 'good', true);
  return c;
}
/* ---------------- v3.2 — R2 MAX ULTRA model library + ULTRA+ live layer ---------------- */
function setUltraStatus(msg, kind = '') {
  S.ultraStatus = msg || '';
  const el = $('ultraStatus');
  if (el) { el.textContent = S.ultraStatus; el.className = 'ultra-status' + (kind ? ' ' + kind : ''); }
}
function updateUltraUI() {
  const ej = $('ultraEject'); if (ej) ej.hidden = !S.ultraLoaded;
  document.querySelectorAll('.u-load').forEach((b) => {
    const id = b.dataset.ultra;
    b.disabled = !!S.ultraBusy;
    const on = S.ultraLoaded && S.ultraChar === id;
    b.classList.toggle('active', on);
    b.textContent = on ? '✓ ULTRA+ 已载入 · 点此重载' : '⚡ 载入实机 ULTRA+';
  });
  document.querySelectorAll('.u-card').forEach((c) => c.classList.toggle('is-on', S.ultraLoaded && S.ultraChar === c.dataset.ultra));
  const ru = $('railUltra'); if (ru) ru.classList.toggle('active', S.ultraLoaded);
}
function renderUltraGrid() {
  const host = $('ultraGrid'); if (!host) return;
  host.replaceChildren();
  for (const u of ULTRA_MODELS) {
    const c = getCharacter(u.id) || {};
    const card = mk('div', 'u-card');
    card.dataset.ultra = u.id;
    const head = mk('div', 'u-head');
    const img = mk('img', 'u-av');
    img.src = ULTRA_R2 + u.avatar; img.alt = u.name; img.loading = 'lazy'; img.draggable = false;
    img.onerror = () => { if (c.portrait && img.src.indexOf(c.portrait) < 0) img.src = c.portrait; };
    const meta = mk('div', 'u-meta');
    meta.append(
      mk('div', 'u-name', u.name),
      mk('div', 'u-sub', u.sub),
      mk('div', 'u-tris', u.tris + ' · GLB ' + u.glbSize),
      mk('div', 'u-look', u.look)
    );
    head.append(img, meta);
    const plus = mk('div', 'u-plus', 'R2 ULTRA+ 增强层：' + u.plus);
    const dl = mk('div', 'u-dlrow');
    const link = (href, label, cls) => { const a = mk('a', 'u-dl' + (cls ? ' ' + cls : ''), label); a.href = ULTRA_R2 + href; a.target = '_blank'; a.rel = 'noopener'; return a; };
    dl.append(link(u.glb, '⬇ GLB · ' + u.glbSize, 'primary'), link(u.k4, '⬇ 4K 正面'), link(u.phone, '⬇ 手机壁纸'), link(u.avatar, '⬇ 1024 头像'));
    const act = mk('div', 'u-actrow');
    const load = mk('button', 'u-load net-btn primary');
    load.type = 'button'; load.dataset.ultra = u.id; load.textContent = '⚡ 载入实机 ULTRA+';
    load.addEventListener('click', () => { loadUltraPlus(u.id); });
    const dlAll = mk('a', 'u-dl', '⬇ 整包 · GLB + 4K + 壁纸 + 头像 + 文档');
    dlAll.href = ULTRA_PACK_URL; dlAll.target = '_blank'; dlAll.rel = 'noopener';
    act.append(load, dlAll);
    card.append(head, plus, dl, act);
    host.appendChild(card);
  }
}
function openUltraPanel() {
  const panel = $('ultraPanel');
  if (!panel || S.ultraOpen) return;
  if (S.mode === 'play') {
    if (S.photo) setPhoto(false);
    S.ultraResume = true;
    setPaused(true);
  } else if (S.mode === 'pause') {
    S.ultraResume = false;
  } else return;
  if (S.net.open) closeNetLobby(true, true);
  S.ultraOpen = true;
  panel.hidden = false;
  document.body.classList.add('ultra-open');
  renderUltraGrid();
  updateUltraUI();
  if (S.ultraLoaded) setUltraStatus('✅ R2 ULTRA+ 已载入：' + charDisplayName(S.ultraChar) + ' · 极·增强层正在实机生效；可继续骑，或点上方切换/重载。', 'ok');
  else setUltraStatus('实机 MAX ULTRA 已启用。点「载入实机 ULTRA+」从 R2 拉取极·增强层（约 1–2 秒，需联网）；离线时实机 MAX ULTRA 照常可用。', '');
  try { const f = panel.querySelector('.u-load') || $('ultraClose'); if (f) f.focus({ preventScroll: true }); } catch (e) {}
}
function closeUltraPanel(resume = true) {
  if (!S.ultraOpen) return;
  const panel = $('ultraPanel'); if (panel) panel.hidden = true;
  S.ultraOpen = false;
  document.body.classList.remove('ultra-open');
  const shouldResume = !!(resume && S.ultraResume);
  S.ultraResume = false;
  if (shouldResume && S.mode === 'pause') setPaused(false);
  else if (S.mode === 'pause') { try { updatePause(); } catch (e) {} }
  try { sound.ui(); } catch (e) {}
}
function ensureUltraScript() {
  if (window.__OMEGA_ULTRA_PLUS__) return Promise.resolve(window.__OMEGA_ULTRA_PLUS__);
  if (S.ultraScript) return S.ultraScript;
  S.ultraScript = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = ULTRA_MODULE_URL + '?v=32f1';
    s.async = true;
    s.onload = () => {
      if (window.__OMEGA_ULTRA_PLUS__) resolve(window.__OMEGA_ULTRA_PLUS__);
      else { S.ultraScript = null; try { s.remove(); } catch (e) {} reject(new Error('R2 模块未就绪')); }
    };
    s.onerror = () => { S.ultraScript = null; try { s.remove(); } catch (e) {} reject(new Error('R2 网络不可用')); };
    document.head.appendChild(s);
  });
  return S.ultraScript;
}
async function loadUltraPlus(id) {
  if (S.ultraBusy) return false;
  const target = (id === 'deepseek' || id === 'minimax-m4') ? id : (S.ultraLoaded && S.ultraChar ? S.ultraChar : (S.character === 'minimax-m4' ? 'minimax-m4' : 'deepseek'));
  S.ultraBusy = true;
  setUltraStatus('正在从 R2 载入 ULTRA+ 极·增强层…（约 1–2 秒）', 'busy');
  updateUltraUI();
  try {
    if (S.character !== target) applyCharacter(target, { feed: false });
    const mod = await ensureUltraScript();
    if (!S.rider || !S.rider.group) throw new Error('骑手尚未就绪，请进入骑行后再载入');
    mod.init({ THREE: THREE, root: S.rider.group, character: target });
    S.ultraMod = mod; S.ultraLoaded = true; S.ultraChar = target;
    setUltraStatus('✅ 已载入 R2 ULTRA+：' + charDisplayName(target) + ' · ' + (target === 'deepseek' ? '双星环 / 星纱 / 珍珠流苏 / 星露光尘' : '导演胶片环 / 场记板 / 金穗 / 红纱长尾') + ' 已生效，继续骑吧！', 'ok');
    try { showFeed('R2 ULTRA+ 已载入', charDisplayName(target) + ' · 极·增强层', 'good', true); } catch (e) {}
    try { sound.trick(0.88); } catch (e) {}
    S.ultraBusy = false; updateUltraUI();
    return true;
  } catch (e) {
    S.ultraBusy = false;
    setUltraStatus('载入失败：' + (e && e.message ? e.message : e) + '。离线或网络受限时，实机 MAX ULTRA 仍然可用，下载包也不受影响。', 'err');
    updateUltraUI();
    return false;
  }
}
function unloadUltraPlus(silent = false) {
  try { if (S.ultraMod && S.ultraMod.dispose) S.ultraMod.dispose(); } catch (e) {}
  S.ultraMod = null; S.ultraLoaded = false; S.ultraChar = '';
  updateUltraUI();
  if (!silent) {
    setUltraStatus('已卸载 ULTRA+ 增强层；实机 MAX ULTRA 仍在，离线照常玩。', '');
    try { showFeed('ULTRA+ 已卸载', '实机 MAX ULTRA 仍在', 'good', false); } catch (e) {}
  }
}
function syncUltraCharacter() {
  const id = S.character;
  if (!S.ultraLoaded || !S.ultraMod) return;
  if (id === 'deepseek' || id === 'minimax-m4') {
    try {
      S.ultraMod.build(id); S.ultraChar = id;
      if (S.ultraOpen) setUltraStatus('✅ R2 ULTRA+ 已切到：' + charDisplayName(id) + ' · 极·增强层正在实机生效。', 'ok');
    } catch (e) { unloadUltraPlus(true); }
    updateUltraUI();
  } else {
    unloadUltraPlus(true);
    setUltraStatus('当前骑手不是小鲸 / M4，ULTRA+ 增强层已卸载；切回小鲸或 M4 可重新载入（实机 MAX ULTRA 始终可用）。', '');
  }
}
function updateUltraPlus(dt) {
  if (!S.ultraLoaded || !S.ultraMod) return;
  try { S.ultraMod.update(S.worldTime, dt || 0); } catch (e) {}
}
function setupUltraUI() {
  const on = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', fn); };
  on('railUltra', openUltraPanel);
  on('btnPauseUltra', openUltraPanel);
  on('ultraClose', () => closeUltraPanel(true));
  on('ultraEject', () => { unloadUltraPlus(false); updateUltraUI(); });
  const panel = $('ultraPanel');
  if (panel) panel.addEventListener('click', (e) => { if (e.target === panel) closeUltraPanel(true); });
  const pk = $('ultraPack'); if (pk) pk.href = ULTRA_PACK_URL;
}

function openCharPanel() {
  const panel = $('charPanel');
  if (!panel || S.charOpen) return;
  if (S.mode === 'play') {
    if (S.photo) setPhoto(false);
    S.charResume = true;
    setPaused(true);
  } else if (S.mode === 'pause') {
    S.charResume = false;
  } else return;
  if (S.net.open) closeNetLobby(true, true);
  S.charOpen = true;
  panel.hidden = false;
  document.body.classList.add('char-open');
  updateCharacterUI();
  try { const f = panel.querySelector('.char-opt.sel') || $('charClose'); if (f) f.focus({ preventScroll: true }); } catch (e) {}
}
function closeCharPanel(resume = true) {
  if (!S.charOpen) return;
  const panel = $('charPanel');
  S.charOpen = false;
  if (panel) panel.hidden = true;
  document.body.classList.remove('char-open');
  const shouldResume = !!(resume && S.charResume);
  S.charResume = false;
  if (shouldResume && S.mode === 'pause') setPaused(false);
  else if (S.mode === 'pause') { try { updatePause(); } catch (e) {} }
}
function setupCharUI() {
  S.character = loadSavedCharacter();
  refreshTrait();
  buildCharGrid();
  updateCharacterUI();
  const on = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', fn); };
  on('btnPauseChar', openCharPanel);
  on('railChar', openCharPanel);
  on('charClose', () => closeCharPanel(true));
  on('charDone', () => closeCharPanel(true));
  const panel = $('charPanel');
  if (panel) panel.addEventListener('click', (e) => { if (e.target === panel) closeCharPanel(true); });
}

/* ---------------- 星语 / character whispers ---------------- */
function hideVoice(immediate = true) {
  const b = $('voiceBubble');
  clearTimeout(S.voice.hideTimer);
  S.voice.current = null;
  if (!b) return;
  b.classList.remove('show');
  if (immediate) b.hidden = true;
  else setTimeout(() => { if (b && !b.classList.contains('show')) b.hidden = true; }, 320);
}
function resetVoiceState() {
  S.voice.lastAt = 0; S.voice.lastPriority = -1; S.voice.lastAtByEvent = {}; S.voice.perfectCount = 0;
  hideVoice(true);
}
function showVoiceLine(line, event, now) {
  const b = $('voiceBubble'); if (!b || !line) return;
  const c = getCharacter(line.charId || S.character);
  const av = $('voiceAvatar');
  if (av) { if (av.getAttribute('src') !== c.portrait) av.src = c.portrait; av.alt = c.name; }
  setText('voiceName', line.name || c.name);
  setText('voiceLine', line.text);
  b.style.setProperty('--voice-accent', c.accent || '#ffd58a');
  b.hidden = false;
  b.classList.remove('show');
  void b.offsetWidth;
  b.classList.add('show');
  S.voice.lastAt = now;
  S.voice.lastPriority = (VOICE_RULES.priority && VOICE_RULES.priority[event]) || 0;
  S.voice.lastAtByEvent[event] = now;
  S.voice.current = { charId: line.charId, name: line.name, event, text: line.text };
  clearTimeout(S.voice.hideTimer);
  const hold = (VOICE_RULES.holdMs && VOICE_RULES.holdMs[event]) || 2400;
  S.voice.hideTimer = setTimeout(() => { hideVoice(false); }, hold);
}
function maybeVoice(event, opts = {}) {
  if (S.mode !== 'play' || S.photo || S.charOpen || S.net.open) return null;
  const now = performance.now();
  const ctx = {
    now, charId: S.character, force: !!opts.force, muted: false,
    lastAt: S.voice.lastAt, lastPriority: S.voice.lastPriority,
    lastAtByEvent: S.voice.lastAtByEvent, perfectCount: S.voice.perfectCount
  };
  if (opts.seed !== undefined && opts.seed !== null) ctx.seed = opts.seed;
  if (!shouldVoice(event, ctx)) return null;
  const line = pickVoiceLine(S.character, event, opts.seed !== undefined ? opts.seed : Math.floor(now * 1000));
  if (!line) return null;
  showVoiceLine(line, event, now);
  return line;
}

/* ---------------- co-op state & transport ---------------- */
function netNameOf(id) { const p = S.net.players.get(id); return p ? p.name : '旅人'; }
function netMeId() { return S.net.you ? S.net.you.id : null; }
function addNetLog(text) {
  if (!text) return;
  S.net.log.push(String(text));
  if (S.net.log.length > 12) S.net.log.splice(0, S.net.log.length - 12);
  if (S.net.open) renderNetLog();
}
function renderNetLog() {
  const box = $('netLog'); if (!box) return;
  box.replaceChildren(...S.net.log.slice(-9).map((line) => mk('div', 'net-log-line', line)));
}
function renderNetPlayers() {
  const box = $('netPlayers'); if (!box) return;
  const me = netMeId();
  const list = Array.from(S.net.players.values()).sort((a, b) => {
    const aa = a.id === me ? 0 : 1, bb = b.id === me ? 0 : 1;
    return aa - bb || (Number(a.slot) || 0) - (Number(b.slot) || 0);
  });
  const frag = document.createDocumentFragment();
  if (!list.some((p) => p.id !== me)) {
    frag.appendChild(mk('div', 'np-empty', '还没有其他旅人——把邀请链接发出去吧，好友打开后就会直接开骑。'));
  }
  for (const p of list) {
    const row = mk('div', 'np-row' + (p.id === me ? ' me' : ''));
    row.dataset.id = p.id;
    const dot = mk('span', 'np-dot');
    const color = validHex(p.color);
    dot.style.background = color; dot.style.color = color;
    row.append(dot, mk('span', 'np-name', p.name || '旅人'));
    if (p.id === me) row.append(mk('span', 'np-tag', '你'));
    const meta = `${charDisplayName(p.char || 'tihu')} · L${Math.max(1, Number(p.lap) || 1)} · ${Math.max(0, Math.round(Number(p.s) || 0))}m · ${Math.max(0, Math.round(Number(p.score) || 0))}分`;
    row.append(mk('span', 'np-meta', meta));
    frag.appendChild(row);
  }
  box.replaceChildren(frag);
}
function updateNetBadges() {
  const inRoom = !!(S.net.you && S.net.code);
  const st = S.net.status;
  const n = S.net.players.size;
  const res = Math.round(clamp(Number(S.net.stats.resonance) || 0, 0, 100));
  const busy = st === 'connecting' || st === 'joining' || st === 'reconnecting';
  const offline = !(netClient && netClient.online());
  const btn = $('btnNet');
  if (btn) {
    btn.textContent = inRoom ? ('房间 ' + S.net.code) : (busy ? '连接中' : '联机');
    btn.classList.toggle('on', inRoom);
    btn.setAttribute('aria-label', inRoom ? '匿名协同联机 · 房间 ' + S.net.code : '匿名协同联机');
  }
  const chip = $('coopChip');
  if (chip) { chip.hidden = !inRoom; if (inRoom) chip.textContent = 'CO-OP ' + S.net.code + ' · ' + n + ' 人 · 共鸣 ' + res + '%'; }
  const entry = $('netEntryLabel');
  if (entry) entry.textContent = inRoom ? ('房间 ' + S.net.code + ' · ' + n + ' 人') : (S.net.pending ? ('加入房间 ' + S.net.pending + '…') : '联机 · 同骑');
  const pn = $('btnPauseNet');
  if (pn) { const sp = pn.querySelector('span'); if (sp) sp.textContent = inRoom ? ('匿名联机 · ' + S.net.code) : '匿名联机'; }
  const solo = $('railSolo'), coop = $('railCoop');
  if (solo) {
    const on = !inRoom && !busy;
    solo.classList.toggle('active', on);
    solo.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  if (coop) {
    coop.classList.toggle('active', inRoom);
    coop.setAttribute('aria-pressed', inRoom ? 'true' : 'false');
    coop.title = inRoom ? ('联机中 · 房间 ' + S.net.code + ' · 点击查看房间') : '匿名协同联机 (N)';
  }
  const joinBtn = $('netJoinBtn'), createBtn = $('netCreateBtn');
  if (joinBtn) joinBtn.disabled = offline || busy;
  if (createBtn) createBtn.disabled = offline || busy;
  document.querySelectorAll('.net-emote').forEach((b) => { b.disabled = !inRoom; });
}
function updateNetUI() {
  const lobby = $('netLobby'); if (!lobby) return;
  const online = !!(netClient && netClient.online());
  const inRoom = !!(S.net.you && S.net.code);
  const offline = $('netOffline'); if (offline) offline.hidden = online;
  const joinView = $('netJoinView'), roomView = $('netRoomView');
  if (joinView) joinView.hidden = inRoom || !online;
  if (roomView) roomView.hidden = !inRoom;
  const nameInput = $('netName');
  if (nameInput && document.activeElement !== nameInput) nameInput.value = S.net.name || loadStarName();
  const codeInput = $('netCode');
  if (codeInput && inRoom) codeInput.value = S.net.code;
  const st = S.net.status;
  let msg = '', cls = '';
  if (!online) { msg = '离线单文件 · 联机需在 https://play.linyucion.com 打开'; cls = 'err'; }
  else if (st === 'connecting') msg = '正在连接房间 ' + (S.net.pending || S.net.code || '') + '…';
  else if (st === 'joining') msg = '已连接，正在进入房间…';
  else if (st === 'reconnecting') msg = '连接中断，正在重连（第 ' + (S.net.attempt || 1) + ' 次）…';
  else if (st === 'error') { msg = S.net.error || '连接失败，请检查房间码或稍后重试'; cls = 'err'; }
  else if (S.net.msg) { msg = S.net.msg; cls = S.net.msgCls || ''; }
  else if (inRoom) { msg = '已连接 · 分享邀请链接，好友打开后会直接开骑'; cls = 'ok'; }
  else msg = '输入 4–8 位房间码加入，或创建新房间';
  for (const id of ['netStatus', 'netStatus2']) {
    const el = $(id);
    if (el) { el.textContent = msg; el.classList.toggle('err', cls === 'err'); el.classList.toggle('ok', cls === 'ok'); }
  }
  if (inRoom) {
    setText('netRoomCode', S.net.code);
    const invite = $('netInvite');
    if (invite) invite.value = location.origin + '/?room=' + encodeURIComponent(S.net.code);
    const youDot = $('netYouDot'), youName = $('netYouName');
    const youColor = validHex(S.net.you.color);
    if (youDot) { youDot.style.background = youColor; youDot.style.color = youColor; }
    if (youName) youName.textContent = S.net.you.name;
    if (S.bike) {
      const me = S.net.players.get(S.net.you.id) || Object.assign({}, S.net.you);
      me.id = S.net.you.id; me.name = S.net.you.name; me.color = S.net.you.color; me.char = S.character || S.net.you.char || me.char || 'tihu';
      me.s = +S.bike.s.toFixed(1); me.score = Math.round(S.score); me.combo = S.combo; me.lap = S.lap; me.sector = S.sector;
      S.net.players.set(S.net.you.id, me);
    }
    renderNetPlayers();
    renderNetLog();
    const stats = S.net.stats;
    const res = Math.round(clamp(Number(stats.resonance) || 0, 0, 100));
    const lv = Math.max(1, Number(stats.level) || 1);
    setText('netResPct', res + '%');
    const bar = $('netResBar'); if (bar) bar.style.width = res + '%';
    setText('netLevel', 'Lv.' + lv);
    setText('netLevelStat', 'Lv.' + lv);
    setText('netRiders', S.net.players.size + ' / 8');
    setText('netGates', String(stats.gates || 0));
    setText('netOrbs', String(stats.orbs || 0));
    const startBtn = $('netStartBtn');
    if (startBtn) startBtn.textContent = (S.mode === 'play' || S.mode === 'pause') ? '回到骑行 →' : '开始同骑 →';
  }
  updateNetBadges();
}
function netSendRide() {
  if (!netClient || !netClient.connected || !S.net.you || !S.bike || S.mode !== 'play' || S.photo) return;
  const now = performance.now();
  if (now - (S.net.lastRideAt || 0) < 95) return;
  S.net.lastRideAt = now;
  netClient.sendRide({
    s: +S.bike.s.toFixed(1), lat: +S.bike.lat.toFixed(2), speed: +S.bike.speed.toFixed(2),
    lean: +S.bike.lean.toFixed(2), boosting: !!S.bike.boosting, score: Math.round(S.score),
    combo: S.combo, lap: S.lap, sector: S.sector
  });
}
function netSendEvent(kind, q) {
  if (!netClient || !netClient.connected || !S.net.you) return;
  if (kind === 'gate') netClient.sendEvent('gate', Number(q) || 0);
  else netClient.sendEvent(kind);
}
function openNetLobby() {
  const lobby = $('netLobby'); if (!lobby || S.net.open) return;
  if (S.charOpen) closeCharPanel(false);
  if (S.mode === 'void') return;
  let resumeOnClose = false;
  if (S.mode === 'pv') { endPV(); resumeOnClose = true; }
  if (S.mode === 'play') { resumeOnClose = true; setPaused(true); }
  if (S.mode !== 'act1' && S.mode !== 'pause') return;
  S.net.resumeOnClose = resumeOnClose;
  S.net.open = true;
  S.net.msg = ''; S.net.msgCls = '';
  lobby.hidden = false;
  document.body.classList.add('net-open');
  updateNetUI();
  try {
    const target = S.net.you ? $('netCopyInvite') : (netClient && netClient.online() ? $('netCode') : $('netClose'));
    if (target) target.focus({ preventScroll: true });
  } catch (e) {}
}
function closeNetLobby(keepConnection = false, keepPaused = false) {
  if (!S.net.open) return;
  const shouldResume = !!S.net.resumeOnClose && !keepPaused;
  S.net.resumeOnClose = false;
  if (!keepConnection && !S.net.you && (S.net.status === 'connecting' || S.net.status === 'joining')) {
    S.net.autoStart = false; S.net.pending = null;
    try { if (netClient) netClient.leave(); } catch (e) {}
    S.net.status = 'idle';
  }
  S.net.open = false;
  const lobby = $('netLobby'); if (lobby) lobby.hidden = true;
  document.body.classList.remove('net-open');
  updateNetBadges();
  if (shouldResume && S.mode === 'pause') setPaused(false);
  else if (S.mode === 'pause') { try { updatePause(); } catch (e) {} }
}
function fastStartRide() {
  if (S.mode === 'play') { setPaused(false); return; }
  if (S.mode === 'pause') { setPaused(false); return; }
  if (S.mode === 'pv') { endPV(); return; }
  if (S.mode === 'act1' || S.mode === 'void') {
    if (!S.readyPromise) startPreload();
    Promise.resolve(S.readyPromise).then(() => {
      if (!S.ready) return;
      if (S.mode !== 'act1' && S.mode !== 'void') return;
      iframeCleanup();
      startPV();
      setTimeout(() => { if (S.mode === 'pv') endPV(); }, 420);
    });
  }
}
function clearNetRoom() {
  S.net.you = null; S.net.code = null; S.net.players = new Map();
  S.net.stats = netStatZero(); S.net.log = []; S.net.autoStart = false; S.net.pending = null; S.net.lastRideAt = 0;
  if (S.ghosts) { try { S.ghosts.clear(); } catch (e) {} }
  updateNetBadges();
}
function connectCoop(rawCode, autoStart) {
  const code = normOmegaCode(rawCode);
  if (!validOmegaCode(code)) {
    S.net.error = '房间码需为 4–8 位字母或数字'; S.net.status = 'error'; S.net.msg = '';
    if (S.net.open) updateNetUI(); else updateNetBadges();
    return false;
  }
  if (!netClient || !netClient.online()) {
    S.net.error = '联机仅支持在 https://play.linyucion.com 打开'; S.net.status = 'error';
    if (S.net.open) updateNetUI();
    return false;
  }
  if (S.net.you && S.net.code === code && netClient.connected) { S.net.autoStart = false; updateNetUI(); return true; }
  const ni = $('netName');
  S.net.name = saveStarName(ni && ni.value ? ni.value : (S.net.name || randomStarName()));
  if (ni && ni.value !== S.net.name) ni.value = S.net.name;
  if (S.net.you || S.net.code) clearNetRoom();
  S.net.you = null; S.net.code = code; S.net.players = new Map(); S.net.stats = netStatZero(); S.net.log = [];
  if (S.ghosts) { try { S.ghosts.clear(); } catch (e) {} }
  S.net.autoStart = !!autoStart; S.net.error = null; S.net.msg = ''; S.net.msgCls = ''; S.net.pending = code;
  S.net.status = 'connecting'; S.net.attempt = 0;
  updateNetBadges();
  if (S.net.open) updateNetUI();
  netClient.connect(code, S.net.name, S.character);
  return true;
}
function leaveCoop() {
  const wasRoom = !!(S.net.you || S.net.code || S.net.pending);
  try { if (netClient) netClient.leave(); } catch (e) {}
  clearNetRoom();
  S.net.status = 'idle'; S.net.error = null; S.net.msg = ''; S.net.msgCls = '';
  updateNetBadges();
  if (S.net.open) updateNetUI();
  if (wasRoom) {
    try { sound.ui(); } catch (e) {}
    if (S.mode === 'play') showFeed('单机骑行', '已离开房间 · 随时可再联机', 'good', true);
  }
}
function soloMode() {
  if (S.net.you || S.net.code || S.net.status === 'connecting' || S.net.status === 'joining' || S.net.status === 'reconnecting') {
    leaveCoop();
  } else {
    try { sound.ui(); } catch (e) {}
    if (S.mode === 'play') showFeed('单机模式', '点右侧「联机」与最多 7 位旅人同骑', 'good', true);
  }
  updateNetUI();
}
function startCoopRide() {
  if (!S.net.you) { S.net.error = '请先加入或创建房间'; S.net.status = 'error'; updateNetUI(); return; }
  S.net.msg = '';
  closeNetLobby(true);
  fastStartRide();
}
async function copyInvite() {
  if (!S.net.code) return;
  const url = location.origin + '/?room=' + encodeURIComponent(S.net.code);
  const input = $('netInvite'); if (input) input.value = url;
  let ok = false;
  try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(url); ok = true; } } catch (e) {}
  if (!ok && input) { try { input.focus(); input.select(); ok = document.execCommand('copy'); } catch (e) {} }
  S.net.msg = ok ? '邀请链接已复制 · 好友打开后会直接开骑' : ('邀请链接：' + url);
  S.net.msgCls = ok ? 'ok' : '';
  if (S.net.open) updateNetUI();
  try { sound.ui(); } catch (e) {}
}
function sendCoopEmote(id) {
  if (!S.net.you || !netClient || !netClient.connected || !COOP_EMOTES[id]) return;
  const now = performance.now();
  if (now - (S.net.emoteAt || 0) < 1250) return;
  S.net.emoteAt = now;
  netClient.sendEmote(id);
}
function autoJoinFromUrl() {
  try {
    const code = normOmegaCode(new URL(location.href).searchParams.get('room') || '');
    if (!validOmegaCode(code) || !netClient || !netClient.online()) return;
    if (S.net.you || S.net.pending || S.net.open) return;
    S.net.name = loadStarName();
    const ni = $('netName'); if (ni) ni.value = S.net.name;
    const ci = $('netCode'); if (ci) ci.value = code;
    openNetLobby();
    connectCoop(code, true);
  } catch (e) {}
}
function onResonance(evt) {
  const lv = Math.max(1, Number(S.net.stats.level) || 1);
  if (S.bike && (S.mode === 'play' || S.mode === 'pause') && !S.photo) {
    S.bike.boost = clamp(S.bike.boost + 0.35, 0, 1);
    S.score += 200 + 100 * (lv - 1);
    if (S.score > S.best) { S.best = S.score; try { saveBest(); } catch (e) {} }
    if (S.mode === 'play') {
      showFeed('星海共鸣', 'Lv.' + lv + ' · 全队星爆 + 分数', 'perfect');
      try { sound.whoosh(0.9); sound.sector(S.sector); } catch (e) {}
      try { if (S.world && S.world.burst) S.world.burst(S.playerPos, 0x8fffe0, 1.4); } catch (e) {}
      try { if (S.celestial && S.celestial.pulsePass) S.celestial.pulsePass(S.playerPos); } catch (e) {}
      try { updateHud(true); } catch (e) {}
      maybeVoice('resonance', { force: true });
    } else {
      try { updatePause(); } catch (e) {}
    }
  }
}
function netOnStatus(info) {
  if (!info) return;
  S.net.status = info.status || S.net.status;
  if (info.code) S.net.pending = info.code;
  if (info.attempt) S.net.attempt = info.attempt;
  if (info.status === 'error') S.net.error = info.message || S.net.error || '连接失败';
  if (info.status === 'idle') { S.net.pending = null; S.net.error = null; S.net.msg = ''; }
  updateNetBadges();
  if (S.net.open) updateNetUI();
}
function netOnWelcome(msg) {
  if (!msg || !msg.you || !msg.you.id) return;
  S.net.code = msg.code || S.net.pending || S.net.code;
  S.net.you = msg.you;
  S.net.players = new Map();
  for (const p of msg.players || []) { if (p && p.id) S.net.players.set(p.id, p); }
  if (!S.net.players.has(msg.you.id)) S.net.players.set(msg.you.id, msg.you);
  S.net.stats = normNetStats(msg.stats);
  S.net.status = 'connected'; S.net.error = null; S.net.msg = ''; S.net.msgCls = ''; S.net.pending = null; S.net.attempt = 0;
  S.net.lastRideAt = 0;
  if (S.ghosts) {
    try {
      S.ghosts.clear();
      for (const p of S.net.players.values()) if (p.id !== msg.you.id) S.ghosts.upsert(p);
      if (S.ghosts.group) S.ghosts.group.visible = ((S.mode === 'play' && !S.photo) || S.mode === 'pause');
    } catch (e) {}
  }
  addNetLog('已加入房间 ' + S.net.code + ' · 匿名同骑');
  const wasAuto = S.net.autoStart;
  S.net.autoStart = false;
  if (wasAuto) {
    closeNetLobby(true);
    fastStartRide();
  } else {
    if (S.net.open) updateNetUI();
    if (S.mode === 'play' && !S.net.open) showFeed('CO-OP · ' + S.net.code, S.net.players.size + ' 人同骑 · 星海共鸣', 'good', true);
  }
  updateNetBadges();
  try { sound.ui(); } catch (e) {}
}
function netOnJoin(p) {
  if (!p || !p.id) return;
  S.net.players.set(p.id, p);
  if (S.ghosts) { try { S.ghosts.upsert(p); } catch (e) {} }
  addNetLog((p.name || '旅人') + ' 加入同骑');
  if (S.mode === 'play' && !S.net.open) showFeed(p.name || '旅人', '加入同骑', 'good', true);
  try { sound.ui(); } catch (e) {}
  updateNetBadges();
  if (S.net.open) updateNetUI();
}
function netOnLeave(id) {
  if (!id) return;
  const name = netNameOf(id);
  S.net.players.delete(id);
  if (S.ghosts) { try { S.ghosts.remove(id); } catch (e) {} }
  addNetLog(name + ' 离开房间');
  if (S.mode === 'play' && !S.net.open) showFeed(name, '离开房间', 'good', true);
  updateNetBadges();
  if (S.net.open) updateNetUI();
}
function netOnRide(r) {
  if (!r || !r.id) return;
  const old = S.net.players.get(r.id);
  if (old) {
    old.s = r.s; old.lat = r.lat; old.speed = r.speed; old.lean = r.lean; old.boosting = r.boosting;
    old.score = r.score; old.combo = r.combo; old.lap = r.lap; old.sector = r.sector;
  }
  if (S.ghosts) { try { S.ghosts.updateRide(r); } catch (e) {} }
  if (S.net.open) {
    const now = performance.now();
    if (now - (S.net.uiAt || 0) > 500) { S.net.uiAt = now; updateNetUI(); }
  }
}
function netOnStats(stats, evt) {
  S.net.stats = normNetStats(stats);
  const me = netMeId();
  if (evt && evt.resonance) {
    const by = evt.by === me ? '你' : netNameOf(evt.by);
    addNetLog('★ 星海共鸣 Lv.' + S.net.stats.level + ' · ' + by + ' 点亮');
    onResonance(evt);
  } else if (evt && evt.kind === 'gate') {
    const by = evt.by === me ? '你' : netNameOf(evt.by);
    addNetLog(by + ' · ' + (evt.q === 2 ? 'PERFECT +8' : evt.q === 1 ? 'GOOD +4' : 'MISS'));
  }
  updateNetBadges();
  if (S.net.open) updateNetUI();
}
function netOnEmote(msg) {
  if (!msg || !msg.from || !msg.from.id) return;
  const phrase = COOP_EMOTES[msg.id];
  if (!phrase) return;
  const from = msg.from.name || '旅人';
  addNetLog(from + '：' + phrase);
  if (S.ghosts) { try { S.ghosts.emote(msg.from.id, msg.id); } catch (e) {} }
  if (S.mode === 'play' && !S.net.open) showFeed(from, phrase, 'good', true);
  try { sound.ui(); } catch (e) {}
  updateNetBadges();
  if (S.net.open) updateNetUI();
}
function netOnError(msg) {
  const text = (msg && (msg.message || msg.code)) ? String(msg.message || msg.code) : '联机出错';
  S.net.error = text; S.net.status = 'error'; S.net.autoStart = false;
  addNetLog('！' + text);
  updateNetBadges();
  if (S.net.open) updateNetUI();
  else if (S.mode === 'play') showFeed('联机提示', text, 'miss', true);
}
function netOnClose(info) {
  if (!info || info.manual) return;
  if (info.reconnecting) {
    S.net.status = 'reconnecting';
    updateNetBadges();
    if (S.net.open) updateNetUI();
    return;
  }
  if (info.fatal || info.exhausted) {
    const err = S.net.error || '连接中断：房间可能已关闭或网络异常';
    const hadRoom = !!(S.net.you || S.net.code);
    clearNetRoom();
    S.net.status = 'error'; S.net.error = err;
    updateNetBadges();
    if (S.net.open) updateNetUI();
    else if (S.mode === 'play' && hadRoom) showFeed('联机已断开', err, 'miss', true);
  }
}
function initNet() {
  netClient = S.netClient = createOmegaNet({
    onStatus: netOnStatus, onWelcome: netOnWelcome, onJoin: netOnJoin, onLeave: netOnLeave,
    onRide: netOnRide, onStats: netOnStats, onEmote: netOnEmote, onError: netOnError, onClose: netOnClose
  });
  setTimeout(autoJoinFromUrl, 380);
}
function setupNetUI() {
  const on = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', fn); };
  on('btnNet', openNetLobby);
  on('btnPauseNet', openNetLobby);
  on('btnNetEntry', openNetLobby);
  on('railCoop', openNetLobby);
  on('railSolo', soloMode);
  on('netClose', () => closeNetLobby());
  on('netCloseBtn2', () => closeNetLobby());
  on('netJoinBtn', () => {
    const ni = $('netName'); if (ni) S.net.name = saveStarName(ni.value);
    connectCoop($('netCode') ? $('netCode').value : '', false);
  });
  on('netCreateBtn', () => {
    const code = suggestOmegaCode();
    const ci = $('netCode'); if (ci) ci.value = code;
    const ni = $('netName'); if (ni) S.net.name = saveStarName(ni.value);
    connectCoop(code, false);
  });
  on('netStartBtn', startCoopRide);
  on('netLeaveBtn', leaveCoop);
  on('netCopyInvite', copyInvite);
  on('netReroll', () => {
    S.net.name = saveStarName(randomStarName());
    const ni = $('netName'); if (ni) ni.value = S.net.name;
    try { sound.ui(); } catch (e) {}
  });
  const nameI = $('netName');
  if (nameI) {
    nameI.value = S.net.name;
    nameI.addEventListener('input', () => { S.net.name = sanitizeStarName(nameI.value); });
    nameI.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const ci = $('netCode');
      if (ci && ci.value.trim()) { S.net.name = saveStarName(nameI.value); connectCoop(ci.value, false); }
      else if (ci) ci.focus();
    });
  }
  const codeI = $('netCode');
  if (codeI) {
    codeI.addEventListener('input', () => { codeI.value = normOmegaCode(codeI.value); });
    codeI.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const ni = $('netName'); if (ni) S.net.name = saveStarName(ni.value);
      connectCoop(codeI.value, false);
    });
  }
  const emoteBox = $('netEmotes');
  if (emoteBox) {
    emoteBox.replaceChildren();
    for (const [id, label] of Object.entries(COOP_EMOTES)) {
      const b = mk('button', 'net-emote');
      b.type = 'button'; b.dataset.emote = id;
      b.textContent = (NET_EMOTE_ICONS[id] ? NET_EMOTE_ICONS[id] + ' ' : '') + label;
      b.addEventListener('click', () => sendCoopEmote(id));
      emoteBox.appendChild(b);
    }
  }
  const lobby = $('netLobby');
  if (lobby) lobby.addEventListener('click', (e) => { if (e.target === lobby) closeNetLobby(); });
  window.addEventListener('beforeunload', () => { try { if (netClient) netClient.leave(); } catch (e) {} });
  updateNetBadges();
  if (S.net.open) updateNetUI();
}

/* ============================================================
   Act II: init
   ============================================================ */
async function initAct2() {
  const webgl2 = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } })();
  if (!webgl2) throw new Error('此浏览器未启用 WebGL2；请用支持硬件加速的 Chrome / Edge 打开。');
  S.core = await initCore();
  S.wasmReady = !!S.core.wasm;
  S.track = createTrack(S.core);
  S.course = createCourse(S.track);
  S.bike = S.core.createBike(PV.startS, 0, PV.startSpeed);
  S.frame = S.track.frame(PV.startS, {});
  S.world = createWorld({ THREE, canvas: $('glCanvas'), core: S.core, track: S.track, course: S.course, quality: S.quality });
  S.camera = S.world.camera;
  S.rider = createRider({ THREE, world: S.world, track: S.track, quality: S.quality });
  if (S.rider && S.rider.group && !S.rider.group.parent) S.world.scene.add(S.rider.group);
  try {
    if (S.rider && typeof S.rider.setCharacter === 'function' && S.character && S.character !== 'tihu') S.rider.setCharacter(S.character);
  } catch (e) {}
  try { updateCharacterUI(); } catch (e) {}
  S.celestial = createCelestial({ THREE, world: S.world, course: S.course, track: S.track });
  try {
    S.ghosts = createGhosts({ THREE, world: S.world, track: S.track });
    if (S.ghosts && S.ghosts.group) S.ghosts.group.visible = false;
    if (S.ghosts) {
      for (const p of S.net.players.values()) {
        if (S.net.you && p.id === S.net.you.id) continue;
        try { S.ghosts.upsert(p); } catch (e) {}
      }
    }
  } catch (e) { S.ghosts = null; }
  // size + warm compile (rendered hidden behind Act I)
  resizeAll();
  S.rider.group.position.set(S.frame.p.x, S.frame.p.y, S.frame.p.z);
  S.rider.group.quaternion.setFromEuler(new THREE.Euler(-S.frame.pitch, S.frame.heading, 0, 'YXZ'));
  updatePVCamera(0, true);
  const idle = makeState('pv');
  try { S.world.update(0, 0, idle); S.celestial.update(0, 0, idle); S.world.render(0, 0, idle); } catch (e) {}
  S.ready = true;
  refreshButtons();
  return true;
}
function resizeAll() {
  const w = window.innerWidth, h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  try { S.world.resize(w, h, dpr); } catch (e) {}
  if (S.camera) { S.camera.aspect = w / h; S.camera.updateProjectionMatrix(); }
}

/* ============================================================
   helpers: state / rider placement / camera
   ============================================================ */
function makeState(mode) {
  return {
    mode: mode || S.mode,
    bike: S.bike,
    playerPos: S.playerPos,
    firstPerson: S.cameraMode === '1st',
    sector: S.sector,
    lap: S.lap,
    boost: S.bike ? S.bike.boost : 0,
    pvT: S.pvT,
    photo: S.photo,
    time: S.worldTime,
    airY: S.air ? S.air.y : 0,
    airActive: !!(S.air && S.air.active),
    tricks: S.tricks || 0,
    surface: S.surf || null
  };
}
function applyRiderTransform() {
  if (!S.bike || !S.rider) return;
  const sf = S.track.surface(S.bike.s, S.bike.lat, S.surf || (S.surf = {}));
  S.surf = sf;
  S.frame = sf.f;
  const air = S.air;
  const h = air ? Math.max(0, air.y || 0) : 0;
  S.playerPos.set(
    sf.p.x + sf.U.x * h,
    sf.p.y + sf.U.y * h,
    sf.p.z + sf.U.z * h
  );
  S.rider.group.position.copy(S.playerPos);
  const spin = air && air.active ? air.spin : 0;
  const flip = air && air.active ? air.flip : 0;
  // v3.0 — procedural stunt / signature poses (no extra draw calls)
  let actPitch = 0, actRoll = 0, actLift = 0;
  if (S.actT > 0) {
    const p = Math.min(1, S.actT / 0.85);
    if (S.actKind === 'superman') { actPitch = -0.46 * p; actRoll = 0.2 * Math.sin(S.worldTime * 13) * p; actLift = 0.2 * p; }
    else if (S.actKind === 'wall') { actRoll = 0.58 * p; actPitch = 0.14 * p; }
    else { actPitch = 0.3 * p; actLift = 0.06 * p; }
  }
  if (S.poseT > 0) {
    const p = Math.sin(Math.min(1, S.poseT / 0.95) * Math.PI);
    const sp = SIGNATURE_POSES[S.character] || SIGNATURE_POSES.deepseek;
    actRoll += sp.roll * p; actLift += sp.lift * p; actPitch += sp.pitch * p;
  }
  S.rider.group.position.set(
    S.playerPos.x + sf.U.x * actLift,
    S.playerPos.y + sf.U.y * actLift,
    S.playerPos.z + sf.U.z * actLift
  );
  let poseYaw = 0;
  if (S.poseT > 0) {
    const p = Math.sin(Math.min(1, S.poseT / 0.95) * Math.PI);
    poseYaw = (SIGNATURE_POSES[S.character] || SIGNATURE_POSES.deepseek).yaw * p;
  }
  S.rider.group.rotation.set(-S.frame.pitch + flip + actPitch, S.frame.heading + spin + poseYaw, sf.bank - S.bike.lean + actRoll, 'YXZ');
}
function resetCameraToChase() {
  S.cameraMode = '3rd';
  S.camPrev = '3rd';
  S.camSnap = true;
  S.fpsFrames.length = 0; S.p95 = 0; S.autoLast = performance.now();
  if (S.camUp) S.camUp.set(0, 1, 0);
  S.camFov = 59;
  S.camRoll = 0;
  if (S.rider && S.rider.setPOV) S.rider.setPOV(false);
  const chip = $('camChip'); if (chip) { chip.textContent = '3RD'; chip.className = 'chip'; }
}
function updatePlayCamera(dt) {
  if (!S.camera) return;
  const sf = S.surf || S.track.surface(S.bike.s, S.bike.lat, (S.surf = {}));
  const f = S.frame || sf.f;
  const p = S.playerPos;
  const b = S.bike;
  const sp = clamp((b.speed - 22) / 34, 0, 1);
  const boosting = !!b.boosting;
  const airborne = !!(S.air && S.air.active);
  const T = sf.T, R = sf.R, U = sf.U;
  const snapUp = !!S.camSnap;
  let fovT, rollT, kPos, kLook;
  const cutCam = S.cutT > 0; // also cuts to the 3D hero close-up when the player was in 1st person
  if (cutCam) {
    // v3.0 — DNF-style awakening cut-in: a hard cut to a front 3/4 hero close-up while
    // the rider's portrait/slashes/name take over the overlay; playback resumes after.
    const tr = S.trait || traitFor(S.character);
    const o = 0.62;
    const ahead = 3.2 + (airborne ? 0.25 : 0);
    const height = 1.62 + (airborne ? Math.min(0.8, (S.air.y || 0) * 0.25) : 0);
    const sCam = b.s + ahead;
    const gf = S.gframe || (S.gframe = {});
    S.track.frame(sCam, gf);
    const side = 2.68 * o;
    const cam = TMP.v1.set(gf.p.x + gf.R.x * side, gf.p.y + height, gf.p.z + gf.R.z * side);
    const look = TMP.v2.set(p.x + U.x * 1.42 + T.x * 0.1, p.y + U.y * 1.42 + T.y * 0.1, p.z + U.z * 1.42 + T.z * 0.1);
    S.glance.ahead = ahead; S.glance.side = side; S.glance.height = height; S.glance.orbit = o;
    fovT = (S.reducedMotion ? 37 : 36 + sp * 3) + (S.burstT > 0 ? 2 : 0);
    rollT = S.reducedMotion ? 0 : -b.lean * 0.1 + 0.02 * Math.sin(S.worldTime * 22);
    if (S.camSnap) { S.camPos.copy(cam); S.camLook.copy(look); S.camSnap = false; }
    else { S.camPos.lerp(cam, 1 - Math.exp(-dt * 16)); S.camLook.lerp(look, 1 - Math.exp(-dt * 18)); }
    if (!tr) {}
  } else if (S.cameraMode === '1st') {
    const eye = TMP.v1.set(
      p.x + U.x * RIDER_EYE + T.x * 0.08 + R.x * (b.lean * 0.28),
      p.y + U.y * RIDER_EYE + T.y * 0.08 + R.y * (b.lean * 0.28) - T.y * 0.02,
      p.z + U.z * RIDER_EYE + T.z * 0.08 + R.z * (b.lean * 0.28)
    );
    const look = TMP.v2.set(
      eye.x + T.x * 13 + R.x * (b.steer * 2.6 + 0.12) - U.x * 0.28,
      eye.y + T.y * 13 - U.y * 0.28 + R.y * (b.steer * 2.6 + 0.12),
      eye.z + T.z * 13 + R.z * (b.steer * 2.6 + 0.12) - U.z * 0.28
    );
    fovT = 80 + sp * 8 + (boosting ? 5 : 0) + (airborne ? 4 : 0);
    rollT = -b.lean * 0.5;
    kPos = 1 - Math.exp(-dt * 20);
    kLook = 1 - Math.exp(-dt * 22);
    if (S.camSnap) { S.camPos.copy(eye); S.camLook.copy(look); S.camSnap = false; }
    else { S.camPos.lerp(eye, kPos); S.camLook.lerp(look, kLook); }
  } else if (S.cameraMode === 'beauty') {
    // v2.2「幻想回眸」— beauty / glance camera: slow orbit between front 3/4 and side,
    // anchored to the flat track frame so it never clips the tunnel shell on wall/ceiling rides.
    // Shaped wave: lingers near the side views and passes quickly through dead-front,
    // so the handlebars never block the face for long. Reduced-motion locks a calm 3/4.
    const u = Math.sin(S.worldTime * 0.36);
    const o = (S.glanceOverride != null) ? S.glanceOverride : (S.reducedMotion ? 0.55 : Math.sign(u) * Math.pow(Math.abs(u), 0.72));
    let ahead = 4.2 - 0.75 * o + sp * 0.3 + (airborne ? 0.35 : 0);
    let height = (S.reducedMotion ? 1.64 : (1.64 + 0.14 * Math.cos(S.worldTime * 0.27))) + (airborne ? Math.min(1.0, (S.air.y || 0) * 0.32) : 0);
    const portrait = (S.camera && S.camera.aspect < 0.9) ? 1 : 0;
    ahead += portrait * 1.1;
    const sCam = b.s + ahead;
    // sample the track ahead (instead of linear extrapolation) so slopes/curves keep the
    // camera on the tunnel centreline; clamp lateral offset inside tunnels.
    const gf = S.gframe || (S.gframe = {});
    S.track.frame(sCam, gf);
    const tun = S.track.tunnelWeight ? S.track.tunnelWeight(sCam) : 0;
    const side = 2.9 * o * (1 - 0.26 * tun);
    const cam = TMP.v1.set(
      gf.p.x + gf.R.x * side,
      gf.p.y + height,
      gf.p.z + gf.R.z * side
    );
    const look = TMP.v2.set(
      p.x + U.x * 1.38 + T.x * 0.12,
      p.y + U.y * 1.38 + T.y * 0.12,
      p.z + U.z * 1.38 + T.z * 0.12
    );
    S.glance.ahead = ahead; S.glance.side = side; S.glance.height = height; S.glance.orbit = o;
    const fovBase = 41 + portrait * 4;
    fovT = S.reducedMotion ? fovBase : (fovBase + sp * 4 + (boosting ? 2 : 0) + (airborne ? 2 : 0));
    rollT = S.reducedMotion ? 0 : (-b.lean * 0.12 + Math.sin(S.worldTime * 0.37) * 0.01);
    // direct placement: a lagging lerp would trail behind a 40 m/s rider and lose the framing
    S.camPos.copy(cam); S.camLook.copy(look); S.camSnap = false;
  } else {
    const bankK = clamp(Math.abs(sf.bank || 0) / 1.8, 0, 1);
    // v3.0 — steering visibility fix: the camera now follows only ~38% of the rider's
    // lateral position on open road (100% on walls/ceilings), so pressing A/D visibly
    // slides the bike left/right across the lane instead of keeping her glued to centre.
    const drift = 1 - bankK;
    const camLatDrift = -b.lat * 0.62 * drift;
    // v3.0 (QA follow-up) — aim closer to lane centre on open road so steering RIGHT moves
    // the bike RIGHT on screen; on walls/ceilings (drift→0) keep the old follow look.
    // lookLat is relative to the rider: on open road aim at ~lane centre (0.35·lat + 0.3),
    // so the rider visibly sits LEFT when steering left and RIGHT when steering right.
    const lookLat = lerp(b.steer * 1.7 + 0.28 + b.lat * 0.12, b.lat * -0.65 + 0.30 + b.steer * 0.15, drift);
    const ds = -7.25 - sp * 0.9 - (boosting ? 0.35 : 0) - (airborne ? 0.55 : 0) + bankK * 1.35;
    const lat = -1.35 + bankK * 0.18;
    const h = 2.78 + sp * 0.22 + (airborne ? 0.35 : 0) - bankK * 0.5;
    const desired = TMP.v1.set(
      p.x + T.x * ds + R.x * (lat + b.steer * 0.25 + camLatDrift) + U.x * h,
      p.y + U.y * h + T.y * ds + R.y * (lat + b.steer * 0.25 + camLatDrift),
      p.z + T.z * ds + R.z * (lat + b.steer * 0.25 + camLatDrift) + U.z * h
    );
    const look = TMP.v2.set(
      p.x + T.x * (11 + sp * 3.5 - bankK * 1.1) + R.x * lookLat + U.x * (1.38 - bankK * 0.18),
      p.y + U.y * (1.38 - bankK * 0.18) + T.y * (11 + sp * 3.5 - bankK * 1.1) + R.y * lookLat,
      p.z + T.z * (11 + sp * 3.5 - bankK * 1.1) + R.z * lookLat + U.z * (1.38 - bankK * 0.18)
    );
    fovT = 58 + sp * 11 + (boosting ? 6 : 0) + (airborne ? 4 : 0);
    rollT = -b.lean * 0.2;
    kPos = 1 - Math.exp(-dt * 6.4);
    kLook = 1 - Math.exp(-dt * 8.6);
    if (S.camSnap) { S.camPos.copy(desired); S.camLook.copy(look); S.camSnap = false; }
    else { S.camPos.lerp(desired, kPos); S.camLook.lerp(look, kLook); }
  }
  S.camFov += (fovT - S.camFov) * (1 - Math.exp(-dt * 3.4));
  S.camRoll += (rollT - S.camRoll) * (1 - Math.exp(-dt * 5));
  if (!S.camUp) S.camUp = new THREE.Vector3(0, 1, 0);
  const beautyUp = S.cameraMode === 'beauty' || cutCam;
  const upX = beautyUp ? 0 : U.x, upY = beautyUp ? 1 : U.y, upZ = beautyUp ? 0 : U.z;
  if (snapUp) S.camUp.set(upX, upY, upZ);
  else S.camUp.lerp(TMP.v3.set(upX, upY, upZ), 1 - Math.exp(-dt * 8.5));
  if (S.camUp.lengthSq() < 1e-6) S.camUp.set(0, 1, 0);
  S.camUp.normalize();
  // boost / speed shake
  let shake = 0;
  if (!S.reducedMotion) {
    const t = S.worldTime;
    shake = (boosting ? 0.045 : 0) + (sp > 0.72 ? 0.014 : 0) + (airborne ? 0.012 : 0);
    if (S.cameraMode === 'beauty' || cutCam) shake = 0;
    const sx = Math.sin(t * 41.3) * shake + Math.sin(t * 27.1 + 1.2) * shake * 0.6;
    const sy = Math.cos(t * 37.7) * shake * 0.8;
    const sr = Math.sin(t * 31.1) * shake * 0.035;
    S.camPos.x += R.x * sx + U.x * sy;
    S.camPos.y += R.y * sx + U.y * sy;
    S.camPos.z += R.z * sx + U.z * sy;
    S.camRoll += sr;
  }
  S.camera.position.copy(S.camPos);
  S.camera.up.copy(S.camUp);
  S.camera.lookAt(S.camLook);
  S.camera.rotateZ(S.camRoll);
  S.camera.fov = S.camFov;
  S.camera.updateProjectionMatrix();
}
/* v2.2「如临」：在欣赏视角里让骑手的头轻轻转向镜头，形成回眸对视感。
 * Rider's own update() writes the base head rotation every frame; we add a damped
 * look-at offset after rider.update(), so it never fights the blink/steer animation. */
function applyGlanceLook(dt) {
  if (S.cameraMode !== 'beauty' || !S.rider || !S.rider.group) return;
  if (!S.riderHead || !S.riderHead.parent) S.riderHead = S.rider.group.getObjectByName('head');
  const head = S.riderHead;
  if (!head) return;
  try {
    S.rider.group.updateMatrixWorld();
    const cl = TMP.v4.copy(S.camPos);
    S.rider.group.worldToLocal(cl);
    const dx = cl.x - 0.0, dy = cl.y - 1.58, dz = cl.z - 0.10;
    const horiz = Math.hypot(dx, dz) || 1;
    const yawT = clamp(Math.atan2(dx, dz) * 0.62, -0.5, 0.5);
    const pchT = clamp(-Math.atan2(dy, horiz) * 0.5, -0.18, 0.18);
    if (!S.gaze) S.gaze = { yaw: 0, pitch: 0 };
    const k = 1 - Math.exp(-(dt || 0.016) * 4.5);
    S.gaze.yaw += (yawT - S.gaze.yaw) * k;
    S.gaze.pitch += (pchT - S.gaze.pitch) * k;
    head.rotation.y += S.gaze.yaw;
    head.rotation.x += S.gaze.pitch;
  } catch (e) {}
}
function samplePV(t) {
  const keys = PV.keys;
  let a = keys[0], b = keys[keys.length - 1];
  for (let i = 0; i < keys.length - 1; i++) {
    if (t >= keys[i].t && t <= keys[i + 1].t) { a = keys[i]; b = keys[i + 1]; break; }
  }
  if (t <= keys[0].t) { a = b = keys[0]; }
  if (t >= keys[keys.length - 1].t) { a = b = keys[keys.length - 1]; }
  const u = a === b ? 0 : smooth(clamp((t - a.t) / (b.t - a.t), 0, 1));
  return {
    ds: lerp(a.ds, b.ds, u), lat: lerp(a.lat, b.lat, u), h: lerp(a.h, b.h, u),
    tds: lerp(a.tds, b.tds, u), tlat: lerp(a.tlat, b.tlat, u), th: lerp(a.th, b.th, u),
    fov: lerp(a.fov, b.fov, u), roll: lerp(a.roll, b.roll, u)
  };
}
function updatePVCamera(t, force) {
  if (!S.camera || !S.bike) return;
  const k = samplePV(t);
  const f = S.track.frame(S.bike.s, S.frame || (S.frame = {}));
  S.frame = f;
  const s = S.bike.s;
  const pos = S.track.point(s + k.ds, k.lat, k.h, S.pvPos);
  const look = S.track.point(s + k.tds, S.bike.lat + k.tlat, k.th, S.pvLook);
  if (!force) {
    // tiny drift
    const dr = Math.sin(t * 0.7) * 0.15;
    pos.x += f.T.x * dr; pos.z += f.T.z * dr;
  }
  S.camera.position.copy(pos);
  S.camera.up.set(0, 1, 0);
  S.camera.lookAt(look);
  S.camera.rotateZ(k.roll + (S.reducedMotion ? 0 : Math.sin(t * 0.8) * 0.006));
  S.camera.fov = k.fov;
  S.camera.updateProjectionMatrix();
}

/* ============================================================
   PV flow
   ============================================================ */
function startPV() {
  if (!S.ready) return;
  S.bike = S.core.createBike(PV.startS, 0, PV.startSpeed);
  S.score = 0; S.combo = 1; S.comboMax = 1; S.gatesPassed = 0; S.orbsCollected = 0; S.lap = 1;
  S.nextGate = 0; S.nextOrb = 0; S.pvGate = 0; S.pvOrb = 0; S.pvCard = -1;
  resetRunExtras(S.bike.s); S.tricks = 0; S.camUp.set(0, 1, 0);
  S.sector = 0; S.photo = false; document.body.classList.remove('is-photo', 'is-hint-hidden');
  S.pvStart = performance.now(); S.pvT = 0;
  S.cameraMode = '3rd'; S.camPrev = '3rd'; S.camSnap = true;
  { const cc = $('camChip'); if (cc) { cc.textContent = '3RD'; cc.className = 'chip'; } }
  if (S.rider && S.rider.setPOV) S.rider.setPOV(false);
  try { if (S.ghosts && S.ghosts.group) S.ghosts.group.visible = false; } catch (e) {}
  try {
    S.world.resetOrbs(); S.world.resetGates(); S.world.setSector(0, true);
    if (S.celestial) { S.celestial.setSector(0); }
    if (S.rider) { S.rider.setSector(0); }
  } catch (e) {}
  document.querySelectorAll('.pv-card').forEach((c) => c.classList.remove('show'));
  const pv = $('pvUI'); if (pv) pv.classList.remove('is-ending');
  resetVoiceState();
  setMode('pv');
  try { sound.startIfUnlocked(); } catch (e) {}
  applyRiderTransform();
  S.rider.update(0, 0, makeState('pv'));
  updatePVCamera(0, true);
}
function updatePVUI(t) {
  let idx = -1;
  for (let i = 0; i < PV.cards.length; i++) {
    if (t >= PV.cards[i][0] && t <= PV.cards[i][1]) { idx = i; break; }
  }
  if (idx !== S.pvCard) {
    const cards = document.querySelectorAll('.pv-card');
    cards.forEach((c, i) => c.classList.toggle('show', i === idx));
    S.pvCard = idx;
  }
  const pv = $('pvUI');
  if (pv) pv.classList.toggle('is-ending', t > 9.85);
}
function skipPV() {
  if (S.mode !== 'pv') return;
  noteGesture();
  endPV();
}
function endPV() {
  if (S.mode !== 'pv' || !S.ready) return;
  document.querySelectorAll('.pv-card').forEach((c) => c.classList.remove('show'));
  S.score = 0; S.combo = 1; S.comboMax = 1; S.gatesPassed = 0; S.orbsCollected = 0; S.lap = 1;
  S.nextGate = nextArrIndex(S.course.gates, S.bike.s + 0.5);
  S.nextOrb = nextArrIndex(S.course.orbs, S.bike.s + 0.5);
  resetRunExtras(S.bike.s); S.tricks = 0;
  S.sector = S.course.sectorAt(S.bike.s);
  S.comboDeadline = performance.now() + 11000;
  S.lastGateT = 0;
  try {
    S.world.resetOrbs(); S.world.resetGates();
    S.world.setSector(S.sector, true);
    if (S.celestial) S.celestial.setSector(S.sector);
    if (S.rider) S.rider.setSector(S.sector);
  } catch (e) {}
  resetCameraToChase();
  S.camSnap = true;
  setMode('play');
  S.voice.lastAt = 0; S.voice.lastPriority = -1; S.voice.lastAtByEvent = {}; S.voice.perfectCount = 0;
  try { if (S.ghosts && S.ghosts.group) S.ghosts.group.visible = true; } catch (e) {}
  S.fpsFrames.length = 0; S.p95 = 0; S.autoLast = performance.now();
  S.playT = performance.now();
  S.hintAt = performance.now();
  document.body.classList.remove('is-hint-hidden');
  S.acc = 0;
  lastFrame = performance.now();
  applyRiderTransform();
  updatePlayCamera(0.016);
  updateHud(true);
  showBanner('SECTOR 0' + (S.sector + 1), SECTORS[S.sector].name, SECTORS[S.sector].en);
  try { sound.startIfUnlocked(); sound.sector(S.sector); } catch (e) {}
  setTimeout(() => { if (S.mode === 'play') { const b = $('sectorBanner'); if (b) b.classList.remove('show'); } }, 2800);
  if (S.net && S.net.you) {
    setTimeout(() => {
      if (S.mode === 'play' && S.net.you) showFeed('CO-OP · ' + S.net.code, S.net.players.size + ' 人同骑 · 一起点亮星海', 'good', true);
    }, 1150);
  }
  setTimeout(() => { if (S.mode === 'play' && !S.photo) maybeVoice('start', { force: true }); }, 1900);
}

/* ============================================================
   gameplay
   ============================================================ */
let lastFrame = performance.now();
function nextArrIndex(arr, s) {
  for (let i = 0; i < arr.length; i++) if (arr[i].s > s) return i;
  return arr.length;
}
function clearKeys() {
  S.keys = {};
  const t = S.touch;
  t.left = t.right = t.boost = t.jump = t.flip = t.trick = t.glide = false;
  S.jumpPrev = false; S.jumpQueued = false; S.burstQueued = false; S.dashQueued = 0; S.actQueued = false; S.poseQueued = false;
}
function getInput() {
  const k = S.keys;
  let steer = 0;
  // v3.0 — track R points screen-left (R = up × T), so invert control sign: A/← = screen
  // left (lat +), D/→ = screen right (lat −). This makes steering match the visible road.
  if (k.KeyA || k.ArrowLeft || S.touch.left) steer += 1;
  if (k.KeyD || k.ArrowRight || S.touch.right) steer -= 1;
  const air = !!(S.air && S.air.active);
  const throttle = (k.KeyW || k.ArrowUp) ? 1 : 0;
  const brakeRaw = (k.KeyS || k.ArrowDown) ? 1 : 0;
  // v3.0 — in the air S/↓ is 后空翻 (or S+Space 星落), NOT a hard brake; holding ↓ must not
  // kill the 40 m/s glide/trick speed (Antigravity + Kimi review).
  const brake = air ? 0 : brakeRaw;
  const slamHeld = air && brakeRaw > 0;
  const jump = !!(k.Space || k.KeyJ || S.touch.jump);
  // v3.0 — K = 星翻; ↑ / ↓ in the air = 前空翻 / 后空翻 (on the ground they stay throttle/brake)
  let flipDir = 0, flipStyle = 'star';
  if (k.KeyK || S.touch.flip) { flipDir = 1; flipStyle = 'star'; }
  if (S.air && S.air.active && !S.air.slam) {
    if (k.ArrowUp && !flipDir) { flipDir = 1; flipStyle = 'front'; }
    if (k.ArrowDown) { flipDir = -1; flipStyle = 'back'; }
  }
  const flip = flipDir !== 0;
  const glide = !!(k.KeyG || S.touch.glide);
  // analog-ish steering: full keyboard lock gives ~6 m/s lateral, enough for gates
  return { steer: steer * 0.72, throttle, brake, brakeRaw, slamHeld, jump, flip, flipDir, flipStyle, glide };
}
function pvInput() {
  const nextG = S.course.gates[S.pvGate] || S.course.gates[S.course.gates.length - 1];
  let steer = clamp((nextG.lat - S.bike.lat) * 0.85 - S.bike.latVel * 0.16, -1, 1);
  return { steer, throttle: 0.28, brake: 0, boost: false };
}
function tickPV(dt) {
  S.pvT = (performance.now() - S.pvStart) / 1000;
  if (S.pvT >= PV.duration) { endPV(); return; }
  const input = pvInput();
  S.acc = (S.acc || 0) + dt;
  let steps = 0;
  while (S.acc >= 1 / 120 && steps++ < 8) {
    S.core.stepBike(S.bike, 1 / 120, input);
    S.acc -= 1 / 120;
    while (S.pvGate < S.course.gates.length && S.course.gates[S.pvGate].s <= S.bike.s) {
      const g = S.course.gates[S.pvGate];
      try { S.world.triggerGate(S.pvGate, Math.abs(S.bike.lat - g.lat) < g.perfect ? 2 : 1); } catch (e) {}
      S.pvGate++;
    }
    if (S.bike.s > LENGTH - 12) { S.bike.s = PV.startS; S.bike.lat = 0; S.pvGate = 0; }
  }
  S.worldTime += dt;
  applyRiderTransform();
  S.rider.update(dt, S.worldTime, makeState('pv'));
  updatePVCamera(S.pvT, false);
  const st = makeState('pv');
  try { S.world.update(dt, S.worldTime, st); if (S.celestial) S.celestial.update(dt, S.worldTime, st); S.world.render(dt, S.worldTime, st); } catch (e) {}
  updatePVUI(S.pvT);
  tickPerf(dt, false);
  try { sound.update(dt, st); } catch (e) {}
}
/* ============================================================
   v2.1 「幻想狂咲」 — jump, tricks, star hoops, wall/ceiling ride
   ============================================================ */
function resetRunExtras(fromS) {
  resetAir(S.air);
  resetWallState(S.wall);
  S.jumpPrev = false;
  resetActionState();
  S.ringsCollected = 0;
  if (S.course && S.course.rings) S.nextRing = nextArrIndex(S.course.rings, (fromS != null ? fromS : (S.bike ? S.bike.s : 0)) + 0.5);
  try { if (S.world && S.world.resetRings) S.world.resetRings(); } catch (e) {}
}
/** v3.0 — clear burst / awakening / trick timers (called on wrap, restart and pause reset). */
function resetActionState() {
  S.burstT = 0; S.burstDur = 2.2; S.cutT = 0; S.cutKind = ''; S.burstQueued = false;
  S.dashQueued = 0; S.dashCD = 0; S.actQueued = false; S.actT = 0; S.actKind = ''; S.actCD = 0;
  S.dashT = 0; S.dashDir = 0;
  S.poseT = 0; S.poseCD = 0; S.poseQueued = false; S.jumpQueued = false; S.lastLeftTap = 0; S.lastRightTap = 0;
  S.burstScore = 1;
  clearAwakenUI();
}
function clearAwakenUI() {
  S.cutT = 0; S.cutKind = '';
  const aw = $('awaken'); if (aw) { aw.classList.remove('show'); clearTimeout(showAwaken._t); }
  document.body.classList.remove('is-awaken');
  try { if (S.rider && S.rider.setPOV) S.rider.setPOV(S.cameraMode === '1st'); } catch (e) {}
}
function beginJump(input, onWall = false) {
  if (!S.bike || S.air.active) return false;
  const tr = S.trait || traitFor(S.character);
  // W/↑ held at take-off = 超级跳; a wall kick always launches high and away from the wall
  const superJump = !!(input && input.throttle && !onWall);
  launchAir(S.air, S.bike.speed, superJump || onWall, performance.now());
  S.air.jumps = 1; S.air.maxJumps = S.maxJumps || 2;
  S.jumpPrev = !!(input && input.jump);
  if (onWall && S.surf) {
    S.bike.latVel = clamp((S.bike.latVel || 0) - (S.surf.sign || 1) * 4.4, -9, 9);
    const gain = Math.round(60 * S.combo * (tr.mods.trick || 1) * (tr.mods.score || 1) * (S.burstT > 0 ? (tr.mods.burstScore || 1) : 1));
    S.score += gain; S.tricks++;
    S.combo = Math.min(comboCapNow(), S.combo + 1); S.comboDeadline = comboDeadlineFor(7000);
    try { sound.wall(2); sound.jump(true); } catch (e) {}
    try { if (S.world && S.world.burst) S.world.burst(S.playerPos, 0x9ff6ff, 0.8); } catch (e) {}
    showTrick('蹬墙跳 · WALL KICK', '借墙一蹬，换一条路继续飞', '+' + gain + ' · ×' + S.combo, 'wall');
  } else {
    try { sound.jump(superJump); } catch (e) {}
    try { if (S.world && S.world.burst) S.world.burst(S.playerPos, superJump ? 0xffd58a : 0x9ff6ff, superJump ? 0.75 : 0.55); } catch (e) {}
    showTrick(superJump ? '超级跳 · SUPER JUMP' : '腾空 · LIFT-OFF', superJump ? '蓄满星力，一跃冲破云层' : '空中再按 SPACE 二段跳 · 目标：720 / 1080 花式', superJump ? 'W/↑ + SPACE · 更高更远' : 'A/D 星旋 · K/↑/↓ 翻转 · E 特技', 'air');
  }
  return true;
}
function finishAir() {
  const a = S.air;
  const tr = S.trait || traitFor(S.character);
  let ceilingAngle = S.surf ? (S.surf.angle || 0) : 0;
  try {
    const sf = S.track.surface(S.bike.s, S.bike.lat, S.surf || (S.surf = {}));
    ceilingAngle = sf.angle || 0;
    S.surf = sf;
  } catch (e) {}
  const res = trickResult(a, ceilingAngle);
  if (res.total > 0) {
    const mult = S.combo;
    const airMul = (res.hasTrick ? (tr.mods.air || 1) * (tr.mods.trick || 1) : 1);
    const cleanScore = res.clean ? Math.round(res.clean * (tr.mods.clean || 1)) + (tr.mods.cleanFlat || 0) : 0;
    const baseScore = Math.round(res.base * airMul + cleanScore + res.ceiling);
    const burstMul = S.burstT > 0 ? (tr.mods.burstScore || 1) : 1;
    const gain = Math.round(baseScore * mult * (tr.mods.score || 1) * burstMul);
    S.score += gain;
    if (res.hasTrick) {
      S.tricks++;
      S.combo = Math.min(comboCapNow(), S.combo + (res.twin ? 2 : (res.spinCount + res.flipCount >= 3 ? 2 : 1)));
      S.comboDeadline = comboDeadlineFor(9500);
    }
    if (S.score > S.best) { S.best = S.score; saveBest(); }
    const sub = '+' + gain + ' · ×' + mult + (cleanScore ? ' · 稳落 +' + cleanScore : '') + (res.ceiling ? ' · 倒悬 +' + res.ceiling : '') + (res.slam ? ' · 星落' : '');
    showTrick(res.label || '稳落', (res.en || 'CLEAN LANDING') + (res.base ? ' · +' + Math.round(res.base * airMul) : ''), sub, res.hasTrick ? 'trick' : 'air');
    try { sound.trick(res.hasTrick ? (res.twin ? 1 : 0.72) : 0.35); sound.land(res.hasTrick ? 0.9 : 0.45); if (res.slam) sound.slam(); } catch (e) {}
    try { if (S.world && S.world.burst) S.world.burst(S.playerPos, res.slam ? 0xffb36b : res.hasTrick ? 0xffe0a0 : 0x9ff6ff, res.slam ? 1.25 : res.hasTrick ? 1.05 : 0.55); } catch (e) {}
    if (res.slam) {
      S.camSnap = false;
      try { document.body.classList.add('is-flash'); setTimeout(() => document.body.classList.remove('is-flash'), 220); } catch (e) {}
    }
  }
  resetAir(a);
  S.jumpPrev = false;
}
function updateWallAwards(dt) {
  const sf = S.surf;
  if (!sf || !S.wall) return;
  const z = sf.tunnel > 0.55 ? S.track.tunnelAt(S.bike.s) : null;
  const out = stepWallAward(S.wall, {
    tunnelId: z ? z.id : null,
    side: sf.sign || 0,
    angle: sf.angle || 0,
    tunnelWeight: sf.tunnel || 0
  }, dt);
  if (!out.wall && !out.ceil && !out.tick) return;
  let base = 0, label = '', en = '', level = 0;
  if (out.wall) { base += TRICK_BONUS.wall; label = '侧壁骑 · WALL RIDE'; en = '贴墙'; level = 1; }
  if (out.ceil) { base += TRICK_BONUS.ceil; label = '天顶骑 · CEILING RIDE'; en = '倒悬'; level = 2; }
  if (out.tick) { base += TRICK_BONUS.wallTick; label = label || '侧壁骑 · WALL RIDE'; en = en || '贴墙'; level = level || 1; }
  if (base <= 0) return;
  const tr = S.trait || traitFor(S.character);
  const mult = S.combo;
  const wallMul = tr.mods.wall || 1;
  const gain = Math.round(base * wallMul * mult * (tr.mods.score || 1) * (S.burstT > 0 ? (tr.mods.burstScore || 1) : 1));
  S.score += gain;
  if (out.level) { S.combo = Math.min(comboCapNow(), S.combo + 1); S.comboDeadline = comboDeadlineFor(9000); S.tricks++; }
  if (S.score > S.best) { S.best = S.score; saveBest(); }
  if (out.wall || out.ceil) {
    showTrick(label, (out.tick ? '+30 · 贴墙持续' : en + ' · +' + base), '+' + gain + ' · ×' + mult, 'wall');
    try { sound.wall(level); } catch (e) {}
  } else {
    showFeed('WALL +30', '+' + gain + ' · ×' + mult, 'good', true);
    try { sound.orb(); } catch (e) {}
  }
  try { if (S.world && S.world.burst) S.world.burst(S.playerPos, out.ceil ? 0xff9be6 : 0x7ff6e4, out.ceil ? 0.9 : 0.65); } catch (e) {}
}
/* v3.0 — awakening cut-in, tap star burst, star dash, contextual stunts, signature move. */
function showAwaken(tr) {
  const el = $('awaken'); if (!el) return;
  const c = getCharacter(S.character || DEFAULT_CHARACTER);
  const img = $('awakenImg');
  if (img) { img.src = c.portrait || ''; img.alt = c.name || ''; }
  setText('awakenName', (c.name || '').replace(/^DeepSeek\s*/, ''));
  setText('awakenEn', c.en || '');
  setText('awakenLine', tr.awaken || '');
  setText('awakenTrait', '✦ ' + tr.name + ' · ' + tr.en);
  setText('awakenMeta', 'STAR BURST · AWAKENING · ' + (c.name || ''));
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(showAwaken._t);
  showAwaken._t = setTimeout(() => { el.classList.remove('show'); }, 1150);
}

function startBurst() {
  if (!S.bike || S.mode !== 'play' || S.photo) return false;
  if (S.burstT > 0) return false;
  const tr = S.trait || traitFor(S.character);
  if (S.bike.boost < 0.14) {
    showFeed('星爆能量不足', '多过门 / 吃星屑 / 穿星圈充能', 'miss', true);
    try { sound.ui(); } catch (e) {}
    return false;
  }
  const cut = S.bike.boost >= (tr.mods.cutAt || 0.7) && !S.reducedMotion;
  S.burstDur = 2.2 * (tr.mods.burst || 1);
  S.burstT = S.burstDur;
  S.burstScore = tr.mods.burstScore || 1;
  S.prevBoost = true;
  try { sound.boostStart(); } catch (e) {}
  if (cut) {
    S.cutT = 0.94; S.cutKind = 'awaken'; S.camSnap = true;
    try { if (S.rider && S.rider.setPOV) S.rider.setPOV(false); } catch (e) {}
    showAwaken(tr);
    try { sound.awaken(); } catch (e) {}
    showTrick('幻想觉醒 · FANTASY AWAKENING', tr.awaken, '点按即燃 · ' + S.burstDur.toFixed(1) + 's · 星海让路', 'trick');
    showFeed('AWAKENING', tr.name + ' · ' + S.burstDur.toFixed(1) + 's', 'perfect');
    try { document.body.classList.add('is-awaken'); setTimeout(() => document.body.classList.remove('is-awaken'), 1100); } catch (e) {}
    try { if (S.world && S.world.burst) S.world.burst(S.playerPos, 0xffd58a, 1.5); } catch (e) {}
  } else {
    S.cutKind = '';
    try { sound.trick(0.9); } catch (e) {}
    showTrick('星爆 · STAR BURST', tr.name + ' · 自动冲刺 ' + S.burstDur.toFixed(1) + 's', '点按即燃，不用按住', 'air');
    showFeed('STAR BURST', '点按即燃 · ' + S.burstDur.toFixed(1) + 's', 'good');
    try { if (S.world && S.world.burst) S.world.burst(S.playerPos, 0xffd58a, 1.0); } catch (e) {}
  }
  try { maybeVoice('boost'); } catch (e) {}
  return true;
}

function doDash(dir) {
  if (!S.bike || S.mode !== 'play' || S.photo || !dir) return false;
  const tr = S.trait || traitFor(S.character);
  S.dashCD = 1.1;
  S.dashT = 0.26; S.dashDir = dir;
  S.bike.latVel = clamp((S.bike.latVel || 0) + dir * 7.4, -9.5, 9.5);
  const gain = Math.round(60 * (tr.mods.trick || 1) * S.combo * (tr.mods.score || 1) * (S.burstT > 0 ? (tr.mods.burstScore || 1) : 1));
  S.score += gain; S.tricks++;
  S.combo = Math.min(comboCapNow(), S.combo + 1); S.comboDeadline = comboDeadlineFor(7000);
  showTrick('星闪冲刺 · STAR DASH', dir < 0 ? '向左化作流星，瞬息掠过弯道' : '向右化作流星，瞬息掠过弯道', '+' + gain + ' · ×' + S.combo, 'air');
  try { sound.dash(); } catch (e) {}
  try { if (S.world && S.world.burst) S.world.burst(S.playerPos, 0xa8f6ff, 0.7); } catch (e) {}
  return true;
}

function doAct() {
  if (!S.bike || S.mode !== 'play' || S.photo || S.actCD > 0) return false;
  const tr = S.trait || traitFor(S.character);
  const onWall = !!(S.surf && S.surf.tunnel > 0.55 && S.surf.angle >= WALL_ANGLE);
  const aerial = !!(S.air && S.air.active);
  let base = 70, label = '翘头 · WHEELIE', sub = '单轮前行，假装自己不会倒';
  let kind = 'wheelie', dur = 0.95, cd = 1.4, mul = (tr.mods.trick || 1) * (tr.mods.air || 1);
  if (aerial) { base = 120; label = '超人飞行 · SUPERMAN'; sub = '身体放平，像被风托着飞'; kind = 'superman'; dur = 1.0; cd = 1.5; }
  else if (onWall) { base = 150; label = '墙舞 · WALL DANCE'; sub = '在墙上转圈，裙摆扫出星弧'; kind = 'wall'; dur = 1.0; cd = 1.6; mul = (tr.mods.wall || 1) * (tr.mods.trick || 1); }
  const gain = Math.round(base * mul * S.combo * (tr.mods.score || 1) * (S.burstT > 0 ? (tr.mods.burstScore || 1) : 1));
  S.score += gain; S.tricks++;
  S.actT = dur; S.actKind = kind; S.actCD = cd;
  S.combo = Math.min(comboCapNow(), S.combo + 1); S.comboDeadline = comboDeadlineFor(7500);
  showTrick(label, sub, '+' + gain + ' · ×' + S.combo, 'trick');
  try { sound.trick(0.85); } catch (e) {}
  try { if (S.world && S.world.burst) S.world.burst(S.playerPos, aerial ? 0xffe0a0 : onWall ? 0x7ff6e4 : 0xffd58a, 0.85); } catch (e) {}
  return true;
}

function doSignature() {
  if (!S.bike || S.mode !== 'play' || S.photo || S.poseCD > 0) return false;
  const tr = S.trait || traitFor(S.character);
  S.poseT = 1.0; S.poseCD = 2.2;
  const gain = Math.round(80 * (tr.mods.trick || 1) * (tr.mods.air || 1) * S.combo * (tr.mods.score || 1) * (S.burstT > 0 ? (tr.mods.burstScore || 1) : 1));
  S.score += gain; S.tricks++;
  S.combo = Math.min(comboCapNow(), S.combo + 1); S.comboDeadline = comboDeadlineFor(7500);
  showTrick('招牌动作 · ' + tr.name, tr.desc, '✦ ' + (charDisplayName(S.character)) + ' · +' + gain + ' · ×' + S.combo, 'trick');
  showFeed('SIGNATURE · ' + tr.name, 'T 招牌动作 · ' + charDisplayName(S.character), 'good', true);
  try { sound.trick(0.95); } catch (e) {}
  try { if (S.world && S.world.burst) S.world.burst(S.playerPos, 0xffb6cc, 1.0); } catch (e) {}
  return true;
}

function tickPlay(dt) {
  if (S.photo) {
    applyRiderTransform();
    updatePlayCamera(0.016);
    const stPhoto = makeState('play');
    try {
      S.rider.update(0, S.worldTime, stPhoto);
      applyGlanceLook(0.016);
      updateUltraPlus(0.016);
      if (S.ghosts) S.ghosts.update(0, S.worldTime, stPhoto);
      S.world.update(0, S.worldTime, stPhoto);
      if (S.celestial) S.celestial.update(0, S.worldTime, stPhoto);
      S.world.render(0, S.worldTime, stPhoto);
    } catch (e) {}
    return;
  }
  const tr = S.trait || traitFor(S.character);
  const input = getInput();
  S.dashCD = Math.max(0, S.dashCD - dt);
  if (S.dashT > 0) S.dashT = Math.max(0, S.dashT - dt);
  S.actCD = Math.max(0, S.actCD - dt);
  S.poseCD = Math.max(0, S.poseCD - dt);
  if (S.actT > 0) S.actT = Math.max(0, S.actT - dt);
  if (S.poseT > 0) S.poseT = Math.max(0, S.poseT - dt);
  if (S.burstQueued) { S.burstQueued = false; if (S.burstT <= 0) startBurst(); }
  if (S.dashQueued) { const dir = S.dashQueued; S.dashQueued = 0; if (S.dashCD <= 0) doDash(dir); }
  if (S.actQueued) { S.actQueued = false; doAct(); }
  if (S.poseQueued) { S.poseQueued = false; doSignature(); }
  if (S.burstT > 0) {
    S.burstT = Math.max(0, S.burstT - dt);
    // v3.0 (Claude review) — a trait-extended awakening must actually last its full
    // duration even when energy at tap time is only 52–55%; top up during the burst.
    if (S.bike.boost < 0.06) S.bike.boost = 0.06;
  }
  if (S.cutT > 0) {
    S.cutT = Math.max(0, S.cutT - dt);
    if (S.cutT <= 0) {
      S.cutKind = ''; S.camSnap = true;
      try { if (S.rider && S.rider.setPOV) S.rider.setPOV(S.cameraMode === '1st'); } catch (e) {}
    }
  }
  const jumpNow = !!(input.jump || S.jumpQueued);
  S.jumpQueued = false;
  if (jumpNow && !S.jumpPrev) {
    const onWall = !!(S.surf && S.surf.tunnel > 0.55 && S.surf.angle >= WALL_ANGLE);
    if (!S.air.active && S.air.y <= 0.001) {
      beginJump(input, onWall);
    } else if (S.air.active) {
      if (input.slamHeld) {
        if (startSlam(S.air)) {
          showTrick('星落猛击 · STAR SLAM', '从高空直坠，把星星砸进路面', '落地冲击波 · +120×连击', 'air');
          try { sound.slam(); } catch (e) {}
          try { if (S.world && S.world.burst) S.world.burst(S.playerPos, 0xffb36b, 0.8); } catch (e) {}
        }
      } else {
        const superJ = !!input.throttle;
        if (airJump(S.air, S.bike.speed, superJ, S.maxJumps || 2)) {
          const n = S.air.jumps;
          const gain = Math.round(60 * S.combo * (tr.mods.air || 1) * (tr.mods.trick || 1) * (tr.mods.score || 1) * (S.burstT > 0 ? (tr.mods.burstScore || 1) : 1));
          S.score += gain; S.tricks++;
          S.combo = Math.min(comboCapNow(), S.combo + 1); S.comboDeadline = comboDeadlineFor(6500);
          showTrick(n >= 3 ? '三段跳 · TRIPLE JUMP' : '二段跳 · DOUBLE JUMP', n >= 3 ? '第三段腾空，只留给最贪心的人' : '空中再蹬一脚，踩着星屑上升', '+' + gain + ' · ×' + S.combo, 'air');
          try { sound.jump(true); } catch (e) {}
          try { if (S.world && S.world.burst) S.world.burst(S.playerPos, 0xa8f6ff, 0.6); } catch (e) {}
        }
      }
    }
  }
  S.jumpPrev = jumpNow;
  // v3.0 (Claude review) — slow-motion + auto-gate alignment during the awakening cut-in:
  // the 0.94 s cut-in is cinematic, cannot cause a MISS, and auto-steers to the next gate.
  const cutSlow = S.cutT > 0 ? 0.3 : 1;
  const simDt = dt * cutSlow;
  S.acc = (S.acc || 0) + simDt;
  let steps = 0;
  const steerMul = (tr.mods.steer || 1) * (S.poseT > 0 ? 0.7 : 1);
  let steerNow = input.steer * steerMul;
  if (S.cutT > 0 && S.course) {
    const ng = S.course.gates[S.nextGate];
    steerNow = ng ? clamp((ng.lat - S.bike.lat) * 1.15 - S.bike.latVel * 0.14, -1, 1) : 0;
  }
  const bikeInput = { steer: steerNow, throttle: input.throttle, brake: input.brake, boost: S.burstT > 0 };
  const airInput = S.cutT > 0
    ? { steer: 0, flip: false, flipDir: 0, flipStyle: 'star', glide: false, glideFactor: 1 }
    : { steer: input.steer * steerMul, flip: input.flip, flipDir: input.flipDir, flipStyle: input.flipStyle, glide: input.glide, glideFactor: tr.mods.glide || 0.42 };
  while (S.acc >= 1 / 120 && steps++ < 8) {
    S.core.stepBike(S.bike, 1 / 120, bikeInput);
    // v3.0 (Cursor review) — dash used to be swallowed by the steering target within ~0.3 m;
    // now it also adds a short lateral burst (~2.4 m over 0.26 s) so the star-dash reads clearly.
    if (S.dashT > 0) S.bike.lat = clamp(S.bike.lat + S.dashDir * 9.5 * (1 / 120), -3.5, 3.5);
    const landed = stepAir(S.air, airInput, 1 / 120);
    S.acc -= 1 / 120;
    stepCourse();
    if (landed) finishAir();
    if (S.bike.s >= LENGTH - 2) { doWrap(); break; }
  }
  if (steps >= 8) S.acc = 0;
  // combo decay (trait window for Claude / Kimi cap)
  if (S.combo > 1 && performance.now() > S.comboDeadline) S.combo = 1;
  S.worldTime += simDt;
  applyRiderTransform();
  updateWallAwards(simDt);
  S.rider.update(simDt, S.worldTime, makeState('play'));
  updateUltraPlus(simDt);
  updatePlayCamera(dt);
  applyGlanceLook(simDt);
  const st = makeState('play');
  try {
    if (S.ghosts) { if (S.ghosts.group) S.ghosts.group.visible = true; S.ghosts.update(simDt, S.worldTime, st); }
    S.world.update(simDt, S.worldTime, st);
    if (S.celestial) S.celestial.update(simDt, S.worldTime, st);
    S.world.render(simDt, S.worldTime, st);
  } catch (e) {}
  updateHud(false);
  tickPerf(dt, true);
  netSendRide();
  try { sound.update(dt, st); } catch (e) {}
  if (S.bike.boosting && !S.prevBoost) { try { sound.boostStart(); } catch (e) {} maybeVoice('boost'); }
  S.prevBoost = !!S.bike.boosting;
  if (!S.hintHidden && performance.now() - S.hintAt > 12000) { S.hintHidden = true; document.body.classList.add('is-hint-hidden'); }
}

function stepCourse() {
  const bike = S.bike, gates = S.course.gates, orbs = S.course.orbs;
  const tr = S.trait || traitFor(S.character);
  const scoreMul = (tr.mods.score || 1) * (S.burstT > 0 ? (tr.mods.burstScore || 1) : 1);
  const gainMul = tr.mods.boostGain || 1;
  // gates
  while (S.nextGate < gates.length && gates[S.nextGate].s <= bike.s) {
    const g = gates[S.nextGate];
    const diff = Math.abs(bike.lat - g.lat);
    const gw = tr.mods.gateWindow || 1;
    // v3.0 — during the awakening cut-in every gate is a PERFECT (auto-aligned, no MISS)
    const q = (S.cutT > 0) ? 2 : (diff <= g.perfect * gw ? 2 : diff <= g.good * gw ? 1 : 0);
    const mult = S.combo;
    let base = 0, boostGain = 0;
    if (q === 2) {
      base = 300 * (tr.mods.gate || 1); boostGain = 0.18; S.combo = Math.min(comboCapNow(), S.combo + 2);
      showFeed('PERFECT', '+' + Math.round(base * mult * scoreMul) + '  ·  ×' + mult, 'perfect');
    } else if (q === 1) {
      base = 120 * (tr.mods.gate || 1); boostGain = 0.10; S.combo = Math.min(comboCapNow(), S.combo + 1);
      showFeed('GOOD', '+' + Math.round(base * mult * scoreMul) + '  ·  ×' + mult, 'good');
    } else {
      S.combo = 1;
      showFeed('MISS', '穿过星门之外', 'miss');
    }
    S.score += Math.round(base * mult * scoreMul);
    S.comboMax = Math.max(S.comboMax, S.combo);
    if (q > 0) S.gatesPassed++;
    S.bike.boost = clamp(S.bike.boost + boostGain * gainMul, 0, 1);
    S.lastGateT = performance.now();
    S.comboDeadline = comboDeadlineFor(10500);
    if (S.score > S.best) { S.best = S.score; saveBest(); }
    try { S.world.triggerGate(g.i, q); if (S.celestial && S.celestial.pulseGate) S.celestial.pulseGate(g.i); } catch (e) {}
    try { sound.gate(q); } catch (e) {}
    netSendEvent('gate', q);
    if (q === 2) S.voice.perfectCount = (S.voice.perfectCount || 0) + 1;
    maybeVoice(q === 2 ? 'perfect' : q === 1 ? 'good' : 'miss');
    S.nextGate++;
  }
  // stardust
  while (S.nextOrb < orbs.length && orbs[S.nextOrb].s <= bike.s) {
    const o = orbs[S.nextOrb];
    if (S.cutT > 0 || Math.abs(bike.lat - o.lat) <= 1.42) {
      S.score += Math.round(12 * (tr.mods.orb || 1) * S.combo * scoreMul);
      S.orbsCollected++;
      S.bike.boost = clamp(S.bike.boost + 0.055 * gainMul, 0, 1);
      S.comboDeadline = Math.max(S.comboDeadline, comboDeadlineFor(7000));
      if (S.score > S.best) { S.best = S.score; saveBest(); }
      try { S.world.triggerOrb(o.i); } catch (e) {}
      try { sound.orb(); } catch (e) {}
      netSendEvent('orb');
    }
    S.nextOrb++;
  }
  // v2.1 star hoops: air / wall / ceiling rings
  const rings = S.course.rings || [];
  while (S.nextRing < rings.length && rings[S.nextRing].s <= bike.s) {
    const r = rings[S.nextRing];
    if (ringTouches(r, bike, S.air, tr.mods.ringRadius || 1)) {
      const mult = S.combo;
      const base = (r.bonus || 160) * (tr.mods.ring || 1);
      const gain = Math.round(base * mult * scoreMul);
      S.score += gain;
      S.ringsCollected++;
      S.combo = Math.min(comboCapNow(), S.combo + 1);
      S.comboDeadline = comboDeadlineFor(8500);
      S.bike.boost = clamp(S.bike.boost + 0.2 * gainMul, 0, 1);
      if (S.score > S.best) { S.best = S.score; saveBest(); }
      try { if (S.world && S.world.triggerRing) S.world.triggerRing(r.i); } catch (e) {}
      try { sound.ring(r.kind); } catch (e) {}
      const kindLabel = r.kind === 'ceil' ? 'SKY HOOP · 天顶星圈' : r.kind === 'wall' ? 'SKY HOOP · 侧壁星圈' : 'SKY HOOP · 空中星圈';
      showTrick(kindLabel, '+' + gain + ' · 连击 ×' + S.combo, r.kind === 'air' ? '腾空穿过，星环为你合拢' : '墙面上的星圈，只有贴墙的人看得见', 'ring');
      try { if (S.world && S.world.burst) S.world.burst(S.playerPos, r.kind === 'ceil' ? 0xff9be6 : r.kind === 'wall' ? 0x7ff6e4 : 0xffe0a0, 0.8); } catch (e) {}
    }
    S.nextRing++;
  }
  // sector
  const sec = S.course.sectorAt(bike.s);
  if (sec !== S.sector) {
    S.sector = sec;
    try {
      S.world.setSector(sec);
      if (S.celestial) S.celestial.setSector(sec);
      if (S.rider) S.rider.setSector(sec);
    } catch (e) {}
    showBanner('SECTOR 0' + (sec + 1), SECTORS[sec].name, SECTORS[sec].en);
    try { sound.sector(sec); } catch (e) {}
  }
}
function doWrap() {
  S.bike.s = LAP_START; S.bike.lat = 0; S.bike.latVel = 0;
  S.lap++;
  S.nextGate = 0; S.nextOrb = 0; S.gatesPassed = 0; S.orbsCollected = 0;
  resetRunExtras(S.bike.s); S.nextRing = nextArrIndex(S.course.rings, LAP_START + 0.5);
  S.sector = 0; S.comboDeadline = comboDeadlineFor(10000);
  try {
    S.world.resetOrbs(); S.world.resetGates(); S.world.setSector(0, true);
    if (S.celestial) S.celestial.setSector(0);
    if (S.rider) S.rider.setSector(0);
  } catch (e) {}
  S.camSnap = true;
  document.body.classList.add('is-flash');
  setTimeout(() => { document.body.classList.remove('is-flash'); }, 360);
  showLapBanner('VOID LOOP', 'LAP ' + pad(S.lap, 2), 'THE RIDE CONTINUES');
  try { sound.whoosh(0.8); setTimeout(() => { try { sound.sector(0); } catch (e) {} }, 320); } catch (e) {}
  setTimeout(() => { if (S.mode === 'play') maybeVoice('lap', { force: true }); }, 520);
  S.hintHidden = true; document.body.classList.add('is-hint-hidden');
}
function restartRun(fromPause) {
  if (!S.ready) return;
  if (S.mode === 'pause') { setPaused(false); }
  resetVoiceState();
  S.photo = false; document.body.classList.remove('is-photo', 'is-hint-hidden');
  S.bike = S.core.createBike(LAP_START, 0, 24);
  S.score = 0; S.combo = 1; S.comboMax = 1; S.gatesPassed = 0; S.orbsCollected = 0;
  S.nextGate = 0; S.nextOrb = 0; S.lap = 1; S.sector = 0; S.pvT = 0;
  resetRunExtras(S.bike.s); S.tricks = 0; S.camUp.set(0, 1, 0);
  S.comboDeadline = comboDeadlineFor(11000); S.lastGateT = 0;
  try {
    S.world.resetOrbs(); S.world.resetGates(); S.world.setSector(0, true);
    if (S.celestial) S.celestial.setSector(0);
    if (S.rider) S.rider.setSector(0);
  } catch (e) {}
  resetCameraToChase(); S.camSnap = true;
  S.hintAt = performance.now(); S.hintHidden = false;
  S.fpsFrames.length = 0; S.p95 = 0; S.autoLast = performance.now(); S.playT = performance.now();
  setMode('play');
  try { sound.duck(false); sound.startIfUnlocked(); sound.whoosh(0.6); } catch (e) {}
  document.body.classList.add('is-flash');
  setTimeout(() => { document.body.classList.remove('is-flash'); }, 320);
  lastFrame = performance.now(); S.acc = 0;
  applyRiderTransform(); updatePlayCamera(0.016); updateHud(true);
  showBanner('SECTOR 01', SECTORS[0].name, SECTORS[0].en);
  setTimeout(() => { if (S.mode === 'play' && !S.photo) maybeVoice('start', { force: true }); }, 1500);
  S.hintAt = performance.now();
  setTimeout(() => { const b = $('sectorBanner'); if (b) b.classList.remove('show'); }, 2600);
}
const CAM_LABELS = { '3rd': '3RD', '1st': '1ST', beauty: 'GLANCE' };
function applyCameraMode(mode, opts = {}) {
  if (!CAM_LABELS[mode]) return;
  if (mode === 'beauty' && S.cameraMode !== 'beauty') S.camPrev = S.cameraMode;
  S.cameraMode = mode;
  S.camSnap = true;
  try { if (S.rider && S.rider.setPOV) S.rider.setPOV(mode === '1st'); } catch (e) {}
  const chip = $('camChip');
  if (chip) { chip.textContent = CAM_LABELS[mode]; chip.className = 'chip' + (mode === 'beauty' ? ' glance' : ''); }
  try { sound.ui(); } catch (e) {}
  if (!opts.silent && (S.mode === 'play' || S.photo)) {
    const msg = mode === '1st'
      ? ['FIRST PERSON', '第一人称 · 风从耳边过']
      : mode === 'beauty'
        ? ['FANTASY GLANCE', '幻想回眸 · 转向不变，她在看你']
        : ['THIRD PERSON', '第三人称 · 星海在身后'];
    showFeed(msg[0], msg[1], 'good', true);
  }
  { const tp = $('touchPOV'); if (tp) tp.textContent = mode === 'beauty' ? '回眸' : mode === '1st' ? '1ST' : '3RD'; }
  if (S.mode === 'pause') {
    try { applyRiderTransform(); updatePlayCamera(0.016); } catch (e) {}
  }
  if (S.mode === 'pause') updatePause();
}
function togglePOV() {
  if (S.mode !== 'play' && S.mode !== 'pause') return;
  const order = ['3rd', '1st', 'beauty'];
  applyCameraMode(order[(order.indexOf(S.cameraMode) + 1) % order.length]);
}
function toggleBeauty() {
  if (S.mode !== 'play' && S.mode !== 'pause') return;
  applyCameraMode(S.cameraMode === 'beauty' ? (S.camPrev || '3rd') : 'beauty');
}
function saveBest() {
  try { localStorage.setItem('omega_best_v1', String(Math.round(S.best))); } catch (e) {}
}

/* ============================================================
   HUD
   ============================================================ */
let feedTimer = 0, bannerTimer = 0, lapBannerTimer = 0, trickTimer = 0;
function showFeed(t, sub, cls, small) {
  const el = $('gateFeed'); if (!el) return;
  el.textContent = '';
  el.append(document.createTextNode(t));
  if (sub) { const s = document.createElement('small'); s.textContent = sub; el.appendChild(s); }
  el.className = 'hud-feed';
  void el.offsetWidth;
  el.className = 'hud-feed ' + cls + (small ? ' small' : '');
  clearTimeout(feedTimer);
  feedTimer = setTimeout(() => { el.className = 'hud-feed'; }, 1300);
}
function showTrick(kicker, title, sub, cls) {
  const el = $('trickBanner'); if (!el) return;
  const k = $('trickK'), t = $('trickT'), s = $('trickS');
  if (k) k.textContent = kicker || '';
  if (t) t.textContent = title || '';
  if (s) s.textContent = sub || '';
  el.className = 'trick-banner ' + (cls || 'air');
  void el.offsetWidth;
  el.classList.add('show');
  clearTimeout(trickTimer);
  trickTimer = setTimeout(() => { el.classList.remove('show'); }, 1500);
}
function showBanner(k, t, e) {
  const el = $('sectorBanner'); if (!el) return;
  const lb = $('lapBanner'); if (lb) lb.classList.remove('show');
  clearTimeout(lapBannerTimer);
  $('sbK').textContent = k; $('sbT').textContent = t; $('sbE').textContent = e;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => el.classList.remove('show'), 2700);
}
function showLapBanner(k, t, e) {
  const el = $('lapBanner'); if (!el) return;
  const sb = $('sectorBanner'); if (sb) sb.classList.remove('show');
  clearTimeout(bannerTimer);
  $('lbK').textContent = k; $('lbT').textContent = t; $('lbE').textContent = e;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(lapBannerTimer);
  lapBannerTimer = setTimeout(() => el.classList.remove('show'), 2700);
}
let hudCache = {};
function setTxt(id, v) {
  if (hudCache[id] === v) return;
  hudCache[id] = v;
  const el = $(id); if (el) el.textContent = v;
}
function updateHud(force) {
  if (!S.bike || !S.course) return;
  const t = performance.now();
  if (!force && t - (S.hudAt || 0) < 80) return;
  S.hudAt = t;
  setTxt('speedBig', String(Math.round(S.bike.speed * 3.6)).padStart(3, '0'));
  const bp = Math.round(clamp(S.bike.boost, 0, 1) * 100);
  setTxt('boostPct', bp + '%');
  const bar = $('boostBar'); if (bar) bar.style.width = (bp * 0.9 + 8) + '%';
  setTxt('scoreBig', pad(S.score));
  setTxt('comboBig', '×' + S.combo);
  setTxt('bestBig', pad(S.best));
  setTxt('gateCount', S.gatesPassed + ' / ' + S.course.gates.length);
  setTxt('orbCount', String(S.orbsCollected));
  setTxt('ringCount', S.ringsCollected + ' / ' + (S.course.rings ? S.course.rings.length : 24));
  setTxt('distBig', Math.round(S.bike.s) + ' m');
  const sec = SECTORS[S.sector] || SECTORS[0];
  setTxt('hudSector', 'SECTOR 0' + (S.sector + 1) + ' · ' + sec.name);
  setTxt('hudLap', 'LAP ' + pad(S.lap, 2));
  setTxt('fpsChip', 'FPS ' + Math.round(S.fps));
  { const cc = $('camChip'); if (cc) { const lab = CAM_LABELS[S.cameraMode] || '3RD'; if (cc.textContent !== lab) cc.textContent = lab; const cls = 'chip' + (S.cameraMode === 'beauty' ? ' glance' : ''); if (cc.className !== cls) cc.className = cls; } }
  { const tp = $('touchPOV'); if (tp) { const lab = S.cameraMode === 'beauty' ? '回眸' : S.cameraMode === '1st' ? '1ST' : '3RD'; if (tp.textContent !== lab) tp.textContent = lab; } }
  const ba = $('btnAudio'); if (ba) ba.classList.toggle('on', !!(sound.on && !sound.muted));
  const tc = $('trickChip');
  if (tc) {
    let tl = '';
    if (S.air && S.air.active) tl = S.air.gliding ? 'GLIDE' : 'AIR';
    else if (S.actT > 0) tl = 'ACT';
    else if (S.surf && S.surf.tunnel > 0.55) {
      if (S.surf.angle >= CEIL_ANGLE) tl = 'CEILING';
      else if (S.surf.angle >= WALL_ANGLE) tl = 'WALL';
    }
    if (tl) { tc.hidden = false; if (tc.textContent !== tl) tc.textContent = tl; tc.className = 'chip trick ' + tl.toLowerCase(); }
    else if (!tc.hidden) tc.hidden = true;
  }
  {
    const trc = $('traitChip');
    if (trc) {
      const lab = '✦ ' + (S.trait ? S.trait.name : '') + (S.ultraLoaded ? ' · ULTRA+' : '');
      if (trc.textContent !== lab) trc.textContent = lab;
    }
    const bc = $('burstChip');
    if (bc) {
      if (S.burstT > 0) {
        const lab = (S.cutKind === 'awaken' ? 'AWAKEN ' : 'BURST ') + S.burstT.toFixed(1) + 's';
        bc.hidden = false;
        if (bc.textContent !== lab) bc.textContent = lab;
        const cls = 'chip burst' + (S.cutKind === 'awaken' ? ' awaken' : '');
        if (bc.className !== cls) bc.className = cls;
      } else if (!bc.hidden) bc.hidden = true;
    }
  }
  const ab = $('boostBar');
  if (ab) ab.style.opacity = S.bike.boosting ? '1' : '.86';
}

/* ============================================================
   performance / auto quality
   ============================================================ */
function tickPerf(dt, allowAuto) {
  const now = performance.now();
  // use the unclamped RAF gap so a real 10–20 fps stall is not hidden as 20–30 fps
  const raw = (S.rawDt && S.rawDt > 0) ? Math.min(0.5, Math.max(0.0001, S.rawDt)) : dt;
  // v3.0 — ignore the first 1.6 s of shader/ultra-model warm-up in auto mode so a
  // capable GPU is not mis-downgraded by one startup compile hitch; low-end CPUs
  // still get their first downgrade around ~2.6 s and keep the fast 1.4 s cooldown.
  const warming = allowAuto && S.qualityMode === 'auto' && S.mode === 'play' && (now - S.playT) < 1600;
  if (!warming) {
    S.fpsFrames.push(raw);
    if (S.fpsFrames.length > 120) S.fpsFrames.shift();
  }
  if (now - S.perfAt > 480) {
    S.perfAt = now;
    const arr = S.fpsFrames.filter((d) => d > 0.0005);
    if (arr.length > 8) {
      const avg = arr.reduce((a, b) => a + b, 0) / arr.length;
      const sorted = arr.slice().sort((a, b) => a - b);
      S.fps = 1 / avg;
      S.p95 = sorted[Math.floor(sorted.length * 0.95)] * 1000;
      const chip = $('fpsChip'); if (chip) chip.textContent = 'FPS ' + Math.round(S.fps);
    }
  }
  // v2.2 low-end: reach a playable tier fast (first check ~1.4 s), drop 2 tiers on
  // severe stalls, and once at `lite` fall back to a lower internal DPR if still slow.
  if (allowAuto && S.qualityMode === 'auto' && S.mode === 'play' && !S.photo && now - S.playT > 2600 && now - S.autoLast > 1400) {
    const arr = S.fpsFrames.filter((d) => d > 0.0005);
    if (arr.length > 24) {
      const avg = arr.reduce((a, b) => a + b, 0) / arr.length;
      const fps = 1 / avg;
      const bad = fps < 48 || S.p95 > 30;
      if (bad) {
        const order = ['lite', 'eco', 'balanced', 'high', 'ultra'];
        const i = order.indexOf(S.quality);
        const steps = (fps < 28 || S.p95 > 45) ? 2 : 1;
        const next = order[Math.max(0, (i < 0 ? 4 : i) - steps)];
        if (next !== S.quality) {
          S.quality = next;
          S.autoLast = now;
          S.fpsFrames.length = 0;
          try { S.world.setQuality(S.quality); } catch (e) {}
          refreshButtons();
        } else if (S.quality === 'lite' && (fps < 42 || S.p95 > 32) && S.autoDpr > 0.78) {
          S.autoDpr = Math.max(0.78, S.autoDpr * 0.85);
          S.autoLast = now;
          S.fpsFrames.length = 0;
          try { if (S.world.setDprScale) S.world.setDprScale(S.autoDpr); } catch (e) {}
          refreshButtons();
        } else {
          S.autoLast = now;
        }
      } else {
        S.autoLast = now;
      }
    }
  }
}

/* ============================================================
   input
   ============================================================ */
const GAME_CODES = new Set(['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight', 'KeyW', 'ArrowUp', 'KeyS', 'ArrowDown', 'ShiftLeft', 'ShiftRight', 'Space', 'KeyJ', 'KeyK', 'KeyE', 'KeyT', 'KeyG', 'KeyV', 'KeyB', 'KeyP', 'KeyR', 'KeyM', 'KeyH', 'KeyF', 'KeyQ', 'KeyN', 'KeyC', 'KeyL', 'KeyU', 'Escape', 'Enter']);
function onKeyDown(e) {
  noteGesture();
  const k = e.code;
  if (S.logOpen) {
    if (k === 'Escape' || k === 'KeyL') { e.preventDefault(); if (!e.repeat) closeChangelog(); }
    return;
  }
  if (S.ultraOpen) {
    if (k === 'Escape' || k === 'KeyU') { e.preventDefault(); if (!e.repeat) closeUltraPanel(true); }
    return;
  }
  if (S.charOpen) {
    if (k === 'Escape' || k === 'KeyC') { e.preventDefault(); if (!e.repeat) closeCharPanel(true); }
    return;
  }
  if (S.net.open) {
    if (k === 'Escape') { e.preventDefault(); if (!e.repeat) closeNetLobby(); }
    return;
  }
  if (S.mode === 'act1') {
    if (k === 'Enter') { e.preventDefault(); triggerSkip('enter'); }
    else if (k === 'KeyN') { e.preventDefault(); openNetLobby(); }
    return;
  }
  if (S.mode === 'void') return;
  if (S.mode === 'pv') {
    if (k === 'Enter' || k === 'Space') { e.preventDefault(); if (!e.repeat) skipPV(); }
    else if (k === 'KeyN') { e.preventDefault(); openNetLobby(); }
    return;
  }
  if (S.photo) {
    if (k === 'KeyH' || k === 'Escape') { e.preventDefault(); setPhoto(false); }
    else if (k === 'KeyP') { e.preventDefault(); setPhoto(false); setPaused(true); }
    else if (k === 'KeyN') { e.preventDefault(); setPhoto(false); openNetLobby(); }
    else if (k === 'KeyC') { e.preventDefault(); setPhoto(false); openCharPanel(); }
    else if (k === 'KeyL') { e.preventDefault(); setPhoto(false); openChangelog(); }
    else if (k === 'KeyV') { e.preventDefault(); if (!e.repeat) togglePOV(); }
    else if (k === 'KeyB') { e.preventDefault(); if (!e.repeat) toggleBeauty(); }
    else if (k === 'KeyT') { e.preventDefault(); if (!e.repeat) { S.poseT = 0.5; S.poseCD = 0; try { sound.trick(0.8); } catch (x) {} } }
    else if (k === 'KeyM') { e.preventDefault(); toggleAudio(); }
    return;
  }
  if (S.mode === 'pause') {
    if (k === 'KeyP' || k === 'Escape') { e.preventDefault(); if (!e.repeat) setPaused(false); }
    else if (k === 'KeyN') { e.preventDefault(); if (!e.repeat) openNetLobby(); }
    else if (k === 'KeyC') { e.preventDefault(); if (!e.repeat) openCharPanel(); }
    else if (k === 'KeyR') { e.preventDefault(); if (!e.repeat) restartRun(true); }
    else if (k === 'KeyV') { e.preventDefault(); if (!e.repeat) { togglePOV(); updatePause(); } }
    else if (k === 'KeyB') { e.preventDefault(); if (!e.repeat) { toggleBeauty(); updatePause(); } }
    else if (k === 'KeyM') { e.preventDefault(); if (!e.repeat) { toggleAudio(); updatePause(); } }
    else if (k === 'KeyQ') { e.preventDefault(); if (!e.repeat) { cycleQuality(); updatePause(); } }
    else if (k === 'KeyL') { e.preventDefault(); if (!e.repeat) openChangelog(); }
    else if (k === 'KeyF') { e.preventDefault(); if (!e.repeat) toggleFull(); }
    else if (k === 'KeyT') { e.preventDefault(); if (!e.repeat) { S.poseT = 0.5; try { applyRiderTransform(); } catch (x) {} try { sound.trick(0.8); } catch (x) {} } }
    else if (k === 'KeyU') { e.preventDefault(); if (!e.repeat) openUltraPanel(); }
    return;
  }
  if (S.mode === 'play') {
    if (!GAME_CODES.has(k)) return;
    if (e.repeat && ['KeyV', 'KeyB', 'KeyP', 'KeyR', 'KeyM', 'KeyH', 'KeyF', 'KeyQ', 'KeyN', 'KeyC', 'KeyL', 'KeyU', 'Escape'].includes(k)) { e.preventDefault(); return; }
    e.preventDefault();
    if (k === 'KeyV') { togglePOV(); return; }
    if (k === 'KeyB') { toggleBeauty(); return; }
    if (k === 'KeyP' || k === 'Escape') { setPaused(true); return; }
    if (k === 'KeyN') { openNetLobby(); return; }
    if (k === 'KeyC') { openCharPanel(); return; }
    if (k === 'KeyR') { restartRun(false); return; }
    if (k === 'KeyM') { toggleAudio(); return; }
    if (k === 'KeyH') { setPhoto(true); return; }
    if (k === 'KeyF') { toggleFull(); return; }
    if (k === 'KeyQ') { cycleQuality(); return; }
    if (k === 'KeyL') { openChangelog(); return; }
    if (k === 'KeyU') { openUltraPanel(); return; }
    // v3.0 — tap star burst / awakening (Shift), contextual stunt (E), signature (T)
    if (k === 'ShiftLeft' || k === 'ShiftRight') { if (!e.repeat) S.burstQueued = true; return; }
    if (k === 'KeyE') { if (!e.repeat) S.actQueued = true; return; }
    if (k === 'KeyT') { if (!e.repeat) S.poseQueued = true; return; }
    // double-tap A/D or ←/→ = 星闪冲刺 (while still steering with the held key)
    if (!e.repeat && (k === 'KeyA' || k === 'ArrowLeft')) {
      const now = performance.now();
      if (now - S.lastLeftTap < 280) S.dashQueued = 1;
      S.lastLeftTap = now;
    }
    if (!e.repeat && (k === 'KeyD' || k === 'ArrowRight')) {
      const now = performance.now();
      if (now - S.lastRightTap < 280) S.dashQueued = -1;
      S.lastRightTap = now;
    }
    if ((k === 'Space' || k === 'KeyJ') && !e.repeat) S.jumpQueued = true;
    S.keys[k] = true;
  }
}
function onKeyUp(e) { S.keys[e.code] = false; }
function onPointerDown(e) {
  noteGesture();
  if (S.net.open || S.charOpen || S.ultraOpen) return;
  if (S.photo) return;
  if (S.mode === 'play' && e.target && e.target.id === 'glCanvas') {
    try { if (S.world && S.world.burst) S.world.burst(S.playerPos, 0xffd58a, 0.7); } catch (x) {}
    try { sound.orb(); } catch (x) {}
  }
}

/* ============================================================
   main loop
   ============================================================ */
function frame(now) {
  requestAnimationFrame(frame);
  const rawGap = Math.max(0.0001, (now - lastFrame) / 1000);
  const rawDt = Math.min(0.1, rawGap);
  S.rawDt = Math.min(0.5, rawGap);
  lastFrame = now;
  if (S.mode === 'act1' || S.mode === 'void') return;
  if (!S.ready) return;
  const dt = Math.min(rawDt, 0.05);
  try {
    if (S.mode === 'pv') tickPV(dt);
    else if (S.mode === 'play') tickPlay(dt);
    else if (S.mode === 'pause') {
      const st = makeState('pause');
      try {
        S.rider.update(0, S.worldTime, st);
        if (S.ghosts) { if (S.ghosts.group) S.ghosts.group.visible = true; S.ghosts.update(0, S.worldTime, st); }
        S.world.update(0, S.worldTime, st);
        if (S.celestial) S.celestial.update(0, S.worldTime, st);
        S.world.render(0, S.worldTime, st);
      } catch (e) {}
    }
  } catch (e) {
    if (!S.loopErr) { S.loopErr = String(e && e.message || e); try { console.warn('[OMEGA] loop', e); } catch (x) {} }
  }
}

/* ============================================================
   hooks / boot
   ============================================================ */
function snapshot() {
  const b = S.bike;
  return {
    mode: S.mode,
    version: VERSION, buildName: BUILD_NAME,
    act1: Object.assign({}, S.act1),
    act1Evolved: !!S.act1Evo,
    pvT: +S.pvT.toFixed(2),
    bike: b ? {
      s: +b.s.toFixed(2), lat: +b.lat.toFixed(2), speed: +b.speed.toFixed(2),
      speedKmh: +(b.speed * 3.6).toFixed(1), boost: +b.boost.toFixed(3),
      lean: +b.lean.toFixed(3), boosting: !!b.boosting
    } : null,
    score: S.score, combo: S.combo, comboMax: S.comboMax, best: S.best,
    gatesPassed: S.gatesPassed, orbsCollected: S.orbsCollected,
    gatesTotal: S.course ? S.course.gates.length : 0, orbsTotal: S.course ? S.course.orbs.length : 0,
    tricks: S.tricks || 0, ringsCollected: S.ringsCollected || 0,
    ringsTotal: S.course && S.course.rings ? S.course.rings.length : 0,
    nextRing: S.nextRing || 0,
    air: { y: +((S.air && S.air.y) || 0).toFixed(2), vy: +((S.air && S.air.vy) || 0).toFixed(2), active: !!(S.air && S.air.active), t: +((S.air && S.air.t) || 0).toFixed(2), spin: +((S.air && S.air.spin) || 0).toFixed(2), flip: +((S.air && S.air.flip) || 0).toFixed(2), jumps: (S.air && S.air.jumps) || 0, slam: !!(S.air && S.air.slam), gliding: !!(S.air && S.air.gliding), glideT: +(((S.air && S.air.glideT) || 0)).toFixed(2) },
    surface: S.surf ? { bank: +(S.surf.bank || 0).toFixed(2), angle: +(S.surf.angle || 0).toFixed(2), sign: S.surf.sign || 0, tunnel: +(S.surf.tunnel || 0).toFixed(2), x: +S.surf.p.x.toFixed(2), y: +S.surf.p.y.toFixed(2) } : null,
    changelogOpen: !!S.logOpen,
    wall: S.wall ? { tunnel: S.wall.tunnel, side: S.wall.side, t: +S.wall.t.toFixed(2), wall: !!S.wall.wall, ceil: !!S.wall.ceil } : null,
    sector: S.sector, lap: S.lap, cameraMode: S.cameraMode,
    glance: (S.cameraMode === 'beauty' || S.cutT > 0) ? { ahead: +S.glance.ahead.toFixed(2), side: +S.glance.side.toFixed(2), height: +S.glance.height.toFixed(2), orbit: +S.glance.orbit.toFixed(2) } : null,
    wasm: !!S.wasmReady, ready: !!S.ready,
    error: S.readyError ? String(S.readyError) : null,
    fps: +S.fps.toFixed(1), p95: +S.p95.toFixed(1),
    quality: S.quality, qualityMode: S.qualityMode, deviceQuality: S.deviceQuality, initialQuality: S.initialQuality,
    autoDpr: +S.autoDpr.toFixed(2), dpr: +((S.world && S.world.pixelRatio) || 1).toFixed(2),
    paused: S.mode === 'pause', photo: S.photo,
    audioOn: !!(sound.on && !sound.muted), audioUnlocked: !!sound.unlocked, muted: !!sound.muted,
    canvas: S.world && S.world.renderer ? { w: S.world.renderer.domElement.width, h: S.world.renderer.domElement.height } : { w: 0, h: 0 },
    playerPos: S.playerPos ? { x: +S.playerPos.x.toFixed(2), y: +S.playerPos.y.toFixed(2), z: +S.playerPos.z.toFixed(2) } : null,
    camera: S.camera ? { x: +S.camera.position.x.toFixed(2), y: +S.camera.position.y.toFixed(2), z: +S.camera.position.z.toFixed(2), fov: +S.camera.fov.toFixed(1) } : null,
    hintHidden: S.hintHidden,
    character: S.character,
    trait: S.trait ? { id: S.trait.id, name: S.trait.name, en: S.trait.en, desc: S.trait.desc, awaken: S.trait.awaken, mods: Object.assign({}, S.trait.mods) } : null,
    ultra: isUltra(S.character), defaultCharacter: DEFAULT_CHARACTER,
    maxJumps: S.maxJumps || 2, comboCap: S.comboCap || 8,
    burst: { t: +(S.burstT || 0).toFixed(2), dur: +(S.burstDur || 0).toFixed(2), cut: !!(S.cutT > 0), cutKind: S.cutKind || '', scoreMul: S.burstScore || 1 },
    cutT: +(S.cutT || 0).toFixed(2),
    dashCD: +(S.dashCD || 0).toFixed(2), dashT: +(S.dashT || 0).toFixed(2), actT: +(S.actT || 0).toFixed(2), actKind: S.actKind || '', actCD: +(S.actCD || 0).toFixed(2), poseT: +(S.poseT || 0).toFixed(2),
    moves: MOVE_GROUPS.reduce((n, g) => n + g.moves.length, 0),
    awakenOpen: !!($('awaken') && $('awaken').classList.contains('show')),
    voice: S.voice.current ? Object.assign({}, S.voice.current) : null,
    coop: {
      online: !!(netClient && netClient.online()),
      status: S.net.status,
      code: S.net.code || null,
      you: S.net.you ? { id: S.net.you.id, name: S.net.you.name, color: S.net.you.color, char: S.net.you.char || 'tihu' } : null,
      players: S.net.players.size,
      stats: Object.assign({}, S.net.stats),
      lobbyOpen: !!S.net.open,
      charPanelOpen: !!S.charOpen,
      ghostCount: S.ghosts ? S.ghosts.getCount() : 0,
      ghostVisible: S.ghosts && (!S.ghosts.group || S.ghosts.group.visible) ? S.ghosts.getVisibleCount() : 0,
      error: S.net.error || null
    },
    sectors: SECTORS.map((s) => s.name)
  };
}
function defineHooks() {
  try {
    window.__OMEGA_DEBUG__ = { S };
    Object.defineProperty(window, '__OMEGA__', { get: snapshot, configurable: true });
    window.__OMEGA_TEST__ = {
      skipAct1() { triggerSkip('test'); },
      skipPV() { skipPV(); },
      startPVNow() {
        if (S.mode === 'act1' || S.mode === 'void') {
          if (!S.readyPromise) startPreload();
          Promise.resolve(S.readyPromise).then(() => {
            if (!S.ready) return;
            iframeCleanup();
            startPV();
          });
        }
      },
      startGame() {
        if (S.mode === 'act1' || S.mode === 'void') {
          if (!S.readyPromise) startPreload();
          Promise.resolve(S.readyPromise).then(() => {
            if (!S.ready) return;
            iframeCleanup();
            startPV();
            setTimeout(endPV, 400);
          });
        } else if (S.mode === 'pv') endPV();
      },
      setPaused(v) { if (v) setPaused(true); else setPaused(false); },
      resume() { setPaused(false); },
      pause() { setPaused(true); },
      togglePOV() { togglePOV(); },
      toggleBeauty() { toggleBeauty(); },
      setGlanceOrbit(o) { S.glanceOverride = (o == null || !Number.isFinite(Number(o))) ? null : clamp(Number(o), -1, 1); },
      setCameraMode(m) {
        applyCameraMode(m, { silent: true });
      },
      teleport(s, lat = 0, speed) {
        if (!S.bike || !S.course) return;
        s = clamp(Number(s) || 0, 5, LENGTH - 15);
        S.bike.s = s; S.bike.lat = clamp(Number(lat) || 0, -3.5, 3.5); S.bike.latVel = 0;
        if (speed != null) S.bike.speed = Number(speed);
        S.nextGate = nextArrIndex(S.course.gates, s + 0.5);
        S.nextOrb = nextArrIndex(S.course.orbs, s + 0.5);
        S.nextRing = nextArrIndex(S.course.rings || [], s + 0.5);
        resetAir(S.air); resetWallState(S.wall); S.jumpPrev = false;
        try { if (S.world && S.world.resetRings) S.world.resetRings(); } catch (e) {}
        S.sector = S.course.sectorAt(s);
        try {
          S.world.setSector(S.sector, true);
          if (S.celestial) S.celestial.setSector(S.sector);
          if (S.rider) S.rider.setSector(S.sector);
        } catch (e) {}
        S.camSnap = true;
        applyRiderTransform();
        updateHud(true);
      },
      setSpeed(v) { if (S.bike) S.bike.speed = Number(v) || 0; },
      setBoost(v) { if (S.bike) S.bike.boost = clamp(Number(v) || 0, 0, 1); },
      jump(superJump = false) {
        if (S.mode !== 'play' || !S.bike || S.air.active) return false;
        return beginJump({ jump: true, throttle: superJump ? 1 : 0 });
      },
      doubleJump() {
        if (S.mode !== 'play' || !S.air || !S.air.active) return false;
        return airJump(S.air, S.bike.speed, false, S.maxJumps || 2);
      },
      slam() {
        if (S.mode !== 'play' || !S.air || !S.air.active) return false;
        return startSlam(S.air);
      },
      triggerBurst() { return startBurst(); },
      setBurstEnergy(v) { if (S.bike) S.bike.boost = clamp(Number(v) || 0, 0, 1); },
      dash(dir = 1) { return doDash(dir > 0 ? 1 : -1); },
      act() { return doAct(); },
      signature() { return doSignature(); },
      setCharacter(id) { const c = applyCharacter(id, { feed: false }); return c ? c.id : null; },
      trait() { return S.trait ? Object.assign({}, S.trait) : null; },
      setAirPose(o = {}) {
        if (!S.air) return;
        S.air.active = true; S.air.y = Math.max(0, Number(o.y) || 0); S.air.vy = Number(o.vy) || 0;
        S.air.t = Number(o.t) || 0; S.air.spin = Number(o.spin) || 0; S.air.flip = Number(o.flip) || 0;
        S.air.jumps = Number(o.jumps) || 2; S.air.slam = !!o.slam; S.air.glideT = 0; S.air.gliding = false;
      },
      land() { if (S.air && S.air.active) { S.air.y = 0; S.air.vy = -1; stepAir(S.air, null, 0.001); } finishAir(); },
      rings() { return (S.course && S.course.rings ? S.course.rings : []).map((r) => Object.assign({}, r)); },
      openChangelog() { openChangelog(); },
      closeChangelog() { closeChangelog(); },
      setSector(i) {
        if (!S.course) return;
        S.sector = clamp(Number(i) || 0, 0, SECTORS.length - 1);
        try {
          S.world.setSector(S.sector, false);
          if (S.celestial) S.celestial.setSector(S.sector);
          if (S.rider) S.rider.setSector(S.sector);
        } catch (e) {}
        updateHud(true);
      },
      setQuality(q) { applyQuality(['auto', 'ultra', 'high', 'balanced', 'eco', 'lite'].includes(q) ? q : 'auto'); },
      setPhoto(v) { if (v) setPhoto(true); else setPhoto(false); },
      photo(v) { if (v) setPhoto(true); else setPhoto(false); },
      pvSeek(t) {
        if (S.mode === 'pv') { S.pvStart = performance.now() - Number(t) * 1000; S.pvT = Number(t); }
      },
      endPV() { endPV(); },
      restart() { restartRun(false); },
      forceLap() { if (S.bike) S.bike.s = LENGTH - 3; },
      openLobby() { openNetLobby(); },
      closeLobby() { closeNetLobby(); },
      coopOpen() { openNetLobby(); },
      coopClose() { closeNetLobby(); },
      coopConnect(code, name, autoStart = false) {
        if (name) {
          S.net.name = saveStarName(String(name));
          const ni = $('netName'); if (ni) ni.value = S.net.name;
        }
        if (!S.net.open) openNetLobby();
        return connectCoop(code, !!autoStart);
      },
      coopLeave() { leaveCoop(); },
      coopEmote(id) { sendCoopEmote(id); },
      coopStart() { startCoopRide(); },
      coopSnapshot() {
        return {
          status: S.net.status, code: S.net.code, you: S.net.you, lobbyOpen: S.net.open,
          players: Array.from(S.net.players.values()).map((p) => ({ id: p.id, name: p.name, color: p.color, char: p.char, s: p.s, score: p.score, lap: p.lap })),
          stats: Object.assign({}, S.net.stats), log: S.net.log.slice(),
          ghosts: S.ghosts ? { count: S.ghosts.getCount(), visible: S.ghosts.getVisibleCount() } : null
        };
      },
      openChar() { openCharPanel(); },
      closeChar() { closeCharPanel(true); },
      openUltra() { openUltraPanel(); },
      closeUltra() { closeUltraPanel(true); },
      loadUltra(id) { return loadUltraPlus(id); },
      unloadUltra() { unloadUltraPlus(false); },
      ultraState() { return { loaded: !!S.ultraLoaded, char: S.ultraChar || '', busy: !!S.ultraBusy, open: !!S.ultraOpen, mod: !!(S.ultraMod && S.ultraMod.ready), status: S.ultraStatus || '', count: S.ultraMod && S.ultraMod.count || 0, stats: S.ultraMod && S.ultraMod.stats ? S.ultraMod.stats() : null }; },
      THREE() { return THREE; },
      setCharacter(id) { return applyCharacter(id, { feed: false }); },
      character() { return S.character; },
      voice(event, opts) { return maybeVoice(String(event || 'start'), Object.assign({ force: true }, opts || {})); },
      hideVoice() { hideVoice(true); },
      gateQuality() {
        if (S.mode !== 'play' || !S.course) return;
        const g = S.course.gates[Math.min(S.nextGate, S.course.gates.length - 1)];
        if (g) { S.bike.s = Math.max(S.bike.s, g.s - 1.5); S.bike.lat = g.lat; S.camSnap = true; }
      },
      snapshot() { return snapshot(); }
    };
  } catch (e) {}
}

function startPreload() {
  if (S.preloadStarted) return S.readyPromise;
  S.preloadStarted = true;
  S.readyPromise = initAct2().then(() => {
    S.ready = true;
    document.body.classList.add('is-omega-ready');
    refreshButtons();
    if (S.pendingSkip && S.mode === 'act1') {
      S.pendingSkip = false;
      setTimeout(() => { try { triggerSkip('pending'); } catch (e) {} }, 90);
    }
    return true;
  }).catch((e) => {
    S.ready = false; S.readyError = e && e.message ? e.message : String(e);
    try { console.warn('[OMEGA] act2 init failed:', e); } catch (x) {}
    const skip = $('btnSkipAct1'); if (skip) { skip.style.display = 'none'; }
    return false;
  });
  return S.readyPromise;
}
function boot() {
  initNet();
  setupUI();
  setupAct1();
  setMode('act1');
  defineHooks();
  refreshButtons();
  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('pointerdown', onPointerDown, { capture: true, passive: true });
  // Per-button pointerup / lostpointercapture already clear their own touch state.
  // (v3.0, Codex review) Do NOT clear all touches on any global pointerup: releasing
  // JUMP or BOOST must not cancel a held STEER / FLIP / GLIDE in a multi-touch combo.
  window.addEventListener('blur', clearKeys);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clearKeys(); if (S.mode === 'play') setPaused(true); } });
  window.addEventListener('resize', () => { resizeAll(); });
  // let Act I start cleanly, then preload the 3D world while the limit ring is running
  setTimeout(startPreload, 6800);
  lastFrame = performance.now();
  requestAnimationFrame(frame);
}
boot();
