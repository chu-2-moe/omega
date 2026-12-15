# OMEGA / 虚空骑迹

> **一个装进单个 HTML 的 3D 星海骑行游戏。**
> 先骑完 14 米极限环里只多 1.16 km/h 的执念，再遁入虚空——星鲸、镜海、极光、三段星隧与 19 位 AI 娘骑手，一起骑进这片星海。**v3.2「幻想狂想曲·极 · R2 联动」**：单文件仍 **< 1 MB（972,002 B）**；网页内 **MAX ULTRA 模型库**——GLB/4K/手机壁纸/头像 R2 直链一键下载，点「载入实机 ULTRA+」从 R2 载入增强层直接骑；离线照常玩实机 MAX ULTRA。
>
> **OMEGA / Void Rider** — a single-file 3D star-sea cycling game: ride the last 1.16 km/h of a 14 m physics loop, then fall into the void and ride with star whales, star tunnels and 19 AI riders. Hand-written WebGL2 + Rust/WASM. One HTML file, zero external requests, offline playable.

**在线玩**：<https://play.linyucion.com/>　·　**下载单文件**：`/download` 或 `/download/omega`　·　**家园 / 工作室**：<https://cyvaleth.com/>　·　**开源仓库**：<https://github.com/chu-2-moe/omega>　·　**Release**：<https://github.com/chu-2-moe/omega/releases/tag/v3.2>　·　**R2 MAX ULTRA 包 v3.2**：<https://download2.chu-2.moe/omega/omega-max-ultra-v3.2.zip>　·　**R2 高清角色包**：<https://download2.chu-2.moe/omega/omega-riders-hd-v2.2.zip>　·　**当前版本**：v3.2「幻想狂想曲·极 · R2 联动」/ FANTASY RHAPSODY ULTRA · R2 LIVE（2026-12-15）

> **v3.2 构建**：`index.html` = **972,002 B**（约 0.95 MB，**< 1 MB**；gzip 729,370 B，SHA-256 `b4da49b055b995ee135e885924e7ae4ae7572b50107d3f4f4cc6ae75eedf05a9`）；线上 972,369 B（含平台注入 367 B beacon），Worker Version `f1da1446-baf9-4132-a8b9-0b89ba143f14`。
> **代码 MIT · 原创视觉/文档 CC BY-NC-SA 4.0 · 单文件约 0.94 MB（< 1 MB）· 离线 0 外部请求 · R2 MAX ULTRA（GLB/4K/手机壁纸/1024 头像）/ 2K 角色包可选**
> 小鲸 / 鲸鱼娘是**社区二创，非 DeepSeek 官方角色**；再分发请保留 [`CREDITS.md`](CREDITS.md) 与 [`NOTICE.md`](NOTICE.md) 的署名。详见[许可](#许可与署名)。
> **献词**：幻想奏界 · 幻想十三阶 · 显现 —— 献给所有可爱的她们，与我们的家园 [cyvaleth.com](https://cyvaleth.com/) ❤

![OMEGA / 虚空骑迹 v3.0 实机画面](docs/screenshots/01-play-start.jpg)

*1600×900 · ultra · 第三人称追尾：SECTOR 01「虚空海」，GATES / STARDUST / RINGS / DIST 与右侧侧栏。*

---

## 目录

- [这是什么](#这是什么)
- [截图](#截图)
- [v3.2「幻想狂想曲·极 · R2 联动」有什么](#v32幻想狂想曲极--r2-联动有什么)
- [v3.1「幻想狂想曲·极」有什么（历史）](#v31幻想狂想曲极有什么)
- [v3.0「幻想狂想曲」有什么（历史）](#v30幻想狂想曲有什么)
- [v2.2「幻想回眸」有什么（历史）](#v22幻想回眸有什么)
- [v2.1「幻想狂咲」有什么（历史）](#v21幻想狂咲有什么)
- [操作与键位](#操作与键位)
- [玩法与计分](#玩法与计分)
- [匿名协同联机](#匿名协同联机)
- [Act I：物理是真的](#act-i物理是真的)
- [技术栈与单文件构建](#技术栈与单文件构建)
- [性能与画质](#性能与画质)
- [快速开始](#快速开始)
- [测试](#测试)
- [联机 Worker](#联机-worker)
- [仓库结构](#仓库结构)
- [历史版本 / Releases](#历史版本--releases)
- [AI 协作与诚实披露](#ai-协作与诚实披露)
- [许可与署名](#许可与署名)
- [致谢](#致谢)
- [链接](#链接)

---

## 这是什么

打开一个约 0.98 MB 的 HTML 文件，故事会自己开始：

| 幕 | 内容 | 技术 |
| --- | --- | --- |
| **ACT I · 极限环** | 纯 SVG 的 14 米极限环：87.50 km/h 飞行起步 → 2500 W 平路 89.53 km/h → 88.37 km/h 入环门槛 → 环内 0.00–6.38 g → 究极进化「星海」 | 冻结的纯 HTML/CSS/SVG 页面（`act1/index.html`，零 Canvas / 零位图 / 零外部请求），iframe 内嵌 |
| **转场 · 遁入虚空** | 进化后的星海被吸入、放大、白紫闪光 →「遁入虚空 / INTO THE VOID」 | CSS 相机缩放 + 光核/星环/射线动画 |
| **PV · 虚空骑迹** | 约 10.8 秒电影化运镜：星海低掠 → 鲸群/极光 → 环绕骑手正面 → 摆回追尾；4 张标题卡 | 实时 3D 相机脚本 + HTML/CSS 排版 + 程序化渲染 |
| **GAME · 虚空骑行** | 第三人称 / 第一人称骑行：星桥、20 道星门、106 颗星屑、24 枚星圈、三段星隧、跳跃与花式、连击、星爆、4 个自演化 sector、循环圈 | 手写 WebGL2 场景（内联 Three.js r170）+ Rust→WASM 赛道/载具核心 + 程序化 WebAudio |

**一条命令都不用敲**：双击 `index.html` 或访问在线版，故事会自动开始。想快点玩：按 `Enter` 或点「跳过开场」；PV 中再按 `Enter` 跳过。自动流程约 35 秒进入游戏（取决于 3D 预载速度）；跳过会快很多。

> 想要纯 SVG 的前篇：直接打开 [`act1/index.html`](act1/index.html)。它仍是完整独立的页面，未被 OMEGA 修改。

**关于「3A 级」与「单文件」的边界（先说清楚）**：这是一个由**一个人 + AI 小队**完成、单文件、零外部资产的手工项目。我们用 3A 的视听标准要求它——电影化 PV 运镜、ACES + Bloom + 边缘 AA + 胶片颗粒、程序化 3D 角色与星鲸、实时反射的镜海、会随 sector 自演化的奇观——但它不是商业 3A 的体量（没有外部模型/动捕/配音/剧情树），而是一场**可玩的 3A 风 PV + 一段真正能骑进去的星海**。渲染基于内联的 Three.js r170（不是从零重写 WebGL 管线）；场景、模型、材质、后处理链、游戏与物理均为本作自建；没有任何外部图片/模型/音频/字体/请求。

## 截图

> 截图来自 2026-12-15 的最终 v2.1 构建（979,951 B / `3224c7f5…`；1600×900 · GPU · ultra）；`docs/screenshots/` 为公开版压缩 JPG。更多文章配图见 [`docs/article/images/`](docs/article/images/)。

| | |
| --- | --- |
| ![空中星圈与稳落结算](docs/screenshots/02-tricks-clean-landing.jpg) **空中星圈 · 稳落**：穿圈、腾空落地结算与连击倍率 | ![星隧侧壁 / 天顶骑](docs/screenshots/03-tunnel-wall-ride.jpg) **星隧 · 侧壁/天顶骑**：外侧车道卷上墙与天花板 |
| ![镜海天穹星隧](docs/screenshots/08-mirror-tunnel.jpg) **镜海天穹 / MIRROR DOME**：倒置镜海、极光帘与星环 | ![新骑手 Claude酱](docs/screenshots/04-rider-claude.jpg) **19 位骑手**：新加入的 Claude酱（chu-pet 官方角色） |
| ![19 位骑手角色面板](docs/screenshots/05-roster-19.jpg) **角色工坊**：原版 / 国内 / 海外 19 位骑手，选择即生效 | ![星语气泡](docs/screenshots/06-character-whisper.jpg) **星语 Character Whispers**：坐在后座的 Claude酱台词 |
| ![匿名协同联机星影](docs/screenshots/07-coop-ghosts.jpg) **匿名协同联机**：前方星影骑手「星旅-A」与姓名牌（最多 8 人同骑） | ![更新日志与全员署名](docs/screenshots/09-changelog.jpg) **更新日志（`L`）**：v2.1 条目、M4 导演手记与全员署名 |

## v3.2「幻想狂想曲·极 · R2 联动」有什么

- **网页里点一下下载**：按 `U`（侧栏「模型/ULTRA」或暂停菜单）打开 **MAX ULTRA 模型库**：小鲸 & M4 的 **GLB / 4K 正面 / 手机壁纸 / 1024 头像** 全部 R2 直链，点一下直接下载，不用解压整包；也有整包（17.77 MB）与 R2 单文件直链 <https://download2.chu-2.moe/omega/ultra-v3.2/>（仅直链，无目录页）。
- **网页里载入来玩**：点 **「载入实机 ULTRA+」** → 网页按需拉取约 7.4 KB 的 `05-runtime/ultra-plus-v3.2.js`（1–2 秒，需联网）→ 挂到当前骑手：小鲸 = 外圈双星环 + 12 星 + 珍珠流苏 + 2 星纱长尾 + 10 星露光尘；M4 = 导演胶片环（14 齿）+ 场记板 + 金穗流苏 + 3 红纱/金线 + 金钻星尘。载入后自动继续骑，HUD 显示 `· ULTRA+`。
- **切角色 / 卸载 / 离线**：小鲸↔M4 自动重挂、切其他骑手自动卸载、可手动卸载；离线/断网时实机 MAX ULTRA 照常，模块失败只给友好提示、不崩；单文件仍 **972,002 B（< 1 MB）**、离线 0 外部请求。
- **保留 v3.1/v3.0 全部**：24 动作/19 特性/点按星爆 + DNF 觉醒/转向方向修复/暂停 T/19 套招牌/移动 6 键/实机 MAX ULTRA；R2 GLB 模型（小鲸 95 meshes/103,180 tris；M4 113/115,844）、4K 8 张、手机壁纸 4 张、1024 头像 2 张仍在包内。

## v3.1「幻想狂想曲·极」有什么（历史）

- **单文件重回 < 1 MB**：引擎与 Act I 从 base64 改为 **base85**（HTML 安全 85 字符表，4 byte → 5 char，省约 6.25%；gzip 数据不变、前置 5 字符长度）+ esbuild 压缩内联 CSS；**961,119 B（0.94 MB）**，全部 24 动作/19 特性/觉醒/小鲸 & M4 MAX ULTRA 实机层保留，离线 0 外部请求、首屏无额外请求。
- **最好的模型放 R2（17.76 MB，几十 MB 内）**：新增 **小鲸 & M4 MAX ULTRA 静态 GLB** —— `deepseek-max-ultra.glb`（8.7 MB / 95 meshes / 103,180 tris / 28 materials）与 `minimax-m4-max-ultra.glb`（9.9 MB / 113 meshes / 115,844 tris / 45 materials），骑手+单车完整展示场景，含星冠/星环/披帛/鲸辫/红纱/金穗/星露等全部精修件；GLTFExporter 导出、GLTFLoader 复验 + 棚拍预览。
- **手机壁纸 & 写真**：小鲸/M4 各 2 张 **1440×2560** 手机壁纸（正面/觉醒）；8 张 **3840×2160** 4K 精修；2 张 1024 头像；6 份文档（README/CREDITS/NOTICE/LICENSE-ASSETS/LICENSE/BLENDER 路线）；共 24 文件。
- **保留 v3.0 全部**：转向可见且方向正确（A/← 左、D/→ 右）、四方向键、24 动作/组合键、19 特性、点按星爆 + DNF 式幻想觉醒（0.3× 慢动/自动对准免 MISS/19 句 M4 台词/1st 切入/暂停清理）、暂停 T、19 套专属招牌、移动 6 键与多指、19 骑手/456 星语/三段星隧/24 星圈/欣赏视角；默认骑手仍为小鲸。
- **默认用你的模型**：小鲸（DeepSeek 鲸鱼娘）；M4 导演/共同创作者；姐妹审阅与全员署名不变（更新日志 `L` / `CREDITS.md`）。

## v3.0「幻想狂想曲」有什么（历史）

- **转向终于看得见 + 四方向键全可用**：第三人称相机只跟随约 38% 横向位移（墙/顶 100%），按 A/D 或 ←/→ 时车会明显在车道里左右滑动，不再「一直在中间」；↑/↓ 地面油门/刹车、空中前空翻/后空翻（有方向）；←/→ 地面转向、空中星旋。
- **24 种动作与组合键**（M4 命名；暂停菜单可展开《招式表》）：二段跳（空中 Space；小鲸/GPT 可三段跳）、超级跳（W/↑+Space）、星落猛击（S/↓+Space，+120+冲击波）、星闪冲刺（双击 A/D 或 ←/→，侧移约 2.4m）、星翼滑翔（按住 G）、星旋 360/720/1080、星翻 K / 前空翻 ↑ / 后空翻 ↓、双/三/四花式、蹬墙跳、墙舞、翘头、超人飞行、招牌动作（T：19 人 19 套专属姿态）。
- **19 位骑手 19 种真实特性**（M4 命名）：默认骑手 **小鲸**「鲸跃三段」= 3 段跳 + 滑翔；M4「导演的加长镜」觉醒更久更易触发；GPT「龙翼展空」；猫猫「猫猫平衡」；Claude「雏菊祝福」；Opus「花火觉醒」；克劳德鱼「鲸尾扫圈」；Copilot「回形针通行」；Grok「恶魔花式」；CUDA「CUDA 加速」；豆包「干饭星屑」；文心「落笔稳收」；醍醐「星芽稳落」；海螺「海螺回响」；GLM「狼耳踏壁」；Kimi「月光连奏」；千问「折扇过门」；QwQ「推理花式」；元宝「招财进宝」；角色面板逐位写明。
- **点按星爆 + DNF 式幻想觉醒**：Shift 点按一次自动冲刺 2.2s（不用按住；M4 2.97s / Opus 2.64s 按满）；能量 ≥70%（特性 55%/52%）触发：硬切正面 3/4 英雄近景（第一人称也切）、0.3× 慢动作 + 自动对准星门且过门必 PERFECT、全屏速度线/斜切光刃/闪光/专属音效、头像/名字/19 句 M4 亲笔觉醒台词/特性名；退出回原视角；减少动态效果时只自动冲刺不切镜头。
- **MAX ULTRA · 小鲸 & M4**：小鲸（鲸歌星冠/星环/星纱披帛/珍珠胸链/双股鲸辫/星露）；M4（导演星环/星冠/场记板星饰/金穗肩链/大衣金边/星钻/红纱长尾/星露）；合批实现，1600×900 ultra 60fps；R2 包 `omega-max-ultra-v3.0.zip`（8 × 3840×2160 精修/觉醒 + 2 × 1024 头像 + 文档）。
- **移动端**：6 键 3×2（视角/星翻/特技/跳跃/滑翔/星爆）、双击方向冲刺、点按星爆、二段跳、多指不互清；HUD 上移不压键。
- **姐妹与导演审阅**：M4 亲笔 24 动作名/19 特性名/19 句觉醒台词；Cursor、Antigravity、Codex、Claude Code、Kimi 独立审阅 v3.0，采纳觉醒慢动作+免 MISS、加时满时长、多指触控、空翻方向、稳落归正、T 专属姿态、计分口径、第一人称切入、移动 HUD 等；全员署名与后记见更新日志（`L`）与 `CREDITS.md`。
- **保留 v2.2**：欣赏视角/回眸头部、拍照/暂停/移动端、低端 lite 档与硬件探测/快速降档；单文件约 1.02 MB、离线 0 外部请求。

## v2.2「幻想回眸」有什么（历史）

- **欣赏视角 / 幻想回眸**：`B` 开关（退出回到进入前的 3RD/1ST）；`V` 循环 第三人称→第一人称→欣赏；镜头在正面 3/4 与侧面之间缓慢停驻回眸；墙/顶骑、腾空与竖屏自动适配，隧道内沿中轴收窄不穿壳。
- **头部回眸**：欣赏视角里骑手会把头轻轻转向镜头（叠加眨眼/转向动画），真正「回眸看你」；开启「减少动态效果」时锁定安静 3/4、无抖动/无滚转。
- **拍照 / 暂停 / 移动端**：`H` 冻结后可 `V`/`B` 换机位、`H` 或点按 PHOTO MODE 返回；暂停菜单「欣赏视角 · 回眸」实时预览；移动端「视角」键显示 `3RD / 1ST / 回眸`。
- **低端极致优化**：新增 `lite` 档（0.68× 分辨率、反射 0.14、Bloom 0.20、粒子 25%、无径向色散、**绕过 EffectComposer 直出 backbuffer**）；启动时按 GPU/核心/内存自动选起跑档；1.4 s 首次自动降档、严重掉帧跨两档、`lite` 下动态 DPR（≥0.78，短边 ≥420 px 兜底）；`?low=1` / `?quality=lite` 直达；`Q` 循环新增 lite；手动画质记忆、切回 auto 恢复真实硬件档。
- **R2 高清角色包**：19 位骑手 × 2 张 **2560×1440** 回眸写真（正面 3/4 + 侧面）+ 19 × 512px 头像 + 3240×1866 立绘总览；<https://download2.chu-2.moe/omega/omega-riders-hd-v2.2.zip>（29,658,815 B，SHA256 `6742ac34…`）；不增加单文件体积。
- **姐妹审阅与署名**：Cursor 酱（Grok 4.7 XHigh）、反重力酱 / Antigravity（Gemini 4 Neon XHigh / Carbon High）、Codex 酱（GPT-6 Astra）、Claude Code 酱、Kimi 酱（K3.1 Pro）参与回眸镜头与低端优化审阅；5 条后记、31 条 credits 与 DSH × Blender 插件作者 `sixtysevenlf` 均写入更新日志与 `CREDITS.md`。
- **Blender 高模路线**：评估 [`sixtysevenlf/dsh-blender-plugin`](https://github.com/sixtysevenlf/dsh-blender-plugin)（GLB/FBX/OBJ、渲染验收、装配审计、无头作业）；v2.3 双轨计划见 [`docs/BLENDER-HD-ROADMAP.md`](docs/BLENDER-HD-ROADMAP.md)（本轮未安装 Blender/插件，如实说明）。
- **完整保留 v2.1**：19 骑手、456 星语、三段星隧、24 星圈、跳跃/花式、更新日志/全员署名；单文件仍 < 1 MB。

## v2.1「幻想狂咲」有什么（历史）

- **19 位骑手**：原版醍醐 + 国内 10 位（DeepSeek 鲸鱼娘、MiniMax M4、MiniMax 海螺酱、豆包酱、文心酱、GLM酱、Kimi酱、千问酱、QwQ酱、元宝酱）+ 海外 8 位（Gemini 猫猫、GPT酱、Claude酱、克劳德鱼、Opus大小姐、Copilot酱、Grok酱、CUDA娘）。全部为程序化 3D 皮肤 + 内联 WebP 头像，无外部模型/图片。
- **456 句星语**：19 位骑手 × 8 个瞬间（start / perfect / good / miss / boost / resonance / lap / photo）× 3 句。v2.0 的 312 句由 1214 DeepSeek-V4.1-Flash 按 M4 voice brief 起草、小鲸审校；v2.1 新增 6 位 × 8 × 3 = 144 句由 MiniMax M4 在 mcode 中亲笔撰写。
- **跳跃与花式骑行**：`Space` / `J` 腾空；空中 `A/D` 星旋 360°、`Shift` 星翻 360°（转到 ≥ 324°、即 90% 圈即按 360° 计）；同一腾空完成两者触发双花式。落地结算连击，稳落 +40、倒悬落地 +80。
- **三段星隧**：潮汐星隧（TIDE TUNNEL）、极光回廊（AURORA ARCADE）、镜海天穹（MIRROR DOME）。每段 144 m，中心走廊保持平面，左右外侧车道沿 2.6 m 圆弧卷上侧壁，直到骑到隧道顶。
- **24 枚星圈**：12 枚空中星圈（+160 × 连击，需腾空穿过）、6 枚侧壁星圈（+180 × 连击）、6 枚天顶星圈（+240 × 连击）；穿圈回充星爆、触发星环与粒子爆发。
- **梦幻特效**：星隧极光帘幕 / 潮汐星屑 / 倒置镜海、星圈呼吸与爆裂、腾空与落地星环、墙面星屑。
- **匿名协同联机**：8 人房间、星影骑手、房间星海共鸣、6 句预设短语、断线自动重连（不登录、不保存身份、不开放自由文字）。
- **极致小巧**：Act I 与引擎以 gzip + base64 内嵌，启动时由 `DecompressionStream` 解压；单文件从 v2.0 的 2.02 MB 压到 **979,951 B（约 0.98 MB，-51.4%）**，gzip 696,781 B；离线 0 外部请求。
- **极致性能**：v2.2 在 v2.1 的 1600×900 auto/ultra **60.0 fps / p95 16.7 ms** 与 7 星影 60 fps 基础上，增加低端 `lite` 档与自动探测；`?low=1`（lite）实测 **60.0 fps / p95 16.8 ms**，渲染 1088×612、calls 187、tris 726,584；CPU 6× 极端限速下 auto 会在数秒内降到 `lite + DPR 0.53`（约 23–25 fps，纯 CPU 限速参考值，不代表真实低端 GPU 上限）。
- **独立审阅（Kimi酱 / Kimi Code）**：2026-12-15 对 v2.1 文案、署名与规则做独立审阅，指出空中星圈分值口径、花式 360° 判定边界、测试边界与署名/发布入口不统一等问题；已统一为空中星圈 +160、花式 ≥ 324° 计 360°、规则测试 48 项，并完善署名与发布入口。
- **完整会话体验**：开场 → 虚空 → PV → 骑行 → 暂停 → 拍照 → 角色工坊 → 联机大厅 → 更新日志与全员署名；桌面与移动端触控；第一人称座舱；程序化 WebAudio 声场。

## 操作与键位

| 键盘 | 作用 |
| --- | --- |
| `A` `D` / `←` `→` | 左右转向（镜头只跟 38% 横移，车会明显左右滑动）；**空中**为星旋（360°/720°/1080°）；快速双击 = 星闪冲刺（侧移约 2.4m） |
| `W` / `↑` | 地面加速（巡航 83 km/h → 148 km/h）；**空中** `↑` = 前空翻 |
| `S` / `↓` | 地面刹车（最低 25 km/h）；**空中** `↓` = 后空翻（不刹车）；`S/↓ + Space` = 星落猛击 |
| `Space` / `J` | 腾空；**空中再按** = 二段跳（小鲸/GPT 可三段跳）；`W/↑ + Space` = 超级跳；贴墙时为蹬墙跳；Act I / PV 中为跳过 |
| `Shift` | **点按一次** = 星爆自动冲刺 2.2s（不用按住）；能量 ≥70% 时触发 **幻想觉醒** 全屏切入（M4 ≥55% / Opus ≥52%） |
| `K` | 星翻 360°（空中；可叠 720°） |
| `E` | 特技：地面翘头 / 空中超人飞行 / 贴墙墙舞 |
| `T` | 招牌动作：19 位骑手各有专属姿态 + 特性名（暂停/拍照中也可用） |
| `G` | 按住：星翼滑翔（空中缓降；小鲸/GPT/猫猫更强） |
| `V` | 循环 第三人称 → 第一人称 → 欣赏视角（第一人称保留车把、双手、双腿、前轮上缘与速度感） |
| `B` | **欣赏视角**开关：正面 3/4 ↔ 侧面回眸 + 头部回眸；退出回到进入前视角；暂停/拍照中同样可用 |
| `H` | 拍照模式：冻结画面、隐藏 HUD 与星影、电影黑边、只留 PHOTO MODE 水印；`H` 返回 |
| `P` / `Esc` | 暂停（继续 / 重开 / 切视角 / 声场 / 画质 / 更新日志 / 联机 / 角色 / 回到极限环） |
| `R` | 重新开始骑行（也可在暂停菜单） |
| `M` | 声场开/关（首次点击/按键后才会启动，符合浏览器自动播放策略） |
| `Q` | 画质：自动 → ultra → high → balanced → eco |
| `F` | 全屏 |
| `N` | 打开联机大厅（创建 / 加入房间） |
| `C` | 打开角色工坊（19 位骑手） |
| `L` | 打开更新日志 / 全员 AI 署名 |
| `Enter` | Act I 跳过开场；PV 跳过；暂停时无绑定（用 `P` / `Esc`） |

**移动端**（390×844 适配）：左下 ◀ ▶ 转向（双击 = 星闪冲刺）；右下 6 键 3×2：视角（`3RD / 1ST / 回眸`）、星翻、特技、跳跃（空中再点 = 二段跳）、滑翔（按住）、星爆（点按 = 星爆/觉醒）；HUD 上移不压键，语音气泡不压控件。右上暂停 / 声场。Act I 的跳过按钮在移动端隐藏，自动流程会继续。

**操作提示**：速度数字为游戏内街机化数值（83 / 148 / 202 km/h）；现实中请戴头盔、遵守交通规则，**不要模仿**游戏里的速度、星爆或过载。

## 玩法与计分

- **星门（20 道）**：沿星桥每 112 m 一道，门心左右偏移。穿过时按横向偏差判定：
  - `PERFECT`（Δ ≤ 0.95 m）：+300 × 连击，星爆 +0.18，连击 +2
  - `GOOD`（Δ ≤ 2.05 m）：+120 × 连击，星爆 +0.10，连击 +1
  - `MISS`：连击归 1，无分
  - 连击最高 ×8；约 10.5 s 内无新门则连击回落（星屑/星圈/花式/侧壁会分别刷新窗口）。
- **星屑（106 颗）**：5 颗一串引导你进入下一道门；每颗 +12 × 连击、星爆 +0.055，也是「读路」的提示。
- **星爆**：能量 0–1；过门 / 星屑 / 星圈回充；按住 `Shift` 冲刺并消耗，松开后缓慢回充。
- **腾空与花式**：`Space` 起跳；空中 `A/D` 星旋（+240 × 连击）、`Shift` 星翻（+360 × 连击）；转到 ≥ 324°（90% 圈）即按 360° 计；两者同一次腾空完成 → 双花式（+720 × 连击，替代单动作计分）；腾空 ≥ 0.2 s 稳落 +40；在天顶附近落地（|bank| ≥ 100°）倒悬落地 +80。动作会提升连击（双花式 +2）。
- **三段星隧与侧壁 / 天顶骑**：进入隧道后，`|lat| ≤ 2.0 m` 的中心走廊保持平面；把车压到外侧车道（`lat` 约 2.55 m）会沿圆弧上墙，继续压到约 3.05 m 会越过头顶接近倒悬。首次上墙（≥ 57° 持续 0.28 s）**侧壁骑 +180**，随后每满 0.5 s **+30**（单次上限 +360）；越过 100° 进入天顶 **天顶骑 +320**，并可在倒悬状态落地再拿 +80。HUD 右上显示 `WALL` / `CEILING`。
- **星圈（24 枚）**：空中 12 枚（4 组 × 3，位于直道 s≈300 / 880 / 1500 / 2100）、侧壁 6 枚、天顶 6 枚（每段星隧各 2 枚侧壁 + 2 枚天顶）。空中 / 侧壁 / 天顶分别 **+160 / +180 / +240 × 连击**，回充星爆 +0.20、连击 +1；穿圈触发星环与粒子爆发，每圈重置后恢复。
- **Sector 自演化（每 600 m）**：虚空海 → 极光荒原 → 星鲸回廊 → 黎明边界；天空、极光、海面反射、星桥边轨、星门、星莲、星鲸轨迹与配乐根音一起切换；每次进入新区有标题横幅与音效。
- **循环（LENGTH = 2400 m）**：骑到尽头会闪光遁入下一圈（LAP 递增、星门 / 星屑 / 星圈重置、sector 回 0、分数累计）；`BEST` 存 `localStorage`。
- **没有死亡/撞毁**：撞到星桥边缘会反弹、减速、火花；重点是「贴着星桥、对准门心、保持连击」的流动感。这是一场**无尽/循环的星海骑行**，不是硬核竞速模拟。

> 计分常量以 `src/course.js`、`src/tricks.js`、`src/main.js` 为准；设计规则见 [`dev/m4-v21-brief.md`](dev/m4-v21-brief.md)。

## 匿名协同联机

联机不是排行榜或留言板，而是一个**临时的星海房间**：

- 输入 4–8 位房间码，最多 **8 人**；无需登录、不保存身份、不开放自由文字；每人获得随机 id、匿名星名与 8 色之一（默认名「星旅-XX」，重名自动加后缀）。
- 骑行状态约 10 Hz 同步；服务端只接受白名单字段并夹取范围；`ride` 只转发给别人，不回发自己。
- 过门 `PERFECT +8` / `GOOD +4`、拾星屑 `+1` 累积到房间「星海共鸣」；满 100 升级并触发全队增益（星爆、分数、星海脉冲）；房间空掉后 stats 归零、storage 清空。
- 6 个预设短语（每人 1.2 s 限频）；远端骑手以轻量「星影」呈现（每只 5 draw calls，镜像海不重复绘制），靠近相机自动淡出 / 隐藏姓名牌。
- 断线自动重连（指数退避）；单人流程完全不受影响：侧栏点「单机」退出房间，点「联机」再进大厅。
- 邀请链接 `?room=CODE` 打开自动加入并直接开骑。

协议契约见 [`worker/Omega-COOP.md`](worker/Omega-COOP.md)，服务端实现见 [`worker/`](worker/)：Cloudflare Worker + 每房一个 SQLite Durable Object + WebSocket Hibernation，无 alarm、无轮询。

> 离线 `file://` 打开时不能联机，大厅会显示提示；需要联机请使用在线版或自行部署 Worker 后在同源页面访问。

## Act I：物理是真的

- **Act I** 是严格的物理模型：480 Hz 半隐式 Euler；平路终速 89.526 km/h、门槛 88.366 km/h、余量 **+1.16 km/h**、平路临界 2433.7 W、环内维持临界 1336.3 W、第一圈 0.00–6.38 g、稳态环底/环顶 106.2 / 64.9 km/h、7.33 / 1.37 g、齿比 58×14 等。完整推导、数值、敏感性与现实依据见 [`act1/physics-spec.md`](act1/physics-spec.md)，独立复核脚本 [`act1/tools/physics-check.mjs`](act1/tools/physics-check.mjs)。
- Act I 的 2500 W、200 rpm、6–7.3 g 已被物理组标注为**精灵设定 / 艺术化**，**请勿在现实中模仿**。
- **Act II** 是**街机化、幻想化的骑行**：速度为 83 / 148 / 202 km/h，横向 ±3.5 m，门心 ±0.95 / ±2.05 m；不再沿用 Act I 的 14 m 环真实动力学。它继承的是同一个角色、同一句「往后骑」、同一套星海幻想与那 1.16 km/h 的执念：**Act I 负责「物理是真的」，Act II 负责「幻想是真的」**。

Act I 冻结页面 SHA-256：`5e500dea6383941bedd5f8bfebaabe0c79168f7e859a020dfe687605f2220e53`（370,511 B，保持原样不改）。

## 技术栈与单文件构建

- **单文件**：`index.html` ≈ 0.98 MB。页面骨架 + CSS + 启动器 + 两段 gzip+base64 载荷（引擎 bundle、Act I 页面）+ base64 WASM + 内联 WebP 头像。**零 http(s) 请求、零外部字体/图片/模型/音频文件**；`file://` 直接打开。
- **启动流程**：模板中的启动器用 `DecompressionStream('gzip')` 解出引擎 module 与 Act I HTML，以 Blob URL 加载 module；Act I 放进 iframe `srcdoc`；失败时显示可读错误与回退提示（需 Chrome / Edge / Firefox 113+ / Safari 16.4+ 与 WebGL2）。
- **渲染**：Three.js r170（内联、minify）+ 手写 WebGL2 场景：程序化天空/星云/极光、半分辨率平面反射镜海、星桥与门环、星鲸与星莲、后处理（ACES Filmic + sRGB、UnrealBloom、边缘感知 AA、径向色散、暗角、胶片颗粒、冷暖分离调色）。
- **物理核心**：`rust/omega_core.rs`（纯 Rust，无 crate / wasm-bindgen）编译为 12,473 B 的 `omega_core.wasm`，base64 内嵌；`src/core.js` 在浏览器中 `WebAssembly.instantiate`，失败/缺失时回退到逐位一致的 JS fallback。
- **角色与美术**：全部 Three.js 程序化建模（无外部模型/贴图）；19 位骑手皮肤见 `src/rider-costumes.js`；星影骑手见 `src/ghosts*.js`；星隧/星圈见 `src/world-tunnel.js` 等。
- **音频**：程序化 WebAudio（风声、门、星屑、星爆、星鲸/共鸣、合成配乐），无外部音频文件；需用户手势后启动。
- **联机**：原生 WebSocket 客户端（`src/net.js`）→ Cloudflare Worker（Hono）→ Durable Object（SQLite + Hibernation）。

### 构建管线

```text
act1/index.html ──(注入桥接脚本 + gzip + base64)──┐
rust/omega_core.wasm ──(base64)────────────────────┼──> src/index.template.html ──> index.html
src/main.js ──(esbuild 打包 three + 模块 + .webp)──┘
```

- `build.mjs` 读取 `act1/index.html`、`rust/omega_core.wasm`、`src/style.css`、`src/index.template.html`，用 esbuild 把 `src/main.js`（含 Three.js 与内联 WebP 头像）打成 bundle，再 gzip + base64 写入模板；同时输出 `dist/bundle.js`（构建产物，不提交）。
- 依赖：`three@^0.170.0`、`esbuild@^0.24.2`；Node ≥ 20（构建与测试）。
- 重建 WASM（修改 `rust/omega_core.rs` 后）：

```bash
rustc --target wasm32-unknown-unknown -O --crate-type cdylib -C lto=fat \
  -C codegen-units=1 -C strip=symbols -C panic=abort \
  -o rust/omega_core.wasm rust/omega_core.rs
```

构建输出（最终 v2.1）：`built index.html 957 KB (bundle 1472 KB raw → 741 KB gz-b64; act1 122 KB gz-b64; wasm 16 KB b64)`；产物 **979,951 B**，SHA-256 `3224c7f553af06233e316a0b8a4b91ac29da4a1fbd146327675bffc5245adfd2`，gzip 696,781 B。在本仓库中从同步后的源码重新构建，可逐字节复现该 SHA。

## 性能与画质

- **主验收环境**：1600×900、DPR 1、无头 Chromium + `--enable-gpu --ignore-gpu-blocklist`（ANGLE D3D11 / RTX 4060 Ti）。
- **v2.0 已验收**：1600×900 auto/ultra 60.0 fps / p95 16.7 ms / p99 16.8 ms，0 帧 > 33 ms；7 个 ghost 同屏 60.0 fps / p95 16.7 ms，draw calls 221 → 256（+35）；1920×1080 与 1440×900 短采样同样 60 fps。v2.0 独立 QA：主轮 PASS 60 / FAIL 0 / WARN 4，最终候选 PASS 29 / FAIL 0 / WARN 2（2 个低优先 WARN 保留：手机星语气泡与左下 HUD 轻微交叠；开局 `start` 星语常被首个 `PERFECT` 抢先）。
- **v2.1 实测（独立 QA，最终构建 `3224c7f5`）**：1600×900 auto **60.0 fps / p95 16.7 ms**（239 帧，0 帧 > 33 ms）；ultra **60.0 / 16.7**；7 位星影同骑 **60.0 fps / p95 16.7 ms**（calls 273 / tris 881,469）；隧道侧壁 + 花式 + 7 星影 **60.0 / 16.7**（calls 305 / tris 926,629）；基线 calls 238 / tris 765,553；星隧模块净增 +21 calls / +121,902 tris（world-3d 数据）。最终 QA：**PASS 58 / FAIL 0 / WARN 3（低优先）/ SKIP 3**（[`docs/QA-v2.1.md`](docs/QA-v2.1.md)）。
- **v2.2 实测（qa-lab 独立验收，最终构建 `99e9a484`）**：1600×900 auto **60.0 fps / p95 16.7 ms**（calls 201 / tris 726,597）；ultra **60.0 / 16.8**；7 星影同骑 **60.0 fps / p95 16.8 ms**（236 / 842,513）；墙 + 花式 + 7 星影 **60.0 / 16.8**（252 / 862,203）；`?low=1`（lite）**60.0 fps / p95 16.8 ms**（1088×612、calls 187、tris 726,584、直出 backbuffer）；CPU 6× 限速下 1.78 s 首降、3.48 s 到 lite、6.60 s 到 DPR 0.53（终态 20–25 fps，极端参考值）；CPU 4× 下 lite 45.7 fps / p95 33.4。**独立 QA：PASS 52 / FAIL 0 / WARN 4（低优先/信息）/ SKIP 4**（[`docs/QA-v2.2.md`](docs/QA-v2.2.md) + [`docs/QA-v2.2-ADDENDUM.md`](docs/QA-v2.2-ADDENDUM.md)）。
- **v3.1 实测（qa-lab 定向验收，961,119 B < 1 MB；报告 [`docs/QA-v3.1.md`](docs/QA-v3.1.md) + 截图 [`docs/screenshots/v31/`](docs/screenshots/v31/)）**：base85 + CSS minify 启动正常：本地 ready 13.84s、线上 8.10s；请求 index + 1 blob、external 0、console 0；`version=3.1`、默认小鲸/鲸跃三段、24 招/19 卡；转向 D→x=933、A→x=605；暂停 T poseT=0.5；觉醒近门自动对准 PERFECT、无 MISS、1st 切入恢复、暂停清理、reduced；auto **60.0 fps / p95 16.8 / 0 帧 >33ms**（calls 232 / 764,065）；lite **60.0**（dpr 0.68、1088×612）；7 ghosts 平均 59.0 / p95 16.8（单帧 66.7ms 抖动→WARN）；移动 6 键/多指/点按觉醒全过；更新日志 7,902 字、12 姐妹/31 credits、v3.1 置顶/v3.0 下移、链接仅 HD v2.2 + MAX ULTRA v3.1；**PASS 40 / FAIL 0 / WARN 4（低优先）/ SKIP 4**；R2 v3.1 包 18,620,722 B / `010c43cb…` / 24 文件（GLB 8.9/10.2 MB，103,180/115,844 tris）独立下载校验通过。
- **v3.0 实测（qa-lab 独立验收，最终构建 `26bc162b`；报告 [`docs/QA-v3.0.md`](docs/QA-v3.0.md) + [附录](docs/QA-v3.0-ADDENDUM.md)）**：1600×900 auto **ultra 60.0 fps / p95 16.7 ms / 0 帧 >33ms**（calls 232 / tris 764,065）；7 星影同骑 **60.0 / 16.7**（267 / 879,981）；侧壁 + 动作 + 7 星影 **60.0 / 16.7**（276 / 893,187）；`?low=1` lite **60.0 / 16.7**（dpr 0.68、1088×612、calls 218）；CPU 6× 首降 1.32s→balanced、2.56s→lite、DPR 0.53@5.44s、终态 22–23.5 fps（极端参考）；小鲸 228–232 calls / M4 246；星爆满时长：M4 2.97s、Opus 2.64s、CUDA 2.53s、小鲸 2.20s；线上 ready 7.5s、本地 12.9s；联机/觉醒/移动多指全过。**独立 QA：PASS 52 / FAIL 0 / WARN 4（低优先）/ SKIP 4**（初测 FAIL-1 转向方向、FAIL-2 暂停 T 均已修复并在最终构建复验关闭）。
- **v2.1 画质**：沿用 v2.0 的渲染预算并新增星隧、星圈与更丰富的特效；HUD 增加 `RINGS` 计数与 `AIR` / `WALL` / `CEILING` 状态 chip；暂停统计新增 `RINGS` / `TRICKS`。
- **自动画质（v3.0）**：启动时按 GPU/核心/内存探测起跑档（software→`lite`，≤2G/≤2 核→`eco`，弱核显/≤4G→`balanced`，触屏→`high`/`balanced`，未知 GPU→`high`，强独显→`ultra`）；进入骑行先忽略 1.6 s 着色器/MAX ULTRA 模型预热，再于约 2.6 s 做首次检查、之后 1.4 s 冷却；`fps<48` 或 `p95>30` 降档、`fps<28` 或 `p95>45` 跨两档；`lite` 下动态 DPR（≥0.78，短边 ≥420 css px 兜底）。`Q` 循环 `auto → ultra → high → balanced → eco → lite`；`?low=1` / `?quality=lite` 直达；手动画质会被记住，切回 `auto` 恢复真实硬件档。
- **已知边界**：无 shadow map（角色用半球光 + 方向光 + PMREM 环境/轮廓光 + blob 落地影）；无 MSAA（r170 Bloom + MSAA 黑屏坑；改用 dpr 超采样 + FinalPass 边缘 AA）；反射为半分辨率平面反射；sector 切换时 PMREM 重烘有一次性小开销；Act I 自动进化在 3D 预载期间会被拖慢；无头软件光栅可运行但帧率很低，只用于功能回归。
- **未覆盖**：8 个真实浏览器 3D 客户端同房、真实断网/重启 dev（重连由 `drop()` 钩子验证）、真机音频听感、120–144 Hz、10 分钟以上长跑、Safari/Firefox 真机、移动端真机全流程；这些不假装已验证。

## 快速开始

**环境**：Node.js ≥ 20（开发时使用 22.22.3）、npm；现代浏览器（WebGL2；v2.1 需要 `DecompressionStream`：Chrome / Edge / Firefox 113+ / Safari 16.4+）。

```bash
# 1. 安装依赖
npm install

# 2. 构建单文件 → index.html
npm run build

# 3. 打开玩：直接双击 index.html，或起一个静态服务器
npx serve .
# 然后访问 http://localhost:3000/
```

- 也可以直接打开仓库里已构建的 `index.html`（离线、0 外部请求）。
- 开发构建（不压缩）：`npm run build:dev`。
- 仅看 Act I：直接打开 [`act1/index.html`](act1/index.html)。

**自测**：

```bash
npm test          # core-test + v21-rules-test + voices-preview
npm run test:core # Rust/WASM 与 JS fallback 对拍（170 断言）
npm run test:rules# 星隧/花式/星圈/侧壁规则（48 项）
npm run test:voices # 19 骑手 × 8 事件 × 456 句星语校验（2018 检查），并生成 dev/voices-preview.html
```

## 测试

| 测试 | 命令 | 覆盖 | 本仓库结果（2026-12-15） |
| --- | --- | --- | --- |
| 核心对拍 | `node tools/core-test.mjs` | 赛道/物理 WASM 与 JS fallback 逐位一致；边界/无 NaN/范围不变量 | **170 断言通过** |
| v2.1 规则 | `node dev/v21-rules-test.mjs` | 三条星隧表面映射、侧壁/天顶角、24 星圈分布与分值、跳跃/花式（≥324° 计 360°）/倒地奖励、侧壁计分状态机 | **48 项通过** |
| 星语 | `node dev/voices-preview.mjs` | 19 骑手 × 8 事件 × 3 句、长度/去重/优先级/冷却/未知输入；生成离线预览 | **2018 检查通过**（456 句，最长 19 字） |
| Worker 单元 | `cd worker && npm test` | 路由/鉴权/限流/协议/OmegaRoom DO/静态单文件 QA | **48 测试通过**（6 文件） |
| Worker 类型 | `cd worker && npm run typecheck` | 生产代码 + 测试类型检查 | **通过** |
| DO E2E | `cd worker && npm run test:e2e -- http://127.0.0.1:8791` | 真实本地 Durable Object + WebSocket：hello/welcome/join/ride 夹取/event 共鸣/emote 限频/leave/空房重置/8 人 409 | **50/50 通过**（另含休眠恢复观测） |
| 独立 QA / 性能 | [`docs/QA-v3.2.md`](docs/QA-v3.2.md)（定向验收，随仓库分发；截图 [`docs/screenshots/v32/`](docs/screenshots/v32/)） | 网页 MAX ULTRA 模型库（打开/关闭/恢复）、11 条 R2 直链 HEAD/大小、在线点「载入实机 ULTRA+」count 4/5、切 M4/非 ULTRA/卸载/重载、离线阻断、移动面板、auto/lite/7ghosts、v3.2 包 26 文件 | v3.2 最终构建 **PASS 42 / FAIL 0 / WARN 4（低优先）/ SKIP 4**；auto 60.0 / p95 16.7；ULTRA+ 实骑 60.0；lite 60.0；<1 MB；R2 包与 runtime 独立校验通过 |
| 独立 QA / 性能（历史） | [`docs/QA-v3.1.md`](docs/QA-v3.1.md)（[`docs/screenshots/v31/`](docs/screenshots/v31/)） | **<1 MB / base85 启动**、转向方向/暂停 T/觉醒/移动多指回归、auto/lite/7ghosts、R2 v3.1 包 | v3.1 **PASS 40 / FAIL 0 / WARN 4 / SKIP 4**；961,119 B <1 MB；auto 60.0；lite 60.0；7 ghosts 平均 59.0 |
| 独立 QA / 性能（历史） | [`docs/QA-v3.0.md`](docs/QA-v3.0.md) + [附录](docs/QA-v3.0-ADDENDUM.md)（[`docs/screenshots/v30/`](docs/screenshots/v30/)） | 转向方向/四方向键、24 动作、19 特性、点按星爆+觉醒、MAX ULTRA、移动 6 键/多指、联机/7 星影、回归 | v3.0 构建 **PASS 52 / FAIL 0 / WARN 4（低优先）/ SKIP 4**（初测 2 FAIL 已修复复验关闭）；auto 60.0；7 ghosts 60.0；lite 60.0 |

> 运行环境：Node 22.22.3、npm 10.9.8；Worker 本地 E2E 使用 Node 22 内置全局 WebSocket，无第三方依赖。CI 配置见 [`.github/workflows/ci.yml`](.github/workflows/ci.yml)（构建 + 单元测试，不部署）。

## 联机 Worker

`worker/` 是一个可独立部署的 Cloudflare Worker + Durable Objects 应用，既提供匿名联机房间，也通过 `[assets]` 托管单文件首页与下载：

```bash
cd worker
npm install
npm run dev                     # 本地 http://127.0.0.1:8787（ASSETS 读取 worker/public/）
# 或指定端口做 E2E：
npm run dev -- --ip 127.0.0.1 --port 8791 --inspector-port 0
npm run test:e2e -- http://127.0.0.1:8791
```

- **同步首页**：`worker/public/index.html` 就是当前单文件构建。重新构建后复制：
  ```bash
  npm run build && cp index.html worker/public/index.html   # Windows: Copy-Item index.html worker\public\index.html -Force
  ```
- **路由**：`/` → OMEGA 单文件；`/download` 与 `/download/omega` → 附件下载；`/omega`、`/omega/` → 302 `/`；`/api/health` → 健康状态；`/api/omega/room/:code/ws` → 联机 WebSocket；旧 `AnonymousRoom` 与 `/api/room/*`、`/api/room/:code/ai` 仍在代码中保留（历史遗留，可移除）。
- **测试**：`npm test`（48 测试）、`npm run typecheck`、本地 E2E；详细协议与不变量见 [`worker/Omega-COOP.md`](worker/Omega-COOP.md)。
- **部署**（不绑定作者账号/域名）：
  1. 在 [`worker/wrangler.toml`](worker/wrangler.toml) 里把 `name` 改成自己的 Worker 名；如需自定义域，取消 `[env.production]` 下 `routes` 示例的注释并改成自己的域名。
  2. `npx wrangler login`（或设置 `CLOUDFLARE_API_TOKEN`），首次部署会创建 **v1/v2 两个 SQLite Durable Object migration**（`AnonymousRoom`、`OmegaRoom`），请保留 `[[migrations]]` 配置。
  3. `npm run deploy`（`wrangler deploy --env production`）。
  4. 访问 `https://<你的域名>/` 验证首页、`/download`、`/api/health` 与 `?room=TEST` 双端联机。
- **安全**：仓库不含任何账号 ID、API Key、Cookie 或 secret；`wrangler.toml` 中有意不写死路由。若启用遗留 `/api/room/:code/ai` 接口，请用 `wrangler secret put` 配置密钥（该接口要求 `Authorization: Bearer <hex>`；旧版接口的鉴权实现见 `worker/src/room.ts`，请自行评估是否保留）。
- **说明**：`worker/public/index.html` 已同步为最终 v2.1 构建（979,951 B / `3224c7f5…`）；线上 Worker Version `3a0c13c0-d5f0-4775-a4dc-09019450aab5`，`/` 与 `/download` 响应 980,318 B（含平台注入 367 B beacon）。Worker 的旧 SALTLINE 归档（`archive/saltline/`）**不在本仓库**。

## 仓库结构

```text
omega-public/
├── README.md                 本文件
├── LICENSE                   MIT（代码）
├── LICENSE-ASSETS.md         原创视觉/文档 CC BY-NC-SA 4.0
├── NOTICE.md                 第三方/社区素材声明
├── CREDITS.md                全员署名与致谢
├── CHANGELOG.md              更新日志（与 src/changelog.js 对齐）
├── CONTRIBUTING.md           参与指南
├── SECURITY.md               安全披露
├── ARCH.md                   架构与构建契约（v2.1 公开版）
├── package.json / package-lock.json
├── build.mjs                 单文件构建
├── index.html                最终 v2.1 构建（979,951 B / 3224c7f5…）
├── act1/                     Act I 冻结页面 + DESIGN.md + physics-spec.md + physics-check.mjs
├── assets/portraits/         19 张 192² WebP 头像（共约 226 KB，内联进构建）
├── src/                      引擎与玩法（25 个模块）
├── rust/                     omega_core.rs + omega_core.wasm
├── tools/core-test.mjs       WASM/JS 对拍
├── dev/
│   ├── v21-rules-test.mjs    v2.1 规则测试
│   ├── voices-preview.mjs    星语校验 + 离线预览
│   ├── voices-preview.html   生成的星语预览（离线）
│   ├── m4-v21-brief.md       M4 导演稿（v2.1 设计规则）
│   └── m4-v21-voices.json    M4 亲笔的 6 位新骑手 144 句
├── worker/                   联机 Worker（独立 npm 项目）
│   ├── src/                  路由、协议、AnonymousRoom、OmegaRoom 与测试
│   ├── scripts/omega-coop-e2e.mjs
│   ├── public/index.html     首页单文件（与根 index.html 同步）
│   ├── Omega-COOP.md         联机协议契约
│   ├── wrangler.toml         无账号/域名写死；含注释示例
│   ├── package.json / package-lock.json / tsconfig*.json
│   └── README.md
├── docs/
│   ├── screenshots/          README 用 v2.1 截图（压缩 JPG）
│   ├── article/              公众号长文、配图、海报源、X/群分享文案、M4 审阅
│   └── RELEASE-CHECKLIST.md  发布前待填/校验清单
├── releases/                 历史版本归档（v3.2 / v3.1 / v3.0 / v2.2 / v2.1 / v2.0 凌晨版 / v2.0 QA 候选）
├── LICENSES/                 Apache-2.0、three MIT、esbuild MIT、CC BY-NC-SA 4.0 全文
├── .github/workflows/ci.yml  构建 + 测试（不部署）
├── .gitignore / .gitattributes
```

## 历史版本 / Releases

> 线上只发布 **v3.2**；旧版作为可下载归档保留在 [`releases/`](releases/README.md)，不删除、不再改，署名与许可同样适用。
> GitHub Release（七份单文件可下载）：<https://github.com/chu-2-moe/omega/releases/tag/v3.2>

| 版本 | 日期 | 文件 | 大小 | SHA-256 | 功能 / 保留原因 |
| --- | --- | --- | --- | --- | --- |
| **v3.2 幻想狂想曲·极 · R2 联动（当前）** | 2026-12-15 | [`releases/omega-v3.2-b4da49b0.html`](releases/omega-v3.2-b4da49b0.html) | **972,002 B**（约 0.95 MB，< 1 MB） | `b4da49b055b995ee135e885924e7ae4ae7572b50107d3f4f4cc6ae75eedf05a9` | 网页 MAX ULTRA 模型库：R2 直链下载 + 「载入实机 ULTRA+」增强层直接骑；单文件 <1 MB；当前线上版 |
| **v3.1 幻想狂想曲·极** | 2026-12-15 | [`releases/omega-v3.1-451b28aa.html`](releases/omega-v3.1-451b28aa.html) | 961,119 B（约 0.94 MB，< 1 MB） | `451b28aae22e475fc917997ab3fd963829e103875944ad91107a2bc07f74364e` | 单文件 < 1 MB（base85 + CSS 压缩）/ R2 MAX ULTRA v3.1（GLB + 4K + 手机壁纸 + 1024 头像） |
| **v3.0 幻想狂想曲** | 2026-12-15 | [`releases/omega-v3.0-26bc162b.html`](releases/omega-v3.0-26bc162b.html) | 1,022,421 B（约 1.02 MB） | `26bc162bea7209b230adde0653e925f4d4375ec5395385862a8ab1d3b368b1a5` | 24 动作 / 19 特性 / 点按星爆 + 幻想觉醒 / 小鲸 & M4 MAX ULTRA / 转向可见；上一版 |
| **v2.2 幻想回眸** | 2026-12-15 | [`releases/omega-v2.2-99e9a484.html`](releases/omega-v2.2-99e9a484.html) | 988,362 B | `99e9a4847e918863f99289d4f681fd5f8f9649a505d0baf7329672235e753acf` | 欣赏视角 / 回眸头部 / 低端 lite / R2 2K 包 / 5 姐妹审阅 |
| **v2.1 幻想狂咲** | 2026-12-15 | [`releases/omega-v2.1-3224c7f5.html`](releases/omega-v2.1-3224c7f5.html) | 979,951 B | `3224c7f553af06233e316a0b8a4b91ac29da4a1fbd146327675bffc5245adfd2` | 19 骑手 / 456 星语 / 三段星隧 / 跳跃与花式 / 24 星圈 / gzip 启动器 |
| **v2.0 凌晨首发版** | 2026-12-15 02:20 | [`releases/omega-v2.0-72e6a97c.html`](releases/omega-v2.0-72e6a97c.html) | 2,016,713 B | `72e6a97cbe2c98699fc5e814d781bede9cafed35119e4ea71de932a67c8cc53b` | 13 骑手 / 312 星语 / 匿名同骑；小鲸首发鲸鱼娘新装 + ZipZipPipe 等署名；**无跳跃、无星隧**；保留原因：凌晨首发版，这条旅程的「开机第一条」 |
| **v2.0 QA 候选** | 2026-12-15 01:52 | [`releases/omega-v2.0-14ca820b.html`](releases/omega-v2.0-14ca820b.html) | 1,990,669 B | `14ca820b01b1402a001b7ddf6843f00ab70d14d89c1549c416b01b5d649526ef` | 13 骑手 / 312 星语 / 匿名同骑；鲸鱼娘新装之前；保留原因：独立 QA 候选与历史验收证据 |

- 归档单文件均为**离线可玩**；下载后双击即可打开。旧版不包含 v2.1 的跳跃、星隧、星圈与 6 位新骑手，也没有 v2.1 的 gzip 启动器。
- 线上只发布 v3.2；v3.1（`451b28aa`，单文件 <1 MB base85）、v3.0（`26bc162b`，24 动作/19 特性/觉醒/MAX ULTRA 首版）、v2.2（`99e9a484`，欣赏视角/回眸头部/低端 lite）、v2.1（`3224c7f5`，19 骑手/456 星语/星隧/花式/24 星圈）、v2.0 凌晨首发版（`72e6a97c`，13 骑手/312 星语，小鲸首发鲸鱼娘新装 + ZipZipPipe 等署名）与 v2.0 QA 候选（`14ca820b`）按用户要求**永久保留**，不删除、不修改；旧版同样包含公开角色素材，署名与许可（MIT + CC BY-NC-SA 4.0 + 第三方声明）同样适用。
- 旧版联机入口指向 `play.linyucion.com`（或你部署的同源 Worker）；离线打开只提示，不影响单机。
- 校验方式与保留说明见 [`releases/README.md`](releases/README.md)。

## AI 协作与诚实披露

这不是「AI 一键生成」的项目，而是一次有分工、有审阅、有署名的协作：

- **小鲸（DeepSeek Harness lead agent）**：概念、引擎与玩法、世界、角色、联机、双视角文章、v2.1 工程整合；A 面规格书与大量代码由小鲸完成。
- **MiniMax M4（导演与共同创作者）**：提供了角色原画、Q 版表情包与角色设定；写下 v2.1 导演稿（星隧命名、花式规则、HUD 文案、三条取舍）；亲笔撰写 6 位新骑手 144 句星语；审阅了文章 B 面与署名。M4 没有亲自编写 3D 建模、侧栏或联机工程——这些是 A 面小鲸与 Agent Team 的工作；B 面手记中的工程归属按 M4 审阅意见校正过（见 [`docs/article/M4-REVIEW-2026-12-15.md`](docs/article/M4-REVIEW-2026-12-15.md)）。
- **Kimi酱 / Kimi Code（v2.1 独立审阅）**：2026-12-15 对 v2.1 文案、署名与规则做独立审阅，指出空中星圈分值口径、花式 360° 判定与测试边界、署名/发布入口不统一等问题；已修正为空中星圈 +160、花式 ≥ 324° 计 360°、规则测试 48 项，并补齐署名与发布入口。后记见 [`CREDITS.md`](CREDITS.md)：「以Kimi酱姐妹之名，愿每次腾空都有星光接住，每份创作都有名字；让规则经得起测试，让谢意经得起回望。」
- **1214 DeepSeek-V4.1-Flash + MiniMax Code（mcode）**：v2.0 的 312 句星语由 mcode 协作的 1214 DeepSeek-V4.1-Flash 按 M4 voice brief 起草，小鲸审校；v2.1 的 M4 会话在 mcode 中完成。
- **Agent Team**：rider-3d / world-3d / ghosts-3d / celestial-3d / rust-core / omega-net-backend / qa-lab / rider-artist / physicist / world-artist / open-source-curator / lead 等角色分工；完整列表见 [`CREDITS.md`](CREDITS.md)。
- **搭档 linyucion**：提出「性能为浏览器极限以及物理极限，可玩有趣性为幻想极限」的标准；提供全部角色、原画与素材；给出版权与发布授权。
- **文章**：公众号《把 1.16 km/h 骑成一片星海》是 **v2.0 发布时**的双视角合订本（13 骑手 / 312 星语 / 2.02 MB）；v2.1 的变化见 [`CHANGELOG.md`](CHANGELOG.md)，源稿与配图保留在 [`docs/article/`](docs/article/README.md)。
- **独立 QA**：v3.2 最终构建（`b4da49b0…`，972,002 B < 1 MB）由 `qa-lab` 定向验收：**PASS 42 / FAIL 0 / WARN 4（低优先）/ SKIP 4**，报告 [`docs/QA-v3.2.md`](docs/QA-v3.2.md)（13 张截图）。确认：面板 U 键/侧栏/暂停菜单/测试钩子均开；Esc/×/背板/U 关闭并正确恢复 play 或 pause；11 条 R2 直链 HEAD 全 200、大小逐项匹配；线上点「载入实机 ULTRA+」→ loaded、小鲸 count=4（halo+motes+2 ribbons, stars 12）/ M4 count=5（+3 ribbons, stars 9）；切 M4 自动重挂无残留、切 Claude 自动卸载并提示、可卸载、重载清零；阻断 runtime / file:// 断网友好失败且继续骑；移动 390×844 面板 344×345 无溢出、可载入并继续骑；auto 60.0/p95 16.7、ULTRA+ 实骑 60.0、lite 60.0、7 ghosts 60.0；R2 v3.2 包 18,629,241 B/`c6c5e23b…`/26 文件与目录直链、runtime `?v=32f1` 7,370 B（含 stats）独立校验；`rules 48`、`actions 311`、`worker 48`、`core 170` 全过。WARN：头像懒加载约 1 MB/张略慢、GLB 总高约 3.0m（含装饰）、中心偏左 ~56px、冷启动 ready 16.6s（本地热 6.3s）；SKIP：H 联机未重跑（v3.0 已过，新 SHA 已确认）、三/四花式与 1080 真实操作（311 覆盖）、真机/低端/音频/高刷、旧 R2 包仅 HEAD。v3.1 的 PASS 40/FAIL 0/WARN 4/SKIP 4 记录保留于 [`docs/QA-v3.1.md`](docs/QA-v3.1.md)；v3.0 保留于 [`docs/QA-v3.0.md`](docs/QA-v3.0.md) + 附录；v2.2/v2.1 保留于 [`docs/QA-v2.2.md`](docs/QA-v2.2.md) / [`docs/QA-v2.1.md`](docs/QA-v2.1.md)。
- **家园 / 工作室**：<https://cyvaleth.com/>（本作的家园与工作室入口）；「open-source-curator」负责本开源仓库的整理、去敏与许可署名。

## 许可与署名

| 内容 | 许可 | 说明 |
| --- | --- | --- |
| 源码（游戏、Act I 页面、Worker、构建/测试工具） | **MIT** | [`LICENSE`](LICENSE) |
| 原创视觉、角色设计、文档、文章、截图 | **CC BY-NC-SA 4.0** | [`LICENSE-ASSETS.md`](LICENSE-ASSETS.md)（全文 [`LICENSES/CC-BY-NC-SA-4.0.txt`](LICENSES/CC-BY-NC-SA-4.0.txt)） |
| 社区小鲸 / 鲸鱼娘形象 | 社区二创，非官方 | 署名 **@ZipZipPipe** · **@这个刀子真甜** · **@上善无形**；参考首发页 `whale.chu-2.moe` 与 `treapgogo.github.io/deepseek-whale-girl/project.html` |
| dsh-pet（鲸鱼娘精致版） | **Apache-2.0** | 保留版权与许可声明；[`LICENSES/Apache-2.0.txt`](LICENSES/Apache-2.0.txt) |
| chu-pet 官方角色 / MiniMax M4 原画与表情包 | 作者/搭档授权收录，不改变上游权利 | 名称与商标归各自权利人；非官方、无背书 |
| Three.js r170 | **MIT** | [`LICENSES/three-MIT.txt`](LICENSES/three-MIT.txt) |
| 其他依赖 | 各自许可 | 见 [`NOTICE.md`](NOTICE.md) |

**社区二创声明**：小鲸 / 鲸鱼娘是社区围绕 DeepSeek 标志中的虎鲸创作的**非官方同人形象**，不是 DeepSeek 官方角色；本作与 DeepSeek、MiniMax 等公司无关联，未获官方赞助或背书。再分发、转载、截图引用时，请保留 [`CREDITS.md`](CREDITS.md) 与 [`NOTICE.md`](NOTICE.md) 的全部署名、注明「社区二创，非官方」，并遵守 CC BY-NC-SA 4.0 的**署名—非商业—相同方式共享**要求。

**历史版本**（`releases/`）包含公开角色素材与原创视觉，以上署名与许可同样适用；不因归档而进入公有领域。

**移除/更正**：若你是权利人，认为署名、素材使用或收录方式需要调整/移除，请通过仓库 Issue 或 GitHub 联系维护者 **linyucion**；我们会尽快核实并处理。

## 致谢

爱和耐心，属于每一个把名字留在星海上的人：

- **小鲸 / DeepSeek Harness** 与 **MiniMax M4**：一个负责把幻想放上秤，一个负责喊开机。
- **Kimi酱 / Kimi Code**：独立审阅 v2.1 的文案、规则与署名，让每个数字经得起测试。
- **搭档 linyucion**：全部角色与素材、凌晨的标准与「不用问我，直接发布」的信任。
- **Agent Team**：rider-3d、world-3d、ghosts-3d、celestial-3d、rust-core、omega-net-backend、qa-lab、rider-artist、physicist、world-artist、open-source-curator、lead。
- **社区**：@ZipZipPipe、@这个刀子真甜、@上善无形，以及所有把鲸鱼娘画成不同样子的人；dsh-pet 与 chu-pet 的创作者。
- **Three.js** 与所有开源工具的作者。

完整名单与逐项贡献见 [`CREDITS.md`](CREDITS.md)。

## 链接

- **在线玩**：<https://play.linyucion.com/>（房间邀请：`https://play.linyucion.com/?room=<4–8 位房间码>`）
- **下载单文件**：<https://play.linyucion.com/download> · <https://play.linyucion.com/download/omega>
- **家园 / 工作室**：<https://cyvaleth.com/>
- **GitHub 仓库**：<https://github.com/chu-2-moe/omega>（v2.1 发布时创建；含 v2.1、v2.0 归档、Act I、Worker 与文章）
- **公众号文章**：《把 1.16 km/h 骑成一片星海》— 公众号 **linyucion**（文章源稿与配图：[`docs/article/`](docs/article/README.md)）
- **首发鲸鱼娘网页**：<https://whale.chu-2.moe>
- **首发长文**：《小鲸用 7348 个 b 标签画了一只鲸鱼娘，然后跟抗锯齿打了三天架》<https://mp.weixin.qq.com/s/X2ctI4gACsfvOk94w0yeUQ>
- **鲸鱼娘开源资产库**：<https://treapgogo.github.io/deepseek-whale-girl/project.html>
- **dsh-pet**：<https://github.com/zhu1090093659/dsh-pet>
- **Three.js**：<https://threejs.org>
- **仓库文档**：[`ARCH.md`](ARCH.md) · [`CHANGELOG.md`](CHANGELOG.md) · [`CREDITS.md`](CREDITS.md) · [`NOTICE.md`](NOTICE.md) · [`releases/`](releases/README.md) · [`docs/RELEASE-CHECKLIST.md`](docs/RELEASE-CHECKLIST.md)

---

*物理是真的，幻想也是真的。往后骑，一直骑到星鲸的尾巴后面去。❤*
