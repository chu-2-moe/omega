/* OMEGA / 虚空骑迹 — anonymous co-op transport (WebSocket client).
 * Protocol contract: apps/jimao-play/Omega-COOP.md
 * Transport only: main.js owns room state, ghosts and UI. */

export const COOP_EMOTES = {
  go: '往前骑！',
  nice: '漂亮！',
  wait: '等等我～',
  boost: '星爆！',
  love: '❤ 星海同骑',
  help: '救救孩子'
};
export const COOP_COLORS = ['#8fffe0', '#ffd58a', '#ff8b6b', '#b79bff', '#ff8fc4', '#7ad4ff', '#ffe9b0', '#d6c2ff'];

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const NAME_SUFFIX = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normOmegaCode(raw) {
  return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}
export function validOmegaCode(code) {
  return /^[A-Z0-9]{4,8}$/.test(code);
}
export function suggestOmegaCode() {
  let s = '';
  for (let i = 0; i < 4; i++) s += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  return s;
}
export function randomStarName() {
  return '星旅-' + NAME_SUFFIX[Math.floor(Math.random() * NAME_SUFFIX.length)] + NAME_SUFFIX[Math.floor(Math.random() * NAME_SUFFIX.length)];
}
export function sanitizeStarName(raw) {
  let s = String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f<>`"'\\]/g, '').trim();
  s = Array.from(s).slice(0, 12).join('');
  return s || randomStarName();
}
export function loadStarName() {
  try {
    const v = sessionStorage.getItem('omega_star_name_v1');
    if (v) return sanitizeStarName(v);
  } catch (e) {}
  const n = randomStarName();
  try { sessionStorage.setItem('omega_star_name_v1', n); } catch (e) {}
  return n;
}
export function saveStarName(name) {
  const n = sanitizeStarName(name);
  try { sessionStorage.setItem('omega_star_name_v1', n); } catch (e) {}
  return n;
}

export function createOmegaNet(handlers) {
  const h = handlers || {};
  let ws = null;
  let desired = null;
  let name = null;
  let char = 'tihu';
  let opened = false;
  let manual = true;
  let attempts = 0;
  let fatal = false;
  let retryTimer = 0;
  let lastError = null;
  let status = 'idle';

  const online = () => {
    try { return location.protocol === 'http:' || location.protocol === 'https:'; } catch (e) { return false; }
  };
  function setStatus(s, extra) {
    status = s;
    if (h.onStatus) { try { h.onStatus(Object.assign({ status: s }, extra || {})); } catch (e) {} }
  }
  function emit(name, ...args) {
    if (h[name]) { try { h[name](...args); } catch (e) {} }
  }
  function wsUrl(code) {
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    return proto + '//' + location.host + '/api/omega/room/' + encodeURIComponent(code) + '/ws';
  }
  function sendRaw(obj) {
    if (!ws || ws.readyState !== 1 || !opened) return false;
    try { ws.send(JSON.stringify(obj)); return true; } catch (e) { return false; }
  }
  function cleanupSocket() {
    if (!ws) return;
    try { ws.onopen = null; ws.onmessage = null; ws.onerror = null; ws.onclose = null; } catch (e) {}
    try { ws.close(); } catch (e) {}
    ws = null;
    opened = false;
  }
  function open() {
    if (!online() || !desired) return;
    clearTimeout(retryTimer);
    cleanupSocket();
    let sock;
    try { sock = new WebSocket(wsUrl(desired)); } catch (e) {
      fatal = true; lastError = '无法创建 WebSocket 连接';
      setStatus('error', { message: lastError });
      emit('onError', { t: 'error', code: 'WS_CREATE', message: lastError });
      return;
    }
    ws = sock;
    sock.onopen = () => {
      if (ws !== sock) return;
      try { sock.send(JSON.stringify({ t: 'hello', name: name || randomStarName(), char })); } catch (e) {}
      setStatus('joining', { code: desired });
    };
    sock.onmessage = (ev) => {
      if (ws !== sock) return;
      let msg;
      try { msg = JSON.parse(ev.data); } catch (e) { return; }
      if (!msg || typeof msg !== 'object') return;
      switch (msg.t) {
        case 'welcome':
          opened = true; attempts = 0; fatal = false; lastError = null;
          setStatus('connected', { code: msg.code || desired });
          emit('onWelcome', msg);
          break;
        case 'join': emit('onJoin', msg.player); break;
        case 'leave': emit('onLeave', msg.id); break;
        case 'ride': emit('onRide', msg); break;
        case 'stats': emit('onStats', msg.stats, msg.evt); break;
        case 'emote': emit('onEmote', msg); break;
        case 'error':
          fatal = true;
          lastError = String(msg.message || msg.code || '房间错误');
          emit('onError', msg);
          break;
        default: break;
      }
    };
    sock.onerror = () => {};
    sock.onclose = () => {
      if (ws !== sock) return;
      const wasOpen = opened;
      ws = null; opened = false;
      if (manual || !desired) {
        setStatus('idle');
        emit('onClose', { manual: true });
        return;
      }
      if (fatal) {
        setStatus('error', { message: lastError || '房间不可用' });
        emit('onClose', { fatal: true });
        return;
      }
      attempts++;
      const max = wasOpen ? 5 : 2;
      if (attempts <= max) {
        setStatus('reconnecting', { attempt: attempts, code: desired });
        const wait = wasOpen ? Math.min(6000, 900 * attempts) : 700 * attempts;
        retryTimer = setTimeout(open, wait);
        emit('onClose', { reconnecting: true, attempt: attempts });
      } else {
        setStatus('error', { message: '连接中断：房间可能已关闭或网络异常' });
        emit('onClose', { fatal: true, exhausted: true });
      }
    };
  }
  function connect(code, nm, charId) {
    const c = normOmegaCode(code);
    if (!validOmegaCode(c)) {
      emit('onError', { t: 'error', code: 'BAD_CODE', message: '房间码需为 4–8 位字母或数字' });
      return false;
    }
    if (!online()) {
      emit('onError', { t: 'error', code: 'OFFLINE', message: '联机仅支持在 https://play.linyucion.com 打开' });
      return false;
    }
    manual = false; desired = c; name = sanitizeStarName(nm); char = String(charId || 'tihu').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 16) || 'tihu'; attempts = 0; fatal = false; lastError = null;
    clearTimeout(retryTimer);
    cleanupSocket();
    setStatus('connecting', { code: c });
    open();
    return true;
  }
  function leave() {
    manual = true; desired = null; attempts = 0; fatal = false;
    clearTimeout(retryTimer);
    cleanupSocket();
    setStatus('idle');
    emit('onClose', { manual: true });
  }
  /** Test hook: abruptly drop the socket without marking it as a manual leave.
   * The normal close path then exercises reconnect/backoff. */
  function drop() {
    if (!ws) return false;
    try { ws.close(); } catch (e) {}
    return true;
  }
  return {
    online,
    connect,
    leave,
    send: sendRaw,
    sendRide(r) { return sendRaw(Object.assign({ t: 'ride' }, r)); },
    sendEvent(kind, q) { return sendRaw({ t: 'event', kind, q }); },
    sendEmote(id) { return sendRaw({ t: 'emote', id }); },
    drop,
    get status() { return status; },
    get code() { return desired; },
    get name() { return name; },
    get connected() { return !!ws && opened; }
  };
}

export default createOmegaNet;
