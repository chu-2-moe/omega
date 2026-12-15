const { chromium } = require('C:/Program Files/nodejs/node_modules/@playwright/mcp/node_modules/playwright');
const path = require('path');
const fs = require('fs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console:' + m.text()); });
  await page.goto('file:///' + path.join(__dirname, '..', 'index.html').replace(/\\/g, '/'), { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => window.__OMEGA__ && window.__OMEGA__.ready, null, { timeout: 40000 });
  await page.evaluate(() => __OMEGA_TEST__.startGame());
  await page.waitForFunction(() => __OMEGA__.mode === 'play', null, { timeout: 40000 });
  await page.click('#glCanvas', { position: { x: 800, y: 450 } }).catch(() => {});
  await sleep(2200);
  // pre-inject R2 module (local copy) so offline fetch isn't needed for this visual test
  await page.addScriptTag({ path: path.join(__dirname, 'r2-ultra-plus-v3.2.js') });
  for (const id of ['deepseek', 'minimax-m4']) {
    await page.evaluate((cid) => { __OMEGA_TEST__.setCharacter(cid); __OMEGA_TEST__.teleport(196, 0, 24); __OMEGA_TEST__.setCameraMode('beauty'); __OMEGA_TEST__.setGlanceOrbit(0.62); }, id);
    await sleep(1000);
    const before = await page.evaluate(() => ({ calls: __OMEGA_DEBUG__.S.world && __OMEGA_DEBUG__.S.world.stats ? __OMEGA_DEBUG__.S.world.stats() : null, info: __OMEGA_DEBUG__.S.world && __OMEGA_DEBUG__.S.world.renderer ? __OMEGA_DEBUG__.S.world.renderer.info.render : null }));
    await page.screenshot({ path: path.join(__dirname, '..', 'shots', `v32-plus-${id}-before.png`) });
    const ok = await page.evaluate((cid) => __OMEGA_TEST__.loadUltra(cid), id);
    await sleep(1200);
    const st = await page.evaluate(() => __OMEGA_TEST__.ultraState());
    const after = await page.evaluate(() => ({ info: __OMEGA_DEBUG__.S.world && __OMEGA_DEBUG__.S.world.renderer ? __OMEGA_DEBUG__.S.world.renderer.info.render : null, fps: __OMEGA__.fps, p95: __OMEGA__.p95 }));
    await page.screenshot({ path: path.join(__dirname, '..', 'shots', `v32-plus-${id}.png`) });
    console.log(id, 'load=', ok, 'state=', JSON.stringify(st), 'before=', JSON.stringify(before), 'after=', JSON.stringify(after));
    // signature pose for a second angle
    await page.evaluate(() => { __OMEGA_TEST__.setGlanceOrbit(0.2); });
    await sleep(500);
    await page.screenshot({ path: path.join(__dirname, '..', 'shots', `v32-plus-${id}-front.png`) });
  }
  // panel UI screenshot
  await page.evaluate(() => { __OMEGA_TEST__.openUltra(); });
  await sleep(1000);
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'v32-ultra-panel.png') });
  const links = await page.evaluate(() => Array.from(document.querySelectorAll('#ultraGrid a')).map((a) => a.href));
  console.log('links', JSON.stringify(links));
  console.log('ERRS', errs.length ? errs.slice(0, 6) : 'none');
  await browser.close();
})().catch((e) => { console.error('FATAL', e && e.stack || e); process.exit(1); });
