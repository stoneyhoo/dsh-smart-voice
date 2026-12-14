# 测试

三套回归，全部通过后才算改完。

## 1. 宿主路由（无需 DSH）

```bash
node tests/host-suite.mjs
```

用假 ctx + 真实 http.Server 起一遍 `/voice` 全部路由，逐项断言：health、sessions（四种标题来源）、ask（默认目标 / 过期 id 回落 / 空文本 400 / followup 结构）、asr（成功 / 空音频 400）、tts（真实 Edge 合成 / 空文本 400 / 超长 400）、summarize（结论优先 / 短文本原样）、client-log、404、畸形 JSON 400、SSE delta+report。

## 2. 声纹分句（纯函数，无需浏览器）

```bash
node tests/split-suite.mjs
```

直接从 `client.js` 里切出 `splitUtterance` / `mergeFrames` / `frameRms` 来测（不另写一份实现）：长停顿切开、短停顿不切、过短碎段并回、`mergeFrames` 拼接、静音 RMS 为 0。

## 3. 前端交互（需要浏览器）

```bash
node tests/client-harness.mjs      # 起在 http://127.0.0.1:14391
```

浏览器打开后点页面上的「跑全部前端测试」，结果也可以直接取 `curl http://127.0.0.1:14391/mock/selftest-result`。

覆盖：挂载、面板开关、任务块开关（连点只留一个）、任务行与选中态、播报/输入模式切换、直接问命中 `/voice/ask`、对话框注入并回车且不重复提问、语音指令（停 / 再说一遍）、播报不念任务名、要点播报有音频、设置面板（打开 / 改音色 / 关闭）、停止清空播放、麦克风失败在界面可见并上报。

## 边界

这两套用**假 ctx 与 mock 后端**，验证的是路由契约与交互逻辑；真实麦克风设备、真实会话投递、声音质量仍要在 DSH 窗口里人工验一次。