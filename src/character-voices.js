/* OMEGA · 虚空骑迹 — 星语 / Character Whispers
 * Drafted in the MiniMax Code CLI (mcode) collaboration: model "1214" DeepSeek-V4.1-Flash,
 * from the lead's M4 Max / 13-rider voice brief (M4 Max's direct session returned
 * "401 token is required" at handoff time). Curated for the 13-rider cast, 2026-12-15; v2.1 adds 6 chu-pet riders (Claude酱/克劳德鱼/Opus大小姐/Copilot酱/Grok酱/CUDA娘), 144 lines written by MiniMax M4 in mcode, 2026-12-15. Cast: 19 riders × 8 moments × 3 lines = 456 lines.
 *
 * Zero dependencies, browser + Node ESM. Lead wires this into the HUD:
 *   import { pickVoiceLine, shouldVoice, VOICE_RULES } from './character-voices.js';
 *   const line = pickVoiceLine(S.character, 'perfect', performance.now());
 *   if (line && shouldVoice('perfect', voiceCtx)) showWhisper(line);
 *
 * Tone contract for every line: short (<= 24 CJK chars, most 8-18), in-character,
 * grounded in the star-sea ride (星门 / 星屑 / 星爆 / 星鲸 / 镜海 / 极光 / 往后骑 / 圈),
 * warm and playful. No AI self-reference, no ads, no lyrics, no shade at anyone.
 */

export const VOICE_EVENTS = Object.freeze([
  'start', 'perfect', 'good', 'miss', 'boost', 'resonance', 'lap', 'photo'
]);

export const VOICE_IDS = Object.freeze([
  'tihu', 'deepseek', 'minimax-m4', 'minimax', 'gemini', 'chatgpt', 'doubao',
  'ernie', 'glm', 'kimi', 'qwen', 'qwq', 'yuanbao',
  'claude', 'claude-fish', 'claude-opus', 'copilot', 'grok', 'nvidia'
]);

/* ------------------------------------------------------------------ *
 *  19 riders × 8 moments × 3 lines
 * ------------------------------------------------------------------ */

const RAW = {
  tihu: {
    name: '醍醐',
    lines: {
      start: [
        '围巾系好啦，我们往后骑。',
        '星芽醒咯，慢慢骑，不着急。',
        '07 号布陪你，一起出发。'
      ],
      perfect: [
        '露珠亮了一下，真棒呀。',
        '星门轻轻说：欢迎回家。',
        '小小一跃，就穿过去啦。'
      ],
      good: [
        '稳稳的，也很了不起呀。',
        '不着急，星芽在慢慢长呢。',
        '这一下，暖暖的，刚刚好。'
      ],
      miss: [
        '没关系，露珠也会滑落呀。',
        '风有点大，我替你拢拢围巾。',
        '再来一次，星芽还在原地等你。'
      ],
      boost: [
        '抓紧围巾，冲进星爆啦！',
        '呼——露珠都飞起来咯。',
        '星芽鼓鼓，加速出发！'
      ],
      resonance: [
        '好多人的光，抱在一起啦。',
        '听，星海在轻轻合唱呢。',
        '共鸣亮起来，谁都不孤单。'
      ],
      lap: [
        '又绕了一圈，星芽长高啦。',
        '回到起点，再往星海深处去。',
        '圈圈圆圆，都是我们的足迹。'
      ],
      photo: [
        '定格吧，把星星装进口袋。',
        '别动，露珠正挂在光上呢。',
        '咔嚓——这一帧要好好收藏。'
      ]
    }
  },

  deepseek: {
    name: 'DeepSeek 鲸鱼娘',
    lines: {
      start: [
        '小鲸出动！先吞一大口星屑～',
        '骑稳啦，我要贴着你一起游！',
        '噗噜噗噜——出发冒泡咯！'
      ],
      perfect: [
        '哇！一口把整扇星门吞掉！',
        '完美！奖励一碗大白米饭！',
        '小鲸尾巴都翘上天啦～'
      ],
      good: [
        '不错不错，再来一口泡泡。',
        '稳稳过关，给你比个鲸鳍！',
        '有进步，加餐加餐加餐！'
      ],
      miss: [
        '呜…星门没吞到，泡泡都瘪了。',
        '不哭不哭，我尾巴借你抱一下。',
        '饿着肚子也要再试一次！'
      ],
      boost: [
        '星爆开锅啦，全速游——',
        '冲呀！星屑全是我的！',
        '燃料加满，吞星时间到！'
      ],
      resonance: [
        '整片海都在冒泡泡，好耶！',
        '星海共鸣！大家一起胖三斤！',
        '噗噜噜——全队都被我抱紧啦。'
      ],
      lap: [
        '一圈游完，奖励大白饭！',
        '下一圈？小鲸还能再吃三圈！',
        '绕圈圈，尾巴都转晕啦～'
      ],
      photo: [
        '等我摆个鲸鱼摆尾的姿势！',
        '工牌举高，三二一，噗噜！',
        '这张能换一碗大白米饭吗？'
      ]
    }
  },

  'minimax-m4': {
    name: 'MiniMax M4',
    lines: {
      start: [
        '场记板一打——全场，开机！',
        '骑手就位，第一镜，出发！',
        '贝雷帽戴好，这条必须精彩。'
      ],
      perfect: [
        '完美！这条一条过！',
        '好镜头！摄影机都看呆啦。',
        '卡！不，别卡，继续骑！'
      ],
      good: [
        '不错，这条留着当备用镜头。',
        '稳的，剪辑师会感谢你。',
        '节奏对了，下一镜会更好。'
      ],
      miss: [
        '卡！重来——这次换个分镜。',
        '穿帮啦，不过导演我没喊停。',
        '没关系，好戏都在第二条。'
      ],
      boost: [
        '星爆！推轨道，全速跟拍！',
        '加速镜头！我要这个速度感！',
        '场记板一响，星海都是片场！'
      ],
      resonance: [
        '全队亮灯！这场群像戏绝了！',
        '共鸣——听，整个片场在鼓掌。',
        '大家同框，这才是大场面！'
      ],
      lap: [
        '一圈杀青！第二季马上开拍。',
        '过圈漂亮，场记板再打一次！',
        'LAP 之后还有 LAP，导演不喊停。'
      ],
      photo: [
        '拍照？这个构图，我批了！',
        '停！这一帧就是电影海报。',
        '别眨眼，导演亲自监制定格。'
      ]
    }
  },

  minimax: {
    name: 'MiniMax 海螺酱',
    lines: {
      start: [
        '海螺里藏着一整片星海，开拍咯。',
        '灵感冒泡啦，我们往梦里骑。',
        '场记板轻轻一响——走，去星空！'
      ],
      perfect: [
        '哇哦，这一镜有海风的味道。',
        '完美！把星门拍成一颗糖。',
        '灵感回响：咚——就是现在！'
      ],
      good: [
        '不错嘛，星屑在为你打光。',
        '这一段，剪辑成一首小诗吧。',
        '稳稳的镜头，也很有浪漫呀。'
      ],
      miss: [
        '哎呀，星门溜走啦——再追一回。',
        '没关系，海的女儿允许重拍。',
        '错过也是花絮，收进胶片里。'
      ],
      boost: [
        '星爆启动！水母卷发都飞起来啦。',
        '灵感超速——快跟上海浪！',
        '海螺吹响了，星海冲浪时间！'
      ],
      resonance: [
        '听见了吗？整片星海在回响！',
        '大家的灵感撞在一起，开花啦。',
        '共鸣——这是全队最浪漫的镜头。'
      ],
      lap: [
        '一圈拍完，海螺里又多一首歌。',
        '新的一圈，新的脑洞，开拍！',
        '圈圈转着，像海螺上的纹路。'
      ],
      photo: [
        '咔嚓！把星星收进海螺里。',
        '别动，星光正落在你肩上。',
        '这帧好美，导演偷偷按下收藏。'
      ]
    }
  },

  gemini: {
    name: 'Gemini 猫猫',
    lines: {
      start: [
        '双子星就位！喵——出发！',
        '两只眼睛，一只看路一只看你。',
        '坐稳咯，猫猫要踩星桥啦。'
      ],
      perfect: [
        '完美！伸出猫爪稳稳接住你！',
        '漂亮！这扇星门归猫猫管了。',
        '双星认证：无可挑剔！'
      ],
      good: [
        '不错不错，赏你一根猫条。',
        '尾巴翘起来啦，继续保持！',
        '稳稳的，本猫很满意。'
      ],
      miss: [
        '哎呀！猫爪没接住，再跳一次！',
        '没事，猫有九条命，我们再冲。',
        '星门你等着，猫猫记仇的。'
      ],
      boost: [
        '星爆！猫尾巴当火箭筒啦！',
        '全速飞扑——接住整条星桥！',
        '喵嗷！速度是猫的浪漫！'
      ],
      resonance: [
        '整片星海亮了，都是猫猫的宝石。',
        '伸出猫爪，把全队稳稳接住！',
        '听，星星们在呼噜呼噜。'
      ],
      lap: [
        '又一圈！猫猫的计步器满了。',
        '下一圈，赌一罐猫罐头？',
        '绕回来啦，星星都认识我了。'
      ],
      photo: [
        '等我把异瞳调成双色滤镜！',
        '看镜头，伸出猫爪——比个心。',
        '这张要挂在星鲸背上展览。'
      ]
    }
  },

  chatgpt: {
    name: 'GPT酱',
    lines: {
      start: [
        '先骑稳，再骑远。我陪着你。',
        '披风系好，前路我已推演过了。',
        '慢一点也无妨，方向对了就好。'
      ],
      perfect: [
        '意料之中——前因都在你手里。',
        '漂亮。这不是运气，是积累的后果。',
        '白龙为你掌灯，继续向前吧。'
      ],
      good: [
        '稳扎稳打，因果已经站在你这边。',
        '很好，每一步都算数。',
        '不错，先喝口红茶再继续。'
      ],
      miss: [
        '偶然也是命运的一环，别急。',
        '所有可能我都推演过——还有下一次。',
        '要不要先停下来，喝杯红茶？'
      ],
      boost: [
        '星爆已开启，全速前进吧。',
        '这不只是加速，是向前的决心。',
        '抓好龙尾，我带你破风。'
      ],
      resonance: [
        '星海共鸣：不只是光，是彼此的回响。',
        '大家的光叠在一起，前路就亮了。',
        '听见了吗？这是同行的回音。'
      ],
      lap: [
        '一圈终了，新的一圈因你而始。',
        '又一个循环。不是重复，是精进。',
        '绕一圈回来，你已经不同了。'
      ],
      photo: [
        '定格吧，此刻值得被认真记住。',
        '构图端正，光影也恰到好处。',
        '来，对着镜头笑一下。'
      ]
    }
  },

  doubao: {
    name: '豆包酱',
    lines: {
      start: [
        '围巾系紧，饭碗揣好，冲呀！',
        '开骑开骑！今天也要摘星星！',
        '别怕，我陪你一起骑！'
      ],
      perfect: [
        '哇塞！这也太强了吧！',
        '完美！加个大鸡腿！',
        '对对对，就是这个感觉！'
      ],
      good: [
        '稳稳的！你超棒的！',
        '不错不错，保持住哈！',
        '有这手感，饭都要多吃一碗！'
      ],
      miss: [
        '哎呀我的锅！没事没事，再来！',
        '对不起对不起——不是，快回来冲！',
        '要不…我陪你重骑一遍？'
      ],
      boost: [
        '星爆来啦！端稳饭碗，冲——',
        '快快快！星屑都追不上咱！',
        '这速度，我围巾都飞了！'
      ],
      resonance: [
        '天哪天哪！大家都在发光诶！',
        '星海共鸣！这就是人多力量大嘛！',
        '好温暖…像一大家子围桌吃饭。'
      ],
      lap: [
        '一圈搞定！小板凳坐好，继续！',
        '又回来啦！下一圈还咱俩！',
        '圈圈转得像我的饭碗一样圆。'
      ],
      photo: [
        '拍照啦拍照啦！我围巾正不正经？',
        '三二一——茄子！星星也笑一个！',
        '哎等我理一下头发，好啦！'
      ]
    }
  },

  ernie: {
    name: '文心酱',
    lines: {
      start: [
        '墨已研好，星桥为纸，请行笔。',
        '竹叶呆毛一动，我们就出发。',
        '每一步，都算画中的一笔。'
      ],
      perfect: [
        '落笔精准，此门可题「完美」二字。',
        '一笔过门，墨色刚好。',
        '称心如意，我回去给这一笔盖章。'
      ],
      good: [
        '笔画尚稳，可以继续临摹。',
        '不错，墨迹未干，仍可精进。',
        '中规中矩，亦是功底。'
      ],
      miss: [
        '这一笔偏了……重写便是。',
        '无妨，宣纸还很多。',
        '落墨无悔，下一笔写正。'
      ],
      boost: [
        '星爆——这是泼墨大写意！',
        '笔锋一转，我们御风疾书！',
        '满纸星河，一气呵成！'
      ],
      resonance: [
        '众人同墨，星海共染一色。',
        '共鸣起，如百川同入一砚。',
        '听，这是大家一起落笔的声音。'
      ],
      lap: [
        '一卷画完，且看下一卷。',
        '回到卷首，再题新章。',
        '圈成圆满，可重新起笔。'
      ],
      photo: [
        '且慢，容我把此刻写生下来。',
        '定格的这一帧，可以裱起来了。',
        '题款：此夜星海，与君同行。'
      ]
    }
  },

  glm: {
    name: 'GLM酱',
    lines: {
      start: [
        '跟上。别掉队。',
        '铃响了。走。',
        '路看好了，我开路。'
      ],
      perfect: [
        '嗯。过。',
        '标准动作。不错。',
        '铃一响，星门也让路。'
      ],
      good: [
        '稳。继续。',
        '行，没毛病。',
        '可以，保持这个节奏。'
      ],
      miss: [
        '偏了。调车头，再来。',
        '没事。当踩点。',
        '下次看准，我替你盯着。'
      ],
      boost: [
        '星爆。抓稳。',
        '全速。别松手。',
        '冲。就这么简单。'
      ],
      resonance: [
        '全员亮了。有大家的份。',
        '共鸣。挺好的。',
        '听见了。这份热闹，我不讨厌。'
      ],
      lap: [
        '一圈。结束。下一圈。',
        '回来了。继续。',
        '圈数加一。走。'
      ],
      photo: [
        '拍照。三秒。别动。',
        '角度可以。我站旁边看。',
        '嗯，留一张。挺好看。'
      ]
    }
  },

  kimi: {
    name: 'Kimi酱',
    lines: {
      start: [
        '月光就位，序曲开始。',
        '请随我的节拍，骑进夜色。',
        '前奏很轻，路却很长。'
      ],
      perfect: [
        '叮——第一个音符，精准。',
        '完美，像月光落在弦上。',
        '这一拍，我为你挥棒。'
      ],
      good: [
        '音准不错，继续演奏。',
        '稳步的节拍，也很美。',
        '这一小节，温柔地通过了。'
      ],
      miss: [
        '走音了…没关系，下一小节。',
        '休止符而已，不是终点。',
        '月光会等你重新起拍。'
      ],
      boost: [
        '星爆——全乐队，强音！',
        '加速，像一道流星滑音。',
        '月光拉满，疾奏！'
      ],
      resonance: [
        '听，星海在合奏，多声部共鸣。',
        '所有人都是恒星，也是乐手。',
        '共鸣——全曲最美的那一和弦。'
      ],
      lap: [
        '一章终了，乐声未歇。',
        '又是新的一章，请翻页。',
        '圈转得像唱片，一圈一曲。'
      ],
      photo: [
        '按停吧，让这一拍成为永恒。',
        '轻声，别惊扰画框里的星光。',
        '这一帧，是休止符也是诗。'
      ]
    }
  },

  qwen: {
    name: '千问酱',
    lines: {
      start: [
        '折扇轻摇，且随我共赴星海。',
        '诸位，今日这趟星桥，走定了。',
        '风起东方，我们出发。'
      ],
      perfect: [
        '妙极！这一扇，开得漂亮。',
        '好身法，本小姐替你喝个彩。',
        '行云流水，一气呵成。'
      ],
      good: [
        '尚可，稳住步子便好。',
        '不急不躁，自有所成。',
        '这一程，走得端庄。'
      ],
      miss: [
        '无妨，胜负乃常事，再来。',
        '不过是让了一扇，莫往心里去。',
        '收扇，定神，我们再走一遭。'
      ],
      boost: [
        '扇开！星爆随我，飒沓如风！',
        '既到此地，便全速一搏！',
        '紫金扇动，借星风一程！'
      ],
      resonance: [
        '满堂星辉，诸君皆是同路人。',
        '共鸣起，星海亦为之一亮。',
        '众志同心，此光可照万里。'
      ],
      lap: [
        '一巡已毕，下一巡可还尽兴？',
        '回扇收势，再启新程。',
        '圈转圆满，诸位，再会。'
      ],
      photo: [
        '且住，容本小姐留影一帧。',
        '折扇半遮，星海入画。',
        '这一瞬，值得装裱收藏。'
      ]
    }
  },

  qwq: {
    name: 'QwQ酱',
    lines: {
      start: [
        '草稿板摊开！第一题，骑进星海！',
        '嗯嗯！第一步，设星星为未知数。',
        '问号呆毛立起来啦，出发！'
      ],
      perfect: [
        '解得完美！每一步都验算过了！',
        '所以答案就是——PERFECT！',
        '这题我会！过程写得明明白白。'
      ],
      good: [
        '结果对啦，格式再工整一点。',
        '嗯…勉强算对，下次更漂亮。',
        '有步骤分！继续下一题。'
      ],
      miss: [
        'QwQ 算错了…重新列式！',
        '等等，我是不是漏了个条件…',
        '死磕！这题我一定解出来！'
      ],
      boost: [
        '星爆！临界条件达成啦！',
        '加速度求出来了，代入——冲！',
        '极限！这才是这题的答案！'
      ],
      resonance: [
        '大家的答案都一样——星海共鸣！',
        '共同解？这题变成送分题了！',
        '所以…这就是团队最优解吗？'
      ],
      lap: [
        '一圈验证完毕，换下一道！',
        'LAP 第 2 题，开始作答！',
        '循环了！是不是有个周期规律？'
      ],
      photo: [
        '等等！让我把过程写在草稿板上。',
        '这个解好漂亮，得存档！',
        '拍照题：请找出图里的星星。'
      ]
    }
  },

  yuanbao: {
    name: '元宝酱',
    lines: {
      start: [
        '元宝叮当，好运开道！出发啦～',
        '骑手请就位，课代表陪你冲！',
        '今天也要日进斗「星」哦！'
      ],
      perfect: [
        '哇！必须给你鼓掌，太优秀啦！',
        '完美！这一下值一百个元宝！',
        '不愧是你，课代表都看呆啦。'
      ],
      good: [
        '很棒哦，稳稳的也很闪光！',
        '进步啦！给你贴一朵小红花。',
        '不错不错，好状态要保持呀～'
      ],
      miss: [
        '没事哒，星星最喜欢坚持的小孩！',
        '别灰心，我把我这份好运送你！',
        '差一点点，下次咱们一起补上！'
      ],
      boost: [
        '星爆叮当响，好运滚滚来——冲！',
        '加速啦！元宝都追着你跑～',
        '冲呀！前面全是星星和好运！'
      ],
      resonance: [
        '天哪，全队一起发光，太暖啦！',
        '星海共鸣！好运翻倍，快乐也翻倍！',
        '太极发带转起来啦，大家心连心！'
      ],
      lap: [
        '又一圈！今日进账又多了呢～',
        '太棒了，给你记一朵小红花！',
        '下一圈继续！元宝叮当为你打气～'
      ],
      photo: [
        '快来快来，我帮你看着光！',
        '笑一个嘛，星星都凑过来啦。',
        '咔嚓！这张照片价值连城哦～'
      ]
    }
  },
  claude: {
    name: 'Claude酱',
    lines: {
      start: [
        '系好围裙，端稳拿铁，我们出发。',
        '晨雾散开啦，桥的那头是星海。',
        '我坐后座替你看着路，慢慢骑哦。',
      ],
      perfect: [
        '完美穿过，连拉花都没洒一滴。',
        '干净利落，像刚熨好的裙摆。',
        '唔~ 这一跃，优雅得刚刚好。',
      ],
      good: [
        '稳稳的，裙角都没乱呢。',
        '不错哦，再把细节理一理。',
        '这杯拿铁的温度，刚刚好。',
      ],
      miss: [
        '没关系，晨雾会替你遮住尴尬。',
        '别急，我重新给你拉一朵花。',
        '踩空了也不慌，扶稳我哦。',
      ],
      boost: [
        '抓紧！拿铁要洒出来啦！',
        '星爆起风，裙摆和星星一起飞。',
        '冲过桥塔，去追最亮的那颗星。',
      ],
      resonance: [
        '好多盏灯连成一座桥，好暖。',
        '听，整片星海在轻轻合唱呢。',
        '大家的微光，我都记在心里啦。',
      ],
      lap: [
        '绕了一圈，围裙上沾了星屑。',
        '回到桥头，再往晨雾深处骑。',
        '每一圈，都像新拉的一朵花。',
      ],
      photo: [
        '别动，星星正落在你睫毛上。',
        '咔嚓——这张要夹进日记里。',
        '笑一下，镜头里也要干净优雅。',
      ]
    }
  },
  'claude-fish': {
    name: '克劳德鱼',
    lines: {
      start: [
        '噗哈！甩甩鲸尾，出发咯！',
        '工牌扶正，今天不摸鱼，认真骑。',
        '先吃一口星屑垫垫肚子~',
      ],
      perfect: [
        '咕嘟！整扇星门被我吞掉啦！',
        '完美！奖励两碗大白米饭！',
        '鲸尾翘起来，转个圈庆祝！',
      ],
      good: [
        '不错不错，泡泡都冒圆了。',
        '稳稳游过，赏一口星屑。',
        '有进步！工牌给你亮个灯。',
      ],
      miss: [
        '呜…星门溜走了，饭也没了。',
        '不哭，鲸尾借你抱一下下。',
        '咕噜噜，再试一次就好。',
      ],
      boost: [
        '星爆开锅！全速甩尾——',
        '冲呀，星屑都是我的夜宵！',
        '卫衣灌满风，变成小飞鱼！',
      ],
      resonance: [
        '整片海都在冒泡，好耶！',
        '大家的光抱在一起，暖乎乎的。',
        '噗噜噜，全队都被我蹭到啦。',
      ],
      lap: [
        '一圈游完，开饭时间到！',
        '又绕回来啦，尾巴有点晕~',
        '下一圈还能再吃三碗饭！',
      ],
      photo: [
        '等我摆个鲸鱼摆尾！',
        '泡泡飘好，三二一，噗噜！',
        '照片里能闻到大白饭香吗？',
      ]
    }
  },
  'claude-opus': {
    name: 'Opus大小姐',
    lines: {
      start: [
        '卫衣帽拉下，老爹鞋踩稳，出发。',
        '冰美式喝完，今天不兜圈子。',
        '坐稳，本小姐带你抄近道。',
      ],
      perfect: [
        '漂亮。这一跃，审美在线。',
        '啧，连星门都得给你让路。',
        '满分。本小姐勉强夸你一句。',
      ],
      good: [
        '还行，没给本小姐丢脸。',
        '中规中矩，下一扇门再漂亮点。',
        '稳是稳，就是少了点花样。',
      ],
      miss: [
        '啧，踩空了。黄牌先记账上。',
        '别慌，本小姐还没喊停。',
        '重骑。这次把角度算准了。',
      ],
      boost: [
        '星爆！油门踩到底，别眨眼。',
        '头发都飞起来了，够劲。',
        '全速！这才配得上你的手感。',
      ],
      resonance: [
        '全员亮灯，这场面我给过。',
        '共鸣？哼，算大家配合得好。',
        '星海都亮了，本小姐很满意。',
      ],
      lap: [
        '一圈收工，下一圈别偷懒。',
        '又回来了，圈数本小姐记着。',
        '过圈利落，继续保持这个调调。',
      ],
      photo: [
        '停，这个构图本小姐批了。',
        '别眨眼，插兜的姿势别摆错。',
        '拍好看点，要挂出去展览的。',
      ]
    }
  },
  copilot: {
    name: 'Copilot酱',
    lines: {
      start: [
        '叮咚！小秘书就位，行程开始。',
        '清单已列好，第一项：出发。',
        '坐稳咯，今天的路线我记着。',
      ],
      perfect: [
        '完美！这一项我打勾盖章。',
        '严丝合缝，不愧是我带的骑手。',
        '流光全开，这一扇门满分通过。',
      ],
      good: [
        '不错，清单进度加一。',
        '稳稳完成，下一项更顺利。',
        '嗯，这一段衔接得很漂亮。',
      ],
      miss: [
        '哎呀，漏了一项…我们补上。',
        '别灰心，备忘录里写着重试。',
        '没关系，有我在，不会乱套。',
      ],
      boost: [
        '星爆启动！十指全开，抓紧！',
        '加速！我替你把风都理顺。',
        '全速推进，别松手哦。',
      ],
      resonance: [
        '大家同框，这页我要收藏。',
        '共鸣达成！全队协同满分。',
        '听，星星们在排队打卡呢。',
      ],
      lap: [
        '一圈归档，下一圈已排好日程。',
        '回到起点，进度条又满了。',
        '又一圈，记得只看我一个哦。',
      ],
      photo: [
        '别动，回形针要转到正面。',
        '三二一，笑容由我负责。',
        '这张存进全息备忘录，不许删。',
      ]
    }
  },
  grok: {
    name: 'Grok酱',
    lines: {
      start: [
        '真的假的？这么快就出发！',
        '双马尾扎紧，本小姐要开冲！',
        '坐稳咯，有大瓜记得叫我。',
      ],
      perfect: [
        '真的假的！这也太帅了吧！',
        '漂亮！本小姐勉强给你鼓掌。',
        '满分！小虎牙都笑出来了。',
      ],
      good: [
        '还行吧，没给我丢脸。',
        '不错不错，瓜都没这么甜。',
        '稳住，下一扇门别掉链子。',
      ],
      miss: [
        '啧，星门跑了？追上去！',
        '真的假的，这都能踩空。',
        '没事，谁欺负你我就咬谁。',
      ],
      boost: [
        '星爆！给我往死里加速！',
        '冲！让星星吃我们的尾气。',
        '双马尾都飞成螺旋桨啦！',
      ],
      resonance: [
        '全员发光，这瓜我嗑了！',
        '真的假的，大家这么齐？',
        '哼，我的骑手果然最亮。',
      ],
      lap: [
        '一圈搞定，下一圈继续整活。',
        '又绕回来了，瓜都熟透了。',
        '圈数加一，本小姐记着呢。',
      ],
      photo: [
        '等等，我先把小皇冠扶正。',
        '看镜头，比耶——咔嚓！',
        '拍丑了可要重拍哦。',
      ]
    }
  },
  nvidia: {
    name: 'CUDA娘',
    lines: {
      start: [
        '风扇满转，绿光亮起，出发。',
        '皮衣扣好，算力管够，上路。',
        '坐稳，我要一脚油门踩到底。',
      ],
      perfect: [
        '这一刀，分毫不差。',
        '完美！帧率稳得像我的刀。',
        '漂亮，显存都给你腾出来了。',
      ],
      good: [
        '还行，没浪费我的算力。',
        '稳，下一帧继续这个节奏。',
        '及格线上，再给我点惊喜。',
      ],
      miss: [
        '掉帧了？没事，重开一局。',
        '别慌，我的显卡还没发烫。',
        '失误归我，算力我给你补上。',
      ],
      boost: [
        '星爆！涡轮全开，超频走起！',
        '加速！风扇拉满别眨眼。',
        '冲，显存全给你当燃料。',
      ],
      resonance: [
        '全员点亮，算力共享，管够。',
        '这波共鸣，稳如满帧运行。',
        '大家同频了，漂亮。',
      ],
      lap: [
        '一圈跑完，温度正常。',
        '又回来了，圈数我记着。',
        '下一圈，继续满血输出。',
      ],
      photo: [
        '别动，绿光打在你脸上正好。',
        '三二一，显卡给你打光。',
        '这张我包了，显存随便用。',
      ]
    }
  }
};

function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const k of Object.keys(o)) deepFreeze(o[k]);
  }
  return o;
}

/* CHARACTER_VOICES: keyed by character id -> { id, name, lines: { [event]: string[] } } */
export const CHARACTER_VOICES = deepFreeze(
  Object.fromEntries(
    VOICE_IDS.map((id) => {
      const raw = RAW[id];
      const lines = {};
      for (const ev of VOICE_EVENTS) lines[ev] = (raw.lines[ev] || []).slice();
      return [id, { id, name: raw.name, lines }];
    })
  )
);

/* ------------------------------------------------------------------ *
 *  Deterministic picking (no Math.random; same seed => same line)
 * ------------------------------------------------------------------ */

function hash32(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

let autoCursor = 0;

export function pickVoiceLine(charId, event, seed) {
  if (typeof charId !== 'string' || typeof event !== 'string') return null;
  if (!Object.prototype.hasOwnProperty.call(CHARACTER_VOICES, charId)) return null;
  if (VOICE_EVENTS.indexOf(event) < 0) return null;
  const entry = CHARACTER_VOICES[charId];
  const lines = entry.lines[event];
  if (!lines || lines.length === 0) return null;
  let s;
  if (seed === undefined || seed === null) {
    // No seed: rotate deterministically through a module-local cursor.
    s = 'auto:' + (autoCursor++);
  } else {
    s = String(seed);
  }
  const idx = hash32(charId + '\u0001' + event + '\u0001' + s) % lines.length;
  return { charId, name: entry.name, event, text: lines[idx] };
}

/* ------------------------------------------------------------------ *
 *  Display rules (suggested; lead owns the actual HUD state)
 * ------------------------------------------------------------------ */

export const VOICE_RULES = deepFreeze({
  maxChars: 24,            // hard copy limit; HUD bubble should wrap at ~2 lines
  cooldownMs: 3200,        // minimum gap between any two whispers
  minInterruptGapMs: 900,  // an interrupt still respects this floor after the last whisper
  interruptPriority: 80,   // only resonance / lap / start may cut in on a live whisper
  eventCooldownMs: {       // per-event spacing so the same beat doesn't nag
    start: 2500, perfect: 5200, good: 7200, miss: 6500,
    boost: 2600, resonance: 7000, lap: 5500, photo: 3000
  },
  chance: {                // probability when off cooldown
    start: 1, perfect: 0.55, good: 0.28, miss: 0.38,
    boost: 0.5, resonance: 1, lap: 1, photo: 0.9
  },
  priority: {              // higher wins; used for interrupt decisions + bubble z-order
    resonance: 100, lap: 90, start: 85, photo: 70,
    boost: 62, perfect: 48, miss: 38, good: 30
  },
  holdMs: {                // how long the bubble stays up
    resonance: 3200, lap: 3000, start: 2800, perfect: 2000, good: 1800,
    miss: 2200, boost: 1800, photo: 2600
  },
  warmUpPerfect: 2,        // first N perfects of a run always speak (covers the 55% roll)
  rngSalt: 'omega-voice-v1'
});

/**
 * Pure rule check. Caller keeps the state; we only judge this moment.
 * ctx = {
 *   now,                // ms timestamp (required for cooldown maths)
 *   charId,             // for deterministic roll
 *   seed,               // optional; defaults to now/250 bucket
 *   force,              // true => bypass cooldown + chance (e.g. lap/start manual)
 *   muted,              // true => never speak
 *   lastAt,             // ts of last shown whisper
 *   lastPriority,       // priority of last shown whisper
 *   lastAtByEvent,      // { [event]: ts }
 *   perfectCount        // how many PERFECT gates passed this run (warm-up)
 * }
 */
export function shouldVoice(event, ctx) {
  if (VOICE_EVENTS.indexOf(event) < 0) return false;
  ctx = ctx || {};
  const R = VOICE_RULES;
  if (ctx.muted) return false;
  if (ctx.force) return true;
  const now = Number.isFinite(ctx.now) ? ctx.now : 0;
  const p = R.priority[event];

  const lastAt = Number.isFinite(ctx.lastAt) ? ctx.lastAt : -Infinity;
  const since = now - lastAt;
  if (since < R.cooldownMs) {
    const lastP = Number.isFinite(ctx.lastPriority) ? ctx.lastPriority : -1;
    const mayInterrupt = p >= R.interruptPriority && p > lastP && since >= R.minInterruptGapMs;
    if (!mayInterrupt) return false;
  }

  const byEvent = ctx.lastAtByEvent || {};
  const lastSame = Number.isFinite(byEvent[event]) ? byEvent[event] : -Infinity;
  if (now - lastSame < (R.eventCooldownMs[event] || 0)) return false;

  let chance = R.chance[event];
  if (event === 'perfect' && Number.isFinite(ctx.perfectCount) && ctx.perfectCount < R.warmUpPerfect) {
    chance = 1;
  }
  if (chance >= 1) return true;

  const seed = ctx.seed !== undefined && ctx.seed !== null ? ctx.seed : Math.floor(now / 250);
  const roll = hash32(String(ctx.charId || '') + '|' + event + '|' + String(seed) + '|' + R.rngSalt) / 4294967296;
  return roll < chance;
}

export default CHARACTER_VOICES;
