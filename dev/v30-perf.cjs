const { chromium } = require('C:/Program Files/nodejs/node_modules/@playwright/mcp/node_modules/playwright');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const base = 'file:///' + path.join(__dirname, '..', 'index.html').replace(/\\/g, '/');
(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(base + '?quality=ultra', { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => window.__OMEGA__ && window.__OMEGA__.ready, null, { timeout: 40000 });
  await page.evaluate(() => __OMEGA_TEST__.startGame());
  await page.waitForFunction(() => __OMEGA__.mode === 'play', null, { timeout: 40000 });
  await sleep(2500);
  async function sample(tag) {
    await page.evaluate(() => { const S = __OMEGA_DEBUG__.S; S.fpsFrames.length = 0; S.p95 = 0; });
    await sleep(3000);
    const s = await page.evaluate(() => { const S = __OMEGA_DEBUG__.S; const st = S.world && S.world.getStats ? S.world.getStats() : {}; return { char: S.character, trait: S.trait && S.trait.name, fps: +S.fps.toFixed(1), p95: +S.p95.toFixed(1), q: S.quality, calls: st.calls, tris: st.triangles, frame: S.fpsFrames.length }; });
    console.log(tag, JSON.stringify(s));
  }
  await page.evaluate(() => { __OMEGA_TEST__.teleport(150, 0, 28); }); await sleep(500);
  await sample('ultra-deepseek');
  for (const id of ['minimax-m4', 'tihu', 'claude', 'deepseek']) {
    await page.evaluate((cid) => { __OMEGA_TEST__.setCharacter(cid); __OMEGA_TEST__.teleport(150, 0, 28); }, id); await sleep(1200);
    await sample('ultra-' + id);
  }
  // burst perf with awaken overlay
  await page.evaluate(() => { __OMEGA_TEST__.setBurstEnergy(1); }); await sleep(200);
  await page.keyboard.press('ShiftLeft'); await sleep(300);
  await page.evaluate(() => { const S = __OMEGA_DEBUG__.S; S.fpsFrames.length = 0; });
  await sleep(1000);
  const b = await page.evaluate(() => { const S = __OMEGA_DEBUG__.S; return { fps: +S.fps.toFixed(1), p95: +S.p95.toFixed(1), burstT: +S.burstT.toFixed(2), cutT: +S.cutT.toFixed(2), cuts: S.cutKind }; });
  console.log('burst', JSON.stringify(b));
  // low tier check on deepseek ultra model
  await page.evaluate(() => __OMEGA_TEST__.setQuality('lite')); await sleep(1500);
  await page.evaluate(() => { const S = __OMEGA_DEBUG__.S; S.fpsFrames.length = 0; }); await sleep(2500);
  const l = await page.evaluate(() => { const S = __OMEGA_DEBUG__.S; return { fps: +S.fps.toFixed(1), p95: +S.p95.toFixed(1), q: S.quality, dpr: +S.world.pixelRatio.toFixed(2) }; });
  console.log('lite', JSON.stringify(l), 'errs', errs.length ? errs.slice(0, 3) : 'none');
  await browser.close();
})().catch((e) => { console.error('FATAL', e && e.stack || e); process.exit(1); });
