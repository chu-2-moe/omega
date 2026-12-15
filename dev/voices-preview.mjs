#!/usr/bin/env node
/* OMEGA · 星语 / Character Whispers — validator + preview generator.
 * Usage: node dev/voices-preview.mjs
 *  - validates src/character-voices.js (cast, counts, dupes, length, pick/shouldVoice)
 *  - writes dev/voices-preview.html (standalone, zero external requests)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  VOICE_EVENTS, VOICE_IDS, CHARACTER_VOICES, VOICE_RULES,
  pickVoiceLine, shouldVoice
} from '../src/character-voices.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0, pass = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('  FAIL  ' + msg); } };

/* ---- 1. structure ---- */
ok(VOICE_EVENTS.length === 8, '8 events');
const ids = Object.keys(CHARACTER_VOICES);
ok(ids.length === 19 && VOICE_IDS.every((id, i) => ids[i] === id), '19 characters in id order');
const EXPECT = ['tihu','deepseek','minimax','gemini','chatgpt','doubao','ernie','glm','kimi','qwen','qwq','yuanbao','claude','claude-fish','claude-opus','copilot','grok','nvidia'];
ok(EXPECT.every((id) => CHARACTER_VOICES[id]), 'all 17 chu-pet packs + original + minimax-m4 present');

let total = 0, maxLen = 0, maxLine = '';
const allTexts = new Map();
const longLines = [];
for (const id of ids) {
  const c = CHARACTER_VOICES[id];
  ok(c.id === id && typeof c.name === 'string' && c.name.length > 0, id + ': id/name');
  const seen = new Set();
  for (const ev of VOICE_EVENTS) {
    const lines = c.lines[ev];
    ok(Array.isArray(lines) && lines.length >= 2 && lines.length <= 4, id + '.' + ev + ': 2-4 lines (got ' + (lines && lines.length) + ')');
    for (const t of lines || []) {
      total++;
      const len = Array.from(t).length;
      if (len > maxLen) { maxLen = len; maxLine = id + '.' + ev + ': ' + t; }
      if (len > 24) longLines.push(id + '.' + ev + ' (' + len + '): ' + t);
      ok(typeof t === 'string' && t.trim() === t && t.length > 0, id + '.' + ev + ': non-empty trimmed');
      ok(!seen.has(t), id + ': duplicate within character: ' + t);
      seen.add(t);
      if (allTexts.has(t)) ok(false, 'cross-character duplicate: ' + t + ' (' + allTexts.get(t) + ' / ' + id + ')');
      allTexts.set(t, id);
      const emoji = (t.match(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu) || []).length;
      ok(emoji <= 1, id + '.' + ev + ': <=1 emoji: ' + t);
    }
  }
}
ok(longLines.length === 0, 'every line <=24 chars: ' + longLines.join(' | '));

/* ---- 2. pickVoiceLine ---- */
ok(pickVoiceLine('nobody', 'perfect', 1) === null, 'unknown char -> null');
ok(pickVoiceLine('tihu', 'dance', 1) === null, 'unknown event -> null');
ok(pickVoiceLine(null, 'perfect', 1) === null, 'null char -> null');
ok(pickVoiceLine('tihu', undefined, 1) === null, 'undefined event -> null');
ok(pickVoiceLine('tihu', 'toString', 1) === null, 'prototype key event -> null');
ok(pickVoiceLine('__proto__', 'perfect', 1) === null, 'prototype key char -> null');

for (const id of ids) {
  for (const ev of VOICE_EVENTS) {
    const a = pickVoiceLine(id, ev, 42);
    const b = pickVoiceLine(id, ev, 42);
    ok(a && b && a.text === b.text && a.charId === id && a.event === ev && a.name === CHARACTER_VOICES[id].name, 'reproducible ' + id + '.' + ev);
    ok(CHARACTER_VOICES[id].lines[ev].includes(a.text), 'picked line belongs to pool ' + id + '.' + ev);
    const seen = new Set();
    for (let s = 0; s < 60; s++) seen.add(pickVoiceLine(id, ev, s).text);
    ok(seen.size >= 2, 'seed variation ' + id + '.' + ev);
  }
}
ok(pickVoiceLine('tihu', 'start', 0).text === pickVoiceLine('tihu', 'start', '0').text, 'seed 0 and "0" equivalent');
const autoSet = new Set();
for (let i = 0; i < 6; i++) autoSet.add(pickVoiceLine('tihu', 'start').text);
ok(autoSet.size >= 2, 'no-seed calls rotate');

/* ---- 3. shouldVoice ---- */
ok(shouldVoice('dance', { now: 0 }) === false, 'shouldVoice unknown event');
ok(shouldVoice('perfect', { now: 10000, muted: true }) === false, 'muted');
ok(shouldVoice('lap', { now: 1500, lastAt: 500, lastPriority: 85 }) === true, 'lap interrupts start after 900ms floor (p 90>85)');
ok(shouldVoice('lap', { now: 1000, lastAt: 500, lastPriority: 85 }) === false, 'lap interrupt blocked under 900ms floor');
ok(shouldVoice('lap', { now: 1500, lastAt: 500, lastPriority: 90 }) === false, 'lap blocked when lastPriority is equal/higher');
ok(shouldVoice('perfect', { now: 1000, lastAt: 900, lastPriority: 30 }) === false, 'perfect blocked inside cooldown');
ok(shouldVoice('resonance', { now: 5000, lastAt: 1000, lastPriority: 60, lastAtByEvent: {}, charId: 'tihu', seed: 1 }) === true, 'resonance always');
ok(shouldVoice('lap', { now: 50000, lastAt: 0, lastAtByEvent: { lap: 49000 } }) === false, 'lap per-event cooldown');
ok(shouldVoice('perfect', { now: 50000, lastAt: 0, lastAtByEvent: {}, charId: 'tihu', seed: 3, perfectCount: 0 }) === true, 'perfect warm-up guaranteed');
{
  let hits = 0;
  for (let s = 0; s < 400; s++) if (shouldVoice('good', { now: 50000, lastAt: 0, lastAtByEvent: {}, charId: 'tihu', seed: s })) hits++;
  const rate = hits / 400;
  ok(rate > 0.18 && rate < 0.40, 'good rate near 0.28 (got ' + rate.toFixed(3) + ')');
}
{
  let hits = 0;
  for (let s = 0; s < 400; s++) if (shouldVoice('perfect', { now: 50000, lastAt: 0, lastAtByEvent: {}, charId: 'tihu', seed: s, perfectCount: 9 })) hits++;
  const rate = hits / 400;
  ok(rate > 0.42 && rate < 0.68, 'perfect rate near 0.55 (got ' + rate.toFixed(3) + ')');
}

console.log('voices: ' + ids.length + ' riders, ' + VOICE_EVENTS.length + ' events, ' + total + ' lines');
console.log('longest line (' + maxLen + ' chars): ' + maxLine);
console.log('rules: cooldown=' + VOICE_RULES.cooldownMs + 'ms, interruptPriority=' + VOICE_RULES.interruptPriority);
console.log(fail === 0 ? 'RESULT: PASS (' + pass + ' checks)' : 'RESULT: FAIL (' + fail + ' failed / ' + pass + ' passed)');

/* ---- 4. preview html (inlines the module so file:// works) ---- */
let mod = readFileSync(join(root, 'src', 'character-voices.js'), 'utf8');
mod = mod.replace(/^export default .*$/gm, '').replace(/^export /gm, '');

const groupOf = { tihu: '原版', 'minimax-m4': '新做成', gemini: '海外·点名', chatgpt: '海外·点名' };
const accentOf = {
  tihu: ['#ffd58a', '#ff8b6b'], deepseek: ['#38bdf8', '#6ee7ff'], 'minimax-m4': ['#ff7a59', '#ffb0c8'],
  minimax: ['#f472b6', '#93c5fd'], gemini: ['#a855f7', '#f0abfc'], chatgpt: ['#a78bfa', '#e9d5ff'],
  doubao: ['#ef4444', '#fca5a5'], ernie: ['#3b82f6', '#86efac'], glm: ['#60a5fa', '#cbd5e1'],
  kimi: ['#818cf8', '#fde68a'], qwen: ['#7c5cfc', '#c4b5fd'], qwq: ['#a78bfa', '#fbcfe8'], yuanbao: ['#10b981', '#fde68a']
};
const EV_LABEL = {
  start: '开骑', perfect: 'PERFECT', good: 'GOOD', miss: 'MISS',
  boost: '星爆', resonance: '星海共鸣', lap: '过圈', photo: '拍照'
};
const meta = JSON.stringify({ colors: accentOf, groupOf, evLabel: EV_LABEL });

const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>OMEGA · 星语 Character Whispers — 13 位骑手</title>
<style>
  :root{--bg:#05060f;--ink:#eef1ff;--dim:#9aa3c7;--line:rgba(160,180,255,.16)}
  *{box-sizing:border-box}
  html,body{margin:0;background:radial-gradient(1200px 700px at 20% -10%,#1b1650 0%,transparent 60%),radial-gradient(1000px 600px at 90% 0%,#0b3350 0%,transparent 55%),var(--bg);color:var(--ink);font-family:'Microsoft YaHei','PingFang SC','Noto Sans SC',system-ui,sans-serif}
  .wrap{max-width:1480px;margin:0 auto;padding:30px 26px 60px}
  header.top{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;flex-wrap:wrap;margin-bottom:22px}
  .kicker{font-size:12px;letter-spacing:.34em;color:#8fffe0;text-transform:uppercase;margin-bottom:8px}
  h1{margin:0;font-size:34px;letter-spacing:.04em;font-weight:800}
  h1 small{font-size:15px;color:var(--dim);font-weight:500;letter-spacing:.12em;margin-left:12px}
  .sub{color:var(--dim);font-size:13px;line-height:1.7;margin-top:8px;max-width:720px}
  .tabs{display:flex;gap:6px;flex-wrap:wrap}
  .tab{padding:7px 13px;border-radius:999px;border:1px solid var(--line);background:rgba(20,24,54,.6);color:var(--dim);font-size:12px;cursor:pointer;transition:.15s}
  .tab:hover{color:#fff;border-color:rgba(160,180,255,.45)}
  .tab.on{color:#06121a;background:linear-gradient(90deg,#8fffe0,#9ad8ff);border-color:transparent;font-weight:700}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:16px}
  .card{position:relative;border-radius:18px;padding:18px 17px 14px;background:linear-gradient(165deg,rgba(28,32,72,.82),rgba(10,12,30,.9));border:1px solid var(--line);overflow:hidden}
  .card:before{content:'';position:absolute;inset:0 0 auto 0;height:3px;background:linear-gradient(90deg,var(--a),var(--b))}
  .card:after{content:'';position:absolute;right:-60px;top:-70px;width:190px;height:190px;border-radius:50%;background:radial-gradient(circle,var(--a),transparent 68%);opacity:.16;pointer-events:none}
  .head{display:flex;align-items:center;gap:11px;margin-bottom:12px}
  .badge{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;font-weight:800;font-size:15px;color:#08101e;background:linear-gradient(135deg,var(--a),var(--b));box-shadow:0 6px 18px -6px var(--a);flex:none}
  .nm{font-size:16px;font-weight:800;letter-spacing:.02em}
  .grp{font-size:11px;color:var(--dim);margin-top:2px;letter-spacing:.08em}
  .ev{padding:7px 0;border-top:1px dashed rgba(160,180,255,.13)}
  .ev:first-of-type{border-top:0}
  .evl{font-size:10.5px;letter-spacing:.16em;font-weight:700;color:var(--a);margin-bottom:4px;display:flex;gap:6px;align-items:center}
  .evl i{font-style:normal;color:var(--dim);font-weight:500;letter-spacing:.04em}
  .ln{font-size:13.5px;line-height:1.75;color:#e6e9ff;padding-left:12px;position:relative}
  .ln:before{content:'';position:absolute;left:0;top:.72em;width:4px;height:4px;border-radius:50%;background:var(--b);opacity:.85}
  .hide{display:none}
  footer{margin-top:28px;color:var(--dim);font-size:12px;line-height:1.8;border-top:1px solid var(--line);padding-top:16px}
  .rules{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-top:12px}
  .rule{border:1px solid var(--line);border-radius:12px;padding:10px 12px;background:rgba(16,20,46,.6);font-size:12px;line-height:1.7}
  .rule b{color:#8fffe0}
  .demo{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:14px}
  .demo button{padding:8px 14px;border-radius:10px;border:1px solid rgba(143,255,224,.4);background:rgba(143,255,224,.1);color:#c9fff2;cursor:pointer;font-size:12px}
  .demo button:hover{background:rgba(143,255,224,.2)}
  #whisper{min-height:38px;display:flex;align-items:center;gap:10px;padding:8px 16px;border-radius:14px;background:rgba(8,12,32,.85);border:1px solid rgba(143,255,224,.35);font-size:14px;box-shadow:0 10px 30px -12px #000}
  #whisper b{color:#8fffe0;font-size:12px;letter-spacing:.08em}
</style></head><body><div class="wrap">
  <header class="top">
    <div>
      <div class="kicker">OMEGA / 虚空骑迹 · Character Whispers</div>
      <h1>星语 <small>13 位骑手 × 8 个瞬间 × 3 句</small></h1>
      <div class="sub">过星门时她替你喝彩，星爆点火时她喊你抓稳，穿过星门之外时她说「再来一次」。每一句都是角色的口吻，不是系统播报。</div>
    </div>
    <div class="tabs" id="tabs"></div>
  </header>
  <div class="grid" id="grid"></div>
  <footer>
    <div>展示规则（<code>VOICE_RULES</code>）：全局冷却 3.2s · 仅星海共鸣 / 过圈 / 开骑可打断（≥0.9s 且优先级更高） · PERFECT 55%（前 2 次必出）· GOOD 28% · MISS 38% · 星爆 50% · 共鸣 100% · 过圈 100% · 拍照 90%。</div>
    <div class="rules" id="rules"></div>
    <div class="demo">
      <button data-demo="start">试一句 开骑</button>
      <button data-demo="perfect">试一句 PERFECT</button>
      <button data-demo="miss">试一句 MISS</button>
      <button data-demo="resonance">试一句 星海共鸣</button>
      <button data-demo="photo">试一句 拍照</button>
      <div id="whisper"><b>星语</b><span id="wtext">点一下按钮，或点顶部的角色筛选。</span></div>
    </div>
    <div style="margin-top:10px">由 MiniMax M4 Max 撰写 · 数据源 <code>src/character-voices.js</code> · 单文件零外部请求</div>
  </footer>
</div>
<script type="module">
${mod}
const META = ${meta};
const grid = document.getElementById('grid');
const tabs = document.getElementById('tabs');
let filter = 'all';
const groups = ['all', ...Object.keys(VOICE_IDS.reduce((m, id) => { m[META.groupOf[id] || '国内']; return m; }, {}))];
const glabel = { all: '全部 13 位', '原版': '原版', '新做成': '新做成', '海外·点名': '海外 · 点名', '国内': '国内' };
for (const g of groups) {
  const b = document.createElement('button');
  b.className = 'tab' + (g === 'all' ? ' on' : '');
  b.textContent = glabel[g] || g;
  b.onclick = () => { filter = g; [...tabs.children].forEach((x) => x.classList.toggle('on', x === b)); render(); };
  tabs.appendChild(b);
}
function esc(s) { return s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])); }
function render() {
  grid.innerHTML = '';
  for (const id of VOICE_IDS) {
    const c = CHARACTER_VOICES[id];
    const g = META.groupOf[id] || '国内';
    if (filter !== 'all' && filter !== g) continue;
    const [a, b] = META.colors[id];
    const card = document.createElement('section');
    card.className = 'card'; card.style.setProperty('--a', a); card.style.setProperty('--b', b);
    let h = '<div class="head"><div class="badge">' + esc(c.name.replace(/^(DeepSeek|MiniMax|Gemini|GPT|GLM|Kimi|QwQ)/, '').trim().slice(0, 2) || c.name.slice(0, 2)) + '</div><div><div class="nm">' + esc(c.name) + '</div><div class="grp">' + esc(g) + ' · ' + id + '</div></div></div>';
    for (const ev of VOICE_EVENTS) {
      h += '<div class="ev"><div class="evl">' + (META.evLabel[ev] || ev) + ' <i>' + ev + '</i></div>';
      for (const t of c.lines[ev]) h += '<div class="ln">' + esc(t) + '</div>';
      h += '</div>';
    }
    card.innerHTML = h;
    grid.appendChild(card);
  }
}
render();
const rulesEl = document.getElementById('rules');
for (const ev of VOICE_EVENTS) {
  const d = document.createElement('div');
  d.className = 'rule';
  d.innerHTML = '<b>' + (META.evLabel[ev] || ev) + '</b> · 概率 ' + Math.round(VOICE_RULES.chance[ev] * 100) + '% · 同事件冷却 ' + (VOICE_RULES.eventCooldownMs[ev] / 1000) + 's · 优先级 ' + VOICE_RULES.priority[ev] + ' · 停留 ' + (VOICE_RULES.holdMs[ev] / 1000) + 's';
  rulesEl.appendChild(d);
}
let k = 0;
document.querySelectorAll('[data-demo]').forEach((btn) => {
  btn.onclick = () => {
    const ev = btn.dataset.demo;
    const id = VOICE_IDS[(k++ * 5 + 1) % VOICE_IDS.length];
    const line = pickVoiceLine(id, ev, Math.floor(Math.random() * 1e9));
    const w = document.getElementById('whisper');
    const [a, b] = META.colors[id];
    w.style.borderColor = a;
    w.querySelector('b').textContent = line.name;
    w.querySelector('b').style.color = a;
    document.getElementById('wtext').textContent = '「' + line.text + '」';
  };
});
</script></body></html>`;

writeFileSync(join(root, 'dev', 'voices-preview.html'), html, 'utf8');
console.log('wrote dev/voices-preview.html (' + Math.round(html.length / 1024) + ' KB)');
process.exit(fail ? 1 : 0);
