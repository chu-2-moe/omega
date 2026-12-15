/* OMEGA v3.0 「幻想狂想曲」— pure tests for traits, move sheet, air actions & multi-tier tricks.
 * Run: node dev/v30-actions-test.mjs   (also part of `pnpm test:omega` if present) */
import fs from 'node:fs';
import {
  TRAITS, BASE_MODS, DEFAULT_CHARACTER, ULTRA_IDS, traitFor, isUltra, maxJumps
} from '../src/traits.js';
import { MOVE_GROUPS, MOVE_LIST, MOVE_TIP, SIGNATURE_POSES } from '../src/actions.js';
import {
  createAir, resetAir, launchAir, airJump, startSlam, stepAir, trickResult, ringTouches,
  JUMP_V, JUMP_BOOST_V, SPIN_MAX, FLIP_MAX, SPIN_RATE, FLIP_RATE, AIR_GRAVITY, TRICK_BONUS
} from '../src/tricks.js';

let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) { pass++; } else { fail++; console.error('FAIL:', msg); } };
const eq = (a, b, msg) => ok(a === b, `${msg} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const near = (a, b, eps, msg) => ok(Math.abs(a - b) <= eps, `${msg} (got ${a}, want ${b}±${eps})`);

/* ---------- M4 kit parity ---------- */
const kit = JSON.parse(fs.readFileSync(new URL('./m4-v3-kit.json', import.meta.url), 'utf8'));
eq(Object.keys(TRAITS).length, 19, '19 traits');
eq(Object.keys(kit.traits).length, 19, 'M4 kit has 19 traits');
eq(Object.keys(kit.moves).length, 24, 'M4 kit has 24 moves');
eq(Object.keys(kit.awaken).length, 19, 'M4 kit has 19 awaken lines');
eq(MOVE_LIST.length, 24, '24 moves in MOVE_GROUPS');
eq(MOVE_GROUPS.length, 6, '6 move groups');
ok(MOVE_TIP.length > 8, 'M4 move tip present');
eq(Object.keys(SIGNATURE_POSES).length, 19, '19 signature poses');
eq(new Set(Object.values(SIGNATURE_POSES).map((p) => JSON.stringify(p))).size, 19, 'all 19 signature poses are distinct');
for (const id of Object.keys(TRAITS)) ok(!!SIGNATURE_POSES[id], `signature pose exists: ${id}`);

for (const id of Object.keys(TRAITS)) {
  const t = traitFor(id);
  const k = kit.traits[id];
  ok(!!k, `trait exists in M4 kit: ${id}`);
  if (k) { eq(t.name, k.name, `trait name matches M4: ${id}`); eq(t.en, k.en, `trait en matches M4: ${id}`); eq(t.desc, k.desc, `trait desc matches M4: ${id}`); }
  eq(t.awaken, kit.awaken[id], `awaken line matches M4: ${id}`);
  ok(typeof t.mods === 'object' && Object.keys(t.mods).length >= Object.keys(BASE_MODS).length, `mods merged: ${id}`);
  ok(Object.values(t.mods).every((v) => typeof v === 'number' && Number.isFinite(v)), `mods numeric: ${id}`);
}
const kitMoveNames = new Set(Object.values(kit.moves).map((m) => m.name));
for (const m of MOVE_LIST) {
  ok(kitMoveNames.has(m.name), `move name matches M4 kit: ${m.id}/${m.name}`);
  ok(!!m.keys && !!m.tip && !!m.score, `move metadata complete: ${m.id}`);
  ok(kit.moves[m.id] && kit.moves[m.id].en === m.en, `move en matches M4 kit: ${m.id}`);
}

/* ---------- traits ---------- */
eq(DEFAULT_CHARACTER, 'deepseek', 'default rider = deepseek (你的模型 / 小鲸)');
ok(isUltra('deepseek') && isUltra('minimax-m4'), '小鲸 & M4 are MAX ULTRA');
ok(!isUltra('tihu') && !isUltra('claude'), 'others are not ultra');
eq(maxJumps('deepseek'), 3, '小鲸 鲸跃三段 = 3 jumps');
eq(maxJumps('chatgpt'), 3, 'GPT 龙翼 = 3 jumps');
eq(maxJumps('tihu'), 2, 'default double jump = 2');
eq(traitFor('tihu').mods.clean, 1.25, 'tihu clean multiplier');
eq(traitFor('tihu').mods.cleanFlat, 12, 'tihu clean flat');
eq(traitFor('minimax-m4').mods.burst, 1.35, 'M4 longer awakening');
eq(traitFor('minimax-m4').mods.cutAt, 0.55, 'M4 lower awaken threshold');
eq(traitFor('claude').mods.comboWindow, 1.5, 'Claude longer combo window');
eq(traitFor('claude-opus').mods.cutAt, 0.52, 'Opus lower awaken threshold');
eq(traitFor('claude-fish').mods.ringRadius, 1.32, '克劳德鱼 bigger ring radius');
eq(traitFor('copilot').mods.gateWindow, 1.3, 'Copilot wider gate window');
eq(traitFor('kimi').mods.comboCap, 10, 'Kimi combo cap 10');
eq(traitFor('grok').mods.air, 1.28, 'Grok air trick multiplier');
eq(traitFor('nvidia').mods.burstScore, 1.25, 'CUDA burst score multiplier');
eq(traitFor('doubao').mods.orb, 1.5, '豆包 stardust multiplier');
eq(traitFor('qwen').mods.gate, 1.2, '千问 gate multiplier');
eq(traitFor('qwq').mods.trick, 1.22, 'QwQ trick multiplier');
eq(traitFor('yuanbao').mods.score, 1.12, '元宝 global score multiplier');
eq(traitFor('gemini').mods.steer, 1.15, '猫猫 steering multiplier');
eq(traitFor('deepseek').mods.glide, 0.28, '小鲸 glide factor');
eq(traitFor('chatgpt').mods.glide, 0.24, 'GPT glide factor');
ok(traitFor('unknown-rider').id === 'deepseek', 'unknown rider falls back to default');

/* ---------- air: double / triple jump, super jump, slam, glide ---------- */
{
  const a = createAir();
  launchAir(a, 24, false, 1);
  eq(a.jumps, 1, 'launch sets jumps=1');
  near(a.vy, JUMP_V + ((24 - 23) / 33) * 0.6, 0.01, 'normal jump vy');
  ok(airJump(a, 24, false, 2), 'double jump fires');
  eq(a.jumps, 2, 'jumps=2 after double');
  ok(!airJump(a, 24, false, 2), 'third jump blocked at maxJumps=2');
  ok(airJump(a, 24, false, 3), 'third jump allowed at maxJumps=3');
  eq(a.jumps, 3, 'jumps=3');
  ok(!airJump(a, 24, false, 3), 'fourth jump blocked');
  resetAir(a);
  launchAir(a, 24, true, 2);
  near(a.vy, JUMP_BOOST_V + ((24 - 23) / 33) * 0.6, 0.01, 'super jump vy');
  ok(a.vy > JUMP_V + 1.5, 'super jump clearly higher');
  ok(startSlam(a), 'slam starts');
  ok(a.slam && a.vy <= -19, 'slam vy strongly negative');
  resetAir(a);
  launchAir(a, 24, false, 3);
  airJump(a, 24, false, 2);
  eq(a.vy > 0, true, 'double jump re-lifts');

  // glide: same launch/time, glide falls less and records glideT
  const g1 = createAir(), g2 = createAir();
  launchAir(g1, 24, true, 0); launchAir(g2, 24, true, 0);
  g1.y = 8; g2.y = 8;
  g1.y = 60; g2.y = 60; g1.vy = 12; g2.vy = 12;
  for (let i = 0; i < 110; i++) { stepAir(g1, { steer: 0, flip: false, glide: false }, 1 / 120); stepAir(g2, { steer: 0, flip: false, glide: true, glideFactor: 0.28 }, 1 / 120); }
  ok(g2.vy > g1.vy, 'glide has higher (less negative) vy');
  ok(g2.y > g1.y, 'glide stays higher');
  ok(g2.glideT > 0.2 && g2.gliding, 'glideT accumulates');
}

/* ---------- multi-tier spin / flip / combos / slam ---------- */
function fly(a, input, seconds, startY = 60) {
  a.active = true; a.y = startY; a.vy = 6; a.t = 0;
  const n = Math.round(seconds * 120);
  for (let i = 0; i < n; i++) stepAir(a, input, 1 / 120);
  a.y = 0; a.vy = -1; stepAir(a, null, 0.001);
  return trickResult(a, 0);
}
{
  const spin1 = fly(createAir(), { steer: 0.72, flip: false }, 0.86);
  eq(spin1.spinCount, 1, '1 spin from ~0.86s steer');
  ok(spin1.label === '星旋 360°' && spin1.base === 240, 'spin 360 label/base');
  const spin2 = fly(createAir(), { steer: 0.72, flip: false }, 1.55);
  eq(spin2.spinCount, 2, '2 spins: 720');
  ok(spin2.base === 480 && spin2.label === '星旋 720°' && spin2.en === 'STAR SPIN ×2', 'spin 720 label/base');
  const spin3 = fly(createAir(), { steer: 0.72, flip: false }, 2.3);
  eq(spin3.spinCount, 3, '3 spins: 1080');
  ok(spin3.base === 720 && spin3.label === '星旋 1080°', 'spin 1080 label/base');
  const flip1 = fly(createAir(), { steer: 0, flip: true }, 0.8);
  eq(flip1.flipCount, 1, '1 flip');
  ok(flip1.base === 360 && flip1.label === '星翻 360°', 'flip 360');
  const flip2 = fly(createAir(), { steer: 0, flip: true }, 1.6);
  eq(flip2.flipCount, 2, '2 flips (720)');
  ok(flip2.base === 720 && flip2.label === '星翻 720°', 'flip 720');
  const back = fly(createAir(), { steer: 0, flip: true, flipDir: -1, flipStyle: 'back' }, 0.8);
  ok(back.flipCount === 1 && back.label === '后空翻 360°' && back.en === 'BACK FLIP', 'back flip direction + label');
  const front = fly(createAir(), { steer: 0, flip: true, flipDir: 1, flipStyle: 'front' }, 0.8);
  ok(front.flipCount === 1 && front.label === '前空翻 360°' && front.en === 'FRONT FLIP', 'front flip label');
  const twin = fly(createAir(), { steer: 0.72, flip: true }, 0.86);
  ok(twin.twin && twin.spinCount === 1 && twin.flipCount === 1, 'twin 1+1');
  ok(twin.base === 720 && twin.label === '双花式 · 星旋 + 星翻', 'twin base/label (legacy 720 kept)');
  ok(twin.clean === 0 && twin.total === 720, 'mid-flip twin landing: no clean (v3 upright rule)');
  const twinAligned = trickResult({ ...createAir(), active: false, t: 1, landedAt: 1, spin: Math.PI * 2, flip: Math.PI * 2, slam: false }, 0);
  ok(twinAligned.clean === 40 && twinAligned.total === 760, 'upright twin + clean = 760');
  const plain = fly(createAir(), { steer: 0, flip: false }, 0.8);
  ok(plain.clean === 40 && plain.base === 0, 'plain jump clean +40');
  const midSpin = fly(createAir(), { steer: 0.72, flip: false }, 1.0);
  ok(midSpin.spinCount === 1 && midSpin.clean === 0, 'landing 1.2 turns mid-spin: no clean');
  const halfFlip = trickResult({ ...createAir(), active: false, t: 0.8, landedAt: 0.8, spin: 0, flip: Math.PI, slam: false }, 0);
  ok(halfFlip.flipCount === 0 && halfFlip.clean === 0, 'half flip (no full turn) is not a clean landing');
  const slightWobble = trickResult({ ...createAir(), active: false, t: 0.8, landedAt: 0.8, spin: 0.3, flip: 0, slam: false }, 0);
  ok(slightWobble.clean === 40, 'tiny wobble (~17°) still clean');
  const triple = fly(createAir(), { steer: 0.72, flip: true }, 1.46);
  ok(triple.spinCount === 1 && triple.flipCount === 2 && triple.base === 240 + 360 * 2 + 120, 'triple 1+2 = 1080');
  ok(triple.label === '三花式 · 星旋 + 双翻', 'triple label 1+2');
  const quad = fly(createAir(), { steer: 0.72, flip: true }, 1.95);
  ok(quad.spinCount >= 2 && quad.flipCount >= 2 && quad.base === 240 * 2 + 360 * 2 + 120, 'quad 2+2 = 1320');
  ok(quad.label.startsWith('四花式'), 'quad label');
  const sl = createAir();
  launchAir(sl, 24, false, 0); sl.active = true; sl.y = 5; sl.vy = 0; sl.t = 0.5; sl.slam = true;
  for (let i = 0; i < 120; i++) { stepAir(sl, null, 1 / 120); if (!sl.active) break; }
  const sr = trickResult(sl, 0);
  ok(sr.slam && sr.base >= TRICK_BONUS.slam, 'slam adds +120');
  ok(sr.label.includes('星落猛击'), 'slam label');
  const legacy = createAir();
  legacy.active = true; legacy.y = 40; legacy.vy = 5; legacy.flip = 0;
  for (let i = 0; i < 100; i++) stepAir(legacy, { steer: 0, boost: true }, 1 / 120);
  ok(legacy.flip > 0, 'legacy {boost:true} still flips (compat)');
  const slamGlide = createAir();
  slamGlide.active = true; slamGlide.y = 20; slamGlide.vy = -19.5; slamGlide.slam = true;
  for (let i = 0; i < 20; i++) stepAir(slamGlide, { steer: 0, flip: false, glide: true, glideFactor: 0.24 }, 1 / 120);
  ok(slamGlide.glideT === 0 && slamGlide.vy < -23, 'slam overrides glide (no cap / no glideT)');
}

/* ---------- ring radius ---------- */
{
  const bike = { lat: 1.55, speed: 24 };
  const wallRing = { kind: 'wall', lat: 0, h: 1.0, s: 10 };
  ok(!ringTouches(wallRing, { lat: 1.55, speed: 24 }, null, 1), 'wall ring default radius misses at 1.55');
  ok(ringTouches(wallRing, { lat: 1.55, speed: 24 }, null, 1.32), '克劳德鱼 1.32 ring radius hits at 1.55');
  const airRing = { kind: 'air', lat: 0, h: 2.0, s: 10 };
  ok(ringTouches(airRing, { lat: 1.6, speed: 24 }, { y: 2.0 }, 1), 'air ring default lat 1.7 hit at 1.6');
  ok(!ringTouches(airRing, { lat: 2.2, speed: 24 }, { y: 2.0 }, 1.0), 'air ring out of default range at 2.2');
  ok(ringTouches(airRing, { lat: 2.2, speed: 24 }, { y: 2.0 }, 1.32), 'air ring with 1.32 radius hits at 2.2');
  ok(!ringTouches(airRing, { lat: 0, speed: 24 }, { y: 0.4 }, 1), 'air ring requires air height');
}

/* ---------- constants sanity ---------- */
eq(SPIN_MAX, Math.PI * 6, 'spin max 3 turns');
eq(FLIP_MAX, Math.PI * 4, 'flip max 2 turns');
ok(SPIN_RATE > 0 && FLIP_RATE > 0 && AIR_GRAVITY > 0, 'rates positive');

console.log(`\nv3.0 actions/traits/tricks: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
