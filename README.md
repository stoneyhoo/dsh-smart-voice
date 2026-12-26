# dsh-smart-voice

DSH 的本地语音助手：免唤醒连续语音对话 + 任务实时播报 + 语音下令执行工具。

- 识别：复用 DSH 已有的本地 SenseVoice（`speechController.transcribe`），不上传音频。
- 当前版本：**v0.2.6**（见 `package.json`）。
- 合成：优先官方 DeepSeek TTS（stella / tide，需 DSH 账号或 API Key）；额度不足或不可用时降级 Edge 神经语音（stella→晓晓、tide→云希，见文末降级映射）；最后回落 Windows SAPI 慧慧。
- 大脑：就是你正在用的 DSH 会话——语音提问会作为用户消息进入最近有活动的会话，回答按句子边生成边朗读。
- 打断：你一开口，正在播放的播报立刻停下。

## 兼容性

- 需要 DeepSeek Harness **0.4.0-rc.1 或更高**：`package.json` 里声明了 `"engines": { "dsh": ">=0.4.0-rc.1" }`（开区间，后续 DSH 版本无需再改适配声明，DSH 插件管理器按它做版本校验；不满足会拒绝安装/启用）。

## 安装前提（缺一样装了也用不了）

1. **官方「语音输入」Bundle 必须启用**（设置 → 插件 → 语音输入，实验性）：本插件靠它提供的 `speechController.transcribe` 做识别；没启用时 `/voice/asr` 返回 503 `asr-unavailable`，语音输入整条链路不可用。
   - **SenseVoice 本地模型**：不在本插件的安装包里，属于官方「语音输入」插件，需要时在 **设置 → 插件 → 语音输入 → 下载本地模型** 下载（缓存于 `~/.dsh/speech-to-text/sensevoice/models/sensevoice-onnx/`）。装了它 = 离线本地识别；没装但已登录 DeepSeek 账号/配置 API Key = 云端识别可用。
   - 本插件会在**安装时**（`install.mjs` 末尾）和**面板启动时**检查这两项并明确提示：「官方语音输入已启用，本地 SenseVoice 模型已就绪」/「模型未下载，云端可用则不影响」/「官方语音输入未启用」。
2. **Python 依赖** `edge_tts` / `sherpa_onnx` / `numpy`：`install.mjs` 会自检并自动 `pip install`；如果是通过插件管理器安装（没跑 install.mjs），需要手动补：`<DSH 内置 python> -m pip install edge-tts sherpa-onnx numpy`。缺 `edge_tts` 时合成退到 Windows SAPI（非 Windows 直接无语音）；缺 `sherpa_onnx` 时声纹校验降级放行（不会拦人）。
3. **权限**：麦克风（首次会弹授权）。

## 安装

```bash
"<内置 node>" "<plugin-dir>/install.mjs"
```

内置 node：`<DSH 内置 node>`

脚本做四件事：给 `~/.dsh/profiles/desktop/package.json` 加 `link:` 依赖、把 `dsh-smart-voice` 加进 `dsh.profile.bundles`（改前自动备份）、**自检 Python 依赖（edge_tts / sherpa_onnx / numpy，缺什么用 pip 自动装）**、跑 `pnpm install`。**之后需要完全退出并重开 DeepSeek Harness**。

卸载：

```bash
"<内置 node>" "<plugin-dir>/uninstall.mjs"
```

## 使用

1. 右下角麦克风小球 → 展开面板。
2. 点「开始对话」，首次会申请麦克风权限。之后常开监听，直接说话，停顿约 0.9 秒自动断句。
3. 说话内容转写后发到当前会话；回答流式回到面板并按句朗读。
4. 「任务」列出所有会话及运行状态，点一条可把语音目标切过去。
5. 「自动播报」开着时，任何会话从运行转到空闲，都会朗读一句结果摘要。
6. 「停止」立刻掐断播报。

## 接口

host 插件在 `/voice` 前缀上注册：

| 路由 | 作用 |
| --- | --- |
| `GET /voice/health` | 自检：TTS 引擎、ASR 是否就绪、会话数、最近日志 |
| `GET /voice/sessions` | 全部会话的标题/状态/摘要 |
| `POST /voice/ask` | `{text, sessionId?}`，作为用户消息进入目标会话 |
| `GET /voice/stream` | SSE：`delta`（回答增量）、`report`（任务完成播报） |
| `POST /voice/tts` | `{text, voice?}` → `audio/mpeg` 或 `audio/wav` |
| `POST /voice/asr` | `{wavBase64, language?}` → `{text}` |

## 已知限制

- Edge TTS 需要联网；断网时自动用系统 SAPI，音色是慧慧。
- 语音目标默认是「最近有活动的会话」，不会新建会话；要指定会话就点任务列表。
- 识别依赖 DSH 的语音输入插件与 SenseVoice 模型已就绪（设置 → 插件 → 语音输入）。
- 播报以「会话 running→idle」为触发点，逐句朗读，较长回答会连续读；不朗读工具参数等过程细节。
- 客户端监听常开时麦克风持续占用，这是免唤醒对话的代价；点「暂停对话」释放。
## 自检

```bash
"<内置 node>" "<plugin-dir>/check.mjs"
```

读 `client.log`（客户端每次挂载/失败都 POST 到 `/voice/client-log`），直接给出「已挂载 / apply 抛错 / 模块未进入 apply / 从未上报」四种结论之一。`/voice/health` 里的 `client` 字段是同一份状态的实时版。

## 排错要点

- 面板没出现但宿主在（`/voice/health` 返回 401 而不是 404）：说明宿主插件已加载，问题在客户端模块。最常见原因是 `client.js` 里 `__ModuleLoader__.load({ id })` 的 id 与包名不一致。
- 需要完全退出应用再重开：宿主插件与客户端 bundle 都在启动时装配，热改不生效。
## 任务列表的标题从哪里来

优先用 DSH 的日志标题（`session/title` 事件缓存 → `/voice/sessions` 时再用 `sessionQuery.readTitle()` 补齐老会话），其次才退到 agent 自带的标题；都没有时显示「未命名 · <id 后 6 位>」，并且每条都会带一行内容摘要，保证一眼能认出是哪个任务。
## 面板交互

- 右下角有拖拽手柄，可以任意调整面板宽高，尺寸存 localStorage，下次打开沿用。
- 消息区滚动条是细线，只在鼠标悬停时出现，不滚动时完全隐藏。
- 「任务」是开关：第一次点展开，再点收起，第三次又展开；展开时只刷新同一个块，不会叠加。
- 点某条任务即选中（高亮），之后的语音提问投到该会话；没选则投最近有活动的会话。

## 播报读的是正文

助手回答是 Markdown，直接念会把 `##`、`**`、表格竖线读出来。客户端在合成前做一遍清理：代码块整段跳过、行内代码去反引号、标题去 `#`、列表去 `-`/`1.`、引用去 `>`、表格整行跳过、链接只留文字、`**粗体**` 去星号、HTML 标签去掉。气泡里仍显示原始 Markdown，只有语音走清理后的文本。

## 任务标题的三级来源

1. `session/title` 事件（最准，标题服务产出后立刻生效）；
2. `sessionQuery.readTitle(id)` 回源读日志（补历史会话）；
3. `sessionQuery.readSession(id)` 取第一条 `user/message` 的前 40 字（兜底，保证一定可读）。

都拿不到才显示「未命名 · 后 6 位」。每次打开列表会把判定过程写到 `session-debug.json`，排查时直接看它。
## 麦克风打不开时的提示

点「开始对话」失败会在面板里给出按 Chrome 错误码翻译的说明，同时每一段都记进 `client.log`（`mic/requesting` → `mic/attempt` → `mic/granted` / `mic/attempt-failed` → `mic/failed`）：

| 错误码 | 含义 | 处理 |
| --- | --- | --- |
| NotAllowedError / SecurityError | 权限被拒 | 系统设置 → 隐私和安全性 → 麦克风，允许 DeepSeek Harness |
| NotFoundError | 没有设备 | 插好麦克风 / 在声音设置启用 |
| NotReadableError / TrackStartError | 被占用 | 关掉会议、录音软件 |
| OverconstrainedError | 参数不支持 | 已自动降级三次仍失败才报 |
| UnsupportedError | 无麦克风接口 | 需 127.0.0.1 这类安全上下文 |

`getUserMedia` 会依次尝试「单声道+回声消除+降噪+自动增益」→「回声消除+降噪」→「默认设备」，`AudioContext` 的 48k 采样率失败时回落默认采样率（仍按 16k 重采样给识别）。
## 输入方式与播报模式

底部第二行有两个开关，状态存 localStorage：

- **输入：对话框**（默认）——识别出的文字**只放进当前会话的输入框（草稿），不会自动发送**，需要你自己按回车；想改字可以先改。找不到输入框时自动回落到「直接问」。
- **输入：直接问**——直接把文字作为用户消息发给目标会话（`/voice/ask`），不碰输入框。
- **播报：要点**（默认）——不再逐句朗读，等一轮回答结束（会话转空闲）后调 `/voice/summarize`，按「结论/总结/完成/所以/因此/结果/建议/下一步/失败/成功」等关键词加分、末句加权，挑最多 3 句，宁短勿断（不会把句子截成半句），优先保住结论。
- **播报：全文**——保持逐句流式朗读。

## 麦克风自检

麦克风开启后每 3 秒上报一次 `mic/level`（`peak` 是这段时间的峰值电平，`threshold` 是当时的触发阈值），写进 `client.log`。如果「说了一句话没反应」，看最后几条 `mic/level` 就能区分三种情况：

- `peak` 一直是 0 → 音频帧没进来（录音设备被占用或轨道静音）；
- `peak` 有值但始终低于 `threshold` → 阈值偏高，已把默认阈值降到 0.010 并随底噪自适应；
- `peak` 超过阈值 → 触发正常，问题在识别或提问环节（看 `asr` 与后续日志）。
## 断句（说完多久算一句）

默认停顿 **2.0 秒**才算这句说完，避免说话中间的换气、思考被当成句尾就发出去。底部的「断句」按钮循环切换 1.2s / 2.0s / 3.0s，选择存 localStorage。

另外两条防误发：

- 去掉标点后不足 3 个字的识别结果直接忽略，不发；
- 单句最长 60 秒，超时强制断句。

「输入: 对话框」本来就是**只填草稿、不自动发送**（要手动按回车）；想让语音直接发出去，请切到「输入: 直接问」。
## 面板布局要点

- 消息区是 `flex:1 1 auto; min-height:0`，滚动发生在消息区内部，底部的提示条与按钮永远不被内容顶掉（早期缺 `min-height:0`，任务块一长就把提示条盖住）。
- 默认宽度 404px，可拖拽调整；任务名最多折行 3 行，不再省略成 `SESSION-`；运行状态角标固定在右上，不挤占标题。
- 任务标题四级来源：`session/title` 事件 → `readTitle` 回源 → 会话首条用户消息 → **首条助手消息**（用户没打过字的会话，比如编排子会话）。
## 「要点」到底怎么念

| | 全文 | 要点 |
| --- | --- | --- |
| 什么时候念 | 生成过程中逐句念 | 这一轮结束后念一次 |
| 念什么 | 回答原文 | 摘要（默认 ≤110 字） |
| 排序 | 原文顺序 | **结论句第一**，其次最高分句，最后末句 |
| 短回答 | 全念 | ≤60 字照念（本来就没法再短） |

早期版本在文本 ≤220 字时直接原样返回，所以中等长度的回答听起来就是「全文没念完」；现在只有 ≤60 字才原样，其余一律压到 110 字以内，并且整句累加，不会把一句话截成半句。

摘要打分关键词：结论/总结/完成/所以/因此/结果/建议/下一步/需要/已经/失败/成功/问题/原因；其中命中「结论/总结/综上/所以/因此/建议/下一步/需要处理」的句子会被强制排到第一位。
## 待机与「只聊一轮」的坑

麦克风一旦打开就应持续待机，跨轮次、跨页面重载都保持。实现上有三处必须小心，都是踩过的：

1. **面板重挂载会停麦**：客户端热重载（改文件即生效）会销毁旧面板并调用 `stopMic()`。现在把开麦状态写进 localStorage（`dsh-voice-mic`），挂载后 0.8 秒自动恢复待机；授权被拒时静默失败并记 `mic/resume-failed`。
2. **自听（feedback）**：助手说话时麦克风会听到扬声器。旧逻辑在这种音频上继续训练底噪，把触发阈值抬高到你说话也触发不了——表现就是「第一轮之后再也叫不应」。现在播放期间与播放后 350ms 内完全不训练底噪、不积累录音帧；打断需要连续 2 帧超过阈值 2.5 倍且不低于 0.05，避免自己的声音把自己打断。
3. **busy 卡死**：ASR 或 ask 请求挂住时 `state.busy` 永远为真，之后每句话都被静默丢弃。现在请求带超时（ASR 45s、提问 20s、摘要 10s、合成 20s），丢句会写 `asr/busy-dropped`。

另有看门狗：音频上下文被系统挂起（`suspended`）会自动 `resume`；连续 5 秒收不到音频帧会记 `mic/stalled` 并尝试恢复。
## 一轮结束之后

播报结束后麦克风不关闭：`state.speaking` 复位、300ms 冷却（防止扬声器尾音被当成说话），然后继续监听，提示条会变回「我在听，直接接着说」。不需要再点任何按钮。

只有三种情况会真的停麦：点「暂停对话」、面板被销毁（热重载后会自动恢复）、麦克风启动失败。
## 为什么以前最后一句会「没念完」

三个独立的截断点，都已堵上：

1. **摘要截断**：结论句超过上限时被 `slice(0, limit)` 切在半句上。现在第一句（结论句）整句保留，只有单独超过 220 字才在最近的逗号/顿号处断开；其余句子只在总长 ≤140 时追加。
2. **流式尾句丢失**：全文模式按标点切句朗读，最后一段若没有句末标点，就一直留在缓冲里没人念。现在会话结束（`report`）时会把缓冲里剩下的半句补念。
3. **原文硬切**：`report` 携带的回答文本原来在 600 字处被切开，摘要可能拿到半句。现在上限 4000 字。

另外合成前会按 280 字、在标点处切块，避免超长文本被 TTS 拒绝而整句丢掉。
## 第二批能力（本轮）

- **并行预取合成**：合成与播放分成两条流水线，最多提前准备 2 段音频。原先 `fetch → 播放 → fetch` 串行，每句都要等完整合成（实测 edge-tts CLI 单句 1.4–1.6s）；现在听第 1 句时第 2 句已在合成。
- **本地语音指令**（不经过模型，直接生效）：停 / 别念了 / 闭嘴、再说一遍、慢一点、快一点、大点声、小点声。
- **音色 / 语速 / 音量**：宿主 `/voice/tts` 接受 `voice` 与 `rate`（映射到 `--rate=+15%`）；客户端持久化，播放音量 30%–100%。
- **设置面板**：标题栏「设置」打开，含音色、语速、音量、断句、播报模式、输入方式；「完成」关闭，改动即时生效。
## 「直接问」为什么曾经报错

面板记的「当前会话」可能已经不是一个活着的会话（被销毁、或只从事件里见过），`/voice/ask` 于是返回 404 `unknown-session`，面板只弹一条红字而不上报，所以日志里什么都看不到。

现在两处兜底：

- **宿主**：`/voice/ask` 收到任何 id（含过期 id）时，若找不到活会话，自动落到最近活跃的**活**会话，响应带 `fellBack: true`；完全没有活会话才返回 409 `no-live-session`。
- **客户端**：遇到 404/409 自动清掉记住的会话并重试一次（不传 id）；失败写 `ask/failed`（带 status 与 error），回落写 `ask/fell-back`；提示条会显示「正在回答：<会话名>」。
## 测试

- `node tests/host-suite.mjs`：宿主 17 项路由断言（假 ctx + 真 HTTP）。
- `node tests/client-harness.mjs` + 浏览器点「跑全部前端测试」：19 项交互断言。
- 详细说明见 `tests/ORIONDME.md`。改动前后都跑一遍，再交给人工验真实麦克风。
## 一轮结束时怎么判定（两种信号，互为兜底）

1. **宿主信号**：会话 `running → idle` 时广播 `report`，带最后一段回答。
2. **静默兜底**：如果 2.5 秒没有新的回答内容，客户端自己判定这一轮结束并播报（日志 `turn/end` 的 `reason` 为 `idle-stream`）。宿主的 status 事件一旦缺失或形状变化，第 2 条仍能保证有声音。

同一轮不会重复念：以「这段文本的前 40 字」作指纹，`report` 与静默兜底谁先到谁播，后到的直接跳过。

排查「没声音」时的三条日志：`speak/queued`（进了播报流程）、`turn/end`（轮次结束的判定来源）、`ask/failed`（提问就没成功）。三条都没有，说明内容没到达客户端（会话 id 不匹配）。
## 声纹模型与实测阈值

模型 models/campplus.onnx（3D-Speaker CAM++ 中文说话人嵌入，192 维，28MB，从 hf-mirror 下载）。计算用 sherpa-onnx python 2.0.4；注册时三段样本取平均并归一化，存进 voiceprint/profile.json 的 centroid。

实测分离度（同一麦克风、同一房间）：

- 本人三段互相之间：0.679 / 0.680 / 0.705
- 每段与注册质心：0.884 / 0.893 / 0.893
- 本人 vs 合成女声（晓晓）：-0.071 ~ 0.005
- 本人 vs 合成男声（云希）：-0.090 ~ 0.050
- 两个合成声之间：0.400

原来的 0.65/0.75/0.85 会把本人 0.68 误判成外人，已改成 0.50 / 0.55 / 0.62，默认 0.55——比本人最低分低 0.13，比异类最高分高 0.15。
## 声纹拦截（已启用）

- 常驻 worker：`voiceprint_worker.py` 由宿主按需拉起（stdio JSON 行协议），加载一次模型后每段约 50–100ms；首次调用含加载约 0.5–3s。
- 校验接口：`POST /voice/voiceprint/verify {wavBase64}` → `{enrolled, score, threshold, duration, short, pass}`；worker 异常时返回 503 且 `pass:true`（fail-open，不阻断使用）。
- 客户端：识别后、发送前校验；不通过则面板提示「这句不像你（相似度 x.xx，阈值 0.55），已忽略」并给「仍要发送」按钮；短于 1.5 秒直接放行。
- 开关：设置 → 声纹 → 「拦截: 开/关」，存 localStorage。
- 实测：本人 0.88–0.89，合成语音 -0.02 / 0.00（阈值 0.55）。
## 音色突然变成慧慧（已修）

加入语速参数时，命令行把 `--rate` 和 `--rate=+0%` 当两个参数传给 edge-tts，argparse 解析失败 → 宿主回落到系统 SAPI（Microsoft Huihui），听起来像换了个人。

修法：只传一个 `--rate=+0%`。验证：`rate=0` 与 `rate=15` 都返回 `x-voice-engine: edge`、`audio/mpeg`。
## 要点播报改为模型总结

`POST /voice/summarize` 先走宿主 `ctx.llm.stream`：默认 provider `deepseek`，模型取 `listModels` 里带 flash 的第一个（可用 VOICE_SUMMARY_PROVIDER / VOICE_SUMMARY_MODEL 覆盖），提示词要求「先说结论、≤limit 字、不要 Markdown、不要复述开头」。返回里带 `engine: llm | extractive`；模型不可用、报错或空输出时回落到原来的抽取式摘要，不影响可用性。结果按 text+limit 做 50 条缓存，避免重复计费。

## 主动播报

除了「会话转空闲」的完成播报，新增 `agent/error` → 立刻广播 `report{level:'error'}`，面板显示并朗读「出错了：…」。
## 为什么窗口在后台时没有播报（已修）

浏览器会对**后台窗口**的 `setTimeout` 做节流（最低可到 1 分钟一次，甚至不触发）。客户端靠「内容停 2.5 秒就收尾」的定时器来触发播报，窗口被遮挡或最小化时这个定时器几乎不跑，于是没有 `turn/end`、没有 `speak/queued`、也没有声音——日志里只剩 `sse/deltas`。

修法：把「一轮结束」的判定搬到宿主（Node 的定时器不受渲染进程节流）。收到回答增量后 **3 秒**没有新内容，宿主广播一条 `report`（带最后文本，`source: 'idle'`），客户端收到就播报。客户端的定时器保留作第二道保险，两者按「文本前 40 字指纹」去重。

回归测试新增：`idle turn report without status event`（只发增量、不发状态事件，仍必须收到 report）。
## 为什么播报像「上一轮」的（已修）

宿主按会话累积回答文本（`entry.buffer`），原本只在「会话 running→idle」时清空；但那条状态事件经常收不到，于是 buffer 从第一轮一路累积：

- 第一轮结束 3 秒后的 idle `report` → 念的是第一轮（正常）；
- 第二轮结束后的 `report` → 念的是「第一轮 + 第二轮」；
- 用户听到的就是「上一轮的内容」被重播。

修法：**每发一次 report 就清空该会话的 buffer**（一轮结束即结算）；状态报告分支也改成先取 `turnText` 再清空（原来先清空再取，导致文本恒为空）。回归测试新增两条：`two turns produce two reports`、`second report has only its own text`。
## SSE 断线的坑（已修）

宿主自重启会重建 `/voice` 路由，**已建立的 SSE 连接会被拔掉**。客户端的 `onerror` 原来会 `close()` 掉 EventSource 再用自己的 `setTimeout` 3 秒重连——而后台窗口的定时器被节流，于是面板长时间连不回来：没有 delta → 没有 report → 没有播报（日志表现为只有 `mic/level` 心跳）。

修法：

1. `onerror` 不再 `close()`，交给浏览器自己重试 EventSource（不依赖页面定时器）；
2. 监听 `visibilitychange`，页面重新可见时若连接已关闭就立即重连；
3. 连接状态记到 `sse/error`、`sse/wake`、`streams.json`（宿主写当前连接数），一眼能看出面板在不在线。
## 「直接问」报 500（已加回退）

日志抓到 `ask/failed status=500 error=internal`：宿主 `/voice/ask` 在投递那一步抛异常（不是网络问题、也不是会话不存在）。

投递改成三级回退：`followup` → `steer` → `inject`，任一成功即返回 `ask/sent`；三者都失败才 500，并在响应里带真实异常文本（客户端会写进 `ask/failed` 的 `message` 字段）。
## 两种输入方式的区别（同源）

对话式和直接问**回答来源完全一样**：都是当前 DSH 会话，同一个模型、同一份上下文（工具、历史、记忆）。区别只在消息怎么送进去：

- **对话框**：文字只填进输入框（草稿），**不自动发送**，由你按回车提交 → 等同用户手打，走 DSH 自己的提交路径。
- **直接问**：调用会话的 `followup(message)` / `steer` / `inject`，把同样的用户消息放进收件箱，唤醒同一个 agent。

插件本身不产生回答，它只是把「你说了什么」交给会话。

## `cannot get property "agents" without inject`（已修）

cordis 的服务访问需要显式声明依赖。插件原来只 `inject: ['webServer']`，访问 `ctx.agents` 会直接抛错 —— 表现就是 `/voice/ask` 返回 500（直接问报错），而 `/voice/sessions` 里那次 `ctx.agents.list()` 也被同一个限制挡住、被 try/catch 吞掉（所以任务列表只能看到从事件里见过的会话）。

修法：`export const inject = ['webServer', 'agents']`。

## 要点摘要偶发「模型回空」（已修）

`/voice/summarize` 只认 `text-delta` 块。实测 05:47:31 那次 deepseek-flash 一个正文块都没给（`engine: extractive`、`reason: model-returned-empty`），于是退回抽取式，用户听到的是原句截断而不是摘要。

修法：同一请求最多发两次——第一次 `maxTokens 400 / temperature 0.2`；若一个正文字都没有，追加「只输出摘要本身」再用 `1200 / 0.3` 要一次。仍然为空才退回抽取式，并把这次收到的块类型写进 `reason`（形如 `model-returned-empty (message-start/message-stop)`）与宿主日志 `summarize/empty`，下次能直接分辨是「上游真回了空」还是「块类型变了」。

回归新增两条：`summarize retries empty reply`（第一次回空、第二次成功 → `engine: llm`，上游被调 2 次）、`summarize reports empty reason`（两次都空 → `extractive` + reason 前缀）。


## 环境声/别人说话混进前半句（已修）

现象：14:04 那次识别结果是「现在时间14点整，那你现在检查一下压缩接口的问题。」——前半句是环境里别人的声音，后半句才是本人。原因是断句只看**停顿**：环境声与本人之间如果不足 `endpointMs`（默认 2 秒），整段会被当成一句送去识别；整段再拿去做声纹，本人的声音把相似度拉到 0.7478（低于平时 0.88–0.89 但仍高于阈值 0.55），于是放行。

修法（客户端 `finishUtterance`）：

1. `splitUtterance()` 按 RMS 能量把这段录音在**≥0.9 秒的停顿**处切开（门限取该段 90 分位能量的 16%，下限 0.006），切完削掉每段尾部静音，短于 0.5 秒的碎段并回相邻段；切不出 ≥2 段就完全走老路径。
2. 逐段调 `/voice/voiceprint/verify`，只有通过的段拼起来送识别；一段都没通过时仍按整段识别并弹「仍要发送」，不丢逃生口。
3. 被剔除时面板提示「这句里有 N 段不像你，已剔除」，日志记 `voiceprint/split {parts, kept, dropped, scores}`；整段统一验的旧逻辑只在「切不开」时执行（`gatedBySplit` 判定），不会重复验两遍。

边界：两句之间若几乎没有停顿（<0.9 秒），能量切分无法区分，仍要靠声纹阈值或手动。

## 播报长时间不恢复：半开 SSE（已修）

现象：13:47:29 之后面板收不到任何回答（`sse/deltas` 停在 `2026-12-11T05:47:29Z`），麦克风却一直在跑（心跳到 06:00:53Z 才停），于是「说话有反应、播报却再也不出」。

原因：宿主的保活是 SSE **注释** `: ping`，EventSource 不会把它交给 `onmessage`。连接被进程重启/中间设备掐成**半开**时，客户端的 `readyState` 仍然是 `OPEN`：不触发 `onerror`、不再收数据，也没有任何机制能发现它已经死了。

修法：

1. 宿主改成每 15 秒发一条**真 data 事件** `{"type":"ping"}`（间隔可用 `VOICE_SSE_PING_MS` 覆盖，测试里当 120ms 用）。
2. 客户端记 `lastSseAt`，每 10 秒查一次：收到 45 秒没有任何消息、或 `readyState === 2`，就记 `sse/stale` / `sse/dead` 并重建 EventSource。
3. 重建走的是原来的 `connect()`（`readyState !== 2` 时直接返回，所以不会和浏览器的自动重试打架）。

回归：宿主新增 `sse pings as data`（起一条流，400ms 内必须收到 `"type":"ping"`）。

## 面板显示连接状态（已加）

标题栏「语音助手」右边一个小胶囊，四种状态：**连接中 / 已连接 / 重连中 / 已断开**。

- `EventSource.onopen` → 已连接；
- `onerror` → 重连中（`readyState === 2` 时直接「已断开」）；
- 看门狗判定 45 秒无消息时先写「重连中」，并把「N 秒没有消息」放进悬停提示，然后重建连接。

为什么非要有它：14:00 那次 SSE 半开，麦克风还在跑、语音照样进会话，但回答一条都没到面板——表现就是「说话有反应、播报一声不响」，只有翻 `client.log` 才能发现。这个指示器把这类故障变成一眼可见。

回归：`connection chip shows connected`（测试台 23/24；唯一失败的仍是既有的 `report speech produced audio`）。

## 语音指令扩到 11 条（本轮）

全部在本地正则里命中，不进模型、不花一轮对话：

| 说 | 做什么 |
| --- | --- |
| 停 / 别念了 / 闭嘴 / 安静 | 立刻掐断播报 |
| 再说一遍 | 重念上一段 |
| 慢一点 / 快一点 | 语速 ∓15% |
| 大点声 / 小点声 | 音量 ±20% |
| 下一个（会话） / 上一个（会话） | 在任务列表里前后切换，循环 |
| 切到第 N 个 | 直接切；N 支持阿拉伯数字，也支持「三」「十二」「二十」 |
| 关掉自动播报 / 打开自动播报 | 开关自动播报，并记住偏好 `dsh-voice-auto-report` |
| 清空 / 清屏 | 清掉面板里的气泡，不动会话 |
| 几个任务 | 念出「共 N 个会话，M 个正在运行」 |

实现：`matchVoiceCommand()` 里加正则（数字解析走 `commandNumber()`，支持一～十、十X、X十），`runVoiceCommand()` 里加分支，配 `sessionRows()` / `ensureSessions()` / `selectSessionByIndex()` / `stepSession()` / `clearBubbles()` / `setAutoReport()` 六个小工具。切会话直接复用任务行的 `click()`，所以选中高亮、提示文案、`state.sessionId` 与手动点击完全一致。

回归新增四条：`voice command closes auto report`、`voice command opens auto report`、`voice command reports task count`、`voice command clears the panel`（测试台 27/28）。

## 短段不再无条件放行（环境音筛选收紧）

宿主对 `<1.5 秒` 的音频是 fail-open（`pass: short || score >= threshold`），初衷是别把「嗯」「好」这种短回答误杀。但一段环境噪音同样满足「短」，于是短噪音会整段混进识别。

现在分段门禁改成一个纯函数 `keepPart(verdict)`：

| 情况 | 结果 |
| --- | --- |
| 没有判定 / 未建模 | 放行（fail-open 不变） |
| `pass === true` | 放行 |
| 长段且不通过 | 丢弃 |
| 短段且不通过，`score >= 0.25`（`SHORT_PART_MIN_SCORE`） | 放行 |
| 短段且不通过，`score < 0.25` | 丢弃 |

也就是说：**短回答照旧能进，但短噪声明明不像你就会被丢掉**。真正的筛选发生在送识别之前——不是先识别再判断文本。

回归：tests/split-suite.mjs 新增六条（短噪音丢弃、短近似保留、长段不匹配丢弃、本人段保留、无判定放行、未建模放行），13/13。

## 播报「一会儿有一会儿没有」（已修，两个根因）

用户反馈：面板里有文字气泡，但有时就是不念。查到两条互不相干的路径：

### 1. 队列排空的竞态会吞掉一句话

`drain()` 在 `pendingSpeech` 与 `readyAudio` 同时为空时跳出循环，`finally` 里调 `finishSpeech(gen)`；而 `finishSpeech` 第一件事就是 `pendingSpeech.length = 0`。如果新句子**恰好在排队列空了的同一个 tick 落地**，它刚被 push 进去就被清掉，于是这一句永远不念——概率取决于时序，表现就是「有时念有时不念」。

修法：`finishSpeech` 先看队列——只要 `pendingSpeech` 或 `readyAudio` 还有内容，就不清空、直接 `void prefetch(gen); void drain(gen)` 继续跑；真正空下来才复位状态。

### 2. 表格和代码被清洗成空串

`toSpeechText()` 会删掉 ``` 代码块，也会把整行 Markdown 表格（`^\s*\|.*\|\s*$`）替换成空格。一条以表格为主的回答清洗完就是空的，`speak()` 直接 `return` —— 面板有字、耳朵里什么都没有。

修法：清洗结果为空但原文超过 40 字时，念一句「这一条主要是表格或代码，看面板」，不再静默。

这两条合起来就能解释「一会儿有一会儿没有」：正文段落照念（表格那几轮静默），加上那个竞态偶尔吞掉尾句。测量方式仍是测试台 27/28（唯一红的是既有的 `report speech produced audio`：无头浏览器里 mock 音频播不完，`ended` 不触发）。

## 语音目标自动跟随当前会话（已加）

在 DSH 里切到哪个会话，语音助手就把说话目标切到哪个，不用再去面板里点。

两种信号，按优先级：

1. **URL**：`location.hash` / `location.pathname` 里出现 `session-<id>`（正则 `/session-[0-9a-zA-Z-]{8,}/`）——最准；
2. **窗口标题**：`document.title` 与任务列表里某行的标题**完全相等**（精确匹配，避免前缀误撞）。

实现细节：`followActiveSession()` 每 2 秒跑一次，并监听 `hashchange` / `popstate`；切换成功记 `auto-follow {source:'url'|'title', to}` 并提示「已跟随当前会话」。

**手动优先**：在任务列表里点一行会设 30 秒 `manualLockUntil`，这 30 秒内自动跟随不生效——否则你刚点完就被另一个信号拽回去。

回归：`voice target follows the active session`（把 `location.hash` 设成 `#session-…`，2.6 秒内 `state.sessionId` 必须跟上），测试台 28/29。

## 为什么刷新不生效（排查记录）

- 源码最后修改 15:31，而 `client.log` 最后一条仍是 14:11:21（还是测试台写的那条），你面板最后一次上报是 14:00:53 的 `mic/level`——**说明页面里跑的从来不是磁盘上这份 `client.js`**。
- 页面刷新（Ctrl+R / F5）在 DSH 桌面窗口里被吞掉，且插件的客户端包是启动时装配进网页的，刷新拿到的仍是同一份，所以刷新这个动作本身就无效。
- 结论：只有**完全重启 DSH 进程**才会重新装配插件客户端。

## 声纹整体偏低时不要误杀自己（已加）

重启后实测：`voiceprint/split {"parts":3,"kept":2,"dropped":1,"scores":[0.43,0.32,0.32]}` —— 三段分数全在 0.32–0.43，而建库时是 0.88–0.89。这时候按「低于 0.55 就是别人」去丢，会把本人说的话一起丢掉。

判据：换麦克风、离远了、房间回声变了都会这样，不是来了别人。

修法：新增 `mismatchDetected(scores)`——所有分段分数都低于 `MISMATCH_BEST_SCORE=0.5` 且至少两段时，判定为「环境不匹配」，整段照常送识别并提示「声纹和当前环境对不上（最高 0.43），这次照常识别；建议重新建模」，日志里 `voiceprint/split` 多一个 `mismatch:true`。

回归：split-suite 新增三条（全低=不匹配、有一段高分=不是、单段不判定），16/16。

## 播报里怎么区分不同任务（本轮）

问题：多个会话同时出结果时，播报只念正文，听不出是谁在说。

做法：每条播报前面加一个 **2–6 字的口头称呼**，形如「**语音助手这边：** …」「**APOLLO 这边：** …」。称呼不是直接念标题（太长、也太吵），而是从标题压出来的：

1. **模型优先**：新接口 `POST /voice/label {title}` 让模型把标题概括成 2–6 字的口头称呼，按标题缓存（`labelCache`，上限 120 条）；
2. **本地兜底**（模型不可用/超时）：去 `DSH` 前缀 → 按「与 / 和 / 的」切断 → 去掉 `BUG/排查/优化/修复/开发` 这类收尾词 → 优先取大写专有名词（`APOLLO`、`ORION`）→ 最多 8 字。

实测压缩结果：

- `DSH语音助手BUG排查与优化` → **语音助手**
- `整理对话并搭建 APOLLO 架构` → **APOLLO**
- `ORION 逆向开发 Super-agent 架构` → **ORION**
- `知识库搭建与上下文处理架构` → **知识库搭建**

客户端用 `speechPrefix` 传递：`report` 到达时置位，`speak()` 取下一条时一次性消费并清空，所以不会串到下一句、也不影响语音指令的播报。任务列表渲染时会顺手 `ensureLabel(title)` 预取，等你切过去时称呼已经在缓存里。

回归：宿主新增 `label strips generic words`、`label prefers the proper noun`、`label empty 400`，host-suite 28/28；split-suite 16/16。

## 合成缓存与延迟实测（本轮）

实测（宿主 `/voice/tts`，7 个字的句子）：**1842ms，11520 字节，engine=edge**。也就是首句出声的延迟基本被 Edge 的握手吃掉，跟句子长短关系不大——所以「流式合成」在这个链路上收益有限，缓存和预取才是有效手段。

新增：TTS 响应缓存 `ttsCache`（key = `voice|rate|text`，上限 120 条，满了整体清空）。命中时直接回放字节，`x-voice-cache: hit`，延迟≈0。要点播报、`再说一遍`、多个会话同样的收尾语都会命中。

回归：`tts cache hits on repeat`（同一句话第二次必须 `hit` 且字节数 >2000），host-suite **29/29**。

## 点名下达任务 + 生造词纠错（本轮）

两个诉求：**不用先在面板切任务，直接说任务名就能下达**；**专有名词常被识别歪，要能自己纠**。

### 1. 点名路由

`deliverTranscript` 先跑 `matchTaskMention(text)`：把话的开头与任务列表里的称呼逐个比对（称呼来自 `labelCache` 或本地压缩规则），命中且不是当前目标时：

- 自动切目标（`state.sessionId`）、高亮选中、设 30 秒手动锁；
- 记 `route/by-name {label}`、提示「已切到：APOLLO」；
- 把称呼从这句话里剥掉，剩下的正文才发给那个会话。

所以「APOLLO，帮我看看现在推进到哪了」= 切到 APOLLO 并发送「帮我看看现在推进到哪了」；只说「APOLLO」则只切换不发送。

### 2. 读音纠错（用户自定义）

识别器对专有名词/生造词很弱；纠错表**由用户自己在设置里填**——「纠错」一栏，每行一条 `错词=正词`（例如 `阿波罗=APOLLO`），存在 localStorage 的 `dsh-voice-terms`。默认是空的，不内置任何人的项目名。

`applyTermFixes()` 在进模型前按表做纯文本替换，不花一轮对话，也不依赖模型。

回归：split-suite 五条（解析 `错词=正词`、应用自定义规则、第二条规则、无规则原样返回），20/20。

### 3. 预取深度 1 → 2

`prefetch()` 原来只缓冲 1 段音频，播完一句才合成下一句；改成缓冲 2 段（`readyAudio.length < 2`）。Edge 单句 1.8 秒，多句回答的句间空档会明显变短。

## 即时应答音（本轮）

首句要等 Edge 1.8 秒，这段时间耳朵是空的。现在你一问，先回一句**缓存好的短应答**占住耳朵，真正的答案随后接上：

- 短语三条：`收到，我看看。` / `好，我看一下。` / `嗯，我查一下。`，随机取一条；
- 挂载时 `warmAcks()` 先把三条合成一遍，让它们进宿主 `ttsCache`——之后命中就是 0 毫秒，不会跟答案抢合成队列；
- 只在**语音对话**（`state.micOn`）时出，打字不发；
- 语音开关：「关掉应答 / 别应答」→ `ackOff`，「打开应答」→ `ackOn`，偏好存 `dsh-voice-ack`。

踩过的坑：短语表最初写成工厂里的 `var ACK_PHRASES`，而 `warmAcks()` 在挂载时就调用——`var` 提升后那一刻还是 `undefined`，`.length` 直接抛错，整个面板挂不上（测试台表现为 `apply error`）。现在改成 `state.ackPhrases`，声明在 `state` 里，挂载时一定已就绪。

回归：`voice question gets an acknowledgement`（测试里临时把 `micOn` 置真，提交一句后必须出现含「收到/我看一下/我查一下」的合成请求）。测试台首次 **30/30** 全绿。

## 合成改成可插拔（乐高化的第一步）

合成这一层从「写死的三级回退」改成**注册表 + 顺序表**：

- `TTS_PROVIDERS`：每个 provider 都是 `(text, voice, rate) => {audio, contentType, engine} | null`，现有三块——`edgeWorker`（常驻 python worker）、`edgeCli`（命令行 edge-tts）、`sapi`（Windows 慧慧）；
- `ttsOrder()`：顺序读 `VOICE_TTS_ORDER`（默认 `edgeWorker,edgeCli,sapi`），逗号分隔；
- `/voice/tts` 只按顺序试，谁先出音频用谁；全失败返回 503 并带上 `order`，方便一眼看出试过哪些。

换引擎/加引擎不用碰调用方：写一个函数塞进 `TTS_PROVIDERS`，把名字加进顺序即可。

回归：`tts order is pluggable`（把 `VOICE_TTS_ORDER` 改成 `sapi`，响应头 `x-voice-engine` 必须是 `sapi`），host-suite **30/30**。

## 合成失败不再整句丢掉（本轮）

`prefetch()` 原来合成失败一次就抛错，这一句直接没了——「播报漏念」里最难看的一种。

现在 `ttsBlob(text)` 做两级退让：

1. 同一句**重试一次**，记 `tts/retry`（带字数与错误）；
2. 还失败且原文超过 120 字，就**截短到 120 字再试一次**——短文本几乎不会再失败。

两句都失败才走原来的 `tts/failed` + 红字气泡。

回归：浏览器测试台 **30/30**（这一条没有专门的失败注入断言，靠的是全量不回归 + 代码路径极短；要严格覆盖需要给 mock 加一个「第一次返回 500」的开关，留作后续）。

## 「自检」：一句话把看不到的东西报出来（本轮）

我一直在盲飞——降噪到底生效没有、连接是几号状态、声纹离阈值多远，这些只有你那边的页面知道。现在说一句「**自检**」（或「体检 / 诊断」）：

- 客户端汇总：SSE 状态、麦克风开关、AudioContext 状态、`getSettings()` 里的 `noiseSuppression` / `echoCancellation`（这两项是浏览器实际给的，不是请求的）、音色/语速/播报模式；
- 拉宿主新接口 `GET /voice/diagnostics`：合成顺序、合成缓存条数、标签缓存条数、SSE 连接数、声纹阈值/样本数/就绪状态、摘要模型与上次错误、运行时长；
- 拼成一行放进气泡，**同时复制到剪贴板**，然后念一句「自检完成，明细在面板里」。

下次再有「没声音/不跟随/识别不准」，先说一句「自检」，把那行发我，就不用再猜了。

回归：宿主 `diagnostics reports host state`（host-suite **31/31**），浏览器测试台 **30/30**。

## 回声守卫：用实测电平自己抬门槛（本轮）

外放自听没法靠固定阈值解决——音量、房间、设备都在变。改成**自己量自己**：

- 播报期间（`state.speaking`）记录麦克风收到的最大电平 `echoPeak`；
- 播报结束（`finishSpeech`）或被「停」掐断（`stopSpeaking`）时调 `armEchoGuard()`：`echoFloor = max(echoPeak * 1.25, 0.010)`，守卫 3 秒，并记 `echo/guard {peak, floor}`；
- 帧处理里 `threshold = max(0.010, noiseFloor * 2.2)`，守卫窗口内再取 `max(threshold, echoFloor)`。

这样扬声器越响，播完那 3 秒的门限抬得越高，回声不会再开出一句假话；3 秒后自动落回原来的噪声地板模型，不影响正常收音。

回归：浏览器测试台 **30/30**（这一段由真实音频驱动，测试台里麦克风起不来，只能靠不回归 + 日志 `echo/guard` 在真机确认）。

## 会话跟随：改抓「点击」这个最可靠的信号（本轮）

原来只认两种信号——URL 里的 `session-<id>`，或 `document.title` 与任务行标题完全相等。DSH 页面上两者都不满足，所以 `auto-follow` 一条都没出现过。

新增两条：

1. **点击捕获**：`document` 上挂 capture 阶段的 click，从被点元素往上 8 层找 `data-session-id / data-session / data-id`，或 `href` 里的 `session-…`；命中就 `adoptSession(id, 'click')`。我们自己的面板在 shadow root 里，事件会被重定向到宿主元素，不会误触发。
2. **页面探针**：挂载时与每 60 秒上报一次 `page/probe {href, title, samples[]}`（samples 是页面上带 session id 的元素前 6 个）。即使点击信号也没命中，这条日志能告诉我 DSH 把会话 id 放在哪，照着改就行。

`followActiveSession()` 仍然每 2 秒跑（URL/标题兜底），三条信号都走同一个 `adoptSession()`，并受 30 秒手动锁约束。

回归：浏览器测试台 **30/30**（挂载与既有断言全过）。

## 会话跟随：真机验证通过（dom 路径）

`client.log` 实录：

```
12:52:42.378  auto-follow  {"source":"dom","to":"session-xxxxxxxx-…"}
12:52:42.776  sse/deltas   {"seen":20,"accepted":4,"lastSession":"session-xxxxxxxx-…"}
```

用户在 DSH 里切到「整理对话并搭建 APOLLO 架构」后**不到一秒**，面板目标就切到了该会话，随后回答流也被正确采纳（accepted 4）。

生效的是纯 DOM 这条路径：`refreshSessionIndex()` 每分钟把 `/voice/sessions` 建成 id→标题索引；`watchSessionSelection()` 用 MutationObserver 盯 `class` 变化（250ms 去抖）；`selectedRowId()` 读 `[class*="sessionRow"][class*="selected"]` 的文本；`matchSessionByText()` 用最长标题包含匹配定位会话。

之前三条信号（URL 里的 session-id、`document.title`、点击元素的 data 属性）在 `dsh-app://app/` 下全是空的——`page/probe` 实测 `{"href":"dsh-app://app/","title":"DS Bot","samples":[]}`，会话行只有类名 `wnFoaW_sessionRow`、选中态 `wnFoaW_selected`，没有任何 id 属性。

所以：**跟随已可用，无需再改**。剩下只要确认切回去也一样（切回本会话时同样应记一条 `auto-follow`）。

## 官方音色接入 + 音色试听 + 收起按钮修复（12-14）

### 1. 官方 DeepSeek 音色（stella / tide）接入
- 新增 `TTS_PROVIDERS.deepseek`：通过官方服务 `ctx.textToSpeech` 的 `snapshot()` / `resolve({text,voice})` / `synthesize(spec, signal)` 拿到 16 位单声道 PCM，经 `pcmToWav()` 加 WAV 头返回（content-type `audio/wav`，`x-voice-engine: deepseek`）。
- `ttsOrder()` 默认改成 `deepseek,edgeWorker,edgeCli,sapi`；非官方音色时 deepseek 秒返回 null，不影响原链路。
- `/voice/health` 新增 `tts.officialVoices`；客户端挂载时 `loadOfficialVoices()` 拉取并追加「官方·stella / 官方·tide」按钮。只有官方 read-aloud bundle 已启用且 DeepSeek 账号/API Key 就绪时才出现。
- 官方 TTS 服务仅在 `@deepseek-ai/dsh-read-aloud-bundle` 安装启用后才存在；未安装或额度不足时自动走下面的 Edge 降级映射，不影响使用。

### 2. 点音色即试听
- 新增 `previewVoice(voice)`：设置里点任意音色（含官方）立刻合成并播放「你好，我是语音助手，这是音色试听。」，走 `/voice/tts`，单独一个 AudioBufferSource，不打断播报队列。

### 3. 面板「收起」按钮没反应（已修）
- 根因：`btnClose` 只创建了按钮、没有绑定任何 onclick（`btnGear` / `orb` 都有，只漏了它）。
- 修法：`btnClose.onclick` 移除 `panel.open` 并关掉设置 sheet，提示「面板已收起」。

### 4. 顺手修复：voiceprint 数据搬家后 worker 读不到 profile
- `DATA_DIR` 现为 `~/.dsh/plugin-data/dsh-smart-voice`（不再在插件目录内），`voiceprint_worker.py` 仍按旧路径读 → `not-enrolled`。已改为读 `VOICE_ASSISTANT_DATA` 或同款 plugin-data 路径；`tests/host-suite.mjs` 的 sample 路径同步更新。

回归：host-suite **31/31**；浏览器测试台 **32/32**（新增 `voice switch plays a preview`、`collapse button hides the panel`）。
## 官方音色额度不足的降级映射（已加）

官方音色 stella/tide 只有 DeepSeek TTS 认识；额度不足时 `deepseek` provider 抛错返回 null，降级到 Edge 时 edge-tts 不认这两个名字也会失败，于是一路掉到 Windows SAPI 慧慧（Microsoft Huihui），音质断崖。

修法：`index.js` 加 `OFFICIAL_TO_EDGE = { stella: 'zh-CN-XiaoxiaoNeural', tide: 'zh-CN-YunxiNeural' }` 和 `edgeVoice(voice)`；`edgeWorker` / `edgeCli` 在调用 edge-tts 前先 `edgeVoice(voice)` 映射。所以额度不足时：stella → 晓晓、tide → 云希，仍是神经语音，不再掉到慧慧。sapi 仍是最后兜底（Windows 系统默认音色）。

回归：split-suite 23/23（新增三条：stella→晓晓、tide→云希、普通音色不变）；host-suite 31/31。要重启 DSH 生效。

## 干净安装的两个遗漏（已补）

用户在一台干净环境安装后回报两点，均已修复：

### 1. 声纹建模入口缺失 → 补「建模」按钮 + 后端端点

之前只存了 3 段样本（`voiceprint/sample` → `samples/sample-N.wav`），**没有任何地方把它们算成质心**，worker 的 `profile.json` 里 `centroid` 一直是空的——所以声纹校验永远 `not-enrolled`，界面上却写着「已录满 3 段，点「建模」」却没有这个按钮。

现在：

- `voiceprint_worker.py` 新增 `enroll` 请求：把 3 段样本分别 embed → 求平均 → 归一化成 192 维质心，写回 `profile.json`（`centroid` / `embeddingDim` / `sampleCount` / `enrolledAt`），并把内存里的 `centroid` 更新，返回每段与质心的相似度 `scores`。
- 宿主新增 `POST /voice/voiceprint/enroll`：样本不足 3 段返回 400 `need-3-samples`；成功返回 `{enrolled, dim, samples, scores, threshold}`。
- 客户端设置面板「样本」行加 **建模** 按钮；`voiceprintEnroll()` 调上面的端点，成功后状态显示「**已建模（N 段）**」，按钮变成「**重建模**」（未建模时是「建模」）；未建模时状态显示「已录 N 段（点「建模」生成声纹）」。
- `voiceprint/reset` 时会顺带 kill 掉 worker（它内存里还缓存着旧质心），下次校验会重新加载空 profile。

实测（本机 3 段样本）：`dim=192, scores=[0.8929, 0.8932, 0.8837]`，profile 落盘 `embeddingDim=192, sampleCount=3`。

### 2. 「输入：对话框」只填草稿、不自动发送 → 提示写清楚 + 修 README 自相矛盾

之前 README 三处说法互相打架（一处说「填进输入框并回车发送」，一处说「不会自动发送」）。实际行为是：**只填草稿，要你按回车**。

现在客户端提示改成：「已填入输入框（草稿），需要你按回车发送；想直接发就切「输入：直接问」」，并多弹一条气泡「文字已放进输入框，还没发送——按回车才会发出去」；README 三处统一为「只填草稿、不自动发送」，并说明想直接发用「输入：直接问」。

回归：host-suite **32/32**（新增 `enroll builds a 192-dim centroid`，无样本时走 `enroll without samples is refused`）；split-suite 23/23。

## 安装时检查官方语音输入 / SenseVoice 模型（已加）

用户反馈：安装包不会安装也不会提示下载 SenseVoice 模型——包内只有声纹模型 campplus.onnx，install.mjs 只装 Python 依赖。SenseVoice 属于官方「语音输入」Bundle，通常首次使用本地识别时才弹下载；云端可用时不会弹。

已补：

- `install.mjs` 末尾 `reportVoiceInput()`：读 profile 的 `dsh.profile.bundles` 是否含 `@deepseek-ai/dsh-experimental-voice-input-bundle`，并检查 `~/.dsh/speech-to-text/sensevoice/models/sensevoice-onnx/model.int8.onnx`（或 model.onnx）。三种输出：未启用 Bundle → 打 ⚠ 并指路「设置 → 插件 → 语音输入」启用；已启用但未找到模型 → 打 ℹ 说明「云端识别可用则不影响，想离线请到插件页下载本地模型」；都就绪 → 打 ✓。
- `/voice/health` 的 `asr` 字段扩成 `asrInfo()`：`{available, ready, provider, engine: 'local-sensevoice'|'cloud'|null, model: 本地模型 phase, cloudAvailable, localModelReady, providers[], hint}`；`/voice/diagnostics` 也带上 `asr`。
- 客户端启动时（`loadOfficialVoices` 拉 health 后）若 `asr.available` 为 false 或本地模型未就绪，弹一条气泡提示；「自检」气泡里也会显示「识别 本地 SenseVoice（模型 ready）/ 云端（provider）」及 hint。
- README「安装前提」补了 SenseVoice 模型缓存路径与安装时/启动时提示说明。

回归：host-suite **33/33**（新增 `health reports asr engine state`），split-suite 23/23。

## 0.2.4：worker 管道错误加固（修 DSH 被语音助手带崩）

现象：DSH 启动时报 `dsh: fatal uncaught exception: Error: write EOF`（errno -4095），host 退出码 1，桌面端随即重启。

根因：DSH 自带 runtime Python 更新后 `edge_tts` / `sherpa_onnx` 被清掉 → `tts_worker.py` / `voiceprint_worker.py` 一启动就 `ModuleNotFoundError` 退出 → 宿主随后向已断开的 `stdin` 写入大块数据（WAV base64）→ 产生异步 `EOF` 错误；Node 对没有监听器的 stream error 当作未捕获异常，直接干掉了整个 host 进程。

加固：
- `ensureTtsWorker()` / `ensureVoiceprintWorker()` 里给 `worker.stdin` 注册 `error` 监听（`tts/worker-stdin-failed` / `voiceprint/worker-write-failed`），断管时只把该次 pending 请求按 `write-failed` resolve，并把 worker 引用置空，下一次会自动重启 worker；
- 给 `worker` 本身加 `error` 监听；`exit` 时用 `failPendingWorker(...)` 一次性清空 pending；
- 所有 `stdin.write(...)` 都带写入回调，出错时只结束该次请求；
- 声纹 `enroll` 的写入也走同一套保护。

以后 DSH 更新 runtime Python 若再清掉 pip 包，重跑插件的 `install.mjs`（或对 runtime Python `pip install edge-tts sherpa-onnx numpy`）即可。


## 0.2.5：运行时 Python 依赖自检 + 自动补装

0.2.4 解决了 worker 断管把 DSH 带崩的问题；这一版解决根因——**DSH 更新 runtime Python 时可能清掉 pip 包**（此前 12-16 的更新就清掉了 edge_tts / sherpa_onnx），不再等用户手动重跑 install.mjs。

- 宿主 `apply()` 启动时后台探一次 `edge_tts` / `sherpa_onnx` / `numpy` 是否可 import（`importlib.util.find_spec`），结果记在内存并暴露在 `/voice/health` 的 `python` 字段与 `/voice/diagnostics`。
- 缺包时自动执行 `python -m pip install` 补装（可用 `VOICE_ASSISTANT_NO_PIP=1` 关闭），装完再探一次；日志记 `python/deps-missing` / `python/deps-installed` / `python/deps-install-failed`。
- 客户端启动拉 health 时若 `python.ok === false`，弹胶囊提示「Python 依赖缺失：…（正在自动安装…）」，自检口令里也显示 `Python 依赖 齐全 / 缺失 …`。

回归：host-suite **34/34**（新增 `health reports python deps state`）；split-suite 23/23。


## 0.2.6：适配 DSH 0.4.0-rc.1；engines.dsh 改成下不封顶

- DSH 升级到 **0.4.0-rc.1** 后，`engines.dsh: ^0.3.0-rc.2` 被判定为 `incompatible-version`，插件被拒绝启用。
- `package.json` 的 `engines.dsh` 改为 **`>=0.4.0-rc.1`**：DSH 兼容性判断用的是 `semver.satisfies(runtimeVersion, range, { includePrerelease: true })`（`@deepseek-ai/dsh-app-boot` 的 `evaluatePluginCompatibility`），开区间会放行 0.4.0-rc.2、0.4.0、0.5.0-rc.1、1.0.0 等后续版本，不用每次升级 DSH 都重新发一版适配。
- 已在 0.4.0-rc.1 上实测：bundle 重新启用后 `include:voice-assistant` 为 `active`，客户端挂载、SSE 连接、增量接收、`summarize/engine`（`deepseek-flash`）、`speak/queued` 均正常。
- 回归：host-suite **34/34**、split-suite **23/23**。
