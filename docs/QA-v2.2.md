# OMEGA v2.2「幻想回眸 / FANTASY GLANCE」独立 QA 报告（最终版）

> QA：`qa-lab`（只读，未改源码/未部署）。**验收时间：2026-12-15 11:0x–11:5x（Asia/Shanghai）**。
> **最终构建**：本地 `omega/index.html` = **988,362 B**，SHA256 **`99e9a4847e918863f99289d4f681fd5f8f9649a505d0baf7329672235e753acf`**（gzip9 实测 **698,624 B**；root 报 701,982 B；mtime 10:43:15）；本地 dev `:8791` 响应字节 = 本地文件（同 SHA/大小；`/api/health` ok）；本地 `public/index.html` 同 SHA。线上 **https://play.linyucion.com/**（Worker **`b7d4ec4b-5e5c-4be2-96a0-cc92c2ef4df5`**）：`/` 与 `/download` node fetch 实测 **988,362 B / SHA `99e9a484…`**；浏览器访问含平台注入 beacon（`hasBeacon=true`；root 实测 988,729 B）；`/api/health` ok；`/omega`→302 `/`；`/saltline/`、`/v1`→404。
> 环境：Chromium 153 无头 + `--enable-gpu --ignore-gpu-blocklist`（ANGLE / RTX 4060 Ti），1600×900；移动端 390×844 @2x 触控；`file://`（单机/移动端/reduced/lite/CPU 限速）+ `http://127.0.0.1:8791`（H 联机）+ 线上冒烟。CPU 限速用 CDP `Emulation.setCPUThrottlingRate`（4×/6×，极端单线程模拟）。
> 脚本/数据：`dev/qa-lab-v22.mjs`→`qa-lab-v22.json`；`dev/qa-lab-v22-coop.mjs`→`qa-lab-v22-coop.json`；`dev/qa-lab-v22-7g.mjs`→`qa-lab-v22-7g.json`。截图 **41 张**：`omega/shots/qa-lab-v22-*.png`。
> 测试：`v21-rules-test.mjs` **48/48**；`voices-preview.mjs` **456 句 / 2018 checks PASS**；`apps/jimao-play` vitest **48/48**；`@r2-downloader/core` vitest **32/32**（root 提到的「core 170」未在本机找到独立脚本，已按实际可跑的 core 包测试记录）。存档：`archive/` 含 v2.0×2、v2.1×2、v2.2 单文件；`docs/BLENDER-HD-ROADMAP.md` 存在（4.2 KB 正文；v2.3/未安装/sixtysevenlf/GLB/双轨/Blender 4.2 全含）。

**最终结果：PASS 52 / FAIL 0 / WARN 4（低优先）/ SKIP 4。无 FAIL、无阻塞项。**

---

## 0. 结论速览

- **欣赏视角（B/V/P）**：从 3RD/1ST 进入与返回规则正确（3RD→3RD；1ST→1ST）；V 循环 3RD→1ST→GLANCE→3RD；`camChip` 显示 `GLANCE`（`.chip.glance`）；`S.glance{orbit,ahead,side,height}` 正常动画（auto 0.85→0.60 移动）；暂停预览、拍照（B 进入/photoTag 返回/H 进入退出）、移动端 3RD/1ST/回眸、reduced-motion 锁定 3/4（orbit 恒 0.55）全部通过；正面 3/4 与侧面回眸截图观感佳（DeepSeek、Claude、M4、CUDA、Grok）。
- **头部回眸**：DeepSeek / Claude 正面 3/4、侧面、reduced-motion 与墙/顶倒悬画面中头部自然朝向镜头，无颈部断裂、翻白眼、穿模；退出欣赏视角后 `glance=null`、头部不残留（截图 `play-1st-after-glance.png` 为 1ST 复位；`head` 姿态恢复由 3RD/1ST 截图确认）。
- **低端 lite / 自动降档**：`?low=1` → `quality=lite, dpr=0.68, canvas 1088×612`（短边 612≥420），**60.0 fps / p95 16.8**，calls 187 / tris 726,584（直出 backbuffer，无 composer）；`?quality=eco` → dpr 0.85；手动 lite 记忆（reload 保持）+ 切 auto 恢复 `deviceQuality=ultra`；CPU 6× 极端限速：**1.78s 首次降档** ultra→balanced，3.48s → lite，DPR 1.0→0.68→0.58→0.53（autoDpr 0.78 下限；canvas 848×477，短边 477≥420），20–25 fps，序列单调无震荡；CPU 4× 下 lite 45.7 fps / p95 33.4。低端画面不糊（`low-lite.png` 清晰可读）。
- **性能不回归**：1600×900 auto **60.0/p95 16.7**（239 帧，0>33ms）；ultra 60.0/16.8；7 ghosts 60.0/16.8（calls 236/tris 842,513）；隧道墙+花式+7 ghosts 60.0/16.8（calls 252/tris 862,203）；基线 calls **201**/tris **726,597**（较 v2.1 238/765,553 更省）。
- **联机 H（:8791，2 真实浏览器 + 7 原生 WS）**：B `?room=` 自动加入+开骑 2.31 s；ghost 前可见/后隐藏；**双方上墙** A 看到 B ghost 在墙面（lat 2.65, y=3.858）；真实 6 门→**共鸣 Lv.2**（双端 `{gates:10,orbs:40,resonance:12,level:2}`）；emote；**drop 1011 ms 自动重连**（A 见 leave/join、重连后 gate/emote 正常）；8 人满员/ghostCount 7、**7 ghost 可见 7/7 @482.9m 墙位**、60.0 fps/p95 16.7/0>33（`coop-7ghosts-wall-visible.png`）；console 0。
- **更新日志/署名/暂停**：标题「OMEGA v2.2 · 幻想回眸」；正文 **4,835 字**；**`<TBD>`=0**；5 姐妹后记（`.cl-sister`=5）；31 credits；HD 链接（`.cl-hdpack a` = 正确 URL）；Cursor、Antigravity、Codex、Claude Code、Kimi/K3.1、sixtysevenlf、Blender、v2.1/v2.0 全含；**暂停桌面 3 列**（880×792 @(360,54)、actions 3 列、`scroll 790/790`，1600×900 完整显示）；移动端单列可滚动（cols=1、card 358×776、scroll 1309/774）。
- **HD 包（R2）**：重打包后已验证 **29,656,061 B / SHA256 `e43ae4b1dbb7073edef65c06ab8b7687b4fb43909072cd874c40bf84da112694`**（下载实测 3.4 s；`.sha256` 文件一致）；**64 文件** = 38×2560×1440 写真 + 19×512 头像 + 1×3240×1866 立绘总览 + README/CREDITS/NOTICE/LICENSE/LICENSE-ASSETS/BLENDER-HD-ROADMAP；抽样解码尺寸全对、无损坏；游戏内链接与日志一致；旧 60 文件包 `a8549415` 已被新包替换（初期短暂命中旧包，复查已新）。
- **移动端**：质量自动 `high`（触屏探测）；视角键 3RD→1ST→回眸→3RD（标签/机位/chip 同步）；触控跳跃 peak 2.04；竖屏回眸构图安全（`mobile-glance.png`，overflowX=0）；暂停单列可滚动（含欣赏视角按钮）；日志含 5 姐妹/31 credits/HD 链接；无 reload（nav=1）。
- **回归**：真实星旋 360°（banner +240、tricks+1）、air 星圈 **3/3**（+160/+320/+480）、三段星隧中心/天顶（angle 2.4/ceil）、门、星爆（132 km/h）、19 卡面板、离线 1 文件+1 blob/0 外部/console 0；线上加载 7.6 s、v2.2/19 卡/24 圈、console 0。

## 1. A. 构建 / 启动 / 参数 / 记忆

| # | 检查 | 结果 | 证据 |
| --- | --- | --- | --- |
| A1 | 本地 file:// 启动 | ✅ PASS | `__OMEGA_BOOT_ERROR__=null`、version 2.2 / buildName 幻想回眸；ready **10.45 s**（Act I 先显示）；`qa-lab-v22-act1.png` |
| A2 | 离线/请求/console | ✅ PASS | 请求=index.html + 1 blob 模块（本地解压），external=0、failed=0；main/lite/cpuauto/eco/reduced/mobile/coopA/B/online console error/warn/pageerror 全 0 |
| A3 | 跳过路径 | ✅ PASS | void@13.19s→PV@14.47s→Enter→play@15.90s；`?low=1`/reduced/移动端均正常到 play |
| A4 | `?low=1` / `?quality=eco` | ✅ PASS | low：`quality=lite, qualityMode=lite`（device=ultra 仅作硬件记录）；eco：`q=eco, mode=eco, dpr=0.85` |
| A5 | 手动画质记忆 / auto 恢复 | ✅ PASS | `setQuality('lite')`→reload→仍 `lite/mode=lite`；`setQuality('auto')`→`ultra/mode=auto` 且 `quality===deviceQuality`（见 D.qualityMemory） |
| A6 | 线上 / dev / 大小 | ✅ PASS | 本地 988,362 B / gzip9 698,624 B；dev 同 SHA；线上 node fetch 988,362/同 SHA（浏览器含 beacon）；`/api/health` ok；`/omega`→302；`/saltline/`、`/v1`→404；线上 ready 7.6 s、19 卡、24 圈、console 0（`online-play.png`） |

## 2. B. 欣赏视角（Fantasy Glance）

| # | 检查 | 结果 | 证据 |
| --- | --- | --- | --- |
| B1 | B 开关（从 3RD/1ST 进入与返回） | ✅ PASS | 3RD→B→`beauty`/`GLANCE`（chip `.chip.glance`）；B→回 `3rd`；1ST→B→`beauty`→B→`1st`；`glance=null`（非欣赏态） |
| B2 | V 循环 | ✅ PASS | 3RD→1ST→GLANCE→3RD；chip 1ST/GLANCE/3RD；`vCycle` 记录 |
| B3 | 相机回眸（正面 3/4 ↔ 侧面） | ✅ PASS | `setGlanceOrbit(0.62)`：`ahead 3.74/side 1.8/height 1.7/orbit 0.62`（`glance-deepseek-34.png`）；`1.0`：`3.46/2.9/1.65/1.0`（`glance-deepseek-side.png`）；auto：orbit 0.85→0.60（移动）；`GLANCE` chip 全程 |
| B4 | 暂停预览 | ✅ PASS | P→B：`mode=pause, camMode=beauty, chip=GLANCE, paused=true`，按钮文案变「欣赏视角 · 开」；B 关→「欣赏视角 · 回眸」；`pause-glance.png` |
| B5 | 拍照 H + 点 photoTag 返回 | ✅ PASS | beauty→H：`photo=true, camMode=beauty`，tag 可见「PHOTO MODE · V / B 换机位 · H 或点此返回」（`photo-glance.png`）；点 `#photoTag`→`photo=false`；H 二次验证：进入 photo=true / 退出 photo=false（3RD 下） |
| B6 | 头心构图/观感（多角色） | ✅ PASS | DeepSeek 正面 3/4、侧面；Claude 侧面/正面；M4、CUDA娘、Grok 侧面截图（`glance-{claude,minimax-m4,nvidia,grok}-side.png`）；正面 3/4 与侧面构图居中、人物占比大、无 HUD 遮挡（照片模式下更干净） |
| B7 | 墙/顶/腾空/隧道内 | ✅ PASS | 墙（lat 3.2，angle 2.31）→`glance-wall.png`；顶（lat 3.5，angle 2.88）→`glance-ceil.png`；隧道中轴→`glance-tunnel.png`；相机位置均在隧道中轴附近（例：tunnel 中心 camera(-12.05,4.18,473.83)，地表(-13.31,2.78)，轴心约 x≈-13.3；顶骑 camera(-13.05,3.68,495.71)），未见穿壳/白爆；倒悬时头部仍朝镜头、自然；**真实 W+Space 在欣赏视角可跳**（peak 2.05、air.active；hook jump y=1.77） |
| B8 | 移动端竖屏 | ✅ PASS | 390×844：视角键 3RD→1ST→回眸（标签与 chip 同步）；`mobile-glance.png`（Claude 侧面回眸，overflowX=0、FPS 60、无裁切）；从 3rd/1st 进入返回规则同桌面（第 3 次点击回 3RD） |
| B9 | reduced-motion | ✅ PASS | `prefers-reduced-motion: reduce`：`reduced=true`、`camMode=beauty`、两次采样 `glance{3.8,1.59,1.64,orbit 0.55}` 完全一致、chip GLANCE；`glance-reduced.png`（安静 3/4、无运动模糊/滚转）；相机位置随前进推进（x 微小变化为车辆运动，非抖动/滚转） |
| B10 | 无叠压/残留 | ✅ PASS | 暂停/日志/角色/联机等弹层未与 GLANCE chip 冲突；退出后 `glance=null`、chip 回 3RD/1ST；`play-1st-after-glance.png`（1ST 复位） |
| B11 | photo 内 V/B 换机位按键 | ⏭️ SKIP | 未单独在 photo 内按 V/B 切换；photoTag 返回、H 进入/退出、B 预览已验证 |

> 说明：`glance-wall/ceil/tunnel/air` 与 4 角色侧颜截图是在 **photo+glance**（H 保持开）下拍摄（画面带上下黑边与 photoTag）；这更接近 HD 写真的干净构图，且不影响对相机安全/头部回眸的判定。普通带 HUD 的欣赏视角证据见 `glance-deepseek-34/side.png`、`glance-reduced.png`、`pause-glance.png`、`mobile-glance.png`。

## 3. C. 头部回眸

- DeepSeek：3/4 与侧面均面向镜头，眼睛/刘海/鲸鳍耳层次清楚，无穿模、无颈部断裂；侧面时肩/手臂/车把关系自然（`glance-deepseek-34/side.png`）。
- Claude酱：侧颜与 reduced 3/4 下头部轻转看镜头，卷发/雏菊/白贝雷无穿插，眼睛高光正常（`glance-claude-side.png`、`glance-reduced.png`）。
- 墙/顶倒悬：DeepSeek 在顶面倒悬时头部仍朝镜头，发饰/裙摆/车轮无穿壳（`glance-wall.png`、`glance-ceil.png`）。
- 非欣赏态：退出后 `glance=null`、姿态/头部复位（1ST/3RD 截图）；photo 保留回眸（`photo-glance.png`）；reduced-motion 下仍回眸（安静 3/4）。
- 未逐像素放大审所有 19 角色（M4/CUDA/Grok 侧颜已存图）；未发现翻白眼/穿模。

## 4. D. 性能 / 低端 lite / 自动降档

| 场景 | 平均 fps | p95 | p99 | max | 帧数 | >33ms | calls / tris |
| --- | --- | --- | --- | --- | --- | --- | --- |
| auto 基线（1600×900） | **60.0** | 16.7 | 16.8 | 16.8 | 239 | 0 | 201 / 726,597 |
| 强制 ultra | **60.0** | 16.8 | 16.8 | 16.8 | 179 | 0 | — |
| 7 ghosts（ultra） | **60.0** | 16.8 | 16.8 | 16.8 | 179 | 0 | 236 / 842,513 |
| 隧道墙+花式+7 ghosts | **60.0** | 16.8 | 16.8 | 16.8 | 179 | 0 | 252 / 862,203 |
| **lite（?low=1）** | **60.0** | 16.8 | 16.8 | 16.8 | 179 | 0 | 187 / 726,584（dpr 0.68，canvas 1088×612） |
| lite + CPU 4× | 45.7 | 33.4 | 33.4 | 33.4 | 137 | 12 | dpr 0.68（autoDpr 1） |
| auto + CPU 6×（首降 1.78s→balanced） | 25.4（3s 均值） | 50.1 | 50.1 | 50.1 | 63 | 27 | 终态 lite / autoDpr 0.78 / dpr 0.53 / canvas 848×477 |

- **lite 档**：`dpr 0.68`、直出 backbuffer（无 composer）；calls 187 / tris 726,584（几何 119、纹理 13，对比 ultra 318/25）；60 fps、画面清晰可读（`low-lite.png`）；短边 612 ≥420。
- **自动降档（CPU 6× 极端）**：序列 `ultra(1.0) → balanced@1.78s → lite@3.48s → dpr 0.58@4.77s → dpr 0.53@6.60s`（autoDpr 1→0.85→0.78；dpr 0.68→0.58→0.53；canvas 848×477，短边 477≥420）；**单调、无震荡**；首次降档 1.78s（1.4s 检测窗口 + 采样节拍）；最终 20–25 fps（纯 CPU 6× 极端，非真实低端 GPU；与 root 实测 9s→lite/0.53/23-25fps 一致）。`low-auto-cpu6.png`。
- **手动/记忆**：`setQuality('lite')`→reload 仍 lite；`setQuality('auto')`→恢复 `deviceQuality=ultra`；`?quality=eco`→dpr 0.85；`?low=1` 与 `?quality=` 均生效。
- **不回归**：v2.2 基线 calls 201 / tris 726,597，比 v2.1（238 / 765,553）再省 ~37 calls / ~39k tris；7 ghosts 236/842,513（v2.1 273/881,469）；场景 252/862,203（v2.1 305/926,629）；各项 60 fps、0 帧 >33ms。
- 低端未用真机 GPU；纯 CPU 限速为极端单线程场景（CPU 4×/6×）；`lite+CPU4` 下 autoDpr 仍 1（45.7fps 未触发 <42 条件；p95 33.4 仅略超 32，采样窗内未降）——如实记录。

## 5. E. 回归（v2.1 能力）

- 真实键盘 **星旋 360°**（Space→D 保持到落地）：tricks 0→1、banner「星旋 360° STAR SPIN · +240 +280 · ×1 · 稳落 +40」；星翻/双花式/倒悬/连击上限沿用 v2.1（规则 48/48，代码未改花式逻辑；本轮实测星旋与环/门/星爆）。
- **空中星圈 3/3**（teleport(284,0,34) 立刻跳）：`ringsCollected 0→3`、nextRing→3；banner「**+160 / +320 / +480** ×2/×3/×4」（`reg-rings-air.png`）。
- 三段星隧：中心 angle 0/tunnel 1；天顶 angle 2.4/ceil=true（tide/aurora/mirror）；
- 门：真实 gateQuality → gates+、feed「PERFECT+2400 · ×8」；星爆 boosting、132.0 km/h；19 卡面板（`reg-char-panel.png`）；隧道天顶截图 `reg-tunnel-ceil.png`。
- 联机 H：见 §7；v2.1 的 24 圈位置/星语 456/19 角色/日志/离线均沿用并通过。
- 测试：rules 48/48、worker 48/48、voices 2018、core 包 32/32（见页首说明）。

## 6. F. 更新日志 / 署名 / HD 包 / Blender / 暂停布局

| 项 | 结果 | 证据 |
| --- | --- | --- |
| 日志内容 | ✅ PASS | 标题「OMEGA v2.2 · 幻想回眸」；4,835 字；`tbd=0`；`.cl-sister`=**5**；`.cl-credit`=**31**；HD 链接 href 正确；Cursor/Antigravity/Codex/Claude Code/Kimi/K3.1/sixtysevenlf/Blender/v2.1/v2.0 全含；`changelog-v22.png` |
| 暂停 3 列 | ✅ PASS | 1600×900：card **880×792 @(360,54)**、`.p-actions` **3 列**、`scroll 790/790`（完整显示）；含「欣赏视角 · 回眸」「更新日志 · 全员署名」、Kimi 署名、献词、HD 链接；`pause-3col.png` |
| 移动端暂停/日志 | ✅ PASS | 暂停单列（cols=1、358×776、可滚动 1309/774）；日志 358×785、5 姐妹/31 credits/HD 链接可见；overflowX=0；`mobile-pause.png`、`mobile-changelog.png` |
| HD 包 | ✅ PASS（含 WARN） | 新包 **29,656,061 B / SHA `e43ae4b1…` / 64 文件**；`HEAD 200`（etag d9572eff、application/zip）；`.sha256` 一致；38×2560×1440 + 19×512 + 1×3240×1866 + 6 文档；抽样解码全部正常；`qa-lab-v22-hd` 数据见下 |
| Blender 路线文档 | ✅ PASS | `omega/docs/BLENDER-HD-ROADMAP.md`（4.2 KB 正文）：v2.3 路线、**尚未安装/建模**、sixtysevenlf 插件评估、Blender 4.2、GLB/FBX/OBJ、双轨架构；仓库 CREDITS/CHANGELOG/README 均含 v2.2/姐妹/HD |
| 存档/版本保留 | ✅ PASS | `Linyucion/archive/`：v2.0（72e6a97c、14ca820b）、v2.1（3224c7f5、57f381c7）、v2.2（99e9a484）均在；线上仅 v2.2 |

**HD 包核验明细**：URL `https://download2.chu-2.moe/omega/omega-riders-hd-v2.2.zip`；HEAD 200、`content-length 29,656,061`、etag `d9572eff…`；GET 实测 29,656,061 B / 3.4 s / SHA `e43ae4b1dbb7073edef65c06ab8b7687b4fb43909072cd874c40bf84da112694`；`.sha256` = 同 SHA + 文件名；zip 64 文件（38 张 2560×1440 JPEG + 19 张 512×512 PNG + 1 张 3240×1866 PNG + README/CREDITS/NOTICE/LICENSE/LICENSE-ASSETS/BLENDER-HD-ROADMAP）。**注**：切换窗口初期（约 11:3x）GET 曾拿到旧 60 文件包（29,641,989 / `a8549415`），随后复查已稳定返回新包（`e43ae4b1` / 29,656,061）；建议交付前再确认一次 CDN 缓存。

## 7. H. 联机回归（v2.2，`:8791`，2 真实浏览器 + 7 原生 WS）

| # | 检查 | 结果 | 证据 |
| --- | --- | --- | --- |
| H1 | A 创建（Claude酱）/B `?room=` 自动加入开骑 | ✅ PASS | 房间 **ZUGY**；B 自动+play **2.31 s**；双端 players=2、ghost 1/1；A 大厅列表「Claude酱」；`coop-b-auto.png` |
| H2 | ghost 前/后 | ✅ PASS | 前：myS 150.5、ghost s 173.4（≈22.8m）visible/fade1/labelVisible（`coop-ahead.png`）；后 13m：全隐藏/ghostVisible 0（`coop-behind.png`） |
| H3 | ghost 上墙 | ✅ PASS | A/B lat 2.65、angle 1.25、wall=tide；A 侧 B ghost `visible=true, lat=2.65, pos=(-9.169,3.858,518.237)`；`coop-wall.png`、`coop-wall-b.png` |
| H4 | 共鸣 Lv.2 | ✅ PASS | 6 次真实过门：res 36→47→60→72→85→97→**Lv.2/10**；双端 stats `{gates:10,orbs:40,resonance:12,level:2}`；双端日志「★ 星海共鸣 Lv.2 · 你/v22甲 点亮」；B feed 共鸣；A score 19536 / B 1932；`coop-resonance.png`、`-a.png` |
| H5 | emote | ✅ PASS | 双端日志「v22甲：漂亮！」 |
| H6 | drop 重连 | ✅ PASS | 113ms reconnecting → **1011ms connected**（players 2、mode play、ghost 1）；A 日志「星旅-AR 离开房间/加入同骑」；重连后 B real gate → gates 11→13 双端一致、A 日志「星旅-AR · PERFECT +8」；emote A 可见；`coop-reconnect.png` |
| H7 | 7 ghosts 上墙 + 性能 | ✅ PASS | 8 人满员、ghostCount 7；**ghostVisible 7/7 @482.9m 墙位**（483–525、lat 2.65）；**60.0 fps / p95 16.7 / p99 16.8 / 0 帧 >33ms**；calls 236/tris 766,905（采样末 A 驶过，部分 ghost 在后方；可见时刻 7/7）；`coop-7ghosts-wall-visible.png`、`coop-7ghosts-wall.png` |
| H8 | 控制台 | ✅ PASS | coopA/B/online：error 0 / warn 0 / pageerror 0 / failed 0 |

## 8. G. 移动端 390×844

- play：质量自动 `high`（触屏探测；deviceQuality=high）；overflowX=0；视角键 38×38、跳跃 52×52、星爆 62×62；`mobile-glance.png` 竖屏回眸构图安全。
- 触控：跳跃 peak 2.04；视角循环 3RD→1ST→回眸→3RD（标签与 chip 同步，第 3 次回 3RD）；暂停（单列可滚动、含欣赏视角/HD 链接）、日志（5 姐妹/31 credits/HD 链接）可读可关；无 reload（nav=1、请求 2）；console 0。

## 9. WARN（4，低优先）与 SKIP（4）

**WARN**
1. **HD 包内文档版本不一致（低，建议修）**：新 zip 的 `README.md`（2,759 字）与 `BLENDER-HD-ROADMAP.md` 已 v2.2；但随包 `CREDITS.md`（4,505 字）、`NOTICE.md`（5,781 字）、`LICENSE-ASSETS.md`（3,321 字）仍是 **v2.1** 版本头/数字（「当前版本 v2.1」「979,951 B」「3224c7f5」「Worker 3a0c13c0」「Release v2.1」）。属文档陈旧，不影响包内容/许可有效性；建议随下一版重打包更新。
2. **HD 包切换窗口曾命中旧包（信息）**：初次 HEAD/GET 得到旧 60 文件包（29,641,989 / `a8549415`），与已更新的 `.sha256`（e43ae4b1）不一致；稍后复查已稳定新包（29,656,061 / e43ae4b1 / 64 文件）。建议交付前再确认 CDN 边缘缓存。
3. **CPU 6× 极端限速下的降档节奏（信息/可接受）**：首次降档 1.78s（1.4s 检测窗 + 采样）、到 lite 3.48s、DPR 0.53 6.60s；极端单线程下最终 20–25 fps；真实低端 GPU 未测。属预期设计，非缺陷。
4. **v2.1 遗留观察（低）**：`tide` 近景装饰大环在墙/顶近景仍可见（`glance-wall` 中为暗色隧道+粉色环，较 v2.1 收敛）；不影响可读/无白爆。

**SKIP**
1. photo 模式内按 V/B 换机位（未单测；photoTag、H 进入/退出、B 预览已验证）；
2. 隧道入口/出口逐帧过渡、真机触屏/真实音频/全屏/高刷/Safari-Firefox；
3. 真实低端 GPU/手机真机（以 CPU 4×/6× 限速模拟；无真机硬件）；
4. 线上未重复双端联机（本地 dev 同 SHA 已完成 H）；HD 包内图片未逐张目检（尺寸/解码/数量已验；已目检 DeepSeek/Claude 等游戏内截图）。

## 10. 截图索引（41 张，`omega/shots/qa-lab-v22-*.png`）

- 主流程（31）：`act1, play-deepseek-3rd, glance-deepseek-auto, glance-deepseek-34, glance-deepseek-side, pause-glance, pause-3col, photo-glance, glance-wall, glance-ceil, glance-tunnel, glance-air, glance-claude-side, glance-minimax-m4-side, glance-nvidia-side, glance-grok-side, play-1st-after-glance, changelog-v22, reg-rings-air, reg-tunnel-ceil, reg-char-panel, 7ghosts, scene-tunnel-wall-trick, low-lite, low-lite-cpu4, low-auto-cpu6, glance-reduced, mobile-glance, mobile-pause, mobile-changelog, online-play`（均带 `qa-lab-v22-` 前缀）。
- 联机（10）：`coop-b-auto, coop-ahead, coop-behind, coop-wall, coop-wall-b, coop-resonance, coop-resonance-a, coop-reconnect, coop-7ghosts-wall, coop-7ghosts-wall-visible`。
- 注：`play-1st-after-glance.png` 实为 1ST 复位（从 1st 进入欣赏视角并退出）；`glance-wall/ceil/tunnel/air` 与 4 角色侧颜为 photo+glance 构图（见 §2 说明）。

## 11. 结论

**v2.2 最终构建 `99e9a484…`（988,362 B / 线上 988,729 B / Worker `b7d4ec4b…`）通过独立验收：PASS 52 / FAIL 0 / WARN 4（均低优先/信息）/ SKIP 4。**
- 欣赏视角（B/V/P/暂停/拍照/移动端/reduced-motion/墙顶/腾空）、头部回眸、低端 lite 与自动降档（1.78s 首降、DPR 0.53、短边≥420）、HD 包（新 64 文件/e43ae4b1）、5 姐妹后记/31 credits/暂停 3 列、Blender v2.3 路线、联机 H（双端/ghost 上墙/共鸣/drop/7 ghosts 上墙）、性能与回归均通过；**无 FAIL**。
- 建议（非阻塞）：更新 HD 包内 CREDITS/NOTICE/LICENSE-ASSETS 至 v2.2 并确认 CDN 新包已完全生效；可选补真机低端 GPU 实测。

