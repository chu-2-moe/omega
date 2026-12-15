import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import app from './index.js';

function createImmutableJsonResponse(body: unknown, status = 200): Response {
  const res = Response.json(body, { status });
  const rawHeaders = res.headers;
  Object.defineProperty(rawHeaders, 'set', {
    value: () => {
      throw new TypeError("Can't modify immutable headers");
    },
  });
  Object.defineProperty(rawHeaders, 'append', {
    value: () => {
      throw new TypeError("Can't modify immutable headers");
    },
  });
  return res;
}

const stub = {
  fetch: vi.fn(() => Promise.resolve(createImmutableJsonResponse({ ok: true }))),
};

const omegaStub = {
  fetch: vi.fn(
    (_input: RequestInfo | URL, _init?: RequestInit): Promise<Response> =>
      Promise.resolve(createImmutableJsonResponse({ ok: true })),
  ),
};
const omegaIdFromName = vi.fn((name: string) => ({ name }));
const omegaRoomsGet = vi.fn((_id: unknown) => omegaStub);

const assetsFetch = vi.fn((input: RequestInfo | URL) => {
  const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url);
  // 模拟真实 Cloudflare Workers Static Assets (html_handling = "auto-trailing-slash")：
  // 请求 /index.html 返回 307 Location: / 空响应体；/ 返回 OMEGA 单文件首页
  if (url.pathname === '/index.html') {
    return Promise.resolve(new Response(null, { status: 307, headers: { Location: '/' } }));
  }
  if (url.pathname === '/') {
    return Promise.resolve(
      new Response('<!doctype html><html><body>OMEGA_VOID_RIDER_HOMEPAGE</body></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      }),
    );
  }
  return Promise.resolve(new Response('Not Found', { status: 404 }));
});

const env = {
  ROOMS: {
    idFromName: (name: string) => ({ name }),
    get: () => stub,
  },
  OMEGA_ROOMS: {
    idFromName: omegaIdFromName,
    get: omegaRoomsGet,
  },
  ASSETS: {
    fetch: assetsFetch,
  },
} as never;

const VALID_HEX_AUTH = 'Bearer deadbeef0123456789abcdef0123456789abcdef01234567';

describe('jimao-play worker', () => {
  beforeEach(() => {
    stub.fetch.mockClear();
    omegaStub.fetch.mockClear();
    omegaStub.fetch.mockImplementation(() => Promise.resolve(createImmutableJsonResponse({ ok: true })));
    omegaIdFromName.mockClear();
    omegaRoomsGet.mockClear();
    assetsFetch.mockClear();
  });

  it('返回健康状态（含 OMEGA 联机 coop 字段）', async () => {
    const response = await app.request('/api/health', {}, env);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: 'ok',
      service: 'play-linyucion',
      game: 'omega',
      multiplayer: 'durable-objects',
      coop: 'omega-rooms',
      version: 'omega-1.0',
    });
  });

  it('OMEGA 联机路由：非法 code 400、缺 Upgrade 426、跨站 Origin 403 且不唤醒 DO', async () => {
    const base = 'https://play.linyucion.com/api/omega/room';
    for (const bad of ['abc', 'ABCD12345', 'AB-CD', 'AB%20CD']) {
      const response = await app.request(
        `${base}/${bad}/ws`,
        { headers: { Upgrade: 'websocket', Origin: 'https://play.linyucion.com' } },
        env,
      );
      expect(response.status, `code ${bad}`).toBe(400);
    }

    const noUpgrade = await app.request(
      `${base}/ABCD/ws`,
      { headers: { Origin: 'https://play.linyucion.com' } },
      env,
    );
    expect(noUpgrade.status).toBe(426);

    const evilOrigin = await app.request(
      `${base}/ABCD/ws`,
      { headers: { Upgrade: 'websocket', Origin: 'https://evil.example.com' } },
      env,
    );
    expect(evilOrigin.status).toBe(403);
    expect(await evilOrigin.json()).toMatchObject({ error: 'Forbidden WebSocket origin' });

    // 非法 code / 缺 Upgrade / 跨站 Origin 都不得唤醒 OMEGA DO
    expect(omegaIdFromName).not.toHaveBeenCalled();
    expect(omegaRoomsGet).not.toHaveBeenCalled();
    expect(omegaStub.fetch).not.toHaveBeenCalled();
  });

  it('OMEGA 联机路由：同源/局域网放行并转发到 OMEGA_ROOMS（omega:CODE），409 原样透传', async () => {
    const sameOrigin = await app.request(
      'https://play.linyucion.com/api/omega/room/abcd/ws',
      { headers: { Upgrade: 'websocket', Origin: 'https://play.linyucion.com' } },
      env,
    );
    expect(sameOrigin.status).toBe(200);
    expect(omegaIdFromName).toHaveBeenCalledWith('omega:ABCD');
    expect(omegaRoomsGet).toHaveBeenCalledTimes(1);
    expect(omegaStub.fetch).toHaveBeenCalledTimes(1);
    const [target, init] = omegaStub.fetch.mock.calls[0]!;
    expect(target).toBe('https://omega.internal/ws?code=ABCD');
    expect(new Headers(init?.headers).get('Upgrade')).toBe('websocket');

    // 满员 409：响应（状态码 + body）原样返回
    omegaStub.fetch.mockResolvedValueOnce(
      createImmutableJsonResponse({ error: 'Room full', code: 'ROOM_FULL', maxPlayers: 8 }, 409),
    );
    const full = await app.request(
      'https://play.linyucion.com/api/omega/room/ABCD/ws',
      { headers: { Upgrade: 'websocket', Origin: 'https://play.linyucion.com' } },
      env,
    );
    expect(full.status).toBe(409);
    expect(await full.json()).toEqual({ error: 'Room full', code: 'ROOM_FULL', maxPlayers: 8 });

    // 局域网 dev:lan 放行；缺 Origin 亦放行（非浏览器客户端）
    omegaStub.fetch.mockClear();
    omegaIdFromName.mockClear();
    const lan = await app.request(
      'http://192.168.1.50:8790/api/omega/room/ROOM99/ws',
      { headers: { Upgrade: 'websocket', Origin: 'http://192.168.1.120:5173' } },
      env,
    );
    expect(lan.status).toBe(200);
    expect(omegaIdFromName).toHaveBeenCalledWith('omega:ROOM99');

    const noOrigin = await app.request(
      'https://play.linyucion.com/api/omega/room/ROOM99/ws',
      { headers: { Upgrade: 'websocket' } },
      env,
    );
    expect(noOrigin.status).toBe(200);
    expect(omegaStub.fetch).toHaveBeenCalledTimes(2);
  });

  it('要求 WebSocket Upgrade 并拦截跨站恶意第三方 Origin（放行同源与局域网）', async () => {
    const missingUpgrade = await app.request('/api/room/ABCD/ws', {}, env);
    expect(missingUpgrade.status).toBe(426);

    // 第三方公网恶意站点跨站连接 QUICK 房 -> 403 且不唤醒 DO
    const evilOrigin = await app.request(
      'https://play.linyucion.com/api/room/QUICK/ws',
      { headers: { Upgrade: 'websocket', Origin: 'https://evil.example.com' } },
      env,
    );
    expect(evilOrigin.status).toBe(403);
    expect(stub.fetch).not.toHaveBeenCalled();

    // 同源连接 -> 放行
    const sameOrigin = await app.request(
      'https://play.linyucion.com/api/room/QUICK/ws',
      { headers: { Upgrade: 'websocket', Origin: 'https://play.linyucion.com' } },
      env,
    );
    expect(sameOrigin.status).toBe(200);
    expect(stub.fetch).toHaveBeenCalledTimes(1);

    // 局域网 dev:lan 连接 -> 放行
    const lanOrigin = await app.request(
      'http://192.168.1.50:8790/api/room/ABCD/ws',
      { headers: { Upgrade: 'websocket', Origin: 'http://192.168.1.120:5173' } },
      env,
    );
    expect(lanOrigin.status).toBe(200);
    expect(stub.fetch).toHaveBeenCalledTimes(2);
  });

  it('无 Bearer Token 或非十六进制 Token 请求 /api/room/ROOM01/ai 直接在 Worker 层 401 拦截不唤醒 DO', async () => {
    const getNoAuth = await app.request('/api/room/ROOM01/ai', {}, env);
    expect(getNoAuth.status).toBe(401);
    expect(getNoAuth.headers.get('Access-Control-Allow-Origin')).toBe('*');

    const postNoAuth = await app.request(
      '/api/room/ROOM01/ai',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: 'god on' }),
      },
      env,
    );
    expect(postNoAuth.status).toBe(401);

    const badFormatAuth = await app.request(
      '/api/room/ROOM01/ai',
      { headers: { Authorization: 'Bearer not-a-hex-key!' } },
      env,
    );
    expect(badFormatAuth.status).toBe(401);
    expect(stub.fetch).not.toHaveBeenCalled();
  });

  it('拒绝非法 AI 命令结构且不唤醒 DO', async () => {
    const response = await app.request(
      '/api/room/ABCD/ai',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: VALID_HEX_AUTH },
        body: JSON.stringify({ command: 123 }),
      },
      env,
    );
    expect(response.status).toBe(400);
    expect(stub.fetch).not.toHaveBeenCalled();
  });

  it('将合法 AI 请求转交房间并安全克隆只读 Response.headers 注入 CORS', async () => {
    const response = await app.request(
      '/api/room/abcd/ai',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: VALID_HEX_AUTH },
        body: JSON.stringify({ command: 'god on' }),
      },
      env,
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(stub.fetch).toHaveBeenCalledOnce();
  });

  it('统一 onError 处理器脱敏返回 500 JSON', async () => {
    stub.fetch.mockRejectedValueOnce(new Error('DO internal boom'));
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const response = await app.request(
        '/api/room/ABCD/ai',
        { headers: { Authorization: VALID_HEX_AUTH } },
        env,
      );
      expect(response.status).toBe(500);
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
      expect(await response.json()).toEqual({ error: 'Internal Server Error' });
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('ASSETS 返回 307 Location: / 时，/download 与 /download/omega 自动内部跟进并返回 OMEGA 单文件附件', async () => {
    const homeRes = await app.request('https://play.linyucion.com/download', {}, env);
    expect(homeRes.status).toBe(200);
    expect(homeRes.headers.get('Content-Disposition')).toContain('attachment');
    expect(homeRes.headers.get('Content-Disposition')).toContain('OMEGA');
    expect(homeRes.headers.get('Location')).toBeNull();
    const homeHtml = await homeRes.text();
    expect(homeHtml).toContain('OMEGA_VOID_RIDER_HOMEPAGE');
    expect(assetsFetch).toHaveBeenCalledTimes(2);

    assetsFetch.mockClear();
    const omegaRes = await app.request('https://play.linyucion.com/download/omega', {}, env);
    expect(omegaRes.status).toBe(200);
    expect(omegaRes.headers.get('Content-Disposition')).toContain('OMEGA');
    expect(omegaRes.headers.get('Location')).toBeNull();
    const omegaHtml = await omegaRes.text();
    expect(omegaHtml).toContain('OMEGA_VOID_RIDER_HOMEPAGE');
    expect(assetsFetch).toHaveBeenCalledTimes(2);
  });

  it('SALTLINE 已下架：/download/v1、/saltline/ 等旧入口不再提供游戏', async () => {
    const v1Res = await app.request('https://play.linyucion.com/download/v1', {}, env);
    expect(v1Res.status).toBe(404);
    const saltlineRes = await app.request('https://play.linyucion.com/saltline/', {}, env);
    expect(saltlineRes.status).toBe(404);
  });

  it('/omega 与 /omega/ 重定向到 OMEGA 首页', async () => {
    for (const path of ['/omega', '/omega/']) {
      const res = await app.request(`https://play.linyucion.com${path}`, {}, env);
      expect(res.status).toBe(302);
      expect(res.headers.get('Location')).toBe('/');
    }
  });

  it('OMEGA 单文件首页：零外部 script/link/img、内嵌 Act I + WASM + RUST/WASM 标记，经典脚本语法合法', () => {
    const htmlPath = resolve(import.meta.dirname, '../public/index.html');
    const html = readFileSync(htmlPath, 'utf8');

    expect(html).toContain('OMEGA · 虚空骑迹');
    expect(html).toContain('__OMEGA_WASM_B64__');
    expect(html).toContain('RUST/WASM');

    // v2.0 (72e6a97c) embedded Act I as plain base64 + WebAssembly; v2.1 embeds
    // Act I + the engine as gzip+base64 and boots them through DecompressionStream.
    // Keep accepting both layouts so either historical or current builds can ship here.
    const legacyLayout = html.includes('__ACT1_HTML_B64__');
    const gzipLayout = html.includes('window.__OMEGA_GZ__') && html.includes('window.__OMEGA_ACT1_HTML__');
    expect(legacyLayout || gzipLayout, 'expected v2.0 legacy base64 or v2.1 gzip boot layout').toBe(true);
    if (legacyLayout) {
      expect(html).toContain('WebAssembly');
    } else {
      expect(html).toContain('DecompressionStream');
      expect(html).not.toContain('__OMEGA_JS_GZ_B64__');
      expect(html).not.toContain('__OMEGA_ACT1_GZ_B64__');
    }

    expect(html).not.toMatch(/<script[^>]+\bsrc=/i);
    expect(html).not.toMatch(/<link[^>]+\bhref=/i);
    expect(html).not.toMatch(/<img[^>]+\bsrc=/i);

    // 提取非 module 内联脚本校验 JS 语法 0 错误
    const scriptRegex = /<script(?![^>]*type=["']module["'])[^>]*>([\s\S]*?)<\/script>/gi;
    let match: RegExpExecArray | null;
    let checkedScripts = 0;
    while ((match = scriptRegex.exec(html)) !== null) {
      const code = match[1]?.trim();
      if (!code) continue;
      expect(() => new vm.Script(code)).not.toThrow();
      checkedScripts++;
    }
    expect(checkedScripts).toBeGreaterThanOrEqual(1);
  });
});
