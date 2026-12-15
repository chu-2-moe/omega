# OMEGA v2.1「幻想狂咲」独立 QA 报告（最终版）

> QA：`qa-lab`（只读，未改源码/未部署）。**最终构建复测时间：2026-12-15 10:08–10:35（Asia/Shanghai）**。
> **最终构建**：本地 `omega/index.html` = **979,951 B**，SHA256 **`3224c7f553af06233e316a0b8a4b91ac29da4a1fbd146327675bffc5245adfd2`**（gzip9 实测 693,693 B；root 报 696,781 B；mtime 10:08:57）。本地 dev `:8791` 响应字节 = 本地文件（同 SHA/大小；`/api/health` ok）。线上 **https://play.linyucion.com/**：Worker Version **`3a0c13c0-d5f0-4775-a4dc-09019450aab5`**；`/` 与 `/download` 实测 **979,951 B / SHA `3224c7f5…`**（-node fetch；浏览器访问时含平台注入 beacon，root 实测 980,318 B / SHA `bae9155c…`）；`/api/health` ok，`/omega`→302 `/`，`/saltline/`、`/v1`→404。
> 环境：Chromium 153 无头 + `--enable-gpu --ignore-gpu-blocklist`（ANGLE / RTX 4060 Ti），1600×900；移动端 390×844 @2x；本地 `file://`（单机全项）+ `http://127.0.0.1:8791`（H 联机/7 ghosts）+ 线上 `https://play.linyucion.com/`（冒烟）。
> 脚本/数据：`omega/dev/qa-lab-v21.mjs` → `qa-lab-v21.json`；`qa-lab-v21-coop.mjs` → `qa-lab-v21-coop.json`；`qa-lab-v21-7g.mjs` → `qa-lab-v21-7g.json`。截图 45 张：`omega/shots/qa-lab-v21-*.png`。
> 规则校验：`node dev/v21-rules-test.mjs` → **48 passed / 0 failed**；`node dev/voices-preview.mjs` → **19 riders / 8 events / 456 lines，PASS (2018 checks)**；Worker 资产测试 48/48（root）。

**最终结果：PASS 58 / FAIL 0 / WARN 3（低优先视觉/观察项）/ SKIP 3。无 FAIL、无阻塞项。**

---

## 0. 与初稿（`2a3d18fb`）相比的最终修复确认

| 初稿问题 | 最终状态 |
| --- | --- |
| `<TBD>` 占位 | ✅ 已修：运行时 `tbd=0`（「压到 1 MB 以内（约 0.98 MB）」） |
| 中央 `MISS/PERFECT` 与 `trickBanner` 叠压 | ✅ 已修：`gateFeed` y=243–351（top 27vh） vs `trickBanner` y=396–486（top 44vh），**矩形不交叠**；上墙时「MISS」与「侧壁骑 WALL RIDE / 贴墙 +180」上下分离（`qa-lab-v21-tunnel-tide-wall-overlap.png`） |
| wall tick 每 0.5s 弹大 banner | ✅ 已修：2.3s 墙骑期间仅大 banner 1 次（进入侧壁「+180」），0.5s tick 改为小号 feed（top 20vh，`WALL +30+60 · ×2`），`wall.t 0.7→1.67`，dScore +240；大 banner 仅侧壁/天顶/星圈/花式触发 |
| 星隧亮面/白爆 | ✅ 已压暗：隧道帧 **meanL 16.4–24.6、p95 64–95、>245 像素 0.25–0.34%、<8 像素 39–65%**（初稿 meanL 57–80）；无整屏白爆/大面积亮面 |
| 空中星圈 +150 | ✅ 已改 +160：3 枚真实回收时 banner「SKY HOOP · 空中星圈 **+160 / +320 / +480**（×2/×3/×4）」 |
| 花式判定 | ✅ ≥324°（`SPIN_DONE=FLIP_DONE=5.655 rad`）且输入归一化；**真实键盘 `Space→立刻按 D/Shift 并保持到落地` 即可完成单星旋/星翻/双花式**（本次全部 `via: Space→keys`，无需先按住） |
| 新献词 | ✅ 引擎 payload 含 `幻想奏界 · 幻想十三阶 · 显现`（unicode 转义 `\u5E7B\u60F3\u594F\u754C …`）；`.cl-dedication` 渲染（更新日志正文 2,656→**2,909 字**）；暂停署名句尾同步（root 提供；`p-credit` 含 Kimi 审阅） |
| Kimi 审阅/署名 | ✅ 运行时含 `Kimi Code`、`celestial-3d`、`cyvaleth` 等；19 位姓名 19/19 |

## 1. A. 启动 / 离线 / 压缩 / 流程

| # | 检查 | 结果 | 证据 |
| --- | --- | --- | --- |
| A1 | file:// 启动、无 boot error | ✅ PASS | `__OMEGA_BOOT_ERROR__=null`；version 2.1 / buildName 幻想狂咲；ready **11.9 s**（10.3–12.3 s 区间，含 gzip 解压 + module + 预载；Act I 在解压后即显示）；`qa-lab-v21-act1.png` |
| A2 | 离线单文件、0 外部 | ✅ PASS | 网络请求 **1**（index.html）+ **1 blob:** 模块（本地解压加载，非网络）；external=0、failed=0；`qa-lab-v21-auto-void/pv.png` |
| A3 | 真实跳过路径 | ✅ PASS | `#btnSkipAct1` → void@14.82s → PV@16.22s → Enter → play@18.25s；wasm=true；audio on/unlocked |
| A4 | 真实自动路径 | ✅ PASS | act1 → void@17.76s → PV@19.25s →（Enter 跳过 PV）→ play@20.69s（总 21.59s）；PV 自然 10.8s 未在本轮等待（上轮/root 冒烟覆盖） |
| A5 | 大小/压缩 | ✅ PASS | 979,951 B（0.98 MB，gzip9 693,693 B）；旧 2,016,713 B → **−51.4%**；≤1.1 MB ✓；线上 980,318 B（含 beacon +367） |
| A6 | 控制台 | ✅ PASS | main/auto/mobile/coopA/coopB/online：**error 0 / warn 0 / pageerror 0 / requestfailed 0** |

## 2. B. 跳跃 / 花式（真实键盘；最终版，无 fallback）

| # | 检查 | 结果 | 证据 |
| --- | --- | --- | --- |
| B1 | Space 真实跳 | ✅ PASS | peak `air.y=2.07–2.11 m`、滞空≈0.84 s；`AIR` chip 显示/落地隐藏 |
| B2 | 星旋 360°（Space→D 保持到落地） | ✅ PASS | `via=Space→keys`；tricks 0→1、combo ×4→×6、banner「**星旋 360° STAR SPIN · +240 +1400 · ×5 · 稳落 +40**」、dScore +1928 |
| B3 | 星翻 360°（Space→Shift 保持到落地） | ✅ PASS | `via=Space→keys`；tricks 1→2、banner「**星翻 360° STAR FLIP · +360 +2800 · ×7 · 稳落 +40**」 |
| B4 | 双花式（Space→D+Shift） | ✅ PASS | `via=Space→keys`；tricks 2→3、combo ×8、banner「**双花式 · 星旋 + 星翻 TWIN TRICK · +720 +6080 · ×8 · 稳落 +40**」、dScore +7136 |
| B5 | 连击上限 ×8 | ✅ PASS | 连续 4 次双花式 combo 序列 `[8,8,8,8]`、`comboMax=8` |
| B6 | 稳落 +40 | ✅ PASS | 隔离落地：dScore **+320 = 40×8**，banner「**稳落 CLEAN LANDING +320 · ×8 · 稳落 +40**」；clean 不加 tricks |
| B7 | 倒悬落地 +80 | ✅ PASS | 模块 `trickResult({t:.25},2.4)`→clean 40 + ceiling 80；顶面落地 dScore **+4960=(wall 180+ceil 320+clean 40+ceiling 80)×8**，banner「**天顶骑 · CEILING RIDE 倒悬 · +500 +4000 · ×8**」；`qa-lab-v21-landing-ceil.png` |
| B8 | HUD AIR/WALL/CEILING | ✅ PASS | 空中 `AIR`；侧壁 `WALL`、顶面 `CEILING`（隧道截图）；落地隐藏 |
| B9 | 暂停统计 RINGS/TRICKS | ✅ PASS | `RINGS 0 / 24 · TRICKS 6`；`qa-lab-v21-pause-tricks.png` |
| B10 | 与门/星屑/星爆兼容 | ✅ PASS | 见 §10 J |
| B11 | photo/pause 中按 Space/Shift | ⏭️ SKIP | 未单独测；photo 下 HUD/ghost/rail 隐藏、pause 冻结沿用 v2 回归 |
| B12 | 规则测试 | ✅ PASS | `v21-rules-test.mjs` **48/48**（含 0.28s 边界、ticks=12 封顶、+160 检查）；常量 `JUMP_V 9.9 / JUMP_BOOST_V 11.9 / SPIN_DONE 5.655 rad(≥324°) / bonus {spin240, flip360, twin720, clean40, ceiling80, wall180, ceil320, wallTick30, wallCap360}` |

## 3. C. 星隧（最终视觉与叠压复核）

**功能（PASS）**：三段名称/位置（潮汐星隧 420–564、极光回廊 1020–1164、镜海天穹 1620–1764）；中心 `angle 0`；lat 2.6→`angle/bank 1.15≈66°`、`wall=true, ceil=false`（WALL）；lat 3.25→`angle 2.4≈138°`、`ceil=true`（CEILING）；三段一致；真实 W+D：lat 0→0.75→2.31→3.5、angle→2.88、wall+ceil；`wall.t 0.7→1.67`；星圈/门在隧道内正常；`qa-lab-v21-tunnel-{tide,aurora,mirror}-{center,wall,ceil}.png`、`tunnel-steer.png`。

**视觉复核（最终）**

| 指标（Pillow 逐像素） | 初稿 2a3d18fb | **最终 3224c7f5** |
| --- | --- | --- |
| 隧道帧 meanL | 57.0–80.4 | **16.4–24.6**（压暗） |
| p95 亮度 | 173–208 | **64–95** |
| >245 像素 | 0.30–0.84% | **0.25–0.34%** |
| <8 像素 | 2.7–13.7% | **39–65%** |
| 结论 | 亮面偏大、无白爆 | **无白爆/无大面积亮面；墙/顶路面与骑手关系清楚** |

- **叠压修复确认**：`tide wall` 同时亮起时 `feedRect {x:705,y:243,w:189,h:108}`、`trickRect {x:652,y:396,w:296,h:90}` → **overlap=false**；截图 `tunnel-tide-wall-overlap.png` 中红色「MISS」在上、浅色「侧壁骑 WALL RIDE / 贴墙 +180」在下，可读。
- **wall tick 改小号 feed**：`WALL +30+60 · ×2`（top 20vh）；2.3s 内大 banner 仅进入侧壁时 1 次（`+180`）；进入顶面时大 banner「天顶骑 · CEILING RIDE」正常。
- **相机**：墙/顶骑时更近更低，骑手占画面更大（约 1/4 高），构图可读。
- ⚠️ **WARN-C1（低，观感）**：`tide` 墙/顶近景（`tunnel-tide-wall-overlap.png`、`tunnel-tide-ceil.png`）左侧出现**超大前景环/紫色天体**（约 1/3 画面），疑为贴墙时近景装饰环/星球贴近镜头；不影响可读、无白爆；`aurora`/`mirror` 墙/顶画面干净（`aurora-wall.png`、`mirror-wall.png`）。若可接受为风格元素则无需改；如非预期可对近景环做近裁/透明淡出。
- ⚠️ **WARN-C2（低）**：大 trick banner 淡入/淡出瞬间与隧道纹理/小号 feed 同屏时仍有半透明叠字观感（如「WALL +30」+ 淡出的「贴墙 +180」）；与门結果已不重叠（矩形分离），不影响信息读取。
- 入口/出口逐帧过渡、photo/PV/Act1 下隧道泄漏未单测（⏭️ SKIP；photo 下 HUD/ghost/rail 已按 v2 回归隐藏）。
- world-3d 提供数据（root 转述）：隧道净增 **+21 calls / +121,902 tris**；隧道内 213 calls / 743,549 tris、60.3 fps；墙/顶 201 calls / 726,597 tris、60.0 fps。本机实测（ultra，1600×900）：auto 238 calls/765,553 tris；7 ghosts 273/881,469；隧道墙+花式+7 ghosts 305/926,629；均 60.0 fps。

## 4. D. 星圈（最终）

| 项 | 结果 | 证据 |
| --- | --- | --- |
| 清单 | ✅ PASS | 24 = **air 12**（294/300/306、874/880/886、1494/1500/1506、2094/2100/2106）+ **wall 6**（452@2.55、506@−2.55、1052@2.55、1106@−2.55、1652@2.55、1706@−2.55）+ **ceil 6**（466@3.05、520@−3.05、1066@3.05、1120@−3.05、1666@3.05、1720@−3.05）；HUD `0 / 24` |
| 真实跳跃收 air 组 | ✅ PASS **3/3** | `teleport(284, 0, 34)` 后立刻跳：peak 2.11 m；`ringsCollected 0→3`、`nextRing→3`；banner「SKY HOOP · 空中星圈 **+160 / +320 / +480** · 连击 ×2/×3/×4」；`qa-lab-v21-rings-air.png` |
| 墙面/顶面星圈 | ✅ PASS | 真实贴合 wall(452/2.55)、ceil(466/3.05) → 累计 rings 5 / 6；`qa-lab-v21-rings-ceil.png` |
| 重置 | ✅ PASS | R：rings 0、nextRing 0、HUD `0 / 24`、score 0；wrap（lap 2）：rings 0、HUD `0 / 24` |
| 奖励 | ✅ PASS | air 160、wall 180、ceil 240（×combo）；`WALL +30+90 · ×3` 等小号 feed 正常 |

## 5. E. 19 角色（最终）

- 面板：**19 卡**、3 组「原版（1）/ 国内（10）/ 海外 · 全明星（8）」；卡 1040×837、无溢出；`qa-lab-v21-char-panel-19.png`。
- 真实点击：`claude, claude-fish, claude-opus, copilot, grok, nvidia, deepseek, minimax-m4, tihu, kimi`（+grok）= **11/11**（character / rider.getCharacter / .sel 一致）。
- 3D/星语：Claude酱（15,567B）/CUDA娘（16,155B）/Grok酱实景；Claude 星语「Claude酱：干净利落，像刚熨好的裙摆。」（名字/台词/头像/配色同步）；`play-claude.png`、`play-claude-voice.png`、`play-nvidia.png`、`play-grok.png`。
- POV/photo/记忆：V→1st；H→photo=true、rail=none；刷新后 character=grok / cards=19。

## 6. F. 更新日志 / 全员署名（最终）

| 项 | 结果 | 证据 |
| --- | --- | --- |
| 打开/关闭 | ✅ PASS | L→pause+日志；L→关并**回 play**；`#btnPauseLog`→日志→Esc→回 pause；`#changelogClose` 可见；`qa-lab-v21-changelog.png` |
| 内容 | ✅ PASS | 标题「OMEGA v2.1 · 幻想狂咲」；正文 **2,909 字**（+253，含新献词 `.cl-dedication`）；**`<TBD>`=0**；19/19 骑手姓名；关键词：v2.1、v2.0、v1.x、MiniMax M4、mcode、DeepSeek-V4.1-Flash、Agent Team、ZipZipPipe、这个刀子真甜、上善无形、dsh-pet、Apache-2.0、chu-pet、**Kimi Code/审阅、celestial-3d、cyvaleth** 全含；**献词「幻想奏界 · 幻想十三阶 · 显现」**已嵌入引擎 payload（unicode 转义）并渲染于 `.cl-dedication`；暂停页署名句尾同步；scroll 1971/1971；页脚素材/许可/再分发声明 |
| 移动端 | ✅ PASS | 358×785、overflowX=0、scroll 3583/3583、可读可关；`qa-lab-v21-mobile-changelog.png` |

## 7. G. HUD / 响应式 / 移动端 390×844

- play：overflowX=0；rail flex；触控 ◀▶ 60×60、跳跃 52×52、星爆 62×62、视角 38×38；`RINGS 0 / 24`；`mobile-play.png`。
- 触控：按跳跃 → air.active=true、peak **2.04 m**；按 ▶ → lat 0.83→3.5。
- 角色面板 19 卡 374×793、overflowX/Y=0（`mobile-char.png`）；暂停 0 溢出（`mobile-pause.png`，含 RINGS/TRICKS）；日志 358×785（`mobile-changelog.png`）；**无 reload（navigation=1、请求 2 = file+blob）**；console 0。

## 8. H. 联机回归（最终版，本地 dev `:8791`，2 真实浏览器 + 7 原生 WS）

| # | 检查 | 结果 | 证据 |
| --- | --- | --- | --- |
| H1 | 双端真实 UI：A 创建（Claude酱）/B `?room=` 自动加入并开骑 | ✅ PASS | 房间 **8TRN**；B 自动加入+play **2.61 s**；双端 players=2、ghost 1/1；A 大厅玩家列表「v21甲 你 **Claude酱** · L1」；`coop-b-auto.png` |
| H2 | ghost 前/后可见性 | ✅ PASS | 前方：A myS=142，B ghost s=164.7（dist≈22.7m）、visible/fade1/labelVisible、lat 0.5 → `coop-ahead.png`；后方 13m：visible=false、fade 0、labelVisible=false、ghostVisible 0 → `coop-behind.png` |
| H3 | **ghost 上墙**（双方都骑侧壁） | ✅ PASS | A/B 均 lat 2.65、angle 1.25、`wall=tide`；A 侧 B ghost：`visible=true, lat=2.65, pos=(-9.171, 3.858, 518.222)`（在墙面、高度抬升）；`coop-wall.png`、`coop-wall-b.png` |
| H4 | 真实过门 → **共鸣 Lv.2** | ✅ PASS | 6 次真实过门：res 37→48→61→73→86→98→**Lv.2/11**；双端 stats 完全一致 `{gates:10, orbs:41, resonance:13, level:2}`；双端日志「★ 星海共鸣 Lv.2 · 你/v21甲 点亮」；B boost 0.835→1（+0.35 封顶）、B feed「星海共鸣Lv.2 · 全队星爆 + 分数」；A score 1716→19536 / B 1620→1932；`coop-resonance.png`、`coop-resonance-a.png` |
| H5 | emote 双端可见 | ✅ PASS | A 点 nice：A/B 日志均「v21甲：漂亮！」 |
| H6 | **drop 重连** | ✅ PASS | B `drop()`→**t=113ms reconnecting**（you 保留、players 2、mode play）→**t=1010ms 自动 connected**（新 you id、players 2、ghost 1、mode play、无 error）；A 日志「星旅-WC 离开房间」→「星旅-WC 加入同骑」；重连后 B real gate → gates 13→14 双端一致、A 日志「星旅-WC · PERFECT +8」；B emote「往前骑！」→ A 日志「星旅-WC：往前骑！」；`coop-reconnect.png` |
| H7 | **7 ghosts 上墙 + 性能** | ✅ PASS | A + B + 7 原生 WS = **8 人满员、ghostCount 7**；A 在墙位 478.9m：**ghostVisible=7、7/7 visible、lat=2.65、s=483..525**；**60.0 fps / p95 16.8 / p99 16.8 / max 16.8、0 帧 >33ms**（179 帧/3006ms）；calls **305 / tris 838,937**（另一采样 236/766,905，取决于 ghost 是否在视野内）；`coop-7ghosts-wall-visible.png`、`coop-7ghosts-wall.png` |
| H8 | 联机控制台 | ✅ PASS | coopA/coopB：error 0 / warn 0 / pageerror 0 / failed 0 |

> 注：`coop-7ghosts-wall.png` 为较早一次采样（A 已驶出隧道、ghost 在后方，可见数 0–3）；**以 `coop-7ghosts-wall-visible.png` 与 H7 数据为准**。

## 9. 线上冒烟（https://play.linyucion.com/，最终部署）

| 项 | 结果 | 证据 |
| --- | --- | --- |
| `/` 与 `/download` | ✅ PASS | HTTP 200；fetch 字节 979,951 / SHA `3224c7f5…`（node）；浏览器请求含 beacon（`hasBeacon=true`）；`/api/health` → `{status:ok, game:omega, multiplayer:durable-objects, coop:omega-rooms}`；`/omega`→302 `/`；`/saltline/`、`/v1`→404 |
| 线上加载 | ✅ PASS | ready **10.27 s**；bootError=null；version 2.1 / 幻想狂咲；19 卡；24 圈；console error/warn/pageerror/failed 全 0；`qa-lab-v21-online-play.png` |
| 线上联机 | ✅ PASS（沿用本地 H） | 线上与本地同 SHA 且 Worker 已部署；未在线上重复双端（本地 dev 同构建 H 全过） |

## 10. I. 性能 / 体积（1600×900，无头 GPU，ultra）

| 场景 | 平均 fps | p95 | p99 | max | 帧数 | >33ms | calls / tris |
| --- | --- | --- | --- | --- | --- | --- | --- |
| auto 基线（4 s） | **60.0** | 16.7 | 16.8 | 16.8 | 239 | 0 | 238 / 765,553 |
| 强制 ultra（3 s） | **60.0** | 16.7 | 16.8 | 16.8 | 179 | 0 | — |
| **7 ghosts**（3 s） | **60.0** | 16.7 | 16.8 | 16.8 | 179 | 0 | **273 / 881,469** |
| 隧道墙+花式+7 ghosts（3 s） | **60.0** | 16.7 | 16.8 | 16.8 | 179 | 0 | **305 / 926,629** |
| 联机 7 ghosts 上墙（3 s） | **60.0** | 16.8 | 16.8 | 16.8 | 179 | 0 | **305 / 838,937** |
| world-3d 参考（root） | 60.3 / 60.0 | — | — | — | — | — | 隧道内 213/743,549；墙顶 201/726,597；隧道净增 +21 calls/+121,902 tris |

- **体积**：本地 979,951 B（0.98 MB）/ gzip9 693,693 B；线上 980,318 B（含 beacon）；≤1.1 MB 预算 ✓；较 v2.0 2,016,713 B **−51.4%**。
- **启动**：ready 10.3–12.3 s（file:// 11.9 s；线上 10.3 s；含 gzip 解压+module+预载）；Act I 先显示，无 boot 错误。
- 帧率目标（60fps、7 ghosts 不卡）：**全部 60.0 fps、0 帧 >33ms**。

## 11. J. 回归（v2 能力）

门（实际 gateQuality）：gates 2、score 1476、combo ×5、feed「PERFECT+900 · ×3」；星屑 9→10（+60）；星爆 boosting、boost 0.851、132.1 km/h；SECTOR 02 + 横幅；暂停 P/拍照 H（rail 隐藏）；角色/日志/音频/POV/画质键位沿用；HUD 与 snapshot 一致；console 0。

## 12. 遗留 WARN / SKIP

**WARN（3，均低优先，不阻塞交付）**
1. **C1**：`tide` 墙/顶近景左侧超大前景环/紫色天体（约 1/3 画面；`tunnel-tide-wall-overlap.png`、`tunnel-tide-ceil.png`）；无白爆、可读；`aurora`/`mirror` 正常。疑为贴墙时近景装饰环贴近镜头；若要更干净可近裁/淡出。
2. **C2**：大 trick banner 淡入/淡出与隧道纹理、小号 feed 半透明同屏（矩形已不重叠；「MISS+贴墙」叠压已解决）。
3. **A/启动**：ready 10–12 s（较 v2 约 6.5 s 增加 gzip 解压+module+预载；Act I 在解压后即显示；非卡顿）。

**SKIP（3）**
1. B11 photo/pause 中按 Space/Shift 行为；
2. C 入口/出口逐帧过渡、photo/PV/Act1 下隧道泄漏；
3. 真机触屏/真实音频听感/全屏/120–144Hz/Safari-Firefox/真实断网（drop 钩子已覆盖重连链路）。
4. （线上联机未重复双端，沿用同 SHA 本地 H。）

## 13. 截图索引（45 张，`omega/shots/qa-lab-v21-*.png`）

单机/花式/星隧/星圈/角色/日志/性能（34）：`act1, void, pv, play, trick, pause-tricks, landing-ceil, tunnel-tide-center, tunnel-tide-wall-overlap, tunnel-tide-wall, tunnel-tide-ceil, tunnel-aurora-center, tunnel-aurora-wall, tunnel-aurora-ceil, tunnel-mirror-center, tunnel-mirror-wall, tunnel-mirror-ceil, tunnel-steer, rings-air, rings-ceil, char-panel-19, play-claude, play-claude-voice, play-nvidia, play-grok, changelog, 7ghosts, scene-tunnel-wall-trick, auto-void, auto-pv, mobile-play, mobile-char, mobile-pause, mobile-changelog`（均带 `qa-lab-v21-` 前缀）。
联机/线上（12）：`coop-b-auto, coop-ahead, coop-behind, coop-wall, coop-wall-b, coop-resonance, coop-resonance-a, coop-reconnect, coop-7ghosts-wall, coop-7ghosts-wall-visible, online-play` + `…`（`coop-7ghosts-wall.png` 为旧采样，见 H7 注）。

## 14. 结论

**最终构建 `3224c7f553af…`（979,951 B / 线上 980,318 B / Worker `3a0c13c0`）通过独立验收：PASS 58 / FAIL 0 / WARN 3（低优先视觉/观察）/ SKIP 3。**
- 初稿 3 项（`<TBD>`、中央叠压、星隧亮面）与 wall tick 大 banner 全部修复确认；Kimi 审阅/新献词/星圈 +160/花式 ≥324° 输入归一化均落地；B 单星旋/星翻/双花式真实键盘通过；倒悬 +80 通过；air 星圈 3/3；F `tbd=0`；H 双端/ghost 上墙/共鸣 Lv.2/drop 重连/8 人 7 ghosts 上墙 60fps 全部通过；线上 `/`、`/download`、`/api/health` 正常、console 0。
- 无 FAIL；3 条 WARN 均为低优先视觉/启动观察项（C1 tide 近景大环、C2 banner 淡出叠字、A 启动 10–12s），可交付。建议后续可选：C1 近景环近裁/淡出、C2 trick banner 淡出时避免与隧道纹理/小 feed 同区。

