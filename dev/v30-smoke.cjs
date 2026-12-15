const { chromium } = require('C:/Program Files/nodejs/node_modules/@playwright/mcp/node_modules/playwright');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const base = 'file:///' + path.join(__dirname, '..', 'index.html').replace(/\\/g, '/');
(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errs.push('ERR ' + e.message));
  await page.goto(base, { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => window.__OMEGA__ && window.__OMEGA__.ready, null, { timeout: 40000 });
  await page.evaluate(() => __OMEGA_TEST__.startGame());
  await page.waitForFunction(() => __OMEGA__.mode === 'play', null, { timeout: 40000 });
  await sleep(1800);
  const snap = () => page.evaluate(() => __OMEGA__);
  const s0 = await snap();
  console.log('BOOT', JSON.stringify({ v: s0.version, name: s0.buildName, ch: s0.character, trait: s0.trait?.name, ultra: s0.ultra, default: s0.defaultCharacter, moves: s0.moves, maxJumps: s0.maxJumps, capsule: s0.bike?.s }));
  await page.click('#glCanvas', { position: { x: 800, y: 450 } }).catch(() => {});
  // steering visibility
  await page.evaluate(() => __OMEGA_TEST__.teleport(150, 0, 24));
  await sleep(500);
  const c0 = await snap();
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'v30-steer-center.png') });
  await page.keyboard.down('ArrowRight'); await sleep(900); await page.keyboard.up('ArrowRight'); await sleep(150);
  const c1 = await snap();
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'v30-steer-right.png') });
  await page.keyboard.down('ArrowLeft'); await sleep(1500); await page.keyboard.up('ArrowLeft'); await sleep(150);
  const c2 = await snap();
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'v30-steer-left.png') });
  console.log('STEER', JSON.stringify({ lat0: c0.bike.lat, lat1: c1.bike.lat, lat2: c2.bike.lat, cam0: c0.camera, p0: c0.playerPos, cam1: c1.camera, p1: c1.playerPos, cam2: c2.camera, p2: c2.playerPos }));
  // double + triple jump
  await page.evaluate(() => __OMEGA_TEST__.teleport(150, 0, 24));
  await sleep(300);
  await page.keyboard.press('Space'); await sleep(160);
  const j1 = await snap();
  await page.keyboard.press('Space'); await sleep(160);
  const j2 = await snap();
  await page.keyboard.press('Space'); await sleep(160);
  const j3 = await snap();
  console.log('JUMPS', JSON.stringify({ j1: j1.air.jumps, y1: j1.air.y, j2: j2.air.jumps, y2: j2.air.y, j3: j3.air.jumps, y3: j3.air.y }));
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'v30-triple-jump.png') });
  await sleep(1800);
  // super jump via hook
  await page.evaluate(() => { __OMEGA_TEST__.land(); __OMEGA_TEST__.teleport(150, 0, 24); });
  await sleep(300);
  const vyN = await page.evaluate(() => { __OMEGA_TEST__.jump(false); return __OMEGA__.air.vy; });
  await page.evaluate(() => { __OMEGA_TEST__.land(); }); await sleep(350);
  const vyS = await page.evaluate(() => { __OMEGA_TEST__.jump(true); return __OMEGA__.air.vy; });
  console.log('SUPER', JSON.stringify({ vyN, vyS }));
  await sleep(1200);
  // glide test
  await page.evaluate(() => { __OMEGA_TEST__.land(); __OMEGA_TEST__.teleport(150, 0, 24); }); await sleep(300);
  await page.evaluate(() => __OMEGA_TEST__.jump(true)); await sleep(250);
  await page.keyboard.down('KeyG'); await sleep(500);
  const gl = await snap();
  await page.keyboard.up('KeyG');
  console.log('GLIDE', JSON.stringify({ active: gl.air.active, gliding: gl.air.gliding, glideT: gl.air.glideT, vy: gl.air.vy, y: gl.air.y }));
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'v30-glide.png') });
  await sleep(1600);
  // slam
  await page.evaluate(() => { __OMEGA_TEST__.land(); __OMEGA_TEST__.teleport(150, 0, 24); }); await sleep(300);
  await page.evaluate(() => { __OMEGA_TEST__.jump(true); }); await sleep(300);
  await page.keyboard.down('KeyS'); await page.keyboard.press('Space'); await page.keyboard.up('KeyS'); await sleep(120);
  const sl = await snap();
  console.log('SLAM', JSON.stringify({ active: sl.air.active, slam: sl.air.slam, vy: sl.air.vy, y: sl.air.y }));
  await sleep(900);
  const sl2 = await snap();
  console.log('SLAM-LAND', JSON.stringify({ tricks: sl2.tricks, score: sl2.score }));
  // dash double tap
  await page.evaluate(() => __OMEGA_TEST__.teleport(150, 0, 24)); await sleep(300);
  await page.keyboard.press('KeyD'); await sleep(80); await page.keyboard.press('KeyD'); await sleep(150);
  const d1 = await snap();
  console.log('DASH', JSON.stringify({ dashCD: d1.dashCD, lat: d1.bike.lat, tricks: d1.tricks }));
  // act + signature
  await page.evaluate(() => __OMEGA_TEST__.teleport(150, 0, 24)); await sleep(300);
  await page.keyboard.press('KeyE'); await sleep(150);
  const a1 = await snap();
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'v30-wheelie.png') });
  await page.keyboard.press('KeyT'); await sleep(150);
  const a2 = await snap();
  console.log('ACT/SIG', JSON.stringify({ actT: a1.actT, actKind: a1.actKind, poseT: a2.poseT, tricks: a2.tricks, score: a2.score }));
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'v30-signature.png') });
  await sleep(500);
  // awakening burst
  await page.evaluate(() => { __OMEGA_TEST__.teleport(150, 0, 30); __OMEGA_TEST__.setBurstEnergy(0.95); }); await sleep(300);
  await page.keyboard.press('ShiftLeft'); await sleep(260);
  const b1 = await snap();
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'v30-awaken.png') });
  await sleep(250);
  const b2 = await snap();
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'v30-awaken2.png') });
  await sleep(1000);
  const b3 = await snap();
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'v30-burst-after.png') });
  console.log('AWAKEN', JSON.stringify({ b1: { burst: b1.burst, cutT: b1.cutT, awakenOpen: b1.awakenOpen, score: b1.score }, b2: { cutT: b2.cutT, awakenOpen: b2.awakenOpen, cam: b2.camera }, b3: { burst: b3.burst, cutT: b3.cutT, awakenOpen: b3.awakenOpen, boosting: b3.bike.boosting } }));
  // M4 awakening
  await sleep(2500);
  await page.evaluate(() => { __OMEGA_TEST__.setCharacter('minimax-m4'); __OMEGA_TEST__.teleport(150, 0, 30); __OMEGA_TEST__.setBurstEnergy(0.9); }); await sleep(500);
  await page.keyboard.press('ShiftLeft'); await sleep(300);
  const m1 = await snap();
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'v30-awaken-m4.png') });
  console.log('M4', JSON.stringify({ ch: m1.character, trait: m1.trait?.name, ultra: m1.ultra, awakenOpen: m1.awakenOpen, cutT: m1.cutT, awakenName: await page.textContent('#awakenName'), line: await page.textContent('#awakenLine') }));
  await sleep(1600);
  // char panel + move sheet
  await page.evaluate(() => { __OMEGA_TEST__.setCharacter('deepseek'); }); await sleep(300);
  await page.keyboard.press('KeyP'); await sleep(400);
  const p0 = await snap();
  await page.click('#moveSheet summary').catch(() => {}); await sleep(500);
  const rows = await page.evaluate(() => document.querySelectorAll('#moveList .mv-row').length);
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'v30-pause-moves.png') });
  console.log('PAUSE', JSON.stringify({ paused: p0.paused, trait: p0.trait?.name, rows, card: await page.evaluate(() => { const c = document.querySelector('.pause-card'); const r = c.getBoundingClientRect(); return { h: Math.round(r.height), sh: c.scrollHeight, ch: c.clientHeight }; }) }));
  await page.keyboard.press('KeyP'); await sleep(300);
  // character panel
  await page.keyboard.press('KeyC'); await sleep(500);
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'v30-char-panel.png') });
  const chars = await page.evaluate(() => ({ n: document.querySelectorAll('.char-opt').length, traits: document.querySelectorAll('.c-trait').length, ultra: document.querySelectorAll('.c-ultra').length, sel: document.querySelector('.char-opt.sel')?.dataset.char, selTrait: document.querySelector('.char-opt.sel .c-trait')?.textContent }));
  console.log('CHARS', JSON.stringify(chars));
  console.log('ERRS', errs.length ? errs.slice(0, 6) : 'none');
  await browser.close();
})().catch((e) => { console.error('FATAL', e && e.stack || e); process.exit(1); });
