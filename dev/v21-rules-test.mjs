#!/usr/bin/env node
/* OMEGA v2.1 rules sanity: track surface mapping, tricks, star hoops, wall awards. */
import { createTrack, TUNNELS, TUNNEL_FLAT, TUNNEL_MAX_ANGLE, tunnelWeight } from '../src/track.js';
import { createCourse, LENGTH } from '../src/course.js';
import {
  createAir, launchAir, stepAir, trickResult, ringTouches, createWallState, stepWallAward,
  WALL_ANGLE, CEIL_ANGLE, AIR_GRAVITY, JUMP_V
} from '../src/tricks.js';

let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('  FAIL  ' + msg); } };
const near = (a, b, eps = 1e-3) => Math.abs(a - b) <= eps;

/* ---- track / tunnels ---- */
ok(TUNNELS.length === 3, '3 star tunnels');
ok(TUNNELS.every((t) => t.s0 > 0 && t.s1 < LENGTH && t.s1 > t.s0), 'tunnel ranges valid');
ok(TUNNELS[0].name === '潮汐星隧' && TUNNELS[1].name === '极光回廊' && TUNNELS[2].name === '镜海天穹', 'M4 tunnel names');

const core = { trackX: (s) => 11 * Math.sin((Math.PI * 2 * s) / 800 + 0.35), trackY: (s) => 0.72 * Math.sin((Math.PI * 2 * s) / 300 + 0.6) };
const track = createTrack(core);
ok(tunnelWeight(TUNNELS[0].s0) === 0 && tunnelWeight(TUNNELS[0].s0 + 20) === 1, 'tunnel weight ramps 0→1');
ok(tunnelWeight(TUNNELS[0].s1) === 0, 'tunnel weight ends at 0');
ok(tunnelWeight(300) === 0, 'outside tunnel = 0');

const sMid = (TUNNELS[0].s0 + TUNNELS[0].s1) / 2;
const fl = track.surface(sMid, 0, {});
ok(near(fl.bank, 0) && near(fl.p.y, track.frame(sMid, {}).p.y, 0.01), 'center lane stays flat');
const midLat = track.surface(sMid, 1.8, {});
ok(near(midLat.bank, 0), 'inside flat corridor bank=0');
const wall = track.surface(sMid, 2.7, {});
ok(wall.bank > WALL_ANGLE && wall.bank < CEIL_ANGLE, 'lat 2.7 = wall bank');
ok(wall.p.y > track.frame(sMid, {}).p.y + 0.2, 'wall lifts rider');
const ceil = track.surface(sMid, 3.5, {});
ok(ceil.bank > 2.5 && near(Math.abs(ceil.angle), TUNNEL_MAX_ANGLE, 1e-2), 'lat 3.5 ≈ 165° near ceiling');
ok(ceil.p.y > wall.p.y && Math.abs(ceil.p.x - track.frame(sMid, {}).p.x) < 6, 'ceiling point stays in tunnel span');
const n = Math.hypot(ceil.U.x, ceil.U.y, ceil.U.z);
ok(near(n, 1, 1e-6), 'surface normal unit length');
ok(ceil.U.y < 0, 'near-ceiling normal points downward/inward');
const sp = track.surfacePoint(sMid, 3.05, 2.0, {});
const sf = track.surface(sMid, 3.05, {});
ok(near(sp.y, sf.p.y + sf.U.y * 2.0, 1e-6), 'surfacePoint applies normal offset');
// monotonic smooth: bank rises with lat (>flat), left mirror
const right = track.surface(sMid, 3.0, {});
const left = track.surface(sMid, -3.0, {});
ok(right.bank > 0 && left.bank < 0 && near(right.bank, -left.bank, 1e-6), 'left/right wall bank mirror');
ok(right.p.y > 1 && left.p.y > 1, 'both walls rise');

/* ---- course rings ---- */
const course = createCourse(track);
ok(course.rings.length === 24, '24 star hoops');
const airRings = course.rings.filter((r) => r.kind === 'air');
const wallRings = course.rings.filter((r) => r.kind === 'wall');
const ceilRings = course.rings.filter((r) => r.kind === 'ceil');
ok(airRings.length === 12 && wallRings.length === 6 && ceilRings.length === 6, '12 air + 6 wall + 6 ceiling rings');
ok(airRings.every((r) => r.h > 1.6), 'air rings float above ground');
ok(airRings.every((r) => r.bonus === 160), 'air ring bonus is 160 (matches HUD/docs)');
ok(wallRings.every((r) => Math.abs(r.lat) >= 2.5) && ceilRings.every((r) => Math.abs(r.lat) >= 3.0), 'wall/ceiling rings on outer lanes');
ok(wallRings.every((r) => tunnelWeight(r.s) > 0.9) && ceilRings.every((r) => tunnelWeight(r.s) > 0.9), 'wall/ceiling rings inside tunnels');
ok(course.rings.every((r) => r.s > 0 && r.s < LENGTH), 'ring s valid');
ok(course.rings.every((r, i) => i === 0 || course.rings[i - 1].s <= r.s), 'rings sorted by s');

/* ---- jump / air / tricks ---- */
const air = createAir();
launchAir(air, 30, false, 0);
ok(air.active && air.vy > JUMP_V - 0.01, 'launch sets vy');
let maxY = 0, landed = false, steps = 0;
while (!landed && steps++ < 500) { landed = stepAir(air, { steer: 0, boost: false }, 1 / 120); maxY = Math.max(maxY, air.y); }
const expectedH = (JUMP_V ** 2) / (2 * AIR_GRAVITY);
ok(landed && near(maxY, expectedH, 0.06), 'jump apex matches physics (' + maxY.toFixed(2) + ' vs ' + expectedH.toFixed(2) + ')');
ok(air.landedAt > 0.6 && air.landedAt < 1.0, 'airtime plausible (' + air.landedAt.toFixed(2) + 's)');
ok(trickResult(air, 0).total === 40, 'clean landing +40');
ok(!trickResult(air, 0).hasTrick, 'no trick if no rotation');

const air2 = createAir();
launchAir(air2, 30, true, 0);
let land2 = false; steps = 0;
while (!land2 && steps++ < 500) land2 = stepAir(air2, { steer: 1, boost: true }, 1 / 120);
const tr = trickResult(air2, 0);
ok(tr.twin && tr.base === 720, 'spin+flip = twin trick base 720');
const trAligned = trickResult(Object.assign({}, air2, { spin: Math.PI * 2, flip: Math.PI * 2 }), 0);
ok(trAligned.clean === 40 && trAligned.total === 760, 'twin + clean = 760 (upright)');
ok(trickResult(air2, 1.9).ceiling === 80, 'ceiling landing +80');
const air3 = createAir(); launchAir(air3, 30, false, 0);
let land3 = false; steps = 0;
while (!land3 && steps++ < 500) land3 = stepAir(air3, { steer: 1, boost: false }, 1 / 120);
const tr3 = trickResult(air3, 0);
ok(tr3.spin && !tr3.flip && tr3.base === 240, 'spin only = 240');

/* ringTouch */
const airRing = airRings[1];
ok(ringTouches(airRing, { lat: airRing.lat }, { y: airRing.h }), 'air ring hit at apex height');
ok(!ringTouches(airRing, { lat: airRing.lat }, { y: 0 }), 'air ring requires air');
ok(!ringTouches(airRing, { lat: airRing.lat + 2.2 }, { y: airRing.h }), 'air ring lateral miss');
const wRing = wallRings[0];
const wSurf = track.surface(wRing.s, wRing.lat, {});
ok(ringTouches(wRing, { lat: wRing.lat }, { y: 0 }), 'wall ring collectible grounded on wall');
ok(!ringTouches(wRing, { lat: 0 }, { y: 0 }), 'wall ring not collectible in center');
ok(wSurf.bank > WALL_ANGLE, 'wall ring lat is truly on wall (' + wSurf.bank.toFixed(2) + ' rad)');
const cRing = ceilRings[0];
const cSurf = track.surface(cRing.s, cRing.lat, {});
ok(cSurf.bank > CEIL_ANGLE, 'ceiling ring lat is past vertical (' + cSurf.bank.toFixed(2) + ' rad)');

/* wall awards */
const ws = createWallState();
const wctx = { tunnelId: 'tide', side: 1, angle: 1.5, tunnelWeight: 1 };
let out = stepWallAward(ws, wctx, 0.1);
ok(!out.wall, 'no wall award before min time');
let wallAwarded = 0;
for (let i = 0; i < 4; i++) { out = stepWallAward(ws, wctx, 0.1); wallAwarded += out.wall; }
ok(wallAwarded === 1, 'wall award after 0.28s');
let tickCount = 0;
for (let i = 0; i < 20; i++) { out = stepWallAward(ws, wctx, 0.1); if (out.tick) tickCount++; }
ok(tickCount >= 3, 'wall tick awards accrue (' + tickCount + ')');
out = stepWallAward(ws, { tunnelId: 'tide', side: 1, angle: 2.0, tunnelWeight: 1 }, 0.1);
ok(out.ceil === 1, 'ceiling award after angle crosses threshold');
const ws2 = createWallState();
out = stepWallAward(ws2, { tunnelId: 'tide', side: 0, angle: 0, tunnelWeight: 1 }, 0.1);
ok(!out.wall, 'center corridor yields no wall award');
// precise boundary: 0.27s no award, 0.28s award; ticks = 12 × +30 = +360 cap
const ws3 = createWallState();
let wallAt = 0, ticks = 0;
for (let i = 1; i <= 700; i++) {
  out = stepWallAward(ws3, wctx, 0.01);
  if (out.wall && !wallAt) wallAt = i * 0.01;
  if (out.tick) ticks++;
}
ok(wallAt > 0.27 && wallAt < 0.29, 'wall award boundary 0.28s (' + wallAt.toFixed(2) + ')');
ok(ticks === 12, 'wall ticks exactly 12 × +30 cap (' + ticks + ')');

console.log(`\nv2.1 rules: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
