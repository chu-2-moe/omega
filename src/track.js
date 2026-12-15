/* Shared track frame + star-tunnel surface helpers (lead-owned).
 * World: +X right, +Y up, +Z forward; sea y=0; track centre y = BASE_Y + core.trackY(s).
 * Uses core.trackX(s) / core.trackY(s) so the Rust/WASM core and the JS fallback
 * always agree with what world/rider/camera see.
 *
 * v2.1 「幻想狂咲」:
 *   Three star tunnels (TUNNELS) bend the outer lanes up the walls and toward the
 *   ceiling. `surface(s, lat)` maps the flat bike lane (lat ±3.5) onto that
 *   cross-section and returns the banked frame (pos / T / R / U / bank).
 *   The centre corridor (|lat| <= TUNNEL_FLAT) stays flat so gates & stardust
 *   keep working; only riding the far-left / far-right lane climbs the wall.
 */

export const ROAD_HALF = 4.6;
export const BASE_Y = 3.2;
export const PLAYER_LAT_MAX = 3.5;
export const RIDER_EYE = 1.58;
export const S_MAX = 2400;

/* Star-tunnel zones. 144 m each, with a 14 m ease-in/out. */
export const TUNNELS = [
  { id: 'tide',   s0: 420,  s1: 564,  name: '潮汐星隧', en: 'TIDE TUNNEL' },
  { id: 'aurora', s0: 1020, s1: 1164, name: '极光回廊', en: 'AURORA ARCADE' },
  { id: 'mirror', s0: 1620, s1: 1764, name: '镜海天穹', en: 'MIRROR DOME' }
];
export const TUNNEL_FLAT = 2.0;      // centre corridor remains flat
export const TUNNEL_R = 2.6;         // wall / ceiling arc radius
export const TUNNEL_ARC = 7.5;       // arc length used at max lateral
export const TUNNEL_RAMP = 14;       // smooth fade at both ends
export const TUNNEL_MAX_ANGLE = TUNNEL_ARC / TUNNEL_R; // ~2.885 rad (165°)

const smooth = (t) => t * t * (3 - 2 * t);

/** 0..1 tunnel weight at distance s (smooth ramps at both ends). */
export function tunnelWeight(s) {
  for (let i = 0; i < TUNNELS.length; i++) {
    const z = TUNNELS[i];
    if (s <= z.s0 || s >= z.s1) continue;
    const e = Math.min(s - z.s0, z.s1 - s);
    return smooth(Math.min(1, e / TUNNEL_RAMP));
  }
  return 0;
}

/** Tunnel zone at s (or null). */
export function tunnelAt(s) {
  for (let i = 0; i < TUNNELS.length; i++) {
    const z = TUNNELS[i];
    if (s >= z.s0 && s <= z.s1) return z;
  }
  return null;
}

export function createTrack(core) {
  const tmp = {
    p: { x: 0, y: 0, z: 0 },
    T: { x: 0, y: 0, z: 1 },
    R: { x: 1, y: 0, z: 0 },
    heading: 0,
    pitch: 0,
    curv: 0
  };

  function frame(s, out) {
    out = out || {};
    const eps = 0.45;
    const x = core.trackX(s);
    const y = BASE_Y + core.trackY(s);
    const x1 = core.trackX(s - eps), x2 = core.trackX(s + eps);
    const y1 = core.trackY(s - eps), y2 = core.trackY(s + eps);
    let dx = (x2 - x1) / (2 * eps);
    let dy = (y2 - y1) / (2 * eps);
    let dz = 1;
    const tl = Math.hypot(dx, dy, dz);
    dx /= tl; dy /= tl; dz /= tl;
    // right = normalize(T.z, 0, -T.x)
    let rx = dz, rz = -dx;
    const rl = Math.hypot(rx, rz) || 1;
    rx /= rl; rz /= rl;
    const heading = Math.atan2(dx, dz);
    const pitch = Math.atan2(dy, Math.hypot(dx, dz));
    // signed curvature from heading change over 2*eps (positive = turning right)
    const h1 = Math.atan2(core.trackX(s - eps + 1) - core.trackX(s - eps - 1), 2);
    const h2 = Math.atan2(core.trackX(s + eps + 1) - core.trackX(s + eps - 1), 2);
    const curv = (h2 - h1) / (2 * eps);
    out.p = out.p || {};
    out.T = out.T || {};
    out.R = out.R || {};
    out.p.x = x; out.p.y = y; out.p.z = s;
    out.T.x = dx; out.T.y = dy; out.T.z = dz;
    out.R.x = rx; out.R.y = 0; out.R.z = rz;
    out.heading = heading;
    out.pitch = pitch;
    out.curv = curv;
    return out;
  }

  /** Flat track point (gates, orbs, sky props, PV camera). unchanged. */
  function point(s, lat, up, out) {
    out = out || {};
    const f = frame(s, tmp);
    out.x = f.p.x + f.R.x * (lat || 0);
    out.y = f.p.y + (up || 0);
    out.z = f.p.z + f.R.z * (lat || 0);
    return out;
  }

  /**
   * Ride surface at (s, lat). Flat outside tunnels / centre corridor; inside a
   * tunnel the outer lanes curl up a 2.6 m wall arc toward the ceiling.
   *
   * out = {
   *   p:{x,y,z}  world position of the surface point
   *   T:{x,y,z}  forward tangent
   *   R:{x,y,z}  banked right vector
   *   U:{x,y,z}  banked surface normal ("up" for the rider)
   *   bank       signed roll (rad, right = +)
   *   sign       -1 / 0 / +1 wall side
   *   angle      |bank| before smoothing (0..TUNNEL_MAX_ANGLE)
   *   tunnel     0..1 tunnel weight
   *   f          base flat frame
   * }
   */
  function surface(s, lat, out) {
    out = out || {};
    const f = frame(s, out.f || (out.f = {}));
    const tw = tunnelWeight(s);
    const abs = Math.abs(lat || 0);
    let sign = 0, ang = 0, bank = 0;
    let px = f.p.x, py = f.p.y, pz = f.p.z;
    let rx = f.R.x, ry = 0, rz = f.R.z;
    let ux = 0, uy = 1, uz = 0;
    if (tw > 0 && abs > TUNNEL_FLAT) {
      sign = (lat || 0) >= 0 ? 1 : -1;
      ang = ((abs - TUNNEL_FLAT) / (PLAYER_LAT_MAX - TUNNEL_FLAT)) * TUNNEL_MAX_ANGLE;
      const a = ang * tw;
      const localLat = sign * ((1 - tw) * abs + tw * (TUNNEL_FLAT + TUNNEL_R * Math.sin(a)));
      const localY = tw * TUNNEL_R * (1 - Math.cos(a));
      px += f.R.x * localLat;
      pz += f.R.z * localLat;
      py += localY;
      bank = sign * a;
      const cb = Math.cos(bank), sb = Math.sin(bank);
      // rotate the flat right vector around the tangent by bank
      rx = f.R.x * cb;
      ry = sb;
      rz = f.R.z * cb;
      ux = -f.R.x * sb;
      uy = cb;
      uz = -f.R.z * sb;
    }
    out.p = out.p || {};
    out.T = out.T || {};
    out.R = out.R || {};
    out.U = out.U || {};
    out.p.x = px; out.p.y = py; out.p.z = pz;
    out.T.x = f.T.x; out.T.y = f.T.y; out.T.z = f.T.z;
    out.R.x = rx; out.R.y = ry; out.R.z = rz;
    out.U.x = ux; out.U.y = uy; out.U.z = uz;
    out.bank = bank;
    out.sign = sign;
    out.angle = ang;
    out.tunnel = tw;
    out.f = f;
    return out;
  }

  /** Surface point + offset along the banked normal (for air rings / air height). */
  function surfacePoint(s, lat, h, out) {
    out = surface(s, lat, out);
    const hh = h || 0;
    out.x = out.p.x + out.U.x * hh;
    out.y = out.p.y + out.U.y * hh;
    out.z = out.p.z + out.U.z * hh;
    return out;
  }

  return {
    sMax: S_MAX, roadHalf: ROAD_HALF, baseY: BASE_Y, playerLatMax: PLAYER_LAT_MAX,
    tunnels: TUNNELS, tunnelRamp: TUNNEL_RAMP,
    frame, point, surface, surfacePoint, tunnelWeight, tunnelAt
  };
}
