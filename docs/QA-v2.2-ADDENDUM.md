# QA v2.2 附录 · 最终包与验收后修订（root 补记）

> 对应报告：[`qa-v22-report.md`](qa-v22-report.md)（qa-lab 定稿，PASS 52 / FAIL 0 / WARN 4 / SKIP 4；41 张 `qa-lab-v22-*.png`）。
> 本附录记录报告完成后的两项收尾（不改变游戏构建、不影响 QA 结论）。

## 1. 最终构建未变

- `omega/index.html` = **988,362 B**，SHA256 `99e9a4847e918863f99289d4f681fd5f8f9649a505d0baf7329672235e753acf`；线上 `/` 与 `/download` = 988,729 B（beacon +367）；Worker `b7d4ec4b-5e5c-4be2-96a0-cc92c2ef4df5`。
- 本附录的 HD 包重打包**未改动游戏构建**；QA 报告中的功能/性能/联机结论继续有效。

## 2. HD 角色包重打包（解决 QA WARN 1 / WARN 2）

QA 指出：首版 R2 包内 `CREDITS.md` / `NOTICE.md` / `LICENSE-ASSETS.md` 仍是 v2.1 版本头；且切换窗口曾短暂取到旧 60 文件包。已处理：

- 包内文档全部更新为 **v2.2**：`CREDITS.md`（v2.2 构建/Worker、五姐妹审阅、R2 包、Blender 路线）、`NOTICE.md`（五姐妹 + sixtysevenlf 插件、v2.2 包/路线声明）、`LICENSE-ASSETS.md`（v2.2 + `dev/hd-pack` + R2 包）、`LICENSE`、`BLENDER-HD-ROADMAP.md`、`README.md`。
- **最终包**：`https://download2.chu-2.moe/omega/omega-riders-hd-v2.2.zip`
  - 大小：**29,658,815 B**（28.28 MiB）
  - SHA256：**`6742ac347617971d7bfd77be05c1818ebb49ca0029e6ceba6460e03e1ddd7f16`**
  - 文件数：**64**（38 × 2560×1440 写真 + 19 × 512px 头像 + 1 × 3240×1866 立绘总览 + 6 份文档）
  - `.sha256`：`https://download2.chu-2.moe/omega/omega-riders-hd-v2.2.zip.sha256`（已核对一致）
- 此前 QA 报告中的 `e43ae4b1… / 29,656,061 B`（以及更早 `a8549415… / 29,641,989 B`）**已被本最终包取代**；三版包内容差异仅为包内文档版本与许可文件补全，图片/头像/立绘逐字节相同。
- 已复核：R2 对象 HEAD 200、`.sha256` 一致、zip 可解、图片规格抽样正常。建议公开宣布前再确认 CDN 缓存（若仍见旧 ETag，加 `?v=6742ac34` 强制刷新）。

## 3. 「core 170」测试路径说明

QA 未找到 root 提到的 core 170 独立脚本；实际脚本在 **`tools/core-test.mjs`**（`node tools/core-test.mjs`），root 在最终构建后复跑：**170 断言通过**（WASM / JS fallback 对拍）。公开仓库已包含该文件与 npm script `test:core`。其余测试：`dev/v21-rules-test.mjs` 48/48、`dev/voices-preview.mjs` 2018 checks、Worker 48/48。

## 4. 其余 WARN / SKIP 状态

- WARN 3（CPU 6× 极端限速 20–25 fps）：如实保留；这是**纯 CPU 限速**极端模拟，不等于真实低端 GPU；自动降档在 1.78 s 首降、3.48 s 到 lite、6.60 s 到 DPR 0.53，单调无震荡；真实低端 GPU/真机列入 SKIP。
- WARN 4（`tide` 近景装饰环）：保留为低优先视觉观察；无白爆、可读。
- SKIP 4 项与 QA 报告一致：photo 内 V/B 换机位按键（photoTag/H/B 预览已验）、隧道出入口逐帧/真机触屏音频全屏高刷/Safari-Firefox、真实低端 GPU/真机、线上未重复双端（本地 dev 同 SHA 已过）。

## 5. 结论

v2.2 `99e9a484…` 通过独立验收（**PASS 52 / FAIL 0 / WARN 4（低优先/信息）/ SKIP 4**），可交付、已上线；最终 R2 HD 包为 **29,658,815 B / SHA256 `6742ac34…` / 64 文件**。感谢 qa-lab 的严格验收与五姐妹的审阅 ❤
