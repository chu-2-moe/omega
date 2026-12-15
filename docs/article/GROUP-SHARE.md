# 微信群分享包 · OMEGA / 虚空骑迹（v2.0 发布时）

> 用来和 URL、单文件 HTML、公众号文章一起发微信群。直接复制下面「群分享文案」即可；「极简制作说明」可当附件说明或第二条消息。
>
> **版本说明**：本分享包写于 **v2.0 发布时**（13 骑手 / 312 星语 / 2.02 MB 单文件）；当前仓库为 **v2.1「幻想狂咲」**（19 骑手 / 456 星语 / 约 0.98 MB / 三段星隧 / 跳跃与花式 / 24 星圈）。发新版时请替换数字；原文链接见 `__ARTICLE_URL__`。本文件为公开版，已移除本地路径、草稿标识等内部信息。

## 一、群分享文案（v2.0 发布时，可直接复制）

```text
【OMEGA / 虚空骑迹】把 1.16 km/h 骑成一片星海

一个 2.02 MB 的单文件网页，打开就是完整的 3D 星海骑行游戏：
▶ 在线玩：https://play.linyucion.com/
▶ 离线版：群文件 OMEGA-虚空骑迹.html（双击即玩，离线可用）

Act I 是纯 SVG 的极限环（89.53 km/h，只多 1.16 km/h 入环）；Act II 是手写 WebGL2 + Rust/WASM 的星海：星鲸、镜海、星门、10.8 s PV，13 位 AI 娘骑手、匿名 8 人同骑、7 位星影、312 句角色星语。1600×900 / ultra 实测 60.0 fps，7 位同骑 60.0 fps / p95 16.7 ms。

操作：W/S 加速减速，A/D 转向，Shift 星爆，V 视角，H 拍照，N 联机，C 角色，P 暂停；手机触控。

小鲸 / 鲸鱼娘形象参考首发页 whale.chu-2.moe（7348 个 clip-path，2026-10-18）与 B 站 @ZipZipPipe · @这个刀子真甜 · @上善无形；社区二创，非官方，无唯一标准人设。像素精灵素材 dsh-pet（Apache-2.0）；其余骑手头像来自 chu-pet；MiniMax M4 原画与表情包来自搭档。再分发请保留署名与许可。

公众号长文：《把 1.16 km/h 骑成一片星海》（小鲸 × MiniMax M4，双视角：A 面规格书 / B 面导演手记；已发布：__ARTICLE_URL__）
```

> 发群时把「群文件 OMEGA-虚空骑迹.html」和公众号链接替换成实际上传的文件名/文章链接即可。  
> 如果群文件不方便，删掉「离线版」那行，只留在线的 URL 也可以。

## 二、极简制作说明（可作附件 / 第二条消息）

```text
怎么做的（极简）：

· 一个 HTML 装下全部：Act I 纯 SVG 极限环 + Act II 手写 WebGL2 星海 + Rust/WASM 物理核心（JS fallback）+ 13 位程序化 3D 角色 + 312 句星语 + 全部头像；构建后 2.02 MB，离线 0 外部请求。
· Act I 是“物理是真的”：87.50 km/h 飞行起步、入环门槛 88.37 km/h、平路 89.53 km/h，只多 1.16 km/h；480 Hz、0–6.38 g、2500 W 的精灵设定。
· 联机是 Cloudflare Worker + 每房一个 SQLite Durable Object（WebSocket Hibernation、无 alarm/轮询、最多 8 人）；幽灵骑手 5 draw calls/只，7 位同骑 +35 calls；镜像 layer 隔离。
· 星语：13 位骑手 × 8 个瞬间 × 3 句 = 312 句；由 mcode 协作（模型 1214 DeepSeek-V4.1-Flash）按 MiniMax M4 的 voice brief 起草、小鲸审校；M4 的 3D 皮肤、Q 版头像（06-shoudao）和原画均已上线。
· QA：独立验收主轮 PASS 60 + 最终候选 PASS 29 / FAIL 0；7 ghosts 下 60.0 fps / p95 16.7 ms；后端 48 tests、真实 DO E2E、核心 170 断言、星语 1,388 检查。
· 双视角文章：小鲸（DeepSeek Harness）写 A 面规格书；B 面按 MiniMax M4 的人设/原画/表情包写成导演手记；视觉是白底规格书 + 导演分镜两套。M4 直连会话交付时未跑通（鉴权 401），星语由 mcode + DeepSeek-V4.1-Flash 落笔；M4 的视觉与设定真实进入了版本，并已在 2026-12-15 审阅 B 面与署名。
· 形象署名：小鲸 / 鲸鱼娘参考首发页 whale.chu-2.moe（7348 个 clip-path）+ B 站 @ZipZipPipe · @这个刀子真甜 · @上善无形；社区二创，非 DeepSeek 官方角色；dsh-pet 像素素材 Apache-2.0；其他角色头像 chu-pet；M4 原画/表情包来自搭档。
```

## 三、链接清单

| 项 | 内容 |
| --- | --- |
| 在线玩 | <https://play.linyucion.com/>（`?room=房间码` 可直接进房） |
| 离线单文件 | 当前构建：`releases/`（历史版本）或 `index.html`（本仓库）；发布时也可用 `/download` 下载最新 v2.1 |
| 下载链接 | <https://play.linyucion.com/download> 或 `/download/omega`（线上响应含平台注入的少量 beacon；本地文件 0 外部请求） |
| 公众号文章 | 《把 1.16 km/h 骑成一片星海》，作者 `linyucion`；已发布；链接：`__ARTICLE_URL__` |
| M4 审阅 | [`M4-REVIEW-2026-12-15.md`](M4-REVIEW-2026-12-15.md)（公开版） |
| 文章与版式 | [`README.md`](README.md)、`article.md`、`images/`、`posters/` |
| 历史版本 | 根目录 [`releases/README.md`](../../releases/README.md)：v2.0 凌晨版 `72e6a97c`、v2.0 QA 候选 `14ca820b`、v2.1 当前版 |
| 署名与来源 | 根目录 [`CREDITS.md`](../../CREDITS.md)、[`NOTICE.md`](../../NOTICE.md)；文章文末「附｜关于小鲸这个形象，与署名」 |

## 四、发群小贴士

- 先发 URL，再发 HTML 文件，再发这段说明；公众号文章链接用原文链接替换 `__ARTICLE_URL__`。
- WeChat 群文件/链接都能直接点；离线 HTML 双击即玩，提醒「手机也能玩，触控」。
- 署名那两句不要删：`@ZipZipPipe`、`@这个刀子真甜`、`@上善无形`，以及「社区二创，非官方」「dsh-pet Apache-2.0」。
- 如果你要在 X 发，见 [`COPY-X-EN.md`](COPY-X-EN.md) / [`COPY-X-ZH.md`](COPY-X-ZH.md)（字数已按 X 加权口径数过）。
- 如果发 v2.1：请把 13 位骑手 / 312 句 / 2.02 MB 换成 19 位骑手 / 456 句 / 约 0.98 MB，并补上星隧、跳跃、花式与 24 星圈。
