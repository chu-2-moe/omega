/* OMEGA / 虚空骑迹 — 3D 醍醐 & 死飞 (owner: rider-3d)
 *
 * createRider(ctx) with ctx = { THREE, world, track, quality }
 *   - adds `group` to world.scene (when world.scene exists)
 *   - returns { group, update(dt, t, state), setPOV(bool), setSector(i), setCharacter(id), getCharacter(),
 *               getCharacters(), dispose(), getEyeOffset(), info, anchors }
 *   - character skins (chu-pet AI 娘): 13 roster entries, see src/rider-costumes.js
 *
 * Local frame: +Z forward, +X right, +Y up, origin = tyre contact midpoint.
 * Main owns group.position / group.quaternion every frame (yaw=heading, pitch, roll=-lean).
 * Wheels: radius 0.34, axles y=0.34; rear axle z=-0.54, front axle z=+0.54.
 * Head centre y≈1.576, eye offset ≈ (0, 1.58, 0.24) — POV hides head/torso/scarf/sprout.
 * Dependencies: only ctx.THREE + world lights / environment. No external assets, no URLs.
 */

import { createCostumeSystem, CHARACTER_ROSTER } from './rider-costumes.js';

const WHEEL_R = 0.34;
const REAR_Z = -0.54;
const FRONT_Z = 0.54;
const BB = { x: 0, y: 0.31, z: -0.07 };
const CRANK_R = 0.17;
const CHAINRING_R = 0.185;
const COG_R = 0.058;
const TORSO_C = { x: 0, y: 1.33, z: -0.075 };
const TORSO_TILT = 0.55;
const HEAD_OFF = { x: 0, y: 0.064, z: 0.10 };
const ARM_L1 = 0.31, ARM_L2 = 0.30;
const LEG_L = 0.48; // thigh = shin = 0.48
const GRIP_R = [0.2075, 1.2075, 0.5875];
const STEER_PIVOT = [0, 1.21, 0.315];
const STEER_AXIS = [0, 0.962, -0.275];
// Matches main's POV camera: foot point + RIDER_EYE (1.58) + 0.08 m along the tangent.
const EYE_OFFSET = { x: 0, y: 1.58, z: 0.08 };

const SECTOR_PALETTES = [
  { glow: 0x8fffe0, edge: 0xffb45a, spark: 0xffd58a },
  { glow: 0x9dffb8, edge: 0xff9bd0, spark: 0xffc9a8 },
  { glow: 0x73d8ff, edge: 0xffc27a, spark: 0xc8e8ff },
  { glow: 0xffd58a, edge: 0xffd58a, spark: 0xffe8bc }
];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const hash = (x) => {
  const s = Math.sin(x * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/* ------------------------------------------------------------------ */
/* geometry helpers                                                    */
/* ------------------------------------------------------------------ */

function mergeGeos(THREE, list) {
  const flat = [];
  for (const g of list) {
    if (!g) continue;
    flat.push(g.index ? g.toNonIndexed() : g);
  }
  let count = 0;
  for (const g of flat) count += g.attributes.position.count;
  const hasUv = flat.every((g) => g.attributes.uv);
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  const uv = hasUv ? new Float32Array(count * 2) : null;
  let o = 0;
  for (const g of flat) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    if (uv) uv.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (uv) out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}

const _m4 = { pos: null, quat: null, scale: null, euler: null };

function bake(THREE, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  if (!_m4.pos) {
    _m4.pos = new THREE.Vector3();
    _m4.quat = new THREE.Quaternion();
    _m4.scale = new THREE.Vector3();
    _m4.euler = new THREE.Euler();
  }
  _m4.pos.set(x, y, z);
  _m4.euler.set(rx, ry, rz, 'XYZ');
  _m4.quat.setFromEuler(_m4.euler);
  _m4.scale.set(sx, sy, sz);
  const m = new THREE.Matrix4().compose(_m4.pos, _m4.quat, _m4.scale);
  geo.applyMatrix4(m);
  return geo;
}

function tubeGeo(THREE, pts, radius, tubular = 20, radial = 8, closed = false) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), closed, 'catmullrom', 0.5);
  return new THREE.TubeGeometry(curve, tubular, radius, radial, closed);
}

function cylBetween(THREE, a, b, r, radial = 8) {
  const va = new THREE.Vector3(a[0], a[1], a[2]);
  const vb = new THREE.Vector3(b[0], b[1], b[2]);
  const dir = vb.clone().sub(va);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(r, r, len, radial, 1, false);
  geo.translate(0, len / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const m = new THREE.Matrix4().compose(va, q, new THREE.Vector3(1, 1, 1));
  geo.applyMatrix4(m);
  return geo;
}

function cylX(THREE, x, len, r, y = 0, z = 0, radial = 16) {
  return bake(THREE, new THREE.CylinderGeometry(r, r, len, radial, 1, false), x, y, z, 0, 0, Math.PI / 2);
}

function starGeo(THREE, points, rOut, rIn, depth) {
  const s = new THREE.Shape();
  const n = points * 2;
  for (let i = 0; i < n; i++) {
    const a = (i * Math.PI) / points - Math.PI / 2;
    const r = i % 2 === 0 ? rOut : rIn;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.0025,
    bevelSize: 0.002,
    bevelSegments: 1,
    curveSegments: 4,
    steps: 1
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function leafGeo(THREE, len = 0.115, w = 0.038, thick = 0.008) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(len * 0.24, w, len * 0.7, w * 0.95, len, 0.006);
  s.bezierCurveTo(len * 0.72, -w * 0.72, len * 0.24, -w * 0.62, 0, 0);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: thick,
    bevelEnabled: true,
    bevelThickness: 0.0022,
    bevelSize: 0.0022,
    bevelSegments: 1,
    curveSegments: 8,
    steps: 1
  });
  geo.translate(0, 0, -thick / 2);
  return geo;
}

function gearGeo(THREE, teeth, rRoot, rOuter, holeR, depth) {
  const s = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  const prof = [
    [0.0, rRoot],
    [0.2, rOuter],
    [0.52, rOuter],
    [0.72, rRoot]
  ];
  let first = true;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    for (const [f, r] of prof) {
      const a = a0 + f * step;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (first) {
        s.moveTo(x, y);
        first = false;
      } else s.lineTo(x, y);
    }
  }
  s.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, holeR, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.0018,
    bevelSize: 0.0016,
    bevelSegments: 1,
    curveSegments: 4,
    steps: 1
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

/* ------------------------------------------------------------------ */
/* runtime canvas textures (no external images)                        */
/* ------------------------------------------------------------------ */

function roundRect2D(g, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}

function drawStar2D(g, cx, cy, points, rOut, rIn, fill) {
  g.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i * Math.PI) / points - Math.PI / 2;
    const r = i % 2 === 0 ? rOut : rIn;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
  g.fillStyle = fill;
  g.fill();
}

function makeBibTexture(THREE) {
  const w = 512, h = 448;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, w, h);
  // body
  roundRect2D(g, 20, 20, w - 40, h - 40, 74);
  const grad = g.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#ff8a55');
  grad.addColorStop(0.45, '#ff6b4a');
  grad.addColorStop(0.8, '#ff7d45');
  grad.addColorStop(1, '#ffb45a');
  g.fillStyle = grad;
  g.fill();
  // cream outer border
  roundRect2D(g, 20, 20, w - 40, h - 40, 74);
  g.lineWidth = 22;
  g.strokeStyle = '#fff3df';
  g.stroke();
  // inner gold line
  roundRect2D(g, 50, 50, w - 100, h - 100, 48);
  g.lineWidth = 6;
  g.strokeStyle = '#ffd58a';
  g.stroke();
  // sheen
  g.save();
  roundRect2D(g, 20, 20, w - 40, h - 40, 74);
  g.clip();
  g.fillStyle = 'rgba(255,255,255,0.12)';
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(250, 0);
  g.lineTo(90, h);
  g.lineTo(0, h);
  g.closePath();
  g.fill();
  g.restore();
  // pins
  for (const [px, py] of [[82, 82], [w - 82, 82], [82, h - 82], [w - 82, h - 82]]) {
    g.beginPath();
    g.arc(px, py, 15, 0, Math.PI * 2);
    g.fillStyle = '#ffd58a';
    g.fill();
    g.beginPath();
    g.arc(px - 4, py - 4, 5, 0, Math.PI * 2);
    g.fillStyle = '#fff3df';
    g.fill();
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // top mark
  g.font = '800 40px "Arial Black", Arial, sans-serif';
  g.fillStyle = 'rgba(255,243,223,0.95)';
  g.fillText('T I H U', w / 2, 104);
  // 07
  g.font = '900 230px "Arial Black", Impact, "Segoe UI Black", Arial, sans-serif';
  g.fillStyle = 'rgba(120,28,16,0.38)';
  g.fillText('07', w / 2 + 7, 244 + 9);
  g.fillStyle = '#fff3df';
  g.fillText('07', w / 2, 244);
  // bottom mark
  g.font = '700 28px Arial, sans-serif';
  g.fillStyle = '#ffe6b0';
  g.fillText('★  O M E G A  ★', w / 2, h - 76);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function makeDiscTexture(THREE) {
  const s = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const g = cv.getContext('2d');
  const c = s / 2;
  // deep teal base
  const bg = g.createRadialGradient(c, c, 16, c, c, 256);
  bg.addColorStop(0, '#215a66');
  bg.addColorStop(0.42, '#0d3540');
  bg.addColorStop(0.82, '#07242d');
  bg.addColorStop(1, '#03141a');
  g.fillStyle = bg;
  g.fillRect(0, 0, s, s);
  // brushed radial texture
  g.save();
  g.translate(c, c);
  for (let i = 0; i < 72; i++) {
    g.rotate((Math.PI * 2) / 72);
    const a = 0.025 + 0.035 * ((i * 7) % 5) / 5;
    g.strokeStyle = `rgba(143,255,224,${a})`;
    g.lineWidth = 1.2 + ((i * 3) % 4) * 0.6;
    g.beginPath();
    g.moveTo(64, 0);
    g.lineTo(236, 0);
    g.stroke();
  }
  g.restore();
  // gold vortex arms
  const armGrad = g.createLinearGradient(0, 0, s, s);
  armGrad.addColorStop(0, '#fff3d0');
  armGrad.addColorStop(0.38, '#ffd58a');
  armGrad.addColorStop(0.72, '#d99b46');
  armGrad.addColorStop(1, '#ffe6b0');
  g.save();
  g.translate(c, c);
  for (let k = 0; k < 5; k++) {
    g.save();
    g.rotate((k * Math.PI * 2) / 5);
    g.beginPath();
    for (let j = 0; j <= 28; j++) {
      const t = j / 28;
      const r = 46 + t * 164;
      const a = t * t * 1.42 + t * 0.52;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (j === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.strokeStyle = armGrad;
    g.lineWidth = 10.5;
    g.lineCap = 'round';
    g.shadowColor = 'rgba(255,200,110,0.9)';
    g.shadowBlur = 10;
    g.stroke();
    g.shadowBlur = 0;
    g.strokeStyle = 'rgba(255,247,224,0.8)';
    g.lineWidth = 2.4;
    g.stroke();
    // arm tip star dot
    const tr = 46 + 164;
    const ta = 1.42 + 0.52;
    g.beginPath();
    g.arc(Math.cos(ta) * tr, Math.sin(ta) * tr, 6, 0, Math.PI * 2);
    g.fillStyle = '#fff3d6';
    g.fill();
    g.restore();
  }
  g.restore();
  // rings
  g.strokeStyle = '#ffd58a';
  g.lineWidth = 10;
  g.beginPath();
  g.arc(c, c, 235, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = 'rgba(255,243,223,0.9)';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(c, c, 220, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = 'rgba(255,213,138,0.55)';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(c, c, 194, 0, Math.PI * 2);
  g.stroke();
  // rim dots
  for (let k = 0; k < 28; k++) {
    const a = (k * Math.PI * 2) / 28;
    const x = c + Math.cos(a) * 216;
    const y = c + Math.sin(a) * 216;
    g.beginPath();
    g.arc(x, y, k % 7 === 0 ? 5 : 2.6, 0, Math.PI * 2);
    g.fillStyle = k % 7 === 0 ? '#fff3df' : '#ffd58a';
    g.fill();
  }
  // cream ticks for spin readability
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI * 2) / 12 + 0.14;
    g.save();
    g.translate(c + Math.cos(a) * 206, c + Math.sin(a) * 206);
    g.rotate(a);
    g.fillStyle = 'rgba(255,243,223,0.88)';
    g.fillRect(-2.5, -9, 5, 18);
    g.restore();
  }
  // coral arc marker
  g.strokeStyle = '#ff6b4a';
  g.lineWidth = 13;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(c, c, 231, -2.6, -1.8);
  g.stroke();
  g.strokeStyle = 'rgba(255,190,100,0.95)';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(c, c, 231, -2.56, -1.84);
  g.stroke();
  // hub
  g.beginPath();
  g.arc(c, c, 48, 0, Math.PI * 2);
  g.fillStyle = '#08232c';
  g.fill();
  g.strokeStyle = '#ffd58a';
  g.lineWidth = 7;
  g.beginPath();
  g.arc(c, c, 48, 0, Math.PI * 2);
  g.stroke();
  drawStar2D(g, c, c, 4, 25, 8, '#ffe6b0');
  g.beginPath();
  g.arc(c, c, 5, 0, Math.PI * 2);
  g.fillStyle = '#ff6b4a';
  g.fill();
  // small lettering
  g.save();
  g.translate(c, c);
  g.rotate(-0.58);
  g.font = '800 22px "Arial Black", Arial, sans-serif';
  g.textAlign = 'center';
  g.fillStyle = 'rgba(255,243,223,0.86)';
  g.fillText('TIHU · 07', 0, -146);
  g.restore();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function makeGlowTexture(THREE) {
  const s = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const g = cv.getContext('2d');
  const c = s / 2;
  const grd = g.createRadialGradient(c, c, 0, c, c, c);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.16, 'rgba(255,248,228,0.95)');
  grd.addColorStop(0.36, 'rgba(255,225,170,0.45)');
  grd.addColorStop(0.64, 'rgba(255,200,130,0.12)');
  grd.addColorStop(1, 'rgba(255,200,130,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  // four-point star spikes
  g.save();
  g.translate(c, c);
  g.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 4; k++) {
    g.rotate(Math.PI / 2);
    const lg = g.createLinearGradient(0, 0, 0, -124);
    lg.addColorStop(0, 'rgba(255,252,240,0.95)');
    lg.addColorStop(0.35, 'rgba(255,238,200,0.55)');
    lg.addColorStop(1, 'rgba(255,225,170,0)');
    g.fillStyle = lg;
    g.beginPath();
    g.moveTo(-7, 0);
    g.lineTo(0, -124);
    g.lineTo(7, 0);
    g.closePath();
    g.fill();
  }
  g.restore();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeShadowTexture(THREE) {
  const s = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const g = cv.getContext('2d');
  const c = s / 2;
  const grd = g.createRadialGradient(c, c, 4, c, c, c);
  grd.addColorStop(0, 'rgba(0,0,0,0.72)');
  grd.addColorStop(0.42, 'rgba(0,0,0,0.48)');
  grd.addColorStop(0.78, 'rgba(0,0,0,0.14)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/* ------------------------------------------------------------------ */
/* main factory                                                        */
/* ------------------------------------------------------------------ */

export function createRider(ctx) {
  const THREE = ctx && ctx.THREE;
  if (!THREE) throw new Error('createRider(ctx): ctx.THREE is required');
  const world = ctx.world || {};
  const scene = world.scene || null;
  const quality = ctx.quality || 'high';
  const lowQ = quality === 'eco';

  const root = new THREE.Group();
  root.name = 'TIHU_RIDER';

  /* ---------------- textures & materials ---------------- */
  const TEX = {
    bib: makeBibTexture(THREE),
    disc: makeDiscTexture(THREE),
    glow: makeGlowTexture(THREE),
    shadow: makeShadowTexture(THREE)
  };

  const M = {};
  M.cream = new THREE.MeshPhysicalMaterial({
    color: 0xfff3df, roughness: 0.44, metalness: 0.0,
    clearcoat: 0.55, clearcoatRoughness: 0.34,
    sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xffe2b8),
    envMapIntensity: 0.9
  });
  M.sole = new THREE.MeshStandardMaterial({ color: 0xfff7e8, roughness: 0.62, metalness: 0.02 });
  M.coral = new THREE.MeshPhysicalMaterial({
    color: 0xff6b4a, roughness: 0.42, metalness: 0.0,
    clearcoat: 0.5, clearcoatRoughness: 0.3,
    emissive: 0xff4a2a, emissiveIntensity: 0.12, envMapIntensity: 0.9
  });
  M.gold = new THREE.MeshStandardMaterial({
    color: 0xffd58a, metalness: 0.94, roughness: 0.23,
    emissive: 0xffb45a, emissiveIntensity: 0.07, envMapIntensity: 1.35
  });
  M.goldSoft = new THREE.MeshStandardMaterial({
    color: 0xffe6b8, metalness: 0.55, roughness: 0.36,
    emissive: 0xffc880, emissiveIntensity: 0.05, envMapIntensity: 1.1
  });
  M.teal = new THREE.MeshPhysicalMaterial({
    color: 0x08222b, metalness: 0.66, roughness: 0.26,
    clearcoat: 0.9, clearcoatRoughness: 0.15, envMapIntensity: 1.2
  });
  M.tealSoft = new THREE.MeshStandardMaterial({
    color: 0x0b2b35, metalness: 0.35, roughness: 0.58, envMapIntensity: 0.9
  });
  M.tire = new THREE.MeshStandardMaterial({ color: 0x101318, roughness: 0.82, metalness: 0.05, envMapIntensity: 0.6 });
  M.saddle = new THREE.MeshStandardMaterial({ color: 0x0a222b, roughness: 0.55, metalness: 0.2, envMapIntensity: 0.9 });
  M.grip = new THREE.MeshStandardMaterial({ color: 0xff6b4a, roughness: 0.74, metalness: 0.04, emissive: 0x551a10, emissiveIntensity: 0.15 });
  M.orange = new THREE.MeshPhysicalMaterial({
    color: 0xff7a45, roughness: 0.38, metalness: 0.0,
    clearcoat: 0.55, clearcoatRoughness: 0.28,
    emissive: 0xe84a20, emissiveIntensity: 0.10, envMapIntensity: 0.9
  });
  M.green = new THREE.MeshPhysicalMaterial({
    color: 0x4ade9b, roughness: 0.36, metalness: 0.0,
    clearcoat: 0.5, clearcoatRoughness: 0.3,
    emissive: 0x18a56a, emissiveIntensity: 0.26, envMapIntensity: 0.9
  });
  M.star = new THREE.MeshStandardMaterial({
    color: 0xffe2a6, metalness: 0.85, roughness: 0.22,
    emissive: 0xffb84d, emissiveIntensity: 0.75, envMapIntensity: 1.3
  });
  M.dew = new THREE.MeshPhysicalMaterial({
    color: 0xffe8b4, roughness: 0.10, metalness: 0.22,
    clearcoat: 1.0, clearcoatRoughness: 0.06,
    emissive: 0xffb14a, emissiveIntensity: 1.5, envMapIntensity: 1.5
  });
  M.ink = new THREE.MeshPhysicalMaterial({
    color: 0x140d18, roughness: 0.05, metalness: 0.0,
    clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 1.2
  });
  M.highlight = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  M.brow = new THREE.MeshStandardMaterial({ color: 0x6b3a2e, roughness: 0.62, metalness: 0.0 });
  M.blush = new THREE.MeshStandardMaterial({
    color: 0xffa08c, roughness: 0.76, metalness: 0.0,
    emissive: 0x5a1a12, emissiveIntensity: 0.28
  });
  M.bib = new THREE.MeshStandardMaterial({
    map: TEX.bib, emissiveMap: TEX.bib, emissive: 0x33130c, emissiveIntensity: 0.3,
    transparent: true, alphaTest: 0.06, roughness: 0.52, metalness: 0.0,
    side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
  });
  M.disc = new THREE.MeshPhysicalMaterial({
    map: TEX.disc, emissiveMap: TEX.disc, emissive: 0x6a4a24, emissiveIntensity: 0.42,
    roughness: 0.30, metalness: 0.55, clearcoat: 0.85, clearcoatRoughness: 0.18,
    side: THREE.FrontSide, envMapIntensity: 1.25
  });
  M.rimGlow = new THREE.MeshBasicMaterial({
    color: 0x8fffe0, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending,
    depthWrite: false, toneMapped: false, fog: false
  });
  M.scarf = new THREE.MeshStandardMaterial({
    vertexColors: true, color: 0xffffff, side: THREE.DoubleSide,
    roughness: 0.68, metalness: 0.0,
    emissive: 0xff5a3a, emissiveIntensity: 0.10, envMapIntensity: 0.5
  });
  M.scarfEdge = new THREE.MeshBasicMaterial({
    color: 0xffb45a, vertexColors: true, transparent: true, opacity: 0.55,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    toneMapped: false, fog: false
  });
  M.dewHalo = new THREE.SpriteMaterial({
    map: TEX.glow, color: 0xffd58a, transparent: true, opacity: 0.66,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false
  });
  M.rearGlow = new THREE.SpriteMaterial({
    map: TEX.glow, color: 0xffd58a, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false
  });
  M.spark = new THREE.PointsMaterial({
    map: TEX.glow, size: 0.09, vertexColors: true, transparent: true, opacity: 0.95,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
    toneMapped: false, fog: false
  });
  M.shadow = new THREE.MeshBasicMaterial({
    map: TEX.shadow, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false, fog: false
  });

  /* ---------------- scratch objects ---------------- */
  const V1 = new THREE.Vector3();
  const V2 = new THREE.Vector3();
  const V3 = new THREE.Vector3();
  const V4 = new THREE.Vector3();
  const V5 = new THREE.Vector3();
  const V6 = new THREE.Vector3();
  const UP_Y = new THREE.Vector3(0, 1, 0);
  const Q1 = new THREE.Quaternion();
  const Q2 = new THREE.Quaternion();
  const E1 = new THREE.Euler();
  const MA = new THREE.Matrix4();
  const MB = new THREE.Matrix4();
  const MC = new THREE.Matrix4();
  const ONE = new THREE.Vector3(1, 1, 1);

  /* ---------------- root-level shadow ---------------- */
  const shadowBlob = new THREE.Mesh(
    bake(THREE, new THREE.PlaneGeometry(2.05, 1.05), 0, 0.007, -0.03, -Math.PI / 2, 0, 0),
    M.shadow
  );
  shadowBlob.renderOrder = 1;
  root.add(shadowBlob);

  /* ================================================================ */
  /* TORSO                                                            */
  /* ================================================================ */
  const torsoGroup = new THREE.Group();
  torsoGroup.name = 'torso';
  root.add(torsoGroup);
  let torsoMesh, torsoDots, bibBackMesh, bibFrontMesh;

  {
    const geos = [];
    geos.push(bake(THREE, new THREE.CapsuleGeometry(0.152, 0.20, 12, 28), 0, 0, 0, 0, 0, 0, 1.06, 1.0, 0.98));
    // belly / bean fullness
    geos.push(bake(THREE, new THREE.SphereGeometry(0.13, 22, 16), 0, -0.11, 0.03, 0, 0, 0, 1.04, 0.9, 1.0));
    // shoulders
    geos.push(bake(THREE, new THREE.SphereGeometry(0.068, 16, 12), 0.152, 0.125, 0.05));
    geos.push(bake(THREE, new THREE.SphereGeometry(0.068, 16, 12), -0.152, 0.125, 0.05));
    // neck plug hidden inside head
    geos.push(bake(THREE, new THREE.SphereGeometry(0.085, 16, 12), 0, 0.24, 0.075));
    torsoMesh = new THREE.Mesh(mergeGeos(THREE, geos), M.cream);
    torsoMesh.name = 'torsoMesh';
    torsoGroup.add(torsoMesh);
  }

  // gold sprout-dot constellation on the right-front of the torso
  {
    const dots = [];
    const pts = [
      [0.118, -0.09, 0.095],
      [0.145, -0.02, 0.055],
      [0.13, 0.06, 0.075],
      [0.08, -0.13, 0.115],
      [0.09, 0.12, 0.105]
    ];
    for (const [x, y, z] of pts) dots.push(bake(THREE, new THREE.SphereGeometry(0.0095, 10, 8), x, y, z));
    torsoDots = new THREE.Mesh(mergeGeos(THREE, dots), M.gold);
    torsoDots.name = 'torsoDots';
    torsoGroup.add(torsoDots);
  }

  // race bib "07": large on the back (chase-cam readable), small on the chest
  {
    const backGeo = new THREE.PlaneGeometry(0.215, 0.19, 10, 6);
    {
      const p = backGeo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        p.setZ(i, p.getZ(i) + 0.030 * (x / 0.1075) * (x / 0.1075));
      }
      backGeo.computeVertexNormals();
    }
    const back = new THREE.Mesh(backGeo, M.bib);
    back.position.set(0, -0.05, -0.160);
    back.rotation.y = Math.PI;
    back.name = 'bibBack';
    torsoGroup.add(back);
    bibBackMesh = back;

    const frontGeo = new THREE.PlaneGeometry(0.138, 0.122, 8, 6);
    {
      const p = frontGeo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        const y = p.getY(i);
        p.setZ(i, p.getZ(i) - 0.022 * (x / 0.069) * (x / 0.069) - 0.016 * (y / 0.061) * (y / 0.061));
      }
      frontGeo.computeVertexNormals();
    }
    const front = new THREE.Mesh(frontGeo, M.bib);
    front.position.set(0, -0.12, 0.168);
    front.name = 'bibFront';
    torsoGroup.add(front);
    bibFrontMesh = front;
  }

  /* ================================================================ */
  /* HEAD                                                             */
  /* ================================================================ */
  const headGroup = new THREE.Group();
  headGroup.name = 'head';
  root.add(headGroup);
  let eyeR, eyeL, sprout, dewMesh, dewHalo, starMesh;
  let headMesh, earsMesh, earInnerMesh, blushMesh, faceMesh;

  {
    const HEAD_R = 0.275;
    // head (cream) — tihu's round ears live in a separate mesh so character skins can hide them
    headMesh = new THREE.Mesh(
      bake(THREE, new THREE.SphereGeometry(HEAD_R, 44, 32), 0, 0, 0, 0, 0, 0, 1.03, 0.96, 0.995),
      M.cream
    );
    headMesh.name = 'headMesh';
    headGroup.add(headMesh);
    const ears = [
      bake(THREE, new THREE.SphereGeometry(0.098, 26, 20), 0.228, 0.205, -0.02, 0, 0, 0, 1.0, 1.0, 0.86),
      bake(THREE, new THREE.SphereGeometry(0.098, 26, 20), -0.228, 0.205, -0.02, 0, 0, 0, 1.0, 1.0, 0.86)
    ];
    earsMesh = new THREE.Mesh(mergeGeos(THREE, ears), M.cream);
    earsMesh.name = 'earsMesh';
    headGroup.add(earsMesh);

    // inner ears (tihu only) + cheek blush (shared by all characters)
    const earInner = [
      bake(THREE, new THREE.SphereGeometry(0.058, 18, 14), 0.258, 0.212, 0.035, 0, 0, 0, 0.52, 0.86, 0.72),
      bake(THREE, new THREE.SphereGeometry(0.058, 18, 14), -0.258, 0.212, 0.035, 0, 0, 0, 0.52, 0.86, 0.72)
    ];
    earInnerMesh = new THREE.Mesh(mergeGeos(THREE, earInner), M.blush);
    earInnerMesh.name = 'earInnerMesh';
    headGroup.add(earInnerMesh);
    const blush = [
      bake(THREE, new THREE.SphereGeometry(0.05, 18, 14), 0.151, -0.046, 0.218, -0.17, 0.60, 0, 1.12, 0.62, 0.34),
      bake(THREE, new THREE.SphereGeometry(0.05, 18, 14), -0.151, -0.046, 0.218, -0.17, -0.60, 0, 1.12, 0.62, 0.34)
    ];
    blushMesh = new THREE.Mesh(mergeGeos(THREE, blush), M.blush);
    blushMesh.name = 'blushMesh';
    headGroup.add(blushMesh);

    // brows + nose + smile (dark warm brown)
    const dark = [];
    dark.push(bake(THREE, new THREE.CapsuleGeometry(0.0085, 0.038, 4, 8), 0.09, 0.129, 0.231, 0, 0, Math.PI / 2 - 0.2, 1, 1, 1));
    dark.push(bake(THREE, new THREE.CapsuleGeometry(0.0085, 0.038, 4, 8), -0.09, 0.129, 0.231, 0, 0, Math.PI / 2 + 0.2, 1, 1, 1));
    dark.push(bake(THREE, new THREE.SphereGeometry(0.016, 12, 10), 0, -0.018, 0.279, 0, 0, 0, 1.0, 0.85, 0.62));
    // smile: lower arc of a torus
    {
      const arc = Math.PI * 0.84;
      const tor = new THREE.TorusGeometry(0.044, 0.0078, 8, 22, arc);
      const rotZ = Math.PI + (Math.PI - arc) / 2;
      dark.push(bake(THREE, tor, 0, -0.052, 0.272, 0, 0, rotZ));
    }
    faceMesh = new THREE.Mesh(mergeGeos(THREE, dark), M.brow);
    faceMesh.name = 'faceMesh';
    headGroup.add(faceMesh);

    // eyes (glossy dark ovals + merged highlights per eye)
    function buildEye(side) {
      const g = new THREE.Group();
      g.name = side > 0 ? 'eyeR' : 'eyeL';
      g.position.set(side * 0.095, 0.023, 0.238);
      g.rotation.y = side * 0.34;
      g.rotation.x = -0.06;
      const eyeball = new THREE.Mesh(
        bake(THREE, new THREE.SphereGeometry(0.058, 24, 20), 0, 0, 0, 0, 0, 0, 0.93, 1.18, 0.56),
        M.ink
      );
      g.add(eyeball);
      const hl = mergeGeos(THREE, [
        bake(THREE, new THREE.SphereGeometry(0.0175, 12, 10), -0.016, 0.028, 0.030),
        bake(THREE, new THREE.SphereGeometry(0.0085, 10, 8), 0.018, -0.021, 0.031)
      ]);
      g.add(new THREE.Mesh(hl, M.highlight));
      return g;
    }
    eyeR = buildEye(1);
    eyeL = buildEye(-1);
    headGroup.add(eyeR, eyeL);

    // ---- sprout (stem + two leaves) + gold star + glowing dew ----
    sprout = new THREE.Group();
    sprout.name = 'sprout';
    sprout.position.set(0.025, 0.235, 0.015);
    headGroup.add(sprout);

    const green = [];
    // curved stem
    green.push(tubeGeo(THREE, [[0, 0, 0], [0.0, 0.05, 0.0], [0.008, 0.1, 0.006], [0.022, 0.145, 0.012], [0.03, 0.16, 0.014]], 0.0115, 16, 8, false));
    // leaf 1: up-right
    green.push(bake(THREE, leafGeo(THREE, 0.115, 0.036, 0.008), 0.004, 0.108, 0.01, 0.15, -0.25, 0.52, 0.95, 0.95, 0.95));
    // leaf 2: up-left
    green.push(bake(THREE, leafGeo(THREE, 0.105, 0.033, 0.008), -0.002, 0.118, 0.008, -0.12, 0.3, 2.35, 0.95, 0.95, 0.95));
    sprout.add(new THREE.Mesh(mergeGeos(THREE, green), M.green));

    starMesh = new THREE.Mesh(
      bake(THREE, starGeo(THREE, 4, 0.052, 0.017, 0.015), 0.008, 0.134, 0.034, -0.15, 0.2, 0.12),
      M.star
    );
    sprout.add(starMesh);

    // dew teardrop (lathe)
    {
      const prof = [
        [0.0, -0.052],
        [0.027, -0.046],
        [0.042, -0.03],
        [0.045, -0.008],
        [0.038, 0.016],
        [0.023, 0.038],
        [0.0, 0.06]
      ].map(([r, y]) => new THREE.Vector2(r, y));
      const lathe = new THREE.LatheGeometry(prof, 22);
      dewMesh = new THREE.Mesh(bake(THREE, lathe, 0.04, 0.2, 0.03, 0, 0, -0.12), M.dew);
      dewMesh.name = 'dew';
      sprout.add(dewMesh);
      dewHalo = new THREE.Sprite(M.dewHalo);
      dewHalo.name = 'dewHalo';
      dewHalo.position.set(0.04, 0.203, 0.03);
      dewHalo.scale.set(0.36, 0.36, 1);
      dewHalo.renderOrder = 5;
      sprout.add(dewHalo);
    }
  }

  /* ================================================================ */
  /* SCARF COLLAR + RIBBON                                            */
  /* ================================================================ */
  const collarGroup = new THREE.Group();
  collarGroup.name = 'scarfCollar';
  root.add(collarGroup);
  let collarCoralMesh;
  {
    // coral neck band + knot + short knot tail (merged)
    const coral = [];
    coral.push(bake(THREE, new THREE.TorusGeometry(0.146, 0.046, 14, 40), 0, 0, 0, Math.PI / 2, 0, 0, 1.06, 1.0, 0.98));
    coral.push(bake(THREE, new THREE.SphereGeometry(0.062, 18, 14), -0.128, -0.008, -0.098, 0, 0, 0, 0.9, 0.9, 1.0));
    // knot-end streamer behind the shoulder
    coral.push(bake(THREE, new THREE.CapsuleGeometry(0.034, 0.13, 6, 12), -0.185, -0.06, -0.19, 0.55, 0.6, -0.45, 1.0, 1.0, 0.45));
    coral.push(bake(THREE, new THREE.CapsuleGeometry(0.026, 0.10, 6, 10), -0.225, -0.085, -0.235, 0.75, 0.9, -0.6, 1.0, 1.0, 0.42));
    collarCoralMesh = new THREE.Mesh(mergeGeos(THREE, coral), M.coral);
    collarCoralMesh.name = 'collarCoral';
    collarGroup.add(collarCoralMesh);
    const bead = new THREE.Mesh(
      mergeGeos(THREE, [
        bake(THREE, new THREE.SphereGeometry(0.03, 16, 12), -0.168, -0.008, -0.145),
        bake(THREE, new THREE.TorusGeometry(0.018, 0.006, 8, 16), -0.168, -0.008, -0.17)
      ]),
      M.gold
    );
    collarGroup.add(bead);
  }

  // flowing two-sided ribbon (custom geometry, updated per frame)
  const RIB_ROWS = lowQ ? 18 : 26;
  const RIB_LEN = 1.02;
  const ribGeo = new THREE.BufferGeometry();
  const ribPos = new Float32Array(RIB_ROWS * 3 * 3);
  const ribCol = new Float32Array(RIB_ROWS * 3 * 3);
  const ribIdx = [];
  for (let i = 0; i < RIB_ROWS - 1; i++) {
    const a = i * 3, b = (i + 1) * 3;
    // left quad (L,M)
    ribIdx.push(a, a + 1, b, a + 1, b + 1, b);
    // right quad (M,R)
    ribIdx.push(a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
  }
  ribGeo.setAttribute('position', new THREE.BufferAttribute(ribPos, 3));
  ribGeo.setAttribute('color', new THREE.BufferAttribute(ribCol, 3));
  ribGeo.setIndex(ribIdx);
  // ribbon vertex-colour gradient (recoloured per character skin; default = tihu coral→amber→gold)
  const TIHU_RIBBON_PALETTE = [0xf24a36, 0xf2663c, 0xf59444, 0xffc46e];
  const _ribCols = [];
  const _ribTmp = new THREE.Color();
  function applyRibbonPalette(palette) {
    const pal = (palette && palette.length >= 2 ? palette : TIHU_RIBBON_PALETTE);
    _ribCols.length = 0;
    for (const h of pal) _ribCols.push(new THREE.Color(h));
    const segs = _ribCols.length - 1;
    for (let i = 0; i < RIB_ROWS; i++) {
      const u = i / (RIB_ROWS - 1);
      const f = Math.min(segs - 0.0001, Math.max(0, u * segs));
      const k = Math.floor(f);
      _ribTmp.copy(_ribCols[k]).lerp(_ribCols[Math.min(segs, k + 1)], f - k);
      for (let c = 0; c < 3; c++) {
        const o = (i * 3 + c) * 3;
        ribCol[o] = _ribTmp.r;
        ribCol[o + 1] = _ribTmp.g;
        ribCol[o + 2] = _ribTmp.b;
      }
    }
    ribGeo.attributes.color.needsUpdate = true;
  }
  applyRibbonPalette(TIHU_RIBBON_PALETTE);
  const ribbonMesh = new THREE.Mesh(ribGeo, M.scarf);
  ribbonMesh.name = 'scarfRibbon';
  ribbonMesh.frustumCulled = false;
  ribbonMesh.renderOrder = 2;
  root.add(ribbonMesh);

  // glowing edges (two narrow additive strips at the ribbon borders)
  const glowGeo = new THREE.BufferGeometry();
  const glowPos = new Float32Array(RIB_ROWS * 2 * 2 * 3);
  const glowCol = new Float32Array(RIB_ROWS * 2 * 2 * 3);
  const glowIdx = [];
  for (let s = 0; s < 2; s++) {
    const base = s * RIB_ROWS * 2;
    for (let i = 0; i < RIB_ROWS - 1; i++) {
      const a = base + i * 2, b = base + (i + 1) * 2;
      glowIdx.push(a, a + 1, b, a + 1, b + 1, b);
    }
    for (let i = 0; i < RIB_ROWS; i++) {
      const u = i / (RIB_ROWS - 1);
      const b = 0.5 + 0.5 * u;
      for (let k = 0; k < 2; k++) {
        const o = (base + i * 2 + k) * 3;
        glowCol[o] = b;
        glowCol[o + 1] = b;
        glowCol[o + 2] = b;
      }
    }
  }
  glowGeo.setAttribute('position', new THREE.BufferAttribute(glowPos, 3));
  glowGeo.setAttribute('color', new THREE.BufferAttribute(glowCol, 3));
  glowGeo.setIndex(glowIdx);
  const ribbonGlow = new THREE.Mesh(glowGeo, M.scarfEdge);
  ribbonGlow.name = 'scarfGlow';
  ribbonGlow.frustumCulled = false;
  ribbonGlow.renderOrder = 3;
  root.add(ribbonGlow);

  // scratch buffers for ribbon
  const ribCenter = [], ribTan = [], ribSide = [], ribNorm = [], ribHalf = new Float32Array(RIB_ROWS);
  for (let i = 0; i < RIB_ROWS; i++) {
    ribCenter.push(new THREE.Vector3());
    ribTan.push(new THREE.Vector3());
    ribSide.push(new THREE.Vector3());
    ribNorm.push(new THREE.Vector3());
  }
  const SCARF_LOCAL = new THREE.Vector3(0, 0.12, -0.125);
  const COLLAR_LOCAL = new THREE.Vector3(0, 0.125, 0.155);
  const HEAD_ATTACH_LOCAL = new THREE.Vector3(0, 0.26, 0.075);
  const SHOULDER_LOCAL_R = new THREE.Vector3(0.172, 0.135, 0.065);
  const SHOULDER_LOCAL_L = new THREE.Vector3(-0.172, 0.135, 0.065);
  const HIP_LOCAL_R = new THREE.Vector3(0.108, -0.245, -0.055);
  const HIP_LOCAL_L = new THREE.Vector3(-0.108, -0.245, -0.055);

  /* ================================================================ */
  /* ARMS                                                             */
  /* ================================================================ */
  const arms = {};
  function buildArm(side) {
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, ARM_L1 - 0.112, 8, 16), M.cream);
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.050, ARM_L2 - 0.10, 8, 16), M.cream);
    upper.frustumCulled = false;
    fore.frustumCulled = false;
    root.add(upper, fore);
    // hand: mitten + thumb
    const handGeo = mergeGeos(THREE, [
      bake(THREE, new THREE.SphereGeometry(0.062, 20, 16), 0, 0, 0, 0, 0, 0, 0.95, 0.82, 1.12),
      bake(THREE, new THREE.SphereGeometry(0.028, 14, 12), side * -0.048, -0.022, 0.018)
    ]);
    const hand = new THREE.Mesh(handGeo, M.cream);
    root.add(hand);
    // gold wrist band
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.051, 0.0125, 8, 20), M.gold);
    root.add(band);
    return { side, upper, fore, hand, band, shoulder: new THREE.Vector3(), handPos: new THREE.Vector3(), elbow: new THREE.Vector3() };
  }
  arms.R = buildArm(1);
  arms.L = buildArm(-1);

  /* ================================================================ */
  /* LEGS + SHOES                                                     */
  /* ================================================================ */
  const legs = {};
  function buildLeg(side) {
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, LEG_L - 0.156, 10, 18), M.cream);
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, LEG_L - 0.128, 10, 18), M.cream);
    thigh.frustumCulled = false;
    shin.frustumCulled = false;
    root.add(thigh, shin);

    const shoe = new THREE.Group();
    // orange upper
    const upperGeos = [
      bake(THREE, new THREE.SphereGeometry(0.06, 20, 16), 0, 0.076, 0.032, 0, 0, 0, 0.86, 0.78, 1.52),
      bake(THREE, new THREE.SphereGeometry(0.05, 18, 14), 0, 0.062, 0.125, 0, 0, 0, 0.92, 0.74, 0.92),
      bake(THREE, new THREE.SphereGeometry(0.05, 18, 14), 0, 0.082, -0.072, 0, 0, 0, 0.88, 0.95, 0.78),
      bake(THREE, new THREE.CylinderGeometry(0.052, 0.058, 0.075, 18), 0, 0.13, -0.048, 0.12, 0, 0)
    ];
    const shoeUpper = new THREE.Mesh(mergeGeos(THREE, upperGeos), M.orange);
    shoe.add(shoeUpper);
    // cream sole + toe bumper
    const soleGeos = [
      bake(THREE, new THREE.CapsuleGeometry(0.042, 0.20, 5, 12), 0, 0.03, 0.02, Math.PI / 2, 0, 0, 1.12, 1.0, 0.58),
      bake(THREE, new THREE.SphereGeometry(0.04, 16, 12), 0, 0.048, 0.158, 0, 0, 0, 1.02, 0.82, 0.7)
    ];
    const shoeSole = new THREE.Mesh(mergeGeos(THREE, soleGeos), M.sole);
    shoe.add(shoeSole);
    // gold accents: pedal platform, pedal axle, instep strap, heel tab, lace dots
    const goldGeos = [
      bake(THREE, new THREE.BoxGeometry(0.088, 0.016, 0.078), 0, 0.004, 0),
      bake(THREE, new THREE.CylinderGeometry(0.011, 0.011, 0.108, 12), 0, 0.0, 0, 0, 0, Math.PI / 2),
      bake(THREE, new THREE.BoxGeometry(0.112, 0.018, 0.038), 0, 0.11, 0.052, 0.35, 0, 0),
      bake(THREE, new THREE.BoxGeometry(0.026, 0.046, 0.014), 0, 0.15, -0.094, 0.1, 0, 0),
      bake(THREE, new THREE.SphereGeometry(0.008, 10, 8), 0.026, 0.108, 0.012),
      bake(THREE, new THREE.SphereGeometry(0.008, 10, 8), 0.026, 0.112, 0.038),
      bake(THREE, new THREE.SphereGeometry(0.008, 10, 8), -0.026, 0.108, 0.012),
      bake(THREE, new THREE.SphereGeometry(0.008, 10, 8), -0.026, 0.112, 0.038)
    ];
    const shoeAccent = new THREE.Mesh(mergeGeos(THREE, goldGeos), M.gold);
    shoe.add(shoeAccent);
    root.add(shoe);

    return {
      side, thigh, shin, shoe, shoeUpper, shoeSole, shoeAccent,
      hip: new THREE.Vector3(), knee: new THREE.Vector3(), ankle: new THREE.Vector3(),
      pedal: new THREE.Vector3(), tilt: 0
    };
  }
  legs.R = buildLeg(1);
  legs.L = buildLeg(-1);

  /* ================================================================ */
  /* CHARACTER COSTUMES (chu-pet AI 娘 skins; default tihu untouched)  */
  /* ================================================================ */
  let charEdgeTint = null;
  let charEdgeMix = 0;
  function setCharEdgeTint(hex, mix) {
    if (hex == null) {
      charEdgeTint = null;
      charEdgeMix = 0;
    } else {
      charEdgeTint = new THREE.Color(hex);
      charEdgeMix = mix == null ? 0.6 : mix;
    }
  }
  const costumeParts = {
    headMesh, earsMesh, earInnerMesh, blushMesh, faceMesh,
    sproutGroup: sprout,
    torsoMesh, torsoDots,
    bibBack: bibBackMesh, bibFront: bibFrontMesh,
    collarCoral: collarCoralMesh,
    ribbon: ribbonMesh, ribbonGlow, shadowBlob,
    arms, legs
  };
  const costumeHost = {
    THREE, root, headGroup, torsoGroup, eyeR, eyeL, collarGroup,
    parts: costumeParts, mats: M,
    applyRibbonPalette, setCharEdgeTint,
    h: {
      merge: (list) => mergeGeos(THREE, list),
      bake: (geo, x, y, z, rx, ry, rz, sx, sy, sz) => bake(THREE, geo, x, y, z, rx, ry, rz, sx, sy, sz),
      tube: (pts, r, seg, rad, closed) => tubeGeo(THREE, pts, r, seg == null ? 18 : seg, rad == null ? 8 : rad, !!closed),
      cyl: (a, b, r, rad) => cylBetween(THREE, a, b, r, rad),
      star: (p, ro, ri, d) => starGeo(THREE, p, ro, ri, d),
      leaf: (len, w, th) => leafGeo(THREE, len, w, th)
    }
  };
  const costumes = createCostumeSystem(costumeHost);
  let characterId = 'tihu';
  function setCharacter(id) {
    const next = costumes.setCharacter(id);
    if (next) characterId = next;
    return characterId;
  }
  function getCharacter() {
    return characterId;
  }
  function getCharacters() {
    return costumes.getRoster();
  }

  /* ================================================================ */
  /* BIKE                                                             */
  /* ================================================================ */
  const steerGroup = new THREE.Group();
  steerGroup.name = 'steer';
  steerGroup.matrixAutoUpdate = false;
  root.add(steerGroup);

  let rearWheelSpin, frontWheelSpin, crankGroup, chainMesh, chainCurve, chainLen;
  let rearGlow, sparkPoints, sparkPos, sparkCol, sparkVel, sparkLife;

  // ---- rear disc wheel ----
  {
    const g = new THREE.Group();
    g.position.set(0, WHEEL_R, REAR_Z);
    const spin = new THREE.Group();
    g.add(spin);

    // tire + dark rim bed
    const tireGeos = [
      bake(THREE, new THREE.TorusGeometry(0.295, 0.043, 14, 52), 0, 0, 0, 0, Math.PI / 2, 0),
      bake(THREE, new THREE.TorusGeometry(0.25, 0.026, 10, 44), 0, 0, 0, 0, Math.PI / 2, 0)
    ];
    spin.add(new THREE.Mesh(mergeGeos(THREE, tireGeos), M.tire));

    // disc faces with gold vortex texture (one per side so the spiral + lettering read
    // correctly from both sides; the gameplay chase cam sits on the rider's left)
    const discFrontGeo = bake(THREE, new THREE.CircleGeometry(0.262, 56), 0.006, 0, 0, 0, Math.PI / 2, 0);
    spin.add(new THREE.Mesh(discFrontGeo, M.disc));
    const discBackGeo = bake(THREE, new THREE.CircleGeometry(0.262, 56), -0.006, 0, 0, 0, -Math.PI / 2, 0);
    spin.add(new THREE.Mesh(discBackGeo, M.disc));

    // gold rim ring, hub, bolts, cog
    const gold = [];
    gold.push(bake(THREE, new THREE.TorusGeometry(0.267, 0.015, 10, 48), 0, 0, 0, 0, Math.PI / 2, 0));
    gold.push(cylX(THREE, 0, 0.11, 0.034));
    gold.push(cylX(THREE, 0.04, 0.012, 0.056));
    gold.push(cylX(THREE, -0.04, 0.012, 0.056));
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI * 2) / 6;
      gold.push(bake(THREE, new THREE.SphereGeometry(0.011, 10, 8), 0.062, Math.cos(a) * 0.04, Math.sin(a) * 0.04));
    }
    // fixed cog (rotates with wheel)
    gold.push(cylX(THREE, 0.09, 0.014, 0.058));
    gold.push(bake(THREE, new THREE.TorusGeometry(0.058, 0.007, 8, 24), 0.097, 0, 0, 0, Math.PI / 2, 0));
    spin.add(new THREE.Mesh(mergeGeos(THREE, gold), M.gold));

    // glow ring
    const glow = new THREE.Mesh(bake(THREE, new THREE.TorusGeometry(0.286, 0.009, 6, 52), 0, 0, 0, 0, Math.PI / 2, 0), M.rimGlow);
    glow.renderOrder = 3;
    spin.add(glow);
    // glowing rim line on the disc face (both sides, one draw call)
    const rimLine = new THREE.Mesh(
      mergeGeos(THREE, [
        bake(THREE, new THREE.TorusGeometry(0.236, 0.0055, 6, 52), 0.008, 0, 0, 0, Math.PI / 2, 0),
        bake(THREE, new THREE.TorusGeometry(0.236, 0.0055, 6, 52), -0.008, 0, 0, 0, Math.PI / 2, 0)
      ]),
      M.rimGlow
    );
    rimLine.renderOrder = 3;
    spin.add(rimLine);

    root.add(g);
    rearWheelSpin = spin;
    rearWheelSpin.name = 'wheelRearSpin';
  }

  // ---- front 12-spoke deep-section wheel (inside steer group) ----
  {
    const g = new THREE.Group();
    g.position.set(0, WHEEL_R, FRONT_Z);
    const spin = new THREE.Group();
    g.add(spin);

    const tireGeos = [
      bake(THREE, new THREE.TorusGeometry(0.295, 0.043, 14, 52), 0, 0, 0, 0, Math.PI / 2, 0),
      bake(THREE, new THREE.TorusGeometry(0.246, 0.022, 10, 44), 0, 0, 0, 0, Math.PI / 2, 0)
    ];
    spin.add(new THREE.Mesh(mergeGeos(THREE, tireGeos), M.tire));

    // gold deep-section rim + hub
    const rimGold = [];
    rimGold.push(bake(THREE, new THREE.CylinderGeometry(0.247, 0.247, 0.054, 36, 1, true), 0, 0, 0, 0, 0, Math.PI / 2));
    rimGold.push(bake(THREE, new THREE.TorusGeometry(0.252, 0.013, 10, 48), 0.028, 0, 0, 0, Math.PI / 2, 0));
    rimGold.push(bake(THREE, new THREE.TorusGeometry(0.252, 0.013, 10, 48), -0.028, 0, 0, 0, Math.PI / 2, 0));
    rimGold.push(bake(THREE, new THREE.TorusGeometry(0.252, 0.009, 8, 48), 0, 0, 0, 0, Math.PI / 2, 0));
    rimGold.push(cylX(THREE, 0, 0.102, 0.034));
    rimGold.push(cylX(THREE, 0.032, 0.012, 0.054));
    rimGold.push(cylX(THREE, -0.032, 0.012, 0.054));
    // gold spoke reflector + valve
    rimGold.push(bake(THREE, new THREE.SphereGeometry(0.02, 12, 10), 0, Math.cos(4.1) * 0.17, Math.sin(4.1) * 0.17, 4.1, 0, 0, 0.5, 1.6, 1.0));
    rimGold.push(bake(THREE, new THREE.CylinderGeometry(0.006, 0.006, 0.04, 8), 0, 0.225, 0, 0, 0, 0.3));
    spin.add(new THREE.Mesh(mergeGeos(THREE, rimGold), M.gold));

    // 12 spokes (instanced)
    const spokeGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 0.198, 6);
    const spokes = new THREE.InstancedMesh(spokeGeo, M.gold, 12);
    spokes.frustumCulled = false;
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI * 2) / 12 + 0.26;
      E1.set(a, 0, 0);
      Q1.setFromEuler(E1);
      V1.set(0, Math.cos(a) * 0.143, Math.sin(a) * 0.143);
      MA.compose(V1, Q1, ONE);
      spokes.setMatrixAt(k, MA);
    }
    spokes.instanceMatrix.needsUpdate = true;
    spin.add(spokes);

    // coral spoke bead
    const bead = new THREE.Mesh(
      bake(THREE, new THREE.SphereGeometry(0.017, 12, 10), 0, Math.cos(1.2) * 0.16, Math.sin(1.2) * 0.16, 1.2, 0, 0, 0.6, 1.5, 1.0),
      M.coral
    );
    spin.add(bead);

    const glow = new THREE.Mesh(bake(THREE, new THREE.TorusGeometry(0.286, 0.009, 6, 52), 0, 0, 0, 0, Math.PI / 2, 0), M.rimGlow);
    glow.renderOrder = 3;
    spin.add(glow);
    // glowing inner rim line (between spokes)
    const rimLine = new THREE.Mesh(
      mergeGeos(THREE, [
        bake(THREE, new THREE.TorusGeometry(0.244, 0.0055, 6, 52), 0.031, 0, 0, 0, Math.PI / 2, 0),
        bake(THREE, new THREE.TorusGeometry(0.244, 0.0055, 6, 52), -0.031, 0, 0, 0, Math.PI / 2, 0)
      ]),
      M.rimGlow
    );
    rimLine.renderOrder = 3;
    spin.add(rimLine);

    steerGroup.add(g);
    frontWheelSpin = spin;
    frontWheelSpin.name = 'wheelFrontSpin';
  }

  // ---- fork + stem + low drop handlebar + grips (all in steer group) ----
  {
    const gold = [];
    // fork blades
    for (const s of [1, -1]) {
      gold.push(tubeGeo(THREE, [
        [s * 0.055, 1.065, 0.36],
        [s * 0.062, 0.86, 0.41],
        [s * 0.068, 0.62, 0.485],
        [s * 0.068, 0.44, 0.53],
        [s * 0.066, 0.345, FRONT_Z]
      ], 0.017, 20, 8, false));
      // dropout
      gold.push(cylX(THREE, s * 0.068, 0.016, 0.028, 0.34, FRONT_Z));
      // bar-end plug
      gold.push(bake(THREE, new THREE.SphereGeometry(0.023, 14, 12), s * 0.181, 1.125, 0.515));
    }
    // steerer + stem
    gold.push(cylBetween(THREE, [0, 1.30, 0.292], [0, 1.345, 0.27], 0.022, 10));
    gold.push(cylBetween(THREE, [0, 1.335, 0.275], [0, 1.288, 0.405], 0.024, 10));
    gold.push(bake(THREE, new THREE.SphereGeometry(0.025, 14, 12), 0, 1.286, 0.42));
    // low drop bar (left tip -> right tip)
    const barPts = [
      [-0.181, 1.125, 0.515], [-0.186, 1.148, 0.57], [-0.20, 1.188, 0.60], [-0.215, 1.232, 0.575],
      [-0.213, 1.27, 0.515], [-0.17, 1.285, 0.458], [-0.085, 1.288, 0.428], [0, 1.286, 0.425],
      [0.085, 1.288, 0.428], [0.17, 1.285, 0.458], [0.213, 1.27, 0.515], [0.215, 1.232, 0.575],
      [0.20, 1.188, 0.60], [0.186, 1.148, 0.57], [0.181, 1.125, 0.515]
    ];
    gold.push(tubeGeo(THREE, barPts, 0.017, 44, 8, false));
    steerGroup.add(new THREE.Mesh(mergeGeos(THREE, gold), M.gold));

    // teal fork crown
    const crown = [
      bake(THREE, new THREE.CapsuleGeometry(0.036, 0.125, 6, 14), 0, 1.072, 0.362, 0, 0, Math.PI / 2),
      bake(THREE, new THREE.CapsuleGeometry(0.03, 0.11, 6, 12), 0, 1.075, 0.36, 0, 0, 0, 1.0, 1.0, 1.4)
    ];
    steerGroup.add(new THREE.Mesh(mergeGeos(THREE, crown), M.teal));

    // coral grip tape on the drops
    const grips = [];
    for (const s of [1, -1]) {
      grips.push(tubeGeo(THREE, [
        [s * 0.216, 1.248, 0.558],
        [s * 0.215, 1.228, 0.577],
        [s * 0.204, 1.194, 0.597],
        [s * 0.193, 1.162, 0.59],
        [s * 0.186, 1.145, 0.57]
      ], 0.0215, 16, 8, false));
      // coral grip end rings
      grips.push(bake(THREE, new THREE.TorusGeometry(0.0215, 0.005, 6, 16), s * 0.216, 1.248, 0.558, 0, Math.PI / 2, 0));
    }
    steerGroup.add(new THREE.Mesh(mergeGeos(THREE, grips), M.grip));
  }

  // ---- frame, fork-crown support, saddle, drivetrain ----
  {
    // deep-teal tubes
    const teal = [];
    teal.push(cylBetween(THREE, [0, 0.33, -0.078], [0, 1.115, -0.288], 0.026, 10)); // seat tube
    teal.push(cylBetween(THREE, [0, 1.115, -0.288], [0, 1.268, 0.292], 0.025, 10)); // top tube
    teal.push(cylBetween(THREE, [0, 0.325, -0.058], [0, 1.14, 0.332], 0.027, 10)); // down tube
    teal.push(cylBetween(THREE, [0, 1.098, 0.346], [0, 1.318, 0.286], 0.033, 12)); // head tube
    teal.push(bake(THREE, new THREE.SphereGeometry(0.042, 16, 12), 0, 1.118, -0.288));
    teal.push(bake(THREE, new THREE.SphereGeometry(0.04, 16, 12), 0, 1.268, 0.292));
    teal.push(bake(THREE, new THREE.SphereGeometry(0.04, 16, 12), 0, 1.14, 0.332));
    teal.push(cylX(THREE, 0, 0.11, 0.05, BB.y, BB.z, 18)); // BB shell
    for (const s of [1, -1]) {
      teal.push(cylBetween(THREE, [s * 0.046, 0.31, -0.1], [s * 0.072, 0.34, -0.535], 0.015, 8)); // chainstay
      teal.push(cylBetween(THREE, [s * 0.03, 1.10, -0.293], [s * 0.07, 0.34, -0.535], 0.014, 8)); // seatstay
      teal.push(bake(THREE, new THREE.CapsuleGeometry(0.016, 0.07, 4, 8), s * 0.055, 1.075, 0.36, 0, 0, 0.5));
    }
    root.add(new THREE.Mesh(mergeGeos(THREE, teal), M.teal));

    // gold frame furniture: headset rings, seatpost, dropouts, star emblem, saddle rails/rivets, charm
    const gold = [];
    gold.push(cylBetween(THREE, [0, 1.092, 0.348], [0, 1.118, 0.34], 0.039, 14));
    gold.push(cylBetween(THREE, [0, 1.30, 0.291], [0, 1.328, 0.279], 0.039, 14));
    gold.push(cylBetween(THREE, [0, 1.115, -0.287], [0, 1.178, -0.338], 0.017, 10)); // seatpost
    gold.push(bake(THREE, new THREE.SphereGeometry(0.027, 14, 12), 0, 1.178, -0.338));
    for (const s of [1, -1]) {
      gold.push(cylX(THREE, s * 0.072, 0.016, 0.03, 0.34, -0.54)); // dropouts
      gold.push(cylBetween(THREE, [s * 0.028, 1.18, -0.34], [s * 0.03, 1.19, -0.435], 0.008, 8)); // saddle rails
      // star emblem on the top tube
      gold.push(bake(THREE, starGeo(THREE, 4, 0.036, 0.013, 0.009), s * 0.026, 1.24, 0.215, 0, s * Math.PI / 2, 0));
      // saddle rear rivets
      gold.push(bake(THREE, new THREE.SphereGeometry(0.009, 10, 8), s * 0.045, 1.198, -0.462));
    }
    // saddle star charm
    gold.push(bake(THREE, starGeo(THREE, 4, 0.032, 0.011, 0.008), 0, 1.115, -0.505, 0.2, 0.3, 0.1));
    gold.push(cylBetween(THREE, [0, 1.178, -0.482], [0, 1.13, -0.5], 0.005, 6));
    root.add(new THREE.Mesh(mergeGeos(THREE, gold), M.gold));

    // coral accent bands around the frame tubes
    const coral = [];
    const band = (a, b, t, r, len) => {
      const x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t), z = lerp(a[2], b[2], t);
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
      const dl = Math.hypot(dx, dy, dz);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / dl, dy / dl, dz / dl));
      const geo = new THREE.CylinderGeometry(r, r, len, 14, 1, false);
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1));
      geo.applyMatrix4(m);
      coral.push(geo);
    };
    band([0, 0.325, -0.058], [0, 1.14, 0.332], 0.48, 0.031, 0.05);
    band([0, 0.325, -0.058], [0, 1.14, 0.332], 0.56, 0.0315, 0.022);
    band([0, 1.115, -0.288], [0, 1.268, 0.292], 0.72, 0.029, 0.055);
    root.add(new THREE.Mesh(mergeGeos(THREE, coral), M.coral));

    // saddle
    const saddleGeos = [
      bake(THREE, new THREE.SphereGeometry(0.075, 24, 18), 0, 1.19, -0.402, 0, 0, 0, 1.0, 0.42, 1.08),
      bake(THREE, new THREE.CapsuleGeometry(0.034, 0.10, 6, 14), 0, 1.19, -0.29, Math.PI / 2, 0, 0, 1.08, 1.0, 0.92)
    ];
    root.add(new THREE.Mesh(mergeGeos(THREE, saddleGeos), M.saddle));
    // cream saddle stripe
    const stripe = new THREE.Mesh(
      bake(THREE, new THREE.SphereGeometry(0.04, 18, 12), 0, 1.208, -0.405, 0, 0, 0, 0.8, 0.28, 1.35),
      M.goldSoft
    );
    root.add(stripe);
  }

  // ---- crank + chainring (rotating around BB) ----
  {
    crankGroup = new THREE.Group();
    crankGroup.name = 'crank';
    crankGroup.position.set(BB.x, BB.y, BB.z);
    root.add(crankGroup);

    // gold: chainring teeth, spider arms, crank arms, pedal bosses, hub
    const gold = [];
    const gear = gearGeo(THREE, 40, 0.183, 0.197, 0.128, 0.011);
    gear.rotateY(Math.PI / 2);
    gear.translate(0.085, 0, 0);
    gold.push(gear);
    // spider arms
    for (let k = 0; k < 5; k++) {
      const a = (k * Math.PI * 2) / 5 + 0.3;
      gold.push(cylBetween(THREE, [0.09, 0, 0], [0.09, Math.cos(a) * 0.138, Math.sin(a) * 0.138], 0.011, 8));
    }
    // chainring bolted hub
    gold.push(cylX(THREE, 0.095, 0.026, 0.04));
    gold.push(cylX(THREE, 0.13, 0.014, 0.03));
    // cutout markers (4 gold)
    for (const a of [0.3 + 0.9, 0.3 + 1.4 * Math.PI * 2 / 5, 0.3 + 2 * Math.PI * 2 / 5 + 0.3, 0.3 + 3 * Math.PI * 2 / 5 + 0.3]) {
      gold.push(bake(THREE, new THREE.SphereGeometry(0.0105, 10, 8), 0.096, Math.cos(a) * 0.158, Math.sin(a) * 0.158));
    }
    // right crank arm + pedal boss (local +Z)
    gold.push(cylBetween(THREE, [0.112, 0, 0], [0.112, 0, CRANK_R], 0.0135, 8));
    gold.push(cylX(THREE, 0.112, 0.034, 0.023, 0, CRANK_R));
    gold.push(bake(THREE, new THREE.SphereGeometry(0.024, 12, 10), 0.112, 0, 0));
    // left crank arm + pedal boss (local -Z)
    gold.push(cylBetween(THREE, [-0.112, 0, 0], [-0.112, 0, -CRANK_R], 0.0135, 8));
    gold.push(cylX(THREE, -0.112, 0.034, 0.023, 0, -CRANK_R));
    gold.push(bake(THREE, new THREE.SphereGeometry(0.024, 12, 10), -0.112, 0, 0));
    // BB bolt
    gold.push(cylX(THREE, 0.145, 0.018, 0.02));
    crankGroup.add(new THREE.Mesh(mergeGeos(THREE, gold), M.gold));

    // dark spider disc behind the chainring
    const spider = new THREE.Mesh(
      bake(THREE, new THREE.CircleGeometry(0.127, 34), 0.078, 0, 0, 0, Math.PI / 2, 0),
      M.tealSoft
    );
    spider.material = M.tealSoft.clone();
    spider.material.side = THREE.DoubleSide;
    crankGroup.add(spider);

    // coral cutout + coral arc marker
    const coralBits = [];
    coralBits.push(bake(THREE, new THREE.SphereGeometry(0.0105, 10, 8), 0.097, Math.cos(1.2) * 0.158, Math.sin(1.2) * 0.158));
    {
      const arc = new THREE.TorusGeometry(0.168, 0.0065, 6, 26, 0.72);
      arc.rotateY(Math.PI / 2);
      arc.rotateX(2.0);
      arc.translate(0.098, 0, 0);
      coralBits.push(arc);
    }
    crankGroup.add(new THREE.Mesh(mergeGeos(THREE, coralBits), M.coral));
  }

  // ---- chain (instanced links riding a closed loop around chainring + cog) ----
  {
    const C1 = { y: BB.y, z: BB.z, r: CHAINRING_R };
    const C2 = { y: WHEEL_R, z: REAR_Z, r: COG_R };
    const dy = C2.y - C1.y, dz = C2.z - C1.z;
    const d = Math.hypot(dy, dz);
    const phi = Math.atan2(dy, dz);
    const alpha = Math.acos((C1.r - C2.r) / d);
    const aTop = phi - alpha;
    const aBot = phi + alpha;
    const pt = (C, r, a) => [0.10, C.y + r * Math.sin(a), C.z + r * Math.cos(a)];
    const pts = [];
    const p1 = pt(C1, C1.r, aTop), p2 = pt(C2, C2.r, aTop);
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      pts.push([0.10, lerp(p1[1], p2[1], t), lerp(p1[2], p2[2], t)]);
    }
    for (let k = 1; k <= 10; k++) pts.push(pt(C2, C2.r, aTop + ((aBot - aTop) * k) / 10));
    const p3 = pt(C2, C2.r, aBot), p4 = pt(C1, C1.r, aBot);
    for (let k = 1; k <= 8; k++) {
      const t = k / 8;
      pts.push([0.10, lerp(p3[1], p4[1], t), lerp(p3[2], p4[2], t)]);
    }
    for (let k = 1; k <= 14; k++) {
      const a = aBot + ((aTop + Math.PI * 2 - aBot) * k) / 14;
      pts.push(pt(C1, C1.r, a));
    }
    chainCurve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), true, 'catmullrom', 0.5);
    chainLen = chainCurve.getLength();
    const linkGeo = new THREE.CapsuleGeometry(0.0062, 0.016, 3, 6);
    const N = lowQ ? 40 : 54;
    chainMesh = new THREE.InstancedMesh(linkGeo, M.gold, N);
    chainMesh.name = 'chain';
    chainMesh.frustumCulled = false;
    root.add(chainMesh);
    chainMesh.userData.count = N;
  }

  // ---- boost rear glow + spark particles ----
  {
    rearGlow = new THREE.Sprite(M.rearGlow);
    rearGlow.name = 'rearGlow';
    rearGlow.position.set(0, 0.34, -0.88);
    rearGlow.scale.set(0.9, 0.62, 1);
    rearGlow.renderOrder = 4;
    root.add(rearGlow);

    const N = lowQ ? 26 : 48;
    sparkPos = new Float32Array(N * 3);
    sparkCol = new Float32Array(N * 3);
    sparkVel = new Float32Array(N * 3);
    sparkLife = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      sparkPos[i * 3 + 1] = -100;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(sparkCol, 3));
    sparkPoints = new THREE.Points(geo, M.spark);
    sparkPoints.name = 'sparks';
    sparkPoints.frustumCulled = false;
    sparkPoints.renderOrder = 4;
    root.add(sparkPoints);
    sparkPoints.userData.count = N;
    sparkPoints.userData.emitAcc = 0;
    sparkPoints.userData.cursor = 0;
  }

  /* ---------------- steering matrix helpers ---------------- */
  const steerPivotV = new THREE.Vector3(STEER_PIVOT[0], STEER_PIVOT[1], STEER_PIVOT[2]);
  const steerAxisV = new THREE.Vector3(STEER_AXIS[0], STEER_AXIS[1], STEER_AXIS[2]).normalize();
  const steerQ = new THREE.Quaternion();
  const gripR = new THREE.Vector3(GRIP_R[0], GRIP_R[1], GRIP_R[2]);
  const gripL = new THREE.Vector3(-GRIP_R[0], GRIP_R[1], GRIP_R[2]);

  /* ---------------- collision-free two-bone IK ---------------- */
  const ikDir = new THREE.Vector3();
  const ikPole = new THREE.Vector3();
  const ikKnee = new THREE.Vector3();

  function solveTwoBone(THREE, rootPos, target, l1, l2, pole, outMid, outEnd) {
    ikDir.copy(target).sub(rootPos);
    let dist = ikDir.length();
    if (dist < 1e-4) {
      ikDir.set(0, 0, 1);
      dist = 1e-4;
    }
    ikDir.multiplyScalar(1 / dist);
    const maxD = l1 + l2 - 0.002;
    const minD = Math.abs(l1 - l2) + 0.002;
    const d = clamp(dist, minD, maxD);
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    ikPole.copy(pole);
    const pd = ikPole.dot(ikDir);
    ikPole.addScaledVector(ikDir, -pd);
    if (ikPole.lengthSq() < 1e-6) ikPole.set(0, 0, 1).addScaledVector(ikDir, -ikDir.z);
    ikPole.normalize();
    ikKnee.copy(rootPos).addScaledVector(ikDir, a).addScaledVector(ikPole, h);
    outMid.copy(ikKnee);
    outEnd.copy(rootPos).addScaledVector(ikDir, d);
  }

  function orientSegment(mesh, a, b) {
    V6.copy(a).add(b).multiplyScalar(0.5);
    mesh.position.copy(V6);
    V5.copy(b).sub(a);
    if (V5.lengthSq() < 1e-8) V5.set(0, 1, 0);
    V5.normalize();
    mesh.quaternion.setFromUnitVectors(UP_Y, V5);
  }

  /* ================================================================ */
  /* RUNTIME STATE                                                    */
  /* ================================================================ */
  let pov = false;
  let wheelAngle = 0;
  let crankAngle = 0;
  let boostSm = 0;
  let speedSm = 0.45;
  let blinkTimer = 2.6;
  let blinkPhase = 1;
  let sectorIdx = 0;
  let lastStateSector;
  let simT = 0;
  const curGlow = new THREE.Color(SECTOR_PALETTES[0].glow);
  const curEdge = new THREE.Color(SECTOR_PALETTES[0].edge);
  const curSpark = new THREE.Color(SECTOR_PALETTES[0].spark);
  const tgtGlow = new THREE.Color(SECTOR_PALETTES[0].glow);
  const tgtEdge = new THREE.Color(SECTOR_PALETTES[0].edge);
  const tgtSpark = new THREE.Color(SECTOR_PALETTES[0].spark);
  const tmpCol = new THREE.Color();
  const hiddenInPOV = [torsoGroup, headGroup, collarGroup, ribbonMesh, ribbonGlow, shadowBlob];

  const anchors = {
    wheelRadius: WHEEL_R,
    rearAxle: { x: 0, y: WHEEL_R, z: REAR_Z },
    frontAxle: { x: 0, y: WHEEL_R, z: FRONT_Z },
    bottomBracket: { x: BB.x, y: BB.y, z: BB.z },
    crankRadius: CRANK_R,
    headCenter: { x: 0, y: 1.576, z: 0.225 },
    eye: { x: EYE_OFFSET.x, y: EYE_OFFSET.y, z: EYE_OFFSET.z },
    saddleTop: { x: 0, y: 1.22, z: -0.40 },
    gripR: { x: GRIP_R[0], y: GRIP_R[1], z: GRIP_R[2] },
    gripL: { x: -GRIP_R[0], y: GRIP_R[1], z: GRIP_R[2] },
    totalHeight: 2.05
  };

  /* ---------------- POV ---------------- */
  function applyPOV(next) {
    pov = !!next;
    for (const o of hiddenInPOV) o.visible = !pov;
  }
  function setPOV(next) {
    applyPOV(next);
  }

  /* ---------------- sector ---------------- */
  function setSector(i, immediate) {
    sectorIdx = ((Math.round(Number(i) || 0) % SECTOR_PALETTES.length) + SECTOR_PALETTES.length) % SECTOR_PALETTES.length;
    const p = SECTOR_PALETTES[sectorIdx];
    tgtGlow.setHex(p.glow);
    tgtEdge.setHex(p.edge);
    tgtSpark.setHex(p.spark);
    if (immediate) {
      curGlow.copy(tgtGlow);
      curEdge.copy(tgtEdge);
      curSpark.copy(tgtSpark);
      M.rimGlow.color.copy(curGlow);
      M.scarfEdge.color.copy(curEdge);
      M.scarf.emissive.copy(curEdge);
      M.dewHalo.color.copy(curSpark).lerp(curGlow, 0.25);
      M.rearGlow.color.copy(curSpark);
    }
  }

  /* ---------------- update: ribbon ---------------- */
  const ribL = new THREE.Vector3();
  const ribM = new THREE.Vector3();
  const ribR = new THREE.Vector3();
  const ribPrev = new THREE.Vector3();
  const ribNext = new THREE.Vector3();
  const scarfRoot = new THREE.Vector3();
  const tailW = new THREE.Vector3();

  function updateRibbon(time, steer, latVel, torsoMatrix) {
    scarfRoot.copy(SCARF_LOCAL).applyMatrix4(torsoMatrix);
    const speed = speedSm;
    const boost = boostSm;
    const phase = time * (4.4 + speed * 4.4 + boost * 3.2);
    const lift = 0.42 + 0.18 * speed + 0.12 * boost;
    const swayAmp = 0.10 + 0.15 * speed + 0.10 * boost;
    const waveAmp = 0.045 + 0.09 * speed + 0.05 * boost;
    const rootX = scarfRoot.x, rootY = scarfRoot.y, rootZ = scarfRoot.z;
    // drift slightly to the rider's left (toward the gameplay chase camera) so the
    // ribbon reads beside the head instead of being hidden behind it
    const drift = -0.46 - 0.08 * boost + steer * 0.10;

    for (let i = 0; i < RIB_ROWS; i++) {
      const u = i / (RIB_ROWS - 1);
      const wave = Math.sin(u * 6.4 - phase + 0.3);
      const wave2 = Math.sin(u * 10.2 - phase * 1.37 + 1.1);
      const c = ribCenter[i];
      c.x = rootX + Math.sin(u * 4.8 - phase * 0.82 + 0.4) * swayAmp * (0.1 + 0.9 * u)
        + wave2 * 0.03 * u
        + drift * u
        - steer * 0.34 * u - latVel * 0.012 * u;
      c.y = rootY + 0.012 + lift * (u * u * 0.9 + 0.1 * u)
        + waveAmp * wave * (0.15 + 0.85 * u)
        + 0.02 * u * u;
      c.z = rootZ - u * RIB_LEN * (0.86 + 0.14 * Math.min(1, speed + 0.4))
        + Math.sin(u * 4.2 - phase * 0.55 + 2.0) * 0.04 * u;
    }
    for (let i = 0; i < RIB_ROWS; i++) {
      const u = i / (RIB_ROWS - 1);
      ribPrev.copy(ribCenter[Math.max(0, i - 1)]);
      ribNext.copy(ribCenter[Math.min(RIB_ROWS - 1, i + 1)]);
      ribTan[i].copy(ribNext).sub(ribPrev);
      if (ribTan[i].lengthSq() < 1e-8) ribTan[i].set(0, 0, -1);
      ribTan[i].normalize();
      const tw = 0.85 * u * Math.sin(u * 3.4 - phase * 0.72 + 0.8)
        + 0.45 * u * Math.sin(u * 7.6 - phase * 1.35 + 0.2)
        + steer * 0.65 * u;
      ribSide[i].set(Math.cos(tw), Math.sin(tw), 0);
      ribNorm[i].crossVectors(ribTan[i], ribSide[i]).normalize();
      ribHalf[i] = (0.070 - 0.024 * u) + 0.008 * Math.sin(u * 8 - phase * 0.6) * u;
    }
    const last = RIB_ROWS - 1;
    for (let i = 0; i < RIB_ROWS; i++) {
      const u = i / (RIB_ROWS - 1);
      const c = ribCenter[i];
      const s = ribSide[i];
      const n = ribNorm[i];
      const hw = ribHalf[i];
      const bulge = 0.013 + 0.008 * Math.sin(u * 5.2 - phase);
      const ext = i === last ? 0.085 : 0;
      const midExt = i === last ? -0.018 : 0;
      ribL.copy(c).addScaledVector(s, -hw).addScaledVector(n, 0.004);
      ribR.copy(c).addScaledVector(s, hw).addScaledVector(n, 0.004);
      ribM.copy(c).addScaledVector(n, bulge);
      if (ext) {
        ribL.addScaledVector(ribTan[i], -ext);
        ribR.addScaledVector(ribTan[i], -ext);
        ribM.addScaledVector(ribTan[i], -midExt);
      }
      const o = i * 9;
      ribPos[o] = ribL.x; ribPos[o + 1] = ribL.y; ribPos[o + 2] = ribL.z;
      ribPos[o + 3] = ribM.x; ribPos[o + 4] = ribM.y; ribPos[o + 5] = ribM.z;
      ribPos[o + 6] = ribR.x; ribPos[o + 7] = ribR.y; ribPos[o + 8] = ribR.z;

      // glowing edges, lifted along the normal
      const gl = (i * 2) * 3;
      const gr = (RIB_ROWS * 2 + i * 2) * 3;
      V1.copy(ribL).addScaledVector(n, 0.008);
      V2.copy(ribL).addScaledVector(n, 0.008).addScaledVector(ribTan[i], 0.012);
      glowPos[gl] = V1.x; glowPos[gl + 1] = V1.y; glowPos[gl + 2] = V1.z;
      glowPos[gl + 3] = V2.x; glowPos[gl + 4] = V2.y; glowPos[gl + 5] = V2.z;
      V3.copy(ribR).addScaledVector(n, 0.008);
      V4.copy(ribR).addScaledVector(n, 0.008).addScaledVector(ribTan[i], 0.012);
      glowPos[gr] = V3.x; glowPos[gr + 1] = V3.y; glowPos[gr + 2] = V3.z;
      glowPos[gr + 3] = V4.x; glowPos[gr + 4] = V4.y; glowPos[gr + 5] = V4.z;
    }
    ribGeo.attributes.position.needsUpdate = true;
    ribGeo.computeVertexNormals();
    glowGeo.attributes.position.needsUpdate = true;
  }

  /* ---------------- update: chain ---------------- */
  const chainV = new THREE.Vector3();
  const chainT = new THREE.Vector3();
  const chainM = new THREE.Matrix4();
  function updateChain() {
    const n = chainMesh.userData.count;
    const off = (crankAngle * CHAINRING_R) / (chainLen || 1);
    for (let k = 0; k < n; k++) {
      let u = (k / n - off) % 1;
      if (u < 0) u += 1;
      chainCurve.getPointAt(u, chainV);
      chainCurve.getTangentAt(u, chainT);
      if (chainT.lengthSq() < 1e-8) chainT.set(0, 0, 1);
      chainT.normalize();
      Q1.setFromUnitVectors(UP_Y, chainT);
      chainM.compose(chainV, Q1, ONE);
      chainMesh.setMatrixAt(k, chainM);
    }
    chainMesh.instanceMatrix.needsUpdate = true;
  }

  /* ---------------- update: sparks ---------------- */
  function updateSparks(dt, time, wall) {
    const n = sparkPoints.userData.count;
    // advance existing
    for (let i = 0; i < n; i++) {
      const l = sparkLife[i];
      if (l <= 0) continue;
      const nl = l - dt;
      sparkLife[i] = nl;
      if (nl <= 0) {
        sparkPos[i * 3 + 1] = -100;
        continue;
      }
      const o = i * 3;
      sparkVel[o + 1] -= 1.6 * dt;
      sparkPos[o] += sparkVel[o] * dt;
      sparkPos[o + 1] += sparkVel[o + 1] * dt;
      sparkPos[o + 2] += sparkVel[o + 2] * dt;
    }
    // emit
    let acc = sparkPoints.userData.emitAcc;
    const boostRate = boostSm > 0.12 ? (24 + 30 * speedSm) * boostSm : 0;
    const wallRate = wall > 0.1 ? wall * 26 : 0;
    if (boostRate + wallRate > 0) {
      acc += dt * (boostRate + wallRate);
      let cursor = sparkPoints.userData.cursor;
      while (acc >= 1) {
        acc -= 1;
        const i = cursor;
        cursor = (cursor + 1) % n;
        sparkLife[i] = 0.32 + Math.random() * 0.44;
        const o = i * 3;
        sparkPos[o] = (Math.random() - 0.5) * 0.46;
        sparkPos[o + 1] = 0.14 + Math.random() * 0.55;
        sparkPos[o + 2] = -0.5 - Math.random() * 0.42;
        sparkVel[o] = (Math.random() - 0.5) * 1.6;
        sparkVel[o + 1] = 0.3 + Math.random() * 1.4;
        sparkVel[o + 2] = -2.0 - Math.random() * 2.8 - speedSm * 1.4;
        // colour: warm gold / sector glow mix
        tmpCol.copy(curSpark).lerp(curGlow, Math.random() * 0.55);
        sparkCol[o] = tmpCol.r;
        sparkCol[o + 1] = tmpCol.g;
        sparkCol[o + 2] = tmpCol.b;
      }
      sparkPoints.userData.cursor = cursor;
    }
    sparkPoints.userData.emitAcc = acc;
    sparkPoints.geometry.attributes.position.needsUpdate = true;
    sparkPoints.geometry.attributes.color.needsUpdate = true;
  }

  /* ---------------- main update ---------------- */
  function update(dtRaw, t, state) {
    const dt = clamp(Number.isFinite(dtRaw) ? dtRaw : 0.016, 0, 0.05);
    const time = Number.isFinite(t) ? t : (simT += dt);
    simT = time;
    const st = state || {};
    const bike = st.bike || {};

    // POV follows explicit setPOV() or state.firstPerson if it changes
    if (typeof st.firstPerson === 'boolean' && st.firstPerson !== pov) applyPOV(st.firstPerson);
    // sector follows state.sector changes (main may also call setSector directly)
    if (Number.isFinite(st.sector)) {
      const sv = ((Math.round(st.sector) % 4) + 4) % 4;
      if (sv !== lastStateSector) {
        lastStateSector = sv;
        if (sv !== sectorIdx) setSector(sv);
      }
    }

    const speed = clamp(Number.isFinite(bike.speed) ? bike.speed : 18, 0, 80);
    const speedNorm = clamp(speed / 40, 0, 1);
    const steer = clamp(Number.isFinite(bike.steer) ? bike.steer : 0, -1, 1);
    const latVel = clamp(Number.isFinite(bike.latVel) ? bike.latVel : 0, -12, 12);
    const wall = clamp(Number.isFinite(bike.wall) ? bike.wall : 0, 0, 1);
    const boosting = bike.boosting === true || st.boosting === true || st.boost === true;
    boostSm += ((boosting ? 1 : 0) - boostSm) * (1 - Math.exp(-dt * 6));
    if (boostSm < 0.0005) boostSm = 0;
    speedSm += (speedNorm - speedSm) * (1 - Math.exp(-dt * 4));
    if (Number.isFinite(bike.wheel)) wheelAngle = bike.wheel;
    else wheelAngle += (speed / WHEEL_R) * dt;
    if (Number.isFinite(bike.crank)) crankAngle = bike.crank;
    else crankAngle += ((speed / 2.136) * 4.14) * dt;

    // colors
    const ck = 1 - Math.exp(-dt * 3.2);
    curGlow.lerp(tgtGlow, ck);
    curEdge.lerp(tgtEdge, ck);
    curSpark.lerp(tgtSpark, ck);

    // blink
    blinkTimer -= dt;
    if (blinkTimer <= 0) {
      blinkTimer = 2.2 + 2.4 * hash(time * 0.731 + 0.17);
      blinkPhase = 0;
    }
    let blink = 0;
    if (blinkPhase < 1) {
      blinkPhase = Math.min(1, blinkPhase + dt / 0.15);
      blink = Math.sin(Math.PI * blinkPhase);
    }

    // body sway / bob
    const bob = 0.012 * Math.sin(crankAngle * 2 + 0.35) * (0.35 + 0.65 * speedSm) + 0.004 * Math.sin(time * 1.6);
    const swayPitch = 0.03 + boostSm * 0.075 + speedSm * 0.015 + 0.016 * Math.sin(crankAngle * 2 + 0.55);
    const swayYaw = steer * 0.09;
    const swayRoll = -steer * 0.13 - latVel * 0.011;
    const shake = wall * 0.03;

    torsoGroup.position.set(Math.sin(time * 43.0) * shake * 0.5, TORSO_C.y + bob, TORSO_C.z + boostSm * 0.022);
    torsoGroup.rotation.set(TORSO_TILT + swayPitch, swayYaw, swayRoll + Math.sin(time * 39.0 + 1.0) * shake * 1.5);
    torsoGroup.updateMatrix();

    // head: attached to torso, stabilised + looks into the turn
    const headBob = 0.006 * Math.sin(crankAngle * 2 + 1.2) + 0.004 * Math.sin(time * 1.7);
    V1.copy(HEAD_ATTACH_LOCAL).applyMatrix4(torsoGroup.matrix);
    headGroup.position.set(
      V1.x + steer * 0.012,
      V1.y + HEAD_OFF.y + headBob + boostSm * 0.01,
      V1.z + HEAD_OFF.z + boostSm * 0.028
    );
    headGroup.rotation.set(
      0.06 + swayPitch * 0.32 + 0.035 * Math.sin(time * 1.35) + 0.04 * boostSm - 0.02 * blink,
      swayYaw * 0.6 + steer * 0.30 + 0.055 * Math.sin(time * 0.72),
      -swayRoll * 0.55 + steer * 0.16 + 0.028 * Math.sin(time * 0.9 + 0.5)
    );

    // eyes (blink + gaze)
    if (eyeR && eyeL) {
      const eyeScale = clamp(1 - 0.9 * blink - 0.06 * boostSm, 0.08, 1);
      eyeR.scale.y = eyeScale;
      eyeL.scale.y = eyeScale;
      eyeR.position.x = 0.095 + steer * 0.006;
      eyeL.position.x = -0.095 + steer * 0.006;
    }

    // sprout / star / dew
    if (sprout) {
      sprout.rotation.z = 0.12 * Math.sin(time * 1.9) + 0.10 * Math.sin(crankAngle * 2 + 0.7) * (0.3 + 0.7 * speedSm) + steer * 0.12;
      sprout.rotation.x = -0.10 - 0.17 * speedSm - 0.22 * boostSm + 0.06 * Math.sin(time * 2.4 + 1.0);
      sprout.position.y = 0.235 + 0.006 * Math.sin(time * 2.2) + 0.008 * Math.abs(Math.sin(crankAngle * 2 + 0.4)) * (0.3 + 0.7 * speedSm);
    }
    if (starMesh) {
      starMesh.rotation.z = 0.14 * Math.sin(time * 1.7) + steer * 0.15;
      starMesh.position.y = 0.134 + 0.006 * Math.sin(time * 2.5 + 0.3);
      starMesh.rotation.y = 0.22 + 0.12 * Math.sin(time * 1.2);
    }
    if (dewMesh) {
      const dy = 0.2 + 0.012 * Math.sin(time * 2.4 + 0.6) + 0.012 * boostSm;
      dewMesh.position.y = dy;
      dewMesh.scale.setScalar(0.94 + 0.08 * Math.sin(time * 2.4 + 0.2) + 0.10 * boostSm);
      if (dewHalo) {
        dewHalo.position.y = dy + 0.004;
        const ds = (0.35 + 0.05 * Math.sin(time * 2.2 + 0.2)) * (1 + 0.34 * boostSm);
        dewHalo.scale.set(ds, ds, 1);
        M.dewHalo.opacity = 0.5 + 0.14 * Math.sin(time * 2.4) + 0.3 * boostSm;
      }
    }

    // collar
    V2.copy(COLLAR_LOCAL).applyMatrix4(torsoGroup.matrix);
    collarGroup.position.set(V2.x, V2.y + bob * 0.35, V2.z);
    collarGroup.rotation.set(TORSO_TILT * 0.46 + swayPitch * 0.6, swayYaw, swayRoll * 0.9);

    // ribbon (reads torso matrix; root follows torso sway)
    updateRibbon(time, steer, latVel, torsoGroup.matrix);

    // steering matrix (fork + bars + front wheel + grips)
    steerQ.setFromAxisAngle(steerAxisV, steer * 0.22);
    MB.makeTranslation(steerPivotV.x, steerPivotV.y, steerPivotV.z);
    MC.makeRotationFromQuaternion(steerQ);
    MB.multiply(MC);
    MC.makeTranslation(-steerPivotV.x, -steerPivotV.y, -steerPivotV.z);
    MB.multiply(MC);
    steerGroup.matrix.copy(MB);
    steerGroup.matrixWorldNeedsUpdate = true;

    // hands / arms
    const gripRw = V3.copy(gripR).applyMatrix4(MB);
    const gripLw = V4.copy(gripL).applyMatrix4(MB);
    const armR = arms.R, armL = arms.L;
    {
      // right arm
      armR.shoulder.copy(SHOULDER_LOCAL_R).applyMatrix4(torsoGroup.matrix);
      armR.handPos.copy(gripRw);
      V5.set(0.9, -0.75, -0.45);
      solveTwoBone(THREE, armR.shoulder, armR.handPos, ARM_L1, ARM_L2, V5, armR.elbow, V1);
      orientSegment(armR.upper, armR.shoulder, armR.elbow);
      orientSegment(armR.fore, armR.elbow, V1);
      armR.hand.position.copy(V1).addScaledVector(V6.copy(armR.elbow).sub(V1).normalize(), 0.035);
      Q2.setFromUnitVectors(new THREE.Vector3(0, 0, 1), V6.copy(V1).sub(armR.elbow).normalize());
      armR.hand.quaternion.copy(Q2);
      armR.band.position.copy(V1).addScaledVector(V6, -0.075);
      Q2.setFromUnitVectors(new THREE.Vector3(0, 0, 1), V6);
      armR.band.quaternion.copy(Q2);

      // left arm
      armL.shoulder.copy(SHOULDER_LOCAL_L).applyMatrix4(torsoGroup.matrix);
      armL.handPos.copy(gripLw);
      V5.set(-0.9, -0.75, -0.45);
      solveTwoBone(THREE, armL.shoulder, armL.handPos, ARM_L1, ARM_L2, V5, armL.elbow, V1);
      orientSegment(armL.upper, armL.shoulder, armL.elbow);
      orientSegment(armL.fore, armL.elbow, V1);
      armL.hand.position.copy(V1).addScaledVector(V6.copy(armL.elbow).sub(V1).normalize(), 0.035);
      Q2.setFromUnitVectors(new THREE.Vector3(0, 0, 1), V6.copy(V1).sub(armL.elbow).normalize());
      armL.hand.quaternion.copy(Q2);
      armL.band.position.copy(V1).addScaledVector(V6, -0.075);
      Q2.setFromUnitVectors(new THREE.Vector3(0, 0, 1), V6);
      armL.band.quaternion.copy(Q2);
    }

    // pedals + legs
    const pedalR = V1.set(0.112, BB.y - CRANK_R * Math.sin(crankAngle), BB.z + CRANK_R * Math.cos(crankAngle));
    const pedalL = V2.set(-0.112, BB.y + CRANK_R * Math.sin(crankAngle), BB.z - CRANK_R * Math.cos(crankAngle));
    const ankleOff = V3.set(0, 0.115, -0.055);

    for (const side of [1, -1]) {
      const leg = side > 0 ? legs.R : legs.L;
      const armSide = side > 0 ? armR : armL;
      leg.hip.copy(side > 0 ? HIP_LOCAL_R : HIP_LOCAL_L).applyMatrix4(torsoGroup.matrix);
      // make sure hips stay with the torso (no stale values)
      leg.pedal.copy(side > 0 ? pedalR : pedalL);
      leg.tilt = 0.10 * Math.sin(crankAngle + 0.55 + (side > 0 ? 0 : Math.PI)) + 0.035;
      const ct = Math.cos(leg.tilt), stn = Math.sin(leg.tilt);
      const ox = ankleOff.x, oy = ankleOff.y, oz = ankleOff.z;
      leg.ankle.set(
        leg.pedal.x + ox,
        leg.pedal.y + oy * ct - oz * stn,
        leg.pedal.z + oy * stn + oz * ct
      );
      // knee forward + slightly outward
      V4.set(side * 0.34, 0.22, 1.0);
      V5.copy(leg.ankle);
      solveTwoBone(THREE, leg.hip, V5, LEG_L, LEG_L, V4, leg.knee, V6);
      orientSegment(leg.thigh, leg.hip, leg.knee);
      orientSegment(leg.shin, leg.knee, leg.ankle);
      leg.shoe.position.copy(leg.pedal);
      leg.shoe.rotation.x = leg.tilt;
      // keep unused reference quiet
      void armSide;
    }

    // wheels, crank, chain
    rearWheelSpin.rotation.x = wheelAngle;
    frontWheelSpin.rotation.x = wheelAngle;
    crankGroup.rotation.x = crankAngle;
    updateChain();

    // glow / material animation
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.6);
    const boostPulse = 0.5 + 0.5 * Math.sin(time * 9.0);
    M.rimGlow.color.copy(curGlow);
    M.rimGlow.opacity = 0.42 + 0.10 * pulse + boostSm * (0.62 + 0.18 * boostPulse);
    M.scarfEdge.color.copy(curEdge);
    if (charEdgeTint) M.scarfEdge.color.lerp(charEdgeTint, charEdgeMix);
    M.scarfEdge.opacity = 0.42 + 0.12 * Math.sin(time * 5.5) + boostSm * 0.42;
    M.scarf.emissive.copy(curEdge);
    if (charEdgeTint) M.scarf.emissive.lerp(charEdgeTint, charEdgeMix);
    M.scarf.emissiveIntensity = 0.09 + boostSm * 0.20;
    M.star.emissiveIntensity = 0.62 + 0.28 * Math.sin(time * 3.1) + boostSm * 0.8;
    M.dew.emissiveIntensity = 1.25 + 0.28 * Math.sin(time * 2.4) + boostSm * 0.8;
    M.coral.emissiveIntensity = 0.10 + boostSm * 0.42;
    M.green.emissiveIntensity = 0.22 + boostSm * 0.26;
    M.dewHalo.color.copy(curSpark).lerp(curGlow, 0.25);
    M.rearGlow.color.copy(curSpark);
    M.rearGlow.opacity = boostSm * (0.30 + 0.16 * boostPulse);
    const rgS = 0.42 + 0.34 * boostSm + 0.08 * boostPulse;
    rearGlow.scale.set(rgS * 1.2, rgS * 0.8, 1);

    // character costume secondary motion (tails / ahoge / coat / props)
    costumes.tick(time, { speed: speedSm, boost: boostSm, steer, latVel, crank: crankAngle });

    updateSparks(dt, time, wall);
  }

  /* ---------------- info / dispose ---------------- */
  let meshCount = 0, triCount = 0;
  root.traverse((o) => {
    if (o.isMesh || o.isPoints || o.isSprite) {
      meshCount++;
      if (o.geometry) {
        const g = o.geometry;
        const cnt = g.index ? g.index.count : g.attributes.position ? g.attributes.position.count : 0;
        const inst = o.isInstancedMesh ? o.count : 1;
        triCount += Math.floor(cnt / 3) * inst;
      }
    }
  });
  const info = { meshes: meshCount, triangles: triCount, ribbonRows: RIB_ROWS, lowQuality: lowQ };

  function dispose() {
    if (root.parent) root.parent.remove(root);
    const mats = new Set();
    const geos = new Set();
    const texs = new Set();
    root.traverse((o) => {
      if (o.geometry) geos.add(o.geometry);
      if (o.material) {
        const list = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of list) {
          mats.add(m);
          for (const k of ['map', 'emissiveMap', 'alphaMap']) if (m[k]) texs.add(m[k]);
        }
      }
    });
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
    for (const t of texs) t.dispose();
    for (const k of Object.keys(TEX)) {
      if (TEX[k] && TEX[k].dispose) TEX[k].dispose();
    }
    try { costumes.dispose(); } catch (e) {}
  }

  /* ---------------- initial pose ---------------- */
  applyPOV(false);
  setSector(0, true);
  update(1 / 60, 0, { bike: { speed: 18, wheel: 0, crank: 0.6, steer: 0, lean: 0, latVel: 0 } });

  if (scene) scene.add(root);

  return {
    group: root,
    update,
    setPOV,
    setSector,
    setCharacter,
    getCharacter,
    getCharacters,
    characters: CHARACTER_ROSTER,
    dispose,
    getEyeOffset() {
      return { x: EYE_OFFSET.x, y: EYE_OFFSET.y, z: EYE_OFFSET.z };
    },
    getPOV() {
      return pov;
    },
    anchors,
    info
  };
}

export default createRider;
