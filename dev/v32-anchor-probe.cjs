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
  await sleep(1500);
  for (const id of ['deepseek', 'minimax-m4']) {
    await page.evaluate((cid) => { __OMEGA_TEST__.setCharacter(cid); __OMEGA_TEST__.teleport(196, 0, 24); __OMEGA_TEST__.setCameraMode('beauty'); __OMEGA_TEST__.setGlanceOrbit(0.62); }, id);
    await sleep(900);
    const info = await page.evaluate(() => {
      const S = __OMEGA_DEBUG__.S; const root = S.rider.group; root.updateMatrixWorld(true);
      const V = S.camera.position.constructor;
      const out = { root: root.position.toArray().map((v) => +v.toFixed(2)), children: [] };
      for (const nm of ['head', 'torso', 'charHead', 'ultraHalo', 'ultraCrown', 'ultraRibbon', 'charTorso']) {
        const o = root.getObjectByName(nm); if (!o) continue;
        const w = o.getWorldPosition(new V());
        const rel = root.worldToLocal(w.clone());
        out[nm] = { local: o.position.toArray().map((v) => +v.toFixed(2)), world: w.toArray().map((v) => +v.toFixed(2)), relRoot: rel.toArray().map((v) => +v.toFixed(2)), scale: o.scale.toArray().map((v) => +v.toFixed(2)) };
      }
      out.named = root.children.filter((c) => c.name).map((c) => c.name);
      out.ultraLike = []; root.traverse((o) => { if (o.isMesh && o.material && o.material.isMeshStandardMaterial && o.name) out.ultraLike.push(o.name); });
      return out;
    });
    console.log(id, JSON.stringify(info));
  }
  await browser.close();
})().catch((e) => { console.error('FATAL', e && e.stack || e); process.exit(1); });
