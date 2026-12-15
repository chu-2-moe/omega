# OMEGA v3.2「幻想狂想曲·极 · R2 联动」定向验收报告

> QA：`qa-lab`（只读，未改源码/未部署）。**验收时间：2026-12-15 12:37–13:00（Asia/Shanghai）**。
> **最终构建**：本地 `omega/index.html` = **972,002 B（< 1,000,000 B ✓，0.95 MB）**，SHA256 **`b4da49b055b995ee135e885924e7ae4ae7572b50107d3f4f4cc6ae75eedf05a9`**（gzip 729,370 B per root；实测未复压）；`public/index.html` 同 SHA/字节；dev `:8791` 同 SHA/字节；线上 **https://play.linyucion.com/** `/` 与 `/download` node fetch 实测 **972,002 B / 同 SHA**（浏览器含平台 beacon，root 实测 972,369 B；Worker **`f1da1446-baf9-4132-a8b9-0b89ba143f14`**）；`/api/health` 200；保留 v3.1（961,119 B）、v3.0、v2.2、v2.1、凌晨 v2.0（`archive/`）。
> 脚本/数据：`dev/qa-lab-v32.mjs`→`qa-lab-v32.json`；`dev/qa-lab-v32b.mjs`→`qa-lab-v32b.json`（play 模式 ULTRA+ / 移动 / 1st/reduced 补测）。截图 **13 张**：`shots/qa-lab-v32-*.png`。
> 环境：Chromium 153 无头 + GPU ANGLE RTX 4060 Ti，1600×900；移动端 390×844 @2x（CDP 真实多点触控）；线上/`file://`；R2 真实下载（18.6 MB zip 独立解析）与 HEAD；全页面 console（除模拟离线/阻断的预期网络错误外）0。

**最终结果：PASS 42 / FAIL 0 / WARN 4（低优先）/ SKIP 4。无 FAIL、无阻塞；面板、直链、在线 ULTRA+ 实机载入与切换/卸载/回归全部通过。**

---

## 1. MAX ULTRA 模型库面板（桌面 1600×900）

| 项 | 结果 | 证据 |
| --- | --- | --- |
| 打开方式 | ✅ PASS | **`U` 键**（play→pause，面板 open）；**侧栏「模型/ULTRA」**；**暂停菜单「MAX ULTRA 模型库 · 下载/载入」**；`__OMEGA_TEST__.openUltra()`；`panel-desktop.png` |
| 关闭并恢复 | ✅ PASS | 从 play 打开：**Esc / × / 背板点击 / U** 均关闭并回到 **mode=play**；从 pause 打开（暂停按钮/侧栏）：关闭后回到 **mode=pause**（不误恢复骑行）；全部 `open:false`、HUD 正常 |
| 两张卡 | ✅ PASS | 小鲸（默认/鲸跃三段/95 meshes·103,180 tris·27 mats·8.9 MB）、M4（导演/113 meshes·115,844 tris·44 mats·10.2 MB）；卡内 GLB / **4K 正面** / **手机壁纸** / **1024 头像** 直链 + 「整包」；底部整包；`eject` 初始隐藏；状态栏；`panel-desktop.png` |
| 直链 | ✅ PASS | 面板 11 个 `a[href]`（2×5 + 底部整包）= R2 `ultra-v3.2/…`（GLB、`01-4k/*-4k-front.jpg`、`04-phone/*-phone-front.jpg`、`02-avatars/*-1024.png`）+ `omega-max-ultra-v3.2.zip`；**全部 HEAD 200**（见 §2） |
| 头像 | ✅ PASS（含 WARN-3） | R2 1024 PNG；桌面等待 900ms 后两卡均 `naturalWidth=1024`；**懒加载较慢**：打开瞬间/截图时 M4 或移动首卡可能短暂空白（~1.0 MB/张）→ WARN-3 |
| 布局 | ✅ PASS | 1600×900：面板 1600×900、首卡 466×232 @(327,375)、scroll 542/542（无溢出）、**overflowX=0**、无重叠；关闭初始 `ejectHidden=true` |
| console | ✅ PASS | 面板/载入/切换/卸载全程 onlineMain console **0 / pageerror 0 / requestfailed 0** |

## 2. R2 直链 / 目录 / 整包（HEAD + 独立下载解析）

- **直链 HEAD 全 200，大小匹配**：小鲸 GLB **8,909,292 B**（`model/gltf-binary`）、M4 GLB **10,183,496**；4K 正面小鲸 **1,398,604** / M4 **1,435,545**；4K 觉醒 **888,686** / **900,577**；手机壁纸正面 **620,362** / **635,712**、觉醒 **433,934** / **452,894**；1024 头像 **1,057,434** / **1,067,517**（PNG）；整包 **18,629,241**；runtime **7,370**（`?v=32f1`）。
- **整包 `omega-max-ultra-v3.2.zip`**：HEAD 200、`content-length 18,629,241`、etag `4ae56bd1…`；GET 实测 **18,629,241 B / SHA256 `c6c5e23b3a81fee57ca959728c99ca3756dd8aef4cc33d2122acf874d38243a4`**；`.sha256` 文本一致。
- **26 文件**（独立解压）：`01-4k/` 8×3840×2160、`02-avatars/` 2×1024×1024、`03-models/` 2 GLB + 2 preview(1600×1200)、`04-phone/` **4×1440×2560**、`05-runtime/` 2（`ultra-plus-v3.2.js` 7,370 B + `.source.js` 14,244 B）、6 文档（README 2,974 / CREDITS 9,125 / NOTICE 6,904 / LICENSE-ASSETS 3,599 均 v3.2 口径；LICENSE MIT；BLENDER 4,258 未改仍 v3.0 措辞）。GLB 与 v3.1 相同（小鲸 95 meshes/103,180 tris；M4 113 meshes/115,844 tris；TRIANGLES、无 POINTS、坐标 ±1.16）。
- **模块一致性 + `stats` 接口**：zip 内 runtime **7,370 B / sha `5e85f81f569cb99a`** == R2 `…ultra-plus-v3.2.js?v=32f1`（7,370 / 同 sha，HEAD 同）；源码含 `l.stats=function(){return{attached,ribbons,stars,spin,groups}}`、`init/build/update/dispose`；`__OMEGA_TEST__.ultraState()` 返回 `loaded/char/count/stats` ✓。**运行时实际请求 URL = `…?v=32f1`**（网络日志确认）。
- **旧包仍 200**：v3.1 **18,620,722**（etag `b004b3a0…`）、v3.0 **12,430,037**（etag `7733c3d5…`）、HD v2.2 **29,658,815**（etag `f8c0b609…`）。
- ⚠️ **目录 URL**：`https://download2.chu-2.moe/omega/ultra-v3.2/` 返回 **404**（无索引页）；26 文件按整包清单 + 直链 HEAD 核实 → WARN-2（面板/整包不受影响，建议不要把目录 URL 当浏览页宣传）。
- ⚠️ **未带 query 的 runtime 为旧缓存**：`…ultra-plus-v3.2.js`（无 `?v`）返回 **7,215 B / sha `4a7623bf7c70bc74`**，与 zip/带 query 的 7,370 B 不一致 → WARN-1（游戏正确使用 `?v=32f1`；请勿移除 query，建议 purge 旧缓存或 302 到版本 URL）。

## 3. 在线 ULTRA+ 实机载入 / 切换 / 卸载（重点，线上真实点击）

| 项 | 结果 | 证据 |
| --- | --- | --- |
| 点载入（小鲸） | ✅ PASS | 线上面板点击「⚡ 载入实机 ULTRA+」→ 请求 `…ultra-plus-v3.2.js?v=32f1`（唯一新增请求）→ 状态「正在从 R2 载入…」→「✅ 已载入 R2 ULTRA+：DeepSeek 鲸鱼娘 · 双星环 / 星纱 / 珍珠流苏 / 星露光尘 已生效，继续骑吧！」；按钮变「✓ ULTRA+ 已载入 · 点此重载」；卡片 active；`eject` 显示 |
| 数据/接口 | ✅ PASS | `ultraState()`：`loaded=true, char=deepseek, mod=true, count=4`；`stats = {attached:4, ribbons:2, stars:12, spin:2, groups:["Group","Group","Mesh","Mesh"]}`；`panel-loaded.png` |
| 画面 | ✅ PASS | 近景 `ultra-plus-deepseek-closeup.png`：外圈双星环 + 12 星 + 珍珠流苏 + 2 条星纱长尾 + 星露光尘清晰可见、不挡脸；游玩 `ultra-plus-deepseek.png` 可见；面板文案与实机一致 |
| 关闭继续骑 + HUD | ✅ PASS | 从 play 载入后按 Esc：**mode=play / open=false**，HUD chip **「✦ 鲸跃三段 · ULTRA+」**；继续骑行正常（`ultra-plus-deepseek.png`） |
| 性能（实骑） | ✅ PASS | baseline：**60.0 / p95 16.7 / p99 16.8 / 0>33**，calls **232** / tris 764,065；小鲸 ULTRA+：**60.0 / p95 16.8 / p99 16.8 / 0>33**，calls **318**（+86）/ tris 773,869（+9.8k）/ geometries 160；面板外正常 60fps |
| 切 M4 | ✅ PASS | `setCharacter('minimax-m4')` 后自动重建：`loaded=true, char=minimax-m4, count=5`；`stats={attached:5, ribbons:3, stars:9, spin:2, groups:[G,G,M,M,M]}`；HUD chip **「✦ 导演的加长镜 · ULTRA+」**；无小鲸残留（count/structures 与新 build 一致）；`ultra-plus-m4-closeup.png`（导演胶片环/场记板/金穗/红纱长尾/金钻）；实骑 **60.0 / p95 16.8 / 0>33**，calls **281** / tris 787,311 |
| 切非 ULTRA 角色 | ✅ PASS | 切 Claude：自动卸载（`loaded=false, count=0, mod=false`），chip「✦ 雏菊祝福」，提示「当前骑手不是小鲸 / M4，ULTRA+ 增强层已卸载…」；切回小鲸：保持未载入（需重新点载入）✓ |
| 卸载按钮 | ✅ PASS | 面板内 `eject`：点击后 `loaded=false/count=0`、`ejectHidden=true`、状态「已卸载 ULTRA+ 增强层；实机 MAX ULTRA 仍在，离线照常玩。」；关面板回 play、chip 回「✦ 鲸跃三段」；`panel-after-uninstall.png` |
| 重载/刷新 | ✅ PASS | 再次点载入 → count=4、chip 恢复「· ULTRA+」；**刷新页面不残留**（`ultraState.loaded=false`、默认小鲸、mode=act1）；面板/骑行正常 |
| 1st / reduced | ✅ PASS | 1st 觉醒：cut 0.72/awakenOpen、cam 1st → 结束 cut 0/awaken false/cam 1st；reduced：cut 0/无 awaken/is-awaken false/cam 3rd、burstT 1.95（点按星爆照常） |

## 4. 移动端 390×844（线上）

| 项 | 结果 | 证据 |
| --- | --- | --- |
| 面板 | ✅ PASS（含 WARN-3） | 侧栏「模型/ULTRA」可点开；首卡 **344×345 @(23,285)**，面板横向无溢出（**ov=0**），第二张卡需向下滚动；`mobile-panel.png`（打开 ~1.1s 时首卡头像仍空白 → 随后 loaded 1024，见 WARN-3） |
| 载入 | ✅ PASS | 点按「⚡ 载入实机 ULTRA+」→ count=4/stats 同上；状态显示已载入；`mobile-panel-loaded.png` |
| 关闭继续骑 | ✅ PASS | 点 × → **mode=play/open=false/chip「✦ 鲸跃三段 · ULTRA+」**；`mobile-ultra-play.png` |
| 6 键/多指 | ✅ PASS | 键布局与 v3.1 一致（pov/flip/trick y720；jump 767、glide 776、boost 764；left/right y768）；**CDP 按住右+跳**：right=true & jump=true、lat −1.67、airActive=true、airY 1.72、jumps=1；载入 ULTRA+ 后继续可玩；console 0 / pageerror 0 |

## 5. 离线 / 阻断

| 项 | 结果 | 证据 |
| --- | --- | --- |
| 阻断 runtime（线上） | ✅ PASS | route abort `**/05-runtime/ultra-plus-v3.2.js*` → 点载入：`loaded=false`、状态「载入失败：R2 网络不可用。离线或网络受限时，实机 MAX ULTRA 仍然可用，下载包也不受影响。」；关面板 → **mode=play** 且继续前进（s 130.3→151）；**pageerror 0**；console 仅 1 条预期 `ERR_FAILED`；`blocked-load.png` |
| file:// + 阻断 R2 | ✅ PASS | 面板仍打开（2 卡 / **11 个直链 href 保留可点**）；头像 loading 失败不崩；点载入 → 友好失败；关面板 → play 且继续骑（338.8→359.6）；pageerror 0；console 3 条预期网络错误；`file-offline-panel.png` |
| 直链下载不依赖模块 | ✅ PASS | 面板链接为普通 `<a target="_blank">`，HEAD/GET 全 200；整包与单文件均可直接下载；runtime 仅用于「切换实机增强层」 |

## 6. 回归（v3.2 新构建）

| 项 | 结果 | 证据 |
| --- | --- | --- |
| 构建/启动 | ✅ PASS | 972,002 B（<1MB ✓）/ SHA `b4da49b0…`；`file://` bootError=null、ready **6.26s**（热）、0 外部、console 0；线上 ready **16.59s**（冷上下文，见 WARN-4）；version **3.2**、buildName 幻想狂想曲·极、默认 deepseek/鲸跃三段、24 招/24 行/19 卡；base85 启动器（构建内 `__OMEGA_GZ__` base85 串 + CSS minify；boot 后释放该全局，故探针读不到 → 以静态+启动验证）；旧浏览器 fallback 文案仍在（未实机模拟） |
| 转向（v3.1 修复保持） | ✅ PASS | 居中 x=744；**D** lat −3.5/x=**933**；**A** lat +3.5/x=**607**；`file` 实测 |
| 暂停 T | ✅ PASS | `mode=pause, poseT=0.5` |
| 觉醒近门 | ✅ PASS | 门 s=242/lat +1.53，从 lat −1.7 触发：cut 0.84→0，自动对准；gates 1→2、combo 3→5、**PERFECT+900 · ×3、无 MISS**；1st/reduced 见 §3 |
| 特性/动作冒烟 | ✅ PASS | 24 招（6 组 7/6/2/4/3/2）；19 卡；Kimi/小鲸等沿用 v3.1（actions 311 覆盖）；T 19 套（PASS 前轮，未改） |
| 性能 | ✅ PASS | auto **60.0 / p95 16.7 / 0>33**（calls 232/764,065）；7 ghosts **60.0 / p95 16.7 / 0>33**（179 帧，count 7）；lite **60.0 / p95 16.7 / 0>33**；ULTRA+ 实骑见 §3 |
| 更新日志 | ✅ PASS | 标题「**OMEGA v3.2 · 幻想狂想曲·极 · R2 联动**」；8,742 字；`tbd=0`；12 姐妹 / 31 credits；**v3.2 置顶、v3.1/v3.0 下移**；日志与暂停/面板链接均 = **HD v2.2 + MAX ULTRA v3.2**；**无旧 v3.1/v3.0 包链接**（`hasOldPackLink=false`）；`changelog-v32.png` |
| 测试 | ✅ PASS | `v21-rules-test` **48/48**；`v30-actions-test` **311/311**；`apps/jimao-play` **48/48**；`tools/core-test.mjs` **170/170**（voices 未改未重跑） |
| 旧保留 | ✅ PASS | archive v3.1 `OMEGA-虚空骑迹_v3.1_451b28aa.html` 在；v3.0/v2.2/v2.1/v2.0 在；R2 旧包 200 |

## 7. WARN（4，低优先）/ 观察 / SKIP（4）

**WARN**
1. **未带 `?v=32f1` 的 R2 runtime 仍为旧缓存**（7,215 B / `4a7623bf…`），带 query 为 7,370 B / `5e85f81f…`（= zip、= `stats` 新接口）。游戏内请求均带 `?v=32f1`（已确认）→ 功能不受影响；但请勿去掉 query，建议 purge Cloudflare 缓存或让裸 URL 302 到版本 URL（避免外部直接引用到旧模块）。
2. **R2 目录 URL `…/ultra-v3.2/` 无索引页（404）**；26 文件通过整包与直链 HEAD 核实，面板/整包路径不受影响；宣传时请用面板/整包/单文件直链而非目录 URL。
3. **1024 头像懒加载偏慢**：每张约 1.0–1.07 MB PNG；打开面板 ~1s 内可能瞬空（桌面 M4、移动首卡 `nw=0`，随后均 1024）；建议加小尺寸缩略图/preload 或降 PNG 体积（非阻塞）。
4. **首次线上冷上下文 ready 16.59s**（file 热 6.26s；v3.1 同法 13.7s/8.1s、v3.0 12.9s）；属冷启动波动（base85 解压+模块+预载），功能无异常；建议持续观察首屏。

**观察（不阻塞）**：① HUD chip 在暂停/面板打开时不刷新，恢复 play 后立即显示 `· ULTRA+`（设计使然，暂停时 HUD 隐藏；已通过关面板后实测确认）；② 移动端第二张卡需滚动；③ 居中偏左 ~56px（x=744，沿用 lookLat +0.30）；④ 随包 BLENDER 文档仍 v3.0 措辞（v3.1 已记）；⑤ `U` 仅在 play/pause 打开（act1/photo 等不打开，符合暂停打开逻辑）；⑥ 载入完成后面板保持打开、状态变「已载入」，**关闭面板（Esc/×/背板/U）即恢复 play 继续骑**（符合「关面板恢复骑」口径，非自动关闭）。
**SKIP（4）**：① H 联机不重跑（协议未变；dev/线上新 SHA 已确认）；② 三/四花式与 1080 真实操作（沿用 v3.0，由 311 测试覆盖）；③ 真实低端 GPU/真机触屏/音频/全屏/高刷/Safari-Firefox；④ 旧 R2 包（v3.1/v3.0/HD）仅 HEAD 200，未重下内容；再按星爆/photo V/B 等未逐项复测。

## 8. 截图索引（13 张，`omega/shots/qa-lab-v32-*.png`）

`panel-desktop`（桌面模型库）、`panel-loaded`（载入后状态/按钮/active）、`ultra-plus-deepseek`（小鲸 ULTRA+ 实骑 + HUD chip）、`ultra-plus-deepseek-closeup`（近景）、`ultra-plus-m4`（M4 实骑）、`ultra-plus-m4-closeup`（近景）、`panel-after-uninstall`、`blocked-load`（阻断失败提示）、`mobile-panel`（390×844）、`mobile-panel-loaded`、`mobile-ultra-play`、`changelog-v32`、`file-offline-panel`（离线/直链保留）。均带 `qa-lab-v32-` 前缀与 `.png` 后缀。

## 9. 结论

**v3.2 最终构建 `b4da49b0…`（972,002 B / 线上 972,002 B node fetch；含 beacon 972,369 B / Worker `f1da1446…`）通过定向验收：PASS 42 / FAIL 0 / WARN 4（低优先）/ SKIP 4。**
- **回答用户问题**：可以——网页内打开「模型/ULTRA」面板（侧栏 / 暂停 / `U` 键），**一键 R2 直链下载**小鲸 & M4 的 GLB / 4K 正面 / 手机壁纸 / 1024 头像 / 整包；点「⚡ 载入实机 ULTRA+」即可**动态加载 7.4 KB 运行时并挂到当前骑手**，关面板继续骑（HUD 显示 `· ULTRA+`），小鲸↔M4 自动重挂、其他角色自动卸载、可手动卸载、刷新不残留；离线/断网时载入友好失败、实机 MAX ULTRA 与下载链接照常可用。
- **游戏本体**：<1 MB（972,002 B）、base85 启动、v3.1 两项修复、觉醒免 MISS/自动对准/1st/reduced、24 招/19 特性、auto/7ghosts/lite 60fps、移动 6 键/多指、日志 v3.2 置顶与链接 v3.2、无旧包链接；测试 rules 48 / actions 311 / worker 48 / core 170 全绿。
- **R2 v3.2 包**：18,629,241 B / `c6c5e23b…` / 26 文件（8 4K + 4 手机壁纸 + 2 1024 头像 + 2 GLB + 2 preview + 2 runtime + 6 文档）；runtime 与 zip 一致（含 `stats`）；旧包保留 200。
- **无 FAIL、无阻塞；可交付并同步公开仓库/Release v3.2。** 发布前可选：purge 裸 runtime 缓存 / 目录索引说明 / 头像缩略图。

