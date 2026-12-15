import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { normalizeRoomCode } from './protocol.js';
import { normalizeOmegaCode, omegaRoomObjectName } from './omega-protocol.js';

export { AnonymousRoom } from './room.js';
export { OmegaRoom } from './omega-room.js';

interface Env {
  ROOMS: DurableObjectNamespace;
  OMEGA_ROOMS: DurableObjectNamespace;
  ASSETS: Fetcher;
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

const REDIRECT_STATUSES = new Set([301, 302, 307, 308]);

function extractBearerHexToken(authorization: string | undefined): string | null {
  if (!authorization) return null;
  const match = /^Bearer\s+([0-9a-fA-F]{1,128})$/.exec(authorization.trim());
  return match ? match[1].toLowerCase() : null;
}

function isLocalOrPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host === '::1' ||
    host === '0.0.0.0'
  ) {
    return true;
  }
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!ipv4) return false;
  const octets = ipv4.slice(1).map(Number);
  if (octets.some(octet => octet < 0 || octet > 255)) return false;
  const [a, b] = octets;
  return (
    a === 127 ||
    a === 10 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  );
}

function isAllowedWebSocketOrigin(originHeader: string | undefined, requestUrl: string): boolean {
  if (!originHeader) return true;
  let originUrl: URL;
  let reqUrl: URL;
  try {
    originUrl = new URL(originHeader);
    reqUrl = new URL(requestUrl);
  } catch {
    return false;
  }
  if (originUrl.protocol === 'file:') return true;
  if (originUrl.protocol !== 'http:' && originUrl.protocol !== 'https:') return false;
  if (originUrl.origin === reqUrl.origin || originUrl.hostname === reqUrl.hostname) return true;
  return isLocalOrPrivateHost(originUrl.hostname);
}

async function fetchDownloadAsset(assets: Fetcher, requestUrl: string, assetPath: string, encodedFilename: string): Promise<Response> {
  let response = await assets.fetch(new URL(assetPath, requestUrl));
  if (REDIRECT_STATUSES.has(response.status)) {
    const location = response.headers.get('Location');
    if (location) {
      response = await assets.fetch(new URL(location, requestUrl));
    }
  }
  if (!response.ok) {
    return Response.json({ error: 'Asset not found' }, { status: response.status >= 400 ? response.status : 404 });
  }
  const headers = new Headers(response.headers);
  headers.delete('Location');
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('Content-Disposition', `attachment; filename*=UTF-8''${encodedFilename}`);
  headers.set('Cache-Control', 'no-cache');
  return new Response(response.body, { status: 200, headers });
}

const app = new Hono<{ Bindings: Env }>();

app.onError((err, c) => {
  console.error('[jimao-play] Unhandled error:', err);
  const headers = new Headers({ 'Content-Type': 'application/json; charset=utf-8' });
  if (c.req.path.endsWith('/ai')) {
    for (const [key, value] of Object.entries(CORS_HEADERS)) {
      headers.set(key, value);
    }
  }
  return new Response(JSON.stringify({ error: 'Internal Server Error' }), { status: 500, headers });
});

app.use('/api/room/:code/ai', async (c, next) => {
  if (c.req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  await next();
  const headers = new Headers(c.res.headers);
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    headers.set(key, value);
  }
  c.res = new Response(c.res.body, {
    status: c.res.status,
    statusText: c.res.statusText,
    headers,
  });
});

app.options('/api/room/:code/ai', () => new Response(null, { status: 204, headers: CORS_HEADERS }));

app.get('/api/health', c => c.json({
  status: 'ok',
  service: 'play-linyucion',
  game: 'omega',
  multiplayer: 'durable-objects',
  coop: 'omega-rooms',
  version: 'omega-1.0',
}));

function room(c: { req: { param: (key: string) => string }; env: Env }): { stub?: DurableObjectStub; code?: string } {
  const code = normalizeRoomCode(c.req.param('code'));
  if (!code) return {};
  return { code, stub: c.env.ROOMS.get(c.env.ROOMS.idFromName(code)) };
}

app.get('/api/room/:code/ws', c => {
  const { stub } = room(c);
  if (!stub) return c.json({ error: 'Room code must be 4-8 letters or numbers' }, 400);
  if (c.req.header('Upgrade')?.toLowerCase() !== 'websocket') {
    return c.json({ error: 'WebSocket upgrade required' }, 426);
  }
  if (!isAllowedWebSocketOrigin(c.req.header('Origin'), c.req.url)) {
    return c.json({ error: 'Forbidden WebSocket origin' }, 403);
  }
  return stub.fetch('https://room.internal/ws', { headers: c.req.raw.headers });
});

/**
 * OMEGA 匿名协同联机：GET /api/omega/room/:code/ws
 * 非法 code / 缺 Upgrade / 跨站 Origin 均在 Worker 层拦截，不唤醒 Durable Object；
 * 满员等由 OmegaRoom 返回的响应（409）原样透传。
 */
app.get('/api/omega/room/:code/ws', c => {
  const code = normalizeOmegaCode(c.req.param('code'));
  if (!code) return c.json({ error: 'Room code must be 4-8 letters or numbers' }, 400);
  if (c.req.header('Upgrade')?.toLowerCase() !== 'websocket') {
    return c.json({ error: 'WebSocket upgrade required' }, 426);
  }
  if (!isAllowedWebSocketOrigin(c.req.header('Origin'), c.req.url)) {
    return c.json({ error: 'Forbidden WebSocket origin' }, 403);
  }
  const stub = c.env.OMEGA_ROOMS.get(c.env.OMEGA_ROOMS.idFromName(omegaRoomObjectName(code)));
  return stub.fetch(`https://omega.internal/ws?code=${code}`, { headers: c.req.raw.headers });
});

const aiCommandSchema = z.object({
  command: z.string().trim().min(1).max(512),
});

app.post(
  '/api/room/:code/ai',
  async (c, next) => {
    const code = normalizeRoomCode(c.req.param('code'));
    if (!code) return c.json({ error: 'Invalid room code' }, 400);
    const token = extractBearerHexToken(c.req.header('Authorization'));
    if (!token) return c.json({ error: 'Bearer hex token required' }, 401);
    await next();
  },
  zValidator('json', aiCommandSchema),
  c => {
    const { stub } = room(c);
    if (!stub) return c.json({ error: 'Invalid room code' }, 400);
    const token = extractBearerHexToken(c.req.header('Authorization'))!;
    const command = c.req.valid('json').command;
    return stub.fetch('https://room.internal/ai', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ command }),
    });
  },
);

app.get('/api/room/:code/ai', c => {
  const { stub } = room(c);
  if (!stub) return c.json({ error: 'Invalid room code' }, 400);
  const token = extractBearerHexToken(c.req.header('Authorization'));
  if (!token) return c.json({ error: 'Bearer hex token required' }, 401);
  return stub.fetch('https://room.internal/ai', {
    headers: { Authorization: `Bearer ${token}` },
  });
});

/* OMEGA / 虚空骑迹 is now the homepage; SALTLINE has been taken down.
 * Both /download and /download/omega serve the OMEGA single-file build. */
const OMEGA_FILENAME = 'OMEGA_%E8%99%9A%E7%A9%BA%E9%AA%91%E8%BF%B9_%E5%8D%95%E6%96%87%E4%BB%B6.html';
app.get('/download', c => fetchDownloadAsset(c.env.ASSETS, c.req.url, '/index.html', OMEGA_FILENAME));
app.get('/download/omega', c => fetchDownloadAsset(c.env.ASSETS, c.req.url, '/index.html', OMEGA_FILENAME));
app.get('/omega', c => c.redirect('/', 302));
app.get('/omega/', c => c.redirect('/', 302));

app.notFound(c => c.json({ error: 'Not Found' }, 404));

export default app;
