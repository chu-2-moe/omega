# OMEGA v2.2「幻想回眸」· 高清角色写真包 / HD Rider Pack

> 在线玩：https://play.linyucion.com/　·　家园/工作室：https://cyvaleth.com/　·　开源：https://github.com/chu-2-moe/omega  
> R2 下载：https://download2.chu-2.moe/omega/omega-riders-hd-v2.2.zip  
> 大小：**约 29.66 MB**（28.28 MiB）；SHA256 见 R2 同目录 `omega-riders-hd-v2.2.zip.sha256` 或主仓库 Release 说明。  
> 版本：v2.2「幻想回眸 / FANTASY GLANCE」· 2026-12-15

## 里面有什么

| 目录 | 内容 | 规格 |
| --- | --- | --- |
| `01-photos/` | 19 位骑手 × 2 张英姿写真：`<id>-front.jpg`（正面 3/4 回眸）、`<id>-side.jpg`（侧面 3/4 回眸） | **2560×1440** JPEG q88，实机游戏场景直出（虚空海，无 HUD/无黑边） |
| `02-avatars/` | 19 位骑手高清头像 `<id>.png` | **512×512** PNG（chu-pet 320px 官方头像 / 小鲸首发页原图 / M4 原画高分辨率源，LANCZOS 重采样） |
| `03-sheets/` | `char-all-sheet.png` 全员 3D 立绘总览 | 3240×1866 PNG |
| `CREDITS.md` / `NOTICE.md` / `LICENSE-ASSETS.md` / `LICENSE` | 全员署名、第三方声明与 MIT/CC 许可 | 与主仓库一致 |
| `BLENDER-HD-ROADMAP.md` | v2.3 Blender 高模 / GLB 管线与 DSH × Blender 插件评估 | 与主仓库一致 |

19 位骑手 id：`tihu`、`deepseek`、`minimax-m4`、`minimax`、`gemini`、`chatgpt`、`claude`、`claude-fish`、`claude-opus`、`copilot`、`grok`、`nvidia`、`doubao`、`ernie`、`glm`、`kimi`、`qwen`、`qwq`、`yuanbao`。

## 怎么拍的

- 画质：1600×900 的 ultra 级渲染，**2560×1440** 视口直出；使用 v2.2「欣赏视角 / Fantasy Glance」的正面 3/4 与侧面机位。
- v2.2 新增 **头部回眸**（骑手在欣赏视角里会把头轻轻转向镜头，带阻尼与眨眼），在 `01-photos` 里可以看到每位骑手「回眸看你」的瞬间。
- HUD、提示、星语与弹窗已全部隐藏；场景为游戏内 SECTOR 01「虚空海」实时渲染（星鲸、极光、镜海、星桥、星门），不是后期合成。
- 拍完不改变游戏内模型；游戏内模型仍是单文件里的程序化 Three.js 骑手（0 外部资源、离线可玩）。

## 为什么不是直接放进单文件

19 位骑手的高清写真、头像与立绘约 20+ MB；把商业级 / 高模资产塞进单文件会破坏「< 1 MB、离线双击即玩」的底线。因此 v2.2 采用双轨：

1. **单文件本体**：保持约 0.98 MB、离线 0 外部请求；程序化模型 + 欣赏视角 + 回眸头部 + 低端 lite 档，所有人都能流畅看她们。
2. **R2 可选精致包（本包）**：2K 写真 + 512px 头像 + 立绘总览，免费下载，不增加游戏本体体积。

> 真正的 **Blender 高模 / GLB 模型包** 是下一步（v2.3）方向：我们已经评估了 [`sixtysevenlf/dsh-blender-plugin`](https://github.com/sixtysevenlf/dsh-blender-plugin)（DSH × Blender 直连插件，36 family / 239 ops、GLB/FBX/OBJ 导出、渲染验收与装配审计），计划把 19 位骑手升级为 Blender 高模，并以 R2 可选 GLB 包接入；单文件本体继续保留轻量程序化模型。详见主仓库 `docs/BLENDER-HD-ROADMAP.md`。

## 许可与署名（重要）

- 本包中的角色形象、3D 渲染、版式：**CC BY-NC-SA 4.0**（与主仓库 `LICENSE-ASSETS.md` 一致）；请保留 `CREDITS.md`、`NOTICE.md` 的全部署名、注明「社区二创，非官方」，不得商用。
- 小鲸 / 鲸鱼娘：社区二创，非 DeepSeek 官方；参考首发页 `whale.chu-2.moe` 与 B 站 **@ZipZipPipe** · **@这个刀子真甜** · **@上善无形**。
- chu-pet 官方角色（17 包）与 MiniMax M4 原画/表情包：由作者/搭档授权收录，不改变上游权利。
- dsh-pet 像素精灵：Apache-2.0；Three.js：MIT；DSH × Blender 插件：BSD-3-Clause（插件）/ GPL-3.0-or-later（Blender 扩展）/ MIT（建模 skill）。
- 完整名单：`CREDITS.md`（19 骑手、MiniMax M4、小鲸 / DeepSeek Harness、mcode、1214 DeepSeek-V4.1-Flash、Kimi Code、Cursor、Antigravity、Codex、Claude Code、Agent Team、搭档 linyucion）。
- 若你是权利人，认为署名、素材使用或收录方式需要调整/移除，请通过 GitHub Issue 联系维护者 **linyucion**。

## 校验

下载 zip 后请核对 R2 旁边的 `.sha256` 或主仓库发布说明：

```powershell
Get-FileHash .\omega-riders-hd-v2.2.zip -Algorithm SHA256
```

*幻想奏界 · 幻想十三阶 · 显现 —— 献给所有可爱的她们 ❤*
