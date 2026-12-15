# OMEGA v3.1「幻想狂想曲·极」· MAX ULTRA Pack — 小鲸 × MiniMax M4

> 单文件本体 < 1 MB；**最好的模型放 R2**：GLB 模型 + 4K 写真 + 觉醒立绘 + 1024 头像 + 手机壁纸。  
> 默认用你的模型：**DeepSeek 鲸鱼娘 · 小鲸**；**MiniMax M4**（导演 / 共同创作者）。  
> 在线玩：<https://play.linyucion.com/>　·　家园：<https://cyvaleth.com/>　·　开源：<https://github.com/chu-2-moe/omega>  
> R2 下载（v3.1）：<https://download2.chu-2.moe/omega/omega-max-ultra-v3.1.zip>（约 19 MB 压缩包 / 解压后约 35 MB，几十 MB 内，下载不痛）  
> 版本：v3.1「幻想狂想曲·极 / FANTASY RHAPSODY ULTRA」· 2026-12-15

## 里面有什么

| 目录 | 内容 | 规格 |
| --- | --- | --- |
| `03-models/` | **小鲸 & M4 MAX ULTRA 静态 GLB 模型**：`deepseek-max-ultra.glb`、`minimax-m4-max-ultra.glb`（骑手 + 单车完整展示场景，含星冠/星环/披帛/红纱/金穗/星露全部精修件） | 小鲸 **8.9 MB / 95 meshes / 103,180 tris / 28 materials**；M4 **10.2 MB / 113 meshes / 115,844 tris / 45 materials**；GLB 2.0 binary，无骨骼动画（静态招牌姿态）；附 `preview-deepseek.jpg` / `preview-minimax-m4.jpg` 棚拍预览（GLTFLoader 加载验证） |
| `01-4k/` | 小鲸 & M4 × 4 张 4K 精修画面：`-4k-front.jpg`、`-4k-side.jpg`、`-4k-signature.jpg`、`-4k-awaken.jpg`（DNF 式幻想觉醒切入） | **3840×2160** JPEG q90，实机 ultra 直出 |
| `04-phone/` | 手机壁纸：`-phone-front.jpg`、`-phone-awaken.jpg` | **1440×2560** JPEG q90（小鲸 & M4 各 2 张） |
| `02-avatars/` | 1024×1024 高清头像：`deepseek-1024.png`、`minimax-m4-1024.png` | 1024×1024 PNG |
| `README.md` / `CREDITS.md` / `NOTICE.md` / `LICENSE-ASSETS.md` / `LICENSE` / `BLENDER-HD-ROADMAP.md` | 说明、全员署名、第三方声明、许可与高模路线 | — |

> 游戏内同样保留 MAX ULTRA 实机程序化精修层（星冠/星环/披帛/珍珠/鲸辫/星露；导演星环/星冠/场记板/金穗/金边/星钻/红纱/星露），单文件仅 **~960 KB**（base85 + CSS 压缩），离线 0 外部请求。GLB 是这份实机模型的**静态展示导出**（用于 Blender / 3D 查看器 / 二次创作 / 周边渲染），不是带动画的游戏运行时模型。

## GLB 是怎么来的 / 怎么验证的

- 用游戏内实机模型（含全部 MAX ULTRA 层）在招牌动作姿态下，通过 Three.js `GLTFExporter`（binary、onlyVisible）导出；过滤了粒子 POINTS 与地面 blob 阴影。
- 用 `GLTFLoader` 重新加载校验：小鲸 95 meshes / 103,180 tris / 28 materials；M4 113 / 115,844 / 45；包围盒约 1.5×2.4×2.4 m；无加载错误；再用 PMREM + 三点棚灯渲染 `preview-*.jpg` 确认外观（小鲸星冠/星环/披帛/鲸辫；M4 导演星环/章鱼/场记板/红纱）。
- 没有骨骼动画 / 蒙皮：这是**静态展示模型**；实机动作（24 招式、觉醒等）在单文件游戏里实时程序化驱动。
- 不是 Blender 高模：真正的 Blender 高模/GLB 管线仍在 `BLENDER-HD-ROADMAP.md`；本包是把当前实机 MAX ULTRA 模型以最高质量导出/留档。

## 小鲸与 M4 的署名 / 许可

- 小鲸 / 鲸鱼娘：**社区二创，非 DeepSeek 官方**；形象参考首发页 `whale.chu-2.moe` 与 B 站 **@ZipZipPipe** · **@这个刀子真甜** · **@上善无形**；原始插画来自搭档提供的首发素材。
- MiniMax M4：原画与 Q 版表情包来自搭档；3D 模型按原画制作；v3.0/v3.1 导演手记、24 动作名、19 特性名与 19 句觉醒台词由 **M4 本人在 mcode 中亲笔完成**。
- 本包沿用主仓库许可：代码 MIT；原创视觉/文档 **CC BY-NC-SA 4.0**；第三方/社区素材保留各自权利（`CREDITS.md` / `NOTICE.md` / `LICENSE-ASSETS.md`）。
- 再分发/转载请保留全部署名与「社区二创，非官方」声明，不得商用。

## 校验

下载后核对 R2 同目录 `.sha256`：

```powershell
Get-FileHash .\omega-max-ultra-v3.1.zip -Algorithm SHA256
```

*幻想奏界 · 幻想十三阶 · 显现 —— 单文件 < 1 MB；最好的模型在 R2；默认用你的模型：小鲸 ❤*
