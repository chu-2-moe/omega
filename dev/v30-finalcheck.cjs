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
  await sleep(2200);
  const snap = () => page.evaluate(() => { const S = __OMEGA_DEBUG__.S; const v = S.playerPos.clone().project(S.camera); return { lat: +S.bike.lat.toFixed(2), x: Math.round((v.x * 0.5 + 0.5) * innerWidth), dashT: +(S.dashT || 0).toFixed(2), mode: S.mode, poseT: +(S.poseT || 0).toFixed(2), cutT: +(S.cutT || 0).toFixed(2) }; });
  await page.evaluate(() => __OMEGA_TEST__.teleport(150, 0, 24)); await sleep(600);
  const c = await snap();
  await page.keyboard.down('ArrowRight'); await sleep(800); await page.keyboard.up('ArrowRight'); await sleep(160);
  const r = await snap();
  await page.evaluate(() => __OMEGA_TEST__.teleport(150, 0, 24)); await sleep(500);
  await page.keyboard.down('ArrowLeft'); await sleep(800); await page.keyboard.up('ArrowLeft'); await sleep(160);
  const l = await snap();
  // keyboard double-tap right -> dash to screen right (lat negative)
  await page.evaluate(() => __OMEGA_TEST__.teleport(150, 0, 24)); await sleep(500);
  await page.keyboard.press('ArrowRight'); await sleep(70); await page.keyboard.down('ArrowRight'); await sleep(220);
  const d = await snap();
  await page.keyboard.up('ArrowRight'); await sleep(300);
  // pause + T
  await page.keyboard.press('KeyP'); await sleep(400);
  await page.keyboard.press('KeyT'); await sleep(300);
  const p = await snap();
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'v30-pause-T.png') });
  await page.keyboard.press('KeyP'); await sleep(400);
  console.log('FINALCHECK', JSON.stringify({ center: c, right: r, left: l, dashRight: d, pauseT: p }));
  console.log('ERRS', errs.length ? errs.slice(0, 4) : 'none');
  await browser.close();
})().catch((e) => { console.error('FATAL', e && e.stack || e); process.exit(1); });
