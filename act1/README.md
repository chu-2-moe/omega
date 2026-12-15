# Act I · 极限环 / EDGE

> 本目录保存 OMEGA 的开场幕 **Act I「极限环」** 的冻结产物、设计文档与独立物理复核脚本。
> 页面本体来自更早的独立作品《醍醐往后骑车 · EDGE / 极限环》，在 OMEGA v1.x 中被冻结为单文件并用 iframe 内嵌；**本目录内容保持冻结，不再改动**。

## 文件

| 文件 | 说明 |
| --- | --- |
| `index.html` | Act I 冻结页面（370,511 B，SHA-256 `5e500dea6383941bedd5f8bfebaabe0c79168f7e859a020dfe687605f2220e53`）。纯 HTML/CSS/SVG，零 Canvas、零位图、零外部请求 |
| `DESIGN.md` | Act I 设计契约：世界观、角色、物理模型、画面与动效规范 |
| `physics-spec.md` | 物理复核：平路终速 89.53 km/h、入环门槛 88.37 km/h、余量 +1.16 km/h、环内 0.00–6.38 g 等推导与敏感性分析 |
| `tools/physics-check.mjs` | 独立复核脚本（不引用页面源码，无第三方依赖）。`node tools/physics-check.mjs --quick` 或 `--json` |

## 在 OMEGA 中如何使用

`build.mjs` 读取 `act1/index.html`，注入父页面桥接脚本（状态上报、进化/静音/按键转发），随后以 gzip + base64 内嵌进最终的单文件 `index.html`。运行时由 `src/main.js` 放进全屏 iframe 的 `srcdoc`，完成 Act I 后自动收束进入「遁入虚空」与 PV。

> 若只想要纯 SVG 的 Act I：直接用浏览器打开本目录的 `index.html` 即可，它本身是完整独立的单文件页面。

## 声明

- Act I 的物理数值 2500 W、200 rpm、6–7.3 g 属于**精灵设定 / 艺术化表现**，请勿在现实中模仿；完整数值与合理性讨论见 `physics-spec.md`。
- Act I 的原创视觉、文档与代码同样适用本仓库的许可：代码 MIT；原创视觉/文档 CC BY-NC-SA 4.0。详见根目录 `LICENSE`、`LICENSE-ASSETS.md`、`NOTICE.md`。
- 本目录不含 Act I 的构建源码（`src/`、`parts/`、`build.mjs` 等留在上游归档仓库）；这里只保留可独立运行的冻结页面、设计契约和可复现的物理复核脚本。
