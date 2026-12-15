# NOTICE · 第三方组件、社区素材与署名声明

> 本项目 **OMEGA / 虚空骑迹** 的源码采用 **MIT**（[`LICENSE`](LICENSE)）；原创视觉、角色设计、文档与文章采用 **CC BY-NC-SA 4.0**（[`LICENSE-ASSETS.md`](LICENSE-ASSETS.md)）。
> 本文件汇总第三方组件、社区/同人素材、AI 协作方与商标声明；这些内容**不改变上游权利**，也不因本仓库的许可而被重新授权。
> 完整署名见 [`CREDITS.md`](CREDITS.md)；文章与配图的署名见 [`docs/article/README.md`](docs/article/README.md)。

## 1. 社区形象：小鲸 / 鲸鱼娘（非官方二创）

- **性质**：小鲸 / 鲸鱼娘源自 DeepSeek 标志中的**虎鲸**，由社区围绕它做拟人化二创而成。她**不是 DeepSeek 官方角色**，没有唯一标准人设；本作与 DeepSeek 无关联，未获 DeepSeek 赞助或背书。DeepSeek 名称、标志与相关商标归 DeepSeek 所有。
- **形象参考（社区创作者）**：B 站 **@ZipZipPipe** · **@这个刀子真甜** · **@上善无形**。任何再分发、转载或二创请保留这三位 UP 主的署名，并注明「社区二创，非官方」。
- **首次公开发布**：2026-10-18 的纯 HTML/CSS 鲸鱼娘网页 `https://whale.chu-2.moe`（7348 个 `clip-path` 多边形，零 SVG / img / canvas / script）。
- **首发长文**：《小鲸用 7348 个 b 标签画了一只鲸鱼娘，然后跟抗锯齿打了三天架》（2026-10-27，公众号 linyucion，<https://mp.weixin.qq.com/s/X2ctI4gACsfvOk94w0yeUQ>）。
- **开源资产库参考**：<https://treapgogo.github.io/deepseek-whale-girl/project.html>。
- **本版关系**：OMEGA 中的小鲸头像、3D 配色（藏蓝发 + 青绿发梢、白女仆发带、鲸鳍耳、青绿蝴蝶结、藏蓝女仆裙、白围裙与金色裙结）与暂停页/角色面板署名，是在上述社区二创基础上的**又一次二创**。`assets/portraits/deepseek.webp` 裁切自首发页「鲸鱼娘（精致版）」；`src/rider-costumes.js` 的 `deepseek` 皮肤为程序化原创建模。
- **许可**：社区形象本身属于社区创作者与相关权利人，本仓库**不主张**对其独占权利；本作在非商业同人范围内使用并署名。若原权利人要求调整或移除，请见 §7。

## 2. dsh-pet（Apache-2.0）

- **项目**：dsh-pet · Desktop Pet Companion & Interactive Live2D Widget for DeepSeek Harness — <https://github.com/zhu1090093659/dsh-pet>
- **许可**：**Apache License 2.0**。本项目随附完整许可文本：[`LICENSES/Apache-2.0.txt`](LICENSES/Apache-2.0.txt)。
- **版权**：归 dsh-pet 项目贡献者所有（上游 `LICENSE` 文件未填写具体版权人；维护者与贡献记录见上游仓库）。
- **使用与署名**：本作的小鲸 / 鲸鱼娘视觉与像素精灵素材参考了 dsh-pet 插件内置的「鲸鱼娘（精致版）」（`whale-girl-refined`）及「鲸鱼娘（原版）」；本项目按 Apache-2.0 保留其版权与许可声明。若你分发本仓库的衍生作品，请同时保留本声明与 `LICENSES/Apache-2.0.txt`。
- **上游来源说明**：dsh-pet 的「鲸鱼娘（精致版）」参考了 DreamSkin 的 “DeepSeek-Whale” 主题（原作者 `powerdog996`，MIT；来源记录：<https://github.com/zhu1090093659/dsh-web/commit/87edd7ff4800dffd40bc93fb76e4ae450390facd>）。
- **许可版本备注**：本仓库收录时（2026-12-15），上游仓库的 `LICENSE` 文件为 Apache-2.0；上游 README 的 License 小节另标注 BSD-3-Clause。我们按上游 `LICENSE` 文件与任务交接记录采用 Apache-2.0 并随附全文；如上游后续更新许可，请以发布时上游仓库为准。
- **同人声明**：dsh-pet 中的鲸鱼娘 / deep酱等亦为社区同人衍生，非 DeepSeek 官方；本项目不改变其上游权利与声明。

## 3. chu-pet 角色与头像素材

- **来源**：`chu-pet` 项目（搭档/作者 linyucion 的作品）的 17 个角色包与头像素材，由作者/搭档授权收录于 OMEGA。`assets/portraits/*.webp`、`src/rider-costumes.js` 中对应角色的程序化 3D 造型、`src/character-voices.js` 中对应星语均源于此。
- **说明**：这里所说的「chu-pet 官方角色」指 **chu-pet 项目官方收录的角色**，不代表 DeepSeek、MiniMax、Google、OpenAI、Anthropic、GitHub、xAI、NVIDIA、字节跳动、百度、智谱、月之暗面、阿里云、腾讯等任何公司官方的授权、合作或背书。
- **角色与商标**：DeepSeek 鲸鱼娘（社区二创，见 §1）、MiniMax M4 / MiniMax 海螺酱、豆包酱、文心酱、GLM酱、Kimi酱、千问酱、QwQ酱、元宝酱、Gemini 猫猫、GPT酱（GPT 龙娘）、Claude酱、克劳德鱼、Opus大小姐、Copilot酱、Grok酱、CUDA娘等，其名称、标志与角色关联权利归各自权利人所有；本作中的形象为同人拟人化再创作，与各公司无关联、未获官方赞助或背书。
- **收录范围**：素材按作者/搭档授权收录，**不改变上游权利**；再分发时请保留本声明与署名。如权利人提出异议，我们会配合调整或移除。

## 4. MiniMax M4 原画、表情包与协作设定

- **来源**：MiniMax M4 的角色原画（橙姜色微卷发、白贝雷帽 + 粉章鱼 + 红蝴蝶结、红长外套 + 青灰袖口、白上衣、灰格纹百褶裙、场记板挂坠、红白鞋）、Q 版表情包（头像取自 `06-shoudao`）与角色设定由搭档提供并授权收录；`docs/article/images/m4-original.jpg`、`fig-m4-stickers.jpg` 为对应素材/展示图。
- **协作**：MiniMax M4 是本作 v2.0/v2.1 的**导演与共同创作者**（角色设定、B 面导演手记口吻、v2.1 导演稿、星隧/花式/星圈命名与计分规则、6 位新骑手 144 句星语、对文章与署名的审阅）。M4 通过 MiniMax Code（mcode）参与 v2.1；v2.0 的 312 句星语由 mcode 协作的模型 **1214 DeepSeek-V4.1-Flash** 按 M4 的 voice brief 起草、小鲸审校。
- **声明**：`MiniMax`、`MiniMax M4` 名称与商标归 MiniMax 所有；本作中的 M4 为**非官方同人拟人/角色化呈现**，不代表 MiniMax 官方立场，也未获 MiniMax 官方赞助或背书。

## 5. AI 协作方与 Agent Team

本作由「小鲸（DeepSeek Harness）」与「MiniMax M4」共同创作，并由 Agent Team 分工完成。相关名称均为各自权利人的商标或项目名；本作不代表任何 AI 厂商的官方产品、立场或背书：

| 协作方 | 贡献 |
| --- | --- |
| **小鲸 / DeepSeek Harness** | A 面规格书、引擎与玩法、世界、角色、联机、双视角文章、v2.1/v2.2/v3.0 工程整合与发布；v3.0 24 动作系统、19 特性、觉醒切入、转向可见性修复与 MAX ULTRA 模型 |
| **MiniMax M4** | 导演与共同创作者：角色设定、B 面导演手记、v2.1 导演稿与命名/计分规则、6 位新骑手 144 句星语；v3.0 导演手记、24 动作名、19 特性名、19 句觉醒台词；MAX ULTRA 模型审阅 |
| **Cursor 酱 / Cursor Agent（Grok 4.7 XHigh）** | v2.2 欣赏视角审阅；v3.0 转向可见/刹车语义/星爆时长/冲刺位移审阅 |
| **反重力酱 / Antigravity · Gemini 4（Neon XHigh / Carbon High）** | v2.2 欣赏视角与低端审阅；v3.0 觉醒免盲飞、多指触控、移动键区审阅 |
| **Codex 酱 / OpenAI Codex（GPT-6 Astra）** | v2.2 欣赏视角与低端审阅；v3.0 触控逐指释放、空翻方向、滑翔/星落优先级审阅 |
| **Claude Code 酱 / Claude Code** | v2.2 欣赏视角与低端审阅；v3.0 觉醒慢动作/免 MISS、特性时长、计分与第一人称切入审阅 |
| **Kimi 酱 / Kimi Code（K3.1 Pro）** | v2.1 独立审阅 + v2.2 回眸/优化审阅；v3.0 稳落归正、T 专属姿态、星爆耗能/计分审阅 |
| **DSH × Blender 插件 / sixtysevenlf** | 评估与 v2.3 高模/GLB 管线规划（GLB/FBX/OBJ、渲染验收、装配审计、无头作业）；BSD-3-Clause（插件）/ GPL-3.0-or-later（addon）/ MIT（skill） |
| **MiniMax Code（mcode）** | M4 与 DeepSeek-V4.1-Flash 的协作运行时 |
| **1214 DeepSeek-V4.1-Flash** | v2.0 的 312 句星语起草（按 M4 voice brief，小鲸审校）；v2.1 协作基座 |
| **Agent Team（DeepSeek Harness）** | `rider-3d`、`world-3d`、`ghosts-3d`、`qa-lab`、`omega-net-backend`、`rust-core`、`rider-artist`、`physicist`、`world-artist`、`celestial-3d` 等角色 |
| **搭档 / linyucion** | 幻想极限的标准、全部角色与素材、发布与信任 |

> v2.2 的 R2 高清角色包（`omega-riders-hd-v2.2.zip`，2K 写真/512 头像/立绘总览）、v3.0 的 R2 MAX ULTRA 包（`omega-max-ultra-v3.0.zip`，小鲸 & M4 4K 精修 + 觉醒立绘 + 1024 头像）、v3.1/v3.2 的 R2 MAX ULTRA 包（新增小鲸 & M4 静态 GLB 模型、1440×2560 手机壁纸，v3.2 再加入 `05-runtime/ultra-plus-v3.2.js` 网页按需加载的 ULTRA+ 极·增强层；GLB 由实机模型经 Three.js GLTFExporter 导出、GLTFLoader 验证）与 Blender 高模路线（`docs/BLENDER-HD-ROADMAP.md`）沿用以上署名与许可；Blender 为 Blender Foundation 的商标，本作不获其背书。

详见 [`CREDITS.md`](CREDITS.md)。

## 6. 第三方软件与依赖

### 6.1 随单文件分发的组件

| 组件 | 版本 | 许可 | 版权 / 说明 |
| --- | --- | --- | --- |
| **three.js** | r170（`three@^0.170.0`） | MIT | Copyright © 2010-2024 three.js authors。构建时 minify 并内联进单文件；许可全文：[`LICENSES/three-MIT.txt`](LICENSES/three-MIT.txt) |

### 6.2 构建与运行时依赖

| 组件 | 用途 | 许可 |
| --- | --- | --- |
| **esbuild** | 打包（构建时） | MIT（Copyright (c) 2020 Evan Wallace；[`LICENSES/esbuild-MIT.txt`](LICENSES/esbuild-MIT.txt)） |
| **Hono** | Worker 路由 | MIT |
| **Zod** | 入参/协议校验 | MIT |
| **@hono/zod-validator** | Hono + Zod 校验中间件 | MIT |
| **Vitest** | 单元测试（开发时） | MIT |
| **TypeScript** | 类型检查（开发时） | Apache-2.0 |
| **Wrangler** | Cloudflare Workers 本地开发/部署（开发时） | MIT OR Apache-2.0 |
| **@cloudflare/workers-types** | Workers 类型（开发时） | MIT OR Apache-2.0 |
| **@types/node** | Node 类型（开发时） | MIT |
| **Node.js** | 构建、测试与 E2E 运行环境 | MIT |

上述依赖的完整许可文本随各自 npm 包分发；如需再分发 `worker/` 的依赖，请保留对应包的许可文件。Worker 部署于 Cloudflare Workers / Durable Objects 平台，平台服务条款由 Cloudflare 另行规定。

### 6.3 字体、音频与其他素材

- **字体**：全部使用系统字体（`font-family` 栈），未打包任何第三方字体文件。
- **音频**：全部由 WebAudio 在运行时程序化合成，未使用第三方音频采样或音乐。
- **3D 模型与贴图**：全部由 Three.js 几何/Shader 程序化生成；角色头像为内联 WebP，详见 §1–§4。
- **外部请求**：单文件构建本身零外部请求；在线联机仅在用户主动进入房间时连接所部署的 Worker WebSocket。

## 7. 商标与免责声明

- 本作是**社区同人 / 非商业创作**，与 DeepSeek、MiniMax、Anthropic、OpenAI、Google、xAI、NVIDIA、GitHub、字节跳动、百度、智谱、月之暗面、阿里云、腾讯等公司**无关联**，未获其赞助、认可或背书。
- 文中出现的公司名、产品名、模型名、角色名均为各自权利人的商标或项目名，仅用于指代与署名（nominative fair use）。
- 本作按「现状」提供，不对适销性、特定用途适用性作任何担保；游戏内物理/速度/过载数值含艺术化设定，请勿在现实中模仿（详见 `README.md`、`act1/physics-spec.md`）。
- **移除/更正**：若你是权利人，认为署名、素材使用或收录方式需要更正/下架，请通过仓库 Issue 或在 GitHub 联系维护者 **linyucion**（也可使用 GitHub Security Advisory 私密渠道）；我们会尽快核实并处理。欢迎对署名、许可与来源提出补充与修正。
