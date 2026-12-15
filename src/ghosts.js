/* OMEGA / 虚空骑迹 — 3D 联机幽灵骑手（星影骑手）(owner: ghosts-3d)
 *
 * createGhosts({ THREE, world, track[, now] }) -> {
 *   group, upsert(player), remove(id), updateRide(ride), update(dt, t, state),
 *   emote(id, emoteId), clear(), getCount(), getVisibleCount(), has(id),
 *   getDebug(id), attachCamera(cam), dispose()
 * }
 *
 * 设计目标
 *   - 轻盈发光的“星影骑手”：细 torus 双轮 + 奶油色半透明小身体/圆头 + 玩家色围巾、
 *     星尾、光环、星尘 + 玩家色中文姓名 Sprite（运行时 CanvasTexture，billboard）。
 *   - 每个 ghost 5 个常驻 draw call（身体 / 后轮 / 前轮 / 玩家色 spirit / 姓名），
 *     emote 时 +1 个图标 Sprite；星尘轨迹与光晕各由 1 个全局 Points 池承担。
 *     7 个 ghost 总增量：7×5 + 2 = 37 calls（全部同时 emote 时 44）；< 50。
 *   - 所有 geometry 共享（3 个），材质每个玩家一套（玩家色/淡出），姓名贴图按玩家缓存。
 *   - 不写 shadow、不读写 main 的状态、不依赖 world/rider/celestial 的内部实现。
 *   - 镜海 Reflector 会把整个 scene 再画一遍（第二遍虚拟相机）；若检测到 Reflector，
 *     本模块自动把 ghost 放到 layer 1 并给 world.camera 打开 layer 1，使主相机可见、
 *     镜面反射跳过 ghost（否则 7 个 ghost 会占 ~74 calls，超出 <50 预算）。
 *     若之后替换了 world.camera，请调用 ghosts.attachCamera(newCam)。
 *     无 Reflector 的 mock scene 不启用 layer 隔离，保持默认 layer 0。
 *
 * 集成（main.js）
 *   1) S.ghosts = createGhosts({ THREE, world: S.world, track: S.track });
 *      // 内部已把 group 加进 world.scene；world.scene 不存在时请自行 scene.add(group)。
 *   2) welcome/join -> upsert(player)；leave -> remove(id)；
 *      ride 消息（10Hz）-> updateRide({ id, s, lat, speed, lean, boosting, score, combo, lap, sector })；
 *      emote 消息 -> emote(from.id, id)；断线/重开/清房 -> clear()。
 *   3) 每帧在 rider.update 之后（world.render 之前）：
 *      S.ghosts.update(dt, S.worldTime, st);   // st = makeState(...)，读取 bike.s / playerPos
 *      本模块只读 st，不修改任何 main 字段。
 *   4) 进入 photo/PV 等不想显示幽灵时可直接 S.ghosts.group.visible = false（可选）。
 *      暂停时 dt=0 即可冻结动画/小跳；网络超时仍按真实时间（performance.now）计算。
 *   5) 销毁：S.ghosts.dispose()。
 *
 * 位置/姿态：脚点 = track.point(s, lat, 0)（用 track.frame 一次求出，与 point 等价）；
 *   rotation.set(-pitch, heading, -lean, 'YXZ')，与 main.applyRiderTransform 一致；
 *   局部 +Z 前 / +X 右 / +Y 上；轮胎半径 0.34，轴心 y=0.34、z=±0.52。
 * 平滑：10Hz 包 -> 位置以 speed 外推（≤0.45s）+ 短阻尼收敛；lat 以包间速度外推 + 阻尼；
 *   s 的环绕按 track.sMax 取最短增量，过 2400→0 与世界 wrap 同步。
 * 可见性：>10s 无更新（7s 起淡出）隐藏；离本地 >~100m 前 / >~42m 后 / 欧氏 >~150m 淡出隐藏。
 * 数量：最多 7 个远端；已满时仅当最旧 ghost 已超时（>10s）才替换，否则 upsert 返回 false。
 * getCount() 返回已登记的 ghost 数（含暂时淡出/隐藏的）；getVisibleCount() 返回当前可见数。
 */

import { buildGhostGeometries } from './ghosts-geometry.js';
import {
  EMOTE_IDS,
  hashString,
  sanitizeName,
  parsePlayerColor,
  createGlowTexture,
  createNameTexture,
  createEmoteTextures
} from './ghosts-labels.js';

const MAX_GHOSTS = 7;
const WHEEL_R = 0.34;
const DEFAULT_SMAX = 2400;

// stale / distance envelope (seconds / metres)
const EXTRAP_WINDOW = 0.45;
const LAT_EXTRAP_WINDOW = 0.32;
const STALE_FADE_START = 7.0;
const STALE_FADE_END = 10.0;
const AHEAD_FADE_START = 100;
const AHEAD_FADE_END = 150;
const BEHIND_FADE_START = 42;
const BEHIND_FADE_END = 70;
// Riders just behind the local rider sit at/behind the chase camera; their name
// sprites project huge at the near plane, so hide them before they pass the lens.
const BEHIND_NEAR_HIDE = 2.6;
const BEHIND_NEAR_FADE = 0.7;
const EUCLID_FADE_START = 150;
const EUCLID_FADE_END = 190;

// label / emote sizing (world metres, distance-compensated so names stay readable)
const LABEL_BASE_H = 0.48;
const LABEL_DIST_REF = 9.0;
const LABEL_DIST_MIN = 0.62;
const LABEL_DIST_MAX = 2.4;
const LABEL_FADE_START = 48;
const LABEL_FADE_END = 70;
const EMOTE_BASE_SIZE = 0.62;
const EMOTE_DIST_REF = 9.0;
const EMOTE_DIST_MIN = 0.78;
const EMOTE_DIST_MAX = 2.4;
const EMOTE_DURATION = 1.35;
const EMOTE_HOP = { go: 0.46, nice: 0.36, wait: 0.18, boost: 0.52, love: 0.42, help: 0.30 };
const EMOTE_BURST = {
  go: { count: 18, up: 1.15, fwd: 1.0, radial: 0.75 },
  nice: { count: 20, up: 1.25, fwd: 0.15, radial: 1.0 },
  wait: { count: 10, up: 0.55, fwd: 0.0, radial: 0.5 },
  boost: { count: 24, up: 1.55, fwd: 0.9, radial: 0.9 },
  love: { count: 22, up: 1.35, fwd: 0.1, radial: 1.0 },
  help: { count: 16, up: 1.0, fwd: 0.0, radial: 0.8 }
};

// particle pools (in world space, single draw call each)
const TRAIL_PER = 14;
const BURST_PER = 24;
const AURA_PER = 2;

const TAU = Math.PI * 2;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
const rand01 = (x) => {
  const s = Math.sin(x * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const SPIRIT_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uBoost;
  uniform float uPulse;
  attribute float aMix;
  attribute float aAlpha;
  attribute float aStar;
  varying float vMix;
  varying float vAlpha;
  varying float vStar;
  varying float vHalo;
  varying float vSeed;

  void main() {
    vec3 p = position;

    // flowing scarf / star tail: wave grows toward the trailing tip (z < -0.55)
    float wave = smoothstep(-0.55, -1.65, p.z);
    float amp = (0.085 + 0.055 * uBoost) * wave;
    p.x += sin(uTime * 3.0 + p.z * 2.3 + 0.4) * amp + sin(uTime * 1.7 + p.z * 1.15) * amp * 0.5;
    p.y += sin(uTime * 3.8 + p.z * 2.8 + 1.1) * amp * 0.85 + uBoost * 0.10 * wave;

    // halo ring above the head (near-vertical, turned 35° around Y): breathe + pulse
    float halo = smoothstep(1.77, 1.84, position.y);
    if (halo > 0.0) {
      vec2 c = vec2(0.0, 2.06);
      vec2 d = p.xy - c;
      float s = 1.0 + halo * (0.05 + 0.18 * uPulse + 0.035 * sin(uTime * 2.2));
      p.xy = c + d * s;
      p.z -= halo * (0.02 + 0.05 * uPulse);
    }

    vMix = aMix;
    vAlpha = aAlpha;
    vStar = aStar;
    vHalo = halo;
    vSeed = p.z * 7.0 + p.x * 5.0 + p.y * 3.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const SPIRIT_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uWarm;
  uniform float uTime;
  uniform float uBoost;
  uniform float uPulse;
  uniform float uFade;
  varying float vMix;
  varying float vAlpha;
  varying float vStar;
  varying float vHalo;
  varying float vSeed;

  void main() {
    vec3 col = mix(uColor, uWarm, vMix);
    float tw = 1.0 + vStar * (0.55 * sin(uTime * 6.0 + vSeed) + 0.35 * sin(uTime * 9.7 + vSeed * 2.3));
    col *= (1.15 + 0.55 * uBoost + 0.40 * uPulse) * (1.0 + 0.30 * vHalo) * tw;
    float a = clamp(vAlpha * uFade * (0.82 + 0.16 * uBoost + 0.22 * uPulse + 0.08 * vHalo), 0.0, 1.0);
    gl_FragColor = vec4(col, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createGhosts(ctx) {
  const C = ctx || {};
  const THREE = C.THREE;
  if (!THREE) throw new Error('createGhosts(ctx): ctx.THREE is required');
  const track = C.track;
  if (!track || typeof track.frame !== 'function') throw new Error('createGhosts(ctx): ctx.track.frame is required');
  const world = C.world || {};
  const scene = world.scene && typeof world.scene.add === 'function' ? world.scene : null;
  let camera = world.camera || null;
  const now = typeof C.now === 'function'
    ? C.now
    : () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
  const sMax = Number.isFinite(track.sMax) && track.sMax > 0 ? track.sMax : DEFAULT_SMAX;

  /* Reflection / layer isolation:
   * world.js uses three's Reflector for the mirror void sea, which renders the whole
   * scene a second time from a virtual camera (default layer 0 only). Rendering seven
   * ghosts twice would cost ~74 calls (budget < 50). When a Reflector is present we put
   * every ghost object on layer 1 and enable layer 1 on world.camera: the main camera
   * still draws the ghosts, while the mirror pass skips them (additive light spirits
   * do not need a mirror image). Falls back to layer 0 on worlds without a Reflector. */
  let reflectorDetected = false;
  if (scene && typeof scene.traverse === 'function') {
    scene.traverse((o) => {
      if (reflectorDetected || !o) return;
      if (o.name === 'void-sea' || o.isReflector === true) reflectorDetected = true;
      else if (typeof o.getRenderTarget === 'function' && o.material && o.material.uniforms && o.material.uniforms.tDiffuse) reflectorDetected = true;
    });
  }
  const GHOST_LAYER = 1;
  let layerIsolation = !!(reflectorDetected && camera && camera.layers && typeof camera.layers.enable === 'function');
  if (layerIsolation) camera.layers.enable(GHOST_LAYER);
  const setGhostLayers = (obj) => {
    if (!layerIsolation || !obj || typeof obj.traverse !== 'function') return;
    obj.traverse((o) => {
      if (o.layers && typeof o.layers.set === 'function') o.layers.set(GHOST_LAYER);
    });
  };

  /* ================================================================ */
  /* shared assets                                                     */
  /* ================================================================ */
  const geos = buildGhostGeometries(THREE);
  const glowTex = createGlowTexture(THREE);
  const emoteTex = createEmoteTextures(THREE);
  const WARM = new THREE.Color(0xffe9c0);
  const WHITE = new THREE.Color(0xffffff);

  /* ================================================================ */
  /* root group + particle pools                                       */
  /* ================================================================ */
  const group = new THREE.Group();
  group.name = 'GHOST_RIDERS';
  group.userData = { maxGhosts: MAX_GHOSTS };
  if (scene) scene.add(group);

  const TRAIL_TOTAL = TRAIL_PER * MAX_GHOSTS;
  const BURST_TOTAL = BURST_PER * MAX_GHOSTS;
  const MOTE_TOTAL = TRAIL_TOTAL + BURST_TOTAL;
  const AURA_TOTAL = AURA_PER * MAX_GHOSTS;

  function makePoints(total, size, opacity, name, renderOrder) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(total * 3);
    const col = new Float32Array(total * 3);
    const posAttr = new THREE.BufferAttribute(pos, 3);
    const colAttr = new THREE.BufferAttribute(col, 3);
    if (posAttr.setUsage) posAttr.setUsage(THREE.DynamicDrawUsage);
    if (colAttr.setUsage) colAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', posAttr);
    geo.setAttribute('color', colAttr);
    const mat = new THREE.PointsMaterial({
      map: glowTex,
      color: 0xffffff,
      size,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      toneMapped: false,
      fog: false
    });
    const pts = new THREE.Points(geo, mat);
    pts.name = name;
    pts.frustumCulled = false;
    pts.renderOrder = renderOrder;
    pts.visible = false;
    group.add(pts);
    return { pts, geo, mat, pos, col, posAttr, colAttr };
  }

  const trail = makePoints(MOTE_TOTAL, 0.115, 0.95, 'ghostTrail', 6);
  const aura = makePoints(AURA_TOTAL, 1.15, 0.55, 'ghostAura', 2);
  setGhostLayers(group);

  /* ================================================================ */
  /* roster + scratch objects                                          */
  /* ================================================================ */
  /** @type {Map<string, any>} */
  const byId = new Map();
  /** @type {any[]} */
  const list = [];
  /** @type {(any|null)[]} */
  const slots = new Array(MAX_GHOSTS).fill(null);

  const _frame = {};
  const _surf = {};
  const _v = new THREE.Vector3();
  const _v2 = new THREE.Vector3();
  const _v3 = new THREE.Vector3();

  let disposed = false;
  let simT = 0;
  let animT = 0;

  const EMPTY_STATE = {};

  function wrapS(s) {
    const r = s % sMax;
    return r < 0 ? r + sMax : r;
  }
  function wrapDelta(d) {
    let x = d % sMax;
    if (x > sMax * 0.5) x -= sMax;
    else if (x < -sMax * 0.5) x += sMax;
    return x;
  }

  /* ================================================================ */
  /* per-ghost materials                                               */
  /* ================================================================ */
  function makeBodyMaterial() {
    return new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.42,
      metalness: 0.0,
      clearcoat: 0.5,
      clearcoatRoughness: 0.32,
      sheen: 0.5,
      sheenRoughness: 0.58,
      sheenColor: new THREE.Color(0xffe6c0),
      envMapIntensity: 0.72,
      emissive: 0x33210f,
      emissiveIntensity: 0.5,
      transparent: true,
      opacity: 0.86,
      depthWrite: true
    });
  }

  function makeWheelMaterial(color) {
    return new THREE.MeshStandardMaterial({
      color: color.clone().multiplyScalar(0.45),
      emissive: color.clone(),
      emissiveIntensity: 0.72,
      roughness: 0.4,
      metalness: 0.35,
      envMapIntensity: 0.8,
      transparent: true,
      opacity: 0.95,
      depthWrite: true
    });
  }

  function makeSpiritMaterial(color) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: color.clone() },
        uWarm: { value: WARM.clone() },
        uPulse: { value: 0 },
        uBoost: { value: 0 },
        uFade: { value: 0 }
      },
      vertexShader: SPIRIT_VERT,
      fragmentShader: SPIRIT_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      toneMapped: true,
      fog: false
    });
  }

  /* ================================================================ */
  /* identity (name / colour)                                          */
  /* ================================================================ */
  function refreshLabel(g) {
    const tex = createNameTexture(THREE, g.name, g.color, g.colorCss);
    if (g.nameTex) g.nameTex.dispose();
    g.nameTex = tex.texture;
    g.labelAspect = tex.aspect;
    g.nameMat.map = g.nameTex;
    g.nameMat.needsUpdate = true;
  }

  function applyColor(g, rawColor) {
    const info = parsePlayerColor(THREE, rawColor, g.id);
    g.color.copy(info.color);
    g.colorCss = info.css;
    g.colorLight.copy(info.color).lerp(WHITE, 0.34);
    g.wheelMat.color.copy(g.color).multiplyScalar(0.55);
    g.wheelMat.emissive.copy(g.color);
    g.spiritMat.uniforms.uColor.value.copy(g.color);
    g.emoteMat.color.copy(g.colorLight);
  }

  function updateIdentity(g, player) {
    let dirtyLabel = false;

    if (player.name !== undefined && player.name !== null) {
      const nextName = sanitizeName(player.name);
      if (nextName !== g.name) {
        g.name = nextName;
        dirtyLabel = true;
      }
    }
    if (player.color !== undefined && player.color !== null) {
      const info = parsePlayerColor(THREE, player.color, g.id);
      if (info.css !== g.colorCss || info.color.getHexString() !== g.color.getHexString()) {
        applyColor(g, player.color);
        dirtyLabel = true;
      }
    }
    if (dirtyLabel) refreshLabel(g);
  }

  /* ================================================================ */
  /* ghost creation                                                    */
  /* ================================================================ */
  function createGhost(player) {
    const id = String(player.id);
    let slot = -1;
    for (let i = 0; i < MAX_GHOSTS; i++) {
      if (!slots[i]) { slot = i; break; }
    }
    if (slot < 0) return null;

    const colorInfo = parsePlayerColor(THREE, player.color, id);
    const name = sanitizeName(player.name);
    const seed = (hashString(id) % 997) / 997;

    const root = new THREE.Group();
    root.name = 'ghost:' + id;
    root.userData.ghostId = id;
    root.rotation.order = 'YXZ';

    const rig = new THREE.Group();
    rig.name = 'ghostRig';
    root.add(rig);

    const bodyMat = makeBodyMaterial();
    const wheelMat = makeWheelMaterial(colorInfo.color);
    const spiritMat = makeSpiritMaterial(colorInfo.color);

    const body = new THREE.Mesh(geos.body, bodyMat);
    body.name = 'ghostBody';
    body.renderOrder = 4;
    body.castShadow = false;
    body.receiveShadow = false;
    rig.add(body);

    const wheelRear = new THREE.Mesh(geos.wheel, wheelMat);
    wheelRear.name = 'ghostWheelRear';
    wheelRear.position.set(0, 0.34, -0.52);
    wheelRear.renderOrder = 3;
    wheelRear.castShadow = false;
    root.add(wheelRear);

    const wheelFront = new THREE.Mesh(geos.wheel, wheelMat);
    wheelFront.name = 'ghostWheelFront';
    wheelFront.position.set(0, 0.34, 0.52);
    wheelFront.renderOrder = 3;
    wheelFront.castShadow = false;
    root.add(wheelFront);

    const spirit = new THREE.Mesh(geos.spirit, spiritMat);
    spirit.name = 'ghostSpirit';
    spirit.renderOrder = 5;
    spirit.castShadow = false;
    rig.add(spirit);

    // name label (billboard sprite, cached texture per player)
    const nameMat = new THREE.SpriteMaterial({
      map: null,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      fog: false,
      color: 0xffffff
    });
    const nameSprite = new THREE.Sprite(nameMat);
    nameSprite.name = 'ghostName';
    nameSprite.position.set(0, 2.46, 0);
    nameSprite.renderOrder = 20;
    root.add(nameSprite);

    // emote icon (hidden unless an emote is playing; shares the 6 global icon textures)
    const emoteMat = new THREE.SpriteMaterial({
      map: emoteTex.nice,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      fog: false,
      color: colorInfo.color.clone().lerp(WHITE, 0.34)
    });
    const emoteSprite = new THREE.Sprite(emoteMat);
    emoteSprite.name = 'ghostEmote';
    emoteSprite.position.set(0, 3.22, 0);
    emoteSprite.renderOrder = 21;
    emoteSprite.visible = false;
    root.add(emoteSprite);

    root.visible = false;
    group.add(root);
    setGhostLayers(root);

    const g = {
      id, name, slot, seed,
      color: colorInfo.color.clone(),
      colorCss: colorInfo.css,
      colorLight: colorInfo.color.clone().lerp(WHITE, 0.34),
      root, rig,
      body, wheelRear, wheelFront, spirit, nameSprite, emoteSprite,
      bodyMat, wheelMat, spiritMat, nameMat, emoteMat,
      nameTex: null, labelAspect: 4,
      // motion
      hasPos: false,
      s: 0, lat: 0,
      targetS: 0, targetLat: 0,
      packetContS: 0, lastRawS: 0, lastRawLat: 0,
      latVel: 0,
      speed: 0, targetSpeed: 0,
      lean: 0, targetLean: 0,
      boosting: false, boostBlend: 0,
      wheelAngle: 0,
      // network bookkeeping
      lastPacketWall: now(),
      // visibility
      fade: 0, dist: 14,
      // gameplay mirror (stored for debug; visuals keep the player colour across sectors)
      score: 0, combo: 1, lap: 1, sector: 0,
      // emote
      emote: { id: '', age: 0, active: false, hop: 0, pulse: 0, iconScale: 0 },
      // world-space emote stardust burst
      bPos: new Float32Array(BURST_PER * 3),
      bVel: new Float32Array(BURST_PER * 3),
      bAge: new Float32Array(BURST_PER),
      bLife: new Float32Array(BURST_PER),
      // world position cache (debug / burst origin)
      posX: 0, posY: 0, posZ: 0
    };
    g.bLife.fill(-1);

    refreshLabel(g);
    emoteMat.color.copy(g.colorLight);

    byId.set(id, g);
    list.push(g);
    slots[slot] = g;
    clearSlotParticles(slot);
    return g;
  }

  /* ================================================================ */
  /* packet ingestion                                                  */
  /* ================================================================ */
  function applyPacket(g, src, initial) {
    const t = now();
    const dtPkt = (t - g.lastPacketWall) / 1000;
    let snapped = false;

    if (Number.isFinite(src.s)) {
      let rawS = src.s;
      if (rawS < 0) rawS = 0;
      else if (rawS >= sMax) rawS = wrapS(rawS);

      if (initial || !g.hasPos) {
        g.packetContS = rawS;
        g.targetS = rawS;
        g.s = rawS;
        g.lastRawS = rawS;
        g.hasPos = true;
        snapped = true;
      } else {
        let d = rawS - g.lastRawS;
        if (d > sMax * 0.5) d -= sMax;
        else if (d < -sMax * 0.5) d += sMax;
        g.lastRawS = rawS;
        g.packetContS += d;
        g.targetS = g.packetContS;
        if (Math.abs(d) > 75) {
          // teleport / reset / huge gap -> snap instead of sliding across the bridge
          g.s = g.targetS;
          snapped = true;
        }
      }
    }

    if (Number.isFinite(src.lat)) {
      const latRaw = clamp(src.lat, -4.8, 4.8);
      if (snapped || !g.hasPos) {
        g.lat = latRaw;
        g.targetLat = latRaw;
        g.lastRawLat = latRaw;
        g.latVel = 0;
      } else {
        if (dtPkt > 0.02 && dtPkt < 0.6) {
          const inst = clamp((latRaw - g.lastRawLat) / dtPkt, -9.5, 9.5);
          g.latVel = g.latVel * 0.35 + inst * 0.65;
        } else {
          g.latVel *= 0.5;
        }
        g.lastRawLat = latRaw;
        g.targetLat = latRaw;
      }
    }

    if (Number.isFinite(src.speed)) {
      const sp = clamp(src.speed, 0, 70);
      g.targetSpeed = sp;
      if (initial || !g.hasPos) g.speed = sp;
    }
    if (Number.isFinite(src.lean)) {
      const ln = clamp(src.lean, -0.6, 0.6);
      g.targetLean = ln;
      if (initial) g.lean = ln;
    }
    if (src.boosting !== undefined) {
      g.boosting = !!src.boosting;
      if (initial) g.boostBlend = g.boosting ? 1 : 0;
    }
    if (Number.isFinite(src.score)) g.score = src.score;
    if (Number.isFinite(src.combo)) g.combo = clamp(src.combo, 1, 8);
    if (Number.isFinite(src.lap)) g.lap = clamp(src.lap, 1, 999);
    if (Number.isFinite(src.sector)) g.sector = clamp(src.sector | 0, 0, 3);
    // any packet refreshes liveness (even stat-only / lat-only updates)
    g.lastPacketWall = t;
  }

  /* ================================================================ */
  /* public: roster API                                                */
  /* ================================================================ */
  function upsert(player) {
    if (disposed || !player || player.id === undefined || player.id === null) return false;
    const id = String(player.id);
    if (!id) return false;
    let g = byId.get(id);
    if (g) {
      updateIdentity(g, player);
      applyPacket(g, player, false);
      return true;
    }
    if (list.length >= MAX_GHOSTS) {
      // roster full: only a timed-out ghost may be replaced; otherwise reject
      let oldest = null;
      for (let i = 0; i < list.length; i++) {
        if (!oldest || list[i].lastPacketWall < oldest.lastPacketWall) oldest = list[i];
      }
      if (oldest && now() - oldest.lastPacketWall > STALE_FADE_END * 1000) {
        removeGhost(oldest);
      } else {
        return false;
      }
    }
    g = createGhost(player);
    if (!g) return false;
    applyPacket(g, player, true);
    return true;
  }

  function removeGhost(g) {
    if (!g || g.dead) return;
    g.dead = true;
    byId.delete(g.id);
    const li = list.indexOf(g);
    if (li >= 0) list.splice(li, 1);
    if (g.slot >= 0 && g.slot < MAX_GHOSTS) {
      if (slots[g.slot] === g) slots[g.slot] = null;
      clearSlotParticles(g.slot);
    }
    if (g.root.parent) g.root.parent.remove(g.root);
    // dispose per-ghost resources (shared geometry / glow / emote icons stay alive)
    if (g.nameTex) { g.nameTex.dispose(); g.nameTex = null; }
    if (g.nameMat) g.nameMat.dispose();
    if (g.emoteMat) g.emoteMat.dispose();
    if (g.bodyMat) g.bodyMat.dispose();
    if (g.wheelMat) g.wheelMat.dispose();
    if (g.spiritMat) g.spiritMat.dispose();
    if (typeof g.root.clear === 'function') g.root.clear();
  }

  function remove(id) {
    if (disposed || id === undefined || id === null) return false;
    const g = byId.get(String(id));
    if (!g) return false;
    removeGhost(g);
    return true;
  }

  function clear() {
    if (disposed) return;
    for (let i = list.length - 1; i >= 0; i--) removeGhost(list[i]);
    for (let i = 0; i < MAX_GHOSTS; i++) clearSlotParticles(i);
    trail.pts.visible = false;
    aura.pts.visible = false;
  }

  function updateRide(ride) {
    if (disposed || !ride || ride.id === undefined || ride.id === null) return false;
    const g = byId.get(String(ride.id));
    if (!g) return false;
    applyPacket(g, ride, false);
    return true;
  }

  function emote(id, emoteId) {
    if (disposed || id === undefined || id === null) return false;
    const g = byId.get(String(id));
    if (!g) return false;
    if (EMOTE_IDS.indexOf(emoteId) < 0) return false;
    const em = g.emote;
    em.id = emoteId;
    em.age = 0;
    em.active = true;
    em.hop = 0;
    em.pulse = 1;
    em.iconScale = 0;
    g.emoteSprite.material.map = emoteTex[emoteId];
    g.emoteSprite.material.needsUpdate = true;
    g.emoteSprite.visible = g.root.visible;
    spawnBurst(g, emoteId);
    return true;
  }

  /* ================================================================ */
  /* particle helpers                                                  */
  /* ================================================================ */
  function clearSlotParticles(slot) {
    if (slot < 0 || slot >= MAX_GHOSTS) return;
    // zero trail + aura colours (additive black == invisible)
    const tb = slot * TRAIL_PER;
    for (let i = 0; i < TRAIL_PER; i++) {
      const o = (tb + i) * 3;
      trail.col[o] = 0; trail.col[o + 1] = 0; trail.col[o + 2] = 0;
    }
    const ab = slot * AURA_PER;
    for (let i = 0; i < AURA_PER; i++) {
      const o = (ab + i) * 3;
      aura.col[o] = 0; aura.col[o + 1] = 0; aura.col[o + 2] = 0;
    }
    const bb = TRAIL_TOTAL + slot * BURST_PER;
    for (let i = 0; i < BURST_PER; i++) {
      const o = (bb + i) * 3;
      trail.col[o] = 0; trail.col[o + 1] = 0; trail.col[o + 2] = 0;
    }
    trail.colAttr.needsUpdate = true;
    aura.colAttr.needsUpdate = true;
  }

  function spawnBurst(g, emoteId) {
    const cfg = EMOTE_BURST[emoteId] || EMOTE_BURST.nice;
    if (!g.hasPos) return;
    // chest origin in world space
    _v.set(0, 1.16 + g.rig.position.y, 0.02).applyQuaternion(g.root.quaternion);
    const ox = g.posX + _v.x;
    const oy = g.posY + _v.y;
    const oz = g.posZ + _v.z;
    // forward direction (local +Z)
    _v2.set(0, 0, 1).applyQuaternion(g.root.quaternion);
    const fx = _v2.x, fz = _v2.z;
    for (let i = 0; i < BURST_PER; i++) {
      const o = i * 3;
      if (i >= cfg.count) {
        g.bLife[i] = -1;
        g.bAge[i] = 0;
        continue;
      }
      const r1 = rand01(g.seed * 97.3 + i * 13.7 + 1.1);
      const r2 = rand01(g.seed * 51.7 + i * 7.9 + 3.3);
      const r3 = rand01(g.seed * 33.1 + i * 3.1 + 5.7);
      const r4 = rand01(g.seed * 71.9 + i * 5.3 + 9.2);
      const ang = r1 * TAU;
      const rad = (0.25 + r2 * 0.9) * cfg.radial;
      const up = (0.55 + r3 * 1.35) * cfg.up;
      const fwd = (0.2 + r4 * 0.9) * cfg.fwd;
      g.bPos[o] = ox + Math.cos(ang) * 0.16;
      g.bPos[o + 1] = oy + (r4 - 0.3) * 0.28;
      g.bPos[o + 2] = oz + Math.sin(ang) * 0.16;
      g.bVel[o] = Math.cos(ang) * rad + fx * fwd;
      g.bVel[o + 1] = up;
      g.bVel[o + 2] = Math.sin(ang) * rad + fz * fwd;
      g.bAge[i] = 0;
      g.bLife[i] = 0.5 + r4 * 0.55;
    }
  }

  /* ================================================================ */
  /* update: motion / pose / fade / emote                              */
  /* ================================================================ */
  function update(dt, t, state) {
    if (disposed) return;
    const d = Number.isFinite(dt) ? clamp(dt, 0, 0.1) : 0.016;
    simT += d;
    animT = Number.isFinite(t) ? t : simT;

    const st = state || EMPTY_STATE;
    const bike = st.bike;
    const localS = bike && Number.isFinite(bike.s) ? bike.s : NaN;
    const localPos = st.playerPos && Number.isFinite(st.playerPos.x) ? st.playerPos : null;
    const camPos = camera && camera.position && Number.isFinite(camera.position.x) ? camera.position : null;
    const nowMs = now();
    let anyVisible = false;
    const kSpeed = 1 - Math.exp(-d * 8);
    const kSpeedStale = 1 - Math.exp(-d * 3);
    const kS = 1 - Math.exp(-d * 14);
    const kLat = 1 - Math.exp(-d * 11);
    const kLean = 1 - Math.exp(-d * 9);
    const kBoost = 1 - Math.exp(-d * 6);
    const kFadeIn = 1 - Math.exp(-d * 5.5);
    const kFadeOut = 1 - Math.exp(-d * 14);

    for (let i = 0; i < list.length; i++) {
      const g = list[i];
      const em = g.emote;
      const age = Math.max(0, (nowMs - g.lastPacketWall) / 1000);

      if (g.hasPos) {
        // ---- smoothing / extrapolation ----
        const fresh = age <= EXTRAP_WINDOW;
        const desiredSpeed = age <= 0.6 ? g.targetSpeed : 0;
        g.speed += (desiredSpeed - g.speed) * (fresh ? kSpeed : kSpeedStale);
        if (g.speed < 0.001) g.speed = 0;

        const adv = fresh ? g.speed * d : 0;
        g.targetS += adv;
        g.s += adv + (g.targetS - g.s) * kS;

        if (age <= LAT_EXTRAP_WINDOW) g.targetLat = clamp(g.targetLat + g.latVel * d, -4.8, 4.8);
        g.lat += (g.targetLat - g.lat) * kLat;
        g.lean += (g.targetLean - g.lean) * kLean;
        g.boostBlend += ((g.boosting ? 1 : 0) - g.boostBlend) * kBoost;
        g.wheelAngle += (g.speed / WHEEL_R) * d;

        // ---- place on the star bridge / star-tunnel wall (v2.1 surface mapping) ----
        const sp = wrapS(g.s);
        const sf = (typeof track.surface === 'function' ? track.surface(sp, g.lat, _surf) : null);
        let fx, fy, fz, gPitch, gHeading, gBank;
        if (sf) {
          fx = sf.p.x; fy = sf.p.y; fz = sf.p.z;
          gPitch = sf.f.pitch; gHeading = sf.f.heading; gBank = sf.bank || 0;
        } else {
          track.frame(sp, _frame);
          fx = _frame.p.x + _frame.R.x * g.lat;
          fy = _frame.p.y;
          fz = _frame.p.z + _frame.R.z * g.lat;
          gPitch = _frame.pitch; gHeading = _frame.heading; gBank = 0;
        }
        g.posX = fx; g.posY = fy; g.posZ = fz;
        g.root.position.set(fx, fy, fz);
        g.root.rotation.set(-gPitch, gHeading, gBank - g.lean, 'YXZ');

        // ---- visibility envelope ----
        let fadeT = 1;
        if (age > STALE_FADE_START) fadeT *= clamp01(1 - (age - STALE_FADE_START) / (STALE_FADE_END - STALE_FADE_START));
        if (Number.isFinite(localS)) {
          const ds = wrapDelta(g.s - localS);
          if (ds > AHEAD_FADE_START) fadeT *= clamp01(1 - (ds - AHEAD_FADE_START) / (AHEAD_FADE_END - AHEAD_FADE_START));
          else if (ds < -BEHIND_NEAR_HIDE) fadeT = 0;
          else if (ds < -BEHIND_NEAR_FADE) fadeT *= clamp01(1 - (-BEHIND_NEAR_FADE - ds) / (BEHIND_NEAR_HIDE - BEHIND_NEAR_FADE));
          else if (ds < -BEHIND_FADE_START) fadeT *= clamp01(1 - (-BEHIND_FADE_START - ds) / (BEHIND_FADE_END - BEHIND_FADE_START));
        }
        let camDist = 14;
        if (camPos) {
          const dx = fx - camPos.x, dy = fy - camPos.y, dz = fz - camPos.z;
          camDist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        } else if (localPos) {
          const dx = fx - localPos.x, dy = fy - localPos.y, dz = fz - localPos.z;
          camDist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        }
        g.dist = camDist;
        if (localPos) {
          const dx = fx - localPos.x, dy = fy - localPos.y, dz = fz - localPos.z;
          const ed = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (ed > EUCLID_FADE_START) fadeT *= clamp01(1 - (ed - EUCLID_FADE_START) / (EUCLID_FADE_END - EUCLID_FADE_START));
        }
        if (age >= STALE_FADE_END) fadeT = 0;
        fadeT = clamp01(fadeT);
        g.fade += (fadeT - g.fade) * (fadeT > g.fade ? kFadeIn : kFadeOut);
        if (g.fade < 0.012) g.fade = 0;
      } else {
        g.fade = 0;
        g.root.visible = false;
        g.nameSprite.visible = false;
        g.emoteSprite.visible = false;
      }

      g.root.visible = g.hasPos && g.fade > 0.012;
      if (!g.root.visible) {
        // keep timers moving so a returning packet / emote behaves; zero trail below
        if (em.active) {
          em.age += d;
          if (em.age >= EMOTE_DURATION) {
            em.active = false; em.hop = 0; em.pulse = 0; em.iconScale = 0;
            em.id = '';
          }
        }
        continue;
      }
      anyVisible = true;

      // ---- emote state ----
      if (em.active) {
        em.age += d;
        if (em.age >= EMOTE_DURATION) {
          em.active = false;
          em.hop = 0;
          em.pulse = 0;
          em.iconScale = 0;
          em.id = '';
        } else {
          const hopT = clamp01(em.age / 0.52);
          em.hop = hopT < 1 ? Math.sin(hopT * Math.PI) * (EMOTE_HOP[em.id] || 0.36) : 0;
          em.pulse = Math.max(0, Math.sin(clamp01(em.age / 0.88) * Math.PI));
          const pop = easeOutBack(clamp01(em.age / 0.18));
          const out = clamp01((EMOTE_DURATION - em.age) / 0.32);
          em.iconScale = (0.56 + 0.44 * pop) * Math.min(1, out);
          em.pulse = Math.max(0, em.pulse);
        }
      }

      const seed = g.seed;
      const tA = animT;
      const boost = g.boostBlend;
      const fade = g.fade;
      const bob = Math.sin(tA * 2.3 + seed * TAU) * 0.022 + Math.sin(tA * 4.7 + seed * 7.1) * 0.009;

      // ---- rig (body + spirit float above the grounded wheels; hop on emote) ----
      g.rig.position.y = bob + em.hop;
      g.rig.rotation.x = 0.045 * boost + 0.06 * em.hop;
      g.rig.rotation.z = Math.sin(tA * 1.7 + seed * 5.3) * 0.018 + g.lean * 0.10;

      // ---- wheels + wheel material ----
      g.wheelRear.rotation.x = g.wheelAngle;
      g.wheelFront.rotation.x = g.wheelAngle + 0.37;
      g.wheelMat.emissiveIntensity = 0.72 + 0.7 * boost + 0.25 * em.pulse;
      g.wheelMat.opacity = 0.95 * fade;

      // ---- body ----
      g.bodyMat.opacity = 0.86 * fade;

      // ---- spirit shader (scarf / tail / halo / light-bike) ----
      const su = g.spiritMat.uniforms;
      su.uTime.value = tA;
      su.uBoost.value = boost;
      su.uPulse.value = em.pulse;
      su.uFade.value = fade;

      // ---- name label: distance-compensated size, cached texture, player colour ----
      const dist = g.dist;
      const labelFactor = clamp(dist / LABEL_DIST_REF, LABEL_DIST_MIN, LABEL_DIST_MAX);
        const labelFade = clamp01(1 - (dist - LABEL_FADE_START) / (LABEL_FADE_END - LABEL_FADE_START)) * clamp01((dist - 1.6) / 1.4);
      const labVis = fade > 0.02 && labelFade > 0.01;
      g.nameSprite.visible = labVis;
      if (labVis) {
        const lh = LABEL_BASE_H * labelFactor;
        g.nameSprite.scale.set(lh * g.labelAspect, lh, 1);
        g.nameSprite.position.y = 2.46 + bob * 0.4 + em.hop * 0.85;
        g.nameMat.opacity = fade * labelFade * 0.96;
      }

      // ---- emote icon ----
      if (em.active) {
        const k = clamp01(em.age / EMOTE_DURATION);
        const eFactor = clamp(dist / EMOTE_DIST_REF, EMOTE_DIST_MIN, EMOTE_DIST_MAX);
        const es = EMOTE_BASE_SIZE * eFactor * em.iconScale;
        const alpha = fade * clamp01(em.age / 0.1) * clamp01((EMOTE_DURATION - em.age) / 0.3);
        g.emoteSprite.visible = alpha > 0.02 && es > 0.01;
        if (g.emoteSprite.visible) {
          g.emoteSprite.scale.set(es, es, 1);
          g.emoteSprite.position.set(0, 3.22 + bob * 0.3 + 0.22 * k, 0);
          g.emoteMat.opacity = alpha;
        }
      } else {
        g.emoteSprite.visible = false;
      }
    }

    /* ============================================================== */
    /* world-space particles: star trail / aura / emote stardust      */
    /* ============================================================== */
    const tcol = trail.col;
    const tpos = trail.pos;
    const acol = aura.col;
    const apos = aura.pos;

    for (let si = 0; si < list.length; si++) {
      const g = list[si];
      const slot = g.slot;
      const em = g.emote;
      const fade = g.root.visible ? g.fade : 0;
      const boost = g.boostBlend;
      const seed = g.seed;

      // trail: chain of glowing motes streaming off the scarf tail
      const tb = slot * TRAIL_PER;
      if (fade > 0.012 && g.hasPos) {
        const len = 1.75 + 0.95 * boost;
        const q = g.root.quaternion;
        for (let i = 0; i < TRAIL_PER; i++) {
          const u = i / (TRAIL_PER - 1);
          const lx = 0.10 - 0.18 * u + 0.30 * Math.sin(u * 3.4 + animT * 2.4 + seed * 6.0) * (0.25 + 0.75 * u);
          const ly = 1.44 + 0.12 * u + 0.10 * Math.sin(u * 4.4 + animT * 3.2 + seed * 5.0) * (0.4 + 0.6 * u) + 0.12 * boost * u;
          const lz = -0.90 - u * len;
          _v.set(lx, ly, lz).applyQuaternion(q);
          const o = (tb + i) * 3;
          tpos[o] = g.posX + _v.x;
          tpos[o + 1] = g.posY + _v.y + g.rig.position.y * (1 - 0.5 * u);
          tpos[o + 2] = g.posZ + _v.z;
          const tw = 0.78 + 0.22 * Math.sin(animT * 5.2 + i * 1.7 + seed * 11.0);
          const b = fade * (0.92 - 0.68 * u) * (1 + 0.45 * boost) * tw;
          tcol[o] = g.color.r * b;
          tcol[o + 1] = g.color.g * b;
          tcol[o + 2] = g.color.b * b;
        }
      } else {
        for (let i = 0; i < TRAIL_PER; i++) {
          const o = (tb + i) * 3;
          tcol[o] = 0; tcol[o + 1] = 0; tcol[o + 2] = 0;
        }
      }

      // aura: two big soft glows (chest + halo) so the ghost reads as luminous at chase distance
      const ab = slot * AURA_PER;
      if (fade > 0.012 && g.hasPos) {
        const q = g.root.quaternion;
        const ry = g.rig.position.y;
        for (let i = 0; i < AURA_PER; i++) {
          const ly = (i === 0 ? 1.16 : 2.06) + ry;
          const lz = i === 0 ? 0.02 : -0.02;
          _v.set(0, ly, lz).applyQuaternion(q);
          const o = (ab + i) * 3;
          apos[o] = g.posX + _v.x;
          apos[o + 1] = g.posY + _v.y;
          apos[o + 2] = g.posZ + _v.z;
          const base = i === 0 ? 0.42 : 0.30;
          const b = fade * (base + 0.22 * boost + 0.30 * em.pulse) * (0.86 + 0.14 * Math.sin(animT * 2.1 + seed * 6.0 + i * 1.3));
          acol[o] = g.color.r * b;
          acol[o + 1] = g.color.g * b;
          acol[o + 2] = g.color.b * b;
        }
      } else {
        for (let i = 0; i < AURA_PER; i++) {
          const o = (ab + i) * 3;
          acol[o] = 0; acol[o + 1] = 0; acol[o + 2] = 0;
        }
      }

      // emote stardust burst (world-space, simulated)
      const bb = TRAIL_TOTAL + slot * BURST_PER;
      if (fade > 0.012) {
        for (let i = 0; i < BURST_PER; i++) {
          const life = g.bLife[i];
          if (life < 0) continue;
          const o = (bb + i) * 3;
          const bo = i * 3;
          const ageB = g.bAge[i];
          if (ageB >= life) {
            g.bLife[i] = -1;
            tcol[o] = 0; tcol[o + 1] = 0; tcol[o + 2] = 0;
            continue;
          }
          const drag = 1 - Math.min(0.9, d * 1.7);
          g.bVel[bo] *= drag;
          g.bVel[bo + 2] *= drag;
          g.bVel[bo + 1] -= 1.15 * d;
          g.bPos[bo] += g.bVel[bo] * d;
          g.bPos[bo + 1] += g.bVel[bo + 1] * d;
          g.bPos[bo + 2] += g.bVel[bo + 2] * d;
          g.bAge[i] = ageB + d;
          const u = clamp01(ageB / life);
          const b = fade * Math.pow(1 - u, 1.35) * 1.55;
          tpos[o] = g.bPos[bo];
          tpos[o + 1] = g.bPos[bo + 1];
          tpos[o + 2] = g.bPos[bo + 2];
          tcol[o] = g.color.r * b;
          tcol[o + 1] = g.color.g * b;
          tcol[o + 2] = g.color.b * b;
        }
      } else {
        for (let i = 0; i < BURST_PER; i++) {
          g.bLife[i] = -1;
          const o = (bb + i) * 3;
          tcol[o] = 0; tcol[o + 1] = 0; tcol[o + 2] = 0;
        }
      }
    }

    // hiding the whole Points objects when nothing is visible saves 2 draw calls
    const hadVisible = trail.pts.visible;
    trail.pts.visible = anyVisible;
    aura.pts.visible = anyVisible;
    if (anyVisible || hadVisible) {
      trail.posAttr.needsUpdate = true;
      trail.colAttr.needsUpdate = true;
      aura.posAttr.needsUpdate = true;
      aura.colAttr.needsUpdate = true;
    }
  }

  /* ================================================================ */
  /* debug / reporting                                                 */
  /* ================================================================ */
  function has(id) {
    if (disposed || id === undefined || id === null) return false;
    return byId.has(String(id));
  }

  function getCount() {
    return disposed ? 0 : list.length;
  }

  function getVisibleCount() {
    if (disposed) return 0;
    let n = 0;
    for (let i = 0; i < list.length; i++) if (list[i].root.visible) n++;
    return n;
  }

  function getDebug(id) {
    if (disposed || id === undefined || id === null) return null;
    const g = byId.get(String(id));
    if (!g) return null;
    return {
      id: g.id,
      name: g.name,
      color: g.colorCss,
      slot: g.slot,
      hasPos: g.hasPos,
      s: +g.s.toFixed(3),
      lat: +g.lat.toFixed(3),
      targetS: +g.targetS.toFixed(3),
      targetLat: +g.targetLat.toFixed(3),
      speed: +g.speed.toFixed(3),
      lean: +g.lean.toFixed(3),
      boosting: g.boosting,
      boostBlend: +g.boostBlend.toFixed(3),
      fade: +g.fade.toFixed(3),
      visible: g.root.visible,
      staleSec: +((now() - g.lastPacketWall) / 1000).toFixed(3),
      dist: +g.dist.toFixed(2),
      emote: g.emote.active ? { id: g.emote.id, age: +g.emote.age.toFixed(3), hop: +g.emote.hop.toFixed(3), pulse: +g.emote.pulse.toFixed(3) } : null,
      score: g.score,
      combo: g.combo,
      lap: g.lap,
      sector: g.sector,
      labelAspect: +g.labelAspect.toFixed(3),
      labelVisible: g.nameSprite.visible,
      pos: { x: +g.posX.toFixed(3), y: +g.posY.toFixed(3), z: +g.posZ.toFixed(3) }
    };
  }

  /** Call only if world.camera is replaced after creation (enables the ghost layer). */
  function attachCamera(cam) {
    if (!cam || !cam.layers || typeof cam.layers.enable !== 'function') return false;
    camera = cam;
    if (layerIsolation) cam.layers.enable(GHOST_LAYER);
    return true;
  }

  /* ================================================================ */
  /* dispose                                                           */
  /* ================================================================ */
  function dispose() {
    if (disposed) return;
    clear();
    if (group.parent) group.parent.remove(group);
    geos.body.dispose();
    geos.wheel.dispose();
    geos.spirit.dispose();
    glowTex.dispose();
    for (const k in emoteTex) {
      if (emoteTex[k]) emoteTex[k].dispose();
    }
    trail.geo.dispose();
    trail.mat.dispose();
    aura.geo.dispose();
    aura.mat.dispose();
    byId.clear();
    disposed = true;
  }

  const api = {
    group,
    upsert,
    remove,
    updateRide,
    update,
    emote,
    clear,
    getCount,
    getVisibleCount,
    has,
    getDebug,
    attachCamera,
    dispose,
    // informational
    maxGhosts: MAX_GHOSTS,
    info: {
      maxGhosts: MAX_GHOSTS,
      drawCallsPerGhost: 5,
      emoteExtraDrawCalls: 1,
      globalParticleDrawCalls: 2,
      sharedGeometries: 3,
      trailParticles: TRAIL_TOTAL,
      burstParticles: BURST_TOTAL,
      auraParticles: AURA_TOTAL,
      reflectorDetected,
      reflectionIsolation: layerIsolation,
      ghostLayer: layerIsolation ? GHOST_LAYER : 0
    }
  };
  return api;
}

export default createGhosts;
