const { chromium } = require('C:/Program Files/nodejs/node_modules/@playwright/mcp/node_modules/playwright');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const base = 'file:///' + path.join(__dirname, '..', 'index.html').replace(/\\/g, '/');
(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 180)); });
  page.on('pageerror', (e) => errs.push('ERR ' + e.message));
  await page.goto(base, { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => window.__OMEGA__ && window.__OMEGA__.ready, null, { timeout: 40000 });
  await page.evaluate(() => __OMEGA_TEST__.startGame());
  await page.waitForFunction(() => __OMEGA__.mode === 'play', null, { timeout: 40000 });
  await page.click('#glCanvas', { position: { x: 800, y: 450 } }).catch(() => {});
  await sleep(5000);
  const q1 = await page.evaluate(() => __OMEGA__);
  await sleep(5000);
  const q2 = await page.evaluate(() => __OMEGA__);
  console.log('AUTO', JSON.stringify({ q1: { q: q1.quality, qm: q1.qualityMode, fps: q1.fps, p95: q1.p95, dpr: q1.dpr }, q2: { q: q2.quality, qm: q2.qualityMode, fps: q2.fps, p95: q2.p95, dpr: q2.dpr } }));
  // slam: hold S before pressing Space, keep S held through next frames
  await page.evaluate(() => __OMEGA_TEST__.teleport(150, 0, 24)); await sleep(400);
  await page.keyboard.down('KeyS'); await sleep(120);
  await page.evaluate(() => __OMEGA_TEST__.jump(true)); await sleep(260);
  await page.keyboard.press('Space'); await sleep(140);
  const sl = await page.evaluate(() => __OMEGA__);
  await page.keyboard.up('KeyS');
  console.log('SLAM', JSON.stringify({ active: sl.air.active, slam: sl.air.slam, vy: sl.air.vy, y: sl.air.y, tricks: sl.tricks }));
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'v30-slam.png') });
  await sleep(900);
  const sl2 = await page.evaluate(() => __OMEGA__);
  console.log('SLAM2', JSON.stringify({ tricks: sl2.tricks, score: sl2.score, air: sl2.air.active }));
  // pause closed layout
  await sleep(600);
  await page.keyboard.press('KeyP'); await sleep(500);
  const pause = await page.evaluate(() => { const c = document.querySelector('.pause-card'); const r = c.getBoundingClientRect(); const d = document.querySelector('#moveSheet'); return { rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), bottom: Math.round(r.bottom) }, sh: c.scrollHeight, ch: c.clientHeight, open: d ? d.open : null, links: [...document.querySelectorAll('.p-hd')].map(a => a.getAttribute('href')) }; });
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'v30-pause-closed.png') });
  console.log('PAUSE', JSON.stringify(pause));
  await page.keyboard.press('KeyP'); await sleep(300);
  // wall jump test: go to tunnel wall
  await page.evaluate(() => { __OMEGA_TEST__.teleport(470, 2.7, 34); }); await sleep(900);
  const w0 = await page.evaluate(() => __OMEGA__);
  await page.keyboard.press('Space'); await sleep(160);
  const w1 = await page.evaluate(() => __OMEGA__);
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'v30-walljump.png') });
  console.log('WALL', JSON.stringify({ surf0: w0.surface, air0: w0.air.active, air1: w1.air.active, jumps: w1.air.jumps, tricks: w1.tricks, lat1: w1.bike.lat }));
  await sleep(1000);
  // awaken hiding HUD screenshot
  await page.evaluate(() => { __OMEGA_TEST__.teleport(150, 0, 30); __OMEGA_TEST__.setBurstEnergy(0.95); }); await sleep(500);
  await page.keyboard.press('ShiftLeft'); await sleep(280);
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'v30-awaken-hudless.png') });
  const aw = await page.evaluate(() => ({ hud: getComputedStyle(document.querySelector('#hud')).visibility, aw: document.querySelector('#awaken').className, cut: __OMEGA__.cutT }));
  console.log('AWAKEN-UI', JSON.stringify(aw));
  await sleep(1500);
  console.log('ERRS', errs.length ? errs.slice(0, 5) : 'none');
  // mobile context
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const mp = await mctx.newPage();
  const merrs = [];
  mp.on('pageerror', (e) => merrs.push(e.message));
  await mp.goto(base, { waitUntil: 'load', timeout: 90000 });
  await mp.waitForFunction(() => window.__OMEGA__ && window.__OMEGA__.ready, null, { timeout: 40000 });
  await mp.evaluate(() => __OMEGA_TEST__.startGame());
  await mp.waitForFunction(() => __OMEGA__.mode === 'play', null, { timeout: 40000 });
  await sleep(2500);
  await mp.screenshot({ path: path.join(__dirname, '..', 'shots', 'v30-mobile.png') });
  const mob = await mp.evaluate(() => {
    const ids = ['touchLeft', 'touchRight', 'touchPOV', 'touchFlip', 'touchTrick', 'touchJump', 'touchGlide', 'touchBoost'];
    const rects = {};
    for (const id of ids) { const e = document.getElementById(id); const r = e.getBoundingClientRect(); rects[id] = { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), vis: getComputedStyle(e).display }; }
    return { rects, overflowX: document.documentElement.scrollWidth - innerWidth, quality: __OMEGA__.quality, device: __OMEGA__.deviceQuality };
  });
  console.log('MOBILE', JSON.stringify(mob));
  // tap boost on mobile
  await mp.evaluate(() => { __OMEGA_TEST__.setBurstEnergy(0.9); }); await sleep(200);
  await mp.tap('#touchBoost'); await sleep(350);
  const mb = await mp.evaluate(() => ({ burstT: __OMEGA__.burst.t, cut: __OMEGA__.burst.cut, awake: __OMEGA__.awakenOpen, err: null }));
  await mp.screenshot({ path: path.join(__dirname, '..', 'shots', 'v30-mobile-awaken.png') });
  console.log('MOBILE-BURST', JSON.stringify(mb), 'errs', merrs.length ? merrs.slice(0, 3) : 'none');
  await browser.close();
})().catch((e) => { console.error('FATAL', e && e.stack || e); process.exit(1); });
