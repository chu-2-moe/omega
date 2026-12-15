const { chromium } = require('C:/Program Files/nodejs/node_modules/@playwright/mcp/node_modules/playwright');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const base = 'file:///' + path.join(__dirname, '..', 'index.html').replace(/\\/g, '/');
(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
  page.on('pageerror', (e) => errs.push('ERR ' + e.message));
  await page.goto(base, { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => window.__OMEGA__ && window.__OMEGA__.ready, null, { timeout: 40000 });
  await page.evaluate(() => __OMEGA_TEST__.startGame());
  await page.waitForFunction(() => __OMEGA__.mode === 'play', null, { timeout: 40000 });
  await page.click('#glCanvas', { position: { x: 800, y: 450 } }).catch(() => {});
  await sleep(3500);
  // --- awakening: slow-mo + auto gate, off-lane start ---
  const gateInfo = await page.evaluate(() => { const S = __OMEGA_DEBUG__.S; const gs = S.course.gates; const g = gs.find((x) => x.s > 200); return { s: g.s, lat: g.lat, i: gs.indexOf(g) }; });
  await page.evaluate((gi) => { __OMEGA_TEST__.teleport(gi.s - 9, 3.2, 34); __OMEGA_TEST__.setBurstEnergy(0.95); }, gateInfo);
  await sleep(400);
  const pre = await page.evaluate(() => { const S = __OMEGA_DEBUG__.S; return { s: S.bike.s, lat: S.bike.lat, gates: S.gatesPassed, combo: S.combo, score: S.score }; });
  await page.keyboard.press('ShiftLeft'); await sleep(260);
  const mid = await page.evaluate(() => { const S = __OMEGA_DEBUG__.S; return { cutT: +S.cutT.toFixed(2), s: +S.bike.s.toFixed(1), lat: +S.bike.lat.toFixed(2), gates: S.gatesPassed, combo: S.combo, cutKind: S.cutKind, burstT: +S.burstT.toFixed(2), pov: S.cameraMode }; });
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'v30-awaken-autogate.png') });
  await sleep(1100);
  const post = await page.evaluate(() => { const S = __OMEGA_DEBUG__.S; return { cutT: +S.cutT.toFixed(2), s: +S.bike.s.toFixed(1), lat: +S.bike.lat.toFixed(2), gates: S.gatesPassed, combo: S.combo, burstT: +S.burstT.toFixed(2), tricks: S.tricks, score: S.score }; });
  console.log('AWAKEN-GATE', JSON.stringify({ gateInfo, pre, mid, post, dist: +(post.s - pre.s).toFixed(1) }));
  await sleep(1800);
  // --- burst durations (energy just over cut threshold) ---
  async function dur(charId, energy) {
    await page.evaluate(([cid, en]) => { __OMEGA_TEST__.setCharacter(cid); __OMEGA_TEST__.teleport(150, 0, 30); __OMEGA_TEST__.setBurstEnergy(en); }, [charId, energy]);
    await sleep(400);
    await page.keyboard.press('ShiftLeft');
    const t0 = Date.now();
    let info = null;
    for (let i = 0; i < 70; i++) {
      await sleep(120);
      const s = await page.evaluate(() => { const S = __OMEGA_DEBUG__.S; return { burstT: +S.burstT.toFixed(2), boost: +S.bike.boost.toFixed(2), cut: S.cutT > 0 }; });
      if (i === 1) info = s;
      if (s.burstT <= 0) break;
    }
    return { charId, energy, ms: Date.now() - t0, early: info };
  }
  const m4 = await dur('minimax-m4', 0.56);
  await sleep(600);
  const opus = await dur('claude-opus', 0.53);
  await sleep(600);
  const ds = await dur('deepseek', 0.95);
  console.log('DUR', JSON.stringify({ m4, opus, ds, note: 'M4 expect ~2970ms, Opus ~2640ms, DeepSeek ~2200ms' }));
  // --- 1st-person awakening cut ---
  await page.evaluate(() => { __OMEGA_TEST__.setCharacter('deepseek'); __OMEGA_TEST__.teleport(150, 0, 30); __OMEGA_TEST__.setCameraMode('1st'); __OMEGA_TEST__.setBurstEnergy(0.95); });
  await sleep(600);
  await page.keyboard.press('ShiftLeft'); await sleep(240);
  const pv = await page.evaluate(() => { const S = __OMEGA_DEBUG__.S; return { mode: S.cameraMode, cutT: +S.cutT.toFixed(2), pov: S.rider && S.rider.pov, aw: __OMEGA__.awakenOpen }; }).catch(() => null);
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'v30-awaken-1st.png') });
  await sleep(1400);
  const pv2 = await page.evaluate(() => { const S = __OMEGA_DEBUG__.S; return { mode: S.cameraMode, cutT: +S.cutT.toFixed(2), pov: S.rider && S.rider.pov, cam: S.camera ? { x: +S.camera.position.x.toFixed(1), y: +S.camera.position.y.toFixed(1) } : null }; }).catch(() => null);
  console.log('POV-CUT', JSON.stringify({ pv, pv2 }));
  await page.evaluate(() => __OMEGA_TEST__.setCameraMode('3rd'));
  await sleep(600);
  // --- back flip vs front flip runtime ---
  await page.evaluate(() => { __OMEGA_TEST__.teleport(150, 0, 26); __OMEGA_TEST__.jump(true); }); await sleep(240);
  await page.keyboard.down('ArrowDown'); await sleep(420);
  const bf = await page.evaluate(() => { const S = __OMEGA_DEBUG__.S; return { flip: +S.air.flip.toFixed(2), style: S.air.flipStyle, active: S.air.active }; });
  await page.keyboard.up('ArrowDown');
  await sleep(500);
  await page.evaluate(() => { __OMEGA_TEST__.land(); __OMEGA_TEST__.teleport(150, 0, 26); }); await sleep(300);
  await page.evaluate(() => __OMEGA_TEST__.jump(true)); await sleep(240);
  await page.keyboard.down('ArrowUp'); await sleep(420);
  const ff = await page.evaluate(() => { const S = __OMEGA_DEBUG__.S; return { flip: +S.air.flip.toFixed(2), style: S.air.flipStyle, active: S.air.active }; });
  await page.keyboard.up('ArrowUp');
  console.log('FLIP-DIR', JSON.stringify({ back: bf, front: ff }));
  await sleep(900);
  // --- multi-touch: release boost should NOT clear held steer ---
  await page.evaluate(() => { __OMEGA_TEST__.setCharacter('deepseek'); __OMEGA_TEST__.teleport(150, 0, 26); });
  await sleep(400);
  const mt = await page.evaluate(() => {
    const S = __OMEGA_DEBUG__.S;
    const down = (id) => document.getElementById(id).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 11 }));
    const up = (id) => document.getElementById(id).dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 11 }));
    S.touch.left = false; S.burstQueued = false;
    down('touchLeft');
    const afterLeft = S.touch.left;
    down('touchBoost'); up('touchBoost');
    const afterBoostUp = { left: S.touch.left, burstQueued: S.burstQueued };
    up('touchLeft');
    const afterLeftUp = S.touch.left;
    return { afterLeft, afterBoostUp, afterLeftUp };
  });
  console.log('MULTITOUCH', JSON.stringify(mt));
  console.log('ERRS', errs.length ? errs.slice(0, 6) : 'none');
  await browser.close();
})().catch((e) => { console.error('FATAL', e && e.stack || e); process.exit(1); });
