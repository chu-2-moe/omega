#!/usr/bin/env node
/**
 * OMEGA 匿名协同联机本地端到端验证（需先启动 `wrangler dev`）。
 *
 * 用法（在 worker/ 目录下）：
 *   npm run dev -- --ip 127.0.0.1 --port 8791 --inspector-port 0
 *   npm run test:e2e -- http://127.0.0.1:8791
 *
 * 需要 Node 22+（使用内置全局 WebSocket）；不依赖第三方库。
 *
 * 使用 Node 22 全局 WebSocket 连接真实 Durable Object，覆盖：
 * health / 400 / 426 / 403 / 同源 101 / hello+welcome+join / 重名 / ride 夹取且不回发 /
 * event+stats+共鸣升级 / emote 白名单+限频 / leave / 空房重置 stats / 8 人满员 409。
 */
import http from 'node:http';
import { randomBytes } from 'node:crypto';

const BASE = (process.argv[2] || 'http://127.0.0.1:8791').replace(/\/$/, '');
const WS_BASE = BASE.replace(/^http/, 'ws');
const HOST = new URL(BASE).hostname;
const PORT = Number(new URL(BASE).port || 80);

const results = [];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function check(condition, message, detail) {
  if (condition) {
    results.push({ ok: true, message });
    console.log(`  PASS  ${message}`);
    return;
  }
  results.push({ ok: false, message });
  console.error(`  FAIL  ${message}${detail === undefined ? '' : `\n        ${JSON.stringify(detail)}`}`);
}

function equal(actual, expected, message) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  check(a === b, message, a === b ? undefined : { actual, expected });
}

/** 仅用于观测性结论（如本地是否真的发生 Hibernation），不计入失败。 */
function softCheck(condition, message, detail) {
  if (condition) {
    results.push({ ok: true, message });
    console.log(`  PASS  ${message}`);
  } else {
    console.log(`  INFO  ${message}${detail === undefined ? '' : ` (${JSON.stringify(detail)})`}`);
  }
}

function wsKey() {
  return randomBytes(16).toString('base64');
}

/** 原始 HTTP 请求；支持 Upgrade 请求并区分 101(upgrade) 与普通响应。 */
function rawRequest(path, { headers = {}, method = 'GET', body = undefined } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: HOST, port: PORT, path, method, headers }, (res) => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { text += chunk; });
      res.on('end', () => {
        let json;
        try { json = JSON.parse(text); } catch {}
        resolve({ status: res.statusCode, headers: res.headers, text, json });
      });
    });
    req.on('upgrade', (res, socket) => {
      socket.destroy();
      resolve({ status: res.statusCode, headers: res.headers, text: '', json: undefined });
    });
    req.on('error', reject);
    if (body !== undefined) req.write(body);
    req.end();
  });
}

function upgradeHeaders(origin) {
  const headers = {
    Connection: 'Upgrade',
    Upgrade: 'websocket',
    'Sec-WebSocket-Version': '13',
    'Sec-WebSocket-Key': wsKey(),
  };
  if (origin) headers.Origin = origin;
  return headers;
}

/** 带游标的消息客户端：waitFor 从上次消费位置向后查找，避免漏消息。 */
class Client {
  constructor(label) {
    this.label = label;
    this.messages = [];
    this.cursor = 0;
    this.waiters = [];
    this.ws = undefined;
    this.closeInfo = undefined;
  }

  connect(url) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      this.ws = ws;
      let opened = false;
      ws.addEventListener('open', () => {
        opened = true;
        resolve(this);
      });
      ws.addEventListener('message', (event) => {
        let message;
        try { message = JSON.parse(String(event.data)); } catch { message = { raw: event.data }; }
        this.messages.push(message);
        this.flush();
      });
      ws.addEventListener('close', (event) => {
        this.closeInfo = { code: event.code, reason: event.reason };
        if (!opened) reject(new Error(`${this.label}: WebSocket closed before open (${event.code})`));
        this.flush();
      });
      ws.addEventListener('error', () => {
        if (!opened) reject(new Error(`${this.label}: WebSocket connection error`));
      });
    });
  }

  flush() {
    for (const waiter of [...this.waiters]) waiter();
  }

  send(payload) {
    this.ws.send(JSON.stringify(payload));
  }

  close() {
    this.ws.close();
  }

  waitFor(predicate, label = 'message', timeoutMs = 5000) {
    return new Promise((resolve, reject) => {
      const attempt = () => {
        for (let index = this.cursor; index < this.messages.length; index++) {
          const message = this.messages[index];
          if (predicate(message)) {
            this.cursor = index + 1;
            cleanup();
            resolve(message);
            return true;
          }
        }
        return false;
      };
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error(`${this.label}: timeout waiting for ${label}; got ${JSON.stringify(this.messages.slice(this.cursor))}`));
      }, timeoutMs);
      const waiter = () => { attempt(); };
      const cleanup = () => {
        clearTimeout(timer);
        const index = this.waiters.indexOf(waiter);
        if (index >= 0) this.waiters.splice(index, 1);
      };
      if (attempt()) return;
      this.waiters.push(waiter);
    });
  }
}

function roomUrl(code) {
  return `${WS_BASE}/api/omega/room/${code}/ws`;
}

async function main() {
  console.log(`\nOMEGA coop E2E against ${BASE}`);

  // ---------------------------------------------------------------- 1. health
  console.log('\n[1] /api/health');
  const health = await rawRequest('/api/health');
  check(health.status === 200, 'health 200');
  equal(
    {
      status: health.json?.status,
      service: health.json?.service,
      game: health.json?.game,
      multiplayer: health.json?.multiplayer,
      coop: health.json?.coop,
      version: health.json?.version,
    },
    {
      status: 'ok',
      service: 'play-linyucion',
      game: 'omega',
      multiplayer: 'durable-objects',
      coop: 'omega-rooms',
      version: 'omega-1.0',
    },
    'health 字段包含 coop 且保留旧字段',
  );

  // ---------------------------------------------------------------- 2. HTTP 边界
  console.log('\n[2] 路由边界（400 / 426 / 403 / 同源 101）');
  const badCode = await rawRequest('/api/omega/room/abc/ws', { headers: upgradeHeaders('http://127.0.0.1:8791') });
  check(badCode.status === 400, '非法 code → 400', badCode);
  const tooLong = await rawRequest('/api/omega/room/ABCD12345/ws', { headers: upgradeHeaders('http://127.0.0.1:8791') });
  check(tooLong.status === 400, '9 位 code → 400', tooLong);
  const noUpgrade = await rawRequest('/api/omega/room/NEG1/ws');
  check(noUpgrade.status === 426, '缺 Upgrade → 426', noUpgrade);
  const evil = await rawRequest('/api/omega/room/NEG1/ws', { headers: upgradeHeaders('https://evil.example.com') });
  check(evil.status === 403, '跨站 Origin → 403', evil);
  const sameOrigin = await rawRequest('/api/omega/room/NEG1/ws', { headers: upgradeHeaders('http://127.0.0.1:8791') });
  check(sameOrigin.status === 101, '同源 Origin → 101 升级', sameOrigin);
  await sleep(150);

  // ---------------------------------------------------------------- 3. 双客户端主流程
  console.log('\n[3] 双客户端 hello/welcome/join/ride/event/emote/leave');
  const code = `E2E${randomBytes(2).toString('hex').toUpperCase()}`;
  console.log(`  room code: ${code}`);
  const url = roomUrl(code);

  const c1 = new Client('c1');
  await c1.connect(url);
  await sleep(120);
  check(c1.messages.length === 0, '未 hello 前不收到任何消息');

  c1.send({ t: 'hello', name: '测试甲', char: 'DeepSeek' });
  const w1 = await c1.waitFor((m) => m.t === 'welcome', 'c1 welcome');
  check(w1.code === code, 'welcome.code 回显房间号', w1.code);
  check(w1.max === 8, 'welcome.max = 8');
  check(w1.you.name === '测试甲', '自定义名字保留', w1.you.name);
  check(w1.you.char === 'deepseek', 'char 归一化小写', w1.you.char);
  check(typeof w1.you.id === 'string' && w1.you.id.length >= 6, '随机 id', w1.you.id);
  check(w1.you.slot === 0 && w1.you.color === '#8fffe0', 'slot 0 / palette[0]', w1.you);
  equal(w1.stats, { gates: 0, orbs: 0, resonance: 0, level: 1 }, '初始 stats = {gates:0,orbs:0,resonance:0,level:1}');
  check(w1.players.length === 1 && w1.players[0].id === w1.you.id, 'welcome.players 含自己');

  const c2 = new Client('c2');
  await c2.connect(url);
  c2.send({ t: 'hello', name: '测试甲' });
  const w2 = await c2.waitFor((m) => m.t === 'welcome', 'c2 welcome');
  check(w2.you.name === '测试甲2', '重名去重为 测试甲2', w2.you.name);
  check(w2.you.char === 'tihu', '缺省 char = tihu', w2.you.char);
  check(w2.you.slot === 1 && w2.you.color === '#ffd58a', 'slot 1 / palette[1]', w2.you);
  check(w2.players.length === 2, 'welcome.players 含双方');
  const join = await c1.waitFor((m) => m.t === 'join', 'c1 join');
  equal(join.player, { id: w2.you.id, name: '测试甲2', color: '#ffd58a', slot: 1, char: 'tihu' }, 'join 广播字段');
  check(c2.messages.filter((m) => m.t === 'join').length === 0, 'join 不回发自己');

  // ride：越界夹取 + 未知字段丢弃 + 只广播给他人
  c1.send({
    t: 'ride', s: 99999, lat: -99, speed: 999, lean: 9, boosting: true,
    score: 1e12, combo: 99, lap: 9999, sector: 9, extra: 'evil', id: 'spoof',
  });
  const ride = await c2.waitFor((m) => m.t === 'ride', 'c2 ride');
  equal(
    ride,
    {
      t: 'ride', id: w1.you.id, s: 3200, lat: -4, speed: 60, lean: 0.5,
      boosting: true, score: 9999999, combo: 8, lap: 999, sector: 3,
    },
    'ride 夹取 & 白名单（无 extra/id 伪造）',
  );
  await sleep(120);
  check(!c1.messages.some((m) => m.t === 'ride'), 'ride 不回发 sender');

  // event：gate q=2 → gates+1, resonance+8；stats 广播给所有人（含 sender）
  c2.send({ t: 'event', kind: 'gate', q: 2 });
  const st1 = await c1.waitFor((m) => m.t === 'stats', 'c1 stats');
  const st2 = await c2.waitFor((m) => m.t === 'stats', 'c2 stats');
  equal(st1.stats, { gates: 1, orbs: 0, resonance: 8, level: 1 }, 'gate q=2 → gates 1, resonance 8, level 1');
  equal(st1.evt, { kind: 'gate', q: 2, by: w2.you.id, resonance: false, level: 1 }, 'stats.evt（by=player.id）');
  equal(st2, st1, 'stats 同时广播给 sender');

  // 11 × gate q=2 → resonance 96, gates 12
  for (let i = 0; i < 11; i++) c2.send({ t: 'event', kind: 'gate', q: 2 });
  for (let gates = 2; gates <= 12; gates++) {
    await c1.waitFor((m) => m.t === 'stats' && m.stats.gates === gates, `c1 stats gates=${gates}`);
    await c2.waitFor((m) => m.t === 'stats' && m.stats.gates === gates, `c2 stats gates=${gates}`);
  }
  // gate q=1 → resonance 100 → level 2, resonance 0, evt.resonance=true
  c2.send({ t: 'event', kind: 'gate', q: 1 });
  const levelUp1 = await c1.waitFor((m) => m.t === 'stats' && m.evt.resonance === true, 'c1 levelup');
  const levelUp2 = await c2.waitFor((m) => m.t === 'stats' && m.evt.resonance === true, 'c2 levelup');
  equal(levelUp1.stats, { gates: 13, orbs: 0, resonance: 0, level: 2 }, 'resonance≥100 → level+1, resonance-100');
  equal(levelUp1.evt, { kind: 'gate', q: 1, by: w2.you.id, resonance: true, level: 2 }, 'evt.resonance=true, evt.level=2');
  equal(levelUp2, levelUp1, '升级 stats 广播给 sender');

  // emote：白名单 + 1.2s 限频 + from
  c1.send({ t: 'emote', id: 'go' });
  const emote1 = await c1.waitFor((m) => m.t === 'emote', 'c1 emote');
  const emote2 = await c2.waitFor((m) => m.t === 'emote', 'c2 emote');
  equal(emote1, { t: 'emote', id: 'go', from: { id: w1.you.id, name: '测试甲', color: '#8fffe0' } }, 'emote 广播含 from');
  equal(emote2, emote1, 'emote 也发给 sender');

  const beforeInvalid = { c1: c1.messages.length, c2: c2.messages.length };
  c1.send({ t: 'emote', id: 'dance' });
  await sleep(150);
  check(c1.messages.length === beforeInvalid.c1 && c2.messages.length === beforeInvalid.c2, '非法 emote 被忽略');
  c1.send({ t: 'emote', id: 'love' });
  await sleep(150);
  check(c1.messages.length === beforeInvalid.c1 && c2.messages.length === beforeInvalid.c2, '1.2s 内二次 emote 被限频');

  // c2 离开 → c1 收到 leave；stats 仍保留（c1 在）
  c2.close();
  const leave = await c1.waitFor((m) => m.t === 'leave', 'c1 leave');
  equal(leave, { t: 'leave', id: w2.you.id }, 'leave 广播 {t,id}');

  c1.send({ t: 'event', kind: 'orb' });
  const orbStats = await c1.waitFor((m) => m.t === 'stats' && m.evt.kind === 'orb', 'c1 orb stats');
  equal(orbStats.stats, { gates: 13, orbs: 1, resonance: 1, level: 2 }, '仍有骑手时 stats 保留（orb: orbs+1, resonance+1）');
  equal(orbStats.evt, { kind: 'orb', q: 0, by: w1.you.id, resonance: false, level: 2 }, 'orb evt.q 恒为 0');

  // c1 离开 → 空房重置 stats；新连接看到初始 stats
  c1.close();
  await sleep(400);
  const c3 = new Client('c3');
  await c3.connect(url);
  c3.send({ t: 'hello', name: '回归' });
  const w3 = await c3.waitFor((m) => m.t === 'welcome', 'c3 welcome');
  equal(w3.stats, { gates: 0, orbs: 0, resonance: 0, level: 1 }, '最后一人离开后空房 stats 重置（Lv.1 起）');
  check(w3.players.length === 1 && w3.players[0].name === '回归', '空房重连只看到自己');
  c3.close();
  await sleep(200);

  // ---------------------------------------------------------------- 4. 8 人上限
  console.log('\n[4] 8 人上限与 409 透传');
  const fullCode = `FULL${randomBytes(1).toString('hex').toUpperCase()}`;
  const fullUrl = roomUrl(fullCode);
  const crowd = [];
  for (let i = 0; i < 8; i++) {
    const client = new Client(`f${i + 1}`);
    await client.connect(fullUrl);
    client.send({ t: 'hello', name: `f${i + 1}` });
    const welcome = await client.waitFor((m) => m.t === 'welcome', `f${i + 1} welcome`);
    check(welcome.you.slot === i, `第 ${i + 1} 人 slot=${i}`, welcome.you);
    crowd.push(client);
  }
  const full = await rawRequest(`/api/omega/room/${fullCode}/ws`, { headers: upgradeHeaders(`http://127.0.0.1:${PORT}`) });
  check(full.status === 409, '第 9 个连接 → 409', full);
  equal(full.json, { error: 'Room full', code: 'ROOM_FULL', maxPlayers: 8 }, '409 body 透传 ROOM_FULL');

  crowd[0].close();
  await sleep(350);
  const freed = await rawRequest(`/api/omega/room/${fullCode}/ws`, { headers: upgradeHeaders(`http://127.0.0.1:${PORT}`) });
  check(freed.status === 101, '离开一人后名额释放 → 101', freed);
  for (const client of crowd) {
    try { client.close(); } catch {}
  }
  await sleep(200);

  // ---------------------------------------------------------------- 5. 真实 Hibernation（可选 --hibernate）
  if (process.argv.includes('--hibernate')) {
    console.log('\n[5] 真实 Hibernation：空闲 13s 后既有 socket/attachments/storage 恢复');
    const hCode = `HIB${randomBytes(2).toString('hex').toUpperCase()}`;
    const hUrl = roomUrl(hCode);
    const h1 = new Client('h1');
    await h1.connect(hUrl);
    h1.send({ t: 'hello', name: '休眠甲', char: 'kimi' });
    const hw1 = await h1.waitFor((m) => m.t === 'welcome', 'h1 welcome');

    const h2 = new Client('h2');
    await h2.connect(hUrl);
    h2.send({ t: 'hello', name: '休眠乙', char: 'glm' });
    const hw2 = await h2.waitFor((m) => m.t === 'welcome', 'h2 welcome');
    await h1.waitFor((m) => m.t === 'join', 'h1 join');

    // 休眠前：h2 发一次 ride（仅内存，不持久化）与 gate 事件（持久化到 storage）
    h2.send({ t: 'ride', s: 77, lat: 1.5, speed: 20, lean: 0.1, boosting: false, score: 10, combo: 2, lap: 1, sector: 0 });
    await h1.waitFor((m) => m.t === 'ride' && m.id === hw2.you.id, 'h1 pre-idle ride');
    h1.send({ t: 'event', kind: 'gate', q: 2 });
    await h1.waitFor((m) => m.t === 'stats' && m.stats.gates === 1, 'h1 pre-idle stats');
    await h2.waitFor((m) => m.t === 'stats' && m.stats.gates === 1, 'h2 pre-idle stats');

    console.log('  … 空闲 13s，等待 Durable Object 进入 Hibernation …');
    await sleep(13_000);
    check(h1.closeInfo === undefined && h2.closeInfo === undefined, '空闲 13s 后既有 WebSocket 仍保持连接', {
      h1: h1.closeInfo,
      h2: h2.closeInfo,
    });
    if (h1.closeInfo !== undefined || h2.closeInfo !== undefined) {
      console.log('  INFO  本地运行时的 DO 未保持空闲 WebSocket，跳过后续唤醒检查');
    } else {
      // 唤醒后既有 socket 继续发消息：身份必须来自 attachment
      h1.send({ t: 'ride', s: 88, lat: -1, speed: 25, lean: -0.1, boosting: true, score: 20, combo: 2, lap: 1, sector: 1 });
      const hRide = await h2.waitFor((m) => m.t === 'ride' && m.id === hw1.you.id, 'h2 post-idle ride');
      check(hRide.s === 88 && hRide.lat === -1 && hRide.boosting === true, '唤醒后既有 socket 的 ride 正常中继（身份来自 attachment）', hRide);

      h2.send({ t: 'emote', id: 'help' });
      const hEmote = await h1.waitFor((m) => m.t === 'emote' && m.id === 'help', 'h1 post-idle emote');
      equal(hEmote.from, { id: hw2.you.id, name: '休眠乙', color: hw2.you.color }, '唤醒后 emote.from 来自 attachment');

      // 新玩家加入：welcome 应看到既有 2 人 + 持久化 stats
      const h3 = new Client('h3');
      await h3.connect(hUrl);
      h3.send({ t: 'hello', name: '唤醒丙' });
      const hw3 = await h3.waitFor((m) => m.t === 'welcome', 'h3 welcome');
      equal(hw3.stats, { gates: 1, orbs: 0, resonance: 8, level: 1 }, '唤醒后 stats 从 DO storage 恢复');
      check(hw3.players.length === 3, '唤醒后 welcome.players 含既有 2 人 + 新玩家', hw3.players);
      const restoredH2 = hw3.players.find((player) => player.id === hw2.you.id);
      check(
        restoredH2?.name === '休眠乙' && restoredH2?.char === 'glm' && restoredH2?.color === hw2.you.color,
        '既有玩家 name/char/color 从 attachment 恢复',
        restoredH2,
      );
      softCheck(
        restoredH2 !== undefined && !('s' in restoredH2),
        '旧 ride 状态缺省（说明 DO 实例确实被回收后重建；若 INFO 则本地未触发 Hibernation）',
        restoredH2,
      );

      await h1.waitFor((m) => m.t === 'join' && m.player.id === hw3.you.id, 'h1 join h3');
      h2.send({ t: 'event', kind: 'orb' });
      const postStats = await h3.waitFor((m) => m.t === 'stats' && m.evt.kind === 'orb', 'h3 orb stats');
      equal(postStats.stats, { gates: 1, orbs: 1, resonance: 9, level: 1 }, '唤醒后 event 继续累计 stats');
      equal(postStats.evt, { kind: 'orb', q: 0, by: hw2.you.id, resonance: false, level: 1 }, '唤醒后 evt.by 仍为原 player.id');

      h1.close();
      h2.close();
      h3.close();
      await sleep(400);
    }
  }

  // ---------------------------------------------------------------- summary
  const failed = results.filter((result) => !result.ok);
  console.log(`\n${failed.length === 0 ? 'ALL PASS' : 'FAILED'}: ${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length > 0) {
    for (const failure of failed) console.error(`  - ${failure.message}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error('\nE2E crashed:', error);
  process.exitCode = 1;
});
