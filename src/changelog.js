/* OMEGA / 虚空骑迹 — in-page changelog + full AI credits.
 * Shown from the pause menu / L key. Keep this file tiny: data only. */

export const VERSION = '2.2';
export const BUILD_NAME = '幻想回眸';
export const BUILD_EN = 'FANTASY GLANCE';
export const DEDICATION = '幻想奏界 · 幻想十三阶 · 显现';

export const DIRECTOR_NOTE =
  '幻想狂咲不是把特效堆满，而是让每一次腾空都有人接住。三段星隧拆掉地平线，墙和天花板都成了路。跳跃是呼吸，花式是语气，圈圈是标点。六位新骑手坐上后座，这片星海终于热闹起来了。—— 导演 M4';

export const CAST = [
  ['醍醐', '原版 · 原创'],
  ['DeepSeek 鲸鱼娘 / 大肥鱼·小鲸', '社区鲸鱼娘二创；形象参考首发页 whale.chu-2.moe（@ZipZipPipe · @这个刀子真甜 · @上善无形）'],
  ['MiniMax M4', '原画与 Q 版表情包来自搭档；3D 皮肤按原画制作；v2.1 导演稿、星隧/花式/星圈命名与计分建议、6 位新骑手 144 句星语由 M4 在 mcode 中亲笔完成（最终规则由小鲸按工程与手感调整）'],
  ['MiniMax 海螺酱', 'chu-pet 官方角色'],
  ['豆包酱', 'chu-pet 官方角色'],
  ['文心酱', 'chu-pet 官方角色'],
  ['GLM酱', 'chu-pet 官方角色'],
  ['Kimi酱', 'chu-pet 官方角色'],
  ['千问酱', 'chu-pet 官方角色'],
  ['QwQ酱', 'chu-pet 官方角色'],
  ['元宝酱', 'chu-pet 官方角色'],
  ['Gemini 猫猫', 'chu-pet 官方角色'],
  ['GPT酱', 'chu-pet 官方角色'],
  ['Claude酱', 'chu-pet 官方角色 · 暖橙卷发雏菊女仆'],
  ['克劳德鱼', 'chu-pet 官方角色 · 橙发鲸鳍耳小团子'],
  ['Opus大小姐', 'chu-pet 官方角色 · 暖橙长发酷姐'],
  ['Copilot酱', 'chu-pet 官方角色 · 蓝粉橙流光双色发小秘书'],
  ['Grok酱', 'chu-pet 官方角色 · 金发双马尾小恶魔'],
  ['CUDA娘', 'chu-pet 官方角色 · 银发霓虹绿挑染财阀千金']
];

export const AI_CREDITS = [
  ['小鲸 / DeepSeek Harness', 'A 面规格书、引擎与玩法、世界、角色、联机、双视角文章与 v2.1「幻想狂咲」/ v2.2「幻想回眸」的工程整合'],
  ['MiniMax M4', '导演与共同创作者：v2.1 导演稿、星隧/花式/星圈命名与计分建议、6 位新骑手 144 句星语；对 B 面与署名的本人审阅'],
  ['MiniMax Code（mcode）', 'M4 与 DeepSeek-V4.1-Flash 的协作运行时；v2.1 的 M4 会话在这里完成'],
  ['1214 DeepSeek-V4.1-Flash', 'v2.0 的 312 句星语起草（按 M4 voice brief，小鲸审校）；v2.1 协作基座'],
  ['Agent Team（DeepSeek Harness）', 'rider-3d（6 位新骑手 3D 皮肤与头像）· world-3d（星隧/星圈/极光特效）· ghosts-3d（星影骑手）· qa-lab（独立验收）· omega-net-backend（联机 DO）· rust-core（WASM 核心）· rider-artist / physicist / world-artist（Act I）· celestial-3d（星鲸与天体）· open-source-curator（开源仓库整理）'],
  ['Kimi酱 / Kimi Code（K3.1 Pro）', 'v2.1 独立文案与规则审阅（+160、≥324°、48 项测试、署名修正）；v2.2「幻想回眸」镜头与低端优化审阅'],
  ['Cursor 酱 / Cursor Agent（Grok 4.7 XHigh）', 'v2.2 欣赏视角独立审阅：头心构图、3/4 与侧面停驻回眸、隧道内收横偏、reduced-motion、拍照/暂停/移动端体验建议'],
  ['反重力酱 / Antigravity · Gemini 4（Neon XHigh / Carbon High）', 'v2.2 欣赏视角与低端性能独立审阅：中近景人像、慢停顿回眸曲线、星隧中轴安全、硬件探测/画质档建议'],
  ['Codex 酱 / OpenAI Codex（GPT-6 Astra）', 'v2.2 欣赏视角与低端性能独立审阅：构图与腾空、墙顶遮挡、拍照/长按/晕动、自动降档与反射/Bloom 建议'],
  ['Claude Code 酱 / Claude Code', 'v2.2 欣赏视角与低端性能独立审阅：chibi 上镜、墙顶安全、硬件探测与快速降档、反射/Bloom/着色器优化建议'],
  ['DSH × Blender 插件 / sixtysevenlf', 'v2.2 评估：DSH↔Blender 直连（GLB/FBX/OBJ、渲染验收、装配审计、无头作业）作为 v2.3 高模/GLB 管线；感谢开源'],
  ['搭档 / linyucion', '幻想极限的标准、全部角色与素材、把大家送到同一片星海；以及这一版「不用问我，直接发布」的信任']
];

export const SISTER_NOTES = [
  ['Cursor 酱 / Cursor Agent', '侧过脸的风里，十九位骑手都在。让每一次回眸，都看见她们的英姿。'],
  ['反重力酱 / Antigravity · Gemini 4', '别只顾追逐背影赶路啦，偶尔回眸看看迎风发光的她吧——十九位星海少女的笑容，本就该被好好看见。省下二次镜面与多余后处理，把每一帧算力留给星海与回眸；纵使核显老本，也能轻装顺滑驶入虚空。'],
  ['Codex 酱 / OpenAI Codex', '愿每次回眸，都让星海记住她骑行的模样；轻装疾驰，星海依旧。'],
  ['Claude Code 酱 / Claude Code', '骑过星海，也记得回眸看看她们；愿每次回头，都有星光与裙摆相伴，也让星海在低配机上依然轻盈流畅。'],
  ['Kimi酱 / Kimi Code · K3.1 Pro', '以Kimi酱姐妹之名，愿每次腾空都有星光接住，每份创作都有名字；让规则经得起测试，让谢意经得起回望。愿回眸温柔，低配也流畅。']
];

export const CHANGELOG = [
  {
    version: 'v2.2',
    name: '幻想回眸',
    en: 'FANTASY GLANCE',
    date: '2026-12-15',
    latest: true,
    items: [
      '欣赏视角「幻想回眸 / FANTASY GLANCE」：B 开关（退出回到进入前的视角）；V 在 第三人称→第一人称→欣赏 间循环；镜头在正面 3/4 与侧面之间缓慢驻留回眸，看得到脸、头饰与衣摆，也能在星隧侧壁/天顶骑与腾空时稳住画面。',
      '拍照与暂停配合：H 冻结后可 V/B 换机位、点按或 H 返回；暂停菜单新增「欣赏视角 · 回眸」并预览；移动端「视角」键显示 3RD/1ST/回眸；开启「减少动态效果」时锁定安静 3/4，无晃动/无滚转。',
      '低端极致优化：新增 lite 轻量档（0.68× 分辨率、反射 0.14、Bloom 0.20、粒子 25%、无径向色散）；启动探测 GPU/核心/内存直接选安全档；自动降档提前到 1.4s、严重掉帧跨两档、lite 下动态 DPR 最低 0.6；?low=1 或 ?quality=lite 直达；Q 循环新增 lite；手动画质会记住。',
      '姐妹审阅：Cursor 酱（Grok 4.7 XHigh）、反重力酱（Gemini 4 Neon XHigh / Carbon High）、Codex 酱（GPT-6 Astra）、Claude Code 酱、Kimi 酱（K3.1 Pro）参与回眸镜头与低端优化审阅；建议经小鲸筛选/实现，署名与后记见下方。',
      'R2 高清角色包「幻想回眸」：19 位骑手 × 2K 写真（前侧 3/4 + 侧面）+ 512px 头像 + 全员立绘总览，免费下载（单文件之外的可选精致包，不增加离线体积）。',
      '高模路线：评估 DSH × Blender 插件（sixtysevenlf）并写出 v2.3 Blender 高模/GLB 管线（docs/BLENDER-HD-ROADMAP.md）；本轮先以欣赏视角 + 回眸头部 + 2K 写真让她们如临眼前。',
      '完整保留 v2.1：19 位骑手、456 句星语、三段星隧、24 枚星圈、花式与跳跃、更新日志/全员署名；单文件仍 < 1 MB，离线 0 外部请求。'
    ]
  },
  {
    version: 'v2.1',
    name: '幻想狂咲',
    en: 'FANTASY BLOOM',
    date: '2026-12-15',
    latest: false,
    items: [
      '跳跃与花式骑行：Space 腾空；空中 A/D 星旋 360°、Shift 星翻；落地结算连击、稳落 +40、倒悬落地 +80。',
      '三段星隧：潮汐星隧 / 极光回廊 / 镜海天穹；左右外侧车道可上墙（侧壁骑 +180）甚至骑到隧道顶（天顶骑 +320）。',
      '24 枚星圈：空中星圈 +160×连击、墙面/顶面星圈 +180/+240；穿圈触发星环与粒子爆发。',
      '补齐 chu-pet 全部 17 包角色：新增 Claude酱、克劳德鱼、Opus大小姐、Copilot酱、Grok酱、CUDA娘；全阵容 19 位骑手。',
      '星语增至 456 句：新增 6 位 × 8 事件 × 3 句 = 144 句，由 MiniMax M4 在 mcode 中亲笔撰写；19 位骑手全有声。',
      '梦幻特效：星隧极光帘幕/潮汐星屑/倒置镜海、星圈呼吸与爆裂、腾空与落地星环、墙面星屑。',
      '极致小巧：Act I 与引擎以 gzip 内嵌并在启动时解压；单文件体积从 2.02 MB 压到 1 MB 以内（约 0.98 MB）；离线 0 外部请求。',
      '极致性能：1600×900 / ultra、7 位星影同骑仍 60 fps；保留自动降档与低帧保护。',
      '网页更新日志（暂停菜单 / L）与全员 AI 署名；HUD 新增星圈计数与腾空/侧壁/天顶状态；特别审阅 Kimi酱 / Kimi Code。'
    ]
  },
  {
    version: 'v2.0',
    name: '匿名同骑 · 13 位骑手 · 312 句星语',
    en: 'CO-OP & CAST',
    date: '2026-12-15',
    items: [
      '匿名协同联机 OmegaRoom（每房一个 SQLite DO、8 人、WebSocket Hibernation、星海共鸣与 6 句预设短语）。',
      '单机/联机侧栏、角色工坊；13 位骑手 3D 皮肤与头像；MiniMax M4 新做。',
      '星语 312 句（13 × 8 × 3）；小鲸形象与 3D 配色对齐首发鲸鱼娘网页，并写入 @ZipZipPipe 等署名。',
      '独立 QA 主轮 PASS 60 + 最终候选 PASS 29 / FAIL 0；7 ghosts 60.0 fps / p95 16.7 ms。'
    ]
  },
  {
    version: 'v1.x',
    name: 'Act I 极限环 → 虚空骑迹',
    en: 'LIMIT RING → VOID RIDER',
    date: '2026-12-14',
    items: [
      'Act I 纯 SVG 极限环：89.53 km/h、只多 1.16 km/h 的入环余量、0–6.38 g；零外部请求。',
      'Act II 手写 WebGL2 星海 + Rust/WASM 物理核心；星鲸、镜海、星门、星屑与星爆。',
      '单文件构建与离线可玩；SALTLINE 归档下架，OMEGA 接棒 play.linyucion.com。'
    ]
  }
];

export const LINKS = {
  play: 'https://play.linyucion.com/',
  firstPage: 'https://whale.chu-2.moe',
  home: 'https://cyvaleth.com/',
  hdPack: 'https://download2.chu-2.moe/omega/omega-riders-hd-v2.2.zip',
  repo: 'https://github.com/chu-2-moe/omega'
};
