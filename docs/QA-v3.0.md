# OMEGA v3.0「幻想狂想曲 / FANTASY RHAPSODY」独立 QA 报告

> **【最终状态 · task-21 复验后】** 本报告主体基于旧构建 `6e0978e5…`；**最终构建 = `26bc162bea7209b230adde0653e925f4d4375ec5395385862a8ab1d3b368b1a5`（1,022,421 B / 线上 1,022,788 B / Worker `69e54c46…`）**。原 FAIL-1（转向左右相反）与 FAIL-2（暂停 T 无效）**均已修复并复验关闭**；最终计数 **PASS 52 / FAIL 0 / WARN 4 / SKIP 4**；详见 **qa-v30-addendum.md**（新 12 截图，累计 66 张）。

> QA：`qa-lab`（只读，未改源码/未部署）。**验收时间：2026-12-15 11:32–12:05（Asia/Shanghai）**。
> **被测构建（冻结/线上）**：`omega/index.html` = **1,022,397 B**，SHA256 **`6e0978e5d761e8032886f609a8b366c6101e77af799c45134fecebf604dc80bb`**（gzip9 实测 **716,356 B**，root 报 720,041 B；mtime 11:30:58）。`public/index.html` 同 SHA；线上 **https://play.linyucion.com/** `/` 与 `/download` node fetch 实测 **1,022,397 B / 同 SHA**（浏览器含平台 beacon，root 实测 1,022,764 B；Worker `f4d44895-2a2d-4d82-8cf7-0e8c54206d52`）；`/api/health` ok；`/omega`→302 `/`。
> ⚠️ **测试期间本地文件被再次重建**：11:43 后 `omega/index.html` 变为 `a6707e50…`（1,022,401 B）→ `26bc162b…`（1,022,421 B），`src/main.js` 11:43:13 修改中；**public 与线上仍为 `6e0978e5…`**。本报告全部数据基于冻结的 **`6e0978e5…`**（线上版本）；若 root 的新构建修复了 FAIL-1/FAIL-2，请以新 SHA 让我复验（我已定位原因与复现，3–5 分钟可复测）。
> 环境：Chromium 153 无头 + `--enable-gpu --ignore-gpu-blocklist`（ANGLE / RTX 4060 Ti），1600×900；移动端 390×844 @2x 触控（CDP 真实多点触控）；`file://`（单机/移动端/lite/CPU 限速/reduced）+ `:8791`（H 联机）+ 线上。CPU 限速 CDP `Emulation.setCPUThrottlingRate` 6×（极端单线程）。
> 脚本/数据：`dev/qa-lab-v30.mjs`→`qa-lab-v30.json`；`-coop.mjs`→`-coop.json`；`-follow.mjs`→`-follow.json`；`-follow2.mjs`→`-follow2.json`。截图 **66 张**（54 + task-21 复验 12）：`shots/qa-lab-v30-*.png`。
> 测试：`v21-rules-test.mjs` **48/48**；`v30-actions-test.mjs` **311/311**；`apps/jimao-play` vitest **48/48**；`@r2-downloader/core` vitest **32/32**（root 提到的「core 170」仍未在本机找到独立脚本，已如实记录）；`voices-preview` 2018 checks PASS。

**初版结果（构建 `6e0978e5…`）：PASS 50 / FAIL 2 / WARN 4 / SKIP 4。** 经 task-21 定向复验（构建 `26bc162b…`）：FAIL-1/FAIL-2 关闭 → **最终 PASS 52 / FAIL 0 / WARN 4 / SKIP 4**（见 `qa-v30-addendum.md`）。
- **FAIL-1（高，操作）：转向画面方向与按键相反**——D/→ 把车滑向画面左侧、A/← 滑向右侧（详见 §2，实测 NDC/截图）。
- **FAIL-2（低）：暂停中按 T 不触发招牌动作**（任务要求暂停/拍照均可用；photo 可用，pause 被 `doSignature` 的 `mode !== 'play'` 拦截）。
- 其余大项（觉醒免 MISS/无过曝/台词/时长/清理、19 特性、24 动作、MAX ULTRA、移动 6 键与多指、自动降档、联机 H、MAX ULTRA 4K 包、日志/招式表）均通过。

---

## 0. 结论速览

- **构建/启动**：1,022,397 B / gzip 716 KB；`file://` bootError=null、v3.0/幻想狂想曲、默认骑手 **deepseek（小鲸）**、默认特性 **鲸跃三段**、moves=24、maxJumps=3；ready **12.9 s**；跳过路径 void@15.8s→PV@17.1s→play@18.5s；请求 index+1 blob、external 0；全部页面 console error/warn/pageerror=0。线上加载 7.5 s、v3.0/19 卡/24 圈、`hasBeacon=true`、console 0。
- **觉醒（DNF 切入）**：近门实测 **自动对准 + 过门 PERFECT + 无 MISS + 连击 1→3**（lat −1.70→−0.23，gate lat 0.93；gates 0→1；feed PERFECT+300）；HUD/侧栏/触控在 cut 期间 opacity 0/visibility hidden；0.3× 慢动作 + 3/4 英雄近景 + 光刃/速度线；小鲸/M4/Opus 头像、名字、台词、特性名全对应；**无过曝**（觉醒帧 meanL 78–89、>245 像素 1.1–1.5%、p95 223–227）；**无遮字**（名字/台词/特性clear；仅标题「幻想觉醒」局部被亮刃扫过，可读）；M4 dur **2.97s**、Opus **2.64s**、Nvidia **2.53s**，门槛 M4 0.55 / Opus 0.52；<14% 提示不足；普通星爆（0.40）2.2s 无切入；暂停/拍照清理、1st 切入并恢复、reduced 不切但点按星爆生效；暂停中连击计时冻结。
- **19 特性**：19/19 有特性名、HUD traitChip、角色面板特性行；小鲸/GPT 3 跳、Kimi 上限 10、醍醐稳落 +62（1.25×+12）、M4/Opus/Nvidia 时长与门槛、小鲸/Opus 门槛、M4 0.55 均实测；其余特性 mods 与公式由 311 项测试覆盖。默认 deepseek；面板 `c-ultra` 徽标 = deepseek、minimax-m4。
- **24 动作**：招式表 24 行/6 组、M4 题词与计分；真实：三段跳（jumps 1/2/3、y 1.31/2.85/4.47）、超级跳（vy 9.91→11.9；W+Space 实测 8.81≈11.9−g·t）、星落（+120、冲击波、banner、稳落 +62）、星闪冲刺（双击 → Δlat **3.07**，1.1s CD）、滑翔（G：vy 6.42→−1.87）、星旋 360/720（真实，720 banner「星旋 720° ×2」）、星翻 K / 前空翻 ↑ / 后空翻 ↓（flipStyle star/front/back、符号 +/−、各自 360 banner）、双花式（真实，+720 +2160 ×3）、蹬墙跳（+480）、墙舞/翘头/超人（actKind wall/wheelie/superman）、T 19 套（19/19 唯一）；三/四花式、1080 由 311 测试覆盖（真实 1080 尝试最高 18.4 rad≈1054°，差 0.45 rad 未达 → WARN）。
- **MAX ULTRA 模型**：小鲸（星冠/星环/披帛/鲸辫/星露）与 M4（导演星环/场记板/星冠/金穗/红纱）实机清晰、无穿模/挡脸（`ultra-deepseek/m4.png`）；calls：小鲸 228–232、M4 246、Claude 232、Gemini 217、醍醐 197（接近规格 233/251/202-236）。
- **性能**：auto **60.0/p95 16.7**（239 帧，0>33ms，calls 232/764,065）；ultra 60.0/16.7；7 ghosts 60.0/16.7（267/879,981）；侧壁+动作+7 ghosts 60.0/16.7（276/893,187）；lite 60.0/16.7（dpr 0.68、canvas 1088×612、218 calls）；CPU 6×：首降 **1.32s**→balanced、**2.56s**→lite、DPR 0.58@4.21s、0.53@5.44s、终态 22–23.5 fps（canvas 848×477，短边 477≥420），单调无震荡。
- **移动端**：6 键 3×2 + 左右转向，键间/键与 HUD 零重叠；HUD 上移至 y≤678、键 y≥720；语音气泡 y522–582 不压 HUD（3px 间隔）/键；CDP 多点触控：按住右+点跳跃（两键同时保持、air y 1.21→2.04、lat→3.5）、右+滑翔同时保持、松开其一不清另一；双击 → 冲刺 Δ3.07/CD 0.7；点按星爆→觉醒（手机竖屏切入，无 HUD/键）；双段跳；暂停单列（24 行/可滚动 1553→3275）；日志 12 姐妹/31 credits/双链接；无 reload；console 0。
- **H 联机（:8791，2 浏览器+7 WS）**：房间 6VLX；B `?room=` 自动加入+开骑 2.17s；ghost 前可见（≈22.8m）/后隐藏；双方上墙 ghost 在墙面（lat 2.65, y=3.861）；真实 5 门→**共鸣 Lv.2**（双端 `{gates:9,orbs:40,resonance:12,level:2}`）；emote；**drop 1004ms 重连**（A 见 leave/join、重连后 gate 10→12 双端一致、emote 正常）；8 人/ghostCount 7、60.0 fps/p95 16.7/0>33；console 0。
- **MAX ULTRA 4K 包（最终）**：**12,430,037 B / SHA `ae28e01d0e3a6714e5a99274c8b226d1f66a34a954057899d5f7249ece0aae59`**（`.sha256` 一致；HEAD 200 etag 7733c3d5）；**16 文件** = **8×3840×2160 4K** + **2×1024×1024 头像** + README/CREDITS/NOTICE/LICENSE/LICENSE-ASSETS/BLENDER-HD-ROADMAP（文档均 v3.0 口径，LICENSE MIT）；抽样解码全通过；游戏内日志/暂停链接同时含 HD v2.2 与 MAX ULTRA v3.0。
- **更新日志/暂停**：标题「OMEGA v3.0 · 幻想狂想曲」、正文 7,173 字、`tbd=0`、`.cl-sister`=12（v2.2 5 + v3.0 6 + 1）、credits 31、HD+MAX ULTRA 链接、M4 v3.0 命名/五姐妹审阅全含；暂停桌面 3 列 920×717 @(340,91) 完整显示；招式表 24 行展开可滚动（1701/862）；移动端单列/24 行可滚动（3275/774）。
- **回归**：星旋/星翻/空翻/双花式/星隧/门/星爆/19 角色/欣赏视角与回眸/拍照/日志/离线；rules 48、actions 311、worker 48、voices 2018、core 32。

---

## 1. A. 构建 / 启动 / 日志 / 资源

| # | 检查 | 结果 | 证据 |
| --- | --- | --- | --- |
| A1 | 最终 SHA/大小/线上/dev | ✅ PASS | 本地 1,022,397 B / `6e0978e5…`；dev 同 SHA；线上 node fetch `/`、`/download` 同 SHA/同字节；`/api/health` ok；`/omega`→302；public 同 SHA（测试窗口内本地再次重建见页首 ⚠️） |
| A2 | 离线启动/0 外部/console | ✅ PASS | bootError=null、v3.0/幻想狂想曲；请求 index+1 blob、external 0；main/reduced/lite/cpuauto/mobile/coopA/B/online console 全 0；ready 12.9 s（线上 7.5 s） |
| A3 | 跳过路径 | ✅ PASS | `#btnSkipAct1` → void@15.80s → PV@17.10s → Enter → play@18.53s |
| A4 | 更新日志 v3.0 | ✅ PASS | 标题「OMEGA v3.0 · 幻想狂想曲」；7,173 字；`<TBD>`=0；`.cl-sister`=12、`.cl-credit`=31；链接 [HD v2.2, MAX ULTRA v3.0]；含 v3.0/幻想狂想曲/v2.2/v2.1/Cursor/Antigravity/Codex/Claude Code/Kimi/M4 v3.0；`changelog-v30.png` |
| A5 | 暂停布局 / 招式表 | ✅ PASS | 桌面 3 列、卡片 920×717 @(340,91) 完整显示（1600×900）；24 行/6 组；展开后 scroll 1701/862；`pause-moves.png`、`pause-moves-bottom.png`；移动端单列/24 行、scroll 3275/774；`mobile-pause-moves.png` |
| A6 | 角色面板/特性行/徽标 | ✅ PASS | 19 卡、`.c-trait`=19、`.c-ultra`=2（deepseek、minimax-m4）、默认选中 deepseek；`char-panel-traits.png` |
| A7 | 存档/旧版保留 | ✅ PASS | `archive/` 含 v2.0×2、v2.1×2、v2.2、v3.0（`OMEGA-虚空骑迹_v3.0_6e0978e5.html`）；线上仅 v3.0；`docs/BLENDER-HD-ROADMAP.md` 存在 |

## 2. FAIL-1（高）→ 已修复关闭（旧构建 `6e0978e5` 现象；修复复验见附录）

**实测（1600×900，全新页面；`playerPos.clone().project(camera)` 量屏幕 x，屏幕中心 800；静止 s=200 与移动 s=150 两组一致）**

| 操作 | lat | 骑手屏幕 x | 相对屏幕中心 | 截图 |
| --- | --- | --- | --- | --- |
| 居中（无按键） | 0 | **740**（偏左 60px，cam 瞄准含 +0.30 偏移） | −60 | `steer-center.png` |
| 按住 **D** 900ms（静止）/ → 900ms（移动） | **+3.5** | **614 / 622** | **−186 / −178（左）** | `steer-right.png` |
| 按住 **A** 1600ms（静止）/ ← 900ms（移动） | **−3.5** | **921 / 927** | **+121 / +127（右）** | `steer-left.png` |

- **结论**：按右（D/→）车滑向画面**左**侧；按左（A/←）车滑向画面**右**侧——**左右相反**。位移幅度约 120–180 px（可见，但方向反）。
- 线索（供 root 定位）：`src/track.js` 头部注释「World: +X right, +Y up, +Z forward；right = normalize(T.z, 0, -T.x)」——相机位于骑手后方朝 **+Z** 看时，世界 +X 实际是**屏幕左**；而 `main.js:1712-1718` 的「v3.0 (QA follow-up)」`camLatDrift = -b.lat*0.62` 与 `lookLat = b.lat * -0.65 + 0.30 + b.steer*0.15` 按「+lat=屏幕右」补偿，结果把骑手推向相反侧。建议：翻转相机横向跟随/lookLat 的符号（或把 R 取反），再复测 D→右、A→左、静止/移动、触控右/左、手机双击冲刺方向、以及 auto-align/门 lat 的左右一致性。
- 影响：键盘、触控、手机双击冲刺、觉醒自动对准/门位共享同一 lat 语义；玩家按右会向左闪避/找门，属可感知操作缺陷。**非视觉白爆/穿模，但按任务「转向可见性」重点应判 FAIL 并修。**

## 3. FAIL-2（低）→ 已修复关闭（旧构建 `6e0978e5` 现象；修复复验见附录）

- 实测：等待 `poseCD` 清零（2.6s）后按 P 暂停 → 按 T：`mode=pause, poseT=0, poseCD=0`（无姿态，`signature-pause.png` 为暂停画面）；拍照中按 T：`photo=true, poseT=0.5`（正常）。
- 代码：`main.js:2193 doSignature()` 条件 `S.mode !== 'play' || S.photo || S.poseCD > 0` → 暂停被拦；photo 由 `onKeyDown` 另一分支（2701 行直接 `S.poseT=0.5`）放行。任务/验收要求「T：… 暂停/拍照中 T 亦可用」→ 暂停分支需同样放行（或在 pause 分支设 `S.poseT=0.5`），否则请把口径改为仅拍照可用。
- **T 每人不同（通过）**：`SIGNATURE_POSES` 19 键、JSON 去重 **19/19**；运行时小鲸/M4/Claude `poseT≈0.77–0.80` 且特性名不同（`signature-deepseek/m4/photo.png`）。

## 4. B. 转向可见 / 四方向键

| 项 | 结果 | 证据 |
| --- | --- | --- |
| 可见横移（38% 跟随） | ⚠️ FAIL-1 方向反 | 见 §2（幅度可见；方向相反；居中偏左 60px） |
| ↑ 油门 / ↓ 地面刹车 | ✅ PASS | ↑ 900ms：16→125.1 km/h；↓ 900ms：→75.9 km/h |
| 空中 ↓ 后空翻不刹车 | ✅ PASS | 起速 94.1 → 84.7 km/h（未掉到 7 m/s）；`flipStyle=back`、flip −3.78 |
| 空中 ↑ 前空翻 | ✅ PASS | `flipStyle=front`、flip +3.5 |
| 星落（S/↓ + Space） | ✅ PASS | slam=true；落地 +120；banner「星落猛击 · STAR SLAM +120 +1092 ×6 · 稳落 +62 · 星落」；`slam.png` |
| 超级跳（W/↑ + Space） | ✅ PASS | vy 普通 9.91 / 超级 11.90；真实 W+Space 120ms 后 vy=8.81（≈11.9−g·t） |
| 空中 ↓ 后空翻方向/得分 | ✅ PASS | 落地「后空翻 360° BACK FLIP +360」；`air-backflip.png` |

## 5. C. 24 动作 / 组合键 / 招式表

- 招式表：24 = 空中花式 7 + 跳跃落地 6 + 位移滑翔 2 + 墙面天顶 4 + 特技招牌 3 + 星爆觉醒 2；24 行渲染、M4 题词/计分；`pause-moves.png`、`mobile-pause-moves.png`。
- 真实键盘/触控验证：二段跳、三段跳（小鲸/GPT 3；醍醐 2；jumps 1/2/3）、超级跳、星落、冲刺、滑翔、星旋 360/720、星翻/前/后空翻（方向与符号）、双花式（+720，`twin` banner）、蹬墙跳（WALL KICK +480）、墙舞（wall）、翘头（wheelie）、超人（superman）、T（19 套）；`triple-jump.png`、`dash.png`、`glide.png`、`spin-720-1080.png`、`wall-dance.png`、`wheelie.png`、`superman.png`。
- 311 项 `v30-actions-test.mjs` 覆盖：双 720、三 1+2=1080 / 2+1=960、四 2+2=1320、稳落归正/半翻不判稳落、倒悬 +80、墙 tick 12 封顶、+160 星圈、slam、glide、dash、traits；**全部 311/311 PASS**。
- WARN-C1：真实操作未达 1080（3 跳+滑翔+持续 D：maxSpin **18.4 rad≈1054°**，差 1080 阈值 18.85 rad 约 0.45 rad；本次只结算到 720「星旋 720° ×2」）；三/四花式与 960/1320 由单元测试覆盖，未做真实操作复现。若需「真实可打 1080」，可再放宽一档或加长 3 跳滞空；非阻塞。

## 6. D. 19 特性

- 19/19：特性名、HUD `traitChip`（`✦ 名字`）、角色面板 `.c-trait` 行齐全；`maxJumps`：小鲸 3、GPT 3、其余 2；`comboCap` Kimi **10**、其余 8；默认 deepseek；`c-ultra` = deepseek、minimax-m4；切角色即时刷新（traitChip/面板/规格随角色变）。
- 运行代表：小鲸 3 跳；GPT 3 跳；醍醐稳落 **+62**（40×1.25+12，slam 落地实测）；Nvidia 星爆时长 **2.53s**（2.2×1.15）且觉醒切入；M4 时长 2.97s/门槛 0.55；Opus 时长 2.64s/门槛 0.52；Kimi 上限 10。
- 其余特性（猫猫转向 1.15/滑翔 .36、Claude 连击窗 1.5、鲸尾星圈 1.32、Copilot 门 1.3、Grok 空中 1.28、豆包星屑 1.5、文心/醍醐稳落、海螺/GLM 墙顶 1.3/1.22、千问门 1.2、QwQ 花式 1.22、元宝总分 1.12 等）通过 `traits.mods` 配置 + 311 测试验证；未逐项做真机计分对比（如实记录）。

## 7. E. 星爆点按 + 幻想觉醒（重点）

| 项 | 结果 | 证据 |
| --- | --- | --- |
| 能量不足（<14%） | ✅ PASS | 能量 0.10 点按：burst t=0；feed「星爆能量不足 · 多过门/吃星屑/穿星圈充能」 |
| 普通星爆（未达门槛） | ✅ PASS | 能量 0.40：burst t=1.93、dur 2.2、cut=false、无 awaken、cam 3rd；`burst-normal.png` |
| 小鲸觉醒（0.95） | ✅ PASS | cut 0.94s、cutKind=awaken、0.3× 慢动作+3/4 近景；头像 24,543B、名字「鲸鱼娘」、EN DEEPSEEK、台词「深呼吸——这次要跃得更高」、特性「鲸跃三段」；HUD/侧栏/触控 hidden/opacity 0；`awaken-deepseek.png`、`-2.png`、`-after.png` |
| **觉醒近门（无 MISS/自动对准）** | ✅ PASS | 距门 8m、lat −1.7（门 lat 0.93）触发：cut 期间 lat −1.70→−1.59→…→−0.23 自动靠门；过门 **PERFECT+300**、gates 0→1、**combo 1→3（未断）**、**全程无 MISS**；cut≈0.94s 后回 3rd；feed 最终「PERFECT+300 · ×1」；`awaken-gate.png` |
| 遮字/过曝 | ✅ PASS（含 WARN-C2） | 觉醒帧 meanL 86.7/80.0/38.7、>245 像素 0%–1.47%、p95 227；名字/台词/特性无遮挡；仅「幻想觉醒」标题局部被斜切亮刃扫过（仍可读）→ WARN-C2；移动端竖屏 `mobile-awaken.png` 同名/台词完整 |
| M4 觉醒 | ✅ PASS | 0.52 能量不切（<0.55）；0.58 → cut、dur **2.97s**、台词「场记板落下，全场看我开拍」、特性「导演的加长镜」、ultra=true；`awaken-m4.png` |
| Opus 觉醒 | ✅ PASS | 0.45 不切；0.55 → cut、dur **2.64s**、台词「小黄牌收起来——现在听我的」、特性「花火觉醒」；门槛 0.52 生效 |
| 1st 觉醒/恢复 | ✅ PASS | 1st 下触发：cut 期间 awakenOpen/cutT=0.74（cutCam 3/4 近景）；结束回 `cameraMode=1st`、cut=0、无残留；`awaken-1st.png`、`-after.png` |
| 暂停/拍照清理 | ✅ PASS | 觉醒中 P：cutT=0/awaken=false/is-awaken 移除/body 干净/paused；恢复后 burst 继续（t=1.22）不重新切入；H：photo=true、cut=0、awaken=false；`pause-during-awaken.png`、`photo-during-awaken.png` |
| 连击计时暂停冻结 | ✅ PASS | `comboDeadline` 暂停前后完全相等 |
| reduced-motion | ✅ PASS | cutT=0、无 awaken、无 is-awaken、cam 3rd；burst t=1.92/dur 2.2 正常；`awaken-reduced.png` |
| 再按星爆无效 | ⏭️ SKIP | 未单独复测「再按无效」；普通星爆/门槛/时长已验 |

## 8. F. MAX ULTRA 模型 / 性能 / 低端

- **模型**：`ultra-deepseek.png`（星冠/星环/鲸辫/披帛/珍珠星链/星露，面部清晰无遮挡）；`ultra-m4.png`（导演星环+场记板+星冠/金穗/红纱，面部清晰）；calls：小鲸 228（photo+glance）/232（auto 场景）、M4 246、Claude 232、Gemini 217、醍醐 197；场景 auto calls 232/tris 764,065（较 v2.2 201/726,597 增加，符合 MAX ULTRA 新模型+动作系统）。
- **性能（1600×900，ultra，预热≥1.8s）**

| 场景 | fps | p95 | p99 | max | >33ms | calls / tris |
| --- | --- | --- | --- | --- | --- | --- |
| auto | **60.0** | 16.7 | 16.8 | 16.8 | 0 | 232 / 764,065 |
| ultra | **60.0** | 16.7 | 16.8 | 16.8 | 0 | — |
| 7 ghosts | **60.0** | 16.7 | 16.8 | 16.8 | 0 | 267 / 879,981 |
| 侧壁+动作+7 星影 | **60.0** | 16.7 | 16.8 | 16.8 | 0 | 276 / 893,187 |
| lite（?low=1） | **60.0** | 16.7 | 16.8 | 16.8 | 0 | 218 / 764,052（dpr 0.68，1088×612） |
| auto + CPU 6× | 22.0（3s 均值） | 116.6 | 116.7 | 116.7 | 28 | 终态 lite / autoDpr 0.78 / dpr 0.53 / canvas 848×477 |

- **自动降档（CPU 6×）**：首降 **1.32s**→balanced、**2.56s**→lite、DPR 0.58@4.21s、0.53@5.44s；终态 22–23.5 fps；单调无震荡；短边 477≥420；画面不糊（`low-auto-cpu6.png`）。CPU 6× 为极端单线程，真实低端 GPU 未测（SKIP）。
- **启动**：ready 12.9 s（较 v2.2 +2.4s；gzip 解压+module+预载；Act I 先显示）；线上 7.5 s。

## 9. G. 移动端 390×844

- 6 键（视角/星翻/特技 + 跳跃/滑翔/星爆）3×2 + 左右转向：键间/键与 HUD **零重叠**；HUD 上移（hud bottom 678）与键（top 720）间隔 42px；语音气泡 y522–582（不压 HUD 585/键）；`mobile-play.png`、`mobile-voice.png`；overflowX=0。
- **多指（CDP 真实触点）**：按住右+点跳跃：右=true & 跳跃=true 同时保持，lat 1.75→2.83→3.5，air y 1.21→2.04 active、jumps=1；松开其一另一保留（不互清）；右+滑翔同时 true；双击 → 冲刺 Δlat 3.07、dashCD 0.7；点按星爆 → 觉醒切入（cut/awaken/is-awaken，`mobile-awaken.png`）；双段跳 jumps=2；暂停（单列、24 行可滚动 3275/774）、日志（12 姐妹/31 credits/双链接）、无 reload（nav=1）、console 0。

## 10. H. 联机回归（:8791，2 浏览器 + 7 原生 WS）

| 项 | 结果 | 证据 |
| --- | --- | --- |
| 双端加入/开骑 | ✅ PASS | 房间 6VLX；B `?room=` 自动加入+play **2.17s**；players 2；`coop-b-auto.png` |
| ghost 前/后/上墙 | ✅ PASS | 前：myS 159.5、ghost 182.3（≈22.8m）visible/fade1/label；后：全隐/0；上墙：A/B lat 2.65、angle 1.25；A 见 B ghost `visible, lat 2.65, pos y=3.861`；`coop-ahead/behind/wall.png` |
| 共鸣 Lv.2 | ✅ PASS | 真实 5 门：res 38→57→71→84→98→**Lv.2/10**；双端 `{gates:9,orbs:40,resonance:12,level:2}`；双端日志「★ 星海共鸣 Lv.2」；B feed 共鸣；`coop-resonance(-a).png` |
| emote / 离开 | ✅ PASS | 双端「v30甲：漂亮！」；离开后 ghost 消失/日志见 drop 记录 |
| drop 重连 | ✅ PASS | **1004ms** 自动重连（players 2、mode play、ghost 1）；A 日志「星旅-ZZ 离开房间/加入同骑」；重连后 B real gate → gates 10→12 双端一致、A 日志 PERFECT；emote A 可见；`coop-reconnect.png` |
| 7 ghosts + 性能 | ✅ PASS | 8 人满员/ghostCount 7；**60.0 fps / p95 16.7 / p99 16.7 / 0 帧 >33ms**；calls 236/766,905（采样末 ghost 在后方；可见时刻 3/7→8 人房间）；`coop-7ghosts-wall.png` |
| 控制台/线上 | ✅ PASS | coopA/B/online console 0；线上 ready 7.54s、v3.0/19 卡/24 圈、beacon、`online-play.png` |

## 11. MAX ULTRA 4K 包（最终版，已验）

- URL：`https://download2.chu-2.moe/omega/omega-max-ultra-v3.0.zip`；**HEAD 200**、`content-length 12,430,037`、`application/zip`、etag `7733c3d5…`；GET 实测 **12,430,037 B（3.0 s）/ SHA256 `ae28e01d0e3a6714e5a99274c8b226d1f66a34a954057899d5f7249ece0aae59`**；`.sha256` 文本 = 同 SHA + 文件名。
- **16 文件**：**8×3840×2160**（4K，小鲸/M4 各 4 张）+ **2×1024×1024**（头像）+ README（2,464 字，v3.0）/CREDITS（8,565 字，v3.0）/NOTICE（6,729 字，v3.0）/LICENSE-ASSETS（3,548 字，v3.0）/LICENSE（MIT）/BLENDER-HD-ROADMAP（4,258 字；v2.2→v2.3 路线）；抽样解码全部正常；旧 `42262cec` 已作废。
- 游戏内链接：更新日志/暂停同时给出 HD v2.2 与 MAX ULTRA v3.0（`F.links` 实测两项）；无 TBD。

## 12. WARN（4）与 SKIP（4）

**WARN**
1. **C1（中，动作）**：真实 1080 未达——3 跳+滑翔+D 最大 **18.4 rad≈1054°**（差 0.45 rad），本次结算到「星旋 720° ×2」；三/四花式、1080/960/1320 由 311 测试覆盖；真实操作未复现 1080/三/四花式。
2. **C2（低，视觉）**：觉醒标题「幻想觉醒」局部被斜切亮刃扫过、顶部 meta 小字在亮刃下偏淡；名字/台词/特性清晰，无过曝（>245 ≤1.47%）。
3. **D1（低）**：CPU 6× 极端单线程下 auto 需 1.32s 首降、2.56s 到 lite、5.44s 到 DPR 0.53，终态 22–23.5fps；真实低端 GPU/真机未测。
4. **A1（信息）**：启动 ready 12.9 s（较 v2.2 +~2.4s）；角色/特性/动作预载更重，Act I 先显示。

**SKIP**
1. 再按星爆无效、photo 内 V/B 换机位、半翻/未回正不判稳落（由 311 测试覆盖，未逐项真机复现）；
2. 真机触屏/真实音频/全屏/120–144Hz/Safari-Firefox/真实断网；
3. 真实低端 GPU（仅 CPU 6× 限速）+ 线上未重复双端（同 SHA 本地 H 已过）；
4. 「core 170」独立脚本未找到（已跑 core 包 32/32）；三/四花式、1080 真实操作。

## 13. 结论与建议（初版；最终结论见 `qa-v30-addendum.md`）

- **可交付性**：功能面非常完整（觉醒免 MISS/自动对准/时长/清理、19 特性、24 动作、MAX ULTRA 模型与 4K 包、移动多指/6 键/HUD 上移、60fps/自动降档、联机 H 全过），**但 FAIL-1（左右转向画面相反）是可感知操作缺陷，建议修复后再发版**；FAIL-2（暂停 T）为低优先，可与任务口径对齐或小修。
- **修复建议（FAIL-1）**：将相机横向跟随/lookLat 的符号按「+lat 在屏幕右侧」统一（或翻转 R 语义），并同步门/auto-align/触控/冲刺的方向；修后复测建议用本报告同一探针（静止 s=200：D→rider x>800、A→x<800；移动与触控同）＋截图对比。
- **修复建议（FAIL-2）**：pause 分支放行 T（如 `S.poseT=0.5; S.poseCD=0`，与 photo 分支一致），或更新任务口径为「拍照可用」。
- **其余**：1080/三/四花式可选项；觉醒标题亮刃可略微避开文字；暂无需其它改动。
- **测试环境说明**：本报告基于冻结/线上 `6e0978e5…`；测试期间本地出现新构建（`a6707e50`→`26bc162b`，`src/main.js` 11:43 修改中），若其为转向/T 修复，请发新 SHA 我复验（同一探针约 3–5 分钟）。

## 14. 截图索引（54 张旧构建 + 12 张 task-21 复验 = 66 张，`omega/shots/qa-lab-v30-*.png`）

qa-lab-v30-7ghosts.png, qa-lab-v30-act1.png, qa-lab-v30-air-backflip.png, qa-lab-v30-awaken-1st-after.png, qa-lab-v30-awaken-1st.png, qa-lab-v30-awaken-deepseek-2.png, qa-lab-v30-awaken-deepseek-after.png, qa-lab-v30-awaken-deepseek.png, qa-lab-v30-awaken-gate.png, qa-lab-v30-awaken-m4.png, qa-lab-v30-awaken-reduced.png, qa-lab-v30-burst-normal.png, qa-lab-v30-changelog-v30.png, qa-lab-v30-char-panel-traits.png, qa-lab-v30-coop-7ghosts-wall.png, qa-lab-v30-coop-ahead.png, qa-lab-v30-coop-b-auto.png, qa-lab-v30-coop-behind.png, qa-lab-v30-coop-reconnect.png, qa-lab-v30-coop-resonance-a.png, qa-lab-v30-coop-resonance.png, qa-lab-v30-coop-wall-b.png, qa-lab-v30-coop-wall.png, qa-lab-v30-dash.png, qa-lab-v30-glide.png, qa-lab-v30-low-auto-cpu6.png, qa-lab-v30-low-lite.png, qa-lab-v30-mobile-awaken.png, qa-lab-v30-mobile-changelog.png, qa-lab-v30-mobile-pause-moves.png, qa-lab-v30-mobile-play.png, qa-lab-v30-mobile-voice.png, qa-lab-v30-online-play.png, qa-lab-v30-pause-during-awaken.png, qa-lab-v30-pause-moves-bottom.png, qa-lab-v30-pause-moves.png, qa-lab-v30-photo-during-awaken.png, qa-lab-v30-play-start.png, qa-lab-v30-scene-tunnel-wall.png, qa-lab-v30-signature-deepseek.png, qa-lab-v30-signature-m4.png, qa-lab-v30-signature-pause.png, qa-lab-v30-signature-photo.png, qa-lab-v30-slam.png, qa-lab-v30-spin-720-1080.png, qa-lab-v30-steer-center.png, qa-lab-v30-steer-left.png, qa-lab-v30-steer-right.png, qa-lab-v30-superman.png, qa-lab-v30-triple-jump.png, qa-lab-v30-ultra-deepseek.png, qa-lab-v30-ultra-m4.png, qa-lab-v30-wall-dance.png, qa-lab-v30-wheelie.png

> 说明：`steer-center/right/left.png` 为 FAIL-1 的对比图（按 → 车在画面左）；`awaken-*.png` 为觉醒/1st/reduced/M4/近门；`ultra-deepseek/m4.png` 为 MAX ULTRA 写真；`mobile-*.png` 为 6 键/觉醒/暂停招式表/日志/语音；`coop-*.png` 为联机；`online-play.png` 为线上冒烟；`signature-pause.png` 为 FAIL-2 现场（暂停中 T 无姿态）。


