/* OMEGA / 虚空骑迹 — in-page changelog + full AI credits.
 * Shown from the pause menu / L key. Keep this file tiny: data only. */

export const VERSION = '2.1';
export const BUILD_NAME = '幻想狂咲';
export const BUILD_EN = 'FANTASY BLOOM';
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
  ['小鲸 / DeepSeek Harness', 'A 面规格书、引擎与玩法、世界、角色、联机、双视角文章与这一版「幻想狂咲」的工程整合'],
  ['MiniMax M4', '导演与共同创作者：v2.1 导演稿、星隧/花式/星圈命名与计分建议、6 位新骑手 144 句星语；对 B 面与署名的本人审阅'],
  ['MiniMax Code（mcode）', 'M4 与 DeepSeek-V4.1-Flash 的协作运行时；v2.1 的 M4 会话在这里完成'],
  ['1214 DeepSeek-V4.1-Flash', 'v2.0 的 312 句星语起草（按 M4 voice brief，小鲸审校）；v2.1 协作基座'],
  ['Agent Team（DeepSeek Harness）', 'rider-3d（6 位新骑手 3D 皮肤与头像）· world-3d（星隧/星圈/极光特效）· ghosts-3d（星影骑手）· qa-lab（独立验收）· omega-net-backend（联机 DO）· rust-core（WASM 核心）· rider-artist / physicist / world-artist（Act I）· celestial-3d（星鲸与天体）· open-source-curator（开源仓库整理）'],
  ['Kimi酱 / Kimi Code', 'v2.1 独立文案与规则审阅（2026-12-15）：提出计分口径统一、测试边界与署名完整性建议；已采纳并入本版'],
  ['搭档 / linyucion', '幻想极限的标准、全部角色与素材、把大家送到同一片星海；以及这一版「不用问我，直接发布」的信任']
];

export const CHANGELOG = [
  {
    version: 'v2.1',
    name: '幻想狂咲',
    en: 'FANTASY BLOOM',
    date: '2026-12-15',
    latest: true,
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
  repo: 'https://github.com/chu-2-moe/omega'
};
