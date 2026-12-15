/* OMEGA / 虚空骑迹 — shared geometry for the lightweight "star-shadow" ghost riders
 * (owner: ghosts-3d; used only by src/ghosts.js).
 *
 * Local frame matches rider.js: +Z forward, +X right, +Y up, origin = tyre contact.
 * Wheel radius 0.34 (axles at y = 0.34, z = -0.52 / +0.52).
 *
 * Everything here is built ONCE per createGhosts() and shared by all 7 ghosts:
 *   - bodyGeo   : translucent cream spirit rider (torso, head, ears, face, arms, boots)
 *                 with baked vertex colours -> 1 draw call / ghost
 *   - wheelGeo  : thin torus + 6 spokes + hub + rim sparkles -> spin is readable
 *   - spiritGeo : player-coloured additive piece: scarf collar + flowing ribbon +
 *                 tail stars + halo ring + minimal light-bike frame -> 1 draw call / ghost
 *                 (tail wave + halo pulse are done in the vertex shader, see ghosts.js)
 *
 * No external assets, no URLs, no textures here. THREE is always passed in.
 */

const TAU = Math.PI * 2;

/* ------------------------------------------------------------------ */
/* colour helpers (vertex colours are linear, like three.js expects)  */
/* ------------------------------------------------------------------ */

const CREAM = 0xffedcf;
const EAR_IN = 0xffc9b4;
const INK = 0x1b1218;
const WHITE = 0xffffff;
const BLUSH = 0xff9f8c;
const MOUTH = 0x5c2c26;
const BOOT = 0xff7a45;

/* ------------------------------------------------------------------ */
/* build-time transform helpers                                        */
/* ------------------------------------------------------------------ */

function bake(THREE, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const pos = new THREE.Vector3(x, y, z);
  const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'XYZ'));
  const scl = new THREE.Vector3(sx, sy, sz);
  geo.applyMatrix4(new THREE.Matrix4().compose(pos, quat, scl));
  return geo;
}

function capsuleBetween(THREE, a, b, r, cap = 6, radial = 12) {
  const va = new THREE.Vector3(a[0], a[1], a[2]);
  const vb = new THREE.Vector3(b[0], b[1], b[2]);
  const dir = vb.clone().sub(va);
  const len = dir.length();
  const geo = new THREE.CapsuleGeometry(r, Math.max(0.004, len - 2 * r), cap, radial);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const mid = va.clone().add(vb).multiplyScalar(0.5);
  geo.applyMatrix4(new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1)));
  return geo;
}

function tubeBetween(THREE, a, b, r, radial = 6) {
  const va = new THREE.Vector3(a[0], a[1], a[2]);
  const vb = new THREE.Vector3(b[0], b[1], b[2]);
  const dir = vb.clone().sub(va);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(r, r, len, radial, 1, false);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const mid = va.clone().add(vb).multiplyScalar(0.5);
  geo.applyMatrix4(new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1)));
  return geo;
}

function tubeCurve(THREE, pts, r, tubular = 18, radial = 6) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'catmullrom', 0.5);
  return new THREE.TubeGeometry(curve, tubular, r, radial, false);
}

/* ------------------------------------------------------------------ */
/* merge helpers                                                       */
/* ------------------------------------------------------------------ */

/** Merge geometries into one non-indexed geometry with position+normal (+ optional per-vertex colour). */
function mergePlain(THREE, geos, withColor) {
  const flat = [];
  let total = 0;
  for (const item of geos) {
    const isObj = !item.isBufferGeometry;
    const src = isObj ? item.geo : item;
    const g = src.index ? src.toNonIndexed() : src;
    flat.push({ g, hex: isObj ? item.hex : null });
    total += g.attributes.position.count;
  }
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const col = withColor ? new Float32Array(total * 3) : null;
  const tmp = new THREE.Color();
  let o = 0;
  for (const { g, hex } of flat) {
    const pa = g.attributes.position.array;
    const na = g.attributes.normal && g.attributes.normal.array;
    const n = g.attributes.position.count;
    pos.set(pa, o * 3);
    if (na && na.length === n * 3) nor.set(na, o * 3);
    if (col) {
      tmp.setHex(hex == null ? 0xffffff : hex);
      for (let i = 0; i < n; i++) {
        const k = (o + i) * 3;
        col[k] = tmp.r;
        col[k + 1] = tmp.g;
        col[k + 2] = tmp.b;
      }
    }
    o += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

/**
 * Merge spirit parts into one geometry carrying:
 *   position, aMix (0 = player colour .. 1 = warm cream), aAlpha, aStar (twinkle weight)
 * Each part: { geo, mix?, alpha?, star?, mixArr?, alphaArr?, starArr? }
 */
function mergeSpirit(THREE, parts) {
  const flat = [];
  let total = 0;
  for (const p of parts) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo;
    const n = g.attributes.position.count;
    flat.push({ p, g, n });
    total += n;
  }
  const pos = new Float32Array(total * 3);
  const mix = new Float32Array(total);
  const alpha = new Float32Array(total);
  const star = new Float32Array(total);
  let o = 0;
  for (const { p, g, n } of flat) {
    pos.set(g.attributes.position.array, o * 3);
    if (p.mixArr && p.mixArr.length === n) mix.set(p.mixArr, o);
    else mix.fill(p.mix == null ? 0 : p.mix, o, o + n);
    if (p.alphaArr && p.alphaArr.length === n) alpha.set(p.alphaArr, o);
    else alpha.fill(p.alpha == null ? 1 : p.alpha, o, o + n);
    if (p.starArr && p.starArr.length === n) star.set(p.starArr, o);
    else star.fill(p.star == null ? 0 : p.star, o, o + n);
    o += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('aMix', new THREE.BufferAttribute(mix, 1));
  out.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
  out.setAttribute('aStar', new THREE.BufferAttribute(star, 1));
  out.computeBoundingSphere();
  if (out.boundingSphere) out.boundingSphere.radius *= 1.18; // room for tail wave / halo pulse
  return out;
}

/* ------------------------------------------------------------------ */
/* body — translucent cream spirit rider with a cute face              */
/* ------------------------------------------------------------------ */

function buildBodyGeometry(THREE) {
  const P = [];
  const add = (geo, hex) => P.push({ geo, hex });

  // torso (tilted forward like the local rider) + belly fullness + neck plug
  add(bake(THREE, new THREE.CapsuleGeometry(0.148, 0.165, 8, 18), 0, 1.115, -0.045, 0.30), CREAM);
  add(bake(THREE, new THREE.SphereGeometry(0.132, 18, 14), 0, 1.035, 0.032, 0, 0, 0, 1.02, 0.92, 1.0), CREAM);
  add(bake(THREE, new THREE.SphereGeometry(0.082, 12, 10), 0, 1.375, 0.052), CREAM);

  // head + two round ears (inner ear blush gives the 醍醐 silhouette)
  add(bake(THREE, new THREE.SphereGeometry(0.215, 30, 22), 0, 1.57, 0.09, 0, 0, 0, 1.03, 0.97, 1.0), CREAM);
  for (const sx of [-1, 1]) {
    add(bake(THREE, new THREE.SphereGeometry(0.086, 18, 14), sx * 0.202, 1.755, 0.062, 0, 0, sx * 0.20, 1.0, 1.16, 0.80), CREAM);
    add(bake(THREE, new THREE.SphereGeometry(0.044, 12, 10), sx * 0.204, 1.752, 0.106, 0, 0, sx * 0.20, 1.0, 1.14, 0.34), EAR_IN);
  }

  // eyes: dark glossy ovals + two highlights
  for (const sx of [-1, 1]) {
    add(bake(THREE, new THREE.SphereGeometry(0.033, 14, 12), sx * 0.078, 1.598, 0.286, 0, 0, 0, 0.86, 1.16, 0.55), INK);
    add(bake(THREE, new THREE.SphereGeometry(0.0095, 8, 6), sx * 0.078 - 0.011, 1.615, 0.302), WHITE);
    add(bake(THREE, new THREE.SphereGeometry(0.0045, 6, 5), sx * 0.078 + 0.013, 1.582, 0.303), WHITE);
  }

  // blush
  for (const sx of [-1, 1]) {
    add(bake(THREE, new THREE.SphereGeometry(0.038, 12, 10), sx * 0.132, 1.515, 0.252, 0, 0, 0, 1.0, 0.66, 0.32), BLUSH);
  }

  // small smile (half torus, flipped to a "U")
  add(bake(THREE, new THREE.TorusGeometry(0.041, 0.0085, 6, 12, Math.PI), 0, 1.532, 0.294, 0, 0, Math.PI, 1.15, 0.82, 1.0), MOUTH);

  // arms reaching forward to the handlebar grips
  for (const sx of [-1, 1]) {
    add(capsuleBetween(THREE, [sx * 0.150, 1.30, 0.045], [sx * 0.195, 1.215, 0.20], 0.048, 6, 12), CREAM);
    add(capsuleBetween(THREE, [sx * 0.195, 1.215, 0.20], [sx * 0.215, 1.155, 0.35], 0.042, 6, 12), CREAM);
    add(bake(THREE, new THREE.SphereGeometry(0.055, 14, 12), sx * 0.218, 1.145, 0.365, 0, 0, 0, 1.0, 0.95, 1.05), CREAM);
  }

  // short legs + orange boots resting near the pedals
  for (const sx of [-1, 1]) {
    add(capsuleBetween(THREE, [sx * 0.085, 0.90, -0.04], [sx * 0.115, 0.685, 0.115], 0.056, 6, 12), CREAM);
    add(capsuleBetween(THREE, [sx * 0.115, 0.685, 0.115], [sx * 0.105, 0.50, 0.02], 0.047, 6, 12), CREAM);
    add(bake(THREE, new THREE.CapsuleGeometry(0.052, 0.075, 6, 12), sx * 0.105, 0.468, 0.075, Math.PI / 2 + 0.1), BOOT);
  }

  return mergePlain(THREE, P, true);
}

/* ------------------------------------------------------------------ */
/* wheel — thin torus + spokes + hub + rim sparkles (spin readable)    */
/* ------------------------------------------------------------------ */

function buildWheelGeometry(THREE) {
  const parts = [];

  const ring = new THREE.TorusGeometry(0.312, 0.028, 8, 36);
  ring.rotateY(Math.PI / 2);
  parts.push(ring);

  // 3 crossing spokes (6 arms) in the YZ wheel plane
  for (let i = 0; i < 3; i++) {
    const g = new THREE.BoxGeometry(0.016, 0.60, 0.016);
    g.rotateX((i * Math.PI) / 3);
    parts.push(g);
  }

  // hub along X
  const hub = new THREE.CylinderGeometry(0.045, 0.045, 0.085, 10);
  hub.rotateZ(Math.PI / 2);
  parts.push(hub);

  // rim sparkle beads (asymmetric -> rotation reads clearly)
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.42;
    const g = new THREE.OctahedronGeometry(i % 2 ? 0.026 : 0.036, 0);
    g.translate(0, Math.cos(a) * 0.312, Math.sin(a) * 0.312);
    parts.push(g);
  }

  return mergePlain(THREE, parts, false);
}

/* ------------------------------------------------------------------ */
/* spirit — player-coloured scarf / tail / halo / light-bike           */
/* ------------------------------------------------------------------ */

function buildSpiritGeometry(THREE) {
  const parts = [];
  const add = (geo, mix = 0, alpha = 1, star = 0, extra = null) => {
    parts.push({ geo, mix, alpha, star, ...(extra || {}) });
  };

  /* --- scarf collar + knot --- */
  const collar = new THREE.TorusGeometry(0.158, 0.038, 8, 28);
  collar.rotateX(Math.PI / 2 + 0.16);
  collar.translate(0, 1.375, 0.02);
  add(collar, 0.04, 0.95, 0);
  add(bake(THREE, new THREE.SphereGeometry(0.058, 12, 10), 0.112, 1.368, -0.085, 0, 0, 0, 0.95, 0.92, 1.0), 0.08, 1.0, 0);
  // knot streamer (short)
  add(bake(THREE, new THREE.CapsuleGeometry(0.032, 0.11, 5, 10), 0.17, 1.32, -0.19, 0.6, 0.5, -0.35, 1.0, 1.0, 0.5), 0.12, 0.95, 0);

  /* --- flowing ribbon tail (wave in vertex shader by z) --- */
  const tailPts = [
    [0.085, 1.385, -0.11],
    [0.155, 1.44, -0.42],
    [0.16, 1.53, -0.74],
    [0.07, 1.605, -1.04],
    [-0.062, 1.60, -1.34],
    [-0.152, 1.525, -1.62],
    [-0.19, 1.44, -1.86]
  ].map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const tailCurve = new THREE.CatmullRomCurve3(tailPts, false, 'catmullrom', 0.5);
  const ROWS = 28;
  {
    const up = new THREE.Vector3(0, 1, 0);
    const tan = new THREE.Vector3();
    const right = new THREE.Vector3();
    const side = new THREE.Vector3();
    const pos = new Float32Array(ROWS * 2 * 3);
    const mixArr = new Float32Array(ROWS * 2);
    const alphaArr = new Float32Array(ROWS * 2);
    const starArr = new Float32Array(ROWS * 2);
    const p = new THREE.Vector3();
    for (let i = 0; i < ROWS; i++) {
      const u = i / (ROWS - 1);
      tailCurve.getPoint(u, p);
      const prev = tailCurve.getPoint(Math.max(0, u - 0.035));
      const next = tailCurve.getPoint(Math.min(1, u + 0.035));
      tan.subVectors(next, prev).normalize();
      right.crossVectors(tan, up);
      if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
      right.normalize();
      // ribbon twists a little along its length; 35–55° off horizontal so it reads from chase cam
      const roll = 0.82 + 0.34 * Math.sin(u * Math.PI * 1.7 + 0.35);
      side.copy(right).multiplyScalar(Math.cos(roll)).addScaledVector(up, Math.sin(roll)).normalize();
      const hw = 0.12 * (1 - 0.72 * Math.pow(u, 1.35)) + 0.008;
      for (let k = 0; k < 2; k++) {
        const sgn = k === 0 ? -1 : 1;
        const vi = i * 2 + k;
        pos[vi * 3] = p.x + side.x * hw * sgn;
        pos[vi * 3 + 1] = p.y + side.y * hw * sgn;
        pos[vi * 3 + 2] = p.z + side.z * hw * sgn;
        mixArr[vi] = 0.04 + 0.38 * u;
        alphaArr[vi] = 0.95 - 0.28 * u;
        starArr[vi] = 0;
      }
    }
    const idx = [];
    for (let i = 0; i < ROWS - 1; i++) {
      const a = i * 2, b = i * 2 + 1, c = (i + 1) * 2, d = (i + 1) * 2 + 1;
      idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setIndex(idx);
    parts.push({ geo, mixArr, alphaArr, starArr });
  }

  // star gems riding the tail (same z -> same shader wave as the ribbon)
  const gemU = [0.24, 0.42, 0.58, 0.72, 0.85, 0.97];
  const gemR = [0.050, 0.044, 0.040, 0.034, 0.030, 0.024];
  for (let i = 0; i < gemU.length; i++) {
    const pt = tailCurve.getPoint(gemU[i], new THREE.Vector3());
    const g = new THREE.OctahedronGeometry(gemR[i], 0);
    g.translate(pt.x, pt.y + (i % 2 ? 0.045 : -0.015), pt.z);
    add(g, 0.42, 1.0, 0.95);
  }

  /* --- halo ring floating above the head (pulse in vertex shader by y) ---
   * A near-vertical ring turned 35° around Y: from chase / close / side cameras it
   * reads as an ellipse ("halo") instead of an edge-on bar. */
  {
    const HALO_C = [0, 2.06, -0.05];
    const HALO_R = 0.198;
    const buildHalo = (geo) => {
      geo.rotateZ(0.10);
      geo.rotateY(0.62);
      geo.translate(HALO_C[0], HALO_C[1], HALO_C[2]);
      return geo;
    };
    add(buildHalo(new THREE.TorusGeometry(HALO_R, 0.017, 8, 44)), 0.18, 0.92, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.39;
      const g = new THREE.OctahedronGeometry(i % 2 ? 0.024 : 0.034, 0);
      g.translate(Math.cos(a) * HALO_R, Math.sin(a) * HALO_R, 0);
      g.rotateZ(0.10);
      g.rotateY(0.62);
      g.translate(HALO_C[0], HALO_C[1], HALO_C[2]);
      add(g, 0.55, 0.95, 0.9);
    }
  }

  /* --- minimal light-bike frame (additive, reads as a star-bike) --- */
  {
    const tubes = [];
    const tube = (a, b, r = 0.021, radial = 6) => tubes.push(tubeBetween(THREE, a, b, r, radial));
    // main triangle
    tube([0, 0.885, -0.25], [0, 0.43, -0.06], 0.022);
    tube([0, 0.885, -0.25], [0, 1.0, 0.29], 0.020);
    tube([0, 0.43, -0.06], [0, 0.99, 0.31], 0.021);
    // chain stays + seat stays
    for (const sx of [-1, 1]) {
      tube([sx * 0.055, 0.34, -0.52], [sx * 0.045, 0.43, -0.06], 0.015, 5);
      tube([sx * 0.055, 0.34, -0.52], [sx * 0.028, 0.885, -0.25], 0.014, 5);
      // fork blades (two segments)
      tube([sx * 0.042, 0.985, 0.315], [sx * 0.058, 0.86, 0.395], 0.016, 5);
      tube([sx * 0.058, 0.86, 0.395], [sx * 0.058, 0.34, 0.52], 0.017, 5);
    }
    // stem + saddle
    tube([0, 0.99, 0.31], [0, 1.14, 0.36], 0.020);
    add(bake(THREE, new THREE.SphereGeometry(1, 12, 8), 0, 0.912, -0.268, 0, 0, 0, 0.075, 0.030, 0.135), 0.16, 0.92, 0);
    // handlebar
    add(tubeCurve(THREE, [[-0.245, 1.145, 0.33], [-0.15, 1.155, 0.365], [0, 1.16, 0.38], [0.15, 1.155, 0.365], [0.245, 1.145, 0.33]], 0.020, 16, 6), 0.02, 0.95, 0);
    for (const g of tubes) add(g, 0.02, 0.80, 0);

    // glowing nodes at hubs / joints / bar ends
    const nodes = [
      [0, 0.34, -0.52, 0.046],
      [0, 0.34, 0.52, 0.046],
      [0, 0.43, -0.06, 0.040],
      [0, 0.99, 0.31, 0.038],
      [0, 1.155, 0.375, 0.034],
      [-0.245, 1.145, 0.33, 0.032],
      [0.245, 1.145, 0.33, 0.032]
    ];
    for (const [x, y, z, r] of nodes) {
      const g = new THREE.OctahedronGeometry(r, 0);
      g.translate(x, y, z);
      add(g, 0.55, 1.0, 0.85);
    }
  }

  return mergeSpirit(THREE, parts);
}

/* ------------------------------------------------------------------ */
/* public: build all shared ghost geometry once                        */
/* ------------------------------------------------------------------ */

export function buildGhostGeometries(THREE) {
  return {
    body: buildBodyGeometry(THREE),
    wheel: buildWheelGeometry(THREE),
    spirit: buildSpiritGeometry(THREE)
  };
}

export default buildGhostGeometries;
