/* Deterministic course: gates + guiding stardust orbs + v2.1 air/wall rings + sectors (lead-owned). */

import { TUNNELS } from './track.js';

export const LENGTH = 2400;
export const SECTOR_LEN = 600;
export const LAP_START = 28;

export const SECTORS = [
  {
    id: 0, name: '虚空海', en: 'VOID SEA',
    palette: { top: '#040515', mid: '#0a1230', horizon: '#16365c', glow: '#7ff6e4', warm: '#ffb45a', accent: '#ffcf8a', rose: '#ff6b8a', violet: '#9b7bff' }
  },
  {
    id: 1, name: '极光荒原', en: 'AURORA WILDS',
    palette: { top: '#07081a', mid: '#1a0d38', horizon: '#3a1c5c', glow: '#8dffb8', warm: '#ff9bd0', accent: '#c7a8ff', rose: '#ff7ac2', violet: '#7c6bff' }
  },
  {
    id: 2, name: '星鲸回廊', en: 'WHALE CATHEDRAL',
    palette: { top: '#030617', mid: '#081a3d', horizon: '#123a66', glow: '#73d8ff', warm: '#ffb26d', accent: '#ffe0a8', rose: '#ff6696', violet: '#a480ff' }
  },
  {
    id: 3, name: '黎明边界', en: 'DAWN EDGE',
    palette: { top: '#0a0718', mid: '#26122c', horizon: '#6a2e4a', glow: '#ffd58a', warm: '#ff9b6a', accent: '#fff0d0', rose: '#ff6f9a', violet: '#c2a6ff' }
  }
];

export function createCourse(track) {
  const gates = [];
  for (let i = 0; i < 20; i++) {
    const s = 130 + i * 112;
    const lat = 1.62 * Math.sin(i * 1.37 + 0.55) + 0.22 * Math.sin(i * 2.71 + 0.4);
    gates.push({ i, s, lat, radius: 2.55, perfect: 0.95, good: 2.05, sector: Math.floor(s / SECTOR_LEN) % SECTORS.length });
  }

  const orbs = [];
  let prev = { s: LAP_START + 38, lat: 0 };
  for (let gi = 0; gi < gates.length; gi++) {
    const g = gates[gi];
    for (let k = 1; k <= 5; k++) {
      const t = k / 6;
      const lat = prev.lat + (g.lat - prev.lat) * t + 0.28 * Math.sin(k * 2.1 + gi);
      orbs.push({ i: orbs.length, s: prev.s + (g.s - prev.s) * t, lat, gate: gi, y: 0.95 });
    }
    prev = { s: g.s, lat: g.lat };
  }
  for (let s = prev.s + 18; s < LENGTH - 34; s += 16) {
    orbs.push({ i: orbs.length, s, lat: 0.85 * Math.sin(s * 0.031 + 0.8), gate: -1, y: 0.95 });
  }

  /* v2.1 「幻想狂咲」— aerial & wall/ceiling rings.
   * air rings: jump through them (h = height along the surface normal).
   * wall/ceiling rings: live on the star-tunnel side arcs; steer far left/right
   * to climb the wall and collect them. */
  const rings = [];
  const airGroups = [
    { s: 300, lat: 0.0 },
    { s: 880, lat: -0.45 },
    { s: 1500, lat: 0.45 },
    { s: 2100, lat: 0.0 }
  ];
  for (const g of airGroups) {
    const offs = [
      { ds: -6, lat: g.lat - 0.42, h: 1.78 },
      { ds: 0,  lat: g.lat,        h: 2.12 },
      { ds: 6,  lat: g.lat + 0.42, h: 1.72 }
    ];
    for (const o of offs) {
      rings.push({ i: rings.length, s: g.s + o.ds, lat: o.lat, h: o.h, kind: 'air', radius: 1.34, bonus: 160, name: 'AIR RING' });
    }
  }
  for (const z of TUNNELS) {
    const offs = [
      { ds: 32, lat: 2.55,  h: 0.88, kind: 'wall', bonus: 180, name: 'WALL RING' },
      { ds: 46, lat: 3.05,  h: 0.88, kind: 'ceil', bonus: 240, name: 'CEILING RING' },
      { ds: 86, lat: -2.55, h: 0.88, kind: 'wall', bonus: 180, name: 'WALL RING' },
      { ds: 100, lat: -3.05, h: 0.88, kind: 'ceil', bonus: 240, name: 'CEILING RING' }
    ];
    for (const o of offs) {
      rings.push({
        i: rings.length, s: z.s0 + o.ds, lat: o.lat, h: o.h, kind: o.kind,
        radius: 1.34, bonus: o.bonus, name: o.name, tunnel: z.id
      });
    }
  }
  rings.sort((a, b) => a.s - b.s);
  rings.forEach((r, i) => { r.i = i; });

  function sectorAt(s) {
    const v = Math.floor(s / SECTOR_LEN);
    return ((v % SECTORS.length) + SECTORS.length) % SECTORS.length;
  }

  return { LENGTH, SECTOR_LEN, LAP_START, SECTORS, gates, orbs, rings, sectorAt };
}
