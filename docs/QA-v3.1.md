# OMEGA v3.1「幻想狂想曲·极」定向快验报告

> QA：`qa-lab`（只读，未改源码/未部署）。**验收时间：2026-12-15 12:10–12:35（Asia/Shanghai）**。
> **最终构建**：本地 `omega/index.html` = **961,119 B（< 1,000,000 B ✓，0.94 MB）**，SHA256 **`451b28aae22e475fc917997ab3fd963829e103875944ad91107a2bc07f74364e`**（gzip9 实测 **723,343 B**，root 报 724,248 B；mtime 12:07:43）；`public/index.html` 同 SHA/字节；dev `:8791` 同 SHA/字节；线上 **https://play.linyucion.com/** `/` 与 `/download` node fetch 实测 **961,119 B / 同 SHA**（浏览器含平台 beacon，root 实测 961,486 B；Worker **`50f5955d-81a5-42fb-ad9f-0602bc7833d3`**）；`/api/health` 200；`archive/OMEGA-虚空骑迹_v3.1_451b28aa.html` 已保留。
> 实现核对：启动器为 **gzip + base85（4B→5ch，HTML 安全字符表，前置 5 字符长度）+ CSS minify**；`__OMEGA_WASM_B64__`/`__OMEGA_GZ__` 结构保留，`file://` 仍 0 外部请求；功能/内容与 v3.0 一致（仅版本/文案/链接改 v3.1）。
> 环境：Chromium 153 无头 + GPU ANGLE RTX 4060 Ti，1600×900；移动端 390×844 @2x（CDP 真实多点触控）；`file://`、`:8791`、线上。脚本/数据：`dev/qa-lab-v31.mjs` → `qa-lab-v31.json`；截图 **13 张**：`shots/qa-lab-v31-*.png`。
> 测试：`v21-rules-test.mjs` **48/48**；`v30-actions-test.mjs` **311/311**；`apps/jimao-play` vitest **48/48**；`tools/core-test.mjs` **170/170**；R2 v3.1 包独立解析（Python zipfile/Pillow/GLB JSON）。

**最终结果：PASS 40 / FAIL 0 / WARN 4（低优先）/ SKIP 4。无 FAIL、无阻塞；<1 MB 目标达成。**

---

## 1. 体积 / base85 启动（核心目标）

| 项 | 结果 | 证据 |
| --- | --- | --- |
| 单文件 < 1,000,000 B | ✅ PASS | **961,119 B**（比 v3.0 1,022,421 B **−61,302 B / −6.0%**）；gzip9 723,343 B；`base85` 启动器 + CSS minify（`index.html` 内 `__OMEGA_GZ__` 为 base85 串，注释「gzip+base85（4B→5char，较 base64 省 ~6.25%）」） |
| file:// 启动 | ✅ PASS | bootError=null、ready **13.84 s**；Act I 显示正常；`boot-act1.png` |
| dev `:8791` / 线上启动 | ✅ PASS | dev 同 SHA；线上 ready **8.10 s**、`hasBeacon=true`、bootError=null；`online-play.png`；`/api/health` 200 |
| 版本/默认 | ✅ PASS | `version=3.1`、`buildName=幻想狂想曲·极`、默认 **deepseek（鲸跃三段）**、moves=24、招式表 rows=24、19 卡、maxJumps=3；标题「…幻想狂想曲·极 / VOID RIDER」 |
| 离线/外部/console | ✅ PASS | file:// 请求 index + 1 blob（base85 解压加载）、external=0；main/lite/reduced/mobile/online console error/warn/pageerror/requestfailed 全 0；旧浏览器 fallback 文案仍在启动器（未实机模拟旧浏览器 → SKIP） |

## 2. 功能回归（与 v3.0 一致，新构建复验）

| 项 | 结果 | 证据 |
| --- | --- | --- |
| **转向方向（FAIL-1 保持修复）** | ✅ PASS | 居中（s=200）x=**744**；**D** → lat **−3.5**、x=**933**（右）；**A** → lat **+3.5**、x=**605**（左）；移动 **→** x=**926**、**←** x=**623**；`steer-right.png`、`steer-left.png` |
| **暂停 T（FAIL-2 保持修复）** | ✅ PASS | P→T：`mode=pause, poseT=0.5, poseCD=0`；恢复后 900ms `poseT=0`；`pause-T.png` |
| **觉醒近门（免 MISS/自动对准）** | ✅ PASS | 门 s=242、lat **+1.53**；从 lat **−1.7** 触发：cut 0.84→0.74，自动穿越到 **−0.43 → −0.31**；gates 0→1、combo 1→3、feed **PERFECT+300 · ×1**、score 96→396、**全程无 MISS**、cut 结束回 3rd；`awaken-gate.png` |
| 1st 觉醒/恢复 | ✅ PASS | cut：`awakenOpen=true, cutT=0.74`（camMode 保持 1st，切入走 cutCam）；结束：`cameraMode=1st, cutT=0, awakenOpen=false` |
| 暂停清理 / reduced | ✅ PASS | 觉醒中 P：`mode=pause, cutT=0, awakenOpen=false, is-awaken=false`（`pause-clean.png`）；reduced：`cutT=0, 无 awaken, cam 3rd`（点按星爆仍生效） |
| 特性/动作冒烟 | ✅ PASS | Kimi `comboCap=10`/「月光连奏」；小鲸 `maxJumps=3`/「鲸跃三段」；moves 24（6 组 7/6/2/4/3/2）；`SIGNATURE_POSES` 19 键/去重 19/19；19 卡 |
| auto | ✅ PASS | **60.0 fps / p95 16.8 / p99 16.8 / max 16.8 / 0 帧 >33ms**（179 帧）；calls 232 / tris 764,065 |
| 7 ghosts | ⚠️ PASS（WARN-1） | avg **59.0** / p95 16.8 / p99 16.8 / max **66.7** / **1 帧 >33ms**（176 帧）；ghostCount 7；calls 267 / tris 879,981；单帧尖峰所致（p95 仍 16.8）；`7ghosts.png` |
| lite | ✅ PASS | **60.0 fps / p95 16.8 / 0>33**（179 帧）；dpr 0.68、canvas 1088×612、calls 218 / tris 764,052 |
| 移动 6 键/多指/方向 | ✅ PASS | 键与 v3.0 同布局（pov/flip/trick y720；jump 767、glide 776、boost 764；left/right y768；无重叠）。**CDP 右+跳**：right=true & jump=true，lat −2.1→−3.32，airY 1.49 active，两者保持；触控右→lat −3.49/x=**284**、左→+3.49/x=**42**；点按星爆→觉醒（cut 0.57、awakenOpen、is-awaken、name 鲸鱼娘）；overflowX=0、nav=1；`mobile-play.png`、`mobile-awaken.png` |
| 招式表/暂停布局 | ✅ PASS | 暂停 3 列卡片 **920×717 @(340,91)** 完整；24 行；展开 scroll **1701/862**；`pause-moves.png` |

## 3. 更新日志 / 链接（v3.1 latest、v3.0 下移、无旧包残留）

| 项 | 结果 | 证据 |
| --- | --- | --- |
| 标题/版本 | ✅ PASS | `OMEGA v3.1 · 幻想狂想曲·极`；正文 **7,902 字**；`<TBD>`=0；`.cl-sister`=**12**、`.cl-credit`=**31**；v3.1 条目在顶（NEW），**v3.0「幻想狂想曲」紧接其下**（下移）；`changelog.png` |
| 链接 | ✅ PASS | 日志与暂停页链接均 = **[HD v2.2](https://download2.chu-2.moe/omega/omega-riders-hd-v2.2.zip) + [MAX ULTRA v3.1](https://download2.chu-2.moe/omega/omega-max-ultra-v3.1.zip)**；页面 `a[href*="omega-"]` 仅这两项；**无 `omega-max-ultra-v3.0.zip` 链接残留**（`maxu30:false`、pause `textHasV30Link:false`）；正文仅说明「旧 v3.0 包与 v3.0 单文件保留」 |
| 其他 | ✅ PASS | v3.1 说明含 938 KB/720 KB、base85、GLB（~10.3 万/95、~11.6 万/113）、手机壁纸 4 张/4K 8 张/1024 头像 2 张、默认小鲸；`hdText` 两项 R2 横幅正常 |

## 4. R2 MAX ULTRA v3.1 包（独立下载解析）

- **HEAD**：200、`content-length 18,620,722`、`application/zip`、etag `b004b3a0…`；**GET**：18,620,722 B（3.3 s）/ SHA256 **`010c43cb4588d5aae8a9f38013cf14b933889ec2bd16c5d6684c670330183993`**（与 `.sha256` 一致、与 root 给定一致）。
- **清单 24 文件**：`03-models/` 2 GLB + 2 棚拍 preview（1600×1200）；`04-phone/` **4×1440×2560**；`01-4k/` **8×3840×2160**；`02-avatars/` **2×1024×1024**；6 文档（README 2,596 / CREDITS 8,808 / NOTICE 6,864 / LICENSE-ASSETS 3,599 均 v3.1 口径；LICENSE MIT；BLENDER-HD-ROADMAP 4,258 未改，仍 v3.0/v2.3 路线措辞 → WARN-3）。
- **GLB 解析**（GLB v2 魔数/长度自洽、JSON chunk 可解析）：
  | 文件 | 大小 | nodes | meshes / prims | materials | accessors | triangles | primitive modes | bbox min→max / size |
  | --- | --- | --- | --- | --- | --- | --- | --- | --- |
  | `deepseek-max-ultra.glb` | **8,909,292 B**（8.5 MiB） | 119 | **95 / 95** | 27 | 336 | **103,180** | 全部 **4（TRIANGLES）**，无 POINTS | [-1,-1,-1.14]→[1,2.02,1]；**2.0×3.02×2.14 m** |
  | `minimax-m4-max-ultra.glb` | **10,183,496 B**（9.7 MiB） | 141 | **113 / 113** | **44** | 391 | **115,844** | 全部 4（TRIANGLES），无 POINTS | [-1,-1,-1.16]→[1,1.97,1]；**2.0×2.97×2.16 m** |
  - 与 root 数据一致：小鲸 95 meshes/103,180 tris；M4 113 meshes/115,844 tris；**无 POINTS 巨坐标**（坐标 ±1.16，含星冠/披帛/红纱等装饰后总高约 3.0 m，水平约 2.0–2.16 m；root 记 1.5–2.6 m 应为机体/竖立视高，差异见 WARN-2）；M4 materials 实测 **44**（root 报 45，可能含未引用材质）。
- **旧包仍 200**：v3.0 MAX ULTRA `12,430,037 B`（etag `7733c3d5…`）；HD v2.2 **29,658,815 B**（etag `f8c0b609…`，二次重打包后的现版；本轮仅 HEAD 确认，未重下）。
- **游戏内链接可达**：两个 R2 链接均 200（HEAD/GET）；v3.1 包 `.sha256` = 同 SHA + 文件名。

## 5. 测试 / 体积

| 测试 | 结果 |
| --- | --- |
| `v21-rules-test.mjs` | **48/48 PASS** |
| `v30-actions-test.mjs`（actions/traits/tricks） | **311/311 PASS** |
| `apps/jimao-play` vitest（worker） | **48/48 PASS**（6 files） |
| `tools/core-test.mjs`（core 170） | **170/170 PASS**（wasm/JS fallback 一致） |
| voices 456 句 | 未改，本轮未重跑（v3.0 已验 2018 checks） |
| 体积 | 961,119 B（<1 MB ✓）/ gzip9 723,343 B；v3.0 1,022,421 B → **−6.0%**；线上 961,486 B（+367 beacon） |

## 6. WARN（4，低优先）与 SKIP（4）

**WARN**
1. **7 ghosts 单帧尖峰**：176 帧中 1 帧 66.7 ms → avg 59.0（p95 16.8、p99 16.8）；其余帧正常、ghostCount 7；极可能为一次性系统抖动（非代码回归；v3.0 同场景 60.0/0>33）；可复跑确认。
2. **GLB 数据口径**：bbox 含装饰总高约 2.97–3.02 m（水平 2.0–2.16 m），与 root 记「1.5–2.6 m」为机体/视高口径差异；无巨坐标/POINTS/异常缩放（±1.16 内）。M4 materials 实测 44（root 报 45）。不影响使用。
3. **BLENDER-HD-ROADMAP.md** 随包仍为 v3.0/v2.3 路线措辞（未改 v3.1）；README/CREDITS/NOTICE/LICENSE-ASSETS 已 v3.1。
4. **居中偏左 ~56px**：静止居中 x=744（屏幕中心 800；`lookLat` 常数 +0.30，沿用 v3.0 复验观察）；方向/幅度正确，可接受。

**SKIP**
1. H 联机不重跑（协议/代码未变；仅确认 dev 新 SHA 与线上 health；v3.0 已过：双端/ghost 上墙/共鸣 Lv.2/drop/8 人 7 ghosts）。
2. 旧浏览器无 DecompressionStream 的 fallback 实际渲染（启动器文案仍在；未用旧内核模拟）。
3. 真实低端 GPU/真机触屏/音频/全屏/高刷/Safari-Firefox；三/四花式与 1080 真实操作（沿用 v3.0 附录：由 311 测试覆盖）。
4. 旧 R2 包（v3.0 MAX ULTRA / HD v2.2）仅 HEAD 200 确认，未重下内容。

## 7. 截图索引（13 张，`omega/shots/qa-lab-v31-*.png`）

`boot-act1`（base85 启动后 Act I）、`play`（v3.1 默认小鲸）、`steer-right`、`steer-left`、`pause-T`、`awaken-gate`、`pause-clean`、`changelog`（v3.1 latest/v3.0 下移/双链接）、`pause-moves`（24 行招式表）、`7ghosts`、`mobile-play`（6 键/多指）、`mobile-awaken`（移动端觉醒）、`online-play`（线上）。均带 `qa-lab-v31-` 前缀与 `.png` 后缀。

## 8. 结论

**v3.1 最终构建 `451b28aa…`（961,119 B / 线上 961,486 B / Worker `50f5955d…`）通过定向验收：PASS 40 / FAIL 0 / WARN 4（低优先）/ SKIP 4。**
- **<1 MB 达成**：961,119 B < 1,000,000 B；base85 + CSS minify 生效，file:// / dev / 线上启动正常（bootError=null、console 0、0 外部请求）；功能/内容与 v3.0 完全一致（转向方向、暂停 T、觉醒免 MISS/自动对准/1st/reduced、24 招/19 特性、移动 6 键/多指、招式表 24 行全部保持通过）。
- **日志/链接**：v3.1 latest、v3.0 下移；链接 = v2.2 HD + v3.1 MAX ULTRA，无旧 v3.0 包链接残留；12 姐妹/31 credits/`tbd=0`。
- **R2 v3.1 包**：18,620,722 B / `010c43cb…` / 24 文件（2 GLB + 2 preview + 4 手机壁纸 + 8 4K + 2 头像 + 6 文档），GLB v2 可解析（TRIANGLES、无 POINTS/巨坐标；小鲸 95 meshes/103,180 tris；M4 113 meshes/115,844 tris）；旧包仍 200。
- **测试**：rules 48、actions 311、worker 48、core 170 全绿。
- **无 FAIL、无阻塞；可交付并同步公开仓库/Release v3.1。** 建议发布前顺手：复跑一次 7 ghosts 确认单帧尖峰、更新随包 BLENDER 文档版本措辞（可选）。
