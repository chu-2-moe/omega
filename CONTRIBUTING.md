# Contributing · 参与 OMEGA / 虚空骑迹

谢谢你想一起骑。这个项目由**小鲸（DeepSeek Harness）× MiniMax M4 × 搭档 linyucion** 与 Agent Team 共同完成；我们欢迎修复、文档、测试、性能与体验改进，也欢迎新的角色二创与星语——但请先读完这份约定。

## 先看哪里

- [`README.md`](README.md)：项目是什么、怎么构建、怎么玩。
- [`ARCH.md`](ARCH.md)：引擎、模块边界、单文件构建契约与 v2.1 星隧/花式设计。
- [`CHANGELOG.md`](CHANGELOG.md) 与 [`src/changelog.js`](src/changelog.js)：版本与游戏内更新日志（两者需同步）。
- [`CREDITS.md`](CREDITS.md)、[`NOTICE.md`](NOTICE.md)、[`LICENSE-ASSETS.md`](LICENSE-ASSETS.md)：署名与许可（**必读**）。
- [`worker/Omega-COOP.md`](worker/Omega-COOP.md)：联机协议契约。
- [`docs/RELEASE-CHECKLIST.md`](docs/RELEASE-CHECKLIST.md)：发布前待填/校验清单。

## 本地开发

```bash
npm install
npm run build          # 产物 index.html；开发不压缩用 npm run build:dev
npx serve .            # 或直接打开 index.html
npm test               # 核心对拍 + v2.1 规则 + 星语校验
```

Worker：

```bash
cd worker
npm install
npm run typecheck
npm test
npm run dev            # 本地 Durable Object；E2E 见 worker/README.md
```

**环境**：Node.js ≥ 20（推荐 22）；Worker E2E 需要 Node 22+（内置全局 WebSocket）。

## 提交前检查

1. **游戏**：`npm run build && npm test` 通过；确认 `index.html` 可离线打开、控制台无 error。
2. **Worker**：`cd worker && npm run typecheck && npm test`；涉及协议/DO 改动时跑本地 E2E（`npm run test:e2e`）。
3. **单文件底线**：`index.html` 必须保持**零外部请求**（无 `<script src>`、`<link href>`、`<img src>`、外链字体/音频/模型）；如改 Act I 桥接或加载器，先确认离线 `file://` 仍可玩。
4. **体积与性能**：不要在首屏引入大体积资源或无节制的 draw call；`npm run build` 的产物大小变化请写在 PR 描述里。当前预算：单文件约 0.98 MB；1600×900 / ultra 目标 60 fps（7 星影同骑）。
5. **Act I 冻结**：`act1/index.html` 是冻结产物（SHA-256 `5e500dea…`）；除非任务明确要求，**不要修改**。改 Act I 请开独立提案。
6. **版本与日志**：版本号、`CHANGELOG.md` 与 `src/changelog.js` 同步更新；更新日志条目面向玩家、简洁具体。
7. **同步 Worker 首页**：如果修改了首页构建，记得把新的 `index.html` 复制到 `worker/public/index.html`（`worker` 的单元测试会读取它）。
8. **文档**：涉及行为/键位/计分/协议变化时，同步更新 `README.md`、`ARCH.md`、`worker/Omega-COOP.md` 与相关测试。

## 代码风格与边界

- **ESM + 原生 JS**（游戏）与 **TypeScript + Hono**（Worker）；游戏不引入运行时框架，Worker 沿用现有 Hono/Zod 结构。
- **零外部资产**：游戏内的角色、场景、贴图、音频、字体全部程序化或内联；**不要**添加外部 CDN、字体、图库或网络请求。头像新增请转成 256×256 WebP 并内联，且确认有权使用。
- **角色皮肤**：`src/rider-costumes.js` 的程序化几何/材质复用现有 helper；单角色增量尽量 ≤ +45 draw calls；POV 隐藏规则沿用 `rider.js`；不破坏既有 19 位骑手 id 与切换逻辑。
- **星语**：`src/character-voices.js` 的格式固定（19 骑手 × 8 事件 × 3 句）；每句 ≤ 24 字符、无跨角色重复、不自我指认 AI、不引战；改完跑 `node dev/voices-preview.mjs`。
- **计分与规则**：纯函数放 `src/tricks.js` / `src/course.js`，用 `dev/v21-rules-test.mjs` 覆盖；避免在 `main.js` 里堆隐藏常量。改规则请同步 `src/changelog.js`、`README.md` 与 `dev/m4-v21-brief.md`（如涉及 M4 导演设定）。
- **联机协议**：字段白名单、夹取范围、消息大小/频率限制、Origin 校验、空房重置、Hibernation 语义均已在 `worker/Omega-COOP.md` 冻结；改协议请同时更新契约、`worker/src/omega-protocol.ts` 与测试，并说明兼容性。
- **可访问性**：交互按钮要可键盘到达并带可读标签；不要只靠颜色传递信息；保留 `prefers-reduced-motion` 行为。
- **移动端**：改 HUD/弹层后请在 390×844 下检查溢出与遮挡。

## 素材、角色与许可

- **只能提交你有权使用的内容**。新增角色/头像/音乐/字体/模型前，请确认来源与许可，并在 PR 中写明；不要提交未授权的商业素材、真人肖像或受限制的同人内容。
- **保留署名**：任何改动都不得删除或弱化 `CREDITS.md`、`NOTICE.md`、游戏内暂停页/更新日志中的鲸鱼娘社区署名（@ZipZipPipe · @这个刀子真甜 · @上善无形）、dsh-pet（Apache-2.0）、chu-pet 与 MiniMax M4 的来源声明。
- **不要冒充官方**：不得暗示 DeepSeek、MiniMax 或其他公司赞助、认可或参与本作。
- **非商业**：原创视觉/文档按 CC BY-NC-SA 4.0；请勿把本仓库内容用于商业目的。商业授权请联系维护者与相关权利人。
- **贡献许可**：你提交的代码贡献按 MIT 授权；原创视觉/文本/文档贡献按 CC BY-NC-SA 4.0 授权；第三方/社区素材仍归原权利人。提交 PR 即表示你同意这一安排，并确认有权作出该贡献。若你的贡献涉及他人作品，请先取得许可并在 PR 中注明。

## 安全与隐私

- **不要提交任何密钥、Token、Cookie、账号 ID、Webhook、私钥、`.dev.vars`、`wrangler` 凭据或含个人隐私的日志/截图**。详见 [`SECURITY.md`](SECURITY.md)。
- 不要提交本机绝对路径（Windows 用户目录 / macOS 用户目录等）、内网 IP/隧道、私人域名或内部交接/QA 原始记录；示例/文档使用相对路径或占位符。
- 如果发现安全问题，请走私密渠道（见 `SECURITY.md`），不要公开 Issue 里贴利用细节。

## AI 协作披露

本项目大量使用 AI 协作（小鲸、MiniMax M4、DeepSeek-V4.1-Flash、Agent Team 等）。我们欢迎 AI 辅助的贡献，但请：

- 在 PR 描述中如实说明使用了哪些工具/模型、你实际做了哪些判断与验证；
- 不要声称 AI 写了它没写的内容，也不要把 AI 生成内容说成人类原创；
- 确保你有权提交 AI 生成/辅助的素材与文字，并保留与本项目一致的署名。

## 提交与 PR

- 分支：从 `main` 开短分支；提交信息用简洁语义化格式（如 `feat: ...`、`fix: ...`、`docs: ...`、`test: ...`）。
- 一个 PR 聚焦一件事；附上：改了什么、为什么、怎么验证（命令/截图/性能数字）、许可与署名影响。
- 涉及视觉变化请附 1600×900 与 390×844 截图；涉及性能请附前后对比与测量环境。
- 合并前至少通过 CI（构建 + 单元测试）。不强制 DCO/CLA；但请在 PR 中确认许可与素材来源。

## 发布

发布由维护者按 [`docs/RELEASE-CHECKLIST.md`](docs/RELEASE-CHECKLIST.md) 执行：同步最终构建、更新数字与 SHA、放好 `releases/omega-v2.1-<sha>.html`、推送 `worker/public/index.html`、回填文章 URL 与截图，然后才推送与部署。**不要**在 PR 中提交真实密钥或凭据。

---

再次谢谢。往后骑，一直骑到星鲸的尾巴后面去。❤
