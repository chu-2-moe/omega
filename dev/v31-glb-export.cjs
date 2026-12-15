/* v3.1 — export 小鲸 & MiniMax M4 MAX ULTRA (rider + bike, static display pose) as GLB.
 * Uses the game's live rider group + Three GLTFExporter (injected as an IIFE bundle). */
const { chromium } = require('C:/Program Files/nodejs/node_modules/@playwright/mcp/node_modules/playwright');
const path = require('path');
const fs = require('fs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'dev', 'ultra-pack', '03-models');
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })).newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/') + '?quality=ultra', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.__OMEGA__ && window.__OMEGA__.ready, null, { timeout: 60000 });
  await page.addScriptTag({ path: path.join(__dirname, 'gltf-exporter.bundle.js') });
  await page.evaluate(() => __OMEGA_TEST__.startGame());
  await page.waitForFunction(() => __OMEGA__.mode === 'play', null, { timeout: 60000 });
  await page.click('#glCanvas', { position: { x: 800, y: 450 } }).catch(() => {});
  await sleep(2600);
  for (const id of ['deepseek', 'minimax-m4']) {
    await page.evaluate((cid) => { __OMEGA_TEST__.setCharacter(cid); __OMEGA_TEST__.teleport(196, 0, 24); __OMEGA_TEST__.setCameraMode('beauty'); __OMEGA_TEST__.setGlanceOrbit(0.62); }, id);
    await sleep(1400);
    // signature pose, then freeze in photo mode so the pose is captured in the export
    await page.keyboard.press('KeyT'); await sleep(360);
    await page.keyboard.press('KeyH'); await sleep(220);
    const t0 = Date.now();
    const b64 = await page.evaluate(async () => {
      const Exporter = window.__GLTF_EXPORTER__;
      const S = __OMEGA_DEBUG__.S;
      const group = S.rider && S.rider.group;
      if (!group) throw new Error('rider group missing');
      // skip effects: fireworks/spark POINTS sit at (-100,-100,-100), and the flat blob
      // shadow plane (MeshBasicMaterial, ~0 height) would float in a standalone viewer.
      group.traverse((o) => {
        if (o.isPoints || o.isLine) { o.visible = false; return; }
        if (o.isMesh && o.material && o.material.isMeshBasicMaterial) {
          try { o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox; if (bb && (bb.max.y - bb.min.y) < 0.06) o.visible = false; } catch (e) {}
        }
      });
      return await new Promise((resolve, reject) => {
        try {
          const ex = new Exporter();
          ex.parse(group, (buf) => {
            try {
              const bytes = new Uint8Array(buf);
              let bin = '';
              const chunk = 0x8000;
              for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
              resolve({ b64: btoa(bin), bytes: bytes.length });
            } catch (e) { reject(e); }
          }, (err) => reject(err), { binary: true, onlyVisible: true });
        } catch (e) { reject(e); }
      });
    });
    const out = path.join(OUT, `${id}-max-ultra.glb`);
    fs.writeFileSync(out, Buffer.from(b64.b64, 'base64'));
    console.log('exported', id, b64.bytes, 'bytes in', Date.now() - t0, 'ms →', out);
    await page.keyboard.press('KeyH'); await sleep(500);
  }
  console.log('errs', errs.length ? errs.slice(0, 5) : 'none');
  await browser.close();
})().catch((e) => { console.error('FATAL', e && e.stack || e); process.exit(1); });
