# 原创视觉、文档与文章许可 · CC BY-NC-SA 4.0

> 本文件说明 **代码以外** 的原创内容如何授权。代码部分（`src/`、`act1/` 页面、`worker/`、`build.mjs`、测试与工具脚本）使用根目录 [`LICENSE`](LICENSE) 的 **MIT** 许可。
>
> 原创视觉/文档：**Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International（CC BY-NC-SA 4.0）**
> 许可摘要：<https://creativecommons.org/licenses/by-nc-sa/4.0/>
> 完整法律文本：[`LICENSES/CC-BY-NC-SA-4.0.txt`](LICENSES/CC-BY-NC-SA-4.0.txt)

## 1. 适用范围

以下**原创内容**由本作作者与协作团队创作，按 CC BY-NC-SA 4.0 授权：

- **原创角色与 3D 造型设计**：原版骑手「醍醐」与死飞车、星鲸/幼鲸、星莲、镜海、星桥、星门、星隧、星影骑手等视觉设计；以及 `src/rider.js`、`src/rider-costumes.js`、`src/celestial.js`、`src/ghosts*.js`、`src/world*.js` 等代码所呈现的原创美术设计。
- **Act I 视觉与角色**：极限环场景、纯 SVG 醍醐与死飞车、盐湖/极光/星涡画面（`act1/index.html` 与 `act1/DESIGN.md`）。
- **UI / 版式 / 海报 / 信息图**：HUD、暂停页、角色面板、更新日志、双视角封面、分镜与规格书信息图、文章排版。
- **图像素材**：`assets/portraits/*.webp` 中的原创部分、`docs/screenshots/`、`docs/article/images/`、`releases/` 内历史构建中展示的原创画面。
- **文档与文章**：`README.md`、`ARCH.md`、`CHANGELOG.md`、`CREDITS.md`、`act1/DESIGN.md`、`act1/physics-spec.md`、`docs/article/` 中的文章与文案、`worker/Omega-COOP.md` 等文字内容。
- **游戏内文案**：星语（Character Whispers）、更新日志、暂停页与角色面板文案、导演手记等原创文字（含 M4 与协作 AI 的原创贡献）。

> 代码与美术的边界：生成视觉画面的**源代码**按 MIT 授权；但其中体现的**原创角色设计、场景美术、画面成果与文档**按 CC BY-NC-SA 4.0 授权。再分发时请同时遵守两者；如不确定，按「署名 + 非商业 + 相同方式共享」处理。

## 2. 第三方 / 社区素材（不在上述原创授权范围内）

以下素材的权利属于各自权利人；本仓库仅在获得授权或依其原有许可的范围内收录，**不改变上游权利**，详见 [`NOTICE.md`](NOTICE.md)：

- **小鲸 / 鲸鱼娘**：DeepSeek 标志中的虎鲸所衍生的**社区二创**形象，**不是 DeepSeek 官方角色**；形象参考 B 站 **@ZipZipPipe**、**@这个刀子真甜**、**@上善无形** 与首发页 `whale.chu-2.moe`（2026-10-18，7348 个 `clip-path`）。衍生使用时请保留对社区与三位 UP 主的署名、注明「社区二创，非官方」。
- **dsh-pet 鲸鱼娘（精致版）像素精灵素材**：`Apache-2.0`，仓库 `zhu1090093659/dsh-pet`；随附全文 [`LICENSES/Apache-2.0.txt`](LICENSES/Apache-2.0.txt)。其精致版参考了 DreamSkin 的 “DeepSeek-Whale” 主题（powerdog996，MIT）。
- **chu-pet 官方角色（17 包）与头像素材**：由作者/搭档授权收录；`DeepSeek`、`MiniMax`、`Gemini`、`ChatGPT`、`Claude`、`Copilot`、`Grok`、`CUDA`、`豆包`、`文心`、`GLM`、`Kimi`、`千问`、`QwQ`、`元宝` 等名称与商标归各自权利人所有，本作与这些公司**无关联、未获官方赞助或背书**。
- **MiniMax M4 原画、Q 版表情包与角色设定**：由搭档提供并授权收录；`MiniMax` 名称与商标归 MiniMax 所有，本作中的 M4 为**非官方同人拟人**，不代表 MiniMax 立场。
- **Three.js r170**：MIT，随附 [`LICENSES/three-MIT.txt`](LICENSES/three-MIT.txt)；构建时内联进单文件。
- 其他依赖与开发工具（esbuild、Hono、Zod、Vitest、Wrangler 等）见 [`NOTICE.md`](NOTICE.md) 与 [`LICENSES/`](LICENSES/)。

## 3. 再分发与二次创作要求

如果你转载、改编、再发布本作的原创内容（文章、截图、视频、改作、二创、同人游戏等），请遵守 CC BY-NC-SA 4.0：

1. **署名（BY）**：注明原作者与来源，建议格式：
   > OMEGA / 虚空骑迹 — 小鲸（DeepSeek Harness）× MiniMax M4 × linyucion，以及 Agent Team 与社区创作者。原仓库：`<本仓库链接>`，许可：CC BY-NC-SA 4.0。
   并保留 `CREDITS.md` / `NOTICE.md` 中的全部署名（尤其是鲸鱼娘社区三位 UP 主、dsh-pet、chu-pet、MiniMax M4）。
2. **非商业（NC）**：不得将本作原创内容用于商业目的（包括付费分发、付费墙、广告变现、商业产品内嵌、商业周边等）。如需商业使用，请先取得维护者与相关权利人的书面许可。
3. **相同方式共享（SA）**：改编作品须以相同许可（CC BY-NC-SA 4.0）发布；不得附加额外法律条款或技术限制。
4. **标明修改**：若你修改了内容，请说明修改内容与日期。
5. **不得暗示背书**：不得暗示原作者、社区创作者、DeepSeek、MiniMax 或其他公司认可、赞助或参与你的作品。
6. **保留上游权利**：对第三方/社区素材的使用，同时受其各自许可与原权利人要求约束；如无法同时满足，请勿使用该素材。

## 4. 历史版本（`releases/`）

`releases/` 中保留了 v3.1 最终版（`b4da49b0`）、v3.0（`26bc162b`）、v2.2（`99e9a484`）、v2.1（`3224c7f5`）、v2.0 凌晨首发版（`72e6a97c`）与 v2.0 QA 候选（`14ca820b`）的单文件构建，用于历史留存与可下载归档。它们同样包含公开角色素材（chu-pet、MiniMax M4、社区鲸鱼娘）与原创视觉/文案，**以上许可、署名与声明同样适用**。线上只发布 v3.2；旧版不承诺继续维护新功能。`dev/hd-pack/`（v2.2 2K 写真/512 头像/立绘总览）、`dev/ultra-pack/`（v3.1 小鲸 & M4 MAX ULTRA GLB/4K/手机壁纸/觉醒立绘/1024 头像）与 R2 角色包（`omega-riders-hd-v2.2.zip`、`omega-max-ultra-v3.0.zip`、`omega-max-ultra-v3.2.zip`）同样适用本许可与署名。

## 5. 合理使用与移除

- 本作是社区同人/非商业创作，与 DeepSeek、MiniMax、Anthropic、OpenAI、Google、xAI、NVIDIA、GitHub、字节跳动、百度、智谱、月之暗面、阿里云、腾讯等公司无关联。
- 若你是权利人，认为某处署名、使用方式或素材收录需要调整/移除，请通过仓库 Issue 或 GitHub 联系维护者 **linyucion**；我们会尽快核实并处理。
- 署名错误、遗漏或需要补充许可说明，也欢迎提 Issue 或 PR。
