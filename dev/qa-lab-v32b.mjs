/* v3.2 follow-up: play-mode ULTRA+ HUD chip / riding / perf / M4 switch; mobile; base85 proof */
import { createRequire } from 'node:module';
import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('C:/Program Files/nodejs/node_modules/@playwright/mcp/node_modules/playwright');
const __dirname = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const SHOTS = path.join(__dirname, '..', 'shots'); const FILE_URL = 'file:///' + path.join(__dirname, '..', 'index.html').replace(/\\/g, '/');
const ONLINE = 'https://play.linyucion.com'; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const R = { shots: [], logs: {} };
const addLog = (name, page) => { const b = { errors: [], pe: [], failed: [], req: 0 }; page.on('console', (m) => { if (m.type() === 'error') b.errors.push(m.text().slice(0, 180)); }); page.on('pageerror', (e) => b.pe.push(String(e && e.message || e).slice(0, 180))); page.on('requestfailed', (r) => b.failed.push(r.url().slice(0, 110))); page.on('request', () => b.req++); R.logs[name] = b; };
async function shot(p, n, d) { const f = 'qa-lab-v32-' + n + '.png'; try { await p.screenshot({ path: path.join(SHOTS, f), timeout: 25000 }); R.shots.push({ file: f, desc: d || '' }); } catch (e) {} }
const waitReady = (p) => p.waitForFunction(() => window.__OMEGA__ && window.__OMEGA__.ready, null, { timeout: 45000 });
const waitMode = (p, m) => p.waitForFunction((x) => window.__OMEGA__ && window.__OMEGA__.mode === x, m, { timeout: 25000 });
const startPlay = async (p) => { await waitReady(p); await p.evaluate(() => __OMEGA_TEST__.startGame()); await waitMode(p, 'play'); await sleep(900); await p.click('#glCanvas', { position: { x: 800, y: 450 } }).catch(() => {}); };
const S = (p) => p.evaluate(() => { const o = window.__OMEGA__ || {}; const W = window.__OMEGA_DEBUG__.S; const q = (s) => document.querySelector(s); let us = null; try { us = __OMEGA_TEST__.ultraState(); } catch (e) {} return { mode: o.mode, char: o.character, chip: q('#traitChip') ? q('#traitChip').textContent.trim() : null, ultra: us, open: q('#ultraPanel') ? !q('#ultraPanel').hidden : null, status: (q('#ultraStatus') || {}).textContent, s: W.bike ? +W.bike.s.toFixed(1) : null, world: W.world && W.world.getStats ? W.world.getStats() : null, panel: (() => { const e = q('#ultraPanel'); if (!e || e.hidden) return null; const b = q('.u-card') || e; const r = b.getBoundingClientRect(); return { card: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, ov: document.documentElement.scrollWidth - innerWidth }; })() }; });
async function fpsSample(page, ms) { return page.evaluate((dur) => new Promise((res) => { const a = []; let last = performance.now(); const t0 = last; function f(now) { a.push(now - last); last = now; if (now - t0 < dur) { requestAnimationFrame(f); return; } const b = a.slice(2).sort((x, y) => x - y); const sum = b.reduce((s, x) => s + x, 0); const p = (q) => (b.length ? +b[Math.min(b.length - 1, Math.ceil(q * b.length) - 1)].toFixed(1) : null); res({ frames: b.length, avgFps: +(b.length ? 1000 / (sum / b.length) : 0).toFixed(1), p95: p(.95), p99: p(.99), max: b.length ? +b[b.length - 1].toFixed(1) : null, over33: b.filter((x) => x > 33.4).length }); } requestAnimationFrame(f); }), ms); }

const browser = await chromium.launch({ headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
try {
  /* desktop online play-mode flow */
  const c1 = await browser.newContext({ viewport: { width: 1600, height: 900 } }); const p = await c1.newPage(); addLog('desktop', p);
  await p.goto(ONLINE + '/?qa=v32b', { waitUntil: 'load', timeout: 60000 }); await startPlay(p);
  await p.evaluate(() => __OMEGA_TEST__.teleport(470, 0, 30)); await sleep(1200);
  R.base = { chip: (await S(p)).chip, measure: await fpsSample(p, 3000), world: (await S(p)).world };
  await p.keyboard.press('KeyU'); await sleep(800); const pre = await S(p);
  await p.click('.u-load[data-ultra="deepseek"]');
  await p.waitForFunction(() => { const u = __OMEGA_TEST__.ultraState(); return u && u.loaded && u.char === 'deepseek'; }, null, { timeout: 12000 }).catch(() => {}); await sleep(900);
  const opened = await S(p);
  await p.keyboard.press('Escape'); await sleep(900);
  const closed = await S(p);
  await shot(p, 'ultra-plus-deepseek', '小鲸 ULTRA+ 实机游玩（关面板后继续骑；HUD chip · ULTRA+）');
  const mD = await fpsSample(p, 3000); const wD = (await S(p)).world;
  // close-up in play (glance + photo)
  await p.keyboard.press('KeyB'); await sleep(450); await p.evaluate(() => __OMEGA_TEST__.setGlanceOrbit(0.62)); await sleep(700); await p.keyboard.press('KeyH'); await sleep(650);
  await shot(p, 'ultra-plus-deepseek-closeup', '小鲸 ULTRA+ 近景（双星环/12 星/珍珠流苏/星纱长尾/星露）');
  await p.keyboard.press('KeyH'); await sleep(400); await p.keyboard.press('KeyB'); await sleep(600);
  // switch M4 in play
  await p.evaluate(() => __OMEGA_TEST__.setCharacter('minimax-m4')); await sleep(1600);
  const m4s = await S(p);
  await shot(p, 'ultra-plus-m4', 'M4 ULTRA+ 实机游玩（导演胶片环/场记板/金穗/红纱/金钻）');
  const mM = await fpsSample(p, 3000); const wM = (await S(p)).world;
  await p.keyboard.press('KeyB'); await sleep(450); await p.evaluate(() => __OMEGA_TEST__.setGlanceOrbit(0.62)); await sleep(700); await p.keyboard.press('KeyH'); await sleep(650);
  await shot(p, 'ultra-plus-m4-closeup', 'M4 ULTRA+ 近景');
  await p.keyboard.press('KeyH'); await sleep(400); await p.keyboard.press('KeyB'); await sleep(600);
  // non-ultra char -> auto unload
  await p.evaluate(() => __OMEGA_TEST__.setCharacter('claude')); await sleep(1300); const cs = await S(p);
  await p.evaluate(() => __OMEGA_TEST__.setCharacter('deepseek')); await sleep(900); const ds = await S(p);
  // reload ULTRA+ from play, then close via × (should resume play), then open panel + eject + close
  await p.keyboard.press('KeyU'); await sleep(650); await p.click('.u-load[data-ultra="deepseek"]'); await p.waitForFunction(() => { const u = __OMEGA_TEST__.ultraState(); return u && u.loaded && u.char === 'deepseek'; }, null, { timeout: 12000 }).catch(() => {}); await sleep(700);
  const re = await S(p);
  await p.click('#ultraClose'); await sleep(750); const rc = await S(p);
  await p.keyboard.press('KeyU'); await sleep(650); const ejBefore = await p.evaluate(() => document.querySelector('#ultraEject').hidden);
  await p.click('#ultraEject'); await sleep(550); const ej = await S(p);
  await p.click('#ultraClose'); await sleep(700); const ejc = await S(p);
  R.desktop = { baseChip: R.base.chip, pre: { mode: pre.mode, open: pre.open }, opened: { mode: opened.mode, open: opened.open, state: opened.ultra }, closed: { mode: closed.mode, open: closed.open, chip: closed.chip, state: closed.ultra }, perfDeepseek: { measure: mD, world: wD }, m4: { chip: m4s.chip, state: m4s.ultra, mode: m4s.mode, measure: mM, world: wM }, nonUltra: { char: cs.char, chip: cs.chip, state: cs.ultra }, backToDeepseek: { chip: ds.chip, state: ds.ultra }, reload: { state: re.ultra, chip: re.chip }, closeX: { mode: rc.mode, open: rc.open, chip: rc.chip }, ejectBefore: ejBefore, eject: { state: ej.ultra, chip: ej.chip, status: ej.status, ejectHidden: await p.evaluate(() => document.querySelector('#ultraEject').hidden) }, ejectClose: { mode: ejc.mode, chip: ejc.chip } };
  await c1.close().catch(() => {});

  /* mobile play-mode flow */
  const c2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); const mp = await c2.newPage(); addLog('mobile', mp);
  try {
    await mp.goto(ONLINE + '/?qa=mob32b', { waitUntil: 'load', timeout: 60000 }); await startPlay(mp);
    await mp.tap('#railUltra'); await sleep(1100); const mpn = await S(mp);
    const av = await mp.evaluate(() => Array.from(document.querySelectorAll('.u-av')).map((i) => i.naturalWidth));
    await shot(mp, 'mobile-panel', '移动端 MAX ULTRA 模型库面板（390×844）');
    await mp.tap('.u-load[data-ultra="deepseek"]'); await mp.waitForFunction(() => { const u = __OMEGA_TEST__.ultraState(); return u && u.loaded && u.char === 'deepseek'; }, null, { timeout: 12000 }).catch(() => {}); await sleep(800);
    const mload = await S(mp);
    await shot(mp, 'mobile-panel-loaded', '移动端：小鲸 ULTRA+ 已载入（面板状态）');
    await mp.tap('#ultraClose'); await sleep(900); const mcl = await S(mp);
    // multi-touch right + jump, and 6-key geometry
    const pos = await mp.evaluate(() => { const r = (id) => { const b = document.getElementById(id).getBoundingClientRect(); return { x: +b.x.toFixed(0), y: +b.y.toFixed(0), w: +b.width.toFixed(0), h: +b.height.toFixed(0), cx: b.x + b.width / 2, cy: b.y + b.height / 2 }; }; const ks = ['touchPOV', 'touchFlip', 'touchTrick', 'touchJump', 'touchGlide', 'touchBoost', 'touchLeft', 'touchRight']; const o = {}; ks.forEach((k) => o[k] = r(k)); return o; });
    const cdp = await c2.newCDPSession(mp); const touch = async (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: i + 1, radiusX: 6, radiusY: 6, force: 1 })) });
    await touch('touchStart', [{ x: pos.touchRight.cx, y: pos.touchRight.cy }]); await sleep(260); await touch('touchStart', [{ x: pos.touchRight.cx, y: pos.touchRight.cy }, { x: pos.touchJump.cx, y: pos.touchJump.cy }]); await sleep(250);
    const mt = await mp.evaluate(() => { const S2 = __OMEGA_DEBUG__.S; return { right: !!S2.touch.right, jump: !!S2.touch.jump, lat: +__OMEGA__.bike.lat.toFixed(2), airActive: !!__OMEGA__.air.active, airY: +__OMEGA__.air.y.toFixed(2), jumps: S2.air.jumps, mode: __OMEGA__.mode }; });
    await touch('touchEnd', []); await sleep(500);
    await shot(mp, 'mobile-ultra-play', '移动端：ULTRA+ 实机游玩 + 6 键多指');
    R.mobile = { panel: mpn.panel, modeOpen: mpn.mode, av, load: { state: mload.ultra, status: mload.status }, closed: { mode: mcl.mode, chip: mcl.chip, open: mcl.open, state: mcl.ultra }, keys: pos, multi: mt, logs: { e: R.logs.mobile.errors.length, pe: R.logs.mobile.pe.length } };
  } catch (e) { R.mobile = { error: String(e && e.stack || e) }; }
  await c2.close().catch(() => {});

  /* file: base85 proof + GZ metadata */
  const c3 = await browser.newContext({ viewport: { width: 1600, height: 900 } }); const fp = await c3.newPage(); addLog('file', fp);
  await fp.goto(FILE_URL, { waitUntil: 'load', timeout: 60000 }); await waitReady(fp);
  R.base85 = await fp.evaluate(() => { const g = window.__OMEGA_GZ__ || {}; const keys = Object.keys(g); const s = g.js || g.act1 || ''; const charset = new Set(s.replace(/[0-9A-Za-z]/g, '')); return { keys, lengths: Object.fromEntries(keys.map((k) => [k, g[k].length])), prefix5: s.slice(0, 5), prefixNum: parseInt(s.slice(0, 5), 10), charsetSample: Array.from(charset).slice(0, 20), nonBase64Chars: s.replace(/[0-9A-Za-z+/=]/g, '').length, hasDecompression: typeof DecompressionStream !== 'undefined', wasmB64: typeof window.__OMEGA_WASM_B64__ === 'string' && window.__OMEGA_WASM_B64__.length }; });
  R.base85.bootError = await fp.evaluate(() => window.__OMEGA_BOOT_ERROR__ || null);
  await c3.close().catch(() => {});
} catch (e) { R.errors = [String(e && e.stack || e)]; }
await browser.close().catch(() => {});
fs.writeFileSync(path.join(__dirname, 'qa-lab-v32b.json'), JSON.stringify(R, null, 1), 'utf8');
console.log(JSON.stringify(R, null, 1).slice(0, 7000));
