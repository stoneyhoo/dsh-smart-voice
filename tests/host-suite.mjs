import http from 'node:http'
import { apply } from '../index.js'

let pass = 0, fail = 0
function check(name, ok, extra = '') {
  if (ok) { pass += 1; console.log('PASS', name) } else { fail += 1; console.log('FAIL', name, extra) }
}

const listeners = {}
const agents = new Map()
const seen = []
const ctx = {
  webServer: { register(row) { ctx.__route = row; return () => {} } },
  agents: {
    list: () => [...agents.values()],
    get: (id) => agents.get(id),
  },
  on(name, fn) { (listeners[name] ??= []).push(fn) },
  effect(fn) { return fn() },
  get(name) {
    if (name === 'agents') return ctx.agents
    if (name === 'sessionQuery') return {
      readTitle: async (id) => (id === 's2' ? { title: '日志标题：迁移复盘' } : undefined),
      readSession: async (id) => (id === 's3'
        ? { events: [{ type: 'assistant/message', data: { message: { content: [{ type: 'text', text: '我先扫一遍插件清单再比对版本号' }] } } }] }
        : { events: [] }),
    }
    if (name === 'speechController') return {
      catalog: () => ({ ready: true, providerId: 'sensevoice' }),
      transcribe: async (request) => ({ text: '识别结果:' + String(request.audioBase64).slice(0, 6) }),
    }
    return undefined
  },
}
function emit(name, payload) { for (const fn of listeners[name] ?? []) fn(payload) }
apply(ctx)

const server = http.createServer((req, res) => ctx.__route.handler(req, res))
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const base = `http://127.0.0.1:${server.address().port}`
const post = async (path, body, raw) => {
  const response = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: raw ?? JSON.stringify(body) })
  const type = response.headers.get('content-type') || ''
  const value = type.includes('json') ? await response.json() : Buffer.from(await response.arrayBuffer())
  return { status: response.status, value, type }
}

let h = await fetch(base + '/voice/health').then((r) => r.json())
check('health ok', h.ok === true && h.asr.available === true, JSON.stringify(h.asr))
check('health reports asr engine state', h.asr && typeof h.asr.engine !== 'undefined' && typeof h.asr.hint !== 'undefined', JSON.stringify(h.asr).slice(0, 120))
check('health reports python deps state', h.python && Array.isArray(h.python.missing) && (h.python.ok === null || typeof h.python.ok === 'boolean'), JSON.stringify(h.python).slice(0, 120))

agents.set('s1', { sessionId: 's1', title: '会话一', followup: (m) => seen.push({ id: 's1', m }) })
agents.set('s2', { sessionId: 's2', followup: (m) => seen.push({ id: 's2', m }) })
agents.set('s3', { sessionId: 's3', followup: (m) => seen.push({ id: 's3', m }) })
emit('agent/created', { agent: agents.get('s1') })
emit('session/title', { sessionId: 's1', title: '标题：语音联调' })

let s = await fetch(base + '/voice/sessions').then((r) => r.json())
const byId = Object.fromEntries(s.items.map((i) => [i.id, i]))
check('sessions titles', byId.s1?.title === '标题：语音联调' && byId.s2?.title === '日志标题：迁移复盘' && /插件清单/.test(byId.s3?.title || ''), JSON.stringify(s.items.map((i) => i.title)))

let a = await post('/voice/ask', { text: '看看进度' })
check('ask default target', a.status === 200 && a.value.sessionId === 's1', JSON.stringify(a.value))
let a2 = await post('/voice/ask', { text: '过期会话', sessionId: 'session-dead' })
check('ask stale falls back', a2.status === 200 && a2.value.fellBack === true && a2.value.sessionId === 's1', JSON.stringify(a2.value))
let a3 = await post('/voice/ask', {})
check('ask empty text 400', a3.status === 400 && a3.value.error === 'empty-text', JSON.stringify(a3.value))
check('followup shape', seen.length >= 2 && seen[0].m.role === 'user' && seen[0].m.content[0].type === 'text', JSON.stringify(seen[0]?.m?.content))

let r = await post('/voice/asr', { wavBase64: 'UklGRiQAAABXQVZF' })
check('asr ok', r.status === 200 && /识别结果/.test(r.value.text), JSON.stringify(r.value))
let r2 = await post('/voice/asr', {})
check('asr empty 400', r2.status === 400, JSON.stringify(r2.value))

let t = await post('/voice/tts', { text: '宿主自检，一二三。' })
check('tts edge audio', t.status === 200 && t.type.includes('audio') && t.value.length > 2000, `${t.status} ${t.type} ${t.value.length}`)
let t2 = await post('/voice/tts', { text: '' })
check('tts empty 400', t2.status === 400, JSON.stringify(t2.value))
let t3 = await post('/voice/tts', { text: 'a'.repeat(1300) })
check('tts too long 400', t3.status === 400 && t3.value.error === 'text-too-long', JSON.stringify(t3.value))

// 同一句话第二次必须走缓存（Edge 每句要 1.5–1.8 秒，重复播报不该再等）
await fetch(base + '/voice/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: '缓存自检一句。' }) })
const cachedRes = await fetch(base + '/voice/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: '缓存自检一句。' }) })
const cachedBuf = Buffer.from(await cachedRes.arrayBuffer())
check('tts cache hits on repeat', cachedRes.headers.get('x-voice-cache') === 'hit' && cachedBuf.length > 2000, `${cachedRes.headers.get('x-voice-cache')} ${cachedBuf.length}`)

// 合成顺序是可插拔的：把顺序换成 sapi，就必须由 SAPI 出声
process.env.VOICE_TTS_ORDER = 'sapi'
const sapiRes = await fetch(base + '/voice/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: '可插拔顺序自检。' }) })
const sapiBuf = Buffer.from(await sapiRes.arrayBuffer())
delete process.env.VOICE_TTS_ORDER
check('tts order is pluggable', sapiRes.status === 200 && sapiRes.headers.get('x-voice-engine') === 'sapi' && sapiBuf.length > 1000, `${sapiRes.status} ${sapiRes.headers.get('x-voice-engine')} ${sapiBuf.length}`)

const longText = '第一步读日志。第二步比对配置。第三个会话在整理文档。结论：三个会话都已完成，唯一需要关注的是迁移时的锁等待问题，建议把迁移放到低峰期执行。'
let sm = await post('/voice/summarize', { text: longText, limit: 60 })
check('summarize conclusion first', sm.status === 200 && (sm.value.summary || '').startsWith('结论：') && sm.value.summary.length <= 80, JSON.stringify(sm.value))
let sm2 = await post('/voice/summarize', { text: '很短。' })
check('summarize short passthrough', sm2.value.summary === '很短。', JSON.stringify(sm2.value))

// 模型回空的两次重试路径：第一轮只发非正文块，第二轮给出正文
const realGet = ctx.get
let llmCalls = 0
let llmMode = 'empty-first'
const fakeLlm = {
  listProviders: () => [{ id: 'deepseek' }],
  listModels: async () => [{ id: 'deepseek-flash' }],
  async *stream() {
    llmCalls += 1
    if (llmMode === 'always-empty' || llmCalls === 1) { yield { type: 'message-start' }; yield { type: 'message-stop' }; return }
    yield { type: 'text-delta', text: '结论：三个会话都跑完了，只有迁移锁等待要留意。' }
  },
}
ctx.get = (name) => (name === 'llm' ? fakeLlm : realGet(name))
let sm3 = await post('/voice/summarize', { text: '重试路径专用文本：日志与配置都看过了，迁移之后一切正常。', limit: 60 })
check('summarize retries empty reply', sm3.value.engine === 'llm' && llmCalls === 2, JSON.stringify({ ...sm3.value, llmCalls }))
llmMode = 'always-empty'
let sm4 = await post('/voice/summarize', { text: '一直回空的文本：只会给出非正文块。', limit: 60 })
check('summarize reports empty reason', sm4.value.engine === 'extractive' && /^model-returned-empty/.test(sm4.value.reason || ''), JSON.stringify(sm4.value))

// 播报里的任务称呼：专有名词优先，其次去掉 BUG/排查 这类收尾词
let lb1 = await post('/voice/label', { title: 'DSH语音助手BUG排查与优化' })
check('label strips generic words', lb1.status === 200 && lb1.value.label === '语音助手', JSON.stringify(lb1.value))
let lb2 = await post('/voice/label', { title: '整理对话并搭建 APOLLO 架构' })
check('label prefers the proper noun', lb2.status === 200 && lb2.value.label === 'APOLLO', JSON.stringify(lb2.value))
let lb3 = await post('/voice/label', {})
check('label empty 400', lb3.status === 400, JSON.stringify(lb3.value))

// 自检：宿主把合成顺序、缓存、声纹状态一次报出来
const tm = await fetch(base + '/voice/terms').then((rr) => rr.json())
check('terms endpoint returns an array', Array.isArray(tm.terms), JSON.stringify(tm).slice(0, 80))

const dx = await fetch(base + '/voice/diagnostics').then((rr) => rr.json())
check('diagnostics reports host state', Array.isArray(dx.ttsOrder) && dx.ttsOrder.length > 0 && dx.voiceprint && typeof dx.voiceprint.threshold === 'number', JSON.stringify(dx).slice(0, 160))

// 声纹建模：本机已录满 3 段时，enroll 必须返回 192 维质心与相似度；样本不足则由 400 拒绝（见 README 说明）
const vpList = await fetch(base + '/voice/voiceprint').then((rr) => rr.json())
if (vpList.samples >= 3) {
  let en0 = await post('/voice/voiceprint/enroll', {})
  check('enroll builds a 192-dim centroid', en0.status === 200 && en0.value.enrolled === true && en0.value.dim === 192 && en0.value.samples >= 3, JSON.stringify(en0.value).slice(0, 160))
} else {
  let en0 = await post('/voice/voiceprint/enroll', {})
  check('enroll without samples is refused', en0.status === 400 && en0.value.error === 'need-3-samples', JSON.stringify(en0.value))
}

let cl = await post('/voice/client-log', { stage: 'selftest', detail: { a: 1 } })
h = await fetch(base + '/voice/health').then((rr) => rr.json())
check('client-log recorded', cl.status === 200 && h.client?.stage === 'selftest' && JSON.stringify(h.client?.detail) === '{"a":1}', JSON.stringify(h.client))

let nf = await fetch(base + '/voice/nope')
check('unknown route 404', nf.status === 404)
let bad = await post('/voice/ask', null, '{oops')
check('malformed json 400', bad.status === 400 && bad.value.error === 'invalid-json', JSON.stringify(bad.value))

const events = []
const controller = new AbortController()
const sse = await fetch(base + '/voice/stream', { signal: controller.signal })
const reader = sse.body.getReader()
const decoder = new TextDecoder()
const pump = (async () => { for (;;) { const { value, done } = await reader.read(); if (done) break; events.push(decoder.decode(value, { stream: true })) } })()
await new Promise((rr) => setTimeout(rr, 150))
emit('agent/status', { agent: agents.get('s1'), status: 'running' })
emit('agent/assistant-stream', { agent: agents.get('s1'), frame: { type: 'chunk', chunk: { type: 'text-delta', text: '第一段。' } } })
emit('agent/status', { agent: agents.get('s1'), status: 'idle' })
await new Promise((rr) => setTimeout(rr, 300))
controller.abort(); await pump.catch(() => {})
const joined = events.join('')
check('sse delta+report', joined.includes('"type":"delta"') && joined.includes('"type":"report"'))

// 半开连接只有真 data 事件才能被前端看见：<ping> 必须是 data 而不是 SSE 注释
process.env.VOICE_SSE_PING_MS = '120'
const pingChunks = []
const pingController = new AbortController()
const pingStream = await fetch(base + '/voice/stream', { signal: pingController.signal })
const pingReader = pingStream.body.getReader()
const pingDecoder = new TextDecoder()
const pingPump = (async () => { for (;;) { const { value, done } = await pingReader.read(); if (done) break; pingChunks.push(pingDecoder.decode(value, { stream: true })) } })()
await new Promise((rr) => setTimeout(rr, 400))
pingController.abort(); await pingPump.catch(() => {})
delete process.env.VOICE_SSE_PING_MS
check('sse pings as data', pingChunks.join('').includes('"type":"ping"'), pingChunks.join('').slice(0, 120))

// voiceprint verification against the enrolled centroid (spawns the python worker)
const fs = await import('node:fs')
const os = await import('node:os')
const pathMod = await import('node:path')
const dataDir = process.env.VOICE_ASSISTANT_DATA || pathMod.join(os.homedir(), '.dsh', 'plugin-data', 'dsh-smart-voice')
const minePath = pathMod.join(dataDir, 'voiceprint', 'samples', 'sample-1.wav')
const mineB64 = fs.existsSync(minePath) ? fs.readFileSync(minePath).toString('base64') : null
const otherPath = process.env.VOICE_ASSISTANT_OTHER_SAMPLE || ''
const otherB64 = otherPath && fs.existsSync(otherPath) ? fs.readFileSync(otherPath).toString('base64') : null
if (mineB64) {
  const mine = await post('/voice/voiceprint/verify', { wavBase64: mineB64 })
  check('voiceprint accepts owner', mine.status === 200 && mine.value.pass === true && mine.value.score > 0.7, JSON.stringify(mine.value))
  if (otherB64) {
    const other = await post('/voice/voiceprint/verify', { wavBase64: otherB64 })
    check('voiceprint rejects another voice', other.status === 200 && other.value.pass === false, JSON.stringify(other.value))
  }
} else {
  console.log('SKIP voiceprint (no enrolled sample on this machine)')
}
// host-side idle end-of-turn: deltas alone must produce a report (renderer timers are throttled)
const frames = []
const idleController = new AbortController()
const idleSse = await fetch(base + '/voice/stream', { signal: idleController.signal })
const idleReader = idleSse.body.getReader()
const idleDecoder = new TextDecoder()
const idlePump = (async () => { for (;;) { const { value, done } = await idleReader.read(); if (done) break; frames.push(idleDecoder.decode(value, { stream: true })) } })()
await new Promise((r) => setTimeout(r, 120))
emit('agent/assistant-stream', { agent: agents.get('s1'), frame: { type: 'chunk', chunk: { type: 'text-delta', text: '只有增量没有状态事件的回答。' } } })
await new Promise((r) => setTimeout(r, 3800))
idleController.abort(); await idlePump.catch(() => {})
const idleJoined = frames.join('')
check('idle turn report without status event', idleJoined.includes('"type":"report"') && idleJoined.includes('只有增量没有状态事件'), idleJoined.slice(-160))

// two consecutive turns must not leak the previous turn's text into the next report
const turnFrames = []
const turnController = new AbortController()
const turnSse = await fetch(base + '/voice/stream', { signal: turnController.signal })
const turnReader = turnSse.body.getReader()
const turnDecoder = new TextDecoder()
const turnPump = (async () => { for (;;) { const { value, done } = await turnReader.read(); if (done) break; turnFrames.push(turnDecoder.decode(value, { stream: true })) } })()
await new Promise((r) => setTimeout(r, 120))
emit('agent/assistant-stream', { agent: agents.get('s2'), frame: { type: 'chunk', chunk: { type: 'text-delta', text: '第一轮的完整回答。' } } })
await new Promise((r) => setTimeout(r, 3600))
emit('agent/assistant-stream', { agent: agents.get('s2'), frame: { type: 'chunk', chunk: { type: 'text-delta', text: '第二轮的另一段回答。' } } })
await new Promise((r) => setTimeout(r, 3600))
turnController.abort(); await turnPump.catch(() => {})
const reports = turnFrames.join('').split('\n\n').map((frame) => frame.replace(/^data: /, '')).filter((frame) => frame.startsWith('{')).map((frame) => JSON.parse(frame)).filter((row) => row.type === 'report' && row.sessionId === 's2')
check('two turns produce two reports', reports.length === 2, JSON.stringify(reports.map((r) => r.text)))
check('second report has only its own text', reports.length === 2 && reports[1].text.includes('第二轮') && !reports[1].text.includes('第一轮'), JSON.stringify(reports[1] && reports[1].text))

console.log(`\nSUMMARY pass=${pass} fail=${fail}`)
server.close()
// the voiceprint worker keeps the event loop alive
process.exit(fail > 0 ? 1 : 0)