/* OMEGA / 虚空骑迹 — runtime canvas textures + colour helpers for ghost riders
 * (owner: ghosts-3d; used only by src/ghosts.js).
 *
 * Everything is generated at runtime with Canvas2D: no external images / fonts / URLs.
 *   - createGlowTexture   : soft radial sprite shared by star trail, aura and motes
 *   - createNameTexture   : per-player name pill (Chinese readable, player-coloured
 *                           glow + dark outline + dark translucent pill, cached by caller)
 *   - createEmoteTextures : six white-mask emote icons (go/nice/wait/boost/love/help),
 *                           tinted with the player colour by the sprite material.
 */

/** 8-colour palette from Omega-COOP.md (fallback when a player has no / bad colour). */
export const GHOST_PALETTE = Object.freeze([
  '#8fffe0', '#ffd58a', '#ff8b6b', '#b79bff', '#ff8fc4', '#7ad4ff', '#ffe9b0', '#d6c2ff'
]);

export const EMOTE_IDS = Object.freeze(['go', 'nice', 'wait', 'boost', 'love', 'help']);

const FONT_STACK = '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", "Noto Sans CJK SC", "Source Han Sans SC", "Hiragino Sans GB", "Segoe UI", system-ui, sans-serif';

/* ------------------------------------------------------------------ */
/* small utilities                                                     */
/* ------------------------------------------------------------------ */

export function hashString(str) {
  let h = 2166136261 >>> 0;
  const s = String(str == null ? '' : str);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Strip control chars / line breaks, trim, cap at 12 code points (protocol limit). */
export function sanitizeName(raw) {
  let s = String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').replace(/\s+/g, ' ').trim();
  const cps = Array.from(s);
  if (cps.length > 12) s = cps.slice(0, 12).join('');
  if (!s) s = '星旅';
  return s;
}

/**
 * Parse a player colour from the wire (hex string, rgb()/rgba(), or number).
 * Returns a linear THREE.Color + an sRGB CSS string, falling back to the 8-colour
 * palette (indexed by id) when the value is missing or malformed. Never logs.
 */
export function parsePlayerColor(THREE, raw, id) {
  const fallbackHex = GHOST_PALETTE[hashString(id == null ? 'ghost' : id) % GHOST_PALETTE.length];
  let color = null;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    color = new THREE.Color((raw >>> 0) & 0xffffff);
  } else if (typeof raw === 'string') {
    const s = raw.trim();
    const hm = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(s);
    if (hm) {
      // strip an optional alpha byte (three's setStyle would mis-read 8-digit hex)
      const h = hm[1];
      const rgb = h.length <= 4 ? h.slice(0, 3) : h.slice(0, 6);
      color = new THREE.Color('#' + rgb);
    } else if (/^rgba?\(\s*[\d.]+%?\s*,\s*[\d.]+%?\s*,\s*[\d.]+%?\s*(?:,\s*[\d.]+%?\s*)?\)$/i.test(s)) {
      color = new THREE.Color().setStyle(s);
    }
  }
  if (!color || !Number.isFinite(color.r) || !Number.isFinite(color.g) || !Number.isFinite(color.b)) {
    color = new THREE.Color(fallbackHex);
  }
  return { color, css: color.getStyle(), hex: fallbackHex };
}

/* ------------------------------------------------------------------ */
/* canvas helpers                                                      */
/* ------------------------------------------------------------------ */

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function roundRect(g, x, y, w, h, r) {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.lineTo(x + w - rr, y);
  g.arcTo(x + w, y, x + w, y + rr, rr);
  g.lineTo(x + w, y + h - rr);
  g.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  g.lineTo(x + rr, y + h);
  g.arcTo(x, y + h, x, y + h - rr, rr);
  g.lineTo(x, y + rr);
  g.arcTo(x, y, x + rr, y, rr);
  g.closePath();
}

function starPath(g, cx, cy, rOut, rIn, points = 4, rot = -Math.PI / 2) {
  const n = points * 2;
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const a = rot + (i * Math.PI) / points;
    const r = i % 2 === 0 ? rOut : rIn;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
}

function finishTexture(THREE, canvas, url) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  if (url) tex.name = url;
  return tex;
}

/* ------------------------------------------------------------------ */
/* shared glow texture                                                 */
/* ------------------------------------------------------------------ */

export function createGlowTexture(THREE) {
  const S = 128;
  const c = makeCanvas(S, S);
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0.0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.18, 'rgba(255,255,255,0.92)');
  gr.addColorStop(0.38, 'rgba(255,250,240,0.48)');
  gr.addColorStop(0.66, 'rgba(255,245,230,0.13)');
  gr.addColorStop(1.0, 'rgba(255,240,220,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  // tiny 4-point sparkle core so trail motes read as stars, not just blurry dots
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = 'rgba(255,255,255,0.75)';
  starPath(g, S / 2, S / 2, S * 0.38, S * 0.045, 4);
  g.fill();
  g.restore();
  return finishTexture(THREE, c, 'ghostGlow');
}

/* ------------------------------------------------------------------ */
/* name label (per player, cached by ghosts.js)                        */
/* ------------------------------------------------------------------ */

/**
 * Draw a name pill: dark translucent rounded plate, player-coloured border + 4-point
 * star, player-tinted cream text with dark outline and a soft player-coloured glow.
 * Dynamic width so 12 CJK chars stay readable without growing tall.
 * Returns { texture, aspect } where aspect = canvas width / height.
 */
export function createNameTexture(THREE, rawName, color, colorCss) {
  const name = sanitizeName(rawName);
  const H = 144;
  const baseFont = 68;
  let fontSize = baseFont;
  const probe = makeCanvas(8, 8).getContext('2d');
  const setFont = (px) => {
    probe.font = `700 ${px}px ${FONT_STACK}`;
  };
  setFont(fontSize);
  let textW = probe.measureText(name).width;
  const maxTextW = 560;
  if (textW > maxTextW) {
    fontSize = Math.max(34, Math.floor((baseFont * maxTextW) / textW));
    setFont(fontSize);
    textW = probe.measureText(name).width;
  }
  const starR = 14;
  const padL = 30;
  const gap = 13;
  const padR = 34;
  const textX = padL + starR * 2 + gap;
  const W = Math.max(180, Math.ceil(textX + textW + padR));
  const canvas = makeCanvas(W, H);
  const g = canvas.getContext('2d');

  const light = color.clone().lerp(new THREE.Color(0xffffff), 0.34).getStyle();
  const dark = 'rgba(6,10,20,0.94)';

  // plate + player-coloured rim with a soft glow
  g.save();
  g.shadowColor = colorCss;
  g.shadowBlur = 18;
  roundRect(g, 5, 16, W - 10, H - 32, 34);
  g.fillStyle = 'rgba(5,9,19,0.64)';
  g.fill();
  g.restore();
  g.save();
  g.shadowColor = colorCss;
  g.shadowBlur = 12;
  roundRect(g, 5, 16, W - 10, H - 32, 34);
  g.strokeStyle = colorCss;
  g.globalAlpha = 0.78;
  g.lineWidth = 3.5;
  g.stroke();
  g.restore();

  // player-coloured 4-point star bullet
  g.save();
  g.shadowColor = colorCss;
  g.shadowBlur = 12;
  starPath(g, padL + starR, H / 2, starR, starR * 0.32, 4);
  g.fillStyle = colorCss;
  g.fill();
  g.restore();

  // text: dark outline -> player-tinted fill, with a light glow pass
  g.save();
  g.font = `700 ${fontSize}px ${FONT_STACK}`;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.miterLimit = 2;

  g.shadowColor = colorCss;
  g.shadowBlur = 16;
  g.strokeStyle = dark;
  g.lineWidth = 9;
  g.strokeText(name, textX, H / 2 + 3);

  g.shadowBlur = 8;
  g.fillStyle = light;
  g.fillText(name, textX, H / 2 + 3);

  g.shadowBlur = 0;
  g.fillStyle = light;
  g.fillText(name, textX, H / 2 + 3);
  g.restore();

  const texture = finishTexture(THREE, canvas, 'ghostName:' + name);
  return { texture, aspect: W / H };
}

/* ------------------------------------------------------------------ */
/* emote icon textures (6 shared white masks, tinted per player)       */
/* ------------------------------------------------------------------ */

function paintGlyph(g, buildPath, { fill = true, strokeWidth = 9, shadowBlur = 12 } = {}) {
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';
  buildPath();
  g.shadowColor = 'rgba(255,255,255,0.95)';
  g.shadowBlur = shadowBlur;
  g.strokeStyle = 'rgba(6,10,20,0.96)';
  g.lineWidth = strokeWidth + 7;
  g.stroke();
  if (fill) {
    g.fillStyle = '#ffffff';
    g.fill();
  }
  g.shadowBlur = shadowBlur * 0.6;
  g.strokeStyle = '#ffffff';
  g.lineWidth = strokeWidth;
  g.stroke();
  if (fill) {
    g.shadowBlur = 0;
    g.fillStyle = '#ffffff';
    g.fill();
  }
  g.restore();
}

function drawEmote(g, id) {
  const S = 192;
  const c = S / 2;

  // dark badge + white rim (material tint turns white into the player colour)
  g.save();
  g.shadowColor = 'rgba(255,255,255,0.95)';
  g.shadowBlur = 22;
  g.beginPath();
  g.arc(c, c, 78, 0, Math.PI * 2);
  g.fillStyle = 'rgba(6,10,20,0.82)';
  g.fill();
  g.restore();
  g.save();
  g.shadowColor = 'rgba(255,255,255,0.95)';
  g.shadowBlur = 16;
  g.beginPath();
  g.arc(c, c, 78, 0, Math.PI * 2);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 9;
  g.stroke();
  g.restore();

  if (id === 'love') {
    paintGlyph(g, () => {
      g.beginPath();
      g.moveTo(96, 142);
      g.bezierCurveTo(46, 108, 36, 82, 55, 63);
      g.bezierCurveTo(72, 46, 90, 55, 96, 74);
      g.bezierCurveTo(102, 55, 120, 46, 137, 63);
      g.bezierCurveTo(156, 82, 146, 108, 96, 142);
      g.closePath();
    }, { strokeWidth: 8 });
  } else if (id === 'boost') {
    paintGlyph(g, () => {
      g.beginPath();
      g.moveTo(110, 42);
      g.lineTo(66, 104);
      g.lineTo(91, 104);
      g.lineTo(80, 150);
      g.lineTo(127, 84);
      g.lineTo(101, 84);
      g.closePath();
    }, { strokeWidth: 8 });
  } else if (id === 'nice') {
    paintGlyph(g, () => starPath(g, 94, 96, 48, 13, 4), { strokeWidth: 8 });
    paintGlyph(g, () => starPath(g, 142, 56, 17, 4.8, 4), { strokeWidth: 6, shadowBlur: 8 });
    paintGlyph(g, () => starPath(g, 52, 138, 14, 4, 4), { strokeWidth: 6, shadowBlur: 8 });
  } else if (id === 'go') {
    paintGlyph(g, () => {
      g.beginPath();
      g.moveTo(54, 60);
      g.lineTo(86, 96);
      g.lineTo(54, 132);
      g.moveTo(94, 60);
      g.lineTo(126, 96);
      g.lineTo(94, 132);
    }, { fill: false, strokeWidth: 15, shadowBlur: 10 });
  } else if (id === 'wait') {
    paintGlyph(g, () => {
      g.beginPath();
      g.moveTo(63, 54);
      g.lineTo(129, 54);
      g.lineTo(96, 95);
      g.closePath();
      g.moveTo(96, 99);
      g.lineTo(129, 138);
      g.lineTo(63, 138);
      g.closePath();
    }, { strokeWidth: 8 });
    paintGlyph(g, () => {
      g.beginPath();
      g.moveTo(58, 50);
      g.lineTo(134, 50);
      g.moveTo(58, 142);
      g.lineTo(134, 142);
    }, { fill: false, strokeWidth: 9, shadowBlur: 6 });
  } else {
    // 'help' (and unknown fallback): bold question mark
    g.save();
    g.font = '900 126px "Segoe UI", "Arial Rounded MT Bold", "Microsoft YaHei", Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.shadowColor = 'rgba(255,255,255,0.95)';
    g.shadowBlur = 14;
    g.strokeStyle = 'rgba(6,10,20,0.96)';
    g.lineWidth = 18;
    g.strokeText('?', 96, 102);
    g.shadowBlur = 8;
    g.fillStyle = '#ffffff';
    g.fillText('?', 96, 102);
    g.shadowBlur = 0;
    g.fillText('?', 96, 102);
    g.restore();
  }
}

export function createEmoteTextures(THREE) {
  const out = {};
  for (const id of EMOTE_IDS) {
    const c = makeCanvas(192, 192);
    const g = c.getContext('2d');
    drawEmote(g, id);
    out[id] = finishTexture(THREE, c, 'ghostEmote:' + id);
  }
  return out;
}

export default {
  GHOST_PALETTE,
  EMOTE_IDS,
  hashString,
  sanitizeName,
  parsePlayerColor,
  createGlowTexture,
  createNameTexture,
  createEmoteTextures
};
