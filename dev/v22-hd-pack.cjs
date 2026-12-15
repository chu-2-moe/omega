/* v2.2 HD Rider Pack renderer: 19 riders × front 3/4 + side, 2560×1440 clean photo.
 * HUD hidden via injected CSS; beauty cam only; no photo bars. Run: node dev/v22-hd-pack.cjs */
const { chromium } = require('C:/Program Files/nodejs/node_modules/@playwright/mcp/node_modules/playwright');
const path = require('path');
const fs = require('fs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'dev', 'hd-pack', '01-photos');
fs.mkdirSync(OUT, { recursive: true });
const IDS = ['tihu', 'deepseek', 'minimax-m4', 'minimax', 'gemini', 'chatgpt', 'claude', 'claude-fish', 'claude-opus', 'copilot', 'grok', 'nvidia', 'doubao', 'ernie', 'glm', 'kimi', 'qwen', 'qwq', 'yuanbao'];
(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--force-device-scale-factor=1'] });
  const page = await (await browser.newContext({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 })).newPage();
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
  page.on('pageerror', (e) => errs.push('ERR ' + e.message));
  const url = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/') + '?quality=ultra';
  await page.goto(url, { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => window.__OMEGA__ && window.__OMEGA__.ready, null, { timeout: 40000 });
  await page.evaluate(() => __OMEGA_TEST__.startGame());
  await page.waitForFunction(() => __OMEGA__.mode === 'play', null, { timeout: 40000 });
  await page.addStyleTag({ content: '#hud,.touch,.hud-audio,#sideRail,#voiceBubble,.changelog,.char-panel,.net-panel,.photo-tag,#sectorBanner,#gateFeed,#trickBanner{display:none!important}' });
  await page.evaluate(() => { __OMEGA_TEST__.teleport(196, 0, 24); __OMEGA_TEST__.setCameraMode('beauty'); });
  await sleep(1400);
  const out = [];
  for (const id of IDS) {
    await page.evaluate((cid) => __OMEGA_TEST__.setCharacter(cid), id);
    await sleep(950);
    await page.evaluate(() => __OMEGA_TEST__.setGlanceOrbit(0.62));
    await sleep(700);
    const f = path.join(OUT, `${id}-front.jpg`);
    await page.screenshot({ path: f, type: 'jpeg', quality: 88 });
    await page.evaluate(() => __OMEGA_TEST__.setGlanceOrbit(1.0));
    await sleep(700);
    const s = path.join(OUT, `${id}-side.jpg`);
    await page.screenshot({ path: s, type: 'jpeg', quality: 88 });
    out.push({ id, front: fs.statSync(f).size, side: fs.statSync(s).size });
    console.log('shot', id, out[out.length - 1].front, out[out.length - 1].side);
  }
  console.log('done', out.length, 'riders', 'errs', errs.length ? errs.slice(0, 4) : 'none');
  await browser.close();
})().catch((e) => { console.error('ERR', e && e.stack || e); process.exit(1); });
