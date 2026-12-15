/* v3.1 — phone wallpapers 1440×2560 for 小鲸 & M4 (front + awakening), 4K pack bonus. */
const { chromium } = require('C:/Program Files/nodejs/node_modules/@playwright/mcp/node_modules/playwright');
const path = require('path');
const fs = require('fs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'dev', 'ultra-pack', '04-phone');
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--force-device-scale-factor=1'] });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 2560 }, deviceScaleFactor: 1 })).newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/') + '?quality=ultra', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.__OMEGA__ && window.__OMEGA__.ready, null, { timeout: 60000 });
  await page.evaluate(() => __OMEGA_TEST__.startGame());
  await page.waitForFunction(() => __OMEGA__.mode === 'play', null, { timeout: 60000 });
  await page.addStyleTag({ content: '#hud,.touch,.hud-audio,#sideRail,#voiceBubble,.changelog,.char-panel,.net-panel,.photo-tag,#sectorBanner,#gateFeed,#trickBanner{display:none!important}' });
  await sleep(2200);
  for (const id of ['deepseek', 'minimax-m4']) {
    await page.evaluate((cid) => { __OMEGA_TEST__.setCharacter(cid); __OMEGA_TEST__.teleport(196, 0, 24); __OMEGA_TEST__.setCameraMode('beauty'); __OMEGA_TEST__.setGlanceOrbit(0.62); }, id);
    await sleep(1400);
    await page.screenshot({ path: path.join(OUT, `${id}-phone-front.jpg`), type: 'jpeg', quality: 90 });
    await page.evaluate(() => { __OMEGA_TEST__.teleport(196, 0, 26); __OMEGA_TEST__.setGlanceOrbit(0.62); __OMEGA_TEST__.setBurstEnergy(1); });
    await sleep(500);
    await page.keyboard.press('ShiftLeft'); await sleep(230);
    await page.screenshot({ path: path.join(OUT, `${id}-phone-awaken.jpg`), type: 'jpeg', quality: 90 });
    await sleep(1600);
    await page.evaluate(() => __OMEGA_TEST__.setCameraMode('beauty'));
    await sleep(500);
    console.log('phone done', id, fs.readdirSync(OUT).filter((f) => f.startsWith(id)).map((f) => f + ':' + Math.round(fs.statSync(path.join(OUT, f)).size / 1024) + 'KB').join(' '));
  }
  console.log('errs', errs.length ? errs.slice(0, 4) : 'none');
  await browser.close();
})().catch((e) => { console.error('FATAL', e && e.stack || e); process.exit(1); });
