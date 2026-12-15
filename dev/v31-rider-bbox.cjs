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
  await sleep(2000);
  const out = await page.evaluate(() => {
    const S = __OMEGA_DEBUG__.S; const root = S.rider.group; root.updateMatrixWorld(true);
    const res = [];
    root.traverse((o) => {
      if (!o.isMesh) return;
      if (!o.geometry || !o.geometry.boundingBox) { try { o.geometry.computeBoundingBox(); } catch (e) {} }
      const bb = o.geometry && o.geometry.boundingBox; if (!bb) return;
      const sx = bb.max.x - bb.min.x, sy = bb.max.y - bb.min.y, sz = bb.max.z - bb.min.z;
      const m = Math.max(sx, sy, sz);
      if (m > 1.5) res.push({ name: o.name || o.parent?.name || '?', parent: o.parent?.name || '', sx: +sx.toFixed(1), sy: +sy.toFixed(1), sz: +sz.toFixed(1), vis: o.visible, mat: o.material && o.material.type });
    });
    res.sort((a, b) => Math.max(b.sx, b.sy, b.sz) - Math.max(a.sx, a.sy, a.sz));
    return { rootChildren: root.children.map((c) => c.name + ':' + c.type + ' vis=' + c.visible), top: res.slice(0, 14), count: res.length };
  });
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})().catch((e) => { console.error('FATAL', e && e.stack || e); process.exit(1); });
