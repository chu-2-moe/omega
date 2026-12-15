# 更新日志 · Changelog

> 在线玩：<https://play.linyucion.com/>　·　家园 / 工作室：<https://cyvaleth.com/>　·　开源仓库：<https://github.com/chu-2-moe/omega>　·　Release：<https://github.com/chu-2-moe/omega/releases/tag/v3.2>
> 本文件与游戏内更新日志（[`src/changelog.js`](src/changelog.js)）保持同步；改版本号或条目时请同时更新两处。
> 历史单文件构建保存在 [`releases/`](releases/README.md)；当前线上只发布 v3.2，旧版本（v3.1、v3.0、v2.2、v2.1、凌晨 v2.0、QA 候选）作为可下载归档保留。

## v3.2 — 幻想狂想曲·极 · R2 联动 / FANTASY RHAPSODY ULTRA · R2 LIVE

**发布日期**：2026-12-15 · **版本**：3.2.0 · **构建**：972,002 B（约 0.95 MB，< 1 MB；SHA-256 `b4da49b0…`，gzip 729,370 B）· **线上**：972,369 B，Worker `f1da1446…`；R2 目录 `https://download2.chu-2.moe/omega/ultra-v3.2/`

- **网页内「MAX ULTRA 模型库」**（侧栏「模型/ULTRA」/ 暂停菜单 / `U` 键）：小鲸 & M4 的 **GLB / 4K 正面 / 手机壁纸 / 1024 头像** R2 直链一键下载（不用解压整包）+ 整包 17.77 MB；头像/卡片从 R2 载入。
- **「载入实机 ULTRA+」**：网页按需拉取 ~7.4 KB 的 R2 模块并挂到当前骑手——小鲸（外圈双星环 + 12 星 + 珍珠流苏 + 2 星纱长尾 + 10 星露光尘）、M4（导演胶片环 14 齿 + 场记板 + 金穗流苏 + 3 红纱/金线 + 金钻星尘）；载入后自动继续骑，HUD `· ULTRA+`；小鲸↔M4 自动重挂、其他骑手自动卸载、可手动卸载、离线/断网友好失败。
- **单文件仍 < 1 MB**：972,002 B（base85 + CSS 压缩；离线 0 外部请求）；全部 v3.0/v3.1 玩法与修复保留。
- **R2 包 v3.2**：18,629,241 B（17.77 MB）/ 26 文件：2×GLB + 2×预览 + 4×手机壁纸 + 8×4K + 2×1024 头像 + 6 文档 + 2×ULTRA+ 模块；SHA-256 `c6c5e23b…`：<https://download2.chu-2.moe/omega/omega-max-ultra-v3.2.zip>；旧 v3.1/v3.0/HD 包保留。
- **独立 QA**：最终构建 `b4da49b0…` **PASS 42 / FAIL 0 / WARN 4（低优先）/ SKIP 4**（13 张截图；[`docs/QA-v3.2.md`](docs/QA-v3.2.md)）：面板/关闭恢复、11 条 R2 直链 HEAD/大小、线上真实点击 ULTRA+（小鲸 count 4 / M4 count 5）、切角色/卸载/重载、移动 390×844、阻断/离线友好失败、auto/ULTRA+ 实骑/lite/7ghosts 均 60fps、R2 包与 runtime 独立校验；rules 48 / actions 311 / worker 48 / core 170 全过。WARN：头像懒加载略慢、GLB 含装饰约 3.0m 高、居中偏左 ~56px、冷启动 16.6s；ULTRA+ 模块须带 `?v=32f1`（旧 `?v=32` 被 CDN 缓存）；`ultra-v3.2/` 非目录索引页（用面板直链或整包）。

## v3.1 — 幻想狂想曲·极 / FANTASY RHAPSODY ULTRA

**发布日期**：2026-12-15 · **版本**：3.1.0 · **构建**：961,119 B（约 0.94 MB，< 1 MB；SHA-256 `451b28aa…`，gzip 724,248 B）· **线上**：961,486 B，Worker `50f5955d…`

- **单文件重回 < 1 MB**：引擎/Act I 从 base64 改为 **base85**（HTML 安全 85 字符表，4B→5ch，省约 6.25%；gzip 数据不变、前置长度）+ esbuild CSS 压缩；**961,119 B**，全部 24 动作/19 特性/觉醒/小鲸 & M4 MAX ULTRA 实机层保留，离线 0 外部请求。
- **最好的模型放 R2（17.76 MB）**：新增小鲸 & M4 **静态 GLB**（小鲸 8.7 MB / 95 meshes / 103,180 tris / 28 mats；M4 9.9 MB / 113 / 115,844 / 45；骑手+单车完整展示场景，含全部精修件；GLTFExporter 导出、GLTFLoader 复验、棚拍预览）+ **1440×2560 手机壁纸 4 张** + 4K 写真 8 张 + 1024 头像 2 张 + 6 文档，共 24 文件：<https://download2.chu-2.moe/omega/omega-max-ultra-v3.1.zip>（18,620,722 B，SHA-256 `010c43cb…`）。
- **保留 v3.0 全部**：转向方向修复、四方向键、24 动作、19 特性、点按星爆 + DNF 觉醒（慢动/自动对准免 MISS/19 句 M4 台词/1st 切入）、暂停 T、19 套专属招牌、移动 6 键与多指、19 骑手/456 星语/三段星隧/24 星圈/欣赏视角；默认骑手仍为小鲸。
- **保留**：v3.0（26bc162b）、v2.2、v2.1、凌晨 v2.0；旧 v3.0 MAX ULTRA 包与 HD 包继续可下载。

## v3.0 — 幻想狂想曲 / FANTASY RHAPSODY

**发布日期**：2026-12-15 · **版本**：3.0.0 · **构建**：1,022,421 B（SHA-256 `26bc162b…`，gzip 720,040 B）· **线上**：1,022,788 B，Worker `69e54c46…`

**导演 M4 亲笔**：24 动作命名 / 19 特性命名 / 19 句觉醒台词 / 导演手记；**五姐妹独立审阅**：Cursor（Grok 4.7 XHigh）、Antigravity（Gemini 4 Neon XHigh）、Codex（GPT-6 Astra）、Claude Code、Kimi（K3.1 Pro）

- **转向可见 + 四方向键**：第三人称相机只跟 38% 横移（墙/顶 100%），按 A/D 或 ←/→ 车明显左右滑动；↑/↓ 地面油门/刹车、空中前空翻/后空翻（有方向）；←/→ 地面转向、空中星旋；空中 ↓ 不再刹车。
- **24 动作/组合键**：二段跳、三段跳（小鲸/GPT）、超级跳、星落猛击、星闪冲刺（约 2.4m）、星翼滑翔、星旋 360/720/1080、星翻/前空翻/后空翻、双/三/四花式、蹬墙跳、墙舞、翘头、超人飞行、招牌动作（T：19 人 19 套专属姿态）；稳落需归正；暂停可展开 24 行《招式表》。
- **19 特性**：小鲸（默认）「鲸跃三段」、M4「导演的加长镜」、GPT「龙翼展空」、猫猫「猫猫平衡」、Claude「雏菊祝福」、Opus「花火觉醒」、克劳德鱼「鲸尾扫圈」、Copilot「回形针通行」、Grok「恶魔花式」、CUDA「CUDA 加速」、豆包「干饭星屑」、文心「落笔稳收」、醍醐「星芽稳落」、海螺「海螺回响」、GLM「狼耳踏壁」、Kimi「月光连奏」、千问「折扇过门」、QwQ「推理花式」、元宝「招财进宝」。
- **点按星爆 + DNF 式幻想觉醒**：Shift 点按自动冲刺 2.2s（M4 2.97s / Opus 2.64s 满时长）；能量 ≥70%（特性 55%/52%）触发英雄近景硬切（1st 也切）+ 0.3× 慢动作 + 自动对准星门且必 PERFECT + 速度线/光刃/闪光/专属音效 + 头像/名字/19 句觉醒台词/特性名；退出回原视角；reduced-motion 只自动冲刺不切镜头。
- **MAX ULTRA 小鲸 & M4**：小鲸（鲸歌星冠/星环/星纱披帛/珍珠胸链/双股鲸辫/星露）；M4（导演星环/星冠/场记板/金穗肩链/大衣金边/星钻/红纱长尾/星露）；R2 包 `omega-max-ultra-v3.0.zip`（8 × 3840×2160 + 2 × 1024 头像）。
- **移动端**：6 键 3×2、双击方向冲刺、点按星爆、二段跳、多指不互清、HUD 上移。
- **审阅采纳**：觉醒免盲飞/MISS、加时满时长、多指触控、↑/↓ 方向、↓ 空中不刹车、滑翔不压星落、稳落归正、T 专属姿态、招表计分（720/1080·960/1320）、1st 觉醒切入、移动 HUD 等。
- **保留**：v2.2 欣赏视角/回眸头部/拍照暂停/低端 lite/硬件探测/快速降档；v2.1 19 骑手/456 星语/三段星隧/24 星圈；单文件约 1.02 MB、离线 0 外部请求。
- **独立 QA（qa-lab）**：最终构建 `26bc162b…` **PASS 52 / FAIL 0 / WARN 4（低优先）/ SKIP 4**（66 图；[`docs/QA-v3.0.md`](docs/QA-v3.0.md) + [附录](docs/QA-v3.0-ADDENDUM.md)）。初测 2 FAIL（转向左右相反、暂停 T 无效）已修复并复验关闭；auto/ultra 60.0 fps、7 ghosts 60.0、lite 60.0、CPU6 自动降档、觉醒免 MISS、移动多指、H 联机全过。

## v2.2 — 幻想回眸 / FANTASY GLANCE

**发布日期**：2026-12-15 · **版本**：2.2.0 · **构建**：988,362 B（SHA-256 `99e9a484…`，gzip 701,982 B）· **线上**：988,729 B，Worker `b7d4ec4b…`

**姐妹审阅**：Cursor 酱（Grok 4.7 XHigh）× 反重力酱 / Antigravity（Gemini 4 Neon XHigh / Carbon High）× Codex 酱（GPT-6 Astra）× Claude Code 酱 × Kimi 酱（K3.1 Pro）

- **欣赏视角「幻想回眸 / FANTASY GLANCE」**：`B` 开关（退出回到进入前视角）；`V` 循环 第三人称→第一人称→欣赏；正面 3/4 ↔ 侧面缓慢停驻回眸；墙/顶骑、腾空、竖屏自动适配，隧道内沿中轴收窄不穿壳。
- **头部回眸**：欣赏视角里骑手头部以阻尼轻转向镜头（叠加眨眼/转向动画）；减少动态效果时锁定安静 3/4，无抖动/无滚转。
- **拍照 / 暂停 / 移动端**：`H` 冻结后 `V`/`B` 换机位、`H` 或点按 PHOTO MODE 返回；暂停菜单「欣赏视角 · 回眸」实时预览；移动端「视角」键显示 `3RD / 1ST / 回眸`。
- **低端极致优化**：新增 `lite` 档（0.68× 分辨率、反射 0.14、Bloom 0.20、粒子 25%、无径向色散、**绕过 EffectComposer 直出 backbuffer**）；启动时按 GPU/核心/内存探测起跑档；1.4 s 首检、严重掉帧跨两档、`lite` 下动态 DPR（≥0.78，短边 ≥420 px 兜底）；`?low=1` / `?quality=lite` 直达；`Q` 新增 lite；手动画质记忆、切回 auto 恢复硬件档。
- **R2 高清角色包**：19 骑手 × 2 张 2560×1440 回眸写真 + 19 × 512px 头像 + 3240×1866 立绘总览；<https://download2.chu-2.moe/omega/omega-riders-hd-v2.2.zip>（29,658,815 B，SHA256 `6742ac34…`）；不增加单文件体积。
- **姐妹署名**：更新日志 `.cl-sisters`（5 条后记）、31 条 credits、DSH × Blender 插件作者 `sixtysevenlf`。
- **Blender 高模路线**：评估 `sixtysevenlf/dsh-blender-plugin`；v2.3 双轨（本体轻量 + R2 可选 GLB 高模）见 [`docs/BLENDER-HD-ROADMAP.md`](docs/BLENDER-HD-ROADMAP.md)（本轮未安装 Blender/插件，如实说明）。
- **保留 v2.1 全部内容**：19 骑手、456 星语、三段星隧、24 星圈、跳跃/花式、更新日志/全员署名；单文件仍 < 1 MB。

## v2.1 — 幻想狂咲 / FANTASY BLOOM

**发布日期**：2026-12-15 · **版本**：2.1.0 · **导演**：MiniMax M4 × 小鲸（DeepSeek Harness）

> 幻想狂咲不是把特效堆满，而是让每一次腾空都有人接住。三段星隧拆掉地平线，墙和天花板都成了路。跳跃是呼吸，花式是语气，圈圈是标点。六位新骑手坐上后座，这片星海终于热闹起来了。—— 导演 M4

### 新增与变更

- **跳跃与花式骑行**：`Space` 腾空（空中 `A/D` 星旋 360°、`Shift` 星翻 360°）；落地结算连击、稳落 +40、倒悬落地 +80。`Shift` 仍是星爆，`Space` 从星爆改为跳跃。花式转到 ≥ 324°（90% 圈）即按 360° 计。
- **三段星隧**：**潮汐星隧 / TIDE TUNNEL**（420–564 m）、**极光回廊 / AURORA ARCADE**（1020–1164 m）、**镜海天穹 / MIRROR DOME**（1620–1764 m）。中心走廊保持平路，左右外侧车道沿半径 2.6 m 的弧墙上卷：**侧壁骑 WALL RIDE +180**（每 0.5 s +30，封顶 +360）、**天顶骑 CEILING RIDE +320**，可以一路骑到隧道顶 / 倒悬；倒悬落地再 +80。
- **24 枚星圈**：空中圈圈 12 枚（**+160 × 连击**，必须腾空穿过）、墙面星圈 6 枚（+180 × 连击）、顶面星圈 6 枚（+240 × 连击）；穿圈 +0.2 星爆能量、连击 +1。收集触发星环 / 粒子爆发，过圈或重开后重置。
- **补齐 chu-pet 全 17 包角色**：在原有 13 位基础上新增 **Claude酱、克劳德鱼、Opus大小姐、Copilot酱、Grok酱、CUDA娘**，全阵容 **19 位骑手**（原版醍醐 + 17 包 chu-pet + MiniMax M4）；各自拥有头像、程序化 3D 皮肤与别名。
- **星语 456 句**：19 位 × 8 事件 × 3 句；新增 6 位 × 24 句 = **144 句由 MiniMax M4 在 mcode 中亲笔撰写**，其余 312 句沿用 v2.0（mcode + 1214 DeepSeek-V4.1-Flash 按 M4 voice brief 起草、小鲸审校）。
- **梦幻特效**：星隧极光帘幕 / 潮汐星屑 / 倒置镜海、星圈呼吸与爆裂、腾空与落地星环、墙面星屑、星门光幕；全部与 `track.surface` 的墙面/顶面严格对齐。
- **极致小巧**：Act I 与 JS 引擎以 gzip + base64 内嵌，启动时用 `DecompressionStream` 解压；单文件从 2.02 MB → **1 MB 以内（约 0.98 MB）**；离线 `file://` 仍然 **1 请求 / 0 外部请求**；网络 gzip 727 KB → **696,781 B**。
- **极致性能**：1600×900 / auto & ultra、7 位星影同骑 **60.0 fps / p95 16.7 ms**（v2.1 独立 QA 最终构建实测）；隧道侧壁 + 花式 + 7 星影同样 60.0 / 16.7；保留自动画质降档与低帧保护。新增内容仍受 60 fps 预算约束。
- **网页更新日志 & 全员署名**：暂停菜单「更新日志 · 全员署名」或 `L`；含 v2.1/v2.0/v1.x、M4 导演手记、19 位骑手全员署名、AI 协作者（小鲸 / M4 / MiniMax Code / 1214 DeepSeek-V4.1-Flash / Agent Team / Kimi Code）与社区/第三方素材许可。
- **HUD**：`RINGS` 计数、`AIR` / `WALL` / `CEILING` 状态 chip、花式/星圈提示条；暂停统计新增 `RINGS` / `TRICKS`；按键提示与触控（新增「跳跃」）更新。
- **操作变更**：`Space` = 跳跃；`Shift` = 星爆 / 星翻；`L` = 更新日志。其余不变。
- **独立审阅（Kimi酱 / Kimi Code）**：2026-12-15 对 v2.1 文案、署名与规则做独立审阅，指出空中星圈分值口径、花式 360° 判定与测试边界、署名/发布入口不统一等问题，均已修正（星圈 +160、花式 ≥ 324° 计 360°、规则测试 48 项）；后记见 [`CREDITS.md`](CREDITS.md)。
- **M4 的贡献边界**：M4 的导演稿提出星隧/花式/星圈命名与计分建议（`dev/m4-v21-brief.md`）、亲笔撰写 144 句星语；计分以代码与测试最终口径为准（Kimi Code 审阅后统一）。

### 构建与验证（最终 v2.1）

| 项 | 值 |
| --- | --- |
| 单文件 | `index.html` = **979,951 B**（约 0.98 MB；gzip 696,781 B） |
| SHA-256 | `3224c7f553af06233e316a0b8a4b91ac29da4a1fbd146327675bffc5245adfd2` |
| 线上 | `/` 与 `/download` 响应 **980,318 B**（含平台注入 367 B beacon）；Worker Version `3a0c13c0-d5f0-4775-a4dc-09019450aab5` |
| 归档 | [`releases/omega-v2.1-3224c7f5.html`](releases/omega-v2.1-3224c7f5.html)（与 `index.html` 同 SHA） |
| 构建复现 | 在本仓库执行 `npm install && npm run build` 可构建出相同大小与 SHA（Node 22.22.3 / esbuild 0.24.x / three 0.170.0） |
| 核心测试 | `node tools/core-test.mjs` → **170 断言通过**（WASM 与 JS fallback 对拍） |
| 规则测试 | `node dev/v21-rules-test.mjs` → **48 项通过**（星隧表面、花式 ≥324°、星圈分布与分值、侧壁/天顶奖励） |
| 星语校验 | `node dev/voices-preview.mjs` → 19 骑手 / 8 事件 / 456 句 / **2018 检查通过** |
| Worker | 6 文件 **48 测试通过**；`npm run typecheck` 通过；本地 DO E2E **50/50 通过** |
| 独立 QA | **PASS 58 / FAIL 0 / WARN 3（低优先视觉/启动观察）/ SKIP 3**（最终构建 `3224c7f5…`；报告 [`docs/QA-v2.1.md`](docs/QA-v2.1.md)） |

## v2.0 — 匿名同骑 · 13 位骑手 · 312 句星语

**发布日期**：2026-12-15 · **归档构建**：`72e6a97c`（2,016,713 B）、`14ca820b`（1,990,669 B）

- **匿名协同联机 OmegaRoom**：每房一个 SQLite Durable Object、最多 8 人、WebSocket Hibernation、房间「星海共鸣」与 6 句预设短语；`?room=CODE` 自动加入并开骑。
- **单机 / 联机侧栏 + 角色工坊**：`N` 开大厅、`C` 开角色面板；13 位骑手 3D 皮肤与头像；MiniMax M4 新做（原画 / Q 版头像 `06-shoudao`）。
- **星语 312 句**（13 × 8 × 3）：由 mcode 协作（模型 1214 DeepSeek-V4.1-Flash）按 M4 voice brief 起草、小鲸审校；小鲸形象与 3D 配色对齐首发鲸鱼娘网页，并写入 @ZipZipPipe · @这个刀子真甜 · @上善无形 署名。
- **独立 QA**：主轮 PASS 60 / FAIL 0 / WARN 4；最终候选 PASS 29 / FAIL 0 / WARN 2；7 ghosts 60.0 fps / p95 16.7 ms（1600×900 ultra）。
- **历史构建**（永久保留，不删除、不修改）：
  - [`releases/omega-v2.0-72e6a97c.html`](releases/omega-v2.0-72e6a97c.html) — **凌晨首发版**：13 骑手 / 312 星语 / 匿名同骑；含小鲸首发鲸鱼娘新装与 ZipZipPipe 等署名；**无跳跃、无星隧**（2,016,713 B，SHA `72e6a97c…`）。
  - [`releases/omega-v2.0-14ca820b.html`](releases/omega-v2.0-14ca820b.html) — **QA 候选**：鲸鱼娘新装之前的独立 QA 候选，作为历史验收证据保留（1,990,669 B，SHA `14ca820b…`）。

## v1.x — Act I 极限环 → 虚空骑迹

**发布日期**：2026-12-14

- **Act I 纯 SVG 极限环**：89.53 km/h 平路终速、只多 1.16 km/h 的入环余量、0–6.38 g、480 Hz 物理；零外部请求。
- **Act II 手写 WebGL2 星海 + Rust/WASM 物理核心**：星鲸、镜海、星门、星屑与星爆；单文件构建与离线可玩。
- **上线切换**：SALTLINE 归档下架，OMEGA 接棒 `play.linyucion.com`；`/download` 与 `/download/omega` 提供单文件下载。
- 旧版 SALTLINE 不在本公开仓库中（已归档于上游私有仓库）；本仓库不包含其源码或构建。

## 先行说明 / 边界

- v2.1 的完整逐项 QA 报告（**PASS 58 / FAIL 0 / WARN 3 / SKIP 3**）已随仓库分发：[`docs/QA-v2.1.md`](docs/QA-v2.1.md)（45 张截图索引、逐项结果、H 联机与性能数据、遗留 WARN/SKIP）；可复现的单元/规则/星语/Worker/E2E 测试见上表。上一版 QA 仅针对 v2.0 候选 `14ca820b`。
- M4 导演稿中提到的「撞墙/翻车清零连击」等失败规则**未在 v2.1 实现**；当前是正向计分 + 连击自然衰减（约 10 s 无事件降为 ×1）。以实际手感为准。
- 旧浏览器若缺少 `DecompressionStream` 会看到友好提示；建议 Chrome 80+ / Edge / Firefox 113+ / Safari 16.4+ 并启用 WebGL2。
- 历史版本（`releases/`）同样包含公开角色素材（chu-pet、MiniMax M4、社区鲸鱼娘）与原创视觉/文案；[`LICENSE`](LICENSE)、[`LICENSE-ASSETS.md`](LICENSE-ASSETS.md) 与 [`NOTICE.md`](NOTICE.md) 的署名与许可同样适用。

## 许可

- 代码：MIT（[`LICENSE`](LICENSE)）。
- 原创视觉、角色设计、文档与文章：CC BY-NC-SA 4.0（[`LICENSE-ASSETS.md`](LICENSE-ASSETS.md)）。
- 社区/第三方素材：保留各自权利与署名（[`NOTICE.md`](NOTICE.md)）。
