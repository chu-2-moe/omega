const { chromium } = require('C:/Program Files/nodejs/node_modules/@playwright/mcp/node_modules/playwright');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const base = 'file:///' + path.join(__dirname, '..', 'index.html').replace(/\\/g, '/');
(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  async function run(tag, query, throttle, waitMs) {
    const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    const cdp = await ctx.newCDPSession(page);
    await page.goto(base + query, { waitUntil: 'load', timeout: 60000 });
    await page.waitForFunction(() => window.__OMEGA__ && window.__OMEGA__.ready, null, { timeout: 30000 });
    if (throttle) await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
    await page.evaluate(() => __OMEGA_TEST__.startGame());
    await page.waitForFunction(() => __OMEGA__.mode === 'play', null, { timeout: 30000 });
    await page.evaluate(() => __OMEGA_TEST__.teleport(480, 0, 32));
    await sleep(waitMs);
    const s = await page.evaluate(() => ({ q: __OMEGA__.quality, qm: __OMEGA__.qualityMode, dq: __OMEGA__.deviceQuality, dpr: __OMEGA__.dpr, autoDpr: __OMEGA__.autoDpr, fps: __OMEGA__.fps, p95: __OMEGA__.p95, calls: __OMEGA_DEBUG__?.S?.world?.getStats?.().calls, tris: __OMEGA_DEBUG__?.S?.world?.getStats?.().triangles }));
    await page.screenshot({ path: path.join(__dirname, '..', 'shots', `v22-lowc-${tag}.png`) });
    console.log(tag, JSON.stringify(s), 'errs', errs.length ? errs.slice(0, 2) : 0);
    await page.close();
  }
  await run('auto-6x', '', 6, 9000);
  await run('lite-6x', '?low=1', 6, 6000);
  await run('eco-6x', '?quality=eco', 6, 6000);
  await browser.close();
})().catch((e) => { console.error('ERR', e && e.stack || e); process.exit(1); });
