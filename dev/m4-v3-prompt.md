你是 MiniMax M4，OMEGA / 虚空骑迹 的导演与共同创作者。用户想把 v3.0「幻想狂想曲 / FANTASY RHAPSODY」做成「花样到极致」的幻想骑行：新增二段跳、超级跳、星落猛击、星闪冲刺、星翼滑翔、特技动作、招牌动作、多段星旋/星翻、墙顶动作、组合键；19 位骑手各有不同特性；星爆改为点按触发，并在高能量时触发 DNF 觉醒式的全屏插画/切入镜头/动效（觉醒星爆）；上下左右方向键都要能用；还要修正在线左右转向时车看起来一直在中间的问题。

请你只写一个文件：`dev/m4-v3-kit.json`（UTF-8 JSON，不要写其它文件，不要改源码）。内容为 v3.0 的命名与文案：
1) `traits`：19 位骑手（id 固定为：tihu, deepseek, minimax-m4, minimax, gemini, chatgpt, claude, claude-fish, claude-opus, copilot, grok, nvidia, doubao, ernie, glm, kimi, qwen, qwq, yuanbao），每位一个特性名（中文 ≤10 字 + EN ≤18 字符）与一句 ≤22 字描述；特性能力方向已定，请让名字/描述贴合角色与能力：
   - tihu：落地更稳、稳落加分
   - deepseek：大肥鱼，二段跳后可再跳一次 + 星翼滑翔
   - minimax-m4：导演，觉醒星爆更久、更容易触发觉醒
   - minimax：海螺回响，墙面/天顶得分更高
   - gemini：猫猫平衡，转向更灵、滑翔更稳
   - chatgpt：龙翼，滑翔最强 + 多一段跳
   - claude：雏菊祝福，连击保持更久
   - claude-fish：鲸尾，星圈判定范围更大
   - claude-opus：酷姐，觉醒门槛更低、星爆更久
   - copilot：小秘书，门判定更宽容
   - grok：小恶魔，空中花式得分更高
   - nvidia：CUDA 加速，星爆期间得分/能量更强
   - doubao：吃货，星屑得分更高
   - ernie：文心，稳落基础加分更高
   - glm：狼耳，墙面/天顶得分更高
   - kimi：月光，连击上限更高
   - qwen：国风，过门得分更高
   - qwq：推理，花式得分更高
   - yuanbao：招财，总得分更高
2) `moves`：动作表（id 固定如下），每个给中文名（≤8 字）、英文名（≤22 字符）、一句 ≤20 字提示/意象：
   spin（星旋）、flip（星翻）、airFront（前空翻）、airBack（后空翻）、twin（双花式）、triple（三花式）、quad（四花式）、doubleJump（二段跳）、extraJump（三段跳）、superJump（超级跳）、slam（星落猛击）、dash（星闪冲刺）、glide（星翼滑翔）、wallRide（侧壁骑）、ceilingRide（天顶骑）、wallJump（蹬墙跳）、wallDance（墙舞）、wheelie（翘头）、superman（超人飞行）、signature（招牌动作）、starBurst（星爆）、awaken（幻想觉醒）、cleanLand（稳落）、invertedLand（倒悬落地）。
3) `awaken`：19 位骑手各一句觉醒台词（≤18 字，像她在觉醒瞬间对你说的话，贴合角色；不要 emoji，不要提 AI）。
4) `director`：一段 80–120 字的本版导演手记（谈「花样不是按键堆砌，而是让每个动作都像她性格的一部分；星爆是她的觉醒瞬间」；署名「—— 导演 M4」）。
5) `moveTip`：一句 ≤30 字的招式表副标题。

输出严格 JSON，不要 markdown 代码块、不要额外解释。写完后用 `node -e` 或 python 校验 JSON 可解析、19 个 traits/19 个 awaken/24 个 moves 全部齐全。完成后用中文回我一句确认（文件路径 + 数量）。