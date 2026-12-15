const { chromium } = require('C:/Program Files/nodejs/node_modules/@playwright/mcp/node_modules/playwright');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const base = 'file:///' + path.join(__dirname, '..', 'index.html').replace(/\\/g, '/');
(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  const page = await ctx.newPage(); const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
  page.on('pageerror', (e) => errs.push('ERR ' + e.message));
  await page.goto(base, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.__OMEGA__ && window.__OMEGA__.ready, null, { timeout: 30000 });
  await page.evaluate(() => __OMEGA_TEST__.startGame());
  await page.waitForFunction(() => __OMEGA__.mode === 'play', null, { timeout: 30000 });
  await sleep(3200);
  // changelog
  await page.keyboard.press('KeyL'); await sleep(400);
  const cl = await page.evaluate(() => ({ open: __OMEGA__.changelogOpen, title: document.getElementById('clTitle')?.textContent, sisters: document.querySelectorAll('.cl-sister').length, credit: document.querySelectorAll('.cl-credit').length, hd: document.querySelector('.cl-hdpack a')?.getAttribute('href'), body: document.getElementById('changelogBody')?.innerText || '' }));
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'v22-changelog.png') });
  await page.keyboard.press('Escape'); await sleep(300);
  // B from 1st returns to 1st; pause preview
  await page.keyboard.press('KeyV'); await sleep(200); // 1st
  await page.keyboard.press('KeyB'); await sleep(500);
  const b1 = await page.evaluate(() => ({ m: __OMEGA__.cameraMode, g: __OMEGA__.glance }));
  await page.keyboard.press('KeyB'); await sleep(300);
  const b2 = await page.evaluate(() => ({ m: __OMEGA__.cameraMode }));
  await page.keyboard.press('KeyP'); await sleep(300); // pause in 1st
  await page.keyboard.press('KeyB'); await sleep(500); // beauty in pause
  const p1 = await page.evaluate(() => ({ m: __OMEGA__.cameraMode, g: __OMEGA__.glance, pause: __OMEGA__.paused, btn: document.querySelector('#btnPauseGlance span')?.textContent, chip: document.getElementById('camChip')?.textContent }));
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'v22-pause-glance.png') });
  await page.keyboard.press('KeyB'); await sleep(200); await page.keyboard.press('KeyP'); await sleep(300);
  // photo tag click exit
  await page.keyboard.press('KeyV'); await sleep(200); // cycle to beauty? 1st->beauty after previous B returned to 1st
  await page.keyboard.press('KeyH'); await sleep(400);
  const ph1 = await page.evaluate(() => ({ m: __OMEGA__.cameraMode, photo: __OMEGA__.photo }));
  await page.click('#photoTag'); await sleep(250);
  const ph2 = await page.evaluate(() => ({ photo: __OMEGA__.photo }));
  // saved quality + auto restore
  await page.evaluate(() => __OMEGA_TEST__.setQuality('lite')); await sleep(400);
  const q1 = await page.evaluate(() => ({ q: __OMEGA__.quality, m: __OMEGA__.qualityMode, dq: __OMEGA__.deviceQuality }));
  await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => window.__OMEGA__ && window.__OMEGA__.ready, null, { timeout: 30000 });
  const q2 = await page.evaluate(() => ({ q: __OMEGA__.quality, m: __OMEGA__.qualityMode, dq: __OMEGA__.deviceQuality }));
  await page.evaluate(() => __OMEGA_TEST__.setQuality('auto')); await sleep(400);
  const q3 = await page.evaluate(() => ({ q: __OMEGA__.quality, m: __OMEGA__.qualityMode, dq: __OMEGA__.deviceQuality }));
  console.log('cl', JSON.stringify({ open: cl.open, title: cl.title, sisters: cl.sisters, credit: cl.credit, hd: cl.hd, tbd: cl.body.includes('<TBD>'), v22: cl.body.includes('幻想回眸'), kimi: cl.body.includes('Kimi'), claudeCode: cl.body.includes('Claude Code'), antigravity: cl.body.includes('Antigravity'), cursor: cl.body.includes('Cursor'), codex: cl.body.includes('Codex') }));
  console.log('b1', JSON.stringify(b1), 'b2', JSON.stringify(b2), 'p1', JSON.stringify(p1), 'ph1', JSON.stringify(ph1), 'ph2', JSON.stringify(ph2));
  console.log('q1', JSON.stringify(q1), 'q2', JSON.stringify(q2), 'q3', JSON.stringify(q3));
  console.log('errs', errs.length ? errs.slice(0, 5) : 'none');
  await browser.close();
})().catch((e) => { console.error('ERR', e && e.stack || e); process.exit(1); });
