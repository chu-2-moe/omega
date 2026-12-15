const { chromium } = require('C:/Program Files/nodejs/node_modules/@playwright/mcp/node_modules/playwright');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
  await page.goto('file:///' + path.join(__dirname, '..', 'index.html').replace(/\\/g, '/'), { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => window.__OMEGA__ && window.__OMEGA__.ready, null, { timeout: 40000 });
  await page.evaluate(() => __OMEGA_TEST__.startGame());
  await page.waitForFunction(() => __OMEGA__.mode === 'play', null, { timeout: 40000 });
  await sleep(1400);
  await page.evaluate(() => { __OMEGA_TEST__.setCharacter('deepseek'); __OMEGA_TEST__.teleport(196, 0, 24); __OMEGA_TEST__.setCameraMode('beauty'); __OMEGA_TEST__.setGlanceOrbit(0.62); });
  await sleep(1000);
  const out = await page.evaluate(() => {
    const S = __OMEGA_DEBUG__.S; const root = S.rider.group; root.updateMatrixWorld(true);
    const res = {};
    for (const nm of ['ultraHaloRing', 'ultraHaloPearls', 'ultraCrownStar', 'ultraRibbon', 'ultraPearls', 'ultraAiguillette', 'ultraBraids', 'ultraHaloTeeth', 'ultraHaloStars', 'ultraClapBody']) {
      const o = root.getObjectByName(nm); if (!o) continue;
      let par = o.parent, chain = []; while (par && par !== root) { chain.push(par.name || par.type); par = par.parent; }
      o.geometry && o.geometry.computeBoundingBox();
      const bb = o.geometry && o.geometry.boundingBox;
      res[nm] = { pos: o.position.toArray().map((v) => +v.toFixed(2)), scale: o.scale.toArray().map((v) => +v.toFixed(2)), parentChain: chain, type: o.type, mat: o.material && o.material.type, bb: bb ? [bb.min.toArray().map(v => +v.toFixed(2)), bb.max.toArray().map(v => +v.toFixed(2))] : null };
    }
    return res;
  });
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})().catch((e) => { console.error('FATAL', e && e.stack || e); process.exit(1); });
