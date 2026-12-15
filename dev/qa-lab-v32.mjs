/* OMEGA v3.2「幻想狂想曲·极 · R2 联动」定向验收：MAX ULTRA 模型库面板 + ULTRA+ 实机载入 + 移动/离线/回归 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
const require = createRequire(import.meta.url);
const { chromium } = require('C:/Program Files/nodejs/node_modules/@playwright/mcp/node_modules/playwright');
const __dirname = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const SHOTS = path.join(__dirname, '..', 'shots'); const FILE_URL = 'file:///' + path.join(__dirname, '..', 'index.html').replace(/\\/g, '/');
const DEV = 'http://127.0.0.1:8791'; const ONLINE = 'https://play.linyucion.com'; const R2 = 'https://download2.chu-2.moe/omega/ultra-v3.2/';
const EXP_SHA = 'b4da49b055b995ee135e885924e7ae4ae7572b50107d3f4f4cc6ae75eedf05a9';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const R = { meta: { expSha: EXP_SHA, shots: [], startedAt: new Date().toISOString() }, logs: {} };
const addLog = (name, page) => { const b = { errors: [], warns: [], pe: [], failed: [], requests: [], navs: 0 }; page.on('console', (m) => { if (m.type() === 'error') b.errors.push(m.text().slice(0, 220)); else if (m.type() === 'warning') b.warns.push(m.text().slice(0, 160)); }); page.on('pageerror', (e) => b.pe.push(String(e && e.message || e).slice(0, 220))); page.on('requestfailed', (r) => b.failed.push(r.url().slice(0, 120))); page.on('request', (r) => b.requests.push(r.url())); page.on('framenavigated', (f) => { if (f === page.mainFrame()) b.navs++; }); R.logs[name] = b; return b; };
async function shot(p, n, d) { const f = 'qa-lab-v32-' + n + '.png'; try { await p.screenshot({ path: path.join(SHOTS, f), timeout: 25000 }); R.meta.shots.push({ file: f, desc: d || '' }); return f; } catch (e) { return null; } }
const waitReady = (p, t = 45000) => p.waitForFunction(() => window.__OMEGA__ && window.__OMEGA__.ready, null, { timeout: t });
const waitMode = (p, m, t = 20000) => p.waitForFunction((x) => window.__OMEGA__ && window.__OMEGA__.mode === x, m, { timeout: t });
const S = (p) => p.evaluate(() => {
  const o = window.__OMEGA__ || {}; const W = window.__OMEGA_DEBUG__ && window.__OMEGA_DEBUG__.S;
  const q = (s) => document.querySelector(s); const txt = (s) => { const e = q(s); return e ? e.textContent.trim().replace(/\s+/g, ' ') : null; };
  let screen = null; try { const v = W.playerPos.clone().project(W.camera); screen = { x: Math.round((v.x * 0.5 + 0.5) * innerWidth) }; } catch (e) {}
  const us = (() => { try { return __OMEGA_TEST__.ultraState(); } catch (e) { return null; } })();
  return { mode: o.mode, version: o.version, buildName: o.buildName, character: o.character, trait: o.trait && o.trait.name, traitChip: txt('#traitChip'), moves: o.moves, chars: document.querySelectorAll('.char-opt').length, lat: W.bike ? +W.bike.lat.toFixed(2) : null, s: W.bike ? +W.bike.s.toFixed(1) : null, screen, poseT: +(W.poseT || 0).toFixed(2), cutT: +(o.cutT || 0).toFixed(2), awakenOpen: !!o.awakenOpen, gates: o.gatesPassed, combo: o.combo, feed: txt('#gateFeed'), quality: o.quality, world: W.world && W.world.getStats ? W.world.getStats() : null, ultra: us, panel: q('#ultraPanel') ? !q('#ultraPanel').hidden : null, body: document.body.className, status: txt('#ultraStatus'), ov: document.documentElement.scrollWidth - innerWidth, camPov: !!W.rider && !!W.rider.pov };
});
async function fpsSample(page, ms) { return page.evaluate((dur) => new Promise((res) => { const a = []; let last = performance.now(); const t0 = last; function f(now) { a.push(now - last); last = now; if (now - t0 < dur) { requestAnimationFrame(f); return; } const b = a.slice(2).sort((x, y) => x - y); const sum = b.reduce((s, x) => s + x, 0); const p = (q) => (b.length ? +b[Math.min(b.length - 1, Math.ceil(q * b.length) - 1)].toFixed(1) : null); res({ frames: b.length, avgFps: +(b.length ? 1000 / (sum / b.length) : 0).toFixed(1), p50: p(.5), p95: p(.95), p99: p(.99), max: b.length ? +b[b.length - 1].toFixed(1) : null, over33: b.filter((x) => x > 33.4).length }); } requestAnimationFrame(f); }), ms); }
const startPlay = async (p, timeout = 45000) => { await waitReady(p, timeout); await p.evaluate(() => __OMEGA_TEST__.startGame()); await waitMode(p, 'play', 25000); await sleep(900); await p.click('#glCanvas', { position: { x: 800, y: 450 } }).catch(() => {}); };

/* meta + R2 direct-link HEAD */
try { const b = fs.readFileSync(path.join(__dirname, '..', 'index.html')); R.meta.file = { bytes: b.length, sha256: sha(b), gzip9: zlib.gzipSync(b, { level: 9 }).length, lt1M: b.length < 1000000 }; } catch (e) {}
try { const r = await fetch(DEV + '/'); const b = Buffer.from(await r.arrayBuffer()); R.meta.dev = { bytes: b.length, sha256: sha(b) }; } catch (e) { R.meta.dev = { error: String(e.message || e) }; }
for (const [k, u] of [['root', ONLINE + '/'], ['download', ONLINE + '/download'], ['health', ONLINE + '/api/health']]) { try { const r = await fetch(u, { redirect: 'manual' }); const b = Buffer.from(await r.arrayBuffer()); R.meta['online_' + k] = { status: r.status, bytes: b.length, sha256: sha(b) }; } catch (e) { R.meta['online_' + k] = { error: String(e.message || e) }; } }
R.links = {};
const linkDefs = [['glb_deepseek', R2 + '03-models/deepseek-max-ultra.glb'], ['glb_m4', R2 + '03-models/minimax-m4-max-ultra.glb'], ['k4_front_deepseek', R2 + '01-4k/deepseek-4k-front.jpg'], ['k4_front_m4', R2 + '01-4k/minimax-m4-4k-front.jpg'], ['k4_aw_deepseek', R2 + '01-4k/deepseek-4k-awaken.jpg'], ['k4_aw_m4', R2 + '01-4k/minimax-m4-4k-awaken.jpg'], ['phone_front_deepseek', R2 + '04-phone/deepseek-phone-front.jpg'], ['phone_front_m4', R2 + '04-phone/minimax-m4-phone-front.jpg'], ['phone_aw_deepseek', R2 + '04-phone/deepseek-phone-awaken.jpg'], ['phone_aw_m4', R2 + '04-phone/minimax-m4-phone-awaken.jpg'], ['avatar_deepseek', R2 + '02-avatars/deepseek-1024.png'], ['avatar_m4', R2 + '02-avatars/minimax-m4-1024.png'], ['pack_v32', 'https://download2.chu-2.moe/omega/omega-max-ultra-v3.2.zip'], ['runtime_v32f1', R2 + '05-runtime/ultra-plus-v3.2.js?v=32f1'], ['runtime_nov', R2 + '05-runtime/ultra-plus-v3.2.js'], ['pack_v31', 'https://download2.chu-2.moe/omega/omega-max-ultra-v3.1.zip'], ['pack_v30', 'https://download2.chu-2.moe/omega/omega-max-ultra-v3.0.zip'], ['hd_v22', 'https://download2.chu-2.moe/omega/omega-riders-hd-v2.2.zip']];
for (const [k, u] of linkDefs) { try { const r = await fetch(u, { method: 'HEAD', cache: 'no-store' }); R.links[k] = { status: r.status, bytes: +r.headers.get('content-length'), etag: r.headers.get('etag'), ct: r.headers.get('content-type') }; } catch (e) { R.links[k] = { error: String(e.message || e) }; } }
try { const rt = await (await fetch(R2 + '05-runtime/ultra-plus-v3.2.js?v=32f1', { cache: 'no-store' })).text(); R.runtime = { bytes: Buffer.byteLength(rt), sha: sha(Buffer.from(rt)).slice(0, 16), hasStats: rt.includes('stats=function'), hasRibbons: /ribbons/.test(rt), hasStars: /stars/.test(rt) }; const rt2 = await (await fetch(R2 + '05-runtime/ultra-plus-v3.2.js', { cache: 'no-store' })).text(); R.runtime.novBytes = Buffer.byteLength(rt2); R.runtime.novSha = sha(Buffer.from(rt2)).slice(0, 16); R.runtime.same = rt === rt2; } catch (e) { R.runtime = { error: String(e.message || e) }; }

const browser = await chromium.launch({ headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
try {
  /* ============ 1) ONLINE 1600: panel + ULTRA+ load/switch/unload/reload ============ */
  const c1 = await browser.newContext({ viewport: { width: 1600, height: 900 } }); const p1 = await c1.newPage(); addLog('onlineMain', p1);
  const t0 = Date.now(); await p1.goto(ONLINE + '/?qa=v32', { waitUntil: 'load', timeout: 60000 }); await startPlay(p1); const readyMs = Date.now() - t0;
  let s = await S(p1);
  R.boot = { readyMs, bootError: await p1.evaluate(() => window.__OMEGA_BOOT_ERROR__ || null), version: s.version, buildName: s.buildName, character: s.character, trait: s.trait, moves: s.moves, chars: s.chars, mode: s.mode, quality: s.quality };
  // open panel via U key
  await p1.keyboard.press('KeyU'); await sleep(900);
  R.panel = await p1.evaluate(() => {
    const q = (s) => document.querySelector(s); const pa = q('#ultraPanel'); const card = q('.u-card') || q('.ultra-card'); const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), right: Math.round(b.right), bottom: Math.round(b.bottom) }; };
    const cards = Array.from(document.querySelectorAll('.u-card')).map((c) => ({ id: c.dataset.ultra, links: Array.from(c.querySelectorAll('a[href]')).map((a) => ({ href: a.href, text: a.textContent.trim().slice(0, 40) })), hasLoad: !!c.querySelector('.u-load'), loadText: (c.querySelector('.u-load') || {}).textContent, av: (() => { const i = c.querySelector('.u-av'); return i ? { src: i.src, complete: i.complete, nw: i.naturalWidth } : null; })() }));
    return { open: !!__OMEGA_TEST__.ultraState().open, mode: __OMEGA__.mode, panel: r(pa), card: r(card), cards, cardsN: cards.length, avatars: Array.from(document.querySelectorAll('.u-av')).map((i) => ({ src: i.src, nw: i.naturalWidth })), links: Array.from(document.querySelectorAll('#ultraPanel a[href]')).map((a) => a.href), ejectHidden: q('#ultraEject') ? q('#ultraEject').hidden : null, status: (q('#ultraStatus') || {}).textContent, ov: document.documentElement.scrollWidth - innerWidth, title: (q('#ultraTitle') || {}).textContent, scroll: (() => { const e = q('.ultra-card') || q('#ultraPanel'); return e ? { sh: e.scrollHeight, ch: e.clientHeight } : null; })() };
  });
  await sleep(900);
  R.panel.avatarsAfter = await p1.evaluate(() => Array.from(document.querySelectorAll('.u-av')).map((i) => ({ src: i.src, nw: i.naturalWidth })));
  await shot(p1, 'panel-desktop', 'MAX ULTRA 模型库面板（桌面 1600×900，U 键打开）');
  // close via Esc -> should resume play
  await p1.keyboard.press('Escape'); await sleep(550); let q1 = await S(p1); R.panel.closeEsc = { open: q1.panel, mode: q1.mode };
  // open via railUltra; close via ×
  await p1.click('#railUltra'); await sleep(650); R.panel.openRail = await S(p1).then((x) => ({ open: x.panel, mode: x.mode }));
  await p1.click('#ultraClose'); await sleep(550); q1 = await S(p1); R.panel.closeX = { open: q1.panel, mode: q1.mode };
  // open via hook; close via backdrop (click top-left corner)
  await p1.evaluate(() => __OMEGA_TEST__.openUltra()); await sleep(600); await p1.mouse.click(6, 6); await sleep(550); q1 = await S(p1); R.panel.closeBackdrop = { open: q1.panel, mode: q1.mode };
  // open from pause (P -> btnPauseUltra); close -> resume play
  await p1.keyboard.press('KeyP'); await sleep(450); await p1.click('#btnPauseUltra'); await sleep(650); let q2 = await S(p1); R.panel.openFromPause = { open: q2.panel, mode: q2.mode };
  await p1.keyboard.press('KeyU'); await sleep(550); q2 = await S(p1); R.panel.closeFromPauseByU = { open: q2.panel, mode: q2.mode };
  // baseline perf
  await p1.evaluate(() => __OMEGA_TEST__.teleport(470, 0, 30)); await sleep(1400);
  R.perf = { base: { ...(await fpsSample(p1, 3000)), world: (await S(p1)).world } };
  // load ULTRA+ for deepseek via REAL click in panel
  await p1.keyboard.press('KeyU'); await sleep(700);
  const reqBefore = R.logs.onlineMain.requests.length;
  await p1.click('.u-load[data-ultra="deepseek"]');
  try { await p1.waitForFunction(() => { const u = __OMEGA_TEST__.ultraState(); return u && u.loaded && u.char === 'deepseek'; }, null, { timeout: 12000 }); } catch (e) { R.loadErr = String(e.message || e); }
  await sleep(700);
  let su = await S(p1);
  R.load = { state: su.ultra, status: su.status, traitChip: su.traitChip, busy: su.ultra && su.ultra.busy, runtimeReqs: R.logs.onlineMain.requests.slice(reqBefore).filter((u) => /ultra-plus/.test(u)), newRequests: R.logs.onlineMain.requests.slice(reqBefore), loadBtnText: await p1.evaluate(() => (document.querySelector('.u-load[data-ultra="deepseek"]') || {}).textContent), ejectHidden: await p1.evaluate(() => document.querySelector('#ultraEject').hidden) };
  await shot(p1, 'panel-loaded', '面板：小鲸 ULTRA+ 已载入（状态/按钮/active 卡）');
  // close panel -> continue riding; screenshot + perf
  await p1.keyboard.press('Escape'); await sleep(800); let sp = await S(p1);
  R.afterLoad = { mode: sp.mode, open: sp.panel, chip: sp.traitChip, state: sp.ultra, s: sp.s };
  await shot(p1, 'ultra-plus-deepseek', '小鲸 ULTRA+ 实机（载入后关面板继续骑）');
  R.perf.ultraDeepseek = { ...(await fpsSample(p1, 3000)), world: (await S(p1)).world };
  // close-up: glance 3/4 + photo
  await p1.keyboard.press('KeyB'); await sleep(500); await p1.evaluate(() => __OMEGA_TEST__.setGlanceOrbit(0.62)); await sleep(700); await p1.keyboard.press('KeyH'); await sleep(650);
  await shot(p1, 'ultra-plus-deepseek-closeup', '小鲸 ULTRA+ 近景（共 2 张：双星环/12 星/珍珠流苏/星纱长尾）');
  await p1.keyboard.press('KeyH'); await sleep(450); await p1.keyboard.press('KeyB'); await sleep(500);
  // switch to M4 -> auto rebuild count=5
  await p1.evaluate(() => __OMEGA_TEST__.setCharacter('minimax-m4')); await sleep(1400);
  let sm = await S(p1);
  R.switchM4 = { char: sm.character, traitChip: sm.traitChip, state: sm.ultra };
  await p1.keyboard.press('KeyB'); await sleep(500); await p1.evaluate(() => __OMEGA_TEST__.setGlanceOrbit(0.62)); await sleep(700); await p1.keyboard.press('KeyH'); await sleep(650);
  await shot(p1, 'ultra-plus-m4-closeup', 'M4 ULTRA+ 近景（导演胶片环/场记板/金穗/3 红纱/金钻）');
  await p1.keyboard.press('KeyH'); await sleep(450); await p1.keyboard.press('KeyB'); await sleep(600);
  R.perf.ultraM4 = { ...(await fpsSample(p1, 3000)), world: (await S(p1)).world };
  await shot(p1, 'ultra-plus-m4', 'M4 ULTRA+ 实机（3RD）');
  // switch to non-Ultra char -> auto unload
  await p1.evaluate(() => __OMEGA_TEST__.setCharacter('claude')); await sleep(1200); let sc = await S(p1);
  R.switchNonUltra = { char: sc.character, chip: sc.traitChip, state: sc.ultra };
  await p1.evaluate(() => __OMEGA_TEST__.setCharacter('deepseek')); await sleep(700); let sd = await S(p1);
  R.switchBack = { char: sd.character, chip: sd.traitChip, state: sd.ultra };
  // reload ULTRA+ via real click then uninstall via real eject button
  await p1.keyboard.press('KeyU'); await sleep(650); await p1.click('.u-load[data-ultra="deepseek"]'); await p1.waitForFunction(() => { const u = __OMEGA_TEST__.ultraState(); return u && u.loaded && u.char === 'deepseek'; }, null, { timeout: 12000 }).catch(() => {}); await sleep(500);
  await p1.click('#ultraEject'); await sleep(600); let se = await S(p1);
  R.uninstall = { state: se.ultra, chip: se.traitChip, status: se.status, ejectHidden: await p1.evaluate(() => document.querySelector('#ultraEject').hidden) };
  await shot(p1, 'panel-after-uninstall', '卸载 ULTRA+ 后（状态/按钮）');
  // reload -> not persisted
  await p1.keyboard.press('Escape'); await sleep(500); await p1.reload({ waitUntil: 'load', timeout: 60000 }); await waitReady(p1, 45000); await sleep(700);
  const sr = await S(p1);
  R.reload = { mode: sr.mode, char: sr.character, state: sr.ultra };
  await c1.close().catch(() => {});

  /* ============ 2) ONLINE blocked runtime module ============ */
  const c2 = await browser.newContext({ viewport: { width: 1600, height: 900 } }); const p2 = await c2.newPage(); addLog('blocked', p2);
  await p2.route('**/05-runtime/ultra-plus-v3.2.js*', (r) => r.abort('failed'));
  await p2.goto(ONLINE + '/?qa=blk', { waitUntil: 'load', timeout: 60000 }); await startPlay(p2);
  await p2.keyboard.press('KeyU'); await sleep(800);
  const preBlocked = await S(p2);
  await p2.click('.u-load[data-ultra="deepseek"]'); await sleep(2600);
  const pb = await S(p2);
  await shot(p2, 'blocked-load', '阻断 R2 模块：载入失败友好提示（游戏仍可骑）');
  await p2.keyboard.press('Escape'); await sleep(700); const pb2 = await S(p2);
  const b0s = await p2.evaluate(() => __OMEGA__.bike.s); await sleep(900); const b1s = await p2.evaluate(() => __OMEGA__.bike.s);
  R.blocked = { pre: { open: preBlocked.panel, mode: preBlocked.mode }, afterClick: { loaded: pb.ultra && pb.ultra.loaded, busy: pb.ultra && pb.ultra.busy, status: pb.status, state: pb.ultra, traitChip: pb.traitChip }, afterClose: { mode: pb2.mode, open: pb2.panel, moving: b1s > b0s + 3, s0: +b0s.toFixed(1), s1: +b1s.toFixed(1) }, pageErrors: R.logs.blocked.pe, consoleErrors: R.logs.blocked.errors, failed: R.logs.blocked.failed.slice(0, 4) };
  await c2.close().catch(() => {});

  /* ============ 3) MOBILE 390×844: panel + load + touch ============ */
  const c3 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); const p3 = await c3.newPage(); addLog('mobile', p3);
  try {
    await p3.goto(ONLINE + '/?qa=mob32', { waitUntil: 'load', timeout: 60000 }); await startPlay(p3);
    await p3.tap('#railUltra'); await sleep(1100);
    const mp = await p3.evaluate(() => { const q = (s) => document.querySelector(s); const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), right: Math.round(b.right), bottom: Math.round(b.bottom) }; }; const card = q('.u-card'); const sc = q('.ultra-scroll') || q('.ultra-card') || q('#ultraPanel'); return { open: __OMEGA_TEST__.ultraState().open, mode: __OMEGA__.mode, panel: r(q('#ultraPanel')), card: r(card), cardsN: document.querySelectorAll('.u-card').length, av: Array.from(document.querySelectorAll('.u-av')).map((i) => ({ nw: i.naturalWidth })), loadBtn: r(q('.u-load')), ov: document.documentElement.scrollWidth - innerWidth, scroll: sc ? { sh: sc.scrollHeight, ch: sc.clientHeight } : null, status: (q('#ultraStatus') || {}).textContent }; });
    await shot(p3, 'mobile-panel', '移动端 MAX ULTRA 模型库面板（390×844）');
    const pos = await p3.evaluate(() => { const r = (id) => { const b = document.getElementById(id).getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }; return { right: r('touchRight'), jump: r('touchJump'), boost: r('touchBoost') }; });
    await p3.tap('.u-load[data-ultra="deepseek"]'); await p3.waitForFunction(() => { const u = __OMEGA_TEST__.ultraState(); return u && u.loaded && u.char === 'deepseek'; }, null, { timeout: 12000 }).catch(() => {}); await sleep(700);
    const ml = await S(p3);
    await shot(p3, 'mobile-panel-loaded', '移动端：小鲸 ULTRA+ 已载入');
    await p3.tap('#ultraClose'); await sleep(800);
    const mc = await S(p3);
    // multi-touch hold right + jump
    const cdp = await c3.newCDPSession(p3); const touch = async (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: i + 1, radiusX: 6, radiusY: 6, force: 1 })) });
    await touch('touchStart', [pos.right]); await sleep(260); await touch('touchStart', [pos.right, pos.jump]); await sleep(220); const mt = await S(p3); await touch('touchEnd', []); await sleep(500);
    await shot(p3, 'mobile-ultra-play', '移动端：ULTRA+ 实机 + 6 键多指继续可玩');
    R.mobile = { panel: mp, load: { state: ml.ultra, chip: ml.traitChip }, closed: { open: mc.panel, mode: mc.mode, chip: mc.traitChip }, multi: { lat: mt.lat, airY: mt.air.active ? 'active' : 'inactive', mode: mt.mode }, ov: mc.ov, navs: R.logs.mobile.navs, console: { e: R.logs.mobile.errors.length, w: R.logs.mobile.warns.length, pe: R.logs.mobile.pe.length } };
  } catch (e) { R.mobile = { error: String(e && e.stack || e) }; }
  await c3.close().catch(() => {});

  /* ============ 4) FILE: boot + panel/offline links + regression ============ */
  const c4 = await browser.newContext({ viewport: { width: 1600, height: 900 } }); const p4 = await c4.newPage(); addLog('file', p4);
  const f0 = Date.now(); await p4.goto(FILE_URL, { waitUntil: 'load', timeout: 60000 }); await waitReady(p4, 45000); const fReady = Date.now() - f0; await p4.evaluate(() => __OMEGA_TEST__.startGame()); await waitMode(p4, 'play', 20000); await sleep(900); await p4.click('#glCanvas', { position: { x: 800, y: 450 } }).catch(() => {});
  const fs0 = await S(p4);
  R.file = { readyMs: fReady, bootError: await p4.evaluate(() => window.__OMEGA_BOOT_ERROR__ || null), version: fs0.version, buildName: fs0.buildName, character: fs0.character, moves: fs0.moves, chars: fs0.chars, req: R.logs.file.requests.length, external: R.logs.file.requests.filter((u) => !/^(file:|data:|blob:)/i.test(u)).length, lt1M: R.meta.file && R.meta.file.lt1M, base85: await p4.evaluate(() => /^[0-9A-Za-z!#$%&()*+\-;<=>?@^_`{|}~]{1000,}/.test((window.__OMEGA_GZ__ && (window.__OMEGA_GZ__.js || window.__OMEGA_GZ__.act1)) || '')) };
  // steering verify
  await p4.evaluate(() => __OMEGA_TEST__.teleport(200, 0, 0)); await sleep(600); const c0 = await S(p4);
  await p4.keyboard.down('KeyD'); await sleep(900); await p4.keyboard.up('KeyD'); await sleep(250); const st1 = await S(p4);
  await p4.keyboard.down('KeyA'); await sleep(1600); await p4.keyboard.up('KeyA'); await sleep(250); const st2 = await S(p4);
  R.steer = { center: c0.screen && c0.screen.x, keyD: { lat: st1.lat, x: st1.screen && st1.screen.x }, keyA: { lat: st2.lat, x: st2.screen && st2.screen.x } };
  // pause T
  await p4.evaluate(() => { __OMEGA_TEST__.teleport(150, 0, 24); __OMEGA_TEST__.land(); }); await sleep(2600); await p4.keyboard.press('KeyP'); await sleep(450); await p4.keyboard.press('KeyT'); await sleep(220); const pt = await S(p4);
  await p4.keyboard.press('KeyP'); await waitMode(p4, 'play', 5000); await sleep(700); R.pauseT = { mode: pt.mode, poseT: pt.poseT };
  // awakening near gate
  await p4.evaluate(() => { __OMEGA_TEST__.land(); __OMEGA_TEST__.setCharacter('deepseek'); const S2 = __OMEGA_DEBUG__.S; const g = S2.course.gates[S2.nextGate]; __OMEGA_TEST__.teleport(g.s - 8, g.lat > 0 ? -1.7 : 1.7, 36); S2.bike.speed = 36; __OMEGA_TEST__.setBurstEnergy(0.95); }); await sleep(45);
  const gate = await p4.evaluate(() => { const S2 = __OMEGA_DEBUG__.S; const g = S2.course.gates[S2.nextGate]; return { gateS: g.s, gateLat: +g.lat.toFixed(2), lat: +S2.bike.lat.toFixed(2), gates: __OMEGA__.gatesPassed, combo: __OMEGA__.combo }; });
  await p4.keyboard.press('ShiftLeft');
  let awOk = false, sawCut = false, missSeen = false, tl = [];
  for (let i = 0; i < 12; i++) { await sleep(95); const q = await S(p4); if (q.cutT > 0.3) sawCut = true; if (q.feed && /MISS/.test(q.feed)) missSeen = true; if (q.gates > gate.gates && q.feed && /PERFECT/.test(q.feed)) awOk = true; tl.push({ cutT: q.cutT, gates: q.gates, combo: q.combo, feed: q.feed }); }
  R.awaken = { gate, sawCut, missSeen, perfectNoMiss: awOk && !missSeen, tl };
  await sleep(1400);
  // changelog v3.2
  await p4.keyboard.press('KeyL'); await sleep(750);
  R.changelog = await p4.evaluate(() => { const t = document.getElementById('changelogBody') ? document.getElementById('changelogBody').innerText : ''; const foot = (document.querySelector('.cl-foot') || {}).innerText || ''; const hd = Array.from(document.querySelectorAll('.cl-hdpack')).map((e) => e.innerText).join('\n'); const all = t + '\n' + foot + '\n' + hd; const links = Array.from(new Set(Array.from(document.querySelectorAll('a[href]')).map((a) => a.href).filter((u) => /omega-/.test(u)))); return { title: (document.getElementById('clTitle') || {}).textContent, len: t.length, tbd: (all.match(/TBD/g) || []).length, sisters: document.querySelectorAll('.cl-sister').length, credits: document.querySelectorAll('.cl-credit').length, links, hasV32: all.includes('v3.2'), hasV31: all.includes('v3.1'), hasV30: all.includes('v3.0'), hasUltraLink: all.includes('ultra-v3.2') || all.includes('omega-max-ultra-v3.2.zip'), hasOldPackLink: links.some((u) => /omega-max-ultra-v3\.1\.zip|omega-max-ultra-v3\.0\.zip/.test(u)) }; });
  await shot(p4, 'changelog-v32', 'v3.2 更新日志（v3.2 置顶 / v3.1 下移 / R2 链接）');
  await p4.keyboard.press('Escape'); await sleep(500);
  // file offline: block R2 images+runtime, open panel -> links present, avatars fail, load fails friendly
  await p4.route('https://download2.chu-2.moe/**', (r) => r.abort('failed'));
  await p4.keyboard.press('KeyU'); await sleep(1200);
  const fo = await p4.evaluate(() => ({ open: __OMEGA_TEST__.ultraState().open, mode: __OMEGA__.mode, cardsN: document.querySelectorAll('.u-card').length, avs: Array.from(document.querySelectorAll('.u-av')).map((i) => ({ nw: i.naturalWidth, complete: i.complete })), links: Array.from(document.querySelectorAll('#ultraPanel a[href]')).map((a) => a.href), linkCount: document.querySelectorAll('#ultraPanel a[href]').length, loadText: (document.querySelector('.u-load') || {}).textContent }));
  await p4.click('.u-load[data-ultra="deepseek"]'); await sleep(2500); const fo2 = await S(p4);
  await shot(p4, 'file-offline-panel', 'file:// + 阻断 R2：面板/直链仍可点，载入友好失败');
  await p4.keyboard.press('Escape'); await sleep(700); const fo3 = await S(p4);
  const sA = await p4.evaluate(() => __OMEGA__.bike.s); await sleep(900); const sB = await p4.evaluate(() => __OMEGA__.bike.s);
  R.fileOffline = { panel: fo, afterClick: { loaded: fo2.ultra && fo2.ultra.loaded, status: fo2.status, traitChip: fo2.traitChip }, afterClose: { mode: fo3.mode, open: fo3.panel, moving: sB > sA + 3, s0: +sA.toFixed(1), s1: +sB.toFixed(1) }, pageErrors: R.logs.file.pe, consoleErrors: R.logs.file.errors.length };
  await c4.close().catch(() => {});

  /* ============ 5) FILE: auto / 7ghosts / lite (short) ============ */
  const c5 = await browser.newContext({ viewport: { width: 1600, height: 900 } }); const p5 = await c5.newPage(); addLog('perf', p5);
  await p5.goto(FILE_URL, { waitUntil: 'load', timeout: 60000 }); await startPlay(p5); await p5.evaluate(() => __OMEGA_TEST__.restart()); await sleep(2000);
  R.perf.auto = await fpsSample(p5, 3000); R.perf.autoWorld = (await S(p5)).world;
  await p5.evaluate(() => { const s = __OMEGA_DEBUG__.S; const cols = ['#8fffe0', '#ffd58a', '#ff8b6b', '#b79bff', '#ff8fc4', '#7ad4ff', '#ffe9b0']; const mk = (i) => ({ id: 'f' + i, name: '星影-' + 'ABCDEFG'[i], color: cols[i], s: s.bike.s + 9 + i * 10, lat: (i - 3) * 0.6, speed: 28, lean: 0.1, boosting: i === 2, score: 1000, combo: 3, lap: 1, sector: 0 }); for (let i = 0; i < 7; i++) s.ghosts.upsert(mk(i)); window.__g7 = setInterval(() => { const b = s.bike.s; for (let i = 0; i < 7; i++) { const g = mk(i); g.s = b + 9 + i * 10; s.ghosts.upsert(g); s.ghosts.updateRide(g); } }, 100); });
  await sleep(2300); R.perf.ghosts7 = { ...(await fpsSample(p5, 3000)), count: await p5.evaluate(() => __OMEGA__.coop.ghostCount) };
  await p5.evaluate(() => { clearInterval(window.__g7); __OMEGA_DEBUG__.S.ghosts.clear(); });
  await c5.close().catch(() => {});
  const c6 = await browser.newContext({ viewport: { width: 1600, height: 900 } }); const p6 = await c6.newPage(); addLog('lite', p6);
  await p6.goto(FILE_URL + '?low=1', { waitUntil: 'load', timeout: 60000 }); await startPlay(p6); await p6.evaluate(() => __OMEGA_TEST__.teleport(470, 0, 30)); await sleep(3000); const ls = await S(p6);
  R.perf.lite = { quality: ls.quality, dpr: ls.dpr, measured: await fpsSample(p6, 3000) };
  await c6.close().catch(() => {});
} catch (e) { R.errors = [String(e && e.stack || e)]; }
await browser.close().catch(() => {});
R.finishedAt = new Date().toISOString();
fs.writeFileSync(path.join(__dirname, 'qa-lab-v32.json'), JSON.stringify(R, null, 1).replace(/\n +/g, '\n'), 'utf8');
console.log('[v32] done; shots=' + R.meta.shots.length + '; errors=' + (R.errors || []).length);
console.log(JSON.stringify({ meta: R.meta, links: R.links, runtime: R.runtime, boot: R.boot, panel: R.panel, load: R.load, afterLoad: R.afterLoad, switchM4: R.switchM4, switchNonUltra: R.switchNonUltra, switchBack: R.switchBack, uninstall: R.uninstall, reload: R.reload, blocked: R.blocked, mobile: R.mobile, file: R.file, steer: R.steer, pauseT: R.pauseT, awaken: R.awaken, changelog: R.changelog, fileOffline: R.fileOffline, perf: R.perf, logs: Object.fromEntries(Object.entries(R.logs).map(([k, b]) => [k, { e: b.errors.length, w: b.warns.length, pe: b.pe.length, f: b.failed.length, req: b.requests.length }])) }, null, 1).slice(0, 9000));


