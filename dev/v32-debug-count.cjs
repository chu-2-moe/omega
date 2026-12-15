const { chromium } = require('C:/Program Files/nodejs/node_modules/@playwright/mcp/node_modules/playwright');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  await page.goto('https://play.linyucion.com/?quality=ultra', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.__OMEGA__ && window.__OMEGA__.ready, null, { timeout: 60000 });
  await page.evaluate(() => __OMEGA_TEST__.startGame());
  await page.waitForFunction(() => __OMEGA__.mode === 'play', null, { timeout: 60000 });
  await sleep(2000);
  const res = await page.evaluate(async () => {
    await __OMEGA_TEST__.loadUltra('deepseek');
    await new Promise((r) => setTimeout(r, 600));
    const S = __OMEGA_DEBUG__.S; const root = S.rider.group;
    const counts = {};
    ['charHead', 'torso', 'head'].forEach((n) => { const o = root.getObjectByName(n); if (o) counts[n] = o.children.map((c) => c.name || c.type).slice(-8); });
    return { mod: { count: window.__OMEGA_ULTRA_PLUS__.count, char: window.__OMEGA_ULTRA_PLUS__.char, ready: window.__OMEGA_ULTRA_PLUS__.ready }, state: __OMEGA_TEST__.ultraState(), counts, rootLast: root.children.slice(-6).map((c) => c.name || c.type) };
  });
  console.log(JSON.stringify(res, null, 1));
  // switch to M4 and inspect leftovers
  const res2 = await page.evaluate(async () => {
    __OMEGA_TEST__.setCharacter('minimax-m4'); await new Promise((r) => setTimeout(r, 600));
    const S = __OMEGA_DEBUG__.S; const root = S.rider.group;
    return { mod: window.__OMEGA_ULTRA_PLUS__.count, state: __OMEGA_TEST__.ultraState(), headTail: root.getObjectByName('charHead').children.map((c) => c.name || c.type).slice(-6), rootTail: root.children.map((c) => c.name || c.type).slice(-6), torso: root.getObjectByName('torso').children.map((c) => c.name || c.type).slice(-6) };
  });
  console.log(JSON.stringify(res2, null, 1));
  await browser.close();
})().catch((e) => { console.error('FATAL', e && e.stack || e); process.exit(1); });
