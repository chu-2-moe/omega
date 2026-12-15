/* v3.0 MAX ULTRA pack renderer — 小鲸 & MiniMax M4, 3840×2160 clean stills:
 * front 3/4, side, signature pose, and the DNF-style awakening cut-in. */
const { chromium } = require('C:/Program Files/nodejs/node_modules/@playwright/mcp/node_modules/playwright');
const path = require('path');
const fs = require('fs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'dev', 'ultra-pack', '01-4k');
fs.mkdirSync(OUT, { recursive: true });
const IDS = ['deepseek', 'minimax-m4'];
(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--force-device-scale-factor=1'] });
  const page = await (await browser.newContext({ viewport: { width: 3840, height: 2160 }, deviceScaleFactor: 1 })).newPage();
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
  page.on('pageerror', (e) => errs.push('ERR ' + e.message));
  const url = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/') + '?quality=ultra';
  await page.goto(url, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.__OMEGA__ && window.__OMEGA__.ready, null, { timeout: 60000 });
  await page.evaluate(() => __OMEGA_TEST__.startGame());
  await page.waitForFunction(() => __OMEGA__.mode === 'play', null, { timeout: 60000 });
  await page.addStyleTag({ content: '#hud,.touch,.hud-audio,#sideRail,#voiceBubble,.changelog,.char-panel,.net-panel,.photo-tag,#sectorBanner,#gateFeed,#trickBanner{display:none!important}' });
  await sleep(2200);
  for (const id of IDS) {
    await page.evaluate((cid) => { __OMEGA_TEST__.setCharacter(cid); __OMEGA_TEST__.teleport(196, 0, 24); __OMEGA_TEST__.setCameraMode('beauty'); __OMEGA_TEST__.setGlanceOrbit(0.62); }, id);
    await sleep(1400);
    await page.screenshot({ path: path.join(OUT, `${id}-4k-front.jpg`), type: 'jpeg', quality: 90 });
    await page.evaluate(() => __OMEGA_TEST__.setGlanceOrbit(1.0)); await sleep(800);
    await page.screenshot({ path: path.join(OUT, `${id}-4k-side.jpg`), type: 'jpeg', quality: 90 });
    // signature pose (T) in beauty cam
    await page.evaluate(() => { __OMEGA_TEST__.setGlanceOrbit(0.55); }); await sleep(500);
    await page.evaluate(() => __OMEGA_TEST__.signature()); await sleep(300);
    await page.screenshot({ path: path.join(OUT, `${id}-4k-signature.jpg`), type: 'jpeg', quality: 90 });
    await page.evaluate(() => { __OMEGA_TEST__.land(); __OMEGA_TEST__.teleport(196, 0, 26); __OMEGA_TEST__.setGlanceOrbit(0.62); __OMEGA_TEST__.setBurstEnergy(1); });
    await sleep(500);
    await page.keyboard.press('ShiftLeft'); await sleep(210);
    await page.screenshot({ path: path.join(OUT, `${id}-4k-awaken.jpg`), type: 'jpeg', quality: 90 });
    await sleep(1700);
    await page.evaluate(() => __OMEGA_TEST__.setCameraMode('beauty'));
    await sleep(400);
    console.log('done', id, fs.readdirSync(OUT).filter((f) => f.startsWith(id)).map((f) => f + ':' + Math.round(fs.statSync(path.join(OUT, f)).size / 1024) + 'KB').join(' '));
  }
  console.log('errs', errs.length ? errs.slice(0, 4) : 'none');
  await browser.close();
})().catch((e) => { console.error('FATAL', e && e.stack || e); process.exit(1); });
