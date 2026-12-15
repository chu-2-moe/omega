# 幻想回眸 → 如临：Blender 高模 / R2 精致模型管线（v2.3 路线）

> 状态：**已评估，尚未在本轮安装/建模**；本轮（v2.2）先交付「欣赏视角 + 头部回眸 + 2K 写真/512 头像 R2 高清包」。
> 评估对象：[`sixtysevenlf/dsh-blender-plugin`](https://github.com/sixtysevenlf/dsh-blender-plugin)（DSH × Blender 直连插件）。
> 评估时间：2026-12-15。感谢插件作者 **sixtysevenlf** 与 DSH / Blender 社区。

## 1. 这个插件是什么（实测/仓库信息）

- **定位**：把 DeepSeek Harness 接到真实 Blender 会话；AI 可以看场景、改模型、验证并导出 3D 资产。
- **版本与规模**：v3.0.6（npm 可装；README 另给 `3.1.0-alpha.1` 安装路径）；建模能力在 `blender_op` 后面，**36 family / 239 ops**；6 个模型可见工具：`blender_session` / `blender_op` / `blender_py` / `blender_see` / `blender_run` / `blender_inspect`。
- **关键能力（对本项目有用的）**：
  - **GUI 优先**：连上 Blender 后逐步看、改、截图、验收，适合「回眸 / 表情 / 发饰」这类需要反复看效果的细修。
  - **无头作业**：没有 GUI 时 `blender_run(kind=headless)` 提交脚本并回收渲染帧；适合批量生成 19 位骑手的不同角度、表情与光照。
  - **参考图量测**：从参考图量轮廓、对称、比例、可读特征；我们的 19 张角色设定与 M4 原画可以直接做 reference。
  - **参数化曲面**：loft / 剖面扫掠 / 四边面片，带连续性、曲率、自交、厚度检查与 GLB 导出——适合发丝、裙摆、鲸尾、星芒等程序化细节。
  - **装配审计与修复**：检查穿插、悬空、缝隙、内含、遮挡；可导出 **GLB / FBX / OBJ** 并带 manifest 与 merge ledger。
  - **渲染验收与交付门**：同机位对比参考、缺陷报告与裁剪图、缺陷注入评测；可以给 19 位骑手做「设定图 → 高模 → 同机位渲染 → 验收」的闭环。
  - **blockout / 转台视频**：可以做低模 blockout、正交/透视参考、turntable MP4。
- **依赖**：Blender **4.2 LTS**（4.x 可用，5.x 未验证）；先在 Blender 安装捆绑 addon `dsh_blender_bridge.zip` 并启用；DSH 端 `dsh plugin --profile <profile> add dsh-blender-plugin@3.1.0-alpha.1`（或 Desktop Plugins 页）；验收 `curl http://127.0.0.1:39877/doctor` 的 `kind=ok`。
- **许可**：DSH 插件 BSD-3-Clause；Blender addon GPL-3.0-or-later（含 MIT 的 ahujasid/blender-mcp 代码）；建模 skill MIT；Blender 本身 GPL。

## 2. 为什么本轮没有直接用它重做 19 位骑手

诚实说明：

1. **本机尚未安装 Blender 4.2 LTS**（`blender` 命令与 `C:\Program Files\Blender Foundation` 均不存在）；安装 Blender + 插件会改 DSH profile，且需要一次完整下载与重启；本轮正处 v2.2 上线窗口，不适合把运行时环境换掉。
2. **现有 19 位骑手是程序化 Three.js 模型**（`src/rider-costumes.js` + `src/rider.js`），没有现成 `.blend` 源文件；「Blender 高模」意味着要重新建模、绑定、烘焙材质与导出 GLB，是独立的美术工程，不是一次脚本能完成。
3. 直接把手写 glTF/GLB 高模塞进单文件会破坏 **< 1 MB、离线 0 外部请求** 的底线；用户已同意「作为 R2 可下载的精致模型」，所以正确架构是**双轨**（本体轻量 + R2 可选高清包）。

## 3. v2.2 已经交付的「如临」体验（先让她们被看见、被看够）

- **欣赏视角 / 幻想回眸**：`B` 开关、`V` 循环第三/第一/欣赏；正面 3/4 ↔ 侧面缓慢停驻回眸；墙/顶骑与腾空自动跟随，隧道内收横偏不穿壳。
- **头部回眸**：欣赏视角里 `head` 组会以阻尼转向镜头（叠加在原有眨眼/转向动画上，不抢动作），形成对视感；`reduced-motion` 锁定安静 3/4。
- **拍照模式配合**：`H` 冻结后 `V/B` 换机位、`H`/点按返回；2K 写真就是这个机位直出。
- **R2 高清角色包**：19 位骑手 × 2K 写真（front/side）+ 512px 头像 + 3240×1866 全员立绘总览；`https://download2.chu-2.moe/omega/omega-riders-hd-v2.2.zip`。
- **低端可达**：lite 档 + 硬件探测 + 快速降档 + 动态 DPR；让「所有人」都能先看到她们。

## 4. v2.3 具体计划（Blender 高模 / GLB 管线）

### 4.1 资产目标

- 19 位骑手高模（单角色目标 ≤ 80k tris，带头发/裙摆/鲸尾/配饰的分件与材质槽），统一骨架/挂点（head / neck / torso / hands / bike attach）。
- 输出两套：
  1. **R2 精致模型包**：`<id>.glb`（PBR 材质 + 2K 贴图）+ turnaround 渲染 + 参考/验收报告；zip 放 `download2.chu-2.moe/omega/`。
  2. **静态高清图**：2K/4K 写真、头像、立绘（本轮已有 2K 初版；v2.3 用 Blender 高模重拍）。
- 单文件本体继续保留程序化低模与所有玩法；**可选高清模型**仅在用户点击「R2 高模包」后按需加载（`GLTFLoader` 动态 import / Worker 代理 / 本地文件选择），不进入首屏、不增加离线体积。

### 4.2 工作流（用 dsh-blender-plugin）

1. **环境**：安装 Blender 4.2 LTS → 安装 `dsh_blender_bridge.zip` → 启用 → Connect；DSH 安装 `dsh-blender-plugin` → `doctor.kind=ok`；可选启用 `blender_run(kind=headless)` 批量渲染。
2. **参考量测**：把每位骑手的 chu-pet 头像 / M4 原画 / 现有 2K 写真作为 reference，用插件量轮廓、发饰、配色、比例；固定 1.6–2.05 m 的 chibi 比例与 19 套识别件。
3. **建模**：用 `blender_py` 持久 kernel 分件建模（头/发/脸/眼/发饰/上身/裙/腿/鞋/挂件/尾/车），每件单独命名与材质；用曲率/自交/厚度检查。
4. **材质与表情**：PBR 贴图（4K 以内）、虹膜/高光/腮红、眨眼 blend shape 或骨骼；导出前跑装配审计（穿插/悬空/缝隙）。
5. **验收渲染**：固定 `front34 / side / rear34 / POV / 回眸` 五机位，与参考对比，出了 defect 就修；`doctor`/gate 通过才交付。
6. **导出**：GLB（+ 可选 FBX/OBJ）→ 2K/4K 渲染 → zip + manifest + SHA256 → 上传 R2；游戏内 `?hd=1` 或暂停页「高清模型」按需加载；加载失败回退程序化模型。
7. **体积/性能门槛**：GLB zip 目标 ≤ 150 MB；单角色 GLB ≤ 12 MB；R2 下载失败/离线时仍能 0 依赖游玩；单文件仍 < 1 MB。

### 4.3 为什么是「双轨」而不是硬塞进单文件

- 19 位高模 + 贴图 + 绑定至少几十到上百 MB；塞进 HTML 会让首屏与离线体验崩坏。
- 用户原话：「模型要更加精致呀，比商业级别还要更进一步；或者不方便缩小文件尺寸，那就作为 R2 上可以下载的精致模型」——R2 可选 GLB + 本体轻量，正是这个思路。
- 插件本身支持 GLB/FBX/OBJ、渲染验收、装配审计与批量 headless，适合这条管线；本轮已完成评估与 R2 2K 包，v2.3 进入正式高模制作。

## 5. 参考与署名

- DSH × Blender 插件：<https://github.com/sixtysevenlf/dsh-blender-plugin> · 作者 **sixtysevenlf**；BSD-3-Clause / GPL-3.0-or-later（addon）/ MIT（skill）。
- Blender：<https://www.blender.org>（GPL；Blender 是 Blender Foundation 的商标）。
- 本项目 v2.2 的 19 骑手、M4、小鲸、姐妹审阅与全员署名见 `CREDITS.md`；2K 写真包的拍摄与 R2 分发见 `dev/hd-pack/README.md`。

*幻想奏界 · 幻想十三阶 · 显现 —— 不仅要让她们被看见，还要让她们如临眼前。*
