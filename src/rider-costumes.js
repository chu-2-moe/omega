/* OMEGA / 虚空骑迹 — chu-pet AI 娘骑行皮肤 (owner: rider-3d)
 *
 * createCostumeSystem(host) is called by rider.js. It keeps the tihu base rig
 * untouched and lazily builds / caches procedural costume groups for the other 12
 * characters. Everything is procedural geometry + runtime CanvasTexture; no external
 * assets. Each costume reuses the existing bike, body, arms, legs, IK, eyes and the
 * flowing scarf ribbon (recoloured per character).
 *
 * Roster (19): tihu, deepseek, minimax, minimax-m4, gemini, chatgpt,
 *              claude, claude-fish, claude-opus, copilot, grok, nvidia,
 *              doubao, ernie, glm, kimi, qwen, qwq, yuanbao
 */

export const CHARACTER_ROSTER = [
  { id: 'tihu', name: '醍醐', en: 'TIHU', accent: '#ffb45a', tag: '星芽小精灵 · 原版', kind: 'mascot', group: 'original' },
  { id: 'deepseek', name: '大肥鱼 · 小鲸', en: 'DeepSeek', accent: '#38bdf8', tag: '鲸鱼娘 · 蓝白女仆', kind: 'whale', group: 'cn' },
  { id: 'minimax', name: '海螺酱', en: 'MiniMax', accent: '#f472b6', tag: '水母卷发 · 虹彩海螺', kind: 'jelly', group: 'cn' },
  { id: 'minimax-m4', name: '海螺酱 M4', en: 'MiniMax M4', accent: '#ff6b5e', tag: '橙发 · 白贝雷帽 · 红风衣', kind: 'director', group: 'cn' },
  { id: 'gemini', name: 'Gemini酱', en: 'Gemini', accent: '#a855f7', tag: '异瞳猫猫 · 蓝紫发', kind: 'cat', group: 'global' },
  { id: 'chatgpt', name: 'GPT龙娘', en: 'ChatGPT', accent: '#a78bfa', tag: '珍珠白长发 · 白龙', kind: 'dragon', group: 'global' },
  { id: 'claude', name: 'Claude酱', en: 'Claude', accent: '#d97757', tag: '暖橙卷发 · 雏菊女仆 · 拉花拿铁', kind: 'maid', group: 'global' },
  { id: 'claude-fish', name: '克劳德鱼', en: 'Claude Fish', accent: '#fb923c', tag: '橙发鲸鳍耳 · 暖橙卫衣 · 圆鲸尾', kind: 'whale', group: 'global' },
  { id: 'claude-opus', name: 'Opus大小姐', en: 'Claude Opus', accent: '#ea580c', tag: '暖橙长发 · 花火卫衣 · 黑丝老爹鞋', kind: 'cool', group: 'global' },
  { id: 'copilot', name: 'Copilot酱', en: 'Copilot', accent: '#3b82f6', tag: '蓝粉橙流光双马尾 · 回形针发卡 · 小秘书', kind: 'secretary', group: 'global' },
  { id: 'grok', name: 'Grok酱', en: 'Grok', accent: '#facc15', tag: '金发双马尾 · 小恶魔 · 白手套', kind: 'devil', group: 'global' },
  { id: 'nvidia', name: 'CUDA娘', en: 'NVIDIA CUDA', accent: '#76b900', tag: '银发霓虹绿 · 黑皮衣 · 发光显卡', kind: 'gpu', group: 'global' },
  { id: 'doubao', name: '豆包酱', en: 'Doubao', accent: '#ef4444', tag: '棕短发 · 红围巾 · 小饭碗', kind: 'neighbor', group: 'cn' },
  { id: 'ernie', name: '文心酱', en: 'ERNIE', accent: '#3b82f6', tag: '墨蓝发 · 竹叶 · 毛笔', kind: 'ink', group: 'cn' },
  { id: 'glm', name: 'GLM酱', en: 'GLM', accent: '#60a5fa', tag: '黑发蓝挑染 · 狼耳 · 眼罩', kind: 'wolf', group: 'cn' },
  { id: 'kimi', name: 'Kimi酱', en: 'Kimi', accent: '#818cf8', tag: '银白长发 · 弯月三棱镜', kind: 'moon', group: 'cn' },
  { id: 'qwen', name: '千问酱', en: 'Qwen', accent: '#7c5cfc', tag: '紫蓝麻花辫 · 贝雷帽 · 折扇', kind: 'east', group: 'cn' },
  { id: 'qwq', name: 'QwQ酱', en: 'QwQ', accent: '#a78bfa', tag: '紫双丸子 · 问号呆毛 · 草稿板', kind: 'brain', group: 'cn' },
  { id: 'yuanbao', name: '元宝酱', en: 'Yuanbao', accent: '#10b981', tag: '薄荷绿 · 金元宝 · 太极发带', kind: 'lucky', group: 'cn' }
];

const ALIASES = {
  base: 'tihu', default: 'tihu', tihu: 'tihu',
  deepseek: 'deepseek', whale: 'deepseek', xiaojing: 'deepseek', '小鲸': 'deepseek', '大肥鱼': 'deepseek',
  minimax: 'minimax', hailuo: 'minimax', '海螺酱': 'minimax', shell: 'minimax',
  'minimax-m4': 'minimax-m4', minimaxm4: 'minimax-m4', m4: 'minimax-m4', minimax_m4: 'minimax-m4', 'minimax m4': 'minimax-m4',
  gemini: 'gemini', cat: 'gemini',
  chatgpt: 'chatgpt', gpt: 'chatgpt', 'gpt龙娘': 'chatgpt', dragon: 'chatgpt',
  claude: 'claude', 'claude酱': 'claude', '克劳德': 'claude', sonnet: 'claude', 'claude-sonnet': 'claude', anthropic: 'claude',
  'claude-fish': 'claude-fish', claudefish: 'claude-fish', 'claude鱼': 'claude-fish', '克劳德鱼': 'claude-fish', '克劳德鱼鱼': 'claude-fish', fish: 'claude-fish',
  'claude-opus': 'claude-opus', claudeopus: 'claude-opus', opus: 'claude-opus', 'opus大小姐': 'claude-opus', 'opus酱': 'claude-opus',
  copilot: 'copilot', 'copilot酱': 'copilot', clippy: 'copilot', 'github-copilot': 'copilot', 'github copilot': 'copilot', '微软小秘书': 'copilot',
  grok: 'grok', 'grok酱': 'grok', ani: 'grok', 'ani酱': 'grok', '小恶魔': 'grok',
  nvidia: 'nvidia', cuda: 'nvidia', 'cuda娘': 'nvidia', 'cuda酱': 'nvidia', 'nvidia cuda': 'nvidia', '英伟达': 'nvidia',
  doubao: 'doubao', '豆包': 'doubao',
  ernie: 'ernie', wenxin: 'ernie', '文心': 'ernie',
  glm: 'glm', wolf: 'glm',
  kimi: 'kimi', moon: 'kimi',
  qwen: 'qwen', qianwen: 'qwen', '千问': 'qwen',
  qwq: 'qwq',
  yuanbao: 'yuanbao', '元宝': 'yuanbao'
};

export function resolveCharacterId(id) {
  if (id == null) return null;
  const key = String(id).trim().toLowerCase();
  return ALIASES[key] || (CHARACTER_ROSTER.some((c) => c.id === key) ? key : null);
}

const TIHU_RIBBON = [0xf24a36, 0xf2663c, 0xf59444, 0xffc46e];

/* ------------------------------------------------------------------ */
/* runtime canvas textures                                             */
/* ------------------------------------------------------------------ */

function makePlaidTexture(THREE) {
  const s = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const g = cv.getContext('2d');
  g.fillStyle = '#55636b';
  g.fillRect(0, 0, s, s);
  // wide soft bands
  g.fillStyle = 'rgba(255,255,255,0.10)';
  for (let i = 0; i < s; i += 128) { g.fillRect(i, 0, 54, s); g.fillRect(0, i, s, 54); }
  // thin cream + teal lines
  for (let i = 0; i < s; i += 128) {
    g.fillStyle = '#dfe9ea';
    g.fillRect(i + 74, 0, 7, s); g.fillRect(0, i + 74, s, 7);
    g.fillStyle = '#8fc3c6';
    g.fillRect(i + 12, 0, 4, s); g.fillRect(0, i + 12, s, 4);
    g.fillRect(i + 96, 0, 4, s); g.fillRect(0, i + 96, s, 4);
    g.fillStyle = '#2e3a40';
    g.fillRect(i + 54, 0, 5, s); g.fillRect(0, i + 54, s, 5);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function makeYinYangTexture(THREE) {
  const s = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const g = cv.getContext('2d');
  const c = s / 2, R = s * 0.44;
  g.clearRect(0, 0, s, s);
  g.beginPath(); g.arc(c, c, R, 0, Math.PI * 2); g.fillStyle = '#2b6cff'; g.fill();
  g.beginPath();
  g.arc(c, c, R, -Math.PI / 2, Math.PI / 2, false);
  g.arc(c, c - R / 2, R / 2, Math.PI / 2, -Math.PI / 2, true);
  g.arc(c, c + R / 2, R / 2, Math.PI / 2, -Math.PI / 2, false);
  g.closePath(); g.fillStyle = '#ff5a4a'; g.fill();
  g.beginPath(); g.arc(c, c - R / 2, R * 0.135, 0, Math.PI * 2); g.fillStyle = '#2b6cff'; g.fill();
  g.beginPath(); g.arc(c, c + R / 2, R * 0.135, 0, Math.PI * 2); g.fillStyle = '#ff5a4a'; g.fill();
  g.beginPath(); g.arc(c, c, R, 0, Math.PI * 2); g.lineWidth = 14; g.strokeStyle = '#fff3df'; g.stroke();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/* ------------------------------------------------------------------ */
/* system                                                              */
/* ------------------------------------------------------------------ */

export function createCostumeSystem(host) {
  const THREE = host.THREE;
  const H = host.h;
  const P = host.parts;
  const M = host.mats;
  const TAU = Math.PI * 2;
  const BAKE = H.bake;

  /* ---------------- textures & shared materials ---------------- */
  const texPlaid = makePlaidTexture(THREE);
  const texYinYang = makeYinYangTexture(THREE);

  const matCache = new Map();
  function mat(hex, o = {}) {
    const key = `${hex}|${o.rough ?? 0.78}|${o.metal ?? 0}|${o.em ?? 0}|${o.side ?? 0}|${o.clear ?? 0}`;
    if (matCache.has(key)) return matCache.get(key);
    const m = new THREE.MeshPhysicalMaterial({
      color: hex,
      roughness: o.rough ?? 0.78,
      metalness: o.metal ?? 0,
      clearcoat: o.clear ?? 0,
      clearcoatRoughness: 0.32,
      emissive: o.em ? hex : 0x000000,
      emissiveIntensity: o.em ?? 0,
      side: o.side === 2 ? THREE.DoubleSide : THREE.FrontSide,
      envMapIntensity: 0.9
    });
    matCache.set(key, m);
    return m;
  }
  const matHair = new THREE.MeshPhysicalMaterial({
    vertexColors: true, color: 0xffffff, roughness: 0.40, metalness: 0.0,
    clearcoat: 0.42, clearcoatRoughness: 0.3, side: THREE.DoubleSide, envMapIntensity: 0.85
  });
  const matFabric = new THREE.MeshStandardMaterial({
    vertexColors: true, color: 0xffffff, roughness: 0.84, metalness: 0.0, side: THREE.DoubleSide, envMapIntensity: 0.7
  });
  const matWhite = mat(0xfff8f2, { rough: 0.72 });
  const matDark = mat(0x1b1d28, { rough: 0.55 });
  const matGold = M.gold;
  const matCream = M.cream;
  const matPink = mat(0xff9ab0, { rough: 0.6, clear: 0.2 });
  const matPlaid = new THREE.MeshStandardMaterial({ map: texPlaid, roughness: 0.86, metalness: 0.02, side: THREE.DoubleSide, envMapIntensity: 0.6 });
  const matYinYang = new THREE.MeshStandardMaterial({ map: texYinYang, roughness: 0.5, metalness: 0.1, side: THREE.DoubleSide });
  const matPearl = new THREE.MeshPhysicalMaterial({
    color: 0xfff4fb, roughness: 0.16, metalness: 0.28, clearcoat: 1.0, clearcoatRoughness: 0.08,
    iridescence: 1.0, iridescenceIOR: 1.35, iridescenceThicknessRange: [140, 420], envMapIntensity: 1.35
  });
  const matSilver = mat(0xdfe6f5, { rough: 0.24, metal: 0.9, clear: 0.3 });
  const matIvory = mat(0xfff2e2, { rough: 0.35, clear: 0.4 });

  /* ---------------- iris (colored anime eyes; children of the eye groups) ---------------- */
  const irisMatCache = new Map();
  function irisMat(hex) {
    if (irisMatCache.has(hex)) return irisMatCache.get(hex);
    const m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.16, metalness: 0.05, emissive: hex, emissiveIntensity: 0.38, envMapIntensity: 1.0 });
    irisMatCache.set(hex, m);
    return m;
  }
  const iris = { L: null, R: null };
  {
    const buildIris = (eye, side) => {
      const g = new THREE.Group();
      g.name = 'iris' + side;
      const im = irisMat(0xffffff);
      const ball = new THREE.Mesh(BAKE(new THREE.SphereGeometry(0.0335, 18, 14), 0, 0, 0.0305, 0, 0, 0, 0.93, 1.14, 0.30), im);
      const pupil = new THREE.Mesh(BAKE(new THREE.SphereGeometry(0.0135, 14, 10), 0, 0, 0.0368, 0, 0, 0, 0.9, 1.16, 0.34), M.ink);
      g.add(ball, pupil);
      g.visible = false;
      eye.add(g);
      return { group: g, mat: im };
    };
    iris.L = buildIris(host.eyeL, 'L');
    iris.R = buildIris(host.eyeR, 'R');
  }

  /* ---------------- geometry kit ---------------- */
  const G = {
    sph(r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, ws = 16, hs = 12) {
      return BAKE(new THREE.SphereGeometry(r, ws, hs), x, y, z, rx, ry, rz, sx, sy, sz);
    },
    cap(r, len, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
      return BAKE(new THREE.CapsuleGeometry(r, Math.max(0.001, len), 6, 12), x, y, z, rx, ry, rz, sx, sy, sz);
    },
    box(w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
      return BAKE(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
    },
    cone(r, h, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, seg = 10) {
      return BAKE(new THREE.ConeGeometry(r, h, seg), x, y, z, rx, ry, rz, sx, sy, sz);
    },
    cyl(r, h, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, seg = 20, open = false) {
      return BAKE(new THREE.CylinderGeometry(r, r, h, seg, 1, open), x, y, z, rx, ry, rz, sx, sy, sz);
    },
    tor(R, tube, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, arc = TAU, radial = 8, tubular = 28) {
      return BAKE(new THREE.TorusGeometry(R, tube, radial, tubular, arc), x, y, z, rx, ry, rz, sx, sy, sz);
    },
    tube(pts, r, seg = 16, rad = 8) {
      return H.tube(pts, r, seg, rad, false);
    },
    star(pts, ro, ri, d) { return H.star(pts, ro, ri, d); },
    leaf(len, w, th) { return H.leaf(len, w, th); },
    disc(r, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 24) {
      return BAKE(new THREE.CircleGeometry(r, seg), x, y, z, rx, ry, rz);
    }
  };

  /* ---------------- vertex-colour helpers ---------------- */
  function paintGrad(geo, colors, yHi, yLo) {
    const pos = geo.attributes.position;
    const n = pos.count;
    const arr = new Float32Array(n * 3);
    const cs = colors.map((h) => new THREE.Color(h));
    const span = (yHi - yLo) || 1;
    for (let i = 0; i < n; i++) {
      let t = (yHi - pos.getY(i)) / span;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const f = t * (cs.length - 1);
      const k = Math.min(cs.length - 2, Math.floor(f));
      const fr = f - k;
      const a = cs[k], b = cs[k + 1];
      arr[i * 3] = a.r + (b.r - a.r) * fr;
      arr[i * 3 + 1] = a.g + (b.g - a.g) * fr;
      arr[i * 3 + 2] = a.b + (b.b - a.b) * fr;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return geo;
  }
  function paintFlat(geo, hex) {
    const n = geo.attributes.position.count;
    const arr = new Float32Array(n * 3);
    const c = new THREE.Color(hex);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return geo;
  }
  function mergeColored(geos) {
    const flat = [];
    for (const g of geos) { if (!g) continue; flat.push(g.index ? g.toNonIndexed() : g); }
    let count = 0;
    for (const g of flat) count += g.attributes.position.count;
    const pos = new Float32Array(count * 3);
    const nor = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    let o = 0;
    for (const g of flat) {
      pos.set(g.attributes.position.array, o * 3);
      nor.set(g.attributes.normal.array, o * 3);
      if (g.attributes.color) col.set(g.attributes.color.array, o * 3);
      o += g.attributes.position.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return out;
  }

  /* ---------------- build context ---------------- */
  let objs = [];
  let anims = [];
  let curTick = null;
  let headG = null, bodyG = null, lowerG = null;
  const externalParents = new Set();
  {
    for (const s of ['R', 'L']) {
      const arm = P.arms[s], leg = P.legs[s];
      if (arm) { externalParents.add(arm.fore); externalParents.add(arm.upper); externalParents.add(arm.hand); }
      if (leg) { externalParents.add(leg.shin); externalParents.add(leg.thigh); externalParents.add(leg.shoe); }
    }
  }
  const dynamicTargets = {
    torso: [P.torsoMesh],
    armUpper: [P.arms.R.upper, P.arms.L.upper],
    armFore: [P.arms.R.fore, P.arms.L.fore],
    hand: [P.arms.R.hand, P.arms.L.hand],
    thigh: [P.legs.R.thigh, P.legs.L.thigh],
    shin: [P.legs.R.shin, P.legs.L.shin],
    shoeUpper: [P.legs.R.shoeUpper, P.legs.L.shoeUpper],
    shoeSole: [P.legs.R.shoeSole, P.legs.L.shoeSole],
    shoeAccent: [P.legs.R.shoeAccent, P.legs.L.shoeAccent],
    collar: [P.collarCoral]
  };
  const originals = {};
  for (const k of Object.keys(dynamicTargets)) originals[k] = dynamicTargets[k].map((m) => m.material);

  function begin() {
    objs = [];
    anims = [];
    curTick = null;
    headG = new THREE.Group();
    headG.name = 'charHead';
    host.headGroup.add(headG);
    objs.push(headG);
    bodyG = new THREE.Group();
    bodyG.name = 'charBody';
    host.torsoGroup.add(bodyG);
    objs.push(bodyG);
    lowerG = new THREE.Group();
    lowerG.name = 'charLower';
    lowerG.position.set(0, -0.10, 0.0);
    lowerG.rotation.x = -0.42;
    host.torsoGroup.add(lowerG);
    objs.push(lowerG);
  }
  function mk(parent, geo, material, name) {
    const m = new THREE.Mesh(geo, material);
    if (name) m.name = name;
    parent.add(m);
    if (externalParents.has(parent)) objs.push(m);
    return m;
  }
  function grp(parent, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, name) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.set(rx, ry, rz);
    if (name) g.name = name;
    parent.add(g);
    if (externalParents.has(parent)) objs.push(g);
    return g;
  }
  function part(parent, geos, material, name) {
    return mk(parent, H.merge(geos), material, name);
  }
  function col(parent, list, material, name) {
    return mk(parent, mergeColored(list), material || matHair, name);
  }
  function tubes(parent, paths, r, material, seg = 16, rad = 8) {
    const geos = paths.map((pts) => G.tube(pts, r, seg, rad));
    return part(parent, geos, material);
  }
  function sway(obj, o = {}) {
    anims.push({
      obj,
      bx: obj.rotation.x, by: obj.rotation.y, bz: obj.rotation.z,
      px: obj.position.x, py: obj.position.y, pz: obj.position.z,
      rx: o.rx || 0, fx: o.fx || 2.0, phx: o.phx || 0,
      ry: o.ry || 0, fy: o.fy || 1.8, phy: o.phy || 0,
      rz: o.rz || 0, fz: o.fz || 2.2, phz: o.phz || 0,
      dy: o.dy || 0, fdy: o.fdy || 2.4, phdy: o.phdy || 0,
      dx: o.dx || 0, fdx: o.fdx || 2.0, phdx: o.phdx || 0,
      steerY: o.steerY || 0, steerZ: o.steerZ || 0, speedGain: o.speedGain ?? 1, boostGain: o.boostGain ?? 0.4
    });
    return obj;
  }

  /* ---------------- shared builders ---------------- */
  function hair(o) {
    const list = [];
    const yHi = o.yHi ?? 0.33, yLo = o.yLo ?? -0.5;
    const p = (g) => { paintGrad(g, o.cols, yHi, yLo); list.push(g); return g; };
    const raw = (g) => { list.push(g); return g; };
    const r = 0.291, sx = o.capSx ?? 1.055, sy = o.capSy ?? 1.0, sz = o.capSz ?? 1.055;
    const cx = o.capX ?? 0, cy = o.capY ?? 0.028, cz = o.capZ ?? -0.028;
    const open = o.faceOpen ?? 0.78;
    {
      const top = new THREE.SphereGeometry(r, 30, 22, 0, TAU, 0, 1.04);
      BAKE(top, cx, cy, cz, 0, 0, 0, sx, sy, sz); p(top);
      const side = new THREE.SphereGeometry(r, 30, 22, Math.PI * 0.5 + open, TAU - open * 2, 0.8, 1.42);
      BAKE(side, cx, cy, cz, 0, 0, 0, sx, sy, sz); p(side);
    }
    if (o.bangs) {
      const b = o.bangs;
      const n = b.n ?? 7, len = b.len ?? 0.14, spread = b.spread ?? 0.27, br = b.r ?? 0.038;
      for (let i = 0; i < n; i++) {
        const t = n === 1 ? 0.5 : i / (n - 1);
        const x = (t - 0.5) * 2 * spread;
        const sd = Math.sign(x) || 1;
        const tipY = 0.165 - len * (0.35 + 0.65 * Math.cos((t - 0.5) * Math.PI));
        const zTip = 0.246 - Math.abs(x) * 0.13;
        const rr = br * (0.80 + 0.32 * Math.cos((t - 0.5) * Math.PI));
        const pts = [
          [x * 0.55, 0.245, 0.105],
          [x * 0.84, 0.212, 0.18],
          [x * 0.97, 0.165, 0.222],
          [x * 1.04, 0.105, zTip],
          [x * 1.08 + sd * 0.012, tipY + 0.035, zTip - 0.012],
          [x * 1.10 + sd * 0.022, tipY, zTip - 0.03]
        ];
        p(G.tube(pts, rr, 14, 8));
        p(G.sph(rr * 0.92, x * 1.10 + sd * 0.022, tipY, zTip - 0.03, 0.88, 1.2, 0.72, 10, 8));
      }
    }
    if (o.side) {
      const s = o.side;
      const sx0 = (s.x ?? 0.262) + 0.046, sz0 = (s.z ?? 0.085) - 0.085, sl = s.len ?? 0.28, sr = (s.r ?? 0.052) * 0.76;
      for (const sd of [1, -1]) {
        const pts = [
          [sd * (sx0 - 0.03), s.y ?? 0.10, sz0 - 0.02],
          [sd * sx0, 0.0, sz0 + 0.02],
          [sd * (sx0 + 0.025), -sl * 0.55, sz0 + 0.015],
          [sd * (sx0 + 0.01), -sl, sz0 - 0.015]
        ];
        p(G.tube(pts, sr, 16, 8));
        p(G.sph(sr * 0.95, sd * (sx0 + 0.01), -sl, sz0 - 0.015));
      }
    }
    if (o.back) {
      const bk = o.back;
      const n = bk.count ?? 5, len = bk.len ?? 0.48, spread = bk.spread ?? 0.22, z0 = bk.z ?? -0.16, wavy = bk.wavy ?? 0.05, rr = bk.r ?? 0.06;
      for (let i = 0; i < n; i++) {
        const t = n === 1 ? 0.5 : i / (n - 1);
        const x0 = (t - 0.5) * 2 * spread;
        const ph = i * 1.7;
        const pts = [
          [x0 * 0.62, 0.07, z0 + 0.04],
          [x0, -0.05, z0],
          [x0 * 1.1 + Math.sin(ph) * wavy, -len * 0.42, z0 - 0.02],
          [x0 * 1.2 + Math.sin(ph + 1.2) * wavy, -len * 0.72, z0 - 0.03],
          [x0 * 1.15 + Math.sin(ph + 2.4) * wavy, -len, z0 - 0.01]
        ];
        p(G.tube(pts, rr * (0.86 + 0.24 * Math.cos((t - 0.5) * Math.PI)), 18, 8));
        p(G.sph(rr * 0.9, x0 * 1.15 + Math.sin(ph + 2.4) * wavy, -len, z0 - 0.01));
      }
    }
    if (o.extras) o.extras(p, raw, G);
    if (list.length) col(headG, list, matHair, 'charHair');
  }

  function curlLock(p, x, y, z, len, r, side = 1, cols = null, yHi = 0.32, yLo = -0.5) {
    x += side * 0.05;
    z -= 0.125;
    len *= 0.80;
    r *= 0.76;
    const pts = [
      [x, y, z],
      [x + side * 0.05, y - len * 0.3, z + 0.02],
      [x + side * 0.078, y - len * 0.62, z + 0.008],
      [x + side * 0.042, y - len * 0.9, z - 0.008],
      [x - side * 0.008, y - len * 0.99, z - 0.008]
    ];
    const g = G.tube(pts, r, 16, 8);
    if (cols) paintGrad(g, cols, yHi, yLo);
    p(g);
    const tip = G.sph(r * 0.92, x - side * 0.008, y - len * 0.99, z - 0.008);
    if (cols) paintGrad(tip, cols, yHi, yLo);
    p(tip);
  }

  function bowGeos(x, y, z, s = 1, rot = [0, 0, 0]) {
    const L = [];
    for (const sd of [1, -1]) {
      L.push(G.sph(0.055 * s, sd * 0.062 * s, 0.01 * s, 0, 1.15, 0.72, 0.42, 0, 0, sd * 0.35, 14, 10));
    }
    L.push(G.sph(0.028 * s, 0, 0, 0.012 * s, 0.9, 0.9, 0.8, 12, 10));
    L.push(G.cap(0.015 * s, 0.07 * s, -0.028 * s, -0.075 * s, 0.005, 0.2, 0, 0.42, 1, 1, 0.6));
    L.push(G.cap(0.015 * s, 0.07 * s, 0.028 * s, -0.075 * s, 0.005, 0.2, 0, -0.42, 1, 1, 0.6));
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0] || 0, rot[1] || 0, rot[2] || 0, 'XYZ')),
      new THREE.Vector3(1, 1, 1)
    );
    for (const g of L) g.applyMatrix4(m);
    return L;
  }

  function addCuffs(cuffMat, trimMat, y = 0.105, r = 0.072, h = 0.10) {
    for (const s of ['R', 'L']) {
      const fore = P.arms[s].fore;
      const geos = [G.cyl(r, h, 0, y, 0, 0, 0, 0, 1, 1, 1, 18)];
      mk(fore, H.merge(geos), cuffMat);
      if (trimMat) mk(fore, G.tor(r * 0.96, 0.011, 0, y + h * 0.48, 0, Math.PI / 2, 0, 0, 1, 1, 1, TAU, 6, 20), trimMat);
    }
  }
  function addSocks(sockMat, stripeMat, r = 0.070, y = 0.155, h = 0.17) {
    for (const s of ['R', 'L']) {
      const shin = P.legs[s].shin;
      mk(shin, G.cyl(r, h, 0, y, 0, 0, 0, 0, 1, 1, 1, 18), sockMat);
      if (stripeMat) mk(shin, G.cyl(r + 0.003, 0.022, 0, y + h * 0.30, 0, 0, 0, 0, 1, 1, 1, 18), stripeMat);
      if (stripeMat) mk(shin, G.cyl(r + 0.003, 0.012, 0, y + h * 0.16, 0, 0, 0, 0, 1, 1, 1, 18), stripeMat);
    }
  }

  // skirt: layers in lowerG (waist at y=0, hanging down)
  function skirtLayer(o) {
    const h = o.h ?? 0.24;
    const geo = new THREE.CylinderGeometry(o.rBot ?? 0.26, o.rTop ?? 0.17, h, 30, 1, true);
    BAKE(geo, 0, (o.y ?? 0) - h / 2, o.z ?? 0, 0, 0, 0, 1, 1, o.sq ?? 0.95);
    mk(lowerG, geo, o.mat);
    if (o.lace) {
      const t = new THREE.TorusGeometry((o.rBot ?? 0.26) * 0.985, o.tube ?? 0.022, 8, 32);
      BAKE(t, 0, (o.y ?? 0) - h + 0.012, o.z ?? 0, Math.PI / 2, 0, 0, 1, 1, o.sq ?? 0.95);
      mk(lowerG, t, o.laceMat || matWhite);
    }
  }
  function frillRing(y, r, tube = 0.02, m = matWhite, sq = 0.95) {
    mk(lowerG, BAKE(new THREE.TorusGeometry(r, tube, 8, 32), 0, y, 0, Math.PI / 2, 0, 0, 1, 1, sq), m);
  }
  function apronPanel(o) {
    // white apron / front panel on the skirt
    const w = o.w ?? 0.15, h = o.h ?? 0.24, y = o.y ?? -0.16, z = o.z ?? 0.23;
    const g = G.cap(w * 0.42, h - w * 0.84, 0, y, z, 0.08, 0, 0, 1.0, 1.0, 0.35);
    part(lowerG, [g], o.mat || matWhite);
    if (o.lace !== false) {
      mk(lowerG, BAKE(new THREE.TorusGeometry(w * 0.44, 0.014, 6, 20), 0, y - h * 0.46, z + 0.005, Math.PI / 2 - 0.08, 0, 0, 1, 1, 0.5), o.laceMat || matWhite);
    }
  }
  function chestBow(colorMat, x = 0, y = 0.155, z = 0.185, s = 0.95) {
    part(bodyG, bowGeos(x, y, z, s, [0.1, 0, 0]), colorMat);
  }
  function neckRibbon(colorMat, y = 0.205, r = 0.105) {
    mk(bodyG, BAKE(new THREE.TorusGeometry(r, 0.022, 8, 26), 0, y, 0.085, Math.PI / 2 - 0.35, 0, 0, 1, 1, 0.8), colorMat);
  }
  function chestPanel(geos, material) { part(bodyG, geos, material); }

  // simple cat / wolf ears
  function addEars(o) {
    const out = [], inn = [];
    const s = o.s ?? 1, x = o.x ?? 0.19, y = o.y ?? 0.245, z = o.z ?? 0.0, tilt = o.tilt ?? 0.34, len = o.len ?? 0.17, r = o.r ?? 0.095;
    for (const sd of [1, -1]) {
      out.push(G.cone(r * s, len * s, sd * x, y, z, -0.12, 0, -sd * tilt, 1, 1, 0.56, 12));
      out.push(G.sph(r * 0.58 * s, sd * (x + 0.005), y - len * 0.34 * s, z + 0.008, 1.0, 0.72, 0.62, 12, 10));
      if (o.tuft) {
        out.push(G.sph(r * 0.34 * s, sd * (x + 0.04 * s), y - len * 0.22 * s, z + 0.045, 1.0, 1.3, 0.7, 10, 8));
      }
      inn.push(G.cone(r * 0.60 * s, len * 0.64 * s, sd * (x + 0.002), y - 0.01 * s, z + 0.045, -0.12, 0, -sd * tilt, 1, 1, 0.40, 10));
      inn.push(G.sph(r * 0.34 * s, sd * (x + 0.002), y - len * 0.30 * s, z + 0.032, 0.9, 0.9, 0.6, 10, 8));
    }
    col(headG, out.map((g) => paintFlat(g, o.outer)), mat(o.outer, { rough: 0.55, clear: 0.3 }));
    col(headG, inn.map((g) => paintFlat(g, o.inner)), mat(o.inner, { rough: 0.65 }));
  }

  // curved dragon horn
  function addHorns(o) {
    const geos = [];
    for (const sd of [1, -1]) {
      const x = (o.x ?? 0.125) * sd, y = o.y ?? 0.25, z = o.z ?? -0.02;
      const pts = [[x, y, z], [x + sd * 0.025, y + 0.07, z - 0.015], [x + sd * 0.05, y + 0.14, z - 0.055], [x + sd * 0.065, y + 0.20, z - 0.10], [x + sd * 0.06, y + 0.24, z - 0.145]];
      geos.push(G.tube(pts, (o.r ?? 0.032), 16, 8));
      geos.push(G.sph((o.r ?? 0.032) * 1.15, x, y, z));
      geos.push(G.cone((o.r ?? 0.032) * 0.82, 0.075, x + sd * 0.06, y + 0.255, z - 0.16, -0.5, 0, sd * 0.1, 1, 1, 1, 8));
      for (let k = 1; k <= 2; k++) {
        geos.push(G.tor((o.r ?? 0.032) * (1.02 - k * 0.12), 0.007, x + sd * (0.022 * k + 0.01), y + 0.075 * k, z - 0.02 * k, 0, 0, sd * 0.28, 1, 1, 1, TAU, 6, 18));
      }
    }
    part(headG, geos, o.mat || matIvory);
  }

  // flowing tail groups attached to the lower torso (hidden in POV with torsoGroup)
  function whaleTail(cols, plump = 1) {
    const tc = cols || [0x1f2d52, 0x2a466f, 0x2e8e93];
    const g = grp(bodyG, 0, -0.16, -0.13, 0, 0, 0, 'whaleTail');
    const list = [];
    const p = (geo) => { paintGrad(geo, tc, 0.12, -0.42); list.push(geo); };
    p(G.tube([[0, 0, 0], [0, -0.06, -0.14], [0, -0.02, -0.28], [0, 0.06, -0.38], [0, 0.12, -0.43]], 0.052 * plump, 18, 10));
    p(G.sph(0.06 * plump, 0, -0.05, -0.12, 1.1, 1.0, 0.9));
    for (const sd of [1, -1]) {
      p(G.sph(0.085 * plump, sd * 0.085 * plump, 0.155, -0.46, 0.85, 0.55, 1.1, 0, 0, sd * 0.55, 14, 10));
      p(G.sph(0.05 * plump, sd * 0.13 * plump, 0.19, -0.48, 0.8, 0.5, 0.9, 0, 0, sd * 0.8, 12, 8));
    }
    col(g, list, matHair);
    sway(g, { ry: 0.20, fy: 1.9, phy: 0.3, rx: 0.10, fx: 1.5, phx: 0.6, steerY: 0.35, speedGain: 1.2 });
    return g;
  }
  function catTail() {
    const cols = [0x5f4cff, 0x8b6bff, 0xd8b8ff];
    const g = grp(bodyG, 0, -0.18, -0.13, 0, 0, 0, 'catTail');
    const list = [];
    const p = (geo) => { paintGrad(geo, cols, 0.2, -0.35); list.push(geo); };
    const pts = [[0, 0, 0], [0, -0.06, -0.14], [0.02, 0.02, -0.28], [0.05, 0.14, -0.34], [0.06, 0.25, -0.31], [0.04, 0.31, -0.24]];
    p(G.tube(pts, 0.038, 22, 10));
    p(G.sph(0.045, 0.04, 0.31, -0.24));
    for (let k = 0; k < 4; k++) {
      const t = 0.2 + k * 0.2;
      p(G.sph(0.046 - k * 0.003, 0.01 + t * 0.05, t * 0.25, -0.3 - t * 0.08, 1, 1, 1, 10, 8));
    }
    col(g, list, matHair);
    sway(g, { ry: 0.26, fy: 2.1, phy: 0.2, rx: 0.08, fx: 1.7, phx: 0.8, steerY: 0.45, speedGain: 1.3 });
    return g;
  }
  function dragonTail() {
    const g = grp(bodyG, 0, -0.17, -0.13, 0, 0, 0, 'dragonTail');
    const geos = [];
    geos.push(G.tube([[0, 0, 0], [0, -0.07, -0.16], [0, -0.04, -0.32], [0, 0.06, -0.46], [0, 0.17, -0.55], [0, 0.28, -0.57]], 0.058, 22, 10));
    geos.push(G.tube([[0, 0, 0], [0, -0.07, -0.16], [0, -0.04, -0.32], [0, 0.06, -0.46]], 0.078, 18, 10, 0));
    const matTail = mat(0xf0e8ff, { rough: 0.45, clear: 0.4 });
    part(g, geos, matTail);
    // dorsal spikes + spade tip
    const sp = [];
    const pts = [[0, -0.02, -0.2], [0, 0.0, -0.32], [0, 0.08, -0.44], [0, 0.18, -0.53]];
    for (const [x, y, z] of pts) sp.push(G.cone(0.028, 0.075, x, y + 0.075, z, -0.5, 0, 0, 1, 1, 0.5, 8));
    for (const sd of [1, -1]) sp.push(G.sph(0.075, sd * 0.075, 0.30, -0.59, 0.7, 0.5, 1.0, 0, 0, sd * 0.6, 12, 8));
    part(g, sp, mat(0xb9a0ff, { rough: 0.35, clear: 0.5 }));
    sway(g, { ry: 0.24, fy: 1.7, phy: 0.4, rx: 0.10, fx: 1.4, phx: 0.5, steerY: 0.4, speedGain: 1.2 });
    return g;
  }
  function wolfTail() {
    const g = grp(bodyG, 0, -0.17, -0.14, 0, 0, 0, 'wolfTail');
    const outer = [], tip = [];
    const base = mat(0x23273a, { rough: 0.78 });
    const light = mat(0x9fb0d8, { rough: 0.75 });
    outer.push(G.tube([[0, 0, 0], [0, -0.10, -0.16], [0.01, -0.12, -0.32], [0.02, -0.04, -0.46], [0.02, 0.08, -0.54]], 0.075, 20, 10));
    for (let k = 0; k < 5; k++) {
      const t = k / 4;
      outer.push(G.sph(0.10 - t * 0.018, 0.015 + Math.sin(k * 1.4) * 0.02, -0.08 - t * 0.14, -0.16 - t * 0.30, 0.85, 1.35, 0.95, 12, 10));
    }
    tip.push(G.tube([[0.02, 0.02, -0.48], [0.02, 0.10, -0.54], [0.01, 0.17, -0.56]], 0.055, 14, 8));
    tip.push(G.sph(0.062, 0.01, 0.18, -0.56, 0.85, 1.2, 0.9, 12, 10));
    part(g, outer, base);
    part(g, tip, light);
    sway(g, { ry: 0.22, fy: 1.9, phy: 0.5, rx: 0.10, fx: 1.6, phx: 0.4, steerY: 0.42, speedGain: 1.3 });
    return g;
  }

  // small prop on a hanging group (sways)
  function hangProp(parent, x, y, z, name, build) {
    const g = grp(parent, x, y, z, 0, 0, 0, name);
    build(g);
    sway(g, { rz: 0.10, fz: 2.4, phz: 0.4, rx: 0.08, fx: 2.0, phx: 0.2, speedGain: 1.4, boostGain: 0.6 });
    return g;
  }

  // character accessory + outfit: each builder sets overrides, iris, ribbon, edge
  const builders = {};

  /* ================================================================ */
  /* deepseek — 鲸鱼娘 · 大肥鱼/小鲸                                    */
  /* ================================================================ */
  builders.deepseek = () => {
    const accent = 0x38bdf8;
    // Palette aligned to the first published whale-girl page (7348 clip-path whale-chan):
    // navy hair with teal tips, white maid headdress + apron, teal bow, gold trim, whale tail.
    const blue = mat(0x26345c, { rough: 0.58, clear: 0.35 });
    const blueDeep = mat(0x161f3a, { rough: 0.62 });
    const blueLight = mat(0xa9e6e6, { rough: 0.55 });
    const blueBow = mat(0x2f8f95, { rough: 0.5, clear: 0.3 });
    const cols = [0x1f2d52, 0x2a466f, 0x2e8e93];
    const white = matWhite;
    hair({ cols, yHi: 0.34, yLo: -0.62, bangs: { n: 6, len: 0.17, spread: 0.27, r: 0.047 }, side: { len: 0.36, r: 0.058 }, back: { len: 0.56, count: 5, spread: 0.24, z: -0.17, wavy: 0.075, r: 0.068 } });
    // whale ear fins
    {
      const fins = [];
      for (const sd of [1, -1]) {
        const g1 = G.sph(0.115, sd * 0.345, -0.045, 0.065, 0.44, 1.12, 0.86, 0, 0, sd * 0.86, 16, 14);
        paintGrad(g1, cols, 0.10, -0.26); fins.push(g1);
        const g2 = G.sph(0.062, sd * 0.372, -0.085, 0.095, 0.52, 1.0, 0.82, 0, 0, sd * 1.02, 12, 10);
        paintGrad(g2, [0xbfeaff, 0xeaf8ff], 0.02, -0.20); fins.push(g2);
      }
      col(headG, fins, matHair);
    }
    // white frilly maid headdress + lace band + blue side bow
    {
      const puffs = [];
      for (let i = 0; i < 11; i++) {
        const a = -1.32 + i * 0.264;
        puffs.push(G.sph(0.048, Math.sin(a) * 0.275, 0.292 - Math.abs(a) * 0.03, -0.035 + Math.cos(a) * 0.075, 1.0, 0.92, 0.68, 12, 10));
        puffs.push(G.sph(0.032, Math.sin(a) * 0.30, 0.275 - Math.abs(a) * 0.03, -0.03 + Math.cos(a) * 0.075, 0.9, 0.8, 0.6, 10, 8));
      }
      part(headG, puffs, white);
      mk(headG, G.tor(0.292, 0.016, 0, 0.268, -0.03, Math.PI / 2 - 0.13, 0, 0, 1.03, 1, 0.62), white);
      part(headG, bowGeos(-0.245, 0.235, 0.105, 1.05, [0, -0.45, 0.4]), blueBow);
    }
    // dress: blue bodice + white apron bib + blue chest bow
    chestPanel([G.sph(0.082, 0, 0.025, 0.145, 1.12, 1.28, 0.34)], white);
    mk(bodyG, G.tor(0.085, 0.014, 0, 0.105, 0.155, 0.9, 0, 0, 1.1, 1, 0.5), matGold);
    chestBow(blueBow, 0, 0.155, 0.19, 0.85);
    // layered blue/white frilly skirt + apron
    skirtLayer({ rTop: 0.172, rBot: 0.255, h: 0.22, y: 0.0, mat: blue, lace: true, laceMat: white, tube: 0.024 });
    skirtLayer({ rTop: 0.205, rBot: 0.295, h: 0.13, y: -0.13, mat: white, lace: true, laceMat: blueLight, tube: 0.018 });
    skirtLayer({ rTop: 0.235, rBot: 0.31, h: 0.07, y: -0.22, mat: blueDeep });
    apronPanel({ w: 0.15, h: 0.23, y: -0.145, z: 0.235, mat: white });
    // tiny whale emblem on apron
    mk(lowerG, G.sph(0.032, 0, -0.13, 0.262, 1.15, 0.72, 0.3), blue);
    mk(lowerG, G.sph(0.018, -0.042, -0.155, 0.258, 0.8, 0.5, 0.3, 0, 0, 0.5), blue);
    // sleeves + cuffs + socks
    addCuffs(white, blueLight, 0.105, 0.073, 0.10);
    addSocks(white, blue, 0.070, 0.155, 0.16);
    whaleTail();
    /* ---- v3.0 MAX ULTRA layer · 小鲸（默认骑手 · 你的模型）----
       鲸歌星冠 / 星纱披帛 / 珍珠胸链 / 双股鲸辫 / 星露微光；全部合批，仅 +7 draw calls。 */
    {
      const glow = mat(0xfff2c8, { rough: 0.16, metal: 0.45, em: 0.8 });
      const ribbonMat = new THREE.MeshPhysicalMaterial({
        vertexColors: true, color: 0xffffff, roughness: 0.3, metalness: 0.05,
        clearcoat: 0.65, clearcoatRoughness: 0.22, side: THREE.DoubleSide, transparent: true, opacity: 0.82, envMapIntensity: 1.15
      });
      // 1) 鲸歌星冠：金环 + 星芒 + 珍珠坠，悬在发带后
      const haloG = grp(headG, 0, 0.34, -0.16, 0.06, 0, 0, 'ultraHalo');
      const ring = [G.tor(0.326, 0.0095, 0, 0, 0, 0, 0, 0, 1, 1, 0.72, TAU, 8, 40)];
      part(haloG, ring, matGold, 'ultraHaloRing');
      const haloStars = [];
      for (let k = 0; k < 7; k++) {
        const a = -1.2 + k * 0.4;
        const x = Math.sin(a) * 0.31, y = Math.cos(a) * 0.12;
        if (k % 2 === 0) haloStars.push(BAKE(G.star(4, 0.042, 0.014, 0.012), x, y, 0.015 + (k % 3) * 0.006, 0, 0, a * 0.4));
        else haloStars.push(G.sph(0.012, x, y - 0.055, 0.018, 0.9, 1.25, 0.9, 8, 6));
      }
      part(haloG, haloStars, matPearl, 'ultraHaloPearls');
      const crownG = grp(headG, 0.0, 0.46, -0.03, -0.18, 0.12, 0.05, 'ultraCrown');
      part(crownG, [BAKE(G.star(6, 0.07, 0.025, 0.016), 0, 0.04, 0, 0, 0, 0), BAKE(G.star(4, 0.034, 0.012, 0.012), 0.085, -0.01, 0.01, 0, 0, 0.5), BAKE(G.star(4, 0.034, 0.012, 0.012), -0.085, -0.01, 0.01, 0, 0, -0.5)], glow, 'ultraCrownStar');
      sway(haloG, { rz: 0.035, fz: 1.35, phz: 0.4, dy: 0.012, fdy: 1.9, phdy: 0.2 });
      sway(crownG, { rz: 0.06, fz: 1.7, phz: 0.8, dy: 0.014, fdy: 2.2, phdy: 0.5 });
      // 2) 星纱披帛：两条从肩后垂下的青白渐变长纱
      const rb = [];
      for (const sd of [1, -1]) {
        const pts = [
          [sd * 0.15, 0.14, -0.07], [sd * 0.26, 0.06, -0.12], [sd * 0.35, -0.12, -0.16],
          [sd * 0.40, -0.34, -0.18], [sd * 0.44, -0.55, -0.16], [sd * 0.40, -0.74, -0.10]
        ];
        const g = G.tube(pts, 0.045, 20, 8);
        paintGrad(g, [0xe8fbff, 0x9ff6ff, 0x2e8e93, 0x1f2d52], 0.16, -0.76);
        rb.push(g);
        const g2 = G.tube(pts.map(([x, y, z]) => [x + sd * 0.07, y - 0.02, z + 0.035]), 0.024, 16, 6);
        paintGrad(g2, [0xffffff, 0xbfeaff, 0x2e8e93], 0.14, -0.76);
        rb.push(g2);
      }
      const ribbon = mk(bodyG, mergeColored(rb), ribbonMat, 'ultraRibbon');
      sway(ribbon, { rx: 0.07, fx: 1.8, phx: 0.5, rz: 0.04, fz: 1.5, phz: 0.1, steerZ: 0.12, steerY: 0.16, speedGain: 1.5, boostGain: 0.8 });
      // 3) 珍珠胸链 + 星形胸针
      const pearls = [];
      for (let k = 0; k < 7; k++) {
        const a = -0.95 + k * 0.317;
        pearls.push(G.sph(0.013 + (k === 3 ? 0.006 : 0), Math.sin(a) * 0.105, 0.19 - Math.cos(a) * 0.075, 0.14 + Math.cos(a) * 0.035, 1, 1, 0.85, 10, 8));
      }
      part(bodyG, pearls, matPearl, 'ultraPearls');
      part(bodyG, [BAKE(G.star(6, 0.05, 0.018, 0.014), 0, 0.205, 0.175, 0, 0, 0), G.tor(0.034, 0.007, 0, 0.205, 0.172, 0, 0, 0, 1, 1, 1, TAU, 6, 18)], glow, 'ultraBrooch');
      // 4) 双股鲸辫：侧发细辫 + 珍珠
      const braids = [];
      for (const sd of [1, -1]) {
        const pts = [[sd * 0.33, 0.22, 0.05], [sd * 0.38, 0.06, 0.08], [sd * 0.40, -0.12, 0.09], [sd * 0.36, -0.30, 0.08], [sd * 0.31, -0.44, 0.06]];
        braids.push(G.tube(pts, 0.022, 18, 6));
        braids.push(G.sph(0.032, sd * 0.31, -0.47, 0.06, 1, 1.3, 0.9, 10, 8));
      }
      col(headG, braids.map((g) => paintGrad(g, [0x1f2d52, 0x2a466f, 0x2e8e93, 0xe8fbff], 0.24, -0.48)), matHair, 'ultraBraids');
      const braidPearls = [];
      for (const sd of [1, -1]) for (let k = 0; k < 3; k++) braidPearls.push(G.sph(0.013, sd * (0.375 + k * 0.008), 0.02 - k * 0.12, 0.095, 1, 1, 0.9, 8, 6));
      part(headG, braidPearls, matPearl, 'ultraBraidPearls');
      // 5) 星露微光：8 颗绕身星点
      const motes = [];
      for (let k = 0; k < 8; k++) {
        const a = k * 0.785 + 0.3, r = 0.38 + (k % 2) * 0.07;
        motes.push(BAKE(G.star(4, 0.024 + (k % 3) * 0.008, 0.008, 0.008), Math.sin(a) * r, 0.05 + (k % 4) * 0.13, -0.08 + Math.cos(a) * 0.16, 0, a, 0));
      }
      const moteG = grp(bodyG, 0, 0.1, 0, 0, 0, 0, 'ultraMotes');
      part(moteG, motes, glow, 'ultraMoteStars');
      sway(moteG, { rz: 0.08, fz: 0.9, phz: 0.2, dy: 0.03, fdy: 1.4, phdy: 0.4 });
    }
    return {
      overrides: {
        torso: blue, armUpper: blue, armFore: blue,
        shoeUpper: blue, shoeSole: white, shoeAccent: matGold, collar: blue
      },
      iris: [0x2f9aa0, 0x2f9aa0],
      ribbon: [0x1f2d52, 0x2a466f, 0x2e8e93, 0xe8fbff],
      edge: accent
    };
  };

  /* ================================================================ */
  /* minimax — 海螺酱：珊瑚粉→珍珠蓝水母卷发 + 虹彩海螺 + 金场记板        */
  /* ================================================================ */
  builders.minimax = () => {
    const accent = 0xf472b6;
    const blue = mat(0x6d7cff, { rough: 0.55, clear: 0.4 });
    const blueDeep = mat(0x4453d8, { rough: 0.58 });
    const pink = mat(0xf472b6, { rough: 0.6, clear: 0.25 });
    const white = matWhite;
    const cols = [0xff8fb8, 0xf5a8e0, 0x9fd8ff];
    const whiteDress = mat(0xfdf5ff, { rough: 0.6 });
    hair({
      cols, yHi: 0.34, yLo: -0.64, bangs: { n: 6, len: 0.16, spread: 0.27, r: 0.045 },
      side: { len: 0.42, r: 0.055 }, back: { len: 0.52, count: 5, spread: 0.26, z: -0.16, wavy: 0.09, r: 0.062 },
      extras: (p) => {
        // jellyfish curls around the sides and back
        for (const sd of [1, -1]) {
          curlLock(p, sd * 0.27, 0.03, 0.05, 0.46, 0.05, sd, cols, 0.34, -0.62);
          curlLock(p, sd * 0.30, -0.04, -0.06, 0.50, 0.052, sd, cols, 0.34, -0.62);
          curlLock(p, sd * 0.19, 0.02, -0.17, 0.60, 0.056, sd, cols, 0.34, -0.62);
        }
        curlLock(p, 0.0, 0.0, -0.21, 0.62, 0.058, 1, cols, 0.34, -0.62);
      }
    });
    // pearl frilly headdress + iridescent spiral shell ornament
    {
      const puffs = [];
      for (let i = 0; i < 10; i++) {
        const a = -1.25 + i * 0.278;
        puffs.push(G.sph(0.046, Math.sin(a) * 0.275, 0.298 - Math.abs(a) * 0.03, -0.03 + Math.cos(a) * 0.07, 1.0, 0.9, 0.66, 12, 10));
      }
      part(headG, puffs, white);
      mk(headG, G.tor(0.292, 0.014, 0, 0.272, -0.028, Math.PI / 2 - 0.13, 0, 0, 1.03, 1, 0.62), matPearl);
      // spiral shell: stacked shrinking spheres along a curl + pearl beads
      const shell = grp(headG, -0.225, 0.24, 0.13, 0.2, -0.5, 0.35, 'shellOrnament');
      const sh = [];
      for (let k = 0; k < 7; k++) {
        const t = k / 6;
        sh.push(G.sph(0.062 - t * 0.036, Math.sin(t * 4.2) * 0.055, 0.02 + t * 0.045, Math.cos(t * 4.2) * 0.03, 1, 1, 1, 14, 10));
      }
      part(shell, sh, matPearl);
      for (let k = 0; k < 3; k++) {
        mk(shell, G.sph(0.018, -0.07 - k * 0.02, -0.045 - k * 0.02, 0.03 + k * 0.02), matGold);
      }
      sway(shell, { rz: 0.06, fz: 2.2, phz: 0.5 });
    }
    // iridescent frilly dress: white bodice, blue/white layers
    chestPanel([G.sph(0.08, 0, 0.03, 0.145, 1.15, 1.25, 0.34)], whiteDress);
    mk(bodyG, G.tor(0.09, 0.015, 0, 0.10, 0.155, 0.9, 0, 0, 1.1, 1, 0.5), matGold);
    chestBow(pink, 0, 0.155, 0.19, 0.85);
    // pearl beads across the chest
    for (let k = 0; k < 5; k++) mk(bodyG, G.sph(0.014, -0.075 + k * 0.037, 0.065 - Math.abs(k - 2) * 0.012, 0.175 - Math.abs(k - 2) * 0.012), matPearl);
    skirtLayer({ rTop: 0.172, rBot: 0.265, h: 0.23, y: 0.0, mat: blue, lace: true, laceMat: white, tube: 0.024 });
    skirtLayer({ rTop: 0.205, rBot: 0.30, h: 0.14, y: -0.13, mat: whiteDress, lace: true, laceMat: matPearl, tube: 0.02 });
    skirtLayer({ rTop: 0.235, rBot: 0.315, h: 0.075, y: -0.23, mat: blueDeep });
    // shell/wave gold trim on hem
    for (let k = 0; k < 7; k++) {
      const a = -1.1 + k * 0.37;
      mk(lowerG, G.sph(0.018, Math.sin(a) * 0.30, -0.30, Math.cos(a) * 0.30, 1, 1, 1), matGold);
    }
    apronPanel({ w: 0.135, h: 0.20, y: -0.15, z: 0.24, mat: whiteDress });
    addCuffs(whiteDress, blueDeep, 0.105, 0.072, 0.10);
    addSocks(whiteDress, pink, 0.070, 0.155, 0.16);
    // small gold clapperboard keychain at the left hip
    hangProp(lowerG, -0.175, -0.02, 0.13, 'miniClapper', (g) => {
      part(g, [G.box(0.105, 0.085, 0.018, 0, -0.075, 0)], mat(0xffd58a, { rough: 0.28, metal: 0.86 }));
      part(g, [G.box(0.105, 0.026, 0.024, 0, -0.026, 0, 0, 0, 0.10)], mat(0x1a1c26, { rough: 0.5 }));
      for (let k = 0; k < 3; k++) part(g, [G.box(0.02, 0.026, 0.026, -0.035 + k * 0.035, -0.026, 0.002, 0, 0, 0.28)], matGold);
      part(g, [G.tor(0.021, 0.006, 0, 0.0, 0, 0, 0, 0), G.tor(0.016, 0.005, 0, 0.022, 0, 0, 0, 0)], matGold);
      part(g, [G.box(0.07, 0.014, 0.02, 0, -0.105, 0)], mat(0xffd58a, { rough: 0.3, metal: 0.85 }));
    });
    return {
      overrides: {
        torso: whiteDress, armUpper: blue, armFore: blue,
        shoeUpper: blue, shoeSole: whiteDress, shoeAccent: matGold, collar: pink
      },
      iris: [0xf472b6, 0x7fb8ff],
      ribbon: [0xf472b6, 0xf59ad8, 0xa9c0ff, 0xe8f6ff],
      edge: accent
    };
  };

  /* ================================================================ */
  /* minimax-m4 — 用户新图：橙发 + 白贝雷帽粉章鱼红蝴蝶结 + 红长外套       */
  /* ================================================================ */
  builders['minimax-m4'] = () => {
    const accent = 0xff6b5e;
    const coat = mat(0xe8484e, { rough: 0.52, clear: 0.38 });
    const coatDeep = mat(0xc93842, { rough: 0.55, clear: 0.3 });
    const teal = mat(0x5f7f86, { rough: 0.62 });
    const orange = mat(0xff9a4e, { rough: 0.55, clear: 0.25 });
    const coral = mat(0xff7a70, { rough: 0.52, clear: 0.3 });
    const white = matWhite;
    const creamSole = mat(0xfff3e6, { rough: 0.6 });
    const cols = [0xffa24e, 0xff7a52, 0xff6f8f];
    const coatCols = [0xe8484e, 0xff6b5e, 0xff9a9e];
    hair({
      cols, yHi: 0.34, yLo: -0.40, bangs: { n: 7, len: 0.15, spread: 0.27, r: 0.040 },
      side: { len: 0.22, r: 0.050 }, back: { len: 0.24, count: 5, spread: 0.24, z: -0.16, wavy: 0.06, r: 0.058 },
      extras: (p) => {
        // wavy shoulder-length curl locks
        for (const sd of [1, -1]) {
          curlLock(p, sd * 0.27, 0.04, 0.04, 0.22, 0.052, sd, cols, 0.34, -0.34);
          curlLock(p, sd * 0.30, -0.03, -0.05, 0.24, 0.050, sd, cols, 0.34, -0.34);
        }
        curlLock(p, 0.0, 0.03, -0.19, 0.26, 0.052, 1, cols, 0.34, -0.34);
        // ahoge
        const ah = G.tube([[0.02, 0.31, 0.02], [0.05, 0.40, 0.03], [0.11, 0.44, 0.02], [0.16, 0.41, 0.0]], 0.012, 12, 6);
        paintGrad(ah, cols, 0.42, 0.30); p(ah);
      }
    });
    // white beret with plaid band + orange waveform emblem + red bow
    const beret = grp(headG, 0.06, 0.268, -0.005, -0.14, 0.08, -0.26, 'beret');
    {
      const dome = G.sph(0.215, 0, 0.055, 0, 1.08, 0.36, 1.02, 18, 14);
      mk(beret, dome, white);
      mk(beret, G.sph(0.217, 0.0, 0.02, 0, 1.04, 0.14, 1.0, 18, 10), white);
      mk(beret, G.tor(0.208, 0.022, 0.0, 0.0, 0.0, Math.PI / 2, 0, 0, 1.02, 1, 0.98, TAU, 8, 34), matPlaid);
      mk(beret, G.sph(0.02, 0.0, 0.125, 0.0), mat(0xffd0b0, { rough: 0.6 }));
      // orange waveform emblem on the front-left of the beret
      for (let k = 0; k < 3; k++) mk(beret, G.cap(0.008, 0.028 + k * 0.014, -0.10 + k * 0.028, 0.105 - Math.abs(k - 1) * 0.012, 0.178, 0.15, 0, 0, 1, 1, 0.6), orange);
      part(beret, bowGeos(-0.19, 0.0, 0.115, 1.0, [0.1, -0.35, 0.25]), coat);
    }
    // pink octopus on top of the beret
    const octo = grp(headG, 0.0, 0.425, 0.135, -0.25, 0.08, -0.16, 'octopus');
    {
      const pinkO = mat(0xff7d8c, { rough: 0.46, clear: 0.35 });
      const body = [G.sph(0.078, 0, 0.082, 0, 1.0, 0.96, 1.0, 16, 12), G.sph(0.056, 0, 0.044, 0.026, 1.1, 0.8, 0.9, 14, 10)];
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU + 0.4;
        const ex = Math.cos(a) * 0.082, ez = Math.sin(a) * 0.072;
        body.push(G.tube([[Math.cos(a) * 0.032, 0.03, Math.sin(a) * 0.03], [ex, 0.0, ez], [ex * 1.35, -0.045, ez * 1.3], [ex * 1.55, -0.09, ez * 1.5]], 0.021, 12, 6));
        body.push(G.sph(0.024, ex * 1.55, -0.094, ez * 1.5, 1, 1, 1, 10, 8));
      }
      part(octo, body, pinkO);
      const eyes = [];
      for (const sd of [1, -1]) {
        eyes.push(G.sph(0.017, sd * 0.030, 0.094, 0.071, 1, 1.05, 0.7, 10, 8));
        eyes.push(G.sph(0.0075, sd * 0.030 - 0.007, 0.103, 0.084, 1, 1, 0.6, 8, 6));
      }
      part(octo, eyes.slice(0, 2), mat(0x181420, { rough: 0.1 }));
      part(octo, eyes.slice(2), mat(0xffffff, { rough: 0.2, em: 0.2 }));
    }
    sway(octo, { rz: 0.12, fz: 2.4, phz: 0.3, rx: 0.08, fx: 1.9, phx: 0.7, dy: 0.012, fdy: 2.6, phdy: 0.2 });
    // ---- outfit: white top + red coat + teal cuffs + plaid skirt + belt + lanyard + clapperboard ----
    // coat upper: open-front shell wrapping sides/back + shoulder/lapel pieces
    {
      const shell = new THREE.CylinderGeometry(0.195, 0.238, 0.37, 24, 1, true, 0.80, TAU - 1.60);
      BAKE(shell, 0, 0.005, 0.0, 0, 0, 0, 1, 1, 0.97);
      mk(bodyG, shell, mat(0xe8484e, { rough: 0.55, clear: 0.35, side: 2 }));
      // shoulder caps / lapels
      const caps = [];
      for (const sd of [1, -1]) {
        caps.push(G.sph(0.085, sd * 0.168, 0.135, 0.045, 1.15, 0.72, 1.0, 0, 0, sd * 0.35, 14, 10));
        caps.push(G.cap(0.052, 0.20, sd * 0.145, 0.0, 0.11, 0.06, 0, sd * 0.10, 1.0, 1.0, 0.62));
        caps.push(G.cap(0.04, 0.15, sd * 0.175, -0.06, 0.04, 0.1, 0, sd * 0.22, 1.0, 1.0, 0.6));
      }
      part(bodyG, caps, coat);
      // orange lapel lining strips
      const lin = [];
      for (const sd of [1, -1]) {
        lin.push(G.cap(0.022, 0.22, sd * 0.085, 0.02, 0.158, 0.06, 0, sd * 0.08, 1.0, 1.0, 0.5));
        lin.push(G.cap(0.018, 0.12, sd * 0.075, 0.135, 0.13, 0.3, 0, sd * 0.25, 1.0, 1.0, 0.55));
      }
      part(bodyG, lin, orange);
      // gold buttons on the coat front
      const btn = [];
      for (const sd of [1, -1]) for (const yy of [0.085, 0.015, -0.055, -0.12]) btn.push(G.sph(0.011, sd * 0.137, yy, 0.162, 1, 1, 1, 10, 8));
      part(bodyG, btn, matGold);
      // lanyard cord + white ID badge with orange waveform
      const cord = [
        G.tube([[-0.065, 0.225, 0.115], [-0.045, 0.15, 0.165], [-0.005, 0.07, 0.18], [0.025, 0.02, 0.182]], 0.007, 14, 6),
        G.tube([[0.065, 0.225, 0.115], [0.06, 0.15, 0.165], [0.045, 0.09, 0.18], [0.035, 0.06, 0.183]], 0.007, 14, 6)
      ];
      part(bodyG, cord, mat(0x2a2a34, { rough: 0.7 }));
      part(bodyG, [G.box(0.092, 0.115, 0.014, 0.03, -0.035, 0.176, 0.04, 0, 0)], mat(0xfff8f0, { rough: 0.55 }));
      const wave = [];
      for (let k = 0; k < 4; k++) wave.push(G.cap(0.007, 0.026 + (k === 1 || k === 2 ? 0.02 : 0), 0.006 + k * 0.017, -0.025, 0.186, 0.04, 0, 0.12, 1, 1, 0.7));
      part(bodyG, wave, orange);
      part(bodyG, [G.box(0.03, 0.016, 0.018, 0.03, 0.034, 0.18)], matGold);
    }
    // sleeves: teal oversized cuffs + tiny gold button
    addCuffs(teal, matGold, 0.105, 0.078, 0.115);
    // plaid skirt + black belt + gold buckle
    {
      skirtLayer({ rTop: 0.174, rBot: 0.272, h: 0.30, y: 0.0, mat: matPlaid });
      mk(lowerG, G.cyl(0.181, 0.052, 0, -0.008, 0, 0, 0, 0, 1, 1, 0.95, 26, true), mat(0x23262c, { rough: 0.55 }));
      part(lowerG, [G.box(0.075, 0.052, 0.022, 0, -0.008, 0.176)], matGold);
      part(lowerG, [G.box(0.04, 0.03, 0.026, 0, -0.008, 0.18)], mat(0x2a2a34, { rough: 0.5 }));
      // orange inner hem peeking under the plaid
      mk(lowerG, BAKE(new THREE.CylinderGeometry(0.268, 0.24, 0.05, 28, 1, true), 0, -0.315, 0, 0, 0, 0, 1, 1, 0.95), mat(0xffb07a, { rough: 0.7, side: 2 }));
    }
    // long red coat tails with tentacle curls (fabric gradient)
    {
      const g = grp(lowerG, 0, 0.0, -0.01, 0, 0, 0, 'coatTails');
      const list = [];
      const p = (geo) => { paintGrad(geo, coatCols, 0.05, -0.72); list.push(geo); };
      const specs = [
        [0.0, 0.66, 0.0], [0.55, 0.62, 0.02], [-0.55, 0.62, 0.02], [1.05, 0.56, 0.04], [-1.05, 0.56, 0.04],
        [1.55, 0.48, 0.05], [-1.55, 0.48, 0.05]
      ];
      for (const [ang, len, curl] of specs) {
        const sa = Math.sin(ang), ca = Math.cos(ang);
        const x0 = sa * 0.17, z0 = ca * 0.13 - 0.03;
        const x1 = sa * 0.25, z1 = ca * 0.18 - 0.06;
        const x2 = sa * 0.31, z2 = ca * 0.21 - 0.08;
        const pts = [
          [x0, 0.0, z0], [sa * 0.22, -0.16, ca * 0.16 - 0.045], [x1, -0.34, z1],
          [x2, -len * 0.72, z2], [x2 + sa * 0.05 + 0.05 * Math.sign(sa || 1), -len * 0.92, z2 - 0.02],
          [x2 + sa * 0.03 - 0.055 * Math.sign(sa || 1), -len * 0.985, z2 + 0.01]
        ];
        p(G.tube(pts, 0.052, 20, 8));
        p(G.sph(0.058, pts[5][0], pts[5][1], pts[5][2], 1, 1, 1, 10, 8));
      }
      // two short front-side tails
      for (const sd of [1, -1]) {
        const pts = [[sd * 0.15, 0.0, 0.11], [sd * 0.19, -0.14, 0.13], [sd * 0.22, -0.28, 0.12], [sd * 0.25, -0.38, 0.09]];
        p(G.tube(pts, 0.042, 16, 8));
        p(G.sph(0.046, sd * 0.25, -0.39, 0.09, 1, 1, 1, 10, 8));
      }
      col(g, list, matFabric, 'coatTails');
      sway(g, { rx: 0.06, fx: 2.0, phx: 0.4, rz: 0.04, fz: 1.7, phz: 0.2, steerZ: 0.10, steerY: 0.12, speedGain: 1.4, boostGain: 0.8 });
    }
    // clapperboard keychain at left hip (black/white stripes, gold chain)
    hangProp(lowerG, -0.175, -0.015, 0.13, 'clapper', (g) => {
      part(g, [G.tor(0.02, 0.006, 0, 0.005, 0, 0, 0, 0), G.tor(0.015, 0.005, 0, 0.03, 0, 0, 0, 0)], matGold);
      part(g, [G.box(0.105, 0.088, 0.018, 0, -0.075, 0)], mat(0x1c1e26, { rough: 0.5 }));
      part(g, [G.box(0.105, 0.026, 0.024, 0, -0.026, 0, 0, 0, 0.10)], mat(0xf5f2ee, { rough: 0.6 }));
      for (const k of [0, 2, 4]) part(g, [G.box(0.017, 0.027, 0.027, -0.04 + k * 0.02, -0.026, 0.002, 0, 0, 0.30)], mat(0x1c1e26, { rough: 0.5 }));
      part(g, [G.box(0.072, 0.014, 0.02, 0, -0.108, 0)], mat(0xf5f2ee, { rough: 0.6 }));
    });
    // socks + shoes
    addSocks(white, coral, 0.070, 0.155, 0.16);
    /* ---- v3.0 MAX ULTRA layer · MiniMax M4（导演 / 共同创作者）----
       导演星环 / 金穗肩链 / 红纱长尾 / 星钻大衣 / 场记板星饰 / 星露微光；全部合批。 */
    {
      const glow = mat(0xffefc4, { rough: 0.16, metal: 0.5, em: 0.78 });
      const ribbonMat = new THREE.MeshPhysicalMaterial({
        vertexColors: true, color: 0xffffff, roughness: 0.32, metalness: 0.04,
        clearcoat: 0.6, clearcoatRoughness: 0.24, side: THREE.DoubleSide, transparent: true, opacity: 0.85, envMapIntensity: 1.1
      });
      // 1) 导演星环：金环 + 胶片齿孔 + 星芒，悬在贝雷帽后
      const haloG = grp(headG, 0.05, 0.335, -0.16, 0.05, 0, -0.06, 'ultraHalo');
      part(haloG, [G.tor(0.335, 0.01, 0, 0, 0, 0, 0, 0, 1, 1, 0.74, TAU, 8, 40)], matGold, 'ultraHaloRing');
      const notches = [];
      for (let k = 0; k < 12; k++) {
        const a = k * 0.5236;
        notches.push(G.box(0.04, 0.024, 0.012, Math.sin(a) * 0.318, Math.cos(a) * 0.132, 0.018, 0, 0, -a));
      }
      part(haloG, notches, mat(0xffd58a, { rough: 0.28, metal: 0.86 }), 'ultraHaloTeeth');
      const hStars = [];
      for (let k = 0; k < 5; k++) {
        const a = -1.05 + k * 0.525;
        hStars.push(BAKE(G.star(4, 0.04, 0.013, 0.012), Math.sin(a) * 0.33, Math.cos(a) * 0.135, 0.03, 0, 0, a * 0.35));
      }
      part(haloG, hStars, glow, 'ultraHaloStars');
      sway(haloG, { rz: 0.03, fz: 1.4, phz: 0.5, dy: 0.012, fdy: 2.0, phdy: 0.2 });
      // 2) 星冠与场记板星饰：贝雷帽右上方 + 章鱼旁
      const crownG = grp(headG, -0.135, 0.45, 0.015, -0.16, 0.16, -0.22, 'ultraCrown');
      part(crownG, [BAKE(G.star(6, 0.068, 0.024, 0.015), 0, 0.04, 0, 0, 0, 0), BAKE(G.star(4, 0.032, 0.011, 0.011), 0.075, -0.01, 0.01, 0, 0, 0.5), BAKE(G.star(4, 0.032, 0.011, 0.011), -0.075, -0.01, 0.01, 0, 0, -0.5)], glow, 'ultraCrownStar');
      sway(crownG, { rz: 0.055, fz: 1.8, phz: 0.7, dy: 0.013, fdy: 2.2, phdy: 0.4 });
      const clapG = grp(headG, 0.145, 0.44, 0.12, 0.1, -0.35, 0.18, 'ultraClap');
      part(clapG, [
        G.box(0.09, 0.072, 0.014, 0, -0.07, 0), G.box(0.09, 0.022, 0.02, 0, -0.026, 0, 0, 0, 0.10),
        G.box(0.062, 0.012, 0.016, 0, -0.098, 0)
      ], mat(0x1c1e26, { rough: 0.45 }), 'ultraClapBody');
      part(clapG, [G.box(0.09, 0.02, 0.022, 0, -0.026, 0.002, 0, 0, 0.10), G.tor(0.016, 0.005, 0, 0.004, 0, 0, 0, 0), G.tor(0.012, 0.004, 0, 0.026, 0, 0, 0, 0)], matGold, 'ultraClapGold');
      const clapStars = [];
      for (const k of [0, 2, 4]) clapStars.push(BAKE(G.star(4, 0.016, 0.006, 0.006), -0.03 + k * 0.015, -0.07, 0.011, 0, 0, 0));
      part(clapG, clapStars, glow, 'ultraClapStars');
      sway(clapG, { rz: 0.1, fz: 2.1, phz: 0.3, rx: 0.08, fx: 1.7, phx: 0.6, dy: 0.012, fdy: 2.4, phdy: 0.1 });
      // 3) 金穗肩链 + 大衣金边：从右肩垂下的导演穗带、翻领/下摆金线
      const cords = [];
      for (let k = 0; k < 3; k++) {
        cords.push(G.tube([[-0.155, 0.18, 0.08], [-0.19, 0.1, 0.13], [-0.205, -0.02 + k * 0.025, 0.145], [-0.18, -0.12, 0.13]], 0.012 + k * 0.002, 16, 6));
      }
      cords.push(G.tube([[-0.16, 0.135, 0.09], [-0.08, 0.17, 0.125], [0.02, 0.17, 0.14], [0.12, 0.15, 0.125]], 0.011, 18, 6));
      cords.push(G.sph(0.034, -0.175, -0.135, 0.125, 1, 1.2, 0.9, 10, 8));
      part(bodyG, cords, matGold, 'ultraAiguillette');
      const piping = [];
      for (const sd of [1, -1]) {
        piping.push(G.tube([[sd * 0.075, 0.235, 0.14], [sd * 0.10, 0.12, 0.168], [sd * 0.115, 0.0, 0.17], [sd * 0.12, -0.15, 0.155], [sd * 0.155, -0.26, 0.12]], 0.009, 20, 6));
        piping.push(G.tube([[sd * 0.19, 0.12, 0.04], [sd * 0.225, 0.02, 0.02], [sd * 0.245, -0.15, 0.0], [sd * 0.265, -0.3, -0.02]], 0.008, 18, 6));
      }
      part(bodyG, piping, matGold, 'ultraPiping');
      // 4) 星钻大衣：金/珍珠星扣与细钻
      const sequins = [];
      for (const sd of [1, -1]) for (let k = 0; k < 5; k++) {
        sequins.push(BAKE(G.star(4, 0.02 + (k % 2) * 0.006, 0.007, 0.007), sd * (0.16 + (k % 3) * 0.016), 0.075 - k * 0.05, 0.142 - k * 0.004, 0, 0, sd * 0.3));
      }
      for (let k = 0; k < 6; k++) sequins.push(G.sph(0.01, -0.07 + k * 0.028, -0.13 + (k % 2) * 0.03, 0.16, 1, 1, 0.8, 8, 6));
      part(bodyG, sequins, glow, 'ultraSequins');
      // 5) 红纱长尾：背后两条渐变长纱，随速度飘
      const rb = [];
      for (const sd of [1, -1]) {
        const pts = [
          [sd * 0.12, 0.1, -0.14], [sd * 0.24, 0.02, -0.19], [sd * 0.34, -0.2, -0.22],
          [sd * 0.40, -0.46, -0.22], [sd * 0.44, -0.72, -0.18], [sd * 0.39, -0.94, -0.1]
        ];
        const g = G.tube(pts, 0.05, 20, 8);
        paintGrad(g, [0xffe6da, 0xff9a70, 0xe8484e, 0x8a1e2a], 0.12, -0.95);
        rb.push(g);
        const g2 = G.tube(pts.map(([x, y, z]) => [x + sd * 0.075, y - 0.02, z + 0.03]), 0.026, 16, 6);
        paintGrad(g2, [0xfff2e6, 0xffc1a8, 0xc93842], 0.1, -0.95);
        rb.push(g2);
      }
      const ribbon = mk(bodyG, mergeColored(rb), ribbonMat, 'ultraRibbon');
      sway(ribbon, { rx: 0.08, fx: 1.9, phx: 0.45, rz: 0.045, fz: 1.55, phz: 0.15, steerZ: 0.12, steerY: 0.15, speedGain: 1.6, boostGain: 0.9 });
      // 6) 星露微光
      const motes = [];
      for (let k = 0; k < 8; k++) {
        const a = k * 0.785 + 0.9, r = 0.39 + (k % 2) * 0.06;
        motes.push(BAKE(G.star(4, 0.024 + (k % 3) * 0.008, 0.008, 0.008), Math.sin(a) * r, 0.07 + (k % 4) * 0.13, -0.08 + Math.cos(a) * 0.16, 0, a, 0));
      }
      const moteG = grp(bodyG, 0, 0.08, 0, 0, 0, 0, 'ultraMotes');
      part(moteG, motes, glow, 'ultraMoteStars');
      sway(moteG, { rz: 0.08, fz: 0.85, phz: 0.3, dy: 0.03, fdy: 1.35, phdy: 0.5 });
    }
    return {
      overrides: {
        torso: white, armUpper: coat, armFore: coat,
        shoeUpper: coral, shoeSole: creamSole, shoeAccent: mat(0xffc9c0, { rough: 0.45, clear: 0.3 }), collar: coat
      },
      iris: [0xff7a5c, 0xff7a5c],
      ribbon: [0xe8484e, 0xff6b5e, 0xff9a70, 0xffd0c0],
      edge: accent
    };
  };

  /* ================================================================ */
  /* gemini — 异瞳猫猫 · 蓝紫发 · 星形发饰                               */
  /* ================================================================ */
  builders.gemini = () => {
    const accent = 0xa855f7;
    const purple = mat(0x5b46d8, { rough: 0.52, clear: 0.42 });
    const purpleDeep = mat(0x352a8f, { rough: 0.55, clear: 0.35 });
    const white = matWhite;
    const pink = mat(0xff8fb0, { rough: 0.55 });
    const cols = [0x6f5cff, 0x9b7bff, 0xc9a8ff];
    hair({
      cols, yHi: 0.34, yLo: -0.58, bangs: { n: 6, len: 0.17, spread: 0.27, r: 0.047 },
      side: { len: 0.38, r: 0.056 }, back: { len: 0.50, count: 5, spread: 0.24, z: -0.17, wavy: 0.07, r: 0.066 },
      extras: (p) => {
        for (const sd of [1, -1]) curlLock(p, sd * 0.28, 0.03, 0.01, 0.44, 0.052, sd, cols, 0.34, -0.56);
        curlLock(p, 0.0, -0.02, -0.19, 0.54, 0.058, 1, cols, 0.34, -0.56);
      }
    });
    addEars({ outer: 0x7a62ff, inner: 0xff9cc4, s: 1.0, x: 0.20, y: 0.245, tilt: 0.36, len: 0.18, r: 0.10, tuft: true });
    // gold star hairpin + small companion star
    part(headG, [BAKE(G.star(4, 0.075, 0.026, 0.018), -0.268, 0.17, 0.175, -0.1, -0.55, 0.25), G.tor(0.026, 0.007, -0.315, 0.13, 0.14, 0, 0, -0.3)], matGold);
    part(headG, [BAKE(G.star(4, 0.036, 0.012, 0.011), -0.215, 0.225, 0.175, 0, -0.4, -0.2)], matGold);
    // outfit: purple/black idol dress with white accents and star
    chestPanel([G.sph(0.078, 0, 0.03, 0.146, 1.12, 1.25, 0.34)], white);
    mk(bodyG, G.tor(0.086, 0.014, 0, 0.10, 0.155, 0.9, 0, 0, 1.1, 1, 0.5), matGold);
    chestBow(purpleDeep, 0, 0.155, 0.19, 0.9);
    mk(bodyG, BAKE(G.star(4, 0.038, 0.014, 0.012), 0, 0.045, 0.175, 0, 0, 0), matGold);
    skirtLayer({ rTop: 0.172, rBot: 0.265, h: 0.22, y: 0.0, mat: purpleDeep, lace: true, laceMat: white, tube: 0.022 });
    skirtLayer({ rTop: 0.205, rBot: 0.30, h: 0.14, y: -0.13, mat: purple, lace: true, laceMat: mat(0xffc4e0, { rough: 0.55 }), tube: 0.018 });
    skirtLayer({ rTop: 0.24, rBot: 0.32, h: 0.065, y: -0.225, mat: purpleDeep });
    for (const sd of [1, -1]) mk(lowerG, BAKE(G.star(4, 0.034, 0.012, 0.01), sd * 0.17, -0.29, 0.21, 0, sd * 0.3, sd * 0.2), matGold);
    addCuffs(white, purpleDeep, 0.105, 0.072, 0.10);
    addSocks(white, purple, 0.070, 0.155, 0.16);
    catTail();
    return {
      overrides: {
        torso: purple, armUpper: purpleDeep, armFore: purpleDeep,
        shoeUpper: purpleDeep, shoeSole: white, shoeAccent: matGold, collar: purpleDeep
      },
      iris: [0xa855f7, 0xffb347],
      ribbon: [0x6f5cff, 0x9b7bff, 0xff9bd0, 0xffe0a0],
      edge: accent
    };
  };

  /* ================================================================ */
  /* chatgpt — GPT龙娘：珍珠白长发 · 龙角/龙尾 · 白紫装                   */
  /* ================================================================ */
  builders.chatgpt = () => {
    const accent = 0xa78bfa;
    const lavender = mat(0xb9a8ff, { rough: 0.5, clear: 0.42 });
    const purpleDeep = mat(0x7c5cd6, { rough: 0.52, clear: 0.38 });
    const white = matWhite;
    const cols = [0xffffff, 0xefeaff, 0xcdbcff];
    hair({
      cols, yHi: 0.36, yLo: -0.66, bangs: { n: 6, len: 0.17, spread: 0.27, r: 0.048 },
      side: { len: 0.44, r: 0.06 }, back: { len: 0.60, count: 5, spread: 0.25, z: -0.17, wavy: 0.07, r: 0.07 },
      extras: (p) => {
        for (const sd of [1, -1]) curlLock(p, sd * 0.29, 0.03, 0.02, 0.48, 0.055, sd, cols, 0.36, -0.64);
        curlLock(p, 0.0, -0.01, -0.2, 0.60, 0.062, 1, cols, 0.36, -0.64);
      }
    });
    addHorns({ x: 0.13, y: 0.245, z: -0.015, r: 0.031, mat: matIvory });
    // white/lavender rose hairpin with gold center and ribbon tails
    {
      const ro = grp(headG, -0.235, 0.16, 0.11, 0.1, -0.4, 0.15, 'rosePin');
      const petals = [];
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        petals.push(G.sph(0.036, Math.cos(a) * 0.038, Math.sin(a) * 0.038, 0, 1.0, 1.0, 0.5, 12, 9));
      }
      part(ro, petals, mat(0xfdf6ff, { rough: 0.55, clear: 0.2 }));
      mk(ro, G.sph(0.025, 0, 0, 0.02, 1, 1, 0.8), matGold);
      part(ro, [G.cap(0.016, 0.11, 0.05, -0.09, 0.0, 0, 0, -0.5, 1, 1, 0.6), G.cap(0.014, 0.09, 0.075, -0.10, 0.0, 0, 0, -0.7, 1, 1, 0.6)], mat(0xc9b8ff, { rough: 0.55 }));
      sway(ro, { rz: 0.06, fz: 2.0, phz: 0.5 });
    }
    // white/lavender maid dress: white bodice + lavender apron/trim + purple bow
    chestPanel([G.sph(0.082, 0, 0.025, 0.146, 1.12, 1.28, 0.34)], mat(0xfbf8ff, { rough: 0.6 }));
    mk(bodyG, G.tor(0.088, 0.015, 0, 0.10, 0.155, 0.9, 0, 0, 1.1, 1, 0.5), matGold);
    chestBow(purpleDeep, 0, 0.155, 0.19, 0.9);
    for (let k = 0; k < 5; k++) mk(bodyG, G.sph(0.013, -0.07 + k * 0.035, 0.07 - Math.abs(k - 2) * 0.01, 0.174 - Math.abs(k - 2) * 0.01), matPearl);
    skirtLayer({ rTop: 0.172, rBot: 0.268, h: 0.24, y: 0.0, mat: lavender, lace: true, laceMat: white, tube: 0.024 });
    skirtLayer({ rTop: 0.205, rBot: 0.305, h: 0.145, y: -0.14, mat: white, lace: true, laceMat: matPearl, tube: 0.02 });
    skirtLayer({ rTop: 0.24, rBot: 0.32, h: 0.07, y: -0.24, mat: purpleDeep });
    apronPanel({ w: 0.15, h: 0.245, y: -0.155, z: 0.238, mat: white });
    // little dragon-scale / diamond trim on apron
    for (const sd of [1, -1]) mk(lowerG, BAKE(G.star(4, 0.03, 0.01, 0.01), sd * 0.09, -0.26, 0.23, 0, 0, 0), matGold);
    addCuffs(white, lavender, 0.105, 0.072, 0.10);
    addSocks(white, lavender, 0.070, 0.155, 0.17);
    dragonTail();
    return {
      overrides: {
        torso: mat(0xfbf8ff, { rough: 0.6 }), armUpper: purpleDeep, armFore: purpleDeep,
        shoeUpper: purpleDeep, shoeSole: white, shoeAccent: matGold, collar: purpleDeep
      },
      iris: [0xa78bfa, 0xa78bfa],
      ribbon: [0xcdbcff, 0xe7deff, 0xffffff, 0xffe8c8],
      edge: accent
    };
  };

  /* ================================================================ */
  /* doubao — 豆包酱：棕短发 · 红围巾 · 小饭碗                            */
  /* ================================================================ */
  builders.doubao = () => {
    const accent = 0xef4444;
    const brown = mat(0x4a2f26, { rough: 0.72, clear: 0.15 });
    const brownDeep = mat(0x33201b, { rough: 0.72 });
    const creamSkirt = mat(0xfff0d8, { rough: 0.74 });
    const red = mat(0xe23c3c, { rough: 0.62, clear: 0.2 });
    const redDeep = mat(0xb92e34, { rough: 0.62 });
    const white = matWhite;
    const cols = [0x7a4a2e, 0x8a5636, 0xa66a42];
    hair({
      cols, yHi: 0.32, yLo: -0.25, bangs: { n: 7, len: 0.14, spread: 0.26, r: 0.05, angle: 0.35 },
      side: { len: 0.20, x: 0.265, r: 0.058 }, back: { len: 0.20, count: 5, spread: 0.24, z: -0.12, wavy: 0.02, r: 0.064 },
      extras: (p) => {
        // short bob volume around the jaw + small ahoge
        for (const sd of [1, -1]) curlLock(p, sd * 0.27, -0.02, 0.0, 0.20, 0.055, sd, cols, 0.30, -0.24);
        const ah = G.tube([[-0.04, 0.30, 0.02], [-0.07, 0.37, 0.02], [-0.10, 0.40, 0.03], [-0.14, 0.39, 0.05]], 0.011, 12, 6);
        paintGrad(ah, cols, 0.4, 0.28); p(ah);
      }
    });
    // thick red scarf wrap (on top of the reusable collar) + red scarf tail knot
    mk(headG, G.tor(0.10, 0.052, 0, -0.20, 0.02, Math.PI / 2 - 0.2, 0, 0, 1.0, 1, 0.9), red);
    mk(bodyG, G.tor(0.105, 0.048, 0, 0.20, 0.03, Math.PI / 2 - 0.28, 0, 0, 1.08, 1, 0.86), red);
    part(bodyG, [G.sph(0.06, -0.115, 0.12, 0.06, 0.9, 0.9, 1.0), G.cap(0.036, 0.16, -0.155, 0.04, 0.07, 0.4, 0.4, -0.5, 1, 1, 0.5), G.cap(0.028, 0.12, -0.185, -0.01, 0.075, 0.6, 0.6, -0.7, 1, 1, 0.45)], redDeep);
    // brown coat-dress + cream skirt
    chestPanel([G.sph(0.082, 0, 0.03, 0.146, 1.12, 1.28, 0.34)], mat(0x5b3a2e, { rough: 0.72 }));
    mk(bodyG, G.tor(0.09, 0.015, 0, 0.10, 0.155, 0.9, 0, 0, 1.1, 1, 0.5), matGold);
    for (let k = 0; k < 3; k++) mk(bodyG, G.sph(0.014, 0, 0.10 - k * 0.075, 0.174 - k * 0.008), matGold);
    skirtLayer({ rTop: 0.172, rBot: 0.265, h: 0.22, y: 0.0, mat: brown, lace: true, laceMat: creamSkirt, tube: 0.024 });
    skirtLayer({ rTop: 0.205, rBot: 0.30, h: 0.13, y: -0.14, mat: creamSkirt, lace: true, laceMat: red, tube: 0.016 });
    skirtLayer({ rTop: 0.24, rBot: 0.315, h: 0.07, y: -0.23, mat: brownDeep });
    addCuffs(creamSkirt, brownDeep, 0.105, 0.074, 0.10);
    addSocks(white, brownDeep, 0.070, 0.155, 0.16);
    // small stainless bowl with rice at the right hip
    hangProp(lowerG, -0.19, -0.02, 0.175, 'riceBowl', (g) => {
      const prof = [[0.0, -0.07], [0.045, -0.07], [0.075, -0.035], [0.088, 0.0], [0.086, 0.015], [0.078, 0.02]].map(([r, y]) => new THREE.Vector2(r, y));
      mk(g, BAKE(new THREE.LatheGeometry(prof, 22), 0, -0.06, 0), matSilver);
      mk(g, BAKE(new THREE.SphereGeometry(0.075, 18, 10), 0, 0.005, 0, 0, 0, 0, 1.0, 0.42, 1.0), mat(0xfff8ec, { rough: 0.7 }));
      for (let k = 0; k < 4; k++) mk(g, G.sph(0.012, Math.cos(k * 1.7) * 0.03, 0.036, Math.sin(k * 1.7) * 0.03), matWhite);
      part(g, [G.tor(0.02, 0.006, 0, 0.065, 0, 0, 0, 0), G.tor(0.015, 0.005, 0, 0.088, 0, 0, 0, 0)], matSilver);
    });
    return {
      overrides: {
        torso: brown, armUpper: brown, armFore: brown,
        shoeUpper: brownDeep, shoeSole: creamSkirt, shoeAccent: matGold, collar: redDeep
      },
      iris: [0xb5652e, 0xb5652e],
      ribbon: [0xc93030, 0xe23c3c, 0xff5a4a, 0xff9a6a],
      edge: accent
    };
  };

  /* ================================================================ */
  /* ernie — 文心酱：墨蓝发 · 水滴发卡 · 竹叶呆毛 · 毛笔                   */
  /* ================================================================ */
  builders.ernie = () => {
    const accent = 0x3b82f6;
    const ink = mat(0x1b3a66, { rough: 0.56, clear: 0.38 });
    const inkDeep = mat(0x122a4c, { rough: 0.58 });
    const pale = mat(0xdfeaff, { rough: 0.6 });
    const white = matWhite;
    const teal = mat(0x3fa7c8, { rough: 0.55 });
    const cols = [0x16294a, 0x2c5a8f, 0x6fc8e8];
    hair({
      cols, yHi: 0.35, yLo: -0.66, bangs: { n: 6, len: 0.17, spread: 0.27, r: 0.047 },
      side: { len: 0.42, r: 0.056 }, back: { len: 0.58, count: 5, spread: 0.24, z: -0.17, wavy: 0.06, r: 0.066 },
      extras: (p) => {
        for (const sd of [1, -1]) curlLock(p, sd * 0.29, 0.03, 0.02, 0.46, 0.052, sd, cols, 0.35, -0.64);
        curlLock(p, 0.0, -0.01, -0.19, 0.56, 0.06, 1, cols, 0.35, -0.64);
        // green bamboo-leaf ahoge (stem + two leaves)
        const stem = G.tube([[0.02, 0.30, 0.02], [0.03, 0.37, 0.015], [0.055, 0.43, 0.01]], 0.010, 12, 6);
        paintFlat(stem, 0x3fbf7a); p(stem);
        for (const [rz, sx] of [[0.55, 1], [-2.35, -1]]) {
          const lf = G.leaf(0.13, 0.038, 0.008);
          BAKE(lf, 0.055, 0.43, 0.01, 0.15, sx * 0.3, rz, 1, 1, 1);
          paintGrad(lf, [0x6fe39a, 0x2f9e66], 0.55, 0.36); p(lf);
        }
      }
    });
    // blue water-drop hairpin + gold base
    {
    const g = grp(headG, -0.235, 0.185, 0.135, 0.05, -0.4, 0.2, 'dropPin');
      const prof = [[0.0, -0.05], [0.028, -0.042], [0.04, -0.022], [0.042, 0.0], [0.03, 0.026], [0.012, 0.048], [0.0, 0.06]].map(([r, y]) => new THREE.Vector2(r, y));
      mk(g, BAKE(new THREE.LatheGeometry(prof, 16), 0, 0.0, 0), mat(0x3b82f6, { rough: 0.2, clear: 0.8, em: 0.25 }));
      mk(g, G.sph(0.05, 0, -0.02, 0, 0.75, 0.75, 0.8), matGold);
      sway(g, { rz: 0.06, fz: 2.1, phz: 0.4 });
    }
    // light-blue Chinese-style dress: cross collar + gold frog buttons + ink trim
    {
      const cross1 = G.cap(0.032, 0.22, 0.022, 0.14, 0.15, 0.2, 0, 0.55, 1, 1, 0.55);
      const cross2 = G.cap(0.03, 0.18, -0.03, 0.13, 0.152, 0.2, 0, -0.62, 1, 1, 0.55);
      part(bodyG, [cross1, cross2], inkDeep);
      const fro = [];
      for (const [x, y] of [[0.03, 0.11], [0.0, 0.06]]) fro.push(G.sph(0.014, x, y, 0.176), G.cap(0.007, 0.045, x, y, 0.18, 0, 0, Math.PI / 2 - 0.3));
      part(bodyG, fro, matGold);
      chestPanel([G.sph(0.06, 0, -0.04, 0.16, 1.0, 1.2, 0.3)], pale);
    }
    skirtLayer({ rTop: 0.172, rBot: 0.265, h: 0.24, y: 0.0, mat: pale, lace: true, laceMat: ink, tube: 0.02 });
    skirtLayer({ rTop: 0.205, rBot: 0.30, h: 0.14, y: -0.14, mat: ink, lace: true, laceMat: white, tube: 0.018 });
    skirtLayer({ rTop: 0.24, rBot: 0.315, h: 0.07, y: -0.24, mat: inkDeep });
    for (const sd of [1, -1]) mk(lowerG, G.tube([[sd * 0.13, -0.02, 0.17], [sd * 0.15, -0.16, 0.24], [sd * 0.14, -0.32, 0.255]], 0.022, 12, 6), teal);
    // wide white cuffs + gold trim
    addCuffs(white, ink, 0.10, 0.078, 0.12);
    addSocks(white, teal, 0.070, 0.155, 0.16);
    // calligraphy brush at the right hip
    hangProp(lowerG, -0.195, -0.02, 0.165, 'brush', (g) => {
      part(g, [G.cap(0.012, 0.24, 0, -0.10, 0, 0.15, 0, 0.12, 1, 1, 1)], mat(0xc9a06a, { rough: 0.55 }));
      mk(g, G.sph(0.022, 0, 0.04, 0, 1, 0.7, 1), matGold);
      mk(g, G.cone(0.018, 0.075, 0.0, 0.075, 0, 0, 0, 0, 1, 1, 0.8, 10), mat(0x22242e, { rough: 0.6 }));
      mk(g, G.tor(0.018, 0.005, 0, 0.028, 0, 0, 0, 0), matGold);
    });
    return {
      overrides: {
        torso: pale, armUpper: pale, armFore: pale,
        shoeUpper: ink, shoeSole: white, shoeAccent: matGold, collar: inkDeep
      },
      iris: [0x3b82f6, 0x3b82f6],
      ribbon: [0x1d3f72, 0x2f6fb8, 0x6fc8e8, 0xe0f6ff],
      edge: accent
    };
  };

  /* ================================================================ */
  /* glm — GLM酱：黑发蓝挑染 · 狼耳 · 睡眠眼罩发箍 · 银铃                  */
  /* ================================================================ */
  builders.glm = () => {
    const accent = 0x60a5fa;
    const dark = mat(0x1f2333, { rough: 0.6, clear: 0.28 });
    const darkDeep = mat(0x12141d, { rough: 0.62 });
    const steel = mat(0x3a4a7a, { rough: 0.55 });
    const white = matWhite;
    const silver = matSilver;
    const cols = [0x15161f, 0x22263a, 0x3b5cff];
    hair({
      cols, yHi: 0.35, yLo: -0.62, bangs: { n: 6, len: 0.18, spread: 0.27, r: 0.047 },
      side: { len: 0.40, r: 0.056 }, back: { len: 0.54, count: 5, spread: 0.24, z: -0.17, wavy: 0.065, r: 0.068 },
      extras: (p) => {
        for (const sd of [1, -1]) curlLock(p, sd * 0.29, 0.03, 0.02, 0.44, 0.052, sd, cols, 0.35, -0.60);
        curlLock(p, 0.0, -0.01, -0.19, 0.52, 0.06, 1, cols, 0.35, -0.60);
        // vivid blue streak locks
        const streakCols = [0x2a3bff, 0x4f7dff, 0x9fc0ff];
        for (const sd of [1, -1]) {
          const g = G.tube([[sd * 0.245, 0.16, 0.17], [sd * 0.275, 0.02, 0.16], [sd * 0.29, -0.14, 0.14], [sd * 0.28, -0.28, 0.11]], 0.022, 14, 6);
          paintGrad(g, streakCols, 0.2, -0.3); p(g);
        }
      }
    });
    addEars({ outer: 0x23273a, inner: 0xb9c4e0, s: 1.16, x: 0.21, y: 0.25, tilt: 0.40, len: 0.20, r: 0.105, tuft: true });
    // sleep eye-mask headband (pushed up) + white frill + Z charm + silver bell
    {
      const band = grp(headG, 0, 0, 0, 0, 0, 0, 'sleepMask');
      // dark band hugging the hair crown (arc of beads from temple to temple over the front-top)
      const darkB = [], fr = [];
      for (let i = 0; i < 13; i++) {
        const t = i / 12;
        const a = -1.35 + t * 2.7;
        const th = 0.74 + Math.abs(a) * 0.10;
        const R = 0.322;
        const x = Math.sin(a) * Math.sin(th) * R;
        const y = 0.028 + Math.cos(th) * R;
        const z = Math.cos(a) * Math.sin(th) * R - 0.028;
        darkB.push(G.sph(0.032, x, y, z, 1.3, 0.72, 0.92, 10, 8));
        if (i % 2 === 0) {
          fr.push(G.sph(0.047, x * 1.02, y + 0.032, z * 0.98, 1.0, 0.95, 0.72, 12, 10));
          fr.push(G.sph(0.032, x * 1.06, y + 0.078, z * 0.98, 0.9, 0.85, 0.65, 10, 8));
        }
      }
      part(band, darkB, mat(0x20232f, { rough: 0.55, clear: 0.2 }));
      part(band, fr, white);
      // black sleep-mask lens pushed up onto the fringe
      mk(band, G.sph(0.105, 0, 0.232, 0.228, 1.42, 0.52, 0.34, 20, 10), mat(0x20232f, { rough: 0.4, clear: 0.25 }));
      mk(band, G.tor(0.098, 0.008, 0, 0.232, 0.238, Math.PI / 2 - 0.12, 0, 0, 1.42, 1, 0.4), white);
      // Z charm hanging on the right + silver bell
      const z = grp(band, -0.255, 0.12, 0.10, 0.1, -0.3, 0.25, 'zCharm');
      part(z, [G.box(0.062, 0.016, 0.014, 0, 0.035, 0), G.box(0.062, 0.016, 0.014, 0, -0.035, 0), G.box(0.075, 0.016, 0.014, 0, 0, 0, 0, 0, 0.95)], mat(0xfff3df, { rough: 0.35, em: 0.12 }));
      mk(z, G.sph(0.018, 0, 0.07, 0), silver);
      part(z, [G.tor(0.015, 0.005, 0, 0.095, 0), G.tor(0.011, 0.004, 0, 0.118, 0)], silver);
      sway(z, { rz: 0.14, fz: 2.6, phz: 0.3, ry: 0.12, fy: 2.0, phy: 0.2 });
      // silver bell at the collar
      const bell = grp(bodyG, 0.0, 0.17, 0.175, 0, 0, 0, 'silverBell');
      mk(bell, G.sph(0.032, 0, -0.04, 0, 1, 1, 1, 16, 12), silver);
      mk(bell, G.tor(0.014, 0.004, 0, -0.005, 0.025, 0, 0, 0), mat(0x9aa6c4, { rough: 0.3, metal: 0.8 }));
      mk(bell, G.sph(0.01, 0, -0.065, 0), mat(0x2a2f44, { rough: 0.4 }));
      sway(bell, { rz: 0.20, fz: 3.0, phz: 0.2, rx: 0.12, fx: 2.4, phx: 0.5, steerZ: 0.25 });
    }
    // black/white outfit
    chestPanel([G.sph(0.078, 0, 0.03, 0.146, 1.12, 1.25, 0.34)], white);
    mk(bodyG, G.tor(0.086, 0.014, 0, 0.10, 0.155, 0.9, 0, 0, 1.1, 1, 0.5), silver);
    chestBow(steel, 0, 0.155, 0.19, 0.88);
    skirtLayer({ rTop: 0.172, rBot: 0.268, h: 0.23, y: 0.0, mat: darkDeep, lace: true, laceMat: white, tube: 0.022 });
    skirtLayer({ rTop: 0.205, rBot: 0.30, h: 0.14, y: -0.13, mat: white, lace: true, laceMat: steel, tube: 0.017 });
    skirtLayer({ rTop: 0.24, rBot: 0.32, h: 0.07, y: -0.23, mat: darkDeep });
    addCuffs(white, steel, 0.105, 0.072, 0.10);
    addSocks(white, darkDeep, 0.070, 0.155, 0.16);
    wolfTail();
    return {
      overrides: {
        torso: dark, armUpper: dark, armFore: dark,
        thigh: mat(0x22263a, { rough: 0.7 }), shin: mat(0x22263a, { rough: 0.7 }),
        shoeUpper: darkDeep, shoeSole: mat(0xd8deee, { rough: 0.5, clear: 0.3 }), shoeAccent: silver, collar: darkDeep
      },
      iris: [0x5b8cff, 0x5b8cff],
      ribbon: [0x2a2f48, 0x4a5a9a, 0x6f8cff, 0xd0dcff],
      edge: accent
    };
  };

  /* ================================================================ */
  /* kimi — Kimi酱：银白长发 · 弯月彩虹三棱镜发饰                         */
  /* ================================================================ */
  builders.kimi = () => {
    const accent = 0x818cf8;
    const indigo = mat(0x3b3f8f, { rough: 0.52, clear: 0.42 });
    const indigoDeep = mat(0x262a66, { rough: 0.54, clear: 0.36 });
    const white = matWhite;
    const silver = matSilver;
    const cols = [0xf4f6ff, 0xdfe3ff, 0xb6bdff];
    hair({
      cols, yHi: 0.36, yLo: -0.66, bangs: { n: 6, len: 0.17, spread: 0.27, r: 0.046 },
      side: { len: 0.46, r: 0.058 }, back: { len: 0.62, count: 6, spread: 0.25, z: -0.17, wavy: 0.075, r: 0.066 },
      extras: (p) => {
        for (const sd of [1, -1]) curlLock(p, sd * 0.29, 0.03, 0.02, 0.50, 0.052, sd, cols, 0.36, -0.64);
        curlLock(p, 0.0, -0.01, -0.20, 0.62, 0.06, 1, cols, 0.36, -0.64);
      }
    });
    // crescent moon + rainbow prism hairpin on the right side
    {
      const g = grp(headG, -0.245, 0.145, 0.135, 0.05, -0.45, 0.3, 'moonPin');
      // crescent: tube along an arc + two pointed ends
      const arc = [];
      for (let k = 0; k <= 10; k++) {
        const a = -1.15 + (k / 10) * 2.3;
        arc.push([Math.cos(a) * 0.085, Math.sin(a) * 0.085, 0]);
      }
      const crescent = G.tube(arc, 0.024, 22, 8);
      mk(g, crescent, matGold);
      for (const a of [-1.15, 1.15]) mk(g, G.cone(0.026, 0.07, Math.cos(a) * 0.10, Math.sin(a) * 0.10, 0, 0.3, 0, a + (a < 0 ? -0.7 : 0.7), 1, 1, 1, 8), matGold);
      // rainbow prism triangle hanging below
      mk(g, BAKE(new THREE.ConeGeometry(0.045, 0.11, 3), 0.03, -0.145, 0.02, 0.1, 0.3, 0.2), matPearl);
      for (let k = 0; k < 3; k++) {
        mk(g, G.sph(0.014, 0.005 + k * 0.022, -0.20 - k * 0.012, 0.02, 1, 1, 1, 8, 6), mat([0xff8fb0, 0xffd58a, 0x8fffe0][k], { rough: 0.25, clear: 0.6, em: 0.25 }));
      }
      mk(g, G.tor(0.022, 0.006, 0.0, 0.08, 0, 0, 0, 0), silver);
      sway(g, { rz: 0.07, fz: 2.2, phz: 0.4, ry: 0.06, fy: 1.7, phy: 0.2 });
    }
    // dark blue/white starry dress
    chestPanel([G.sph(0.078, 0, 0.03, 0.146, 1.12, 1.25, 0.34)], white);
    mk(bodyG, G.tor(0.086, 0.014, 0, 0.10, 0.155, 0.9, 0, 0, 1.1, 1, 0.5), silver);
    chestBow(indigoDeep, 0, 0.155, 0.19, 0.9);
    mk(bodyG, BAKE(G.star(4, 0.034, 0.012, 0.01), 0, 0.045, 0.175, 0, 0, 0), matGold);
    skirtLayer({ rTop: 0.172, rBot: 0.268, h: 0.24, y: 0.0, mat: indigo, lace: true, laceMat: white, tube: 0.022 });
    skirtLayer({ rTop: 0.205, rBot: 0.30, h: 0.145, y: -0.14, mat: indigoDeep, lace: true, laceMat: silver, tube: 0.018 });
    skirtLayer({ rTop: 0.24, rBot: 0.32, h: 0.07, y: -0.24, mat: white });
    // moon & star embroidery on skirt
    for (const [x, y, z, s] of [[-0.13, -0.10, 0.255, 1], [0.12, -0.16, 0.25, 0.8], [0.02, -0.07, 0.27, 0.7]]) mk(lowerG, BAKE(G.star(4, 0.032 * s, 0.011 * s, 0.01), x, y, z, 0, 0, 0), silver);
    addCuffs(white, indigo, 0.105, 0.072, 0.10);
    addSocks(white, indigo, 0.070, 0.155, 0.17);
    return {
      overrides: {
        torso: indigo, armUpper: indigoDeep, armFore: indigoDeep,
        shoeUpper: indigoDeep, shoeSole: white, shoeAccent: silver, collar: indigoDeep
      },
      iris: [0x818cf8, 0x818cf8],
      ribbon: [0xc9d0ff, 0xe8ebff, 0xb9c4ff, 0xfff2d8],
      edge: accent
    };
  };

  /* ================================================================ */
  /* qwen — 千问酱：紫蓝麻花辫 · 贝雷帽 · 折扇 · 国风                     */
  /* ================================================================ */
  builders.qwen = () => {
    const accent = 0x7c5cfc;
    const violet = mat(0x5b48e0, { rough: 0.52, clear: 0.42 });
    const violetDeep = mat(0x3b2fa8, { rough: 0.55, clear: 0.36 });
    const pale = mat(0xf2efff, { rough: 0.62 });
    const white = matWhite;
    const cols = [0x4738c4, 0x6d5cff, 0xb7a8ff];
    hair({
      cols, yHi: 0.35, yLo: -0.62, bangs: { n: 6, len: 0.17, spread: 0.27, r: 0.047 },
      side: { len: 0.36, r: 0.055 }, back: { len: 0.46, count: 4, spread: 0.22, z: -0.17, wavy: 0.06, r: 0.066 },
      extras: (p) => {
        for (const sd of [1, -1]) {
          curlLock(p, sd * 0.28, 0.02, 0.03, 0.40, 0.05, sd, cols, 0.35, -0.60);
          // braid: chain of overlapping beads down the front-side
          const bc = [0x5f4cff, 0x8b7bff, 0xc9c0ff];
          for (let k = 0; k < 8; k++) {
            const t = k / 7;
            const bx = sd * (0.285 - t * 0.09), by = -0.10 - t * 0.40, bz = 0.11 - t * 0.02;
            const g = G.sph(0.048 - t * 0.008, bx, by, bz, 0.92, 1.0, 0.82, 14, 10);
            paintGrad(g, bc, -0.05, -0.56); p(g);
          }
          // braid tie
          const tie = G.tor(0.036, 0.011, sd * 0.195, -0.50, 0.09, 0, 0, 0);
          paintFlat(tie, 0xffd58a); p(tie);
        }
      }
    });
    // purple beret with gold ornament + feather
    const beret = grp(headG, -0.06, 0.285, 0.0, -0.12, -0.1, 0.22, 'qwenBeret');
    {
      mk(beret, G.sph(0.20, 0, 0.075, 0, 1.05, 0.46, 1.0, 18, 14), violet);
      mk(beret, G.sph(0.205, 0, 0.03, 0, 1.0, 0.16, 0.98, 18, 10), violetDeep);
      mk(beret, G.tor(0.188, 0.018, 0, 0.0, 0.0, Math.PI / 2, 0, 0, 1.0, 1, 0.96, TAU, 8, 34), violetDeep);
      mk(beret, G.sph(0.03, 0.0, 0.012, 0.192, 1.4, 0.7, 0.6), matGold);
      // gold ornament
      part(beret, [G.sph(0.038, -0.095, 0.10, 0.135, 1, 1, 0.6), BAKE(G.star(4, 0.046, 0.016, 0.012), -0.095, 0.10, 0.16, 0, 0, 0)], matGold);
      mk(beret, G.sph(0.018, -0.095, 0.10, 0.17), mat(0xff6b8a, { rough: 0.25, clear: 0.7, em: 0.25 }));
      // white feather on the left
      part(beret, [G.cap(0.02, 0.18, -0.17, 0.12, 0.05, 0.3, 0, 0.75, 0.9, 1.1, 0.4), G.cap(0.014, 0.12, -0.20, 0.18, 0.07, 0.4, 0, 0.95, 0.8, 1.0, 0.35)], white);
    }
    // Chinese-style pale/violet dress + gold frog buttons + sash
    {
      const c1 = G.cap(0.03, 0.21, 0.022, 0.135, 0.15, 0.2, 0, 0.55, 1, 1, 0.55);
      const c2 = G.cap(0.028, 0.17, -0.03, 0.125, 0.152, 0.2, 0, -0.62, 1, 1, 0.55);
      part(bodyG, [c1, c2], violetDeep);
      part(bodyG, [G.sph(0.016, 0.03, 0.11, 0.178), G.cap(0.008, 0.05, 0.03, 0.11, 0.182, 0, 0, Math.PI / 2 - 0.3)], matGold);
      chestBow(violet, 0, 0.16, 0.19, 0.85);
    }
    skirtLayer({ rTop: 0.172, rBot: 0.265, h: 0.24, y: 0.0, mat: violet, lace: true, laceMat: white, tube: 0.022 });
    skirtLayer({ rTop: 0.205, rBot: 0.30, h: 0.145, y: -0.14, mat: pale, lace: true, laceMat: matGold, tube: 0.016 });
    skirtLayer({ rTop: 0.24, rBot: 0.315, h: 0.07, y: -0.24, mat: violetDeep });
    apronPanel({ w: 0.14, h: 0.22, y: -0.15, z: 0.238, mat: pale });
    // gold cloud/wave trim at hem
    for (let k = 0; k < 6; k++) {
      const a = -1.05 + k * 0.42;
      mk(lowerG, G.sph(0.02, Math.sin(a) * 0.285, -0.29, Math.cos(a) * 0.285, 1.1, 0.8, 0.8), matGold);
    }
    addCuffs(pale, violetDeep, 0.10, 0.078, 0.115);
    addSocks(white, violet, 0.070, 0.155, 0.16);
    // folding fan at the left hip (folded pleats + gold pivot)
    hangProp(lowerG, -0.195, -0.02, 0.165, 'fan', (g) => {
      const geos = [];
      for (let k = 0; k < 7; k++) {
        geos.push(G.box(0.012, 0.24 - Math.abs(k - 3) * 0.012, 0.014, -0.05 + k * 0.016, -0.10, 0, 0, 0, -0.22 + k * 0.045));
      }
      part(g, geos, violet);
      part(g, [G.box(0.092, 0.022, 0.02, 0, 0.025, 0), G.sph(0.022, 0, 0.0, 0)], matGold);
      part(g, [G.cap(0.012, 0.17, 0.065, -0.06, 0, 0.1, 0, -0.25, 1, 1, 1)], mat(0xffd58a, { rough: 0.4, metal: 0.7 }));
      part(g, [G.tor(0.02, 0.006, 0, 0.055, 0), G.tor(0.015, 0.005, 0, 0.08, 0)], matGold);
    });
    return {
      overrides: {
        torso: pale, armUpper: violet, armFore: violet,
        shoeUpper: violetDeep, shoeSole: white, shoeAccent: matGold, collar: violetDeep
      },
      iris: [0x7c5cfc, 0x7c5cfc],
      ribbon: [0x6d5cff, 0x9a86ff, 0xffd58a, 0xfff2d8],
      edge: accent
    };
  };

  /* ================================================================ */
  /* qwq — QwQ酱：长春花紫双丸子头 · 问号呆毛 · 大眼 · 草稿板               */
  /* ================================================================ */
  builders.qwq = () => {
    const accent = 0xa78bfa;
    const peri = mat(0x8f86ff, { rough: 0.52, clear: 0.42 });
    const periDeep = mat(0x6357d8, { rough: 0.55, clear: 0.36 });
    const pale = mat(0xf4f0ff, { rough: 0.62 });
    const white = matWhite;
    const cols = [0x8f86ff, 0xa9a0ff, 0xd6ceff];
    hair({
      cols, yHi: 0.34, yLo: -0.42, bangs: { n: 6, len: 0.16, spread: 0.27, r: 0.048 },
      side: { len: 0.30, r: 0.055 }, back: { len: 0.30, count: 4, spread: 0.22, z: -0.16, wavy: 0.05, r: 0.064 },
      extras: (p) => {
        // twin buns + little curled ends + question-mark ahoge
        for (const sd of [1, -1]) {
          const b = G.sph(0.115, sd * 0.225, 0.285, -0.01, 1.0, 1.0, 0.95, 20, 14);
          paintGrad(b, cols, 0.40, 0.16); p(b);
          const b2 = G.sph(0.075, sd * 0.225, 0.36, -0.01, 1.0, 0.85, 1.0, 16, 12);
          paintGrad(b2, cols, 0.44, 0.26); p(b2);
          const c = G.tube([[sd * 0.225, 0.30, -0.08], [sd * 0.26, 0.22, -0.14], [sd * 0.27, 0.12, -0.14], [sd * 0.24, 0.06, -0.11]], 0.04, 14, 8);
          paintGrad(c, cols, 0.32, 0.02); p(c);
          const tie = G.tor(0.075, 0.02, sd * 0.225, 0.215, 0.0, 0.2, 0, 0, 1, 1, 1);
          paintFlat(tie, 0xff6b9a); p(tie);
        }
        // big question-mark ahoge
        const q = [];
        const qc = [0xf2eeff, 0xb9aeff, 0x8f86ff];
        const pts = [[0.02, 0.32, 0.02], [0.0, 0.40, 0.03], [0.05, 0.47, 0.035], [0.13, 0.49, 0.03], [0.18, 0.44, 0.02], [0.16, 0.37, 0.02], [0.10, 0.35, 0.025], [0.085, 0.31, 0.03]];
        const tube = G.tube(pts, 0.015, 26, 8); paintGrad(tube, qc, 0.5, 0.3); p(tube);
        const dot = G.sph(0.024, 0.085, 0.265, 0.03, 1, 1, 1, 12, 10); paintGrad(dot, qc, 0.5, 0.3); p(dot);
      }
    });
    // purple/white dress + apron + big bow
    chestPanel([G.sph(0.08, 0, 0.03, 0.146, 1.12, 1.25, 0.34)], white);
    mk(bodyG, G.tor(0.086, 0.014, 0, 0.10, 0.155, 0.9, 0, 0, 1.1, 1, 0.5), matGold);
    chestBow(periDeep, 0, 0.155, 0.19, 0.95);
    mk(bodyG, BAKE(G.star(4, 0.032, 0.011, 0.01), 0, 0.04, 0.178, 0, 0, 0), matGold);
    skirtLayer({ rTop: 0.172, rBot: 0.268, h: 0.23, y: 0.0, mat: peri, lace: true, laceMat: white, tube: 0.022 });
    skirtLayer({ rTop: 0.205, rBot: 0.30, h: 0.14, y: -0.13, mat: white, lace: true, laceMat: periDeep, tube: 0.016 });
    skirtLayer({ rTop: 0.24, rBot: 0.315, h: 0.07, y: -0.23, mat: periDeep });
    apronPanel({ w: 0.14, h: 0.21, y: -0.15, z: 0.238, mat: white });
    addCuffs(white, periDeep, 0.105, 0.072, 0.10);
    addSocks(white, peri, 0.070, 0.155, 0.16);
    // draft clipboard on the left back/hip
    hangProp(lowerG, -0.185, -0.01, 0.06, 'clipboard', (g) => {
      part(g, [G.box(0.16, 0.21, 0.018, 0, -0.11, 0, 0.1, 0.35, 0.06)], mat(0xb98a5a, { rough: 0.62 }));
      part(g, [G.box(0.13, 0.17, 0.006, 0, -0.105, 0.012, 0.1, 0.35, 0.06)], mat(0xfffdf6, { rough: 0.7 }));
      part(g, [G.tor(0.022, 0.006, -0.03, 0.0, 0.03, 0, 0, 0), G.tor(0.017, 0.005, -0.03, 0.02, 0.03, 0, 0, 0)], matGold);
      // little QwQ formulas (colored bars)
      for (let k = 0; k < 4; k++) part(g, [G.box(0.075 - k * 0.012, 0.010, 0.006, -0.012, -0.045 - k * 0.028, 0.02, 0.1, 0.35, 0.06)], mat([0x8f86ff, 0xff8fb0, 0x8fffe0, 0xffd58a][k], { rough: 0.6 }));
      part(g, [G.sph(0.02, 0.055, -0.06, 0.02), G.cap(0.007, 0.035, 0.055, -0.025, 0.02, 0, 0, 0.2)], mat(0xff6b9a, { rough: 0.5 }));
    });
    return {
      overrides: {
        torso: peri, armUpper: pale, armFore: pale,
        shoeUpper: periDeep, shoeSole: white, shoeAccent: matGold, collar: periDeep
      },
      iris: [0xa78bfa, 0xa78bfa],
      ribbon: [0x8f86ff, 0xb7a8ff, 0xe0d8ff, 0xfff2d8],
      edge: accent
    };
  };

  /* ================================================================ */
  /* yuanbao — 元宝酱：薄荷绿双金元宝发髻 · 太极发带 · 小企鹅包            */
  /* ================================================================ */
  builders.yuanbao = () => {
    const accent = 0x10b981;
    const green = mat(0x2f9e7a, { rough: 0.52, clear: 0.4 });
    const greenDeep = mat(0x1f7a5e, { rough: 0.55, clear: 0.34 });
    const mint = mat(0x9fffe0, { rough: 0.55 });
    const white = matWhite;
    const cols = [0x3fd69a, 0x6fe8b4, 0xb6ffdc];
    hair({
      cols, yHi: 0.35, yLo: -0.64, bangs: { n: 6, len: 0.17, spread: 0.27, r: 0.047 },
      side: { len: 0.42, r: 0.056 }, back: { len: 0.58, count: 5, spread: 0.25, z: -0.17, wavy: 0.07, r: 0.068 },
      extras: (p) => {
        for (const sd of [1, -1]) curlLock(p, sd * 0.29, 0.03, 0.02, 0.46, 0.054, sd, cols, 0.35, -0.62);
        curlLock(p, 0.0, -0.01, -0.19, 0.56, 0.06, 1, cols, 0.35, -0.62);
      }
    });
    // twin golden ingot buns (元宝) on top
    for (const sd of [1, -1]) {
      const g = grp(headG, sd * 0.21, 0.30, 0.005, 0, 0, -sd * 0.25, 'ingot' + sd);
      part(g, [
        G.sph(0.115, 0, 0.025, 0, 1.0, 0.85, 0.95, 18, 12),
        G.sph(0.085, 0, 0.06, 0, 1.05, 0.72, 0.92, 16, 10),
        G.tor(0.088, 0.014, 0, 0.085, 0, 0, 0, 0, 1.0, 1.0, 0.9, Math.PI * 1.2, 6, 22),
        G.sph(0.03, 0, 0.12, 0, 1, 0.8, 1)
      ], mat(0xffd58a, { rough: 0.24, metal: 0.9, clear: 0.4 }));
      mk(g, G.tor(0.09, 0.022, 0, -0.045, 0, Math.PI / 2, 0, 0, 1, 1, 0.95), mat(0x35b98a, { rough: 0.58 }));
      sway(g, { rz: 0.05, fz: 2.0, phz: 0.3, dy: 0.008, fdy: 2.2, phdy: 0.2 });
    }
    // red/blue tai chi headband + yin-yang disc
    {
      const band = grp(headG, 0, 0.265, 0.0, -0.16, 0, 0, 'taijiBand');
      mk(band, G.tor(0.293, 0.026, 0, 0, 0, Math.PI / 2, 0, 0, 1.02, 1, 0.98, TAU, 8, 36), mat(0xff5a4a, { rough: 0.55 }));
      mk(band, G.tor(0.297, 0.026, 0, 0.0, 0.0, Math.PI / 2, 0, 0, 1.02, 1, 0.98, Math.PI * 0.85, 8, 20), mat(0x2b6cff, { rough: 0.55 }));
      const disc = mk(band, BAKE(new THREE.CircleGeometry(0.064, 28), 0, -0.02, 0.278, 0, 0, 0, 1, 1, 1), matYinYang);
      mk(band, BAKE(new THREE.TorusGeometry(0.064, 0.009, 6, 26), 0, -0.02, 0.281, 0, 0, 0), matGold);
      // red/blue ribbons fluttering from the sides
      for (const sd of [1, -1]) {
        part(band, [G.cap(0.024, 0.16, sd * 0.25, -0.05, 0.02, 0.3, 0, sd * 0.7, 1, 1, 0.42)], sd > 0 ? mat(0xff5a4a, { rough: 0.6 }) : mat(0x2b6cff, { rough: 0.6 }));
      }
      sway(band, { rz: 0.02, fz: 1.7, phz: 0.2 });
      void disc;
    }
    // green/white outfit with gold trim
    chestPanel([G.sph(0.08, 0, 0.03, 0.146, 1.12, 1.25, 0.34)], white);
    mk(bodyG, G.tor(0.088, 0.014, 0, 0.10, 0.155, 0.9, 0, 0, 1.1, 1, 0.5), matGold);
    chestBow(greenDeep, 0, 0.155, 0.19, 0.9);
    mk(bodyG, G.sph(0.022, 0, 0.045, 0.175, 1, 1, 0.8), matGold);
    skirtLayer({ rTop: 0.172, rBot: 0.268, h: 0.235, y: 0.0, mat: green, lace: true, laceMat: white, tube: 0.022 });
    skirtLayer({ rTop: 0.205, rBot: 0.30, h: 0.14, y: -0.14, mat: mint, lace: true, laceMat: matGold, tube: 0.016 });
    skirtLayer({ rTop: 0.24, rBot: 0.315, h: 0.07, y: -0.23, mat: greenDeep });
    for (let k = 0; k < 5; k++) {
      const a = -0.8 + k * 0.4;
      mk(lowerG, BAKE(G.star(4, 0.026, 0.009, 0.008), Math.sin(a) * 0.28, -0.285, Math.cos(a) * 0.28, 0, a, 0), matGold);
    }
    addCuffs(white, greenDeep, 0.105, 0.072, 0.10);
    addSocks(white, green, 0.070, 0.155, 0.16);
    // little penguin bag at the right hip
    hangProp(lowerG, -0.205, -0.03, 0.165, 'penguinBag', (g) => {
      // strap
      part(g, [G.tube([[0, 0.10, 0], [0.02, 0.14, 0.0], [0.05, 0.12, 0.0]], 0.009, 10, 6)], mat(0x2a2c34, { rough: 0.6 }));
      // body + wings + eyes (merged dark)
      part(g, [
        G.sph(0.075, 0, -0.075, 0, 0.92, 1.12, 0.86, 18, 14),
        G.sph(0.03, 0.075, -0.07, 0.0, 0.5, 1.15, 0.7, 10, 8),
        G.sph(0.03, -0.075, -0.07, 0.0, 0.5, 1.15, 0.7, 10, 8),
        G.sph(0.011, 0.026, -0.035, 0.062, 1, 1, 0.8, 8, 6),
        G.sph(0.011, -0.026, -0.035, 0.062, 1, 1, 0.8, 8, 6)
      ], mat(0x1e2028, { rough: 0.5, clear: 0.2 }));
      mk(g, G.sph(0.055, 0, -0.085, 0.032, 0.86, 1.02, 0.72, 16, 12), mat(0xfff8f0, { rough: 0.65 }));
      // beak + feet (merged orange)
      part(g, [
        G.cone(0.018, 0.038, 0, -0.065, 0.075, 1.35, 0, 0, 1, 1, 0.8, 8),
        G.sph(0.024, 0.032, -0.17, 0.03, 1.1, 0.45, 1.3, 10, 8),
        G.sph(0.024, -0.032, -0.17, 0.03, 1.1, 0.45, 1.3, 10, 8)
      ], mat(0xffb347, { rough: 0.45 }));
      // gold ingot charm on the bag
      mk(g, G.sph(0.018, 0.0, -0.115, 0.075, 1.3, 0.7, 0.6), matGold);
    });
    return {
      overrides: {
        torso: green, armUpper: green, armFore: green,
        shoeUpper: greenDeep, shoeSole: white, shoeAccent: matGold, collar: greenDeep
      },
      iris: [0x10b981, 0x10b981],
      ribbon: [0x10b981, 0x4fe0a8, 0xffd58a, 0xfff2d8],
      edge: accent
    };
  };

  /* ================================================================ */
  /* v2.1 overseas riders — shared parts                              */
  /* ================================================================ */
  function addMaidHeaddress(n = 11, spread = 1.32, puffMat = matWhite, bandMat = null) {
    const puffs = [];
    for (let i = 0; i < n; i++) {
      const a = -spread + (i / (n - 1)) * spread * 2;
      puffs.push(G.sph(0.048, Math.sin(a) * 0.275, 0.292 - Math.abs(a) * 0.03, -0.035 + Math.cos(a) * 0.075, 1.0, 0.92, 0.68, 12, 10));
      puffs.push(G.sph(0.032, Math.sin(a) * 0.30, 0.275 - Math.abs(a) * 0.03, -0.03 + Math.cos(a) * 0.075, 0.9, 0.8, 0.6, 10, 8));
    }
    part(headG, puffs, puffMat);
    if (bandMat) mk(headG, G.tor(0.292, 0.016, 0, 0.268, -0.03, Math.PI / 2 - 0.13, 0, 0, 1.03, 1, 0.62), bandMat);
  }

  function addFlower(x, y, z, s = 1, o = {}) {
    const g = grp(headG, x, y, z, o.rx || 0, o.ry || 0, o.rz || 0, 'flower');
    const n = o.petals ?? 10;
    const petals = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU;
      petals.push(G.sph(0.038 * s, Math.cos(a) * 0.062 * s, Math.sin(a) * 0.062 * s, 0, 1.35, 0.72, 0.42, 0, 0, a, 12, 8));
    }
    part(g, petals, mat(o.color ?? 0xff9a3c, { rough: 0.6, clear: 0.22 }));
    if (o.ring) {
      const p2 = [];
      for (let k = 0; k < n; k++) {
        const a = ((k + 0.5) / n) * TAU;
        p2.push(G.sph(0.028 * s, Math.cos(a) * 0.046 * s, Math.sin(a) * 0.046 * s, -0.008, 1.2, 0.68, 0.4, 0, 0, a, 10, 8));
      }
      part(g, p2, mat(o.ring, { rough: 0.62, clear: 0.2 }));
    }
    mk(g, G.sph(0.036 * s, 0, 0, 0.014 * s, 1, 1, 0.7, 14, 10), mat(o.center ?? 0x8a4a22, { rough: 0.62 }));
    if (o.bow) part(g, bowGeos(0, -0.08 * s, 0.0, 0.82 * s, [0, 0, 0]), mat(o.bow, { rough: 0.55, clear: 0.25 }));
    if (o.tassel) {
      part(g, [G.cap(0.011 * s, 0.10 * s, 0.025 * s, -0.18 * s, 0.01, 0, 0, 0.18, 1, 1, 1), G.sph(0.02 * s, 0.03 * s, -0.245 * s, 0.01)], mat(o.tassel, { rough: 0.45, metal: 0.35 }));
    }
    return g;
  }

  // Claude-style starburst emblem (rays + center), in the XY plane facing +Z
  function starburstGeos(x, y, z, r, rays = 8, thick = 0.0085, depth = 0.012) {
    const L = [];
    for (let k = 0; k < rays; k++) {
      const a = (k / rays) * TAU + 0.18;
      const len = r * (k % 2 ? 0.64 : 1.0);
      L.push(G.cap(thick, Math.max(0.004, len - thick * 2), x + Math.cos(a) * len * 0.52, y + Math.sin(a) * len * 0.52, z, 0, 0, a - Math.PI / 2, 1, 1, depth / thick));
    }
    L.push(G.sph(r * 0.30, x, y, z + 0.002, 1, 1, 0.72, 12, 8));
    return L;
  }

  // long twin tail for copilot / grok
  function addTwinTail(p, cols, sd, len, r, yHi, yLo) {
    const pts = [
      [sd * 0.24, 0.12, -0.02],
      [sd * 0.37, 0.08, -0.04],
      [sd * 0.47, -0.06, -0.05],
      [sd * 0.48, -len * 0.46, -0.06],
      [sd * 0.44, -len * 0.78, -0.045],
      [sd * 0.38, -len, -0.02]
    ];
    const g = G.tube(pts, r, 24, 10);
    paintGrad(g, cols, yHi, yLo); p(g);
    const tip = G.sph(r * 0.92, sd * 0.38, -len, -0.02, 1, 1.15, 1, 10, 8);
    paintGrad(tip, cols, yHi, yLo); p(tip);
    curlLock(p, sd * 0.30, 0.06, 0.02, len * 0.5, r * 0.72, sd, cols, yHi, yLo);
  }

  // loose hoodie: hood + kangaroo pocket + drawstrings + Claude starburst (+ optional fireworks)
  function addHoodie(o) {
    const color = o.color;
    const deep = o.deep || color;
    const cord = o.cord || matWhite;
    part(bodyG, [
      G.sph(0.125, 0, 0.165, -0.115, 1.28, 0.86, 0.88, 16, 12),
      G.tor(0.135, 0.042, 0, 0.215, -0.015, Math.PI / 2 - 0.42, 0, 0, 1.12, 1, 0.86, TAU, 8, 28)
    ], deep);
    part(bodyG, [G.sph(0.088, 0, -0.105, 0.162, 1.28, 0.62, 0.34, 18, 10)], deep);
    part(bodyG, [G.cap(0.007, 0.14, 0, -0.056, 0.192, 0, 0, Math.PI / 2 - 0.08, 1, 1, 0.7)], color);
    for (const sd of [1, -1]) {
      part(bodyG, [G.tube([[sd * 0.04, 0.175, 0.13], [sd * 0.055, 0.11, 0.17], [sd * 0.05, 0.035, 0.188]], 0.0065, 12, 6)], cord);
      mk(bodyG, G.sph(0.011, sd * 0.05, 0.022, 0.19, 1, 1.5, 1, 8, 6), matGold);
    }
    // big Claude starburst on the BACK of the hoodie (chase-cam readable); chest carries the badge / card
    const backMat = o.emblem || mat(0xfff3e0, { rough: 0.6, em: 0.08 });
    if (o.firework) {
      // "花火" fireworks: gold/coral bursts on the back + one small burst on the visible right chest gap
      for (const [x, y, z, r, c] of [[0, 0.015, -0.178, 0.10, 0xffd58a], [0.085, -0.055, -0.182, 0.048, 0xff9a5a]]) {
        part(bodyG, starburstGeos(x, y, z, r, 8, 0.008, 0.014), mat(c, { rough: 0.4, em: 0.55 }));
      }
      for (const [x, y, z, r, c] of [[0.088, 0.085, 0.185, 0.036, 0xffd58a]]) {
        part(bodyG, starburstGeos(x, y, z, r, 8, 0.006, 0.01), mat(c, { rough: 0.4, em: 0.5 }));
      }
    } else {
      part(bodyG, starburstGeos(0, 0.01, -0.176, 0.10, 8, 0.011, 0.016), backMat);
      // small chest burst on the right-front (visible in the gap between the arms)
      part(bodyG, starburstGeos(0.088, 0.085, 0.185, 0.04, 8, 0.007, 0.011), backMat);
    }
  }

  function backBow(m, trim, s = 1.15, z = -0.19) {
    part(lowerG, bowGeos(0, -0.015, z, s, [0, Math.PI, 0]), m);
    if (trim) mk(lowerG, G.sph(0.03 * s, 0, -0.015, z - 0.018, 1, 1, 0.8, 10, 8), trim);
  }

  function addClippy(x, y, z, s = 1, rot = [0.1, -0.35, 0.25]) {
    const g = grp(headG, x, y, z, rot[0], rot[1], rot[2], 'clippy');
    g.scale.setScalar(s);
    const wire = [];
    wire.push(G.tube([[-0.035, 0.10, 0], [0.035, 0.10, 0], [0.052, 0.07, 0], [0.052, -0.085, 0], [0.022, -0.125, 0], [-0.022, -0.125, 0], [-0.052, -0.085, 0], [-0.052, 0.045, 0], [-0.03, 0.072, 0], [0.0, 0.072, 0]], 0.012, 20, 8));
    wire.push(G.tube([[0.02, 0.045, 0], [0.02, -0.05, 0], [0.0, -0.075, 0], [-0.02, -0.05, 0], [-0.02, 0.02, 0]], 0.011, 16, 8));
    part(g, wire, mat(0xbfcde6, { rough: 0.28, metal: 0.72, clear: 0.35 }));
    const eyes = [], pupils = [], hl = [];
    for (const sd of [1, -1]) {
      eyes.push(G.sph(0.036, sd * 0.031, 0.062, 0.022, 1, 1, 0.8, 16, 12));
      pupils.push(G.sph(0.018, sd * 0.031 - 0.004, 0.060, 0.046, 1, 1.1, 0.7, 12, 10));
      hl.push(G.sph(0.007, sd * 0.031 - 0.010, 0.070, 0.059, 1, 1, 0.7, 8, 6));
    }
    part(g, eyes, mat(0xffffff, { rough: 0.25, em: 0.15 }));
    part(g, pupils, mat(0x14141c, { rough: 0.15 }));
    part(g, hl, mat(0xffffff, { rough: 0.2, em: 0.4 }));
    return g;
  }

  function addBatWings(s = 1) {
    const g = grp(headG, 0, 0, 0, 0, 0, 0, 'batWings');
    for (const sd of [1, -1]) {
      const geos = [
        G.sph(0.06 * s, sd * 0.315, 0.195, 0.02, 1.15, 0.8, 0.55, 12, 8),
        G.cone(0.045 * s, 0.17 * s, sd * 0.365, 0.165, 0.02, 0, 0, -sd * 1.30, 1, 1, 0.45, 10),
        G.cone(0.04 * s, 0.15 * s, sd * 0.375, 0.12, 0.02, 0, 0, -sd * 1.72, 1, 1, 0.45, 10),
        G.cone(0.032 * s, 0.12 * s, sd * 0.35, 0.085, 0.02, 0, 0, -sd * 2.12, 1, 1, 0.45, 10),
        G.sph(0.016 * s, sd * 0.32, 0.24, 0.03, 1, 1, 0.7, 8, 6)
      ];
      part(g, geos, mat(0x211d2a, { rough: 0.5, clear: 0.25 }));
      part(g, [G.sph(0.016 * s, sd * 0.305, 0.255, 0.035, 1.2, 0.8, 0.7, 8, 6)], matGold);
    }
    return g;
  }

  function addCrown(x, y, z, s = 1) {
    const g = grp(headG, x, y, z, 0.06, 0, -0.12, 'crown');
    const dark = mat(0x1e1a26, { rough: 0.42, metal: 0.35, clear: 0.35 });
    const geos = [G.tor(0.075 * s, 0.022 * s, 0, 0, 0, Math.PI / 2, 0, 0, 1.0, 1, 0.92, TAU, 8, 24)];
    const tips = [];
    for (let k = 0; k < 5; k++) {
      const a = -1.2 + k * 0.6;
      geos.push(G.cone(0.026 * s, 0.10 * s, Math.sin(a) * 0.07 * s, 0.075 * s, Math.cos(a) * 0.065 * s, 0, 0, 0, 1, 1, 0.8, 8));
      tips.push(G.sph(0.018 * s, Math.sin(a) * 0.07 * s, 0.135 * s, Math.cos(a) * 0.065 * s, 1, 1, 1, 8, 6));
    }
    part(g, geos, dark);
    part(g, tips, matGold);
    return g;
  }

  function addGoggles(x, y, z, s = 1) {
    const g = grp(headG, x, y, z, -0.32, 0.06, 0.14, 'techVisor');
    const dark = mat(0x14161a, { rough: 0.35, metal: 0.4, clear: 0.5 });
    const green = mat(0x8dff2a, { em: 1.0, rough: 0.28 });
    part(g, [
      G.sph(0.075 * s, 0, 0.02, 0.02, 2.3, 0.8, 0.8, 20, 12),
      G.tor(0.10 * s, 0.018 * s, 0.0, 0.0, -0.02, Math.PI / 2, 0, 0, 1.5, 1, 1.1, TAU, 8, 26),
      G.box(0.20 * s, 0.04 * s, 0.05 * s, 0, 0.02, -0.09)
    ], dark);
    part(g, [
      G.sph(0.055 * s, 0, 0.028, 0.075, 2.1, 0.72, 0.42, 18, 10),
      G.box(0.16 * s, 0.012 * s, 0.012 * s, 0, 0.065, 0.05),
      G.sph(0.02 * s, 0.14 * s, 0.02, 0.035, 1, 1, 0.8, 8, 6),
      G.sph(0.02 * s, -0.14 * s, 0.02, 0.035, 1, 1, 0.8, 8, 6)
    ], green);
    return g;
  }

  function addStockingBand(colorMat, y = 0.145, r = 0.081) {
    for (const s of ['R', 'L']) mk(P.legs[s].thigh, G.tor(r, 0.013, 0, y, 0, Math.PI / 2, 0, 0, 1, 1, 1, TAU, 6, 22), colorMat);
  }

  function addLatte() {
    const porcelain = mat(0xfff8f0, { rough: 0.32, clear: 0.55 });
    // cup clipped on the left side of the handlebar / frame so it reads in the front 3/4
    hangProp(lowerG, -0.32, -0.06, 0.56, 'latte', (g) => {
      g.scale.setScalar(0.9);
      part(g, [G.tube([[0.14, 0.02, -0.06], [0.08, 0.0, -0.12], [0.02, -0.02, -0.16]], 0.008, 12, 6)], mat(0x7a4a30, { rough: 0.6 }));
      part(g, [
        G.cyl(0.078, 0.014, 0, 0.02, 0, 0, 0, 0, 1, 1, 1, 22),
        G.cyl(0.048, 0.074, 0, 0.064, 0, 0, 0, 0, 1, 1, 1, 20),
        G.tor(0.030, 0.009, 0.058, 0.064, 0, 0, 0, 0, 0.55, 1, 1, TAU, 6, 18)
      ], porcelain);
      mk(g, G.cyl(0.042, 0.006, 0, 0.103, 0, 0, 0, 0, 1, 1, 1, 20), mat(0x9a5a32, { rough: 0.5 }));
      const art = [];
      for (const sd of [1, -1]) art.push(G.sph(0.019, sd * 0.013, 0.107, 0.019, 1.1, 0.55, 0.9, 10, 8));
      art.push(G.cone(0.018, 0.044, 0, 0.107, -0.014, 0, 0, 0, 1, 1, 0.7, 8));
      part(g, art, mat(0xfff3df, { rough: 0.55, em: 0.1 }));
      for (let k = 0; k < 3; k++) mk(g, G.sph(0.013 - k * 0.003, 0.014 + k * 0.012, 0.155 + k * 0.034, 0, 1, 1, 0.8, 8, 6), mat(0xfff8f0, { rough: 0.8, em: 0.18 }));
    });
  }

  function addGpuProp() {
    const dark = mat(0x262b33, { rough: 0.32, metal: 0.65, clear: 0.5 });
    const green = mat(0x8dff2a, { em: 1.0, rough: 0.28 });
    const silver = matSilver;
    hangProp(lowerG, -0.37, 0.02, 0.14, 'gpu', (g) => {
      // strap from the hip + glowing card outboard left so it reads from the front 3/4 and chase cams
      part(g, [G.tube([[0.21, 0.03, -0.02], [0.12, 0.03, -0.01], [0.04, 0.02, 0.0]], 0.012, 12, 6)], mat(0x1f2228, { rough: 0.45, metal: 0.2, clear: 0.3 }));
      const c = grp(g, 0, 0, 0, 0.04, 0.42, 0.14, 'gpuCard');
      c.scale.setScalar(1.06);
      part(c, [
        G.box(0.17, 0.25, 0.034, 0, -0.15, 0),
        G.box(0.19, 0.045, 0.05, 0, -0.015, 0),
        G.box(0.036, 0.20, 0.042, -0.10, -0.15, 0)
      ], dark);
      const gl = [];
      for (const fy of [-0.085, -0.205]) {
        gl.push(G.tor(0.062, 0.008, 0, fy, 0.02, 0, 0, 0, 1, 1, 1, TAU, 6, 24));
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * TAU;
          gl.push(G.box(0.032, 0.052, 0.01, Math.cos(a) * 0.032, fy + Math.sin(a) * 0.032, 0.018, 0, 0, a));
        }
        gl.push(G.sph(0.019, 0, fy, 0.022, 1, 1, 0.7, 10, 8));
      }
      gl.push(G.box(0.15, 0.012, 0.012, 0, -0.048, 0.02));
      gl.push(G.box(0.012, 0.20, 0.012, 0.082, -0.15, 0.02));
      gl.push(G.box(0.13, 0.010, 0.012, 0, -0.275, 0.02));
      part(c, gl, green);
      part(c, [G.box(0.135, 0.02, 0.02, 0.01, -0.29, 0), G.box(0.04, 0.03, 0.05, 0.10, -0.01, 0)], silver);
    });
  }

  /* ================================================================ */
  /* claude — Claude酱：暖橙卷发 · 雏菊女仆 · 拉花拿铁                   */
  /* ================================================================ */
  builders.claude = () => {
    const accent = 0xd97757;
    const orange = mat(0xe0703a, { rough: 0.55, clear: 0.35 });
    const orangeDeep = mat(0xb8542a, { rough: 0.58, clear: 0.28 });
    const orangeLight = mat(0xffb066, { rough: 0.52, clear: 0.3 });
    const cream = mat(0xfff3e0, { rough: 0.62, clear: 0.15 });
    const brown = mat(0x5a3826, { rough: 0.62, clear: 0.2 });
    const white = matWhite;
    const cols = [0xffb066, 0xf58f52, 0xe0663c];
    hair({
      cols, yHi: 0.35, yLo: -0.64, bangs: { n: 7, len: 0.15, spread: 0.27, r: 0.040 },
      side: { len: 0.42, r: 0.056 }, back: { len: 0.58, count: 6, spread: 0.25, z: -0.17, wavy: 0.085, r: 0.064 },
      extras: (p) => {
        for (const sd of [1, -1]) {
          curlLock(p, sd * 0.27, 0.04, 0.04, 0.42, 0.052, sd, cols, 0.35, -0.62);
          curlLock(p, sd * 0.30, -0.03, -0.05, 0.46, 0.05, sd, cols, 0.35, -0.62);
        }
        curlLock(p, 0.0, 0.02, -0.19, 0.50, 0.054, 1, cols, 0.35, -0.62);
        const ah = G.tube([[0.02, 0.31, 0.02], [0.05, 0.40, 0.03], [0.11, 0.44, 0.02], [0.16, 0.41, 0.0]], 0.012, 12, 6);
        paintGrad(ah, cols, 0.42, 0.30); p(ah);
      }
    });
    addMaidHeaddress(11, 1.32, white, mat(0xfff3e0, { rough: 0.62 }));
    addFlower(-0.245, 0.235, 0.115, 1.02, { color: 0xff9a3c, ring: 0xffc46e, center: 0x8a4a22, bow: 0x2e2420, tassel: 0xffd58a, rx: 0.05, ry: -0.35, rz: 0.25 });
    part(headG, bowGeos(0.25, 0.225, 0.10, 0.8, [0, 0.4, -0.35]), orange);
    backBow(cream, orangeDeep, 1.2, -0.195);
    // orange maid dress + cream apron
    chestPanel([G.sph(0.082, 0, 0.028, 0.146, 1.12, 1.28, 0.34)], cream);
    mk(bodyG, G.tor(0.085, 0.014, 0, 0.105, 0.155, 0.9, 0, 0, 1.1, 1, 0.5), matGold);
    chestBow(orangeDeep, 0, 0.158, 0.19, 0.85);
    for (let k = 0; k < 3; k++) mk(bodyG, G.sph(0.012, 0, 0.048 - k * 0.045, 0.176 - k * 0.008), matGold);
    skirtLayer({ rTop: 0.172, rBot: 0.262, h: 0.23, y: 0.0, mat: orange, lace: true, laceMat: cream, tube: 0.024 });
    skirtLayer({ rTop: 0.205, rBot: 0.298, h: 0.14, y: -0.14, mat: cream, lace: true, laceMat: orangeLight, tube: 0.018 });
    skirtLayer({ rTop: 0.235, rBot: 0.315, h: 0.07, y: -0.24, mat: brown });
    apronPanel({ w: 0.15, h: 0.225, y: -0.15, z: 0.238, mat: cream });
    part(lowerG, [G.sph(0.026, 0, -0.125, 0.262, 1.1, 0.85, 0.32), G.cone(0.02, 0.045, 0, -0.165, 0.262, 0, 0, 0, 1, 1, 0.4, 8)], orangeDeep);
    addCuffs(cream, orange, 0.105, 0.072, 0.10);
    addSocks(cream, orange, 0.070, 0.155, 0.16);
    addLatte();
    return {
      overrides: { torso: orange, armUpper: orange, armFore: orange, shoeUpper: brown, shoeSole: cream, shoeAccent: matGold, collar: orangeDeep },
      iris: [0xff9a4a, 0xff9a4a],
      ribbon: [0xe0703a, 0xf59a5a, 0xffc98a, 0xfff2dc],
      edge: accent
    };
  };

  /* ================================================================ */
  /* claude-fish — 克劳德鱼：橙发鲸鳍耳 · 暖橙卫衣 · Claude 工牌 · 圆鲸尾   */
  /* ================================================================ */
  builders['claude-fish'] = () => {
    const accent = 0xfb923c;
    const hoodie = mat(0xf08a4a, { rough: 0.62, clear: 0.22 });
    const hoodieDeep = mat(0xd9723a, { rough: 0.64, clear: 0.2 });
    const cream = mat(0xfff3e0, { rough: 0.64 });
    const shorts = mat(0x2c2833, { rough: 0.7 });
    const orangeAcc = mat(0xff9a52, { rough: 0.5, clear: 0.3 });
    const white = matWhite;
    const cols = [0xffab5e, 0xff8a4a, 0xf06a3a];
    hair({
      cols, yHi: 0.34, yLo: -0.40, bangs: { n: 7, len: 0.145, spread: 0.27, r: 0.041 },
      side: { len: 0.24, r: 0.052 }, back: { len: 0.26, count: 5, spread: 0.23, z: -0.16, wavy: 0.07, r: 0.06 },
      extras: (p) => {
        for (const sd of [1, -1]) {
          curlLock(p, sd * 0.27, 0.04, 0.04, 0.24, 0.052, sd, cols, 0.34, -0.38);
          curlLock(p, sd * 0.30, -0.03, -0.05, 0.26, 0.05, sd, cols, 0.34, -0.38);
        }
        curlLock(p, 0.0, 0.03, -0.19, 0.27, 0.052, 1, cols, 0.34, -0.38);
        const ah = G.tube([[0.02, 0.31, 0.02], [0.05, 0.40, 0.03], [0.11, 0.44, 0.02], [0.17, 0.41, 0.0]], 0.012, 12, 6);
        paintGrad(ah, cols, 0.42, 0.30); p(ah);
      }
    });
    // orange whale-fin ears
    {
      const fins = [];
      for (const sd of [1, -1]) {
        const g1 = G.sph(0.115, sd * 0.345, -0.045, 0.065, 0.44, 1.12, 0.86, 0, 0, sd * 0.86, 16, 14);
        paintGrad(g1, cols, 0.10, -0.26); fins.push(g1);
        const g2 = G.sph(0.062, sd * 0.372, -0.085, 0.095, 0.52, 1.0, 0.82, 0, 0, sd * 1.02, 12, 10);
        paintGrad(g2, [0xffe0b8, 0xfff6e8], 0.02, -0.20); fins.push(g2);
      }
      col(headG, fins, matHair);
    }
    addFlower(-0.25, 0.235, 0.11, 0.82, { color: 0xff9a3c, ring: 0xffc46e, center: 0x8a4a22, bow: 0x2e2420, rx: 0.05, ry: -0.35, rz: 0.25 });
    // loose orange hoodie + Claude starburst (back) + white ID badge clipped at the waistband
    addHoodie({ color: hoodie, deep: hoodieDeep, cord: cream, emblem: mat(0xfff3e0, { rough: 0.6, em: 0.1 }) });
    hangProp(lowerG, -0.088, 0.005, 0.21, 'claudeBadge', (g) => {
      part(g, [
        G.tube([[-0.022, 0.02, -0.01], [-0.022, -0.01, 0.005], [0, -0.028, 0.012]], 0.006, 10, 6),
        G.tube([[0.022, 0.02, -0.01], [0.022, -0.01, 0.005], [0, -0.028, 0.012]], 0.006, 10, 6)
      ], mat(0x2a2a34, { rough: 0.7 }));
      part(g, [G.box(0.082, 0.108, 0.012, 0, -0.086, 0.012, 0.04, 0, 0)], white);
      part(g, starburstGeos(0, -0.086, 0.021, 0.042, 8, 0.008, 0.011), mat(0xe8773a, { rough: 0.45, em: 0.2 }));
      part(g, [G.box(0.032, 0.02, 0.016, 0, -0.029, 0.018)], mat(0x2a2a34, { rough: 0.7 }));
    });
    // dark shorts + white/orange chunky sneakers
    skirtLayer({ rTop: 0.174, rBot: 0.22, h: 0.15, y: 0.0, mat: shorts, lace: true, laceMat: cream, tube: 0.016 });
    skirtLayer({ rTop: 0.20, rBot: 0.235, h: 0.06, y: -0.13, mat: mat(0x211e27, { rough: 0.7 }) });
    addCuffs(hoodieDeep, cream, 0.105, 0.076, 0.11);
    addSocks(cream, orangeAcc, 0.070, 0.155, 0.16);
    whaleTail([0xff8a3c, 0xffab5c, 0xffe0b0], 1.16);
    return {
      overrides: { torso: hoodie, armUpper: hoodie, armFore: hoodie, shoeUpper: orangeAcc, shoeSole: cream, shoeAccent: white, collar: hoodieDeep },
      iris: [0xff9a4c, 0xff9a4c],
      ribbon: [0xf08a4a, 0xffab5c, 0xffd58a, 0xfff2dc],
      edge: accent
    };
  };

  /* ================================================================ */
  /* claude-opus — Opus大小姐：暖橙长发 · 花火卫衣 · 黑丝老爹鞋 · 小黄牌    */
  /* ================================================================ */
  builders['claude-opus'] = () => {
    const accent = 0xea580c;
    const hoodie = mat(0xe87038, { rough: 0.62, clear: 0.24 });
    const hoodieDeep = mat(0xc4582a, { rough: 0.64, clear: 0.2 });
    const cream = mat(0xfff3e6, { rough: 0.58, clear: 0.2 });
    const black = mat(0x1c1a20, { rough: 0.7 });
    const blackSoft = mat(0x22202a, { rough: 0.62, clear: 0.18 });
    const orangeAcc = mat(0xff9a52, { rough: 0.5, clear: 0.3 });
    const white = matWhite;
    const cols = [0xffa05a, 0xe8703c, 0xc84a28];
    hair({
      cols, yHi: 0.35, yLo: -0.68, bangs: { n: 7, len: 0.16, spread: 0.27, r: 0.041 },
      side: { len: 0.46, r: 0.056 }, back: { len: 0.62, count: 6, spread: 0.25, z: -0.17, wavy: 0.085, r: 0.064 },
      extras: (p) => {
        for (const sd of [1, -1]) {
          curlLock(p, sd * 0.27, 0.04, 0.04, 0.46, 0.052, sd, cols, 0.35, -0.66);
          curlLock(p, sd * 0.30, -0.03, -0.05, 0.50, 0.05, sd, cols, 0.35, -0.66);
        }
        curlLock(p, 0.0, 0.02, -0.19, 0.54, 0.054, 1, cols, 0.35, -0.66);
        const ah = G.tube([[0.02, 0.31, 0.02], [0.05, 0.40, 0.03], [0.12, 0.45, 0.02], [0.18, 0.42, 0.0]], 0.012, 12, 6);
        paintGrad(ah, cols, 0.42, 0.30); p(ah);
      }
    });
    addFlower(-0.25, 0.24, 0.11, 1.06, { color: 0xff8f3c, ring: 0xffc46e, center: 0x8a4a22, bow: 0x241f26, tassel: 0xffd58a, rx: 0.05, ry: -0.35, rz: 0.25 });
    addHoodie({ color: hoodie, deep: hoodieDeep, cord: cream, emblem: mat(0xfff3e0, { rough: 0.6, em: 0.1 }), firework: true });
    // yellow "discipline" card clipped at the waistband (visible front-left)
    hangProp(lowerG, -0.095, 0.005, 0.212, 'yellowCard', (g) => {
      part(g, [G.box(0.08, 0.10, 0.012, 0, -0.048, 0.01, 0.05, 0, 0.16)], mat(0xffd94a, { rough: 0.48, clear: 0.3 }));
      part(g, [
        G.box(0.05, 0.011, 0.014, 0.004, -0.026, 0.018, 0.05, 0, 0.16),
        G.box(0.034, 0.011, 0.014, -0.004, -0.046, 0.018, 0.05, 0, 0.16),
        G.box(0.052, 0.011, 0.014, 0.008, -0.066, 0.018, 0.05, 0, 0.16),
        G.box(0.02, 0.02, 0.014, 0.028, -0.084, 0.018, 0.05, 0, 0.16)
      ], mat(0x2a2418, { rough: 0.6 }));
      part(g, [G.box(0.03, 0.024, 0.018, 0, 0.006, 0.006)], matGold);
    });
    // black pleated mini skirt + black thigh-highs with orange ribbon band + dad sneakers
    skirtLayer({ rTop: 0.174, rBot: 0.25, h: 0.18, y: 0.0, mat: black, lace: true, laceMat: white, tube: 0.018 });
    skirtLayer({ rTop: 0.205, rBot: 0.275, h: 0.10, y: -0.10, mat: blackSoft, lace: true, laceMat: orangeAcc, tube: 0.014 });
    skirtLayer({ rTop: 0.23, rBot: 0.285, h: 0.05, y: -0.17, mat: black });
    for (let k = 0; k < 6; k++) { const a = -1.0 + k * 0.4; mk(lowerG, G.sph(0.014, Math.sin(a) * 0.245, -0.185, Math.cos(a) * 0.245), matGold); }
    for (const s of ['R', 'L']) mk(P.legs[s].thigh, G.tor(0.082, 0.018, 0, 0.165, 0, Math.PI / 2, 0, 0, 1, 1, 1, TAU, 6, 22), black);
    addStockingBand(orangeAcc, 0.145, 0.081);
    addCuffs(hoodieDeep, cream, 0.105, 0.076, 0.11);
    return {
      overrides: { torso: hoodie, armUpper: hoodie, armFore: hoodie, thigh: blackSoft, shin: blackSoft, shoeUpper: cream, shoeSole: white, shoeAccent: orangeAcc, collar: hoodieDeep },
      iris: [0xff8a40, 0xff8a40],
      ribbon: [0xe87038, 0xff9a5a, 0xffc98a, 0xfff0d8],
      edge: accent
    };
  };

  /* ================================================================ */
  /* copilot — Copilot酱：蓝粉橙流光双马尾 · 大眼回形针发卡 · 蓝白小秘书    */
  /* ================================================================ */
  builders.copilot = () => {
    const accent = 0x3b82f6;
    const blue = mat(0x3b78f0, { rough: 0.55, clear: 0.4 });
    const blueDeep = mat(0x2a55c8, { rough: 0.58, clear: 0.34 });
    const pink = mat(0xff8fd0, { rough: 0.58, clear: 0.25 });
    const orange = mat(0xffb36b, { rough: 0.58, clear: 0.25 });
    const white = matWhite;
    const cols = [0x4f9dff, 0x8f9bff, 0xff8fd0, 0xffb36b];
    hair({
      cols, yHi: 0.36, yLo: -0.66, bangs: { n: 7, len: 0.16, spread: 0.27, r: 0.040 },
      side: { len: 0.32, r: 0.05 }, back: { len: 0.36, count: 4, spread: 0.22, z: -0.17, wavy: 0.07, r: 0.06 },
      extras: (p) => {
        for (const sd of [1, -1]) addTwinTail(p, cols, sd, 0.60, 0.074, 0.36, -0.66);
        const ah = G.tube([[0.02, 0.31, 0.02], [0.04, 0.40, 0.03], [0.10, 0.45, 0.02], [0.16, 0.43, 0.0], [0.19, 0.38, -0.01]], 0.013, 14, 6);
        paintGrad(ah, [0x4f9dff, 0xff8fd0, 0xffb36b], 0.46, 0.30); p(ah);
      }
    });
    addMaidHeaddress(11, 1.32, white, mat(0xdbe7ff, { rough: 0.55 }));
    backBow(white, pink, 1.2, -0.195);
    part(headG, bowGeos(-0.245, 0.235, 0.105, 0.82, [0, -0.42, 0.38]), blue);
    part(headG, bowGeos(0.245, 0.235, 0.105, 0.82, [0, 0.42, -0.38]), pink);
    addClippy(-0.285, 0.13, 0.145, 0.95, [0.12, -0.42, 0.32]);
    part(headG, bowGeos(-0.305, 0.075, 0.12, 0.62, [0.1, -0.4, 0.5]), orange);
    // blue/white maid dress + tricolor ribbon emblem
    chestPanel([G.sph(0.082, 0, 0.028, 0.146, 1.12, 1.28, 0.34)], white);
    mk(bodyG, G.tor(0.086, 0.014, 0, 0.105, 0.155, 0.9, 0, 0, 1.1, 1, 0.5), matGold);
    part(bodyG, bowGeos(0, 0.162, 0.19, 0.82, [0.1, 0, 0]), blue);
    part(bodyG, bowGeos(0.07, 0.145, 0.186, 0.48, [0.1, 0, -0.25]), pink);
    part(bodyG, bowGeos(-0.07, 0.145, 0.186, 0.48, [0.1, 0, 0.25]), orange);
    mk(bodyG, G.sph(0.022, 0, 0.162, 0.204, 1, 1, 0.7), matGold);
    skirtLayer({ rTop: 0.172, rBot: 0.262, h: 0.23, y: 0.0, mat: blue, lace: true, laceMat: white, tube: 0.024 });
    skirtLayer({ rTop: 0.205, rBot: 0.298, h: 0.14, y: -0.14, mat: white, lace: true, laceMat: pink, tube: 0.018 });
    skirtLayer({ rTop: 0.235, rBot: 0.315, h: 0.07, y: -0.24, mat: blueDeep });
    apronPanel({ w: 0.15, h: 0.225, y: -0.15, z: 0.238, mat: white });
    part(lowerG, [
      G.tor(0.036, 0.013, 0, -0.135, 0.262, 0.2, 0, 0, 1.1, 1.4, 0.4, TAU, 6, 22),
      G.tor(0.022, 0.011, -0.028, -0.10, 0.258, 0.2, 0, 0.5, 1, 1, 0.4, TAU, 6, 16)
    ], blue);
    part(lowerG, [G.tor(0.022, 0.011, 0.030, -0.105, 0.258, 0.2, 0, -0.5, 1, 1, 0.4, TAU, 6, 16)], pink);
    part(lowerG, [G.sph(0.016, 0.0, -0.17, 0.258, 1, 1, 0.5, 8, 6)], orange);
    addCuffs(white, blueDeep, 0.105, 0.072, 0.10);
    addSocks(white, pink, 0.070, 0.155, 0.16);
    for (const s of ['R', 'L']) mk(P.legs[s].shin, G.cyl(0.073, 0.014, 0, 0.175, 0, 0, 0, 0, 1, 1, 1, 18), blue);
    return {
      overrides: { torso: blue, armUpper: blue, armFore: blue, shoeUpper: blue, shoeSole: white, shoeAccent: pink, collar: blueDeep },
      iris: [0x4f9dff, 0xff8fd0],
      ribbon: [0x4f9dff, 0x8f9bff, 0xff8fd0, 0xffb36b],
      edge: accent
    };
  };

  /* ================================================================ */
  /* grok — Grok酱：金发双马尾 · 小恶魔发饰/黑冠 · 白手套 · 黑白金小礼服     */
  /* ================================================================ */
  builders.grok = () => {
    const accent = 0xfacc15;
    const black = mat(0x1f1b27, { rough: 0.52, clear: 0.34 });
    const blackSoft = mat(0x2a2536, { rough: 0.58, clear: 0.22 });
    const white = matWhite;
    const gold = matGold;
    const glove = mat(0xfff8f2, { rough: 0.62, clear: 0.15 });
    const cols = [0xffe07a, 0xffcf4a, 0xf0b02a];
    hair({
      cols, yHi: 0.35, yLo: -0.66, bangs: { n: 7, len: 0.155, spread: 0.27, r: 0.040 },
      side: { len: 0.32, r: 0.05 }, back: { len: 0.42, count: 5, spread: 0.23, z: -0.17, wavy: 0.08, r: 0.062 },
      extras: (p) => {
        for (const sd of [1, -1]) addTwinTail(p, cols, sd, 0.56, 0.076, 0.35, -0.66);
        const ah = G.tube([[0.02, 0.31, 0.02], [0.04, 0.40, 0.03], [0.10, 0.45, 0.02], [0.16, 0.43, 0.0]], 0.012, 12, 6);
        paintGrad(ah, cols, 0.42, 0.30); p(ah);
      }
    });
    addMaidHeaddress(10, 1.28, white, mat(0x2a2536, { rough: 0.55 }));
    backBow(black, gold, 1.2, -0.195);
    addBatWings(1.0);
    addCrown(-0.085, 0.345, 0.03, 1.0);
    part(headG, bowGeos(-0.33, 0.13, 0.02, 0.85, [0.1, -0.45, 0.4]), black);
    part(headG, bowGeos(0.33, 0.13, 0.02, 0.85, [0.1, 0.45, -0.4]), black);
    mk(headG, G.sph(0.022, -0.33, 0.13, 0.06), gold);
    mk(headG, G.sph(0.022, 0.33, 0.13, 0.06), gold);
    // black/white gothic maid dress + gold trim + white gloves
    chestPanel([G.sph(0.08, 0, 0.028, 0.146, 1.12, 1.28, 0.34)], white);
    mk(bodyG, G.tor(0.086, 0.014, 0, 0.105, 0.155, 0.9, 0, 0, 1.1, 1, 0.5), gold);
    part(bodyG, bowGeos(0, 0.16, 0.19, 0.88, [0.1, 0, 0]), black);
    mk(bodyG, G.sph(0.026, 0, 0.16, 0.205, 1, 1, 0.8), gold);
    skirtLayer({ rTop: 0.172, rBot: 0.262, h: 0.23, y: 0.0, mat: black, lace: true, laceMat: white, tube: 0.024 });
    skirtLayer({ rTop: 0.205, rBot: 0.298, h: 0.14, y: -0.14, mat: white, lace: true, laceMat: gold, tube: 0.018 });
    skirtLayer({ rTop: 0.235, rBot: 0.315, h: 0.07, y: -0.24, mat: blackSoft });
    apronPanel({ w: 0.15, h: 0.225, y: -0.15, z: 0.238, mat: white });
    part(lowerG, [G.sph(0.026, 0, -0.13, 0.262, 1.0, 0.85, 0.35), G.cone(0.02, 0.05, 0, -0.175, 0.262, 0, 0, 0, 1, 1, 0.4, 8)], gold);
    for (let k = 0; k < 7; k++) {
      const a = -1.05 + k * 0.35;
      mk(lowerG, G.sph(0.016, Math.sin(a) * 0.295, -0.30, Math.cos(a) * 0.295, 1, 1, 0.75), gold);
    }
    addCuffs(blackSoft, white, 0.105, 0.074, 0.105);
    addSocks(white, black, 0.070, 0.155, 0.16);
    return {
      overrides: { torso: black, armUpper: black, armFore: black, hand: glove, shoeUpper: blackSoft, shoeSole: white, shoeAccent: gold, collar: blackSoft },
      iris: [0x3b82f6, 0x3b82f6],
      ribbon: [0xf0b02a, 0xffcf4a, 0xffe07a, 0xfffbe8],
      edge: accent
    };
  };

  /* ================================================================ */
  /* nvidia — CUDA娘：银发霓虹绿挑染 · 黑皮衣 · 发光显卡 · 绿光元素         */
  /* ================================================================ */
  builders.nvidia = () => {
    const accent = 0x76b900;
    const leather = mat(0x17191e, { rough: 0.3, metal: 0.25, clear: 0.8 });
    const leatherSoft = mat(0x20232a, { rough: 0.42, metal: 0.2, clear: 0.45 });
    const dark = mat(0x14161b, { rough: 0.55, clear: 0.2 });
    const neon = mat(0x8dff2a, { em: 1.0, rough: 0.28 });
    const neonDeep = mat(0x5fc400, { em: 0.65, rough: 0.35 });
    const white = matWhite;
    const cols = [0xf4f7f8, 0xe2eaec, 0xb9d6c8, 0x76b900];
    hair({
      cols, yHi: 0.36, yLo: -0.68, bangs: { n: 7, len: 0.16, spread: 0.27, r: 0.040 },
      side: { len: 0.44, r: 0.056 }, back: { len: 0.60, count: 6, spread: 0.24, z: -0.17, wavy: 0.08, r: 0.064 },
      extras: (p) => {
        for (const sd of [1, -1]) {
          curlLock(p, sd * 0.27, 0.04, 0.04, 0.46, 0.052, sd, cols, 0.36, -0.66);
          curlLock(p, sd * 0.30, -0.03, -0.05, 0.50, 0.05, sd, cols, 0.36, -0.66);
        }
        curlLock(p, 0.0, 0.02, -0.19, 0.54, 0.054, 1, cols, 0.36, -0.66);
        // neon green streak locks
        const gc = [0xc8ff6a, 0x8dff2a, 0x5fc400];
        for (const sd of [1, -1]) {
          const g = G.tube([[sd * 0.24, 0.17, 0.18], [sd * 0.275, 0.03, 0.16], [sd * 0.29, -0.14, 0.13], [sd * 0.275, -0.30, 0.10]], 0.023, 16, 8);
          paintGrad(g, gc, 0.2, -0.32); p(g);
        }
        const ah = G.tube([[0.02, 0.31, 0.02], [0.04, 0.40, 0.03], [0.10, 0.45, 0.02], [0.16, 0.43, 0.0], [0.19, 0.38, -0.01]], 0.012, 14, 6);
        paintGrad(ah, [0xf4f7f8, 0xb9d6c8, 0x76b900], 0.46, 0.30); p(ah);
      }
    });
    addMaidHeaddress(10, 1.28, white, mat(0x1e2126, { rough: 0.5 }));
    addGoggles(-0.065, 0.30, 0.10, 1.0);
    part(headG, bowGeos(-0.245, 0.235, 0.105, 0.85, [0, -0.42, 0.38]), neonDeep);
    part(headG, bowGeos(0.245, 0.235, 0.105, 0.85, [0, 0.42, -0.38]), mat(0x1f2228, { rough: 0.5 }));
    // black leather biker jacket over the shoulders + neon green trim
    {
      const shell = new THREE.CylinderGeometry(0.192, 0.232, 0.34, 24, 1, true, 0.82, TAU - 1.64);
      BAKE(shell, 0, 0.02, 0.0, 0, 0, 0, 1, 1, 0.97);
      mk(bodyG, shell, mat(0x17191e, { rough: 0.3, metal: 0.25, clear: 0.8, side: 2 }));
      const caps = [];
      for (const sd of [1, -1]) {
        caps.push(G.sph(0.086, sd * 0.168, 0.14, 0.045, 1.15, 0.72, 1.0, 0, 0, sd * 0.35, 14, 10));
        caps.push(G.cap(0.05, 0.20, sd * 0.145, 0.0, 0.11, 0.06, 0, sd * 0.10, 1.0, 1.0, 0.62));
      }
      part(bodyG, caps, leather);
      const trim = [];
      for (const sd of [1, -1]) {
        trim.push(G.cap(0.010, 0.20, sd * 0.085, 0.02, 0.162, 0.06, 0, sd * 0.08, 1.0, 1.0, 0.6));
        trim.push(G.cap(0.008, 0.12, sd * 0.075, 0.135, 0.13, 0.3, 0, sd * 0.25, 1.0, 1.0, 0.55));
        trim.push(G.cap(0.008, 0.07, sd * 0.19, 0.07, 0.075, 0.05, 0, sd * 0.28, 1.0, 1.0, 0.6));
      }
      part(bodyG, trim, neon);
      const studs = [];
      for (const sd of [1, -1]) for (const yy of [0.08, 0.0, -0.08]) studs.push(G.sph(0.011, sd * 0.128, yy, 0.158, 1, 1, 1, 8, 6));
      part(bodyG, studs, matSilver);
      chestPanel([G.sph(0.068, 0, 0.04, 0.14, 1.0, 1.2, 0.3)], mat(0xf4f6f8, { rough: 0.6 }));
      part(bodyG, bowGeos(0, 0.16, 0.185, 0.8, [0.1, 0, 0]), neonDeep);
      part(bodyG, bowGeos(0, 0.16, 0.19, 0.5, [0.1, 0, 0]), mat(0x1f2228, { rough: 0.5 }));
    }
    // black/green tech skirt with glowing green trim
    skirtLayer({ rTop: 0.172, rBot: 0.262, h: 0.23, y: 0.0, mat: dark, lace: true, laceMat: neonDeep, tube: 0.018 });
    skirtLayer({ rTop: 0.205, rBot: 0.298, h: 0.14, y: -0.14, mat: leatherSoft, lace: true, laceMat: neon, tube: 0.012 });
    skirtLayer({ rTop: 0.235, rBot: 0.315, h: 0.07, y: -0.24, mat: dark });
    for (let k = 0; k < 6; k++) {
      const a = -1.0 + k * 0.4;
      mk(lowerG, G.box(0.016, 0.06, 0.012, Math.sin(a) * 0.285, -0.26, Math.cos(a) * 0.285, 0.2, a, 0), neon);
    }
    addCuffs(leather, neon, 0.105, 0.076, 0.11);
    addStockingBand(neon, 0.145, 0.081);
    // glowing green "eye" emblem on the back of the jacket (chase-cam readable)
    {
      const eyeG = grp(bodyG, 0, 0.075, -0.238, 0, 0, 0, 'nvidiaEye');
      mk(eyeG, G.tor(0.07, 0.012, 0, 0, 0), neon);
      part(eyeG, [G.tube([[-0.05, -0.015, -0.004], [-0.025, 0.04, -0.004], [0.03, 0.035, -0.004], [0.05, -0.02, -0.004], [0.015, -0.05, -0.004], [-0.02, -0.025, -0.004]], 0.011, 18, 6)], neonDeep);
      mk(eyeG, G.sph(0.018, 0, 0, -0.008), neon);
    }
    addGpuProp();
    return {
      overrides: { torso: dark, armUpper: leather, armFore: leather, thigh: mat(0x1c1e24, { rough: 0.62 }), shin: mat(0x1c1e24, { rough: 0.62 }), shoeUpper: leatherSoft, shoeSole: mat(0x1a1c20, { rough: 0.5 }), shoeAccent: neon, collar: leatherSoft },
      iris: [0x76b900, 0x76b900],
      ribbon: [0x1a2420, 0x76b900, 0xacff3c, 0xeeffe0],
      edge: accent
    };
  };

  /* ================================================================ */
  /* state + switching                                                */
  /* ================================================================ */
  let current = 'tihu';
  const cache = new Map();
  let costRupees = null; // (unused placeholder to keep minifier quiet)

  function restoreBase() {
    for (const k of Object.keys(dynamicTargets)) {
      const list = dynamicTargets[k], orig = originals[k];
      for (let i = 0; i < list.length; i++) list[i].material = orig[i];
    }
  }
  function applyOverrides(ov) {
    if (!ov) return;
    for (const k of Object.keys(ov)) {
      const list = dynamicTargets[k];
      if (!list) continue;
      const m = ov[k];
      for (const mesh of list) mesh.material = m;
    }
  }
  function hideTihu() {
    P.earsMesh.visible = false;
    P.earInnerMesh.visible = false;
    P.sproutGroup.visible = false;
    P.torsoDots.visible = false;
    P.bibBack.visible = false;
    P.bibFront.visible = false;
  }
  function showTihu() {
    P.earsMesh.visible = true;
    P.earInnerMesh.visible = true;
    P.sproutGroup.visible = true;
    P.torsoDots.visible = true;
    P.bibBack.visible = true;
    P.bibFront.visible = true;
  }
  function hideIris() {
    iris.L.group.visible = false;
    iris.R.group.visible = false;
  }
  function showIris(colors) {
    iris.L.mat.color.setHex(colors[0]);
    iris.R.mat.color.setHex(colors[1]);
    iris.L.mat.emissive.setHex(colors[0]);
    iris.R.mat.emissive.setHex(colors[1]);
    iris.L.group.visible = true;
    iris.R.group.visible = true;
  }

  function buildCharacter(id) {
    begin();
    const spec = builders[id]();
    const c = {
      id,
      objects: objs.slice(),
      anims: anims.slice(),
      tick: curTick,
      spec,
      overrides: spec.overrides || null
    };
    objs = []; anims = []; curTick = null;
    return c;
  }

  function setCharacter(id) {
    const rid = resolveCharacterId(id);
    if (!rid) return current;
    if (rid === current) {
      // Still make sure state is applied (e.g. first call after POV toggle)
      if (rid !== 'tihu') {
        const c = cache.get(rid);
        if (c) { for (const o of c.objects) o.visible = true; }
      }
      return current;
    }
    // hide whatever costume is currently shown
    const prev = cache.get(current);
    if (prev) for (const o of prev.objects) o.visible = false;
    restoreBase();
    hideIris();

    if (rid === 'tihu') {
      showTihu();
      host.applyRibbonPalette(TIHU_RIBBON);
      host.setCharEdgeTint(null, 0);
      current = 'tihu';
      return current;
    }
    let c = cache.get(rid);
    if (!c) {
      c = buildCharacter(rid);
      cache.set(rid, c);
    }
    hideTihu();
    for (const o of c.objects) o.visible = true;
    applyOverrides(c.overrides);
    const spec = c.spec;
    showIris(spec.iris || [spec.accent || 0xffd58a, spec.accent || 0xffd58a]);
    host.applyRibbonPalette(spec.ribbon || TIHU_RIBBON);
    host.setCharEdgeTint(spec.edge != null ? spec.edge : (spec.accent != null ? spec.accent : null), 0.62);
    current = rid;
    return current;
  }

  function tick(time, env) {
    if (current === 'tihu') return;
    const c = cache.get(current);
    if (!c) return;
    if (c.tick) c.tick(time, env);
    const sm = 0.55 + 0.45 * env.speed + 0.35 * env.boost;
    for (let i = 0; i < c.anims.length; i++) {
      const a = c.anims[i];
      const o = a.obj;
      if (a.rx) o.rotation.x = a.bx + a.rx * sm * Math.sin(time * a.fx + a.phx);
      if (a.ry) o.rotation.y = a.by + a.ry * sm * Math.sin(time * a.fy + a.phy) + a.steerY * env.steer;
      if (a.rz) o.rotation.z = a.bz + a.rz * sm * Math.sin(time * a.fz + a.phz) + a.steerZ * env.steer;
      if (a.dy) o.position.y = a.py + a.dy * Math.sin(time * a.fdy + a.phdy);
      if (a.dx) o.position.x = a.px + a.dx * Math.sin(time * a.fdx + a.phdx);
    }
  }

  function getCharacter() {
    return current;
  }
  function getRoster() {
    return CHARACTER_ROSTER.map((c) => ({ ...c }));
  }
  function getBuildInfo() {
    const out = { current, built: [] };
    for (const [id, c] of cache) {
      let meshes = 0;
      const walk = (o) => { if (o.isMesh) meshes++; for (const ch of o.children) walk(ch); };
      for (const o of c.objects) walk(o);
      out.built.push({ id, roots: c.objects.length, meshes });
    }
    return out;
  }
  function dispose() {
    cache.clear();
    for (const m of matCache.values()) m.dispose();
    for (const m of irisMatCache.values()) m.dispose();
    matHair.dispose();
    matFabric.dispose();
    matPlaid.dispose();
    matYinYang.dispose();
    matPearl.dispose();
    matSilver.dispose();
    matIvory.dispose();
    matPink.dispose();
    matDark.dispose();
    matWhite.dispose();
    texPlaid.dispose();
    texYinYang.dispose();
    void costRupees;
  }

  return {
    setCharacter,
    getCharacter,
    getRoster,
    getBuildInfo,
    tick,
    dispose,
    roster: CHARACTER_ROSTER,
    tihuRibbon: TIHU_RIBBON
  };
}

export default createCostumeSystem;
