/* v3.1 — validate exported GLBs with GLTFLoader + render a studio preview. */
const { chromium } = require('C:/Program Files/nodejs/node_modules/@playwright/mcp/node_modules/playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'dev', 'ultra-pack', '03-models');
(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 1200 }, deviceScaleFactor: 1 })).newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.setContent('<!doctype html><html><body style="margin:0;background:#05060c;overflow:hidden"></body></html>');
  await page.addScriptTag({ path: path.join(__dirname, 'glb-viewer.bundle.js') });
  for (const id of ['deepseek', 'minimax-m4']) {
    const file = path.join(OUT, `${id}-max-ultra.glb`);
    const b64 = fs.readFileSync(file).toString('base64');
    const stats = await page.evaluate(async (b64) => {
      const { THREE, GLTFLoader, RoomEnvironment } = window.__GLB_VIEWER__;
      document.body.innerHTML = '';
      const bin = atob(b64), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const gltf = await new Promise((res, rej) => new GLTFLoader().parse(bytes.buffer, '', res, rej));
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
      renderer.setPixelRatio(1); renderer.setSize(1600, 1200);
      renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      document.body.appendChild(renderer.domElement);
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x070a14);
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      const key = new THREE.DirectionalLight(0xffe8c8, 3.0); key.position.set(4, 7, 6); scene.add(key);
      const rim = new THREE.DirectionalLight(0x8fffe0, 2.2); rim.position.set(-5, 3, -4); scene.add(rim);
      const fill = new THREE.DirectionalLight(0xffa8d8, 1.6); fill.position.set(-3, 2, 5); scene.add(fill);
      scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x1a1a2e, 1.15));
      const root = gltf.scene; root.updateMatrixWorld(true);
      let meshes = 0, tris = 0, skinned = 0; const mats = new Set();
      root.traverse((o) => { if (o.isMesh) { meshes++; mats.add(o.material); if (o.isSkinnedMesh) skinned++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
      const box = new THREE.Box3().setFromObject(root);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const cam = new THREE.PerspectiveCamera(38, 1600 / 1200, 0.05, 2000);
      const dist = Math.max(size.x, size.y, size.z) * 1.4 + 1.0;
      cam.position.set(center.x + dist * 0.5, center.y + size.y * 0.22, center.z + dist * 0.85);
      cam.lookAt(center.x, center.y + size.y * 0.02, center.z);
      scene.add(root);
      // ground disc
      const gd = new THREE.Mesh(new THREE.CircleGeometry(Math.max(size.x, size.z) * 0.9, 48), new THREE.MeshStandardMaterial({ color: 0x101528, roughness: 0.55, metalness: 0.25 }));
      gd.rotation.x = -Math.PI / 2; gd.position.set(center.x, box.min.y - 0.01, center.z); scene.add(gd);
      renderer.render(scene, cam);
      return { meshes, tris: Math.round(tris), materials: mats.size, skinned, animations: gltf.animations.length, bbox: { x: +size.x.toFixed(2), y: +size.y.toFixed(2), z: +size.z.toFixed(2) }, glbBytes: bytes.length };
    }, b64);
    await page.screenshot({ path: path.join(OUT, `preview-${id}.jpg`), type: 'jpeg', quality: 88 });
    console.log('verified', id, JSON.stringify(stats));
  }
  console.log('errs', errs.length ? errs.slice(0, 4) : 'none');
  await browser.close();
})().catch((e) => { console.error('FATAL', e && e.stack || e); process.exit(1); });
