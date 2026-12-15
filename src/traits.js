/* OMEGA v3.0 「幻想狂想曲」— rider traits (19 riders, each with a real gameplay effect).
 * Names / EN / one-line descriptions / awakening lines written by 导演 M4 (dev/m4-v3-kit.json).
 * Pure data + helpers; no DOM, no Three.js — shared by main.js and tests.
 */

export const DEFAULT_CHARACTER = 'deepseek';

/** Riders whose 3D models & awakening cut-ins get the MAX ULTRA treatment. */
export const ULTRA_IDS = Object.freeze(['deepseek', 'minimax-m4']);

/** Baseline modifiers; every rider overrides at least one. */
export const BASE_MODS = Object.freeze({
  score: 1,        // global score multiplier (元宝)
  gate: 1,         // gate score multiplier (千问)
  orb: 1,          // stardust score multiplier (豆包)
  ring: 1,         // star hoop score multiplier
  wall: 1,         // wall / ceiling ride score multiplier (MiniMax / GLM)
  air: 1,          // airborne trick score multiplier (Grok)
  trick: 1,        // ground/air trick score multiplier (QwQ)
  clean: 1,        // clean-landing score multiplier (醍醐)
  cleanFlat: 0,    // flat clean-landing bonus (文心)
  comboCap: 8,     // max combo multiplier (Kimi 10)
  comboWindow: 1,  // combo decay window multiplier (Claude 1.5)
  gateWindow: 1,   // gate perfect/good tolerance multiplier (Copilot)
  cutAt: 0.7,      // burst energy needed to trigger the awakening cut-in
  burst: 1,        // star-burst / awakening duration multiplier (M4, Opus, CUDA)
  boostGain: 1,    // energy gain multiplier (CUDA)
  burstScore: 1,   // score multiplier while bursting (CUDA)
  glide: 0.42,     // gravity factor while gliding (lower = longer glide; DeepSeek / GPT / Gemini)
  extraJump: 0,    // extra air jumps beyond the standard double jump (DeepSeek / GPT)
  steer: 1,        // steering responsiveness (Gemini)
  ringRadius: 1    // star-hoop radius multiplier (克劳德鱼)
});

const M = (over) => ({ ...BASE_MODS, ...over });

/** 19 riders · M4-authored names & lines. */
export const TRAITS = {
  tihu: {
    name: '星芽稳落', en: 'Sprout Landing', desc: '奶油星芽落地更稳，稳落加分更高',
    awaken: '抓紧围巾，我们把星星骑回家',
    mods: M({ clean: 1.25, cleanFlat: 12 })
  },
  deepseek: {
    name: '鲸跃三段', en: 'Whale Triple Leap', desc: '二段跳后再跳一次，还能展鳍滑翔',
    awaken: '深呼吸——这次要跃得更高',
    mods: M({ extraJump: 1, glide: 0.28 })
  },
  'minimax-m4': {
    name: '导演的加长镜', en: "Director's Cut", desc: '觉醒星爆更久，也更容易喊开拍',
    awaken: '场记板落下，全场看我开拍',
    mods: M({ burst: 1.35, cutAt: 0.55 })
  },
  minimax: {
    name: '海螺回响', en: 'Conch Echo', desc: '贴墙与倒悬骑行，回响得分更高',
    awaken: '听，海螺把整片星海吹响了',
    mods: M({ wall: 1.3 })
  },
  gemini: {
    name: '猫猫平衡', en: 'Cat Balance', desc: '转向更灵巧，滑翔像猫一样稳',
    awaken: '尾巴借你平衡，放心往上跳',
    mods: M({ steer: 1.15, glide: 0.36 })
  },
  chatgpt: {
    name: '龙翼展空', en: 'Dragon Wing', desc: '滑翔最强，还多一段龙翼跳跃',
    awaken: '展开龙翼，我带你越过云层',
    mods: M({ extraJump: 1, glide: 0.24 })
  },
  claude: {
    name: '雏菊祝福', en: 'Daisy Blessing', desc: '连击像拿铁余温，留得更久',
    awaken: '这杯拿铁，我端到了最后一圈',
    mods: M({ comboWindow: 1.5 })
  },
  'claude-fish': {
    name: '鲸尾扫圈', en: 'Whale Tail Sweep', desc: '甩开鲸尾，星圈判定范围更大',
    awaken: '工牌先收好，这一跃不摸鱼',
    mods: M({ ringRadius: 1.32 })
  },
  'claude-opus': {
    name: '花火觉醒', en: 'Firework Awaken', desc: '觉醒门槛更低，星爆烧得更久',
    awaken: '小黄牌收起来——现在听我的',
    mods: M({ burst: 1.2, cutAt: 0.52 })
  },
  copilot: {
    name: '回形针通行', en: 'Clippy Pass', desc: '星门判定更宽容，擦边也算过',
    awaken: '行程已排好，接下来全速前进',
    mods: M({ gateWindow: 1.3 })
  },
  grok: {
    name: '恶魔花式', en: 'Imp Air Trick', desc: '空中花式得分更高，越坏越赚',
    awaken: '别眨眼，好戏这才刚开始',
    mods: M({ air: 1.28 })
  },
  nvidia: {
    name: 'CUDA 加速', en: 'CUDA Overclock', desc: '星爆期间得分与能量双双超频',
    awaken: '全核点亮，这帧率我说了算',
    mods: M({ burst: 1.15, boostGain: 1.25, burstScore: 1.25 })
  },
  doubao: {
    name: '干饭星屑', en: 'Snack Time', desc: '星屑得分更高，饭碗永远不空',
    awaken: '吃饱了才有力气，再来一大碗',
    mods: M({ orb: 1.5 })
  },
  ernie: {
    name: '落笔稳收', en: 'Ink Landing', desc: '稳落基础加分更高，落笔有神',
    awaken: '落笔不悔，这一程我陪你写完',
    mods: M({ cleanFlat: 24, clean: 1.1 })
  },
  glm: {
    name: '狼耳踏壁', en: 'Wolf Wall Run', desc: '狼耳贴墙倒悬，得分一路狂飙',
    awaken: '狼耳竖起来了，跟我冲破风',
    mods: M({ wall: 1.22 })
  },
  kimi: {
    name: '月光连奏', en: 'Moonlight Combo', desc: '连击上限更高，旋律越叠越长',
    awaken: '月光起拍，全场随我指挥',
    mods: M({ comboCap: 10 })
  },
  qwen: {
    name: '折扇过门', en: 'Fan Gate Pass', desc: '过门得分更高，折扇一挥满分',
    awaken: '折扇一开，万里星河入画',
    mods: M({ gate: 1.2 })
  },
  qwq: {
    name: '推理花式', en: 'Reasoned Trick', desc: '花式得分更高，每一步都有解',
    awaken: '答案我想通了，就是再翻一圈',
    mods: M({ trick: 1.22 })
  },
  yuanbao: {
    name: '招财进宝', en: 'Fortune Boost', desc: '总得分更高，元宝越骑越多',
    awaken: '元宝都给你，把好运骑回家',
    mods: M({ score: 1.12 })
  }
};

export function traitFor(id) {
  const key = TRAITS[id] ? id : DEFAULT_CHARACTER;
  const t = TRAITS[key];
  return { id: key, name: t.name, en: t.en, desc: t.desc, awaken: t.awaken, mods: t.mods };
}

export function isUltra(id) { return ULTRA_IDS.includes(id); }

/** True when a rider may perform an additional air jump (double jump is universal). */
export function maxJumps(id) { return 2 + (traitFor(id).mods.extraJump || 0); }
