/* OMEGA v3.0 「幻想狂想曲」— action catalogue / move sheet.
 * Names & tips authored by 导演 M4 (dev/m4-v3-kit.json); key bindings & scores by 小鲸.
 * Pure data; no DOM / Three.js.
 */

export const MOVE_GROUPS = [
  {
    title: '空中花式 · AIR TRICKS',
    sub: '起跳后按出组合，落地统一结算连击',
    moves: [
      { id: 'spin', name: '星旋', en: 'Star Spin', keys: 'A / D · ← / →', tip: '空中转体一圈，星屑跟着旋开', score: '+240×连击 · 可叠 720 / 1080' },
      { id: 'flip', name: '星翻', en: 'Star Flip', keys: 'K', tip: '车身翻转一周，天地跟着倒转', score: '+360×连击 · 可叠 720' },
      { id: 'airFront', name: '前空翻', en: 'Front Flip', keys: '↑', tip: '向前翻卷，像把风甩在身后', score: '计入星翻 · 与星旋可成双花式' },
      { id: 'airBack', name: '后空翻', en: 'Back Flip', keys: '↓', tip: '向后仰翻，星星从头顶掠过', score: '计入星翻 · 与星旋可成双花式' },
      { id: 'twin', name: '双花式', en: 'Twin Trick', keys: 'A/D + K / ↑ / ↓', tip: '旋与翻同起，一腾双花', score: '+720×连击' },
      { id: 'triple', name: '三花式', en: 'Triple Trick', keys: '多段旋转 + 翻转', tip: '三道星轨叠在一朵腾空里', score: '旋 360 + 双翻 = +1080×连击（旋 720 + 翻 360 = +960）' },
      { id: 'quad', name: '四花式', en: 'Quad Trick', keys: '多段旋转 + 双翻', tip: '四重花式齐放，满天都是她', score: '旋 720 + 翻 720 = +1320×连击' }
    ]
  },
  {
    title: '跳跃与落地 · JUMP & LAND',
    sub: '二段跳是所有人的基本功，特性还能再借一段',
    moves: [
      { id: 'doubleJump', name: '二段跳', en: 'Double Jump', keys: 'SPACE（空中再按）', tip: '空中再蹬一脚，踩着星屑上升', score: '额外腾空 · 解锁 720 / 1080 花式' },
      { id: 'extraJump', name: '三段跳', en: 'Triple Jump', keys: 'SPACE（鲸跃 / 龙翼）', tip: '第三段腾空，只留给最贪心的人', score: '小鲸「鲸跃三段」· GPT 酱「龙翼展空」特性' },
      { id: 'superJump', name: '超级跳', en: 'Super Jump', keys: 'W / ↑ + SPACE', tip: '蓄满星力，一跃冲破云层', score: '更高起跳 · 更长的空中时间' },
      { id: 'slam', name: '星落猛击', en: 'Star Slam', keys: 'S / ↓ + SPACE（空中）', tip: '从高空直坠，把星星砸进路面', score: '+120×连击 + 落地冲击波' },
      { id: 'cleanLand', name: '稳落', en: 'Clean Landing', keys: '腾空 ≥ 0.2s 后自然落地', tip: '车身归正落地，奖励一圈星环', score: '+40×连击（醍醐 / 文心特性更高）' },
      { id: 'invertedLand', name: '倒悬落地', en: 'Inverted Landing', keys: '从天顶翻落', tip: '从天花板翻转落地，额外加分', score: '+80×连击' }
    ]
  },
  {
    title: '位移与滑翔 · DASH & GLIDE',
    sub: '连按和按住，是两种不同的风',
    moves: [
      { id: 'dash', name: '星闪冲刺', en: 'Star Dash', keys: '双击 A/D 或 ←/→', tip: '化作一道流星，瞬息掠过弯道', score: '+60×连击 · 1.1s 冷却' },
      { id: 'glide', name: '星翼滑翔', en: 'Star Wing Glide', keys: '按住 G（空中）', tip: '张开星翼，把下坠变成滑行', score: '缓降 · 小鲸 / GPT / Gemini 特性更强' }
    ]
  },
  {
    title: '墙面与天顶 · WALL & CEILING',
    sub: '星隧的侧壁与穹顶，都是路',
    moves: [
      { id: 'wallRide', name: '侧壁骑', en: 'Wall Ride', keys: '骑进星隧并贴向侧壁', tip: '贴上左弦右弦，墙也是路', score: '+180×连击 · 持续每 0.5s +30' },
      { id: 'ceilingRide', name: '天顶骑', en: 'Ceiling Ride', keys: '继续贴到隧道顶', tip: '倒悬骑行，头顶是另一片星海', score: '+320×连击 · 倒悬落地 +80' },
      { id: 'wallJump', name: '蹬墙跳', en: 'Wall Kick', keys: '贴墙时 SPACE', tip: '借墙一蹬，换一条路继续飞', score: '离墙腾空 · 可接空中花式' },
      { id: 'wallDance', name: '墙舞', en: 'Wall Dance', keys: '贴墙时 E', tip: '在墙上转圈，裙摆扫出星弧', score: '+150×连击' }
    ]
  },
  {
    title: '特技与招牌 · STUNT & SIGNATURE',
    sub: 'E 看场合，T 看她本人',
    moves: [
      { id: 'wheelie', name: '翘头', en: 'Wheelie', keys: '地面按 E', tip: '单轮前行，假装自己不会倒', score: '+70×连击' },
      { id: 'superman', name: '超人飞行', en: 'Superman', keys: '空中按 E', tip: '身体放平，像被风托着飞', score: '+120×连击' },
      { id: 'signature', name: '招牌动作', en: 'Signature Move', keys: 'T', tip: '每位骑手独有，只属于她的那一招', score: '+80×连击 · 展示她的特性名' }
    ]
  },
  {
    title: '星爆与觉醒 · BURST & AWAKEN',
    sub: '点一下就好，不用一直按着',
    moves: [
      { id: 'starBurst', name: '星爆', en: 'Star Burst', keys: 'SHIFT（点按一次）', tip: '点按即燃，整条路为你点亮', score: '自动冲刺 2.2s · 特性可延长' },
      { id: 'awaken', name: '幻想觉醒', en: 'Fantasy Awaken', keys: '能量 ≥ 70% 时点按 SHIFT', tip: '能量满溢，全屏都是她的觉醒', score: 'DNF 式切入镜头 + 觉醒台词 + 星海让路' }
    ]
  }
];

/** Flat list for tests & docs. */
export const MOVE_LIST = MOVE_GROUPS.flatMap((g) => g.moves);

/** M4's move-sheet subtitle. */
export const MOVE_TIP = '招式表：每一个动作，都是她性格的形状';

/** Short control strip for HUD / pause. */
export const CONTROL_HINTS = [
  'A/D · ←/→ 转向 · 空中星旋',
  'W/↑ 加速 · S/↓ 减速',
  'SPACE 跳 / 二段跳 · W+SPACE 超级跳 · S+SPACE 星落',
  'K 星翻 · ↑ 前空翻 · ↓ 后空翻',
  'E 特技 · T 招牌 · G 滑翔',
  '双击 A/D 星闪冲刺 · SHIFT 点按星爆 / 觉醒'
];

/** Count of distinct named actions (for changelog & tests). */
export const MOVE_COUNT = MOVE_LIST.length;

/** v3.0 — 19 riders, 19 distinct signature poses (T): roll / pitch / lift / yaw offsets.
 *  (Kimi review) T used to be one shared pose for everyone; now each rider has her own. */
export const SIGNATURE_POSES = {
  tihu:           { roll: 0.32, pitch: 0.10, lift: 0.20, yaw: 0.22 },
  deepseek:       { roll: 0.46, pitch: -0.20, lift: 0.24, yaw: -0.30 },
  'minimax-m4':   { roll: -0.30, pitch: -0.34, lift: 0.14, yaw: 0.36 },
  minimax:        { roll: 0.52, pitch: 0.06, lift: 0.18, yaw: 0.50 },
  gemini:         { roll: -0.40, pitch: 0.26, lift: 0.16, yaw: -0.34 },
  chatgpt:        { roll: 0.12, pitch: -0.28, lift: 0.32, yaw: 0.28 },
  claude:         { roll: 0.28, pitch: 0.22, lift: 0.10, yaw: -0.24 },
  'claude-fish':  { roll: -0.36, pitch: 0.16, lift: 0.22, yaw: 0.40 },
  'claude-opus':  { roll: -0.52, pitch: -0.12, lift: 0.12, yaw: -0.42 },
  copilot:        { roll: 0.44, pitch: 0.04, lift: 0.16, yaw: 0.54 },
  grok:           { roll: -0.46, pitch: 0.22, lift: 0.26, yaw: -0.50 },
  nvidia:         { roll: 0.24, pitch: -0.18, lift: 0.20, yaw: 0.18 },
  doubao:         { roll: 0.26, pitch: 0.14, lift: 0.30, yaw: -0.18 },
  ernie:          { roll: 0.38, pitch: -0.22, lift: 0.16, yaw: 0.32 },
  glm:            { roll: -0.20, pitch: -0.32, lift: 0.24, yaw: -0.28 },
  kimi:           { roll: -0.28, pitch: 0.20, lift: 0.22, yaw: 0.46 },
  qwen:           { roll: 0.50, pitch: 0.10, lift: 0.14, yaw: -0.36 },
  qwq:            { roll: 0.20, pitch: -0.24, lift: 0.18, yaw: 0.44 },
  yuanbao:        { roll: 0.30, pitch: -0.12, lift: 0.28, yaw: -0.20 }
};
