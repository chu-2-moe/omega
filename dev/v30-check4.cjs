const { chromium } = require('C:/Program Files/nodejs/node_modules/@playwright/mcp/node_modules/playwright');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const base = 'file:///' + path.join(__dirname, '..', 'index.html').replace(/\\/g, '/');
(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(base, { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => window.__OMEGA__ && window.__OMEGA__.ready, null, { timeout: 40000 });
  await page.evaluate(() => __OMEGA_TEST__.startGame());
  await page.waitForFunction(() => __OMEGA__.mode === 'play', null, { timeout: 40000 });
  await page.click('#glCanvas', { position: { x: 800, y: 450 } }).catch(() => {});
  await sleep(2800);
  // dash displacement
  await page.evaluate(() => { __OMEGA_TEST__.teleport(150, 0, 26); }); await sleep(350);
  const d0 = await page.evaluate(() => ({ lat: __OMEGA__.bike.lat, s: __OMEGA__.bike.s }));
  await page.evaluate(() => __OMEGA_TEST__.dash(1)); await sleep(450);
  const d1 = await page.evaluate(() => ({ lat: __OMEGA__.bike.lat, s: __OMEGA__.bike.s }));
  console.log('DASH', JSON.stringify({ lat0: d0.lat, lat1: d1.lat, delta: +(d1.lat - d0.lat).toFixed(2) }));
  // backflip speed + slam
  await page.evaluate(() => { __OMEGA_TEST__.land(); __OMEGA_TEST__.teleport(150, 0, 34); }); await sleep(400);
  const v0 = await page.evaluate(() => ({ sp: +__OMEGA__.bike.speed.toFixed(1), lat: __OMEGA__.bike.lat }));
  await page.evaluate(() => __OMEGA_TEST__.jump(true)); await sleep(220);
  await page.keyboard.down('ArrowDown'); await sleep(420);
  const bf = await page.evaluate(() => { const S = __OMEGA_DEBUG__.S; return { spin: +S.air.spin.toFixed(1), flip: +S.air.flip.toFixed(2), style: S.air.flipStyle, speed: +S.bike.speed.toFixed(1), slam: S.air.slam, active: S.air.active }; });
  await page.keyboard.up('ArrowDown');
  console.log('BACKFLIP', JSON.stringify({ startSpeed: v0.sp, after: bf }));
  await sleep(700);
  // slam with ↓ held + Space; read slam quickly via injected jump queue
  await page.evaluate(() => { __OMEGA_TEST__.land(); __OMEGA_TEST__.teleport(150, 0, 30); }); await sleep(350);
  await page.evaluate(() => __OMEGA_TEST__.jump(true)); await sleep(220);
  const sl = await page.evaluate(() => { const S = __OMEGA_DEBUG__.S; S.keys.KeyS = true; S.jumpQueued = true; return true; });
  await sleep(45);
  const sl1 = await page.evaluate(() => { const S = __OMEGA_DEBUG__.S; return { slam: S.air.slam, vy: +S.air.vy.toFixed(1), flip: +S.air.flip.toFixed(2), active: S.air.active, tricks: S.tricks, score: S.score }; });
  await sleep(1200);
  const sl2 = await page.evaluate(() => { const S = __OMEGA_DEBUG__.S; S.keys.KeyS = false; return { slam: S.air.slam, active: S.air.active, tricks: S.tricks, score: S.score, label: document.querySelector('#trickT')?.textContent, kicker: document.querySelector('#trickK')?.textContent }; });
  console.log('SLAM', JSON.stringify({ early: sl1, after: sl2 }));
  // pause during cut cleanup + 1st POV restore
  await page.evaluate(() => { __OMEGA_TEST__.teleport(150, 0, 30); __OMEGA_TEST__.setCameraMode('1st'); __OMEGA_TEST__.setBurstEnergy(0.95); }); await sleep(500);
  await page.keyboard.press('ShiftLeft'); await sleep(180);
  await page.keyboard.press('KeyP'); await sleep(350);
  const pc = await page.evaluate(() => { const S = __OMEGA_DEBUG__.S; return { mode: S.mode, cutT: S.cutT, cutKind: S.cutKind, show: document.querySelector('#awaken').classList.contains('show'), body: document.body.classList.contains('is-awaken'), povHidden: !!(S.rider && S.rider.pov), modeCam: S.cameraMode }; });
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'v30-pause-during-cut.png') });
  await page.keyboard.press('KeyP'); await sleep(600);
  const pc2 = await page.evaluate(() => { const S = __OMEGA_DEBUG__.S; return { mode: S.mode, cutT: S.cutT, pivot: S.rider && S.rider.pov, cam: S.cameraMode, burstT: +S.burstT.toFixed(2) }; }).catch(() => null);
  console.log('PAUSE-CUT', JSON.stringify({ during: pc, after: pc2 }));
  await page.evaluate(() => __OMEGA_TEST__.setCameraMode('3rd'));
  await sleep(1400);
  // reduced motion: burst triggers without cut-in
  const rctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, reducedMotion: 'reduce' });
  const rp = await rctx.newPage();
  await rp.goto(base, { waitUntil: 'load', timeout: 90000 });
  await rp.waitForFunction(() => window.__OMEGA__ && window.__OMEGA__.ready, null, { timeout: 40000 });
  await rp.evaluate(() => __OMEGA_TEST__.startGame());
  await rp.waitForFunction(() => __OMEGA__.mode === 'play', null, { timeout: 40000 });
  await rp.evaluate(() => { const S = __OMEGA_DEBUG__.S; S.bike.boost = 0.95; }); await sleep(500);
  await rp.keyboard.press('ShiftLeft'); await sleep(220);
  const red = await rp.evaluate(() => { const S = __OMEGA_DEBUG__.S; return { reduced: S.reducedMotion, cutT: S.cutT, burstT: +S.burstT.toFixed(2), show: document.querySelector('#awaken').classList.contains('show'), boosting: S.bike.boosting }; });
  console.log('REDUCED', JSON.stringify(red));
  console.log('ERRS', errs.length ? errs.slice(0, 5) : 'none');
  await browser.close();
})().catch((e) => { console.error('FATAL', e && e.stack || e); process.exit(1); });
