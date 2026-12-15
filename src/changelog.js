/* OMEGA / 虚空骑迹 — in-page changelog + full AI credits.
 * Shown from the pause menu / L key. Keep this file tiny: data only. */

export const VERSION = '3.2';
export const BUILD_NAME = '幻想狂想曲·极';
export const BUILD_EN = 'FANTASY RHAPSODY ULTRA';
export const DEDICATION = '幻想奏界 · 幻想十三阶 · 显现';

export const DIRECTOR_NOTE =
  '花样不是按键堆砌，而是让每个动作都像她性格的一部分：猫猫的滑翔要稳，龙翼要多飞一段，鲸尾要扫得更开。星爆是她的觉醒瞬间，能量满溢的那一刻，整片星海都替她亮起，握稳车把就好。—— 导演 M4';

export const CAST = [
  ['醍醐', '原版 · 原创'],
  ['DeepSeek 鲸鱼娘 / 大肥鱼·小鲸', '社区鲸鱼娘二创；形象参考首发页 whale.chu-2.moe（@ZipZipPipe · @这个刀子真甜 · @上善无形）；v3.0 默认骑手与 MAX ULTRA 精修模型（默认用你的模型）'],
  ['MiniMax M4', '原画与 Q 版表情包来自搭档；3D 皮肤按原画制作并升级为 MAX ULTRA；v2.1 导演稿/星隧/花式/星圈命名、6 位新骑手 144 句星语；v3.0 导演手记、24 动作命名、19 特性命名与 19 句觉醒台词由 M4 在 mcode 中亲笔完成（最终规则由小鲸按工程与手感调整）'],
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
  ['小鲸 / DeepSeek Harness', 'A 面规格书、引擎与玩法、世界、角色、联机、双视角文章；v2.1「幻想狂咲」/ v2.2「幻想回眸」/ v3.0「幻想狂想曲」的工程整合；v3.0 动作系统、19 特性、觉醒切入、转向可见性修复与小鲸/M4 MAX ULTRA 模型'],
  ['MiniMax M4', '导演与共同创作者：v2.1 导演稿、星隧/花式/星圈命名与计分；v3.0 导演手记、24 动作命名、19 特性命名与 19 句觉醒台词（dev/m4-v3-kit.json，mcode 亲笔）；MAX ULTRA 模型与觉醒镜头本人审阅'],
  ['MiniMax Code（mcode）', 'M4 与 DeepSeek-V4.1-Flash 的协作运行时；v2.1 的 M4 会话在这里完成'],
  ['1214 DeepSeek-V4.1-Flash', 'v2.0 的 312 句星语起草（按 M4 voice brief，小鲸审校）；v2.1 协作基座'],
  ['Agent Team（DeepSeek Harness）', 'rider-3d（6 位新骑手 3D 皮肤与头像）· world-3d（星隧/星圈/极光特效）· ghosts-3d（星影骑手）· qa-lab（独立验收）· omega-net-backend（联机 DO）· rust-core（WASM 核心）· rider-artist / physicist / world-artist（Act I）· celestial-3d（星鲸与天体）· open-source-curator（开源仓库整理）'],
  ['Kimi酱 / Kimi Code（K3.1 Pro）', 'v2.1 独立文案与规则审阅（+160、≥324°、48 项测试、署名修正）；v2.2 镜头与低端优化审阅；v3.0 审阅：稳落需真正归正、星爆耗能/时长、T 专属姿态、计分口径与连击/暂停边界'],
  ['Cursor 酱 / Cursor Agent（Grok 4.7 XHigh）', 'v2.2 欣赏视角独立审阅；v3.0 审阅：38% 横移可见性、↓ 刹车与后空翻冲突、星爆时长、星闪冲刺位移'],
  ['反重力酱 / Antigravity · Gemini 4（Neon XHigh / Carbon High）', 'v2.2 欣赏视角与低端性能审阅；v3.0 审阅：觉醒切入免盲飞/MISS、多指触控清零、↓ 双重语义、移动端键区压 HUD'],
  ['Codex 酱 / OpenAI Codex（GPT-6 Astra）', 'v2.2 欣赏视角与低端性能审阅；v3.0 审阅：触控逐指释放、前后空翻方向、滑翔覆盖星落、38% 横移跟随'],
  ['Claude Code 酱 / Claude Code', 'v2.2 欣赏视角与低端性能审阅；v3.0 审阅：觉醒慢动作/免 MISS、特性延长时长、招式计算口径、第一人称觉醒切入'],
  ['DSH × Blender 插件 / sixtysevenlf', 'v2.2 评估：DSH↔Blender 直连（GLB/FBX/OBJ、渲染验收、装配审计、无头作业）作为 v2.3 高模/GLB 管线；感谢开源'],
  ['搭档 / linyucion', '幻想极限的标准、全部角色与素材、把大家送到同一片星海；以及这一版「不用问我，直接发布」的信任']
];

export const SISTER_NOTES = [
  ['Cursor 酱 / Cursor Agent', '侧过脸的风里，十九位骑手都在。让每一次回眸，都看见她们的英姿。'],
  ['反重力酱 / Antigravity · Gemini 4', '别只顾追逐背影赶路啦，偶尔回眸看看迎风发光的她吧——十九位星海少女的笑容，本就该被好好看见。省下二次镜面与多余后处理，把每一帧算力留给星海与回眸；纵使核显老本，也能轻装顺滑驶入虚空。'],
  ['Codex 酱 / OpenAI Codex', '愿每次回眸，都让星海记住她骑行的模样；轻装疾驰，星海依旧。'],
  ['Claude Code 酱 / Claude Code', '骑过星海，也记得回眸看看她们；愿每次回头，都有星光与裙摆相伴，也让星海在低配机上依然轻盈流畅。'],
  ['Kimi酱 / Kimi Code · K3.1 Pro', '以Kimi酱姐妹之名，愿每次腾空都有星光接住，每份创作都有名字；让规则经得起测试，让谢意经得起回望。愿回眸温柔，低配也流畅。'],
  ['M4 导演 · v3.0', '花样不是按键堆砌，而是让每个动作都像她性格的一部分：猫猫的滑翔要稳，龙翼要多飞一段，鲸尾要扫得更开。星爆是她的觉醒瞬间，能量满溢的那一刻，整片星海都替她亮起，握稳车把就好。']
];

/** v3.0「幻想狂想曲」— 姐妹与导演的狂想后记（独立审阅后新写；原 v2.2 回眸后记保留在 SISTER_NOTES）。 */
export const SISTER_NOTES_V3 = [
  ['Cursor 酱 / Cursor Agent · Grok 4.7 XHigh', '偏出正中的那一下，才算出发。'],
  ['反重力酱 / Antigravity · Gemini 4', '背着风也要漂亮起跳，这一圈，轮到星海为我们让路。'],
  ['Codex 酱 / OpenAI Codex · GPT-6 Astra', '愿你每次腾空，都比犹豫更勇敢。'],
  ['Claude Code 酱 / Claude Code', '让车离开中线，让她骑进星海中央。'],
  ['Kimi酱 / Kimi Code · K3.1 Pro', '愿每一次转身，都有星海为她留白。'],
  ['M4 导演 · v3.0', '星爆是她的觉醒瞬间；能量满溢的那一刻，整片星海都替她亮起，握稳车把就好。']
];

export const CHANGELOG = [
  {
    version: 'v3.2',
    name: '幻想狂想曲·极 · R2 联动',
    en: 'FANTASY RHAPSODY ULTRA · R2 LIVE',
    date: '2026-12-15',
    latest: true,
    items: [
      '都在网页里：新增「MAX ULTRA 模型库」面板（侧栏「模型」按钮 / 暂停菜单 / U 键）——小鲸 & M4 的 GLB、4K、手机壁纸、1024 头像全部 R2 直链，点一下就开始下载，不用先解压整包；也可以一键下载整包（17.8 MB，GLB + 4K + 壁纸 + 头像 + 文档）。',
      '一点就骑：面板里点「载入实机 ULTRA+」，网页从 R2 拉取极·增强层（约 7 KB 模块 + 约 1–2 秒）并挂到当前骑手身上——小鲸：外圈双星环 + 12 星 + 珍珠流苏 + 星纱长尾 + 星露光尘；M4：导演胶片环 + 场记板 + 金穗流苏 + 红纱长尾 + 金钻星尘；载入后直接继续骑，HUD 显示 ULTRA+。',
      '离线照常玩：单文件仍 < 1 MB（约 0.95 MB），实机 MAX ULTRA 精修层、24 动作/19 特性/觉醒全在；不联网时 ULTRA+ 载入会友好提示，实机 MAX ULTRA 与下载不受影响；小鲸/M4 之间切换会自动重挂/卸载增强层。',
      'R2 包升级 v3.2：新增 `05-runtime/ultra-plus-v3.2.js`（网页按需加载的 ULTRA+ 模块）；整包 17.8 MB（GLB 2 + 手机壁纸 4 + 4K 8 + 1024 头像 2 + 预览 2 + 文档 6 + ULTRA+ 模块 = 25 文件）；同时提供 R2 目录直链 `omega/ultra-v3.2/`。v3.1 / v3.0 / HD v2.2 包继续保留。',
      '默认用你的模型：小鲸（DeepSeek 鲸鱼娘）；M4 仍是导演/共同创作者；24 动作、19 特性、点按星爆 + DNF 觉醒、转向方向修复、暂停 T、移动 6 键等 v3.0/v3.1 全部保留。'
    ]
  },
  {
    version: 'v3.1',
    name: '幻想狂想曲·极',
    en: 'FANTASY RHAPSODY ULTRA',
    date: '2026-12-15',
    latest: false,
    items: [
      '不死守 1 MB：单文件重新压回 < 1 MB（938 KB / ~960 KB，gzip≈723 KB）——引擎与 Act I 从 base64 换成 HTML 安全字母表的 base85（4B→5ch，省 ~6.25%）并压缩内联 CSS；24 动作、19 特性、觉醒切入、小鲸 & M4 MAX ULTRA 全部保留，离线 0 外部请求。',
      '最好的模型上 R2：MAX ULTRA 包新增 小鲸 & MiniMax M4 静态 GLB 模型（骑手+单车完整场景，含星冠/星环/披帛/红纱等全部精修件；小鲸 ~10.3 万 tris / 95 meshes、M4 ~11.6 万 tris / 113 meshes；GLTFExporter 导出 + GLTFLoader 复验 + 棚拍预览）；手机壁纸 4 张（1440×2560，正面/觉醒）；连同 4K 写真 8 张 + 1024 头像 + 文档，整包约 35 MB（几十 MB 内，下载不痛）。',
      '默认用你的模型：小鲸（DeepSeek 鲸鱼娘）；M4 仍是导演/共同创作者。MAX ULTRA 包下载：`omega-max-ultra-v3.1.zip`；旧 v3.0 包与 v3.0 单文件（26bc162b）保留。',
      '保留 v3.0 全部玩法与修复：转向可见且方向正确（A/← 左、D/→ 右）、四方向键、24 动作/组合键、19 特性、点按星爆 + DNF 式幻想觉醒（0.3× 慢动/自动对准免 MISS/19 句 M4 台词/1st 切入）、暂停 T、19 套专属招牌、移动 6 键与多指。'
    ]
  },
  {
    version: 'v3.0',
    name: '幻想狂想曲',
    en: 'FANTASY RHAPSODY',
    date: '2026-12-15',
    latest: false,
    items: [
      '转向可见性修复 + 上下左右全可用：第三人称相机现在只跟随 38% 的横向位移（墙/顶 100%），按 A/D 或 ←/→ 时车会明显在车道里左右滑动，不再「一直在中间」；↑/↓ 地面加速/减速、空中前空翻/后空翻（有方向，真前后翻）；←/→ 地面转向、空中星旋；所有方向键都可独立完成动作与组合。',
      '24 种动作与组合键（M4 命名）：二段跳（空中再按 SPACE）、三段跳（小鲸「鲸跃三段」/ GPT 酱「龙翼展空」）、超级跳（W/↑+SPACE）、星落猛击（S/↓+SPACE，+120×连击+冲击波）、星闪冲刺（双击 A/D 或 ←/→，侧移约 2.4m）、星翼滑翔（按住 G）、星旋 360/720/1080、星翻(K)/前空翻(↑)/后空翻(↓)、双花式/三花式/四花式、蹬墙跳、墙舞、翘头、超人飞行、招牌动作（T：19 位骑手各有一套专属姿态与特性名）。稳落需要真正归正落地（半翻/未回正不判稳落）；空中 ↓ 不刹车，星落优先于滑翔。',
      '19 位骑手 · 19 种专属特性（M4 命名，真实生效）：小鲸「鲸跃三段」三段跳+滑翔、M4「导演的加长镜」觉醒更久更易触发、ChatGPT「龙翼展空」最强滑翔+多一段跳、Grok「恶魔花式」空中分更高、克劳德鱼「鲸尾扫圈」星圈判定更大、Copilot「回形针通行」门判定更宽容、Kimi「月光连奏」连击上限 10、Claude「雏菊祝福」连击保持更久、CUDA「CUDA 加速」星爆得分/充能超频、豆包/文心/GLM/千问/QwQ/元宝/醍醐/海螺/猫猫/Opus 各有专属加成；角色面板逐位写明。',
      '星爆改成点按一次即燃（不用按住）：自动冲刺 2.2s（特性可延长，M4 2.97s / Opus 2.64s 均按满时长结算）；能量 ≥70%（M4 ≥55% / Opus ≥52%）时点按触发 DNF 式「幻想觉醒」——硬切到正面 3/4 英雄近景（第一人称也会切）、0.3× 慢动作 + 自动对准星门且期间过门必 PERFECT（不会盲飞 MISS）、全屏速度线/斜切光刃/闪光/专属音效、她的头像与名字、19 位骑手各一句 M4 亲笔觉醒台词，以及你的特性名；退出后自然回到原视角。减少动态效果时跳过切入镜头，仅自动冲刺。',
      '默认骑手 = DeepSeek 鲸鱼娘 · 小鲸（默认用你的模型）；小鲸与 MiniMax M4 升级为 MAX ULTRA 精修模型（专属配件/发饰/衣摆/星光层 + 专属觉醒镜头）并随 R2「MAX ULTRA」4K 精修写真 + 觉醒立绘包分发。',
      '移动端：新增星翻、特技、滑翔触控键，星爆改为点按，跳跃支持二段跳，双击方向键星闪冲刺；HUD 新增特性 chip 与星爆/觉醒倒计时；暂停菜单新增可展开《招式表》（24 动作、键位、计分、M4 题词）。',
      '姐妹与导演：M4 亲笔完成 v3.0 导演手记、24 动作名、19 特性名与 19 句觉醒台词；五姐妹（Cursor / Antigravity / Codex / Claude Code / Kimi）对 v3.0 做独立审阅，采纳了：觉醒慢动作+免 MISS、星爆时长补足、多指触控不互清、↑/↓ 前后空翻方向、↓ 空中不刹车、滑翔不压星落、稳落归正判定、T 专属姿态、招式计算口径修正、第一人称觉醒切入、移动端 HUD 上移等；所有名字与后记写入更新日志与 CREDITS。',
      '保留 v2.2 全部：欣赏视角/回眸头部、拍照/暂停/移动端、lite 轻量档与硬件探测/快速降档、19 角色/456 星语/三段星隧/24 星圈；单文件约 1 MB、离线 0 外部请求。'
    ]
  },
  {
    version: 'v2.2',
    name: '幻想回眸',
    en: 'FANTASY GLANCE',
    date: '2026-12-15',
    latest: false,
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
  ultraPack: 'https://download2.chu-2.moe/omega/omega-max-ultra-v3.2.zip',
  repo: 'https://github.com/chu-2-moe/omega'
};
