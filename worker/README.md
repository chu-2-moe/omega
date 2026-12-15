# OMEGA 联机 Worker（`jimao-play`）

> OMEGA / 虚空骑迹 的匿名协同联机后端：**Cloudflare Worker + Durable Objects（SQLite + WebSocket Hibernation）**，同时用 Static Assets 托管单文件首页与下载。
> 这是从原 monorepo 中拆出的**独立可部署项目**；代码与协议的许可为 MIT（见根目录 [`LICENSE`](../LICENSE)）。协议契约见 [`Omega-COOP.md`](Omega-COOP.md)。

## 它提供什么

| 路由 | 说明 |
| --- | --- |
| `GET /` | OMEGA 单文件首页（`public/index.html`） |
| `GET /download`、`GET /download/omega` | 以附件下载单文件（`Content-Disposition: attachment`） |
| `GET /omega`、`GET /omega/` | 302 → `/` |
| `GET /api/omega/room/:code/ws` | 匿名协同联机 WebSocket 升级（`OmegaRoom` DO；4–8 位房间码；最多 8 人） |
| `GET /api/health` | `{ status:'ok', service:'play-linyucion', game:'omega', multiplayer:'durable-objects', coop:'omega-rooms', version:'omega-1.0' }` |
| `GET/POST /api/room/:code/ai`、`GET /api/room/:code/ws` | 旧 SALTLINE 时代的遗留接口（`AnonymousRoom`）；OMEGA 首页不调用，保留用于兼容/参考 |

- **`OmegaRoom`**：每房一个 SQLite Durable Object；WebSocket Hibernation；无 alarm、无轮询；匿名 id / 星名 / 8 色 / 槽位；房间星海共鸣（`stats {gates, orbs, resonance, level}`）；空房重置并清理 storage。
- **`AnonymousRoom`**：旧版房间/AI 接口，休眠保留；其 migration（v1）与绑定（`ROOMS`）仍在 `wrangler.toml` 中。
- **静态单文件**：`public/index.html` 与根目录 `index.html` 同步（最终 v2.1 构建：**979,951 B** / `3224c7f5…`；线上 `/` 与 `/download` 为 980,318 B，含平台注入 367 B beacon；线上 Worker Version `3a0c13c0-d5f0-4775-a4dc-09019450aab5`）。
- **SALTLINE 归档不在本仓库**：旧 SALTLINE 构建与 `archive/saltline/` 未包含；`/saltline/`、`/v1`、`/download/v1` 由 `notFound` 返回 404。

## 本地开发

**环境**：Node.js ≥ 20（推荐 22；E2E 使用 Node 22 内置全局 `WebSocket`）。

```bash
cd worker
npm install
npm run dev                 # http://127.0.0.1:8787（wrangler dev，本地 Durable Objects + Assets）
```

指定端口运行 E2E：

```bash
npm run dev -- --ip 127.0.0.1 --port 8791 --inspector-port 0
# 另开终端：
npm run test:e2e -- http://127.0.0.1:8791
```

`npm run dev` 不需要 Cloudflare 登录；`public/index.html` 存在即可提供首页与下载。若重新构建了首页，请同步：

```bash
# 在仓库根目录
npm run build
cp index.html worker/public/index.html          # macOS / Linux
# PowerShell: Copy-Item index.html worker\public\index.html -Force
```

## 测试与类型检查

```bash
npm test             # vitest run：6 个文件 48 个测试
npm run typecheck    # tsc --noEmit + tsc -p tsconfig.test.json --noEmit
npm run test:e2e -- http://127.0.0.1:8791   # 需先启动本地 dev
```

本仓库验证结果（2026-12-15，Node 22.22.3）：

- `npm test` → **6 files / 48 tests passed**（协议、实体、旧房间、OmegaRoom、路由、单文件首页 QA）。
- `npm run typecheck` → **通过**。
- 本地 DO E2E（`scripts/omega-coop-e2e.mjs`）→ **ALL PASS 50/50**，覆盖：
  - `/api/health`、非法房间码 400、缺 Upgrade 426、跨站 Origin 403、同源/局域网放行 101；
  - `hello`/`welcome`/`join`/重名去重/`char` 归一化/初始 stats/槽位与配色；
  - `ride` 字段白名单与夹取、不回发 sender、未知字段丢弃；
  - `event` 累计 stats、`resonance ≥ 100` 升级、`evt.resonance`、`evt.by`；
  - `emote` 白名单、1.2 s 限频、`from` 字段；
  - `leave`、空房 stats 重置、8 人上限与第 9 人 409 透传；
  - 13 秒空闲后的 DO 休眠/唤醒（若本地未触发 Hibernation 会标 INFO，不计失败）。

> 单文件首页 QA（`src/index.test.ts`）同时接受 **v2.0 传统 base64/WebAssembly 布局** 与 **v2.1 gzip + `DecompressionStream` 启动器布局**，并校验零外部 `<script src>` / `<link href>` / `<img src>` 与内联经典脚本语法。

## 部署

`wrangler.toml` **不包含任何账号 ID、Zone ID 或写死的私有域名**；`[env.production]` 内只保留同名配置与注释化的 `routes` 示例。

1. 修改 [`wrangler.toml`](wrangler.toml)：
   - `name`（顶层与 `[env.production]`）改成你的 Worker 名；
   - 如需自定义域，取消 `[env.production]` 下 `routes` 示例的注释并改成你的域名；否则部署到 `*.workers.dev`。
2. 登录并部署：
   ```bash
   npx wrangler login
   npm run deploy            # wrangler deploy --env production
   ```
   首次部署会创建 `v1`（`AnonymousRoom`）与 `v2`（`OmegaRoom`）两个 SQLite Durable Object migration；**不要删除 `[[migrations]]` 配置**，否则已有房间数据/命名空间会不兼容。
3. 验证：
   - `https://<你的域名>/`、`/download`、`/download/omega`、`/omega` → 302、`/api/health`；
   - 两个浏览器打开 `https://<你的域名>/?room=TEST01`（或从页面 `N` 创建房间），确认双方星影、房间进度、emote、共鸣；
   - 旧 SALTLINE 路径（`/saltline/`、`/v1`、`/download/v1`）应为 404。
4. 回滚：`npx wrangler rollback <version-id> --name <worker-name>`。

> 部署不需要本仓库提供任何密钥；不要提交 `CLOUDFLARE_API_TOKEN`、`.dev.vars`、`.wrangler/` 等。若使用 CI 部署，请把凭据放在 GitHub Secrets/Variables 中，并不要在 workflow 里写明文。

### 自托管提示

- 首页的离线提示文案目前写着 `https://play.linyucion.com`（官方实例）；自托管后可自行把 `src/main.js`、`src/net.js`、`src/index.template.html` 中的提示替换为你的域名（不影响联机逻辑）。
- 联机 Origin 校验允许同源、`localhost` 与私有局域网（`127.0.0.1` / `10.*` / `172.16–31.*` / `192.168.*`）；若放在反向代理或额外域名后，请确认 `Origin` 与请求 Host 匹配，否则会被 403 拦截。
- 公开实例的防滥用（Cloudflare 限流/WAF、房间/时长限制等）请按自己的流量评估；应用内已有单条 ≤ 8 KB、≤ 30 msg/s、emote 1.2 s 冷却、每房 8 人上限。

## 配置与绑定（`wrangler.toml`）

| 绑定 | 类型 | 用途 |
| --- | --- | --- |
| `ASSETS` | Static Assets | `public/`：`/` 首页与 `/download` 源文件 |
| `ROOMS` | Durable Object (`AnonymousRoom`) | 旧 `/api/room/*` 与 AI 接口（休眠保留） |
| `OMEGA_ROOMS` | Durable Object (`OmegaRoom`) | 新的匿名协同联机（`/api/omega/room/:code/ws`） |
| migrations | v1 / v2 | `new_sqlite_classes`：`AnonymousRoom`、`OmegaRoom` |

- **没有默认密钥**：本仓库不含任何 `API_KEY`、`MINIMAX_API_KEY`、`WECHAT_*`、Cloudflare token 或 Cookie。
- **遗留 AI 接口**：`/api/room/:code/ai` 通过 `Authorization: Bearer <hex>` 校验（`worker/src/room.ts`）；如需启用，请用 `wrangler secret put` 配置强随机密钥，并评估是否真的需要保留该 SALTLINE 时代接口（推荐在自己的 fork 中移除）。
- 健康检查里的 `service: 'play-linyucion'` 为兼容旧客户端保留；可自行改名（若修改，请同步 `src/index.test.ts` 断言）。

## 结构

```text
worker/
├── src/
│   ├── index.ts               Hono 路由、下载/重定向、Origin 校验、/api/health
│   ├── omega-room.ts          OmegaRoom Durable Object（联机房间）
│   ├── omega-protocol.ts      房间码、消息校验/夹取、玩家与 stats 归一化
│   ├── room.ts                AnonymousRoom（旧版房间 + AI 接口，休眠保留）
│   ├── protocol.ts            旧版协议工具
│   ├── entities.ts            旧版实体清理
│   └── *.test.ts              Vitest：48 测试
├── scripts/omega-coop-e2e.mjs 本地真实 DO E2E（Node 22 WebSocket）
├── public/index.html          OMEGA 单文件（与根 index.html 同步）
├── Omega-COOP.md              联机协议契约（字段/不变量/限流/Hibernation）
├── wrangler.toml              绑定、migration、无写死账号/域名
├── tsconfig.json / tsconfig.test.json
├── package.json / package-lock.json
└── README.md
```

## 协议速查

- `GET /api/omega/room/:code/ws`：`code` 4–8 位字母数字（大写归一化）；缺 Upgrade → 426；非法 code → 400；跨站 Origin → 403；满员 409 `{error:'Room full', code:'ROOM_FULL', maxPlayers:8}`。
- 客户端 → 服务端：`hello {name?, char?}`；`ride {s, lat, speed, lean, boosting, score, combo, lap, sector}`；`event {kind:'gate'|'orb', q:0|1|2}`；`emote {id}`。
- 服务端 → 客户端：`welcome`、`join`、`leave`、`ride`、`stats`、`emote`、`error`。
- 不变量：初始 `level = 1`；`resonance ≥ 100` → 升级并扣 100；`evt.level` 与 `stats.level` 一致；`ride` 不回发本人；空房重置 stats 并清 storage；attachment < 256 B；ride 状态不持久化。
- 完整字段、夹取范围、限流与 Hibernation 语义见 [`Omega-COOP.md`](Omega-COOP.md)。

## 许可与署名

- Worker 代码：MIT（根目录 [`LICENSE`](../LICENSE)）。
- 协议文档与原创文案：CC BY-NC-SA 4.0（[`LICENSE-ASSETS.md`](../LICENSE-ASSETS.md)）。
- 社区/第三方素材与署名：见 [`NOTICE.md`](../NOTICE.md)、[`CREDITS.md`](../CREDITS.md)。
- 单文件首页包含的角色素材（chu-pet、MiniMax M4、社区鲸鱼娘等）按根目录声明使用；**本仓库不包含任何凭据或账号信息**。

---

*匿名房间会散，星影会淡，但同框的那十几分钟是真的。*
