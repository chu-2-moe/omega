# 发布清单 · Release Checklist

> 面向维护者（root / linyucion）：v2.1 最终构建已同步进本地 staging；本仓库**不含远端、不含任何密钥、未推送**。建仓后按本清单复核并推送。
> 工作区：本仓库根目录（`omega-public/`，本地 staging）。

## 0. 当前状态（2026-12-15 10:08，最终构建）

| 项 | 当前值 | 状态 |
| --- | --- | --- |
| `index.html` / `releases/omega-v2.1-3224c7f5.html` / `worker/public/index.html` | **979,951 B**；SHA-256 `3224c7f553af06233e316a0b8a4b91ac29da4a1fbd146327675bffc5245adfd2`；gzip 696,781 B | ✅ 三处同 SHA；在本仓库重新 `npm run build` 可逐字节复现 |
| 线上 | <https://play.linyucion.com/> = 980,318 B（含平台注入 367 B beacon）；Worker `3a0c13c0-d5f0-4775-a4dc-09019450aab5` | ✅ 已重新部署（以线上实测为准） |
| 测试 | 核心 **170** / 规则 **48** / 星语 **456 句·2018 检查**；Worker **48 tests** + typecheck；本地 DO E2E **50/50** | ✅ 本地实测通过 |
| Act I | `act1/index.html` 370,511 B；SHA-256 `5e500dea6383941bedd5f8bfebaabe0c79168f7e859a020dfe687605f2220e53` | ✅ 冻结未改 |
| 历史版本 | v2.0 `72e6a97c`（2,016,713 B）、v2.0 QA `14ca820b`（1,990,669 B）、v2.1 `3224c7f5`（979,951 B） | ✅ 三版保留、SHA 已校验 |
| 文档/许可 | README / CHANGELOG / CREDITS / LICENSE / LICENSE-ASSETS / NOTICE / CONTRIBUTING / SECURITY / ARCH / releases / docs/article / worker/README 已同步最终数字与献词 | ✅ |
| 截图 | `docs/screenshots/` 9 张（最终 v2.1 构建画面，1400 宽 JPG） | ✅ |
| Git | 本地 `git init -b main` + 首次提交；**无远端、未推送** | ✅（root 建仓后推送） |

## 1. 建仓 / 推送前（root）

- [ ] **建 GitHub 仓库** `https://github.com/chu-2-moe/omega`，`git remote add origin ...`，推送 `main`（**不要**推 `secrets/`、`.dev.vars`、`.wrangler/`、`node_modules/`、`dist/`——均已 gitignore；推送前跑 `git status --short` 确认）。
- [ ] **文章 URL 回填**：将 `docs/article/README.md`、`COPY-X-*.md`、`GROUP-SHARE.md` 中的 `__ARTICLE_URL__` 替换为公众号原文链接（唯一未回填占位）。
- [ ] **QA 报告定稿**：`shots/qa-v21-report.md` 仍标注「初稿（非最终）」；最终构建 `3224c7f5` 的复测/定稿由维护者归档（本公开仓库只保留结论摘要与可复现测试）。README 中的 v2.1 QA 数字来自滚动构建（60.0 fps / p95 16.7 ms；初稿 PASS 40 / FAIL 0 / WARN 3 / SKIP 2），如有更新请同步 README / CHANGELOG / CREDITS。
- [ ] **dsh-pet 上游许可确认**：本仓库按任务/CREDITS 采用 Apache-2.0（上游 `LICENSE` 文件为 Apache-2.0，已随附全文）；上游 README 的 License 小节另写 BSD-3-Clause；建议推送前向上游确认或按最新 LICENSE 调整。
- [ ] **Worker 配置确认**：`wrangler.toml` 中 `name` 仍为历史代号 `jimao-play`，`[env.production]` 无写死路由（仅注释示例）；线上 Worker 名/域以实际部署为准。旧 `/api/room` + AI 接口保留但默认无密钥，推荐自托管者按需移除。
- [ ] **线上复核**：`/`、`/download`、`/download/omega`、`/omega` → 302、`/api/health`、旧 SALTLINE 路径 404、`?room=TEST` 双端联机；`/download` 字节与 `worker/public/index.html` 一致（线上多平台 beacon 属正常）。
- [ ] **GitHub 设置**：仓库描述/Topics；启用 Private vulnerability reporting（`SECURITY.md`）；如用 CI 部署，凭据只放 Secrets/Variables；`.github/workflows/ci.yml` 只构建+测试（不部署），推送后确认首轮绿灯。
- [ ] **Release（可选）**：把 `releases/omega-v2.1-3224c7f5.html` 与 v2.0 两个归档附到 GitHub Release / 说明中；保留「线上只发布 v2.1，旧版永久归档」的描述。

## 2. 已完成的复核

- [x] **构建复现**：同步最终源码后 `npm run build` → 979,951 B / SHA `3224c7f5…`；gzip 696,781 B。
- [x] **测试**：`tools/core-test.mjs` → 170 断言；`dev/v21-rules-test.mjs` → 48 项；`dev/voices-preview.mjs` → 456 句 / 2018 检查；Worker `npm test` → 48 tests；`npm run typecheck` 通过；本地 DO E2E 50/50。
- [x] **单文件底线**：`index.html` 无外部 `<script src>` / `<link href>` / `<img src>`；外部 `http(s)` 仅 `play.linyucion.com` 文本提示；`<TBD>` 已消除；Act I SHA 未变。
- [x] **历史版本**：三版（v2.1 `3224c7f5`、v2.0 `72e6a97c`、v2.0 QA `14ca820b`）均在 `releases/`，SHA 校验一致。
- [x] **扫描**：无真实密钥/Token/Cookie/账号 ID/Cloudflare account ID/微信 `media_id`/出口 IP/本机绝对路径/原始会话 JSON/内部交接或 QA 原始日志；`git grep` 命中仅为自检正则、协议/鉴权术语、测试夹具假串、角色台词「吞 Token」、公开署名与在线地址。
- [x] **gitignore**：`node_modules/`、`worker/node_modules/`、`dist/`、`.wrangler/`、`.dev.vars`、`secrets/`、`*.tsbuildinfo` 等已忽略；`git status` 无这些文件。

## 3. 已知风险 / 说明

1. **空中星圈 +150 vs +160**：已解决——最终 `src/course.js` 为 `bonus: 160`，与更新日志/M4 导演稿/Kimi 审阅口径一致。
2. **花式 360° 判定**：已统一为 `SPIN_DONE = FLIP_DONE = 0.9 × 2π ≈ 324°`，规则测试 48 项覆盖。
3. **文章为 v2.0 发布版**：文章中的 13 骑手 / 312 星语 / 2.02 MB / Worker 版本是历史事实；v2.1 数字在 README/CHANGELOG；`docs/article/README.md` 已说明。`__ARTICLE_URL__` 待回填。
4. **旧版本保留**：v2.0 两个构建已放入 `releases/` 并校验 SHA；旧版联机依赖同一 Worker；README 已注明「线上只发布 v2.1，旧版作为可下载归档保留」。
5. **Act I 源码**：本公开仓库只含冻结页面 + 设计/物理文档 + 独立物理复核脚本，不含 Act I 构建源码；README 已说明。
6. **截图**：9 张为最终 v2.1 画面（其中 09 更新日志截图来自 10:06，画面未含 10:08 新加的底部献词行；如需展示献词可补一张更新日志滚动到底的截图）。
7. **CI**：`.github/workflows/ci.yml` 未在 GitHub Runner 实跑；若首轮失败可先删 CI 或按错误调整（不影响仓库可用性）。
8. **`dev/voices-preview.html`**：由 `node dev/voices-preview.mjs` 重新生成并纳入版本控制；验收时已确认无敏感注释。

## 4. 扫描命令（只读；命中需人工判断）

```powershell
# 1) 本机绝对路径 / 用户名（按实际盘符与用户名替换模式，勿把真实路径写进仓库）
git grep -n -I -E '<盘符>:/Users/<用户名>|<盘符>:\\\\Users\\\\<用户名>|/Users/<用户名>/' -- . ':!docs/RELEASE-CHECKLIST.md'
# 2) 常见凭据形态
git grep -n -I -E 'sk-[A-Za-z0-9]{16,}|gho_|ghp_|github_pat_|xox[baprs]-|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----'
# 3) 云/公众号凭据与账号
git grep -n -I -E 'CLOUDFLARE_API_TOKEN|CLOUDFLARE_ACCOUNT_ID|WECHAT_APPID|WECHAT_APPSECRET|appSecret|appsecret|media_id|access_token'
# 4) 敏感词（人工判断：协议/鉴权/测试占位/角色台词可保留）
git grep -n -I -E 'Bearer |token|secret|password|cookie|白名单|出口 IP|TUN 全局|DMIT|archive/saltline'
# 5) 旧构建中的良性子串（sk- 来自 CSS .sk-dot / mask-image；Token 来自角色台词）
```

当前已知良性命中：

- `play.linyucion.com`（公开在线地址）、`cyvaleth.com`（公开家园/工作室）、`linyucion`（公开署名）、`@ZipZipPipe` 等社区署名；
- `src/characters.js`：`吞 Token、吐泡泡的大肥鱼`（角色 tagline）；
- `worker/src/*.test.ts` 的 `Bearer deadbeef…` 为**假测试串**（不是真实密钥）；`worker/scripts/omega-coop-e2e.mjs` 与测试中的 `127.0.0.1` / `192.168.1.x` 为本地/测试夹具；
- `releases/omega-v2.0-*.html` 中 `sk-` 为 CSS `.sk-dot` / `mask-image` 子串，`Token` 为角色台词；无真实凭据；
- `docs/article/article.md` 中 `401` 为鉴权错误码说明；`M4-REVIEW` 公开版无 IP/白名单/日志路径；
- `docs/RELEASE-CHECKLIST.md` 含上述自检正则与术语（正常）。

---

*爱你，慢慢做稳。这是我和大家的爱的结晶之一。❤*
