# v3.0 修复构建定向复验（Addendum · task-21）——FAIL-1 / FAIL-2 关闭

> QA：`qa-lab`（只读，未改源码/未部署）。**复验时间：2026-12-15 11:4x–12:0x（Asia/Shanghai）**。
> **最终构建**：本地 `omega/index.html` = **1,022,421 B**，SHA256 **`26bc162bea7209b230adde0653e925f4d4375ec5395385862a8ab1d3b368b1a5`**（gzip9 实测 716,425 B；root 报 720,040 B；mtime 11:43:23）；`public/index.html` = 同 SHA/同字节；本地 dev `:8791` 同 SHA/同字节；线上 **https://play.linyucion.com/** 的 `/` 与 `/download` node fetch 实测 **1,022,421 B / 同 SHA**（浏览器含平台 beacon，root 实测 1,022,788 B；Worker **`69e54c46-7ca9-428b-b9e7-d505ee0b108d`**）；`/api/health` 200。旧 `6e0978e5` 已作废。
> **MAX ULTRA 最终包不变**：HEAD 200、`12,430,037 B`、etag `7733c3d5…`（前一轮已验 SHA `ae28e01d…` / 16 文件 / 8×4K+2×1024+6 文档；本轮未重复下载）。
> 探针/数据：`dev/qa-lab-v30-recheck.mjs` → `qa-lab-v30-recheck.json`（沿用 `qa-lab-v30-follow*.mjs` 的 `playerPos.project(camera)` 屏幕坐标探针）；新截图 **12 张**：`shots/qa-lab-v30-recheck-*.png`（累计 v3.0 截图 **66 张**）。
> 环境：Chromium 153 无头 + GPU ANGLE RTX 4060 Ti，1600×900；移动端 390×844 @2x（CDP 真实多点触控）；`file://` + `:8791` + 线上；console 0。

**修订后结果：PASS 52 / FAIL 0 / WARN 4 / SKIP 4**（FAIL-1、FAIL-2 关闭；WARN 沿用；另见 §5 低优先观察）。

---

## 1. FAIL-1（转向左右相反）→ 已修复，PASS

**探针**：`playerPos.clone().project(camera)` → 屏幕 x；1600×900 屏幕中心 800；移动端 390 宽中心 195（基准骑手 x≈139/166）。

| 操作 | lat | 骑手屏幕 x | 方向判定 | 证据 |
| --- | --- | --- | --- | --- |
| 静止 s=200 居中 | 0 | **743** | 基准（偏左 57px） | `recheck-steer-center.png` |
| 静止 **D** 900ms | **−3.5** | **930**（>743，>800） | ✅ 右 | `recheck-steer-right.png`（骑手在路面右侧） |
| 静止 **A** 1600ms | **+3.5** | **605**（<743，<800） | ✅ 左 | `recheck-steer-left.png`（骑手在路面左侧） |
| 移动 **→** 900ms（s=150, 24） | **−3.5** | **927** | ✅ 右 | `recheck-steer-arrow-right.png` |
| 移动 **←** 900ms | **+3.5** | **623** | ✅ 左 | `recheck-steer-arrow-left.png` |
| 键盘双击 **D**（冲刺） | 0→**−3.07** | 770→**895** | ✅ 右；dashCD 0.7 | `recheck-steer-*` |
| 键盘双击 **A**（冲刺） | 0→**+3.07** | 770→**649** | ✅ 左；dashCD 0.7 | — |
| 触控 **▶** 750ms（390 宽） | **−3.49** | 139→**284** | ✅ 右 | `recheck-mobile-play.png` |
| 触控 **◀** 750ms | **+3.49** | 139→**42** | ✅ 左 | — |
| 手机双击 **▶** 冲刺 | 0→**−3.5** | 166→**308** | ✅ 右；dashCD 0.67 | — |
| 手机双击 **◀** 冲刺 | 0→**+3.5** | 167→**33** | ✅ 左；dashCD 0.67 | — |

- **结论**：D/→/触控右/**双击右** → lat 为负且画面**右移**；A/←/触控左/双击左 → lat 为正且画面**左移**；静止与移动一致；居中 x 随路段 743–770（偏左 30–57px，可接受；见 §5）。
- **自动对准/门位方向（近门觉醒）**：门 s=354、**lat −0.34（画面右）**；从 lat **+1.7（画面左）** 触发觉醒 → cut 期间 lat 1.69→1.65，随后自动对准穿越到 **−0.3 → −0.53 → −0.71**（向门侧右滑）；**gates 1→2、combo 5→7、feed「PERFECT+1500 · ×5」、score 1284→2952、全程无 MISS**；cut≈0.84s→0，回 3rd；`recheck-awaken-gate.png`。→ 方向语义与按键一致，没有「按右往左躲门」。

## 2. FAIL-2（暂停 T 无效）→ 已修复，PASS

| 场景 | 结果 | 证据 |
| --- | --- | --- |
| P 暂停 → T（`poseCD` 已清零） | ✅ `mode=pause, poseT=0.5, poseCD=0`；暂停中姿态保持（120ms 后仍 0.5）；恢复后 900–1300ms 内 `poseT→0` 回正 | `recheck-pause-T.png`（暂停卡片）；`recheck-pause-T-pose.png`（QA 仅隐藏暂停层露出姿态，未改源码）；`recheck-photo-T.png` |
| play T | ✅ `poseT=0.78` | — |
| photo T | ✅ `photo=true, poseT=0.5` | — |
| 19 套 T 唯一性 | ✅ 前轮：`SIGNATURE_POSES` 19 项、JSON 去重 19/19；小鲸/M4/Claude 特性名不同 | 前报告 §3 |

## 3. 快速回归（新构建 26bc162b）

| 项 | 结果 | 数据 |
| --- | --- | --- |
| 启动/版本 | ✅ | v3.0/幻想狂想曲；bootError=null；默认 deepseek（鲸跃三段）；moves 24、招式表 rows 24、19 卡；console 全 0 |
| auto（预热后 2s） | ✅ | **60.0 fps / p95 16.7 / p99 16.8 / max 16.8，0 帧 >33ms**（179 帧）；calls 232 / tris 764,065 |
| 7 ghosts | ✅ | **60.0 fps / p95 16.7 / p99 16.8，0>33**（180 帧）；ghostCount 7 |
| lite（?low=1） | ✅ | **60.0 fps / p95 16.7 / 0>33**；dpr 0.68、canvas 1088×612、calls 218/tris 764,052 |
| 觉醒免 MISS / 自动对准 | ✅ | 见 §1（PERFECT、combo 5→7、无 MISS） |
| 1st 觉醒/恢复 | ✅ | cut：`awakenOpen=true, cutT=0.74`（camMode 保持 1st、切入渲染走 cutCam）；结束：`cameraMode=1st, cutT=0, awakenOpen=false`；`recheck-awaken-1st.png`、`-after.png` |
| 暂停清理 | ✅ | 觉醒中 P：`mode=pause, cutT=0, awakenOpen=false, is-awaken=false` |
| reduced-motion | ✅ | `cutT=0, awakenOpen=false, is-awaken=false, cameraMode=3rd`（点按星爆仍生效） |
| 移动端 6 键/多指 | ✅ | 键间与 HUD 无重叠（HUD bottom 678 vs 键 top 720，42px）；**CDP 右+跳跃同时保持**：right=true & jump=true，lat −2→−3.22，air y 1.4→2.03，jumps=1；overflowX=0；nav=1；`recheck-mobile-play.png` |
| 日志/链接 | ✅（前轮） | 上一构建已验：v3.0 标题/7,173 字/tbd=0/12 姐妹/31 credits/HD+MAX ULTRA 双链；本轮未改相关代码，启动时 links 仅在打开日志后渲染 |
| H 联机 | ✅（不重跑） | 前轮 6VLX 已过（双端/ghost 前/后/上墙/共鸣 Lv.2/drop 1004ms/8 人 7 ghosts 60fps）；本轮只改控制符号与暂停 T，dev 已为新 SHA；未重复双端 |
| MAX ULTRA 包 | ✅（HEAD 确认） | HEAD 200、12,430,037 B、etag 7733c3d5（与前轮最终包一致） |

> 前轮已过、本轮未重复：19 特性全表、24 动作全表（含 1080/三/四花式由 311 测试覆盖）、MAX ULTRA 实机观感/4K 包、H 联机、日志/暂停布局、CPU6 降档（代码未动）；探针脚本与数据保留在 `dev/qa-lab-v30*.mjs/.json`。

## 4. WARN / SKIP（沿用前报告）

**WARN（4，均低优先）**：① 真实 1080 未达（前轮 3 跳+滑翔 max 18.4 rad≈1054°，差 0.45 rad；1080/960/1320 由 311 项测试覆盖；三/四花式真实操作未复现）；② 觉醒标题「幻想觉醒」局部被亮刃扫过/meta 小字偏淡（名字/台词清晰、无过曝）；③ CPU 6× 极端参考（1.32s 首降→lite@2.56s→DPR 0.53、22–23.5fps；真实低端 GPU 未测）；④ 启动 ready 12.9s（线上 7.5s）。

**SKIP（4）**：再按星爆无效/photo 内 V/B/半翻不判稳落逐项真机；真机触屏/音频/全屏/高刷/Safari-Firefox/真实断网；真实低端 GPU 与线上双端（同 SHA 本地 H 已过）；「core 170」脚本未找到（core 包 32/32）。

## 5. 低优先观察（新增，不阻塞）

- **居中偏左 30–57px**：静止 s=200 居中 x=743（偏左 57px），s=150 居中 x≈770（偏左 30px）；源于 `lookLat` 常数 `+0.30`（前轮相同参数）。方向与幅度已正确，可接受；若要严格居中可把常数微调至约 0.15–0.2。
- **暂停中 T 的画面**：暂停卡片覆盖骑手，正常暂停界面看不到姿态本体（状态 `poseT=0.5` 生效、恢复衰减）；本附录用「QA 仅隐藏暂停层」截图 `recheck-pause-T-pose.png` 佐证姿态确实应用；如希望玩家可见，可考虑暂停时让骑手区域露出或加小提示。（非缺陷，体验建议）

## 6. 截图索引（新增 12 张，`qa-lab-v30-recheck-*.png`）

`steer-center, steer-right, steer-left, steer-arrow-right, steer-arrow-left, pause-T, pause-T-pose, photo-T, awaken-gate, awaken-1st, awaken-1st-after, mobile-play`（均带 `qa-lab-v30-recheck-` 前缀与 `.png` 后缀）。累计 v3.0 截图 **66 张**（前报告 54 + 本附录 12）。

## 7. 结论

**新构建 `26bc162b…`（1,022,421 B / 线上 1,022,788 B / Worker `69e54c46…`）通过定向复验：FAIL-1（转向左右相反）与 FAIL-2（暂停 T 无效）均已关闭；快速回归（auto/7ghosts/lite/9 键多指/觉醒免 MISS/1st/暂停清理/reduced）全部通过；无新 FAIL。修订计数：PASS 52 / FAIL 0 / WARN 4 / SKIP 4（另 2 条低优先观察）。可交付、同步公开仓库与 Release。**

> 说明：`qa-v30-report.md` 主体数据基于旧构建 `6e0978e5…`（保留作历史记录）；**以本附录为最终结论与最终 SHA**；报告头部已加注最终状态与计数。
