/* ============================================================
   OMEGA v3.2 · R2 ULTRA+ runtime layer (served from R2, loaded on demand)
   Adds a "极" enhancement layer to 小鲸 (deepseek) & MiniMax M4 on the live rider:
     - outer rotating star halo (dual rings + 12 stars + pearl strands)
     - long animated silk / red-silk tails (vertex-waved ribbons)
     - orbiting star motes (小鲸) / gold diamonds (M4)
     - M4: director film ring with sprockets, mini clapperboard, gold tassels
   Single HTML stays < 1 MB; this module is fetched by the in-game MAX ULTRA panel.
   ============================================================ */
(function () {
  'use strict';
  var API = { version: '3.2', ready: false, char: '', count: 0 };
  var T = null, root = null, head = null, torso = null;
  var attached = [], spin = [], stars = [], pearlGroups = [], tassels = [], ribbons = [], motes = null, orbiters = [];
  var geoSet = [], matSet = [], disposables = [];
  var charId = '';
  var tmp = null;

  function makeStarGeo(THREE, outer, inner) {
    var s = new THREE.Shape();
    var pts = 5;
    s.moveTo(0, outer);
    for (var i = 1; i < pts * 2; i++) {
      var r = i % 2 ? inner : outer;
      var a = Math.PI / 2 + (i * Math.PI) / pts;
      s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    s.closePath();
    return new THREE.ShapeGeometry(s);
  }
  function starMat(THREE, color, opacity) {
    return new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: opacity == null ? 0.95 : opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  }
  function goldMat(THREE, color) {
    return new THREE.MeshStandardMaterial({ color: color || 0xffd58a, metalness: 0.95, roughness: 0.22, emissive: 0x3a2200, emissiveIntensity: 0.55 });
  }
  function pearlMat(THREE, color) {
    return new THREE.MeshStandardMaterial({ color: color || 0xfff6e8, metalness: 0.25, roughness: 0.18, emissive: 0x2a2018, emissiveIntensity: 0.35 });
  }
  function silkMat(THREE, color, emissive) {
    return new THREE.MeshStandardMaterial({ color: color, emissive: emissive, emissiveIntensity: 0.55, metalness: 0.18, roughness: 0.42, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
  }
  function addMesh(parent, geo, mat) { var m = new T.Mesh(geo, mat); parent.add(m); return m; }
  function track(o) { disposables.push(o); }
  function attach(parent, obj) { parent.add(obj); attached.push({ p: parent, o: obj }); return obj; }

  function buildDeepseek() {
    var THREE = T;
    /* ---- outer halo (head-local: 0,0,0 == head center; existing halo at y .33 z -.16 r .34) ---- */
    var halo = new THREE.Group();
    halo.position.set(0, 0.35, -0.21);
    attach(head, halo);
    var ringG = new THREE.Group(); halo.add(ringG); spin.push({ o: ringG, z: 0.22, y: 0 });
    var ringA = addMesh(ringG, new THREE.TorusGeometry(0.50, 0.015, 10, 72), goldMat(THREE, 0xffdf9e));
    var ringB = addMesh(ringG, new THREE.TorusGeometry(0.615, 0.010, 8, 72), goldMat(THREE, 0xfff0c8));
    ringB.rotation.x = 0.16; ringB.rotation.y = 0.10;
    var ringC = addMesh(ringG, new THREE.TorusGeometry(0.40, 0.008, 8, 64), new THREE.MeshBasicMaterial({ color: 0xaef4ff, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false }));
    ringC.rotation.z = 0.4;
    /* stars around the halo */
    var starGeo = makeStarGeo(THREE, 0.085, 0.036);
    var sMat = starMat(THREE, 0xfff6d8, 0.98);
    var starG = new THREE.Group(); halo.add(starG); spin.push({ o: starG, z: 0.34, y: 0 });
    for (var i = 0; i < 12; i++) {
      var a = (i / 12) * Math.PI * 2 + 0.2;
      var rr = i % 2 ? 0.70 : 0.56;
      var st = addMesh(starG, starGeo, sMat);
      st.position.set(Math.cos(a) * rr, Math.sin(a) * rr, 0.015 + (i % 3) * 0.012);
      st.rotation.z = a + 0.4;
      var sc = 0.8 + (i % 3) * 0.18; st.scale.set(sc, sc, sc);
      stars.push({ o: st, base: sc, ph: i * 1.31, amp: 0.22 });
    }
    /* hanging pearl strands on lower arc */
    var pearlGeo = new THREE.SphereGeometry(0.022, 10, 10);
    var pMat = pearlMat(THREE);
    for (var k = -4; k <= 4; k++) {
      var ang = (k / 4) * 0.92;
      var pg = new THREE.Group();
      pg.position.set(Math.sin(ang) * 0.50, -Math.cos(ang) * 0.50, 0.02);
      halo.add(pg);
      var n = 3 + (Math.abs(k) % 2);
      for (var j = 0; j < n; j++) {
        var p = addMesh(pg, pearlGeo, pMat);
        p.position.set(Math.sin(ang) * 0.03 * (j + 1), -0.055 * (j + 1), 0);
        var ps = 1 - j * 0.12; p.scale.set(ps, ps, ps);
      }
      pearlGroups.push({ o: pg, ph: k * 0.7 + 0.4, base: pg.position.clone() });
    }
    /* star dew orbiting the body */
    motes = new THREE.Group(); motes.position.set(0, 1.15, 0); attach(root, motes);
    var moteMat = starMat(THREE, 0xd8fbff, 0.9);
    var mGeo = makeStarGeo(THREE, 0.055, 0.022);
    for (var m = 0; m < 10; m++) {
      var ma = (m / 10) * Math.PI * 2;
      var mr = 0.62 + (m % 3) * 0.14;
      var mo = addMesh(motes, mGeo, moteMat);
      mo.position.set(Math.cos(ma) * mr, (m % 5) * 0.16 - 0.3, Math.sin(ma) * mr * 0.6);
      mo.rotation.z = ma; mo.scale.set(0.7, 0.7, 0.7);
      orbiters.push({ o: mo, ph: m * 0.9, baseY: mo.position.y });
    }
    /* two long star-silk ribbons from the back */
    makeRibbon(torso, -0.21, 0.09, -0.22, 0x9fe9ff, 0x2e7f96, 1.15, 0.075, 1.0, -0.55, 0.12);
    makeRibbon(torso, 0.21, 0.09, -0.22, 0xcfeeff, 0x3a6f8a, 0.98, 0.06, 2.1, -0.46, 0.10);
  }

  function buildM4() {
    var THREE = T;
    var halo = new THREE.Group();
    halo.position.set(0, 0.35, -0.21);
    attach(head, halo);
    /* director film ring: 14 gold sprocket boxes riding on a thin ring */
    var filmG = new THREE.Group(); halo.add(filmG); spin.push({ o: filmG, z: -0.26, y: 0 });
    var fRing = addMesh(filmG, new THREE.TorusGeometry(0.535, 0.012, 8, 72), goldMat(THREE, 0xffdf9e));
    var boxGeo = new THREE.BoxGeometry(0.038, 0.062, 0.020);
    var bMat = goldMat(THREE, 0xffefc2);
    for (var i = 0; i < 14; i++) {
      var a = (i / 14) * Math.PI * 2;
      var b = addMesh(filmG, boxGeo, bMat);
      b.position.set(Math.cos(a) * 0.535, Math.sin(a) * 0.535, 0);
      b.rotation.z = a + Math.PI / 2;
    }
    /* star ring (rotates the other way) */
    var starG = new THREE.Group(); halo.add(starG); spin.push({ o: starG, z: 0.30, y: 0 });
    var innerRing = addMesh(starG, new THREE.TorusGeometry(0.42, 0.008, 8, 64), new THREE.MeshBasicMaterial({ color: 0xffe9c0, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    var starGeo = makeStarGeo(THREE, 0.075, 0.030);
    var sMat = starMat(THREE, 0xfff2cc, 0.98);
    for (var j = 0; j < 9; j++) {
      var sa = (j / 9) * Math.PI * 2 + 0.25;
      var sr = j % 2 ? 0.50 : 0.60;
      var st = addMesh(starG, starGeo, sMat);
      st.position.set(Math.cos(sa) * sr, Math.sin(sa) * sr, 0.02);
      st.rotation.z = sa; st.scale.set(0.75 + (j % 3) * 0.16, 0.75 + (j % 3) * 0.16, 1);
      stars.push({ o: st, base: st.scale.x, ph: j * 1.4, amp: 0.22 });
    }
    /* mini clapperboard above right */
    var clap = new THREE.Group();
    clap.position.set(0.44, 0.47, 0.02);
    clap.rotation.z = -0.24;
    halo.add(clap);
    addMesh(clap, new THREE.BoxGeometry(0.18, 0.105, 0.018), new THREE.MeshStandardMaterial({ color: 0x161824, metalness: 0.35, roughness: 0.45 }));
    var bar = new THREE.Group(); bar.position.set(0, 0.065, 0.012); clap.add(bar);
    addMesh(bar, new THREE.BoxGeometry(0.19, 0.028, 0.022), goldMat(THREE, 0xffe2a2));
    for (var c = 0; c < 4; c++) {
      var stripe = addMesh(bar, new THREE.BoxGeometry(0.022, 0.030, 0.024), new THREE.MeshBasicMaterial({ color: 0x151722 }));
      stripe.position.set(-0.066 + c * 0.044, 0, 0);
    }
    for (var q = 0; q < 4; q++) {
      var dot = addMesh(clap, new THREE.BoxGeometry(0.022, 0.008, 0.02), new THREE.MeshBasicMaterial({ color: 0xfff1cf }));
      dot.position.set(-0.058 + q * 0.038, -0.03, 0.011);
    }
    tassels.push({ o: bar, ph: 0.3, amp: 0.10, base: bar.rotation.z });
    /* gold tassel strands under the film ring */
    var tg = new THREE.CylinderGeometry(0.006, 0.008, 0.17, 6);
    var tm = goldMat(THREE, 0xffe8b4);
    var tpearl = new THREE.SphereGeometry(0.018, 8, 8);
    for (var t = -3; t <= 3; t++) {
      var ta = (t / 3) * 0.8;
      var tgp = new THREE.Group();
      tgp.position.set(Math.sin(ta) * 0.535, -Math.cos(ta) * 0.535, 0.03);
      halo.add(tgp);
      var cyl = addMesh(tgp, tg, tm); cyl.position.y = -0.085;
      var pp = addMesh(tgp, tpearl, pearlMat(THREE)); pp.position.y = -0.185;
      tassels.push({ o: tgp, ph: t * 0.62 + 0.8, amp: 0.16, base: 0 });
    }
    /* orbiting gold diamonds + 4-point stars */
    motes = new THREE.Group(); motes.position.set(0, 1.12, 0); attach(root, motes);
    var dGeo = new THREE.OctahedronGeometry(0.052, 0);
    var dMat = goldMat(THREE, 0xffe6a8);
    var mGeo = makeStarGeo(THREE, 0.05, 0.02);
    var mMat = starMat(THREE, 0xffe9c6, 0.9);
    for (var m = 0; m < 8; m++) {
      var ma = (m / 8) * Math.PI * 2;
      var mr = 0.6 + (m % 3) * 0.13;
      var mo = addMesh(motes, m % 2 ? mGeo : dGeo, m % 2 ? mMat : dMat);
      mo.position.set(Math.cos(ma) * mr, (m % 4) * 0.2 - 0.28, Math.sin(ma) * mr * 0.6);
      mo.rotation.set(0.4, ma, 0.2);
      orbiters.push({ o: mo, ph: m * 0.85, baseY: mo.position.y });
    }
    /* two long red-silk tails + one gold thread */
    makeRibbon(torso, -0.22, 0.08, -0.22, 0xff5c7e, 0x7a1f33, 1.28, 0.10, 1.1, -0.68, 0.14);
    makeRibbon(torso, 0.22, 0.08, -0.22, 0xff8aa0, 0x8a2a40, 1.08, 0.08, 2.3, -0.55, 0.11);
    makeRibbon(torso, 0.0, 0.06, -0.24, 0xffe2a2, 0x5a3c10, 0.9, 0.035, 3.0, -0.42, 0.08);
  }

  function makeRibbon(g, x, y, z, color, emis, len, w, phase, back, amp) {
    var THREE = T;
    var seg = 16;
    var geo = new THREE.PlaneGeometry(w, len, 1, seg);
    geo.translate(0, -len / 2, 0);
    var pos = geo.attributes.position;
    var base = new Float32Array(pos.count * 3);
    for (var i = 0; i < pos.count; i++) { base[i * 3] = pos.getX(i); base[i * 3 + 1] = pos.getY(i); base[i * 3 + 2] = 0; }
    var mat = silkMat(THREE, color, emis);
    var m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.x = -0.22;
    m.frustumCulled = false;
    attach(g, m);
    ribbons.push({ m: m, geo: geo, pos: pos, base: base, seg: seg, len: len, phase: phase, back: back, amp: amp, w: w });
  }

  function applyCharacter(id) {
    if (id !== 'deepseek' && id !== 'minimax-m4') return false;
    dispose();
    charId = id;
    if (!root || !T) return false;
    if (id === 'deepseek') buildDeepseek(); else buildM4();
    API.char = id; API.ready = true; API.count = attached.length;
    return true;
  }

  function update(t, dt) {
    if (!API.ready || !attached.length || !T) return;
    var time = (typeof t === 'number' ? t : 0) || 0;
    var i, o;
    for (i = 0; i < spin.length; i++) { o = spin[i]; o.o.rotation.z = time * o.z * 0.55; }
    for (i = 0; i < stars.length; i++) {
      o = stars[i];
      var sc = o.base * (1 + Math.sin(time * 2.1 + o.ph) * o.amp);
      o.o.scale.set(sc, sc, sc);
      o.o.rotation.z += dt * 0.25;
    }
    for (i = 0; i < pearlGroups.length; i++) {
      o = pearlGroups[i];
      o.o.rotation.z = Math.sin(time * 1.5 + o.ph) * 0.14;
      o.o.rotation.x = Math.cos(time * 1.1 + o.ph) * 0.08;
    }
    for (i = 0; i < tassels.length; i++) {
      o = tassels[i];
      o.o.rotation.z = (o.base || 0) + Math.sin(time * 1.9 + o.ph) * o.amp;
    }
    for (i = 0; i < orbiters.length; i++) {
      o = orbiters[i];
      o.o.position.y = o.baseY + Math.sin(time * 1.4 + o.ph) * 0.06;
      o.o.rotation.y += dt * 0.9;
      o.o.rotation.z += dt * 0.5;
    }
    if (motes) {
      motes.rotation.y = time * 0.35;
      motes.rotation.x = Math.sin(time * 0.5) * 0.12;
    }
    for (i = 0; i < ribbons.length; i++) {
      o = ribbons[i];
      var pos = o.pos, base = o.base, n = o.seg;
      for (var k = 0; k < pos.count; k++) {
        var f = k / pos.count; /* 0 top → 1 bottom approx (2 verts per row) */
        var row = Math.floor(k / 2);
        var fr = row / n;
        var sway = Math.sin(time * 1.7 + o.phase + fr * 4.2) * o.amp * fr * fr;
        var flutter = Math.sin(time * 2.9 + o.phase * 1.7 + fr * 6.0) * 0.035 * fr;
        pos.setX(k, base[k * 3] + Math.sin(time * 1.3 + o.phase + fr * 3.0) * 0.045 * fr + (k % 2 ? o.w * 0.15 * fr : -o.w * 0.15 * fr));
        pos.setZ(k, -o.back * Math.pow(fr, 1.5) + sway * 0.9 + flutter);
      }
      pos.needsUpdate = true;
      if (o.geo.boundingSphere) o.geo.boundingSphere = null;
    }
  }

  function dispose() {
    for (var i = 0; i < disposables.length; i++) { try { disposables[i].dispose && disposables[i].dispose(); } catch (e) {} }
    for (var a = 0; a < attached.length; a++) {
      var item = attached[a];
      if (item.o && item.o.parent) item.o.parent.remove(item.o);
      if (item.o) item.o.traverse(function (o) {
        if (o.geometry && o.geometry.dispose) o.geometry.dispose();
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach(function (m) { m.dispose && m.dispose(); });
          else if (o.material.dispose) o.material.dispose();
        }
      });
    }
    attached = []; spin = []; stars = []; pearlGroups = []; tassels = []; ribbons = []; orbiters = []; motes = null;
    disposables = []; API.ready = false; API.char = ''; API.count = 0;
  }

  API.init = function (opts) {
    opts = opts || {};
    T = opts.THREE;
    root = opts.root || (opts.rider && opts.rider.group) || null;
    if (!T || !root) throw new Error('ULTRA+ init: THREE/root missing');
    head = root.getObjectByName('charHead') || root;
    torso = root.getObjectByName('torso') || root;
    if (opts.character) applyCharacter(opts.character);
    return API;
  };
  API.build = function (id) { return applyCharacter(id); };
  API.update = update;
  API.dispose = dispose;
  API.stats = function () { return { attached: attached.length, ribbons: ribbons.length, stars: stars.length, spin: spin.length, groups: attached.map(function (a) { return a.o && a.o.name || (a.o && a.o.type); }) }; };
  window.__OMEGA_ULTRA_PLUS__ = API;
})();
