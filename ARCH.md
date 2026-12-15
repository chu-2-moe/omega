# OMEGA / 虚空骑迹 — 架构与构建契约（v2.1 公开版）

> 面向贡献者的技术地图：从 Act I 到 Act II 的体验流程、单文件构建管线、模块边界、星隧/花式/星圈规则、匿名联机与测试钩子。
> 本文件是公开整理版：已移除内部协作备注与本地路径；数值以当前源码与测试为准（v2.1 经 Kimi酱 / Kimi Code 独立审阅后已统一）。
> 许可：代码 MIT；原创视觉/文档 CC BY-NC-SA 4.0；第三方与社区素材见 [`NOTICE.md`](NOTICE.md)。

## 1. 体验流程

1. **ACT I — 极限环**（冻结 SVG 页面）：自动飞行起步 → 进入 14 m 极限环 → 环内蓄能 → 究极进化（自动约 15–20 s；`Enter` 或按钮跳过）。
2. **遁入虚空**：iframe 缩放进入环心 + 白紫闪光；WebGL canvas 淡入。
3. **PV（约 10.8 s，可跳过）**：电影化镜头掠过星海与星桥、鲸群/极光、环绕骑手正面、摆回追尾；4 张标题卡；玩家按 `Enter` 或点击「跳过 PV」。
4. **GAME**：循环星桥骑行（LENGTH 2400 m）。第三人称默认，`V` 切换第一人称；过星门、吃星屑、穿星圈、跳起做花式、骑上星隧侧壁与天顶；每 600 m 切换 sector；到终点进入下一圈（LAP 递增）。v2.1 新增星隧、跳跃/花式、星圈与 6 位骑手。
5. **联机**（可选）：`N` 打开匿名大厅；创建/加入 4–8 位房间码，最多 8 人；`?room=CODE` 自动加入并快速开骑；`C` 打开角色工坊。

## 2. 单文件构建契约

- 产物：仓库根目录 **`index.html`**，单文件、离线可玩、**零外部请求**（无 `<script src>` / `<link href>` / `<img src>` / 外链字体/音频/模型）。
- 页面骨架：`src/index.template.html`，包含：
  - 全站 CSS（`src/style.css` 内联）；
  - `window.__OMEGA_WASM_B64__`（Rust/WASM 核心）；
  - `window.__OMEGA_GZ__ = { js, act1 }`（两段 gzip + base64 载荷）；
  - v2.1 启动器：`DecompressionStream('gzip')` 解压 → 把 Act I HTML 放进 `window.__OMEGA_ACT1_HTML__`，把引擎 bundle 以 Blob URL 作为 `<script type="module">` 加载；不支持 `DecompressionStream` / WebGL2 时显示可读错误与回退提示。
- 引擎 bundle：`esbuild` 以 `src/main.js` 为入口打包，包含 Three.js r170、全部 `src/*.js` 与内联的 `assets/portraits/*.webp`（`loader: { '.webp': 'dataurl' }`），输出 gzip + base64。
- Act I：`act1/index.html` 以 gzip + base64 内嵌；`build.mjs` 在 `</body>` 前注入桥接脚本（见 §4），**不改动 Act I 原始内容**。
- Rust/WASM：`rust/omega_core.wasm` 以 base64 内嵌；`src/core.js` 实例化并校验导出；失败/缺失时使用行为一致的 JS fallback。
- 构建产物 `dist/bundle.js` 仅用于调试，已 gitignore；发布物是根目录 `index.html`。
- 依赖：`three@^0.170.0`、`esbuild@^0.24.2`；Node ≥ 20。

```text
act1/index.html ──(bridge + gzip + b64)─┐
rust/omega_core.wasm ──(b64)────────────┼─> src/index.template.html ──> index.html
src/main.js ──(esbuild: three + modules + portraits)─┘
```

构建输出（最终 v2.1，2026-12-15）：`979,951 B`；bundle 1,472 KB raw → 741 KB gz-b64；Act I 122 KB gz-b64；WASM 16 KB b64；gzip 后 696,781 B；SHA-256 `3224c7f553af06233e316a0b8a4b91ac29da4a1fbd146327675bffc5245adfd2`。在本仓库从同步后的源码重新构建可逐字节复现；网页首次加载需解压/编译约 1 MB 资源。

## 3. 坐标、赛道与物理

- **世界坐标**：Three.js，`+X` 右、`+Y` 上、`+Z` 前进；海面 `y = 0`；星桥中心线 `(trackX(s), BASE_Y + trackY(s), s)`，`BASE_Y = 3.2`。
- **赛道**：周期 2400 m 的平滑 `x(s)` / `y(s)`；`src/track.js` 的 `frame(s)` 给出位置/切线/右向量/朝向/曲率；`point(s, lat, up)` 给平面点。
- **可骑范围**：路面 `ROAD_HALF = 4.6 m`，玩家横向 `PLAYER_LAT_MAX = 3.5 m`；`s` 从起步点 28 m 到 2400 m 循环。
- **Rust/WASM 核心**（`rust/omega_core.rs` → `omega_core.wasm`，无 crate / wasm-bindgen）：
  - 导出：`track_x`, `track_y`, `bike_state_ptr` / `state_ptr`, `bike_state_len`, `bike_reset`, `bike_step`。
  - 物理：16×f32 状态（`s, lat, speed, latVel, lean, steer, boost, boosting, wheel, crank, wall, boostActive …`）；自动巡航 23 m/s、油门 41 m/s、星爆上限 56 m/s；横向 ±3.5 m 边界反弹/磨边；lean 含曲率自动压弯（±0.42 rad）；boost 能量消耗/回充；固定 120 Hz 步进（rAF 累积器）。
  - `src/core.js`：`initCore()` → `core`，`trackX/trackY/createBike/stepBike`；`core.wasm` 标记是否走 WASM；JS fallback 与 WASM 逐位一致（`tools/core-test.mjs` 验证 170 断言）。
- **Act I 与 Act II 的关系**：Act I 是严格的 14 m 环物理（89.53 km/h / +1.16 km/h / 0–6.38 g / 480 Hz）；Act II 是街机化幻想骑行（83 / 148 / 202 km/h），不沿用环动力学。详见 [`act1/physics-spec.md`](act1/physics-spec.md) 与 `README.md`。

### 3.1 v2.1 星隧表面（`src/track.js`）

三段星隧，每段 144 m、两端 14 m 平滑过渡（`tunnelWeight(s)`）：

| id | 名称 | 范围（s） |
| --- | --- | --- |
| `tide` | 潮汐星隧 / TIDE TUNNEL | 420–564 m |
| `aurora` | 极光回廊 / AURORA ARCADE | 1020–1164 m |
| `mirror` | 镜海天穹 / MIRROR DOME | 1620–1764 m |

- `TUNNEL_FLAT = 2.0 m`：中心走廊保持平面（星门、星屑都在此走廊）；`TUNNEL_R = 2.6 m` 圆弧把外侧车道卷上墙；`TUNNEL_ARC = 7.5 m`、`TUNNEL_MAX_ANGLE ≈ 2.885 rad (165°)`。
- `track.surface(s, lat, out)` 返回 `{ p, T, R, U, bank, sign, angle, tunnel, f }`：`U` 是骑手/表面的上法线，`bank` 是有符号滚转；`track.surfacePoint(s, lat, h, out)` 沿法线偏移 `h`（用于空中星圈/腾空高度）。
- 世界、骑手、相机与 `src/world-tunnel.js` 共用同一套 `surface()` 映射；**不能**用贴图或独立几何假装墙/顶，否则会出现错位。

### 3.2 v2.1 花式与星圈（`src/tricks.js` / `src/course.js`）

- 腾空：`Space` / `J` 起跳；按住 `Shift` 起跳会消费星爆并获得更高初速（`JUMP_BOOST_V`）；空中 `A/D` 加 `spin`，`Shift` 加 `flip`；落地由 `trickResult(air, ceilingAngle)` 结算。`SPIN_DONE = FLIP_DONE = 0.9 × 2π`（≈ 5.655 rad / 324°）：转到 ≥ 324° 即按完整 360° 计。
- 奖励：星旋 +240、星翻 +360、双花式 +720（替代单动作）、稳落 +40（腾空 ≥ 0.2 s）、倒悬落地 +80（|bank| ≥ 1.75 rad）；基础分乘当前连击；动作提升连击（双花式 +2），连击上限 ×8。
- 侧壁/天顶：`stepWallAward(ws, ctx, dt)` 在 `tunnelWeight > 0.55` 且 `angle ≥ WALL_ANGLE (1.0 rad ≈ 57°)` 且 `side ≠ 0` 时计时；0.28 s 后给侧壁 +180，之后每 0.5 s +30（上限 +360）；`angle ≥ CEIL_ANGLE (1.75 rad ≈ 100°)` 给天顶 +320；落地时若仍在天顶附近 +80。基础分乘连击，首次给分提升连击。
- 24 枚星圈（`course.rings`，按 `s` 排序）：
  - `air` 12 枚：4 组 × 3（s ≈ 300 / 880 / 1500 / 2100，高 1.72–2.12 m，需腾空穿过）；
  - `wall` 6 枚：每段星隧 `s0+32`（右壁）、`s0+86`（左壁），`lat = ±2.55`，`h = 0.88`；
  - `ceil` 6 枚：每段星隧 `s0+46`（右顶）、`s0+100`（左顶），`lat = ±3.05`，`h = 0.88`。
  - `ringTouches(ring, bike, air)` 判定；命中后 `course` 基础分 × 连击、连击 +1、星爆 +0.20、`world.triggerRing(i)`；每圈重置（`world.resetRings()`）。
  - **基础分**：`air 160 / wall 180 / ceil 240`（`src/course.js`，经 Kimi Code 审阅统一；`main.js` 用 `r.bonus || 160`，以 `course.rings[i].bonus` 为准）。

### 3.3 赛道数据（`src/course.js`）

- `LENGTH = 2400`、`SECTOR_LEN = 600`、`LAP_START = 28`；4 个 sector：虚空海 / 极光荒原 / 星鲸回廊 / 黎明边界（各带调色板）。
- 20 道星门：`s = 130 + i * 112`，门心 `lat` 正弦偏移，`radius 2.55`、`perfect 0.95`、`good 2.05`；过门：PERFECT +300×combo（星爆 +0.18、连击 +2）、GOOD +120×combo（星爆 +0.10、连击 +1）、MISS 连击归 1。
- 106 颗星屑：每道门前 5 颗（20×5=100）+ 末段 6 颗；命中（|Δlat| ≤ 1.42 m）：+12×combo、星爆 +0.055。

## 4. Act I 桥接

`build.mjs` 在 Act I 页面 `</body>` 前注入一段内联脚本（iframe 内运行）：

- 每 120 ms `parent.postMessage({ type:'omega-act1', state:{ evolved, evolving, phase, speed, entryMs } }, '*')`；
- 监听 `omega-evolve`（点击进化/调用测试钩子）与 `omega-mute`；
- 捕获 `Enter`（发 `omega-skip`）与指针/键盘手势（发 `omega-gesture`，用于解锁音频）。

父页面（`src/main.js`）用 `srcdoc` 写入 `window.__OMEGA_ACT1_HTML__`；`postMessage` 仅用于本地 iframe 状态同步，不传输凭据/隐私数据。Act I 是冻结产物，SHA-256 `5e500dea…`；不要改它。

## 5. 前端模块

| 模块 | 职责 |
| --- | --- |
| `src/main.js` | 启动、Act I 桥接、虚空转场、PV 运镜、游戏循环、相机、输入、HUD、音频、画质、暂停/拍照/大厅/角色/更新日志、测试钩子 |
| `src/core.js` | WASM 加载 + JS fallback 物理/赛道封装 |
| `src/track.js` | 赛道 frame / 平面点 / 星隧表面映射 / tunnel 权重 |
| `src/course.js` | 星门、星屑、24 星圈、sector 数据 |
| `src/tricks.js` | 腾空物理、花式结算、星圈命中、侧壁/天顶奖励状态机（纯函数，供测试） |
| `src/world.js` + `world-*.js` | 手写世界：天空、镜海反射、星桥、门环、星尘、星鲸、后处理；v2.1 星隧/星圈/梦幻特效（`world-tunnel.js`） |
| `src/rider.js` + `rider-costumes.js` | 3D 醍醐与死飞、IK/围巾/POV；19 位骑手程序化皮肤与角色元数据 |
| `src/celestial.js` | 星鲸、幼鲸、星莲、星座、流萤、流星 |
| `src/ghosts*.js` | 联机星影骑手（最多 7 个远端；共享几何/材质；镜面 layer 隔离；姓名牌） |
| `src/net.js` | 联机 WebSocket 传输、重连、hello/ride/event/emote；不含 UI |
| `src/characters.js` | 19 位骑手元数据、分组、头像 import |
| `src/character-voices.js` | 19 骑手 × 8 事件 × 3 句 = 456 句星语、`pickVoiceLine` / `shouldVoice` / `VOICE_RULES` |
| `src/changelog.js` | 版本、导演手记、CAST、AI_CREDITS、CHANGELOG、LINKS（与根 `CHANGELOG.md` 同步） |
| `src/style.css`、`src/index.template.html` | HUD/PV/虚空/暂停/移动端样式与页面骨架、启动器 |
| `src/world-shaders.js`、`world-fx.js`、`world-gates.js`、`world-road.js`、`world-sea.js`、`world-sky.js` | 世界子模块 |
| `src/ghosts-geometry.js`、`ghosts-labels.js` | 星影几何/姓名牌 |

### 5.1 角色与星语

- **19 位骑手**：`tihu`（原版）、`deepseek`、`minimax-m4`、`minimax`、`doubao`、`ernie`、`glm`、`kimi`、`qwen`、`qwq`、`yuanbao`、`gemini`、`chatgpt`、`claude`、`claude-fish`、`claude-opus`、`copilot`、`grok`、`nvidia`；分组 `original` / `cn` / `global`；头像在 `assets/portraits/*.webp`（256²，构建时 dataurl）。
- 皮肤：`rider.setCharacter(id)`；POV 隐藏头/发/帽/躯干，保留袖口/袜等；缓存当前皮肤，切换时隐藏旧皮肤。单角色增量预算约 ≤ +45 calls / +50k tris。
- 星语：`VOICE_EVENTS` 8 个事件；`VOICE_RULES` 冷却 3.2 s、优先级/打断；拍照时隐藏；退出拍照补一句。`dev/voices-preview.mjs` 校验并生成 `dev/voices-preview.html`。
- **小鲸形象**：藏蓝发 + 青绿发梢、白女仆发带、鲸鳍耳、青绿蝴蝶结、藏蓝女仆裙、白围裙 + 小鲸刺绣、金色裙结/鲸尾；社区二创，非官方（署名要求见 `NOTICE.md`）。
- **MiniMax M4**：按搭档提供的原画制作（橙姜色微卷发、白贝雷帽 + 粉章鱼 + 红蝴蝶结、红长外套 + 青灰袖口、白上衣、灰格纹百褶裙、场记板挂坠、红白鞋）；头像来自 M4 Q 版表情包 `06-shoudao`。

### 5.2 联机（v2.0 起）

协议、字段白名单、夹取范围、限流与 Hibernation 语义冻结在 [`worker/Omega-COOP.md`](worker/Omega-COOP.md)：

- WS `GET /api/omega/room/:code/ws` → `OmegaRoom` DO（`OMEGA_ROOMS`，migration `v2`，SQLite，WebSocket Hibernation）；4–8 位房间码；最多 8 人（含已连接未 `hello` 的槽位）。
- 客户端 → 服务端：`hello {name?, char?}`（首条必发）、`ride`（~10 Hz，白名单字段夹取）、`event {kind:'gate'|'orb', q}`（星海共鸣累计）、`emote {id}`（6 个预设，1.2 s 限频）；单条 ≤ 8 KB、≤ 30 msg/s。
- 服务端 → 客户端：`welcome`（含 you/players/stats）、`join`、`leave`、`ride`（只发别人）、`stats`（含 `evt`）、`emote`、`error`。
- 共鸣：gate PERFECT +8 / GOOD +4、orb +1；`resonance ≥ 100` → `level += 1`、`resonance -= 100`、`evt.resonance = true`；最后一人离开后重置 stats 并清 storage。
- 客户端 `src/net.js`：自动重连（初始 2 次 / 已连接 5 次，指数退避）、`hello` 带 `name` + `char`、离线 (`file:`) 不连接；`main.js` 负责大厅、侧栏、角色工坊、星语、共鸣视觉与星影。
- 星影：`ghosts` 模块每只约 5 draw calls，最多 7 只；镜海反射通过 layer 1 隔离（避免二次绘制）；7 秒淡出、10 秒隐藏；追尾相机后方近距隐藏并淡出姓名牌；拍照时隐藏。
- 遗留：`AnonymousRoom` + `/api/room/*`（含 AI 接口）为 SALTLINE 时代代码，仍在 `worker/src/` 中保留，OMEGA 首页不调用；如不需要可在自己的 fork 中移除（同时移除相关测试与 migration）。

## 6. 测试钩子与可调试性

- `window.__OMEGA__`（getter 快照）：`mode, act1, pvT, bike{s,lat,speed,speedKmh,boost,lean,boosting}, score, combo, comboMax, best, gatesPassed, orbsCollected, gatesTotal, orbsTotal, sector, lap, cameraMode, wasm, ready, fps, p95, quality, qualityMode, paused, photo, audioOn, audioUnlocked, muted, canvas, playerPos, camera, character, voice, coop{...}, sectors, version, buildName, airY, airActive, tricks, ringsCollected, ringsTotal, wall{...}, changelogOpen ...`。
- `window.__OMEGA_TEST__`：`skipAct1, skipPV, startPVNow, startGame, setPaused, resume, pause, togglePOV, setCameraMode, teleport, setSpeed, setBoost, setSector, setQuality, setPhoto, pvSeek, endPV, restart, forceLap, jump, land, gateQuality, snapshot, voice, hideVoice, openLobby/closeLobby, coopConnect/coopLeave/coopEmote/coopStart/coopSnapshot, openChar/closeChar/setCharacter/character` 等。
- `window.__OMEGA_DEBUG__ = { S }` 供本地调试；这些钩子仅用于本地测试，不是安全边界。
- Act I 自身在 `edge` 构建中保留 `__EDGE__` / `__EDGE_TEST__` 钩子；OMEGA 通过 postMessage 使用 `evolve` 与静音。

## 7. 构建、验证与部署

### 7.1 游戏构建与测试

```bash
npm install
npm run build                # index.html
node tools/core-test.mjs     # 170 断言（WASM/JS 对拍）
node dev/v21-rules-test.mjs  # 48 项（星隧/花式/星圈/侧壁）
node dev/voices-preview.mjs  # 456 句 / 2018 检查 + 生成预览
```

### 7.2 Worker（`worker/`）

- 独立 npm 项目；`wrangler.toml` 无账号/域名写死，`[env.production]` 带注释示例；含 `ROOMS`（`AnonymousRoom`）与 `OMEGA_ROOMS`（`OmegaRoom`）绑定与 v1/v2 migrations。
- `[assets]` 托管 `worker/public/`（`/` 首页、`/download`、`/download/omega`）；`/omega` → 302 `/`；`/api/health` 返回 `{status, service, game, multiplayer, coop, version}`；非法/旧 SALTLINE 路径由 `notFound` 返回 404。
- 部署：`npm run deploy`（`wrangler deploy --env production`）；详情与 E2E 见 [`worker/README.md`](worker/README.md)。
- 仓库不含 `archive/saltline/`、`secrets/`、`.dev.vars`、`.wrangler/`、`node_modules/`、`dist/`。

## 8. 已知边界与设计取舍

- **无 MSAA**：r170 UnrealBloom + MSAA 会黑屏；改用 dpr 超采样 + FinalPass 边缘 AA；反射为半分辨率平面反射（无 MSAA）。
- **无 shadow map**：角色用半球光 + 方向光 + PMREM 环境/轮廓光 + blob 落地影。
- **Act I 预载耦合**：3D 预载与 Act I 自动播放并行，弱机上自动流程会变慢；跳过可缓解。
- **体积优先**：gzip + base64 启动器换体积，代价是需要 `DecompressionStream` 与一次解压/编译；旧浏览器会看到提示。
- **联机成本**：每房一个 SQLite DO、无 alarm/轮询、Hibernation；入站 WS 消息按 20:1 计请求、出站免费；按 10 Hz 粗算 2 人 10 分钟约 600 请求、8 人满房 10 分钟约 2,400 请求（未跑真实账单，按公开计费口径估算）。
- **独立审阅**：Kimi酱 / Kimi Code 于 2026-12-15 审阅 v2.1 文案、署名与规则，统一了空中星圈 +160、花式 ≥ 324° 计 360°、规则测试 48 项与署名/发布入口；详见 `CREDITS.md`。
- **未覆盖**：8 个真实浏览器 3D 客户端、真实断网/重启、真机音频、120–144 Hz、长跑、Safari/Firefox 真机等，详见 `README.md`。

## 9. 目录

```text
.
├── index.html             构建产物（单文件）
├── build.mjs              构建脚本
├── src/                   引擎与玩法
├── rust/                  WASM 核心与构建输入
├── act1/                  Act I 冻结页面与物理文档
├── assets/portraits/      头像（WebP）
├── dev/                   规则测试、星语预览、M4 导演稿
├── tools/                 核心对拍
├── worker/                联机 Worker（独立项目）
├── docs/                  文章、截图、发布清单
├── releases/              历史构建
├── LICENSES/              第三方许可全文
└── README.md / ARCH.md / CHANGELOG.md / CREDITS.md / NOTICE.md / LICENSE* / CONTRIBUTING.md / SECURITY.md
```
