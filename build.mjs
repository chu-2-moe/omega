#!/usr/bin/env node
/* OMEGA / 虚空骑迹 — build the one-file experience.
 * - inlines frozen Act I (../edge/index.html) as base64 + bridge
 * - compiles Rust/WASM core to base64
 * - bundles Three.js + src modules with esbuild
 * - writes omega/index.html (single file, zero external requests)
 */
import { build } from 'esbuild';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(join(root, p), 'utf8');
const readBin = (p) => readFileSync(join(root, p));

mkdirSync(join(root, 'dist'), { recursive: true });

/* ---- Act I bridge: injected into the frozen edge page ---- */
const bridge = `<script>(function(){
  function post(m){ try{ parent.postMessage(m,'*'); }catch(e){} }
  var lastEvolved = false;
  setInterval(function(){
    try{
      var s = window.__EDGE__; if(!s) return;
      var st = { evolved: !!s.evolved, evolving: !!s.evolving, phase: s.phase, speed: s.speedKmh, entryMs: s.entryMs };
      post({ type:'omega-act1', state: st });
    }catch(e){}
  }, 120);
  window.addEventListener('message', function(ev){
    var d = ev.data || {};
    if(d.type === 'omega-evolve'){
      try{
        if(window.__EDGE_TEST__ && window.__EDGE_TEST__.evolve) window.__EDGE_TEST__.evolve();
        else { var b = document.querySelector('#btnEvolve'); if(b) b.click(); }
      }catch(e){}
    } else if(d.type === 'omega-mute'){
      try{ var snd = document.querySelector('#btnSound'); if(snd && snd.classList.contains('on')) snd.click(); }catch(e){}
    }
  });
  window.addEventListener('keydown', function(ev){
    post({ type:'omega-gesture' });
    if(ev.key === 'Enter'){ ev.preventDefault(); post({ type:'omega-skip' }); }
  }, true);
  window.addEventListener('pointerdown', function(){ post({ type:'omega-gesture' }); }, true);
})();<\/script>`;

const edgePath = join(root, '..', 'edge', 'index.html');
let act1 = readFileSync(edgePath, 'utf8');
act1 = act1.replace('</body>', bridge + '\n</body>');
const act1GzB64 = gzipSync(Buffer.from(act1, 'utf8'), { level: 9 }).toString('base64');

/* ---- Rust core ---- */
const wasmPath = join(root, 'rust', 'omega_core.wasm');
const wasmB64 = existsSync(wasmPath) ? readBin('rust/omega_core.wasm').toString('base64') : '';
if (!wasmB64) console.warn('WARN: rust/omega_core.wasm missing — building with JS fallback only');

/* ---- bundle ---- */
const dev = process.argv.includes('--dev');
const result = await build({
  entryPoints: [join(root, 'src', 'main.js')],
  bundle: true,
  format: 'esm',
  target: ['chrome120'],
  minify: !dev,
  write: false,
  legalComments: 'none',
  loader: { '.glsl': 'text', '.vert': 'text', '.frag': 'text', '.webp': 'dataurl' },
  logLevel: 'warning'
});
let bundle = result.outputFiles[0].text;
bundle = bundle.replace(/<\/script/gi, '<\\/script');
writeFileSync(join(root, 'dist', 'bundle.js'), bundle, 'utf8');
/* v2.1 极致小巧：Act I 与 JS engine 都以 gzip + base64 内嵌，启动时用 DecompressionStream 解压。
 * 单文件从 2.02 MB 降到 ~1 MB；离线 / file:// 仍然 0 外部请求。 */
const bundleGzB64 = gzipSync(Buffer.from(bundle, 'utf8'), { level: 9 }).toString('base64');

const css = read('src/style.css');
let html = read('src/index.template.html');
html = html.replace('/*__OMEGA_CSS__*/', () => css);
html = html.replace('"__OMEGA_JS_GZ_B64__"', () => JSON.stringify(bundleGzB64));
html = html.replace('"__OMEGA_ACT1_GZ_B64__"', () => JSON.stringify(act1GzB64));
html = html.replace('"__OMEGA_WASM_B64__"', () => JSON.stringify(wasmB64));
writeFileSync(join(root, 'index.html'), html, 'utf8');

const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(0);
console.log(`built omega/index.html  ${kb} KB (bundle ${(bundle.length / 1024).toFixed(0)} KB raw → ${(bundleGzB64.length / 1024).toFixed(0)} KB gz-b64; act1 ${(act1GzB64.length / 1024).toFixed(0)} KB gz-b64; wasm ${(wasmB64.length / 1024).toFixed(0)} KB b64)`);
