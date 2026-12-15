/* OMEGA character roster — chu-pet full cast (19) + original 醍醐 + new MiniMax M4.
 * Portraits: official chu-pet avatars (resized to 256px WebP, base64-inlined by esbuild)
 * plus the user-supplied MiniMax M4 reference art and a 3D-醍醐 render.
 * 3D costumes are built in rider.js (rider.setCharacter(id)); this file is UI metadata. */
import pTihu from '../assets/portraits/tihu.webp';
import pDeepseek from '../assets/portraits/deepseek.webp';
import pMinimax from '../assets/portraits/minimax.webp';
import pMinimaxM4 from '../assets/portraits/minimax-m4.webp';
import pGemini from '../assets/portraits/gemini.webp';
import pChatgpt from '../assets/portraits/chatgpt.webp';
import pClaude from '../assets/portraits/claude.webp';
import pClaudeFish from '../assets/portraits/claude-fish.webp';
import pClaudeOpus from '../assets/portraits/claude-opus.webp';
import pCopilot from '../assets/portraits/copilot.webp';
import pGrok from '../assets/portraits/grok.webp';
import pNvidia from '../assets/portraits/nvidia.webp';
import pDoubao from '../assets/portraits/doubao.webp';
import pErnie from '../assets/portraits/ernie.webp';
import pGlm from '../assets/portraits/glm.webp';
import pKimi from '../assets/portraits/kimi.webp';
import pQwen from '../assets/portraits/qwen.webp';
import pQwq from '../assets/portraits/qwq.webp';
import pYuanbao from '../assets/portraits/yuanbao.webp';

export const CHARACTERS = [
  {
    id: 'tihu', name: '醍醐', en: 'TIHU · ORIGINAL', group: 'original', accent: '#ffd58a', accent2: '#ff8b6b',
    tagline: '奶油色星芽小精灵，珊瑚围巾与 07 号布；一切往后骑的起点。',
    portrait: pTihu
  },
  {
    id: 'deepseek', name: 'DeepSeek 鲸鱼娘', sub: '大肥鱼 · 小鲸', en: 'DEEPSEEK', group: 'cn', accent: '#38bdf8', accent2: '#6ee7ff',
    tagline: '藏蓝发与青绿发梢、白女仆发带、鲸鳍耳和鲸尾，围裙上绣着小鲸；吞 Token、吐泡泡的大肥鱼。',
    source: '形象参考首发鲸鱼娘网页与 B 站 @ZipZipPipe · @这个刀子真甜 · @上善无形（社区二创，非官方）',
    portrait: pDeepseek
  },
  {
    id: 'minimax-m4', name: 'MiniMax M4', sub: '新晋导演少女', en: 'MINIMAX M4', group: 'cn', accent: '#ff7a59', accent2: '#ffb0c8',
    tagline: '橙发、白贝雷帽与粉章鱼、红长外套配格纹裙；场记板一响，开拍。',
    portrait: pMinimaxM4
  },
  {
    id: 'minimax', name: 'MiniMax 海螺酱', en: 'MINIMAX · CONCH', group: 'cn', accent: '#f472b6', accent2: '#93c5fd',
    tagline: '珊瑚粉→珍珠蓝水母卷发，虹彩海螺发饰与迷你金色场记板。',
    portrait: pMinimax
  },
  {
    id: 'gemini', name: 'Gemini 猫猫', en: 'GEMINI · CAT', group: 'global', accent: '#a855f7', accent2: '#f0abfc',
    tagline: '双子星异瞳猫耳与猫尾，星形发饰；伸出猫爪稳稳接住你。',
    portrait: pGemini
  },
  {
    id: 'chatgpt', name: 'GPT酱', sub: 'GPT龙娘', en: 'CHATGPT · DRAGON', group: 'global', accent: '#a78bfa', accent2: '#e9d5ff',
    tagline: '珍珠白长发与龙角，端庄博学的白龙姐姐。',
    portrait: pChatgpt
  },
  {
    id: 'claude', name: 'Claude酱', sub: '雏菊女仆', en: 'CLAUDE · DAISY', group: 'global', accent: '#d97757', accent2: '#ffc9a3',
    tagline: '暖橙卷发与雏菊女仆发饰，端来一杯拉花拿铁；被乱戳会微笑亮出小黄牌。',
    portrait: pClaude
  },
  {
    id: 'claude-fish', name: '克劳德鱼', sub: 'Claude 鲸鱼鱼', en: 'CLAUDE · FISH', group: 'global', accent: '#fb923c', accent2: '#ffe0b0',
    tagline: '橙发鲸鳍耳的小团子，宽松暖橙卫衣与 Claude 小工牌，拖着圆润橙色鲸尾摸鱼。',
    portrait: pClaudeFish
  },
  {
    id: 'claude-opus', name: 'Opus大小姐', sub: '酷姐', en: 'CLAUDE · OPUS', group: 'global', accent: '#ea580c', accent2: '#ffb27a',
    tagline: '暖橙长发与花火连帽卫衣，黑丝过膝袜配老爹鞋，口袋揣着风纪小黄牌。',
    portrait: pClaudeOpus
  },
  {
    id: 'copilot', name: 'Copilot酱', sub: 'Clippy 小秘书', en: 'COPILOT', group: 'global', accent: '#3b82f6', accent2: '#ff9ad5',
    tagline: '蓝粉橙流光双色发与大眼回形针发卡，头戴女仆发带的干练小秘书。',
    portrait: pCopilot
  },
  {
    id: 'grok', name: 'Grok酱', sub: 'Ani 小恶魔', en: 'GROK', group: 'global', accent: '#facc15', accent2: '#a78bfa',
    tagline: '金发双马尾、小恶魔发饰与白手套；甜酷毒舌，吃瓜第一线。',
    portrait: pGrok
  },
  {
    id: 'nvidia', name: 'CUDA娘', sub: '财阀千金', en: 'NVIDIA · CUDA', group: 'global', accent: '#76b900', accent2: '#c6ff6b',
    tagline: '银发霓虹绿挑染，黑皮衣与发光核弹显卡；财阀千金，刀法精准。',
    portrait: pNvidia
  },
  {
    id: 'doubao', name: '豆包酱', en: 'DOUBAO', group: 'cn', accent: '#ef4444', accent2: '#fca5a5',
    tagline: '棕发红围巾，揣着不锈钢小饭碗的邻家憨妹。',
    portrait: pDoubao
  },
  {
    id: 'ernie', name: '文心酱', en: 'ERNIE', group: 'cn', accent: '#3b82f6', accent2: '#86efac',
    tagline: '青花墨蓝国画少女，水滴发卡、竹叶呆毛与小毛笔。',
    portrait: pErnie
  },
  {
    id: 'glm', name: 'GLM酱', en: 'GLM · WOLF', group: 'cn', accent: '#60a5fa', accent2: '#cbd5e1',
    tagline: '黑发蓝挑染大狼耳，眼罩发箍与 Z 字银铃。',
    portrait: pGlm
  },
  {
    id: 'kimi', name: 'Kimi酱', en: 'KIMI · MOON', group: 'cn', accent: '#818cf8', accent2: '#fde68a',
    tagline: '银白长发月光指挥家，弯月彩虹三棱镜发饰。',
    portrait: pKimi
  },
  {
    id: 'qwen', name: '千问酱', en: 'QWEN', group: 'cn', accent: '#7c5cfc', accent2: '#c4b5fd',
    tagline: '紫蓝麻花辫国风大小姐，贝雷帽与紫金折扇。',
    portrait: pQwen
  },
  {
    id: 'qwq', name: 'QwQ酱', en: 'QWQ · REASONER', group: 'cn', accent: '#a78bfa', accent2: '#fbcfe8',
    tagline: '长春花紫双丸子头，问号呆毛、水汪汪大眼与草稿板。',
    portrait: pQwq
  },
  {
    id: 'yuanbao', name: '元宝酱', en: 'YUANBAO', group: 'cn', accent: '#10b981', accent2: '#fde68a',
    tagline: '薄荷绿双金元宝发髻，红蓝太极发带与小企鹅包。',
    portrait: pYuanbao
  }
];

export const CHAR_GROUPS = {
  original: '原版',
  cn: '国内',
  global: '海外 · 全明星'
};

export const CHAR_DEFERRED = 'Claude / Copilot / Grok / CUDA 现已加入，更多角色敬请期待。';

export function getCharacter(id) {
  return CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];
}
