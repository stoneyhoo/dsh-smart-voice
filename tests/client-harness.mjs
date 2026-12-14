import http from 'node:http'
import fs from 'node:fs'

const CLIENT = new URL('../client.js', import.meta.url).pathname.replace(/^\//, '')
const MP3 = new URL('./fixture.mp3', import.meta.url).pathname.replace(/^\//, '')
const streams = new Set()
const events = []

function broadcast(event) {
  const frame = `data: ${JSON.stringify(event)}\n\n`
  for (const res of streams) { try { res.write(frame) } catch {} }
}

const page = `<!doctype html><html lang='zh-CN'><head><meta charset='utf-8'><title>voice client harness</title>
<style>body{background:#111;color:#eee;font-family:system-ui;padding:24px}h1{font-size:16px}#log{margin-top:20px;font:12px ui-monospace}</style></head>
<body><h1>DSH 语音助手 · 客户端测试台</h1>
<button id='ask'>模拟提问（走 /voice/ask + SSE）</button>
<button id='report'>触发一次任务播报</button>
<button id='count'>统计任务块数量</button>
<button id='pick'>选中第二个会话</button>
<button id='cut'>打断播报</button>
<button id='strip'>测试 Markdown 清理</button>
<button id='toggle'>切换任务列表</button>
<button id='speak'>模拟说话</button>
<button id='selftest'>跑全部前端测试</button>
<button id='repeat'>语音指令:再说一遍</button>
<div id='composer' contenteditable='true' style='width:620px;height:44px;border:1px solid #444;padding:8px;margin-top:18px;border-radius:6px;color:#ddd'></div>
<div id='sent' style='margin-top:8px;color:#8f8'></div>
<div id='log'></div>
<script>
window.__DSH_BOOT__ = { modules: [{ id: 'dsh-smart-voice' }] }
window.__ModuleLoader__ = { load: function (def) {
  var plugin = def.factory(function (name) { return window[name] })
  window.__plugin = plugin
  var ctx = { effect: function (fn) { return fn() } }
  try { plugin.apply(ctx) } catch (e) { document.getElementById('log').textContent += 'apply error: ' + e + ' | ' }
} }
document.getElementById('ask').onclick = async function () {
  var hook = window.__voiceAssistantTest
  document.getElementById('log').textContent = hook ? 'hook ok' : 'hook missing'
  if (hook) await hook.ask('帮我看看今天的任务进度')
}
document.getElementById('count').onclick = function () {
  var root = document.getElementById('dsh-smart-voice-root')
  var shadow = root && root.shadowRoot
  var rows = shadow ? shadow.querySelectorAll('.row') : []
  var blocks = 0
  for (var i = 0; i < rows.length; i += 1) {
    var who = rows[i].querySelector('.who')
    if (who && who.textContent === '任务' && rows[i].getClientRects().length > 0) blocks += 1
  }
  document.getElementById('log').textContent = '任务块数量=' + blocks + ' 行数=' + (shadow ? shadow.querySelectorAll('.item').length : 0) + ' 选中=' + (shadow ? shadow.querySelectorAll('.item.sel').length : 0)
}
document.getElementById('pick').onclick = function () {
  var root = document.getElementById('dsh-smart-voice-root')
  var shadow = root && root.shadowRoot
  var rows = shadow ? shadow.querySelectorAll('.item') : []
  if (rows.length > 1) rows[1].click()
  document.getElementById('log').textContent = '已点击第 2 行'
}
document.getElementById('composer').addEventListener('keydown', function (e) {
  if (e.key === 'Enter') {
    e.preventDefault()
    document.getElementById('sent').textContent = 'ENTER:' + this.textContent
    this.textContent = ''
  }
})
document.getElementById('speak').onclick = function () {
  window.__voiceAssistantTest.submit('帮我继续这个任务')
  document.getElementById('log').textContent = '已模拟一句话'
}
document.getElementById('selftest').onclick = async function () {
  var out = document.getElementById('log')
  var lines = [], pass = 0, fail = 0
  function ok(name, cond, extra) { if (cond) { pass += 1; lines.push('PASS ' + name) } else { fail += 1; lines.push('FAIL ' + name + ' :: ' + (extra || '')) } }
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms) }) }
  var shadow = function () { var root = document.getElementById('dsh-smart-voice-root'); return root && root.shadowRoot }
  var hook = window.__voiceAssistantTest
  var events = async function () { return (await (await fetch('/mock/events')).json()) }
  var countKind = function (list, kind) { return list.filter(function (row) { return row[kind] !== undefined }).length }
  out.textContent = 'running...'
  try {
    ok('mounted', !!shadow() && !!shadow().querySelector('.orb'))
    shadow().querySelector('.orb').click(); await sleep(120)
    ok('panel opens', shadow().querySelector('.panel').classList.contains('open'))
    var followId = 'session-12345678-aaaa-bbbb-cccc-dddddddddddd'
    location.hash = '#' + followId
    await sleep(2600)
    ok('voice target follows the active session', hook.state.sessionId === followId, String(hook.state.sessionId))
    location.hash = ''
    var connChip = shadow().querySelector('.conn')
    ok('connection chip shows connected', !!connChip && connChip.textContent === '已连接', connChip ? connChip.textContent : 'no chip')
    var headButtons = Array.prototype.slice.call(shadow().querySelectorAll('.head .btn'))
    var taskButton = headButtons.filter(function (b) { return b.textContent === '任务' })[0]
    taskButton.click(); await sleep(300)
    taskButton.click(); await sleep(200)
    taskButton.click(); await sleep(400)
    var rows = shadow().querySelectorAll('.row')
    var blocks = 0
    for (var i = 0; i < rows.length; i += 1) {
      var who = rows[i].querySelector('.who')
      if (who && who.textContent === '任务' && rows[i].getClientRects().length > 0) blocks += 1
    }
    ok('task block is a toggle', blocks === 1, 'blocks=' + blocks)
    var items = shadow().querySelectorAll('.item')
    ok('task rows rendered', items.length === 3, 'rows=' + items.length)
    if (items[1]) items[1].click()
    await sleep(120)
    ok('task selection highlights', shadow().querySelectorAll('.item.sel').length === 1)
    var btnRow = shadow().querySelector('.btnrow')
    var buttons = Array.prototype.slice.call(btnRow.querySelectorAll('.btn'))
    var modeBefore = hook.state.broadcastMode
    buttons[1].click(); await sleep(80)
    ok('broadcast mode toggles', hook.state.broadcastMode !== modeBefore, modeBefore + ' -> ' + hook.state.broadcastMode)
    var inputBefore = hook.state.inputMode
    buttons[2].click(); await sleep(80)
    ok('input mode toggles', hook.state.inputMode !== inputBefore, inputBefore + ' -> ' + hook.state.inputMode)
    if (hook.state.inputMode !== 'direct') { buttons[2].click(); await sleep(80) }
    var before = await events()
    await hook.submit('直问自检一句'); await sleep(900)
    var afterAsk = await events()
    ok('direct ask hits /voice/ask', countKind(afterAsk, 'ask') > countKind(before, 'ask'), 'ask=' + countKind(afterAsk, 'ask'))
    buttons[2].click(); await sleep(80)
    var composer = document.getElementById('composer')
    document.getElementById('sent').textContent = ''
    var beforeComposer = await events()
    await hook.submit('对话框自检一句'); await sleep(600)
    ok('composer receives text', /对话框自检一句/.test(document.getElementById('composer').textContent || ''), document.getElementById('composer').textContent)
    ok('composer path skips /voice/ask', countKind(await events(), 'ask') === countKind(beforeComposer, 'ask'))
    var beforeCmd = await events()
    await hook.submit('停'); await sleep(400)
    ok('voice command 停 does not ask', countKind(await events(), 'ask') === countKind(beforeCmd, 'ask'))
    var beforeRepeat = countKind(await events(), 'tts')
    await hook.submit('再说一遍'); await sleep(1500)
    ok('voice command 再说一遍 replays', countKind(await events(), 'tts') > beforeRepeat)
    var beforeAck = countKind(await events(), 'tts')
    var micWas = hook.state.micOn
    hook.state.micOn = true
    await hook.submit('帮我看看今天的任务进度'); await sleep(900)
    hook.state.micOn = micWas
    var ackEvents = (await events()).filter(function (row) { return row.tts !== undefined })
    var ackText = String((ackEvents[ackEvents.length - 1] || {}).tts || '')
    ok('voice question gets an acknowledgement', ackEvents.length > beforeAck && /收到|我看一下|我查一下/.test(ackText), ackText)
    var autoBefore = hook.state.autoReport
    await hook.submit('关掉自动播报'); await sleep(200)
    ok('voice command closes auto report', hook.state.autoReport === false)
    await hook.submit('打开自动播报'); await sleep(200)
    ok('voice command opens auto report', hook.state.autoReport === true)
    hook.state.autoReport = autoBefore
    var beforeCount = countKind(await events(), 'tts')
    await hook.submit('现在有几个任务'); await sleep(600)
    var countEvents = (await events()).filter(function (row) { return row.tts !== undefined })
    ok('voice command reports task count', countEvents.length > beforeCount && /个会话/.test(String(countEvents[countEvents.length - 1].tts || '')), String((countEvents[countEvents.length - 1] || {}).tts || ''))
    await hook.submit('清空'); await sleep(200)
    ok('voice command clears the panel', (shadow().querySelectorAll('.row').length === 0))
    if (hook.state.inputMode !== 'composer') { buttons[2].click(); await sleep(80) }
    var beforeIdle = countKind(await events(), 'tts')
    await fetch('/mock/deltas-only')
    await sleep(3600)
    ok('idle fallback speaks without a report', countKind(await events(), 'tts') > beforeIdle)
    if (hook.state.broadcastMode !== 'summary') { buttons[1].click(); await sleep(80) }
    var beforeReport = countKind(await events(), 'tts')
    await fetch('/mock/report')
    await sleep(2200)
    var reportEvents = (await events()).filter(function (row) { return row.tts !== undefined })
    var lastReport = reportEvents[reportEvents.length - 1] || {}
    ok('report speech omits task name', String(lastReport.tts || '').length > 0 && String(lastReport.tts || '').indexOf('语音助手联调') === -1, lastReport.tts)
    ok('report speech produced audio', reportEvents.length > beforeReport)
    // footer and settings must agree on the endpoint setting
    var beforeEndpoint = hook.state.endpointMs
    buttons[3].click(); await sleep(120)
    var afterEndpoint = hook.state.endpointMs
    ok('endpoint button cycles', afterEndpoint !== beforeEndpoint, beforeEndpoint + ' -> ' + afterEndpoint)
    var primaries = Array.prototype.slice.call(shadow().querySelectorAll('.sheet .btn.primary'))
      .map(function (b) { return b.getAttribute('data-value') })
    ok('endpoint syncs into settings', primaries.indexOf(String(afterEndpoint)) >= 0, primaries.join(','))
    var gear = headButtons.filter(function (b) { return b.textContent === '设置' })[0]
    gear.click(); await sleep(200)
    var sheetOpen = !!shadow().querySelector('.sheet.open')
    ok('settings sheet opens', sheetOpen)
    var voiceButtons = Array.prototype.slice.call(shadow().querySelectorAll('.sheet .btn[data-value]'))
    var yunxi = voiceButtons.filter(function (b) { return b.getAttribute('data-value') === 'zh-CN-YunxiNeural' })[0]
    if (yunxi) { yunxi.click(); await sleep(120) }
    ok('settings voice applied', hook.state.voice === 'zh-CN-YunxiNeural', hook.state.voice)
    await sleep(300)
    var previewSeen = (await events()).some(function (row) { return row.tts && /音色试听/.test(String(row.tts)) })
    ok('voice switch plays a preview', previewSeen)
    ok('voice options visible', voiceButtons.length >= 4, String(voiceButtons.length))
    var done = Array.prototype.slice.call(shadow().querySelectorAll('.sheet .btn')).filter(function (b) { return b.textContent === '完成' })[0]
    if (done) done.click()
    await sleep(150)
    ok('settings sheet closes', !shadow().querySelector('.sheet.open'))
    if (!shadow().querySelector('.panel.open')) shadow().querySelector('.orb').click()
    await sleep(120)
    var collapseBtn = Array.prototype.slice.call(shadow().querySelectorAll('.head .btn')).filter(function (b) { return b.textContent === '收起' })[0]
    if (collapseBtn) collapseBtn.click()
    await sleep(150)
    ok('collapse button hides the panel', !shadow().querySelector('.panel.open'), 'panel still open')
    buttons[4].click(); await sleep(120)
    ok('stop clears playback', hook.state.speaking === false)
    buttons[0].click(); await sleep(1600)
    ok('mic failure is reported in UI', shadow().querySelectorAll('.bubble.err').length > 0)
  } catch (error) {
    fail += 1; lines.push('FAIL runner :: ' + error)
  }
  out.textContent = lines.join(' | ') + ' | SUMMARY pass=' + pass + ' fail=' + fail
  fetch('/mock/selftest', { method: 'POST', body: JSON.stringify({ lines: lines, pass: pass, fail: fail }) }).catch(function () {})
}
document.getElementById('repeat').onclick = function () {
  window.__voiceAssistantTest.submit('再说一遍')
  document.getElementById('log').textContent = '已发指令 再说一遍'
}
document.getElementById('toggle').onclick = function () {
  window.__voiceAssistantTest.toggleTasks()
  document.getElementById('log').textContent = '已切换'
}
document.getElementById('strip').onclick = function () {
  var sample = [
    '## 任务进度',
    '',
    '**当前有 2 个会话**：',
    '',
    '- 会话 A：正在跑 pnpm build',
    '- 会话 B：已空闲',
    '',
    '> 参考 [文档](https://example.com)',
    '',
    'console.log(1)',
    '',
    '| 项目 | 状态 |',
    '| --- | --- |',
    '| A | 运行 |',
    '',
    '---',
    '完成。',
  ].join(String.fromCharCode(10))
  var hook = window.__voiceAssistantTest
  document.getElementById('log').textContent = hook ? hook.speechText(sample) : 'hook missing'
}
document.getElementById('cut').onclick = function () {
  window.__voiceAssistantTest.stop()
  document.getElementById('log').textContent = '已打断'
}
document.getElementById('report').onclick = function () {
  fetch('/mock/report').then(function () { return null })
}
</script><script src='/client.js'></script></body></html>`

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://local')
  if (url.pathname === '/') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(page); return }
  if (url.pathname === '/client.js') { res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' }); res.end(fs.readFileSync(CLIENT)); return }
  if (url.pathname === '/voice/health') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ok: true, tts: { voice: 'zh-CN-XiaoxiaoNeural' }, asr: { available: true, ready: true } })); return }
  if (url.pathname === '/voice/sessions') {
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ active: 'sess-1', items: [
      { id: 'session-8f31a2c4b7d9', title: '语音助手联调：把宿主路由、标题回源与播报摘要全部接起来', status: 'idle', preview: '已确认宿主路由全部返回 200', updatedAt: Date.now() },
      { id: 'session-2c9d4e11aa07', title: null, status: 'running', preview: '正在把会话标题接到任务列表里', updatedAt: Date.now() - 5000 },
      { id: 'session-77aa01bd3c50', title: '第三个任务：整理语音输入的说明并同步到 README', status: 'idle', preview: '文档已更新', updatedAt: Date.now() - 9000 },
    ] }))
    return
  }
  if (url.pathname === '/voice/stream') {
    res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', connection: 'keep-alive' })
    res.write(`data: ${JSON.stringify({ type: 'hello' })}\n\n`)
    streams.add(res)
    req.on('close', () => streams.delete(res))
    return
  }
  if (url.pathname === '/voice/tts') {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
    events.push({ tts: body.text })
    const audio = fs.readFileSync(MP3)
    res.writeHead(200, { 'content-type': 'audio/mpeg', 'content-length': audio.length })
    res.end(audio)
    return
  }
  if (url.pathname === '/voice/asr') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ text: '这是模拟识别的一句话' })); return }
  if (url.pathname === '/voice/ask') {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
    events.push({ ask: body })
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ sessionId: 'sess-1', title: '语音助手联调' }))
    setTimeout(() => {
      broadcast({ type: 'delta', sessionId: 'sess-1', text: '我先看一遍' })
      broadcast({ type: 'delta', sessionId: 'sess-1', text: '当前的任务状态。' })
      broadcast({ type: 'delta', sessionId: 'sess-1', text: '两个会话里，一个在跑' })
      setTimeout(() => broadcast({ type: 'report', sessionId: 'sess-1', title: '语音助手联调', text: '我先看一遍当前的任务状态。两个会话里，一个在跑' }), 1200)
    }, 250)
    return
  }
  if (url.pathname === '/mock/deltas-only') {
    broadcast({ type: 'delta', sessionId: 'sess-1', text: '只有回答没有结束信号。' })
    broadcast({ type: 'delta', sessionId: 'sess-1', text: '这一轮也不会有 report。' })
    res.writeHead(200, { 'content-type': 'application/json' }); res.end('{}'); return
  }
  if (url.pathname === '/mock/report') {
    broadcast({ type: 'report', sessionId: 'sess-2', title: 'DSH 语音能力调查', text: '任务完成：已确认 DSH 没有自动语音对话。' })
    res.writeHead(200, { 'content-type': 'application/json' }); res.end('{}'); return
  }
  if (url.pathname === '/voice/summarize') {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
    events.push({ summarize: String(body.text || '').slice(0, 20) })
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ summary: '【摘要】' + String(body.text || '').slice(0, 24) }))
    return
  }
  if (url.pathname === '/voice/client-log') {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    events.push({ clientLog: JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') })
    res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"ok":true}'); return
  }
  if (url.pathname === '/mock/selftest') {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    globalThis.__selftest = Buffer.concat(chunks).toString('utf8')
    res.writeHead(200); res.end('ok'); return
  }
  if (url.pathname === '/mock/selftest-result') {
    res.writeHead(200, { 'content-type': 'application/json' }); res.end(globalThis.__selftest || '{"lines":[],"pass":0,"fail":0}'); return
  }
  if (url.pathname === '/mock/events') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(events)); return }
  res.writeHead(404); res.end('nope')
})
server.listen(14391, '127.0.0.1', () => console.log('harness on 14391'))