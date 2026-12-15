#!/usr/bin/env node
/* OMEGA / 虚空骑迹 — build the one-file experience.
 * - inlines frozen Act I (../edge/index.html) as base64 + bridge
 * - compiles Rust/WASM core to base64
 * - bundles Three.js + src modules with esbuild
 * - writes omega/index.html (single file, zero external requests)
 */
import { build, transform } from 'esbuild';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(join(root, p), 'utf8');
const readBin = (p) => readFileSync(join(root, p));

/* v3.1 极致小巧：base85 (4 bytes → 5 chars) 代替 base64 (4 → 6.67)，HTML 安全字母表，
 * 无 < > & " ' \ `；前置 5 字符记录原始字节数。gzip 数据本身不变，纯无损编码优化。 */
const B85A = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%()*+,-./:;=?@[]^_{}';
if (B85A.length !== 85) throw new Error('BAD B85 ALPHABET ' + B85A.length);
function b85(buf) {
  const enc32 = (v) => { let s = ''; for (let i = 0; i < 5; i++) { s = B85A[v % 85] + s; v = Math.floor(v / 85); } return s; };
  const n = buf.length;
  let out = enc32(n);
  const pad = (4 - (n % 4)) % 4;
  for (let i = 0; i < n + pad; i += 4) {
    let v = 0;
    for (let k = 0; k < 4; k++) v = v * 256 + (i + k < n ? buf[i + k] : 0);
    out += enc32(v);
  }
  return out;
}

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
const act1GzB85 = b85(gzipSync(Buffer.from(act1, 'utf8'), { level: 9 }));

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
const bundleGzB85 = b85(gzipSync(Buffer.from(bundle, 'utf8'), { level: 9 }));

// v3.1 — minify the inlined CSS (esbuild css minifier) to reclaim ~20 KB from the HTML shell.
const css = (await transform(read('src/style.css'), { loader: 'css', minify: true, target: ['chrome120'] })).code;
let html = read('src/index.template.html');
html = html.replace('/*__OMEGA_CSS__*/', () => css);
html = html.replace('"__OMEGA_JS_GZ_B64__"', () => JSON.stringify(bundleGzB85));
html = html.replace('"__OMEGA_ACT1_GZ_B64__"', () => JSON.stringify(act1GzB85));
html = html.replace('"__OMEGA_WASM_B64__"', () => JSON.stringify(wasmB64));
writeFileSync(join(root, 'index.html'), html, 'utf8');

const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(0);
console.log(`built omega/index.html  ${kb} KB (bundle ${(bundle.length / 1024).toFixed(0)} KB raw → ${(bundleGzB85.length / 1024).toFixed(0)} KB gz-b85; act1 ${(act1GzB85.length / 1024).toFixed(0)} KB gz-b85; wasm ${(wasmB64.length / 1024).toFixed(0)} KB b64; css ${(css.length / 1024).toFixed(0)} KB min)`);
