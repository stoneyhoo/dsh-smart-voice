import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const name = 'voice-assistant'
export const inject = ['webServer', 'agents']

const PREFIX = '/voice'
const DEFAULT_VOICE = process.env.VOICE_ASSISTANT_VOICE ?? 'zh-CN-XiaoxiaoNeural'
const TTS_TIMEOUT_MS = 30_000
const MAX_BODY_BYTES = 8 * 1024 * 1024
const LOG_LIMIT = 200
const REPORT_TEXT_LIMIT = 4000

const HERE = path.dirname(fileURLToPath(import.meta.url))
let PKG_VERSION = '0.0.0'
try { PKG_VERSION = JSON.parse(fs.readFileSync(path.join(HERE, 'package.json'), 'utf8')).version || PKG_VERSION } catch (error) { /* keep default */ }
// DS Bot pins a plugin's consent to a content hash of this package directory
// (node_modules/.git excluded only). Logs, debug snapshots and voiceprint data
// written here would change that hash on every write, so an approved plugin can
// never stay approved. Keep every writable artifact outside the package instead.
const DATA_DIR = process.env.VOICE_ASSISTANT_DATA ?? path.join(os.homedir(), '.dsh', 'plugin-data', 'dsh-smart-voice')
fs.mkdirSync(DATA_DIR, { recursive: true })
const CLIENT_LOG = path.join(DATA_DIR, 'client.log')
const VOICEPRINT_DIR = path.join(DATA_DIR, 'voiceprint')
const VOICEPRINT_SAMPLES = path.join(VOICEPRINT_DIR, 'samples')
const VOICEPRINT_PROFILE = path.join(VOICEPRINT_DIR, 'profile.json')

function ensureVoiceprintDirs() {
  fs.mkdirSync(VOICEPRINT_SAMPLES, { recursive: true })
}

function readVoiceprintProfile() {
  try {
    return JSON.parse(fs.readFileSync(VOICEPRINT_PROFILE, 'utf8'))
  } catch (error) {
    return { name: '我', threshold: 0.75, model: null, enrolledAt: null }
  }
}

function writeVoiceprintProfile(profile) {
  ensureVoiceprintDirs()
  fs.writeFileSync(VOICEPRINT_PROFILE, JSON.stringify(profile, null, 2), 'utf8')
}

function listVoiceprintSamples() {
  try {
    return fs.readdirSync(VOICEPRINT_SAMPLES).filter((name) => name.endsWith('.wav')).sort()
  } catch (error) {
    return []
  }
}

const turnTimers = new Map()
const logs = []
const sessions = new Map()
const streams = new Set()
const titles = new Map()
let lastClient = null
let lastStatus = null
let reportCount = 0
let deltaCount = 0

function note(stage, detail) {
  const row = { at: new Date().toISOString(), stage, detail }
  logs.push(row)
  if (logs.length > LOG_LIMIT) logs.shift()
  return row
}

function run(command, args, timeoutMs) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    let stderr = ''
    const timer = setTimeout(() => {
      child.kill()
      reject(new Error(`${path.basename(command)} timed out after ${timeoutMs}ms`))
    }, timeoutMs)
    child.stderr.on('data', (chunk) => { stderr = (stderr + String(chunk)).slice(-4000) })
    child.on('error', (error) => { clearTimeout(timer); reject(error) })
    child.on('close', (code) => {
      clearTimeout(timer)
      if (code === 0) resolve()
      else reject(new Error(`${path.basename(command)} exited with ${code}: ${stderr.trim().slice(-600)}`))
    })
  })
}

function findPython() {
  const explicit = process.env.VOICE_ASSISTANT_PYTHON
  if (explicit && fs.existsSync(explicit)) return explicit
  const home = os.homedir()
  const candidates = [
    path.join(home, '.dsh', 'dsh-runtimes', 'dsh-primary-runtime', 'dependencies', 'python', 'python.exe'),
    path.join(home, '.dsh', 'dsh-runtimes', 'dsh-primary-runtime', 'dependencies', 'python', 'bin', 'python3'),
  ]
  for (const candidate of candidates) if (fs.existsSync(candidate)) return candidate
  return process.platform === 'win32' ? 'python.exe' : 'python3'
}

const pythonPath = findPython()
const edgeTtsPath = path.join(path.dirname(pythonPath), 'Scripts', process.platform === 'win32' ? 'edge-tts.exe' : 'edge-tts')

// 运行时自检 Python 依赖：DSH 更新 runtime Python 时曾清掉 edge_tts / sherpa_onnx，
// 导致 TTS / 声纹 worker 一启动就退出。这里在宿主启动时后台探一次，缺了就尝试补装。
const PY_PACKAGES = { edge_tts: 'edge-tts', sherpa_onnx: 'sherpa-onnx', numpy: 'numpy' }
let pythonDeps = { ok: null, missing: [], installing: false, lastError: null, at: 0 }
let pythonDepsPromise = null

function pythonDepsState() {
  return { ok: pythonDeps.ok, missing: pythonDeps.missing.slice(), installing: pythonDeps.installing, lastError: pythonDeps.lastError, at: pythonDeps.at }
}

function probePythonDeps() {
  return new Promise((resolve) => {
    let child
    try {
      child = spawn(pythonPath, ['-c', "import importlib.util as u; print(','.join(m for m in ['edge_tts','sherpa_onnx','numpy'] if not u.find_spec(m)))"], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    } catch (error) { resolve(null); return }
    let out = ''
    const timer = setTimeout(() => { try { child.kill() } catch (error) { /* ignore */ } resolve(null) }, 15000)
    child.stdout.on('data', (c) => { out += String(c) })
    child.on('error', () => { clearTimeout(timer); resolve(null) })
    child.on('close', (code) => {
      clearTimeout(timer)
      if (code !== 0) { resolve(null); return }
      resolve(out.trim().split(',').filter(Boolean))
    })
  })
}

async function ensurePythonDeps() {
  if (pythonDepsPromise) return pythonDepsPromise
  pythonDepsPromise = (async () => {
    const missing = await probePythonDeps()
    pythonDeps.at = Date.now()
    if (missing === null) { pythonDeps.lastError = 'probe-failed'; return }
    pythonDeps.missing = missing
    pythonDeps.ok = missing.length === 0
    if (!missing.length) { pythonDeps.lastError = null; return }
    note('python/deps-missing', missing.join(','))
    if (process.env.VOICE_ASSISTANT_NO_PIP === '1') return
    pythonDeps.installing = true
    try {
      await run(pythonPath, ['-m', 'pip', 'install', ...missing.map((m) => PY_PACKAGES[m] || m)], 180000)
      const again = await probePythonDeps()
      if (again) { pythonDeps.missing = again; pythonDeps.ok = again.length === 0 }
      note('python/deps-installed', { missing, still: pythonDeps.missing })
    } catch (error) {
      pythonDeps.lastError = String(error).slice(0, 300)
      note('python/deps-install-failed', pythonDeps.lastError)
    } finally {
      pythonDeps.installing = false
      pythonDeps.at = Date.now()
    }
  })().finally(() => { pythonDepsPromise = null })
  return pythonDepsPromise
}

async function synthesizeEdge(text, voice, rate = 0) {
  const media = path.join(os.tmpdir(), `voice-${randomUUID()}.mp3`)
  try {
    const rateArg = `--rate=${rate >= 0 ? '+' : ''}${rate}%`
    if (fs.existsSync(edgeTtsPath)) {
      await run(edgeTtsPath, ['--voice', voice, rateArg, '--text', text, '--write-media', media], TTS_TIMEOUT_MS)
    } else {
      await run(pythonPath, ['-m', 'edge_tts', '--voice', voice, rateArg, '--text', text, '--write-media', media], TTS_TIMEOUT_MS)
    }
    const audio = fs.readFileSync(media)
    return { audio, contentType: 'audio/mpeg', engine: 'edge' }
  } finally {
    fs.rmSync(media, { force: true })
  }
}

async function synthesizeSapi(text) {
  const txt = path.join(os.tmpdir(), `voice-${randomUUID()}.txt`)
  const wav = path.join(os.tmpdir(), `voice-${randomUUID()}.wav`)
  fs.writeFileSync(txt, text, 'utf8')
  const quote = (value) => value.replaceAll("'", "''")
  const script = [
    'Add-Type -AssemblyName System.Speech',
    '$s = New-Object System.Speech.Synthesis.SpeechSynthesizer',
    `$s.SetOutputToWaveFile('${quote(wav)}')`,
    `$s.Speak([IO.File]::ReadAllText('${quote(txt)}', [Text.Encoding]::UTF8))`,
    '$s.Dispose()',
  ].join('; ')
  try {
    await run('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script], TTS_TIMEOUT_MS)
    return { audio: fs.readFileSync(wav), contentType: 'audio/wav', engine: 'sapi' }
  } finally {
    fs.rmSync(txt, { force: true })
    fs.rmSync(wav, { force: true })
  }
}

const SUMMARY_KEYS = ['结论', '总结', '完成', '所以', '因此', '结果', '建议', '下一步', '需要', '已经', '失败', '成功', '问题', '原因']
const CONCLUSION_KEYS = ['结论', '总结', '综上', '所以', '因此', '建议', '下一步', '需要处理']

function summarizeText(input, limit = 140) {
  const clean = String(input || '').replace(/\s+/g, ' ').trim()
  if (!clean) return ''
  // A one-liner needs no summary; anything longer must be compressed, otherwise
  // "summary mode" would just replay the answer.
  if (clean.length <= 60) return clean
  const sentences = clean.split(/(?<=[。！？!?；;])\s*/u).filter((part) => part.trim().length > 0)
  if (sentences.length <= 1) return clean.length > limit ? clean.slice(0, limit) + '…' : clean
  const scored = sentences.map((sentence, index) => {
    let score = 0
    for (const key of SUMMARY_KEYS) if (sentence.includes(key)) score += 2
    if (index === sentences.length - 1) score += 3
    if (index === 0) score += 1
    score += Math.min(sentence.length, 80) / 200
    return { sentence, index, score }
  })
  const ranked = scored.slice().sort((a, b) => b.score - a.score)
  const conclusions = ranked.filter((row) => CONCLUSION_KEYS.some((key) => row.sentence.includes(key)))
  const ordered = []
  const push = (row) => {
    if (!row) return
    if (ordered.includes(row.sentence)) return
    ordered.push(row.sentence)
  }
  // The verdict first: it is the only part a listener must not miss.
  push(conclusions[0])
  push(ranked[0])
  push(ranked[1])
  push(scored[scored.length - 1])
  // A spoken summary must end where a sentence ends. The first picked sentence
  // (usually the conclusion) is kept whole up to a hard cap; extra sentences are
  // only added while the total stays inside the limit.
  let out = ''
  for (const sentence of ordered) {
    if (!out) {
      out = sentence.length <= Math.max(limit, 220) ? sentence : cutAtClause(sentence, limit)
      continue
    }
    if (out.length + sentence.length > limit) break
    out += sentence
  }
  return out
}

const summaryCache = new Map()
const labelCache = new Map()
const startedAt = Date.now()
// Edge 每句要 1.5–1.8 秒（握手占大头），但播报里同一句话会重复出现
// （要点播报、再说一遍、多个会话同样的收尾语）。缓存命中就是 0 毫秒。
const ttsCache = new Map()
const TTS_CACHE_LIMIT = 120

// 合成这一层做成可插拔的：每个 provider 都是 (text, voice, rate) => {audio, contentType, engine} | null，
// 顺序由 VOICE_TTS_ORDER 决定（默认常驻 python worker → edge CLI → Windows SAPI）。
// 想换引擎只要加一个函数并把它写进顺序，调用方一行都不用改。
let pluginCtx = null

// DeepSeek 云端 TTS（官方 read-aloud 那套 ctx.textToSpeech 服务）返回 16 位单声道 PCM，
// 装进 WAV 头再交给客户端解码。音色只有官方 Provider 提供的那些（stella / tide）。
function pcmToWav(pcm, sampleRate) {
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + pcm.length, 4)
  header.write('WAVE', 8)
  header.write('fmt ', 12)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(sampleRate, 24)
  header.writeUInt32LE(sampleRate * 2, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([header, pcm])
}

function officialTts() {
  try { return pluginCtx && typeof pluginCtx.get === 'function' ? pluginCtx.get('textToSpeech') : null } catch (error) { return null }
}

function officialVoices() {
  const tts = officialTts()
  if (!tts || typeof tts.snapshot !== 'function') return []
  try {
    const snap = tts.snapshot()
    return (snap.providers || []).flatMap((p) => Array.isArray(p.voices) ? p.voices : [])
  } catch (error) { return [] }
}

// 官方音色（stella/tide）只有 DeepSeek TTS 认识；额度不足降级到 Edge 时，
// edge-tts 不认这两个名字会直接失败，于是一路掉到 SAPI 慧慧。降级前先映射到中文神经音色。
const OFFICIAL_TO_EDGE = { stella: 'zh-CN-XiaoxiaoNeural', tide: 'zh-CN-YunxiNeural' }
function edgeVoice(voice) { return OFFICIAL_TO_EDGE[voice] || voice }

const TTS_PROVIDERS = {
  deepseek: async (text, voice) => {
    const tts = officialTts()
    if (!tts || typeof tts.resolve !== 'function' || typeof tts.synthesize !== 'function') return null
    let info = null
    try { info = (tts.snapshot().providers || []).find((p) => Array.isArray(p.voices) && p.voices.includes(voice)) } catch (error) { return null }
    if (!info) return null
    if (info.availability && info.availability.phase && info.availability.phase !== 'ready') return null
    try {
      const spec = tts.resolve({ text, voice })
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 20000)
      const chunks = []
      try {
        for await (const chunk of tts.synthesize(spec, controller.signal)) chunks.push(Buffer.from(chunk))
      } finally { clearTimeout(timer) }
      const pcm = Buffer.concat(chunks)
      if (!pcm.length) return null
      const rate = (info.audio && info.audio.sampleRate) || 24000
      return { audio: pcmToWav(pcm, rate), contentType: 'audio/wav', engine: 'deepseek' }
    } catch (error) { note('tts/deepseek-failed', String(error)); return null }
  },
  edgeWorker: async (text, voice, rate) => {
    const row = await ttsViaWorker(text, edgeVoice(voice), rate)
    if (!row || !row.audio) { if (row && row.error) note('tts/worker-failed', String(row.error)); return null }
    return { audio: Buffer.from(row.audio, 'base64'), contentType: 'audio/mpeg', engine: 'edge' }
  },
  edgeCli: async (text, voice, rate) => {
    try { return await synthesizeEdge(text, edgeVoice(voice), rate) } catch (error) { note('tts/edge-failed', String(error)); return null }
  },
  sapi: async (text) => {
    try { return await synthesizeSapi(text) } catch (error) { note('tts/sapi-failed', String(error)); return null }
  },
}

function ttsOrder() {
  const raw = String(process.env.VOICE_TTS_ORDER || 'deepseek,edgeWorker,edgeCli,sapi')
  return raw.split(',').map((s) => s.trim()).filter((s) => s.length > 0)
}

// 播报时要能一听就知道是哪个任务，但念完整标题太吵。这里把标题压成 2–6 个字的口头称呼。
function shortTitle(title) {
  const cleaned = String(title || '').replace(/[（(][^)）]*[)）]/g, ' ').replace(/\s+/g, '')
  if (!cleaned) return ''
  let pick = cleaned.replace(/^(DSH|dsh)/, '')
  // 「A与B」「A和B」「A的B」只留主任务；BUG/排查/优化这类收尾词也去掉。
  pick = pick.split(/与|和|的/)[0]
  pick = pick.split(/BUG|bug|排查|优化|修复|开发/)[0]
  if (!pick) pick = cleaned
  // 专有名词优先：APOLLO / ORION 这类大写缩写最能一眼分辨（DSH 是产品名，不算特征）。
  const upper = pick.match(/[A-Z][A-Z0-9]{2,}/g) || []
  const mark = upper.find((token) => token !== 'DSH')
  if (mark) return mark
  return pick.length > 8 ? pick.slice(0, 8) : pick
}

async function llmLabel(ctx, title) {
  const llm = ctx.get('llm')
  if (!llm || typeof llm.stream !== 'function') return null
  const picked = await pickSummaryModel(llm)
  if (!picked) return null
  const prompt = '把这个会话标题概括成一个 2 到 6 个字的口头称呼，用于语音播报时区分不同任务。只输出这个称呼本身，不要引号、不要标点、不要解释：\n' + title
  let out = ''
  try {
    for await (const chunk of llm.stream({
      provider: picked.provider,
      model: picked.model,
      messages: [{ role: 'user', content: [{ type: 'text', text: prompt }] }],
      maxTokens: 48,
      temperature: 0.2,
    })) {
      if (chunk && chunk.type === 'text-delta' && typeof chunk.text === 'string') out += chunk.text
    }
  } catch (error) { return null }
  const clean = out.replace(/[「」『』"'。，、\s]/g, '').trim()
  if (!clean || clean.length > 10) return null
  return clean
}
let summarizerInfo = { provider: null, model: null, lastError: null }

async function pickSummaryModel(llm) {
  const wanted = process.env.VOICE_SUMMARY_PROVIDER || 'deepseek'
  let registered = []
  try {
    const list = typeof llm.listProviders === 'function' ? llm.listProviders() : []
    registered = (list || []).map((row) => row && (row.id || row.name || row.provider)).filter((id) => typeof id === 'string')
  } catch (error) { /* ignore */ }
  for (const candidate of [wanted, ...registered.filter((id) => id !== wanted)]) {
    try {
      const models = await llm.listModels(candidate)
      const ids = (models || []).map((row) => row && (row.id || row.name || row.model)).filter((id) => typeof id === 'string')
      if (ids.length > 0) return { provider: candidate, model: ids.find((id) => /flash/i.test(id)) || ids[0] }
    } catch (error) { /* try next */ }
  }
  return null
}

async function llmSummary(ctx, text, limit) {
  const llm = ctx.get('llm')
  if (!llm) { summarizerInfo.lastError = 'llm-service-missing'; return null }
  if (typeof llm.stream !== 'function') { summarizerInfo.lastError = 'llm-stream-missing'; return null }
  const wanted = process.env.VOICE_SUMMARY_PROVIDER || 'deepseek'
  let model = process.env.VOICE_SUMMARY_MODEL || ''
  let provider = wanted
  const seen = []
  if (!model) {
    let registered = []
    try {
      const list = typeof llm.listProviders === 'function' ? llm.listProviders() : []
      registered = (list || []).map((row) => (row && (row.id || row.name || row.provider)) || null).filter((id) => typeof id === 'string')
    } catch (error) { summarizerInfo.lastError = 'list-providers-failed:' + String(error) }
    const order = [wanted, ...registered.filter((id) => id !== wanted)]
    for (const candidate of order) {
      try {
        const models = await llm.listModels(candidate)
        const ids = (models || []).map((row) => row && (row.id || row.name || row.model)).filter((id) => typeof id === 'string')
        seen.push(candidate + ':' + ids.length)
        if (ids.length > 0) {
          provider = candidate
          model = ids.find((id) => /flash/i.test(id)) || ids[0]
          break
        }
      } catch (error) {
        seen.push(candidate + ':error')
        summarizerInfo.lastError = 'list-models-failed:' + String(error)
      }
    }
  }
  if (!model) {
    summarizerInfo = { provider: wanted, model: null, lastError: 'no-model (' + seen.join(',') + ')' }
    return null
  }
  summarizerInfo = { provider, model, lastError: null }
  const prompt = [
    '把下面这段助手回答压缩成一句中文口头摘要。',
    '要求：先说结论，控制在 ' + limit + ' 字以内，不要 Markdown，不要编号，不要复述原文开头。',
    '',
    String(text || '').slice(0, 4000),
  ].join('\n')
  const attempts = [
    { maxTokens: 400, temperature: 0.2, tail: '' },
    { maxTokens: 1200, temperature: 0.3, tail: '\n只输出摘要本身，不要任何解释、前后缀或 Markdown。' },
  ]
  const empties = []
  for (let index = 0; index < attempts.length; index += 1) {
    const attempt = attempts[index]
    let out = ''
    const kinds = new Set()
    try {
      for await (const chunk of llm.stream({
        provider,
        model,
        messages: [{ role: 'user', content: [{ type: 'text', text: prompt + attempt.tail }] }],
        maxTokens: attempt.maxTokens,
        temperature: attempt.temperature,
      })) {
        if (!chunk) continue
        if (typeof chunk.type === 'string') kinds.add(chunk.type)
        if (chunk.type === 'text-delta' && typeof chunk.text === 'string') out += chunk.text
      }
    } catch (error) {
      summarizerInfo.lastError = String(error)
      note('summarize/llm-failed', String(error))
      return null
    }
    const clean = out.replace(/\s+/g, ' ').trim()
    if (clean) {
      summarizerInfo.lastError = null
      return clean.length > limit ? clean.slice(0, limit) : clean
    }
    empties.push([...kinds].join('/') || 'no-chunk')
    note('summarize/empty', { attempt: index + 1, chunks: [...kinds] })
  }
  summarizerInfo.lastError = 'model-returned-empty (' + empties.join(' | ') + ')'
  return null
}

function cutAtClause(sentence, limit) {
  const head = sentence.slice(0, limit)
  const at = Math.max(head.lastIndexOf('，'), head.lastIndexOf('、'), head.lastIndexOf('；'), head.lastIndexOf(','))
  return at > 40 ? head.slice(0, at + 1) : head
}

function sendJson(res, status, value) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  res.end(JSON.stringify(value))
}

async function readJson(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) throw new Error('request body too large')
    chunks.push(chunk)
  }
  if (chunks.length === 0) return {}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

function sessionIdOf(agent) {
  const candidates = [agent?.sessionId, agent?.session?.id, agent?.id, agent?.session?.header?.sessionId, agent?.session?.header?.id]
  for (const candidate of candidates) if (typeof candidate === 'string' && candidate.length > 0) return candidate
  return null
}

function titleOf(agent) {
  const candidates = [agent?.title, agent?.session?.title, agent?.session?.header?.title]
  for (const candidate of candidates) if (typeof candidate === 'string' && candidate.trim().length > 0) return candidate.trim()
  return null
}

function record(sessionId) {
  let entry = sessions.get(sessionId)
  if (!entry) {
    entry = { id: sessionId, title: null, status: 'idle', buffer: '', lastText: '', updatedAt: 0 }
    sessions.set(sessionId, entry)
  }
  return entry
}

let ttsWorker = null
let ttsSeq = 0
const ttsPending = new Map()

// Resolve every queued request when a worker dies. Each entry resolves one Promise.
function failPendingWorker(pending, code) {
  for (const [key, resolve] of [...pending]) { pending.delete(key); resolve({ error: code }) }
}

function ensureTtsWorker() {
  if (ttsWorker && !ttsWorker.killed && ttsWorker.exitCode === null) return ttsWorker
  const worker = spawn(process.env.VOICE_TTS_PYTHON || pythonPath, [path.join(HERE, 'tts_worker.py')], {
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
    env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
  })
  ttsWorker = worker
  let buffer = ''
  worker.stdout.setEncoding('utf8')
  worker.stdout.on('data', (chunk) => {
    buffer += chunk
    let index = buffer.indexOf('\n')
    while (index >= 0) {
      const line = buffer.slice(0, index).trim()
      buffer = buffer.slice(index + 1)
      index = buffer.indexOf('\n')
      if (!line) continue
      try {
        const row = JSON.parse(line)
        const pending = ttsPending.get(String(row.id))
        if (pending) { ttsPending.delete(String(row.id)); pending(row) }
      } catch (error) { note('tts/worker-parse-failed', String(error)) }
    }
  })
  worker.stderr.on('data', () => {})
  // A worker that died (for example on an import error) leaves its stdin pipe
  // broken. Without an 'error' listener the next large write emits an unhandled
  // write EOF error and takes the whole DSH host process down.
  worker.stdin.on('error', (error) => {
    note('tts/worker-stdin-failed', String(error))
    if (ttsWorker === worker) ttsWorker = null
    failPendingWorker(ttsPending, 'worker-stdin-failed')
  })
  worker.on('error', (error) => {
    note('tts/worker-error', String(error))
    if (ttsWorker === worker) ttsWorker = null
    failPendingWorker(ttsPending, 'worker-error')
  })
  worker.on('exit', () => {
    if (ttsWorker === worker) ttsWorker = null
    failPendingWorker(ttsPending, 'worker-exited')
  })
  return worker
}

function ttsViaWorker(text, voice, rate, timeoutMs = 25000) {
  let worker
  try { worker = ensureTtsWorker() } catch (error) { return Promise.resolve({ error: 'spawn-failed' }) }
  const id = String(++ttsSeq)
  return new Promise((resolve) => {
    const timer = setTimeout(() => { ttsPending.delete(id); resolve({ error: 'timeout' }) }, timeoutMs)
    ttsPending.set(id, (row) => { clearTimeout(timer); resolve(row) })
    const done = (error) => {
      if (!error) return
      note('tts/worker-write-failed', String(error))
      if (ttsPending.delete(id)) { clearTimeout(timer); resolve({ error: 'write-failed' }) }
    }
    try {
      worker.stdin.write(JSON.stringify({ id, text, voice, rate: (rate >= 0 ? '+' : '') + rate + '%' }) + '\n', done)
    } catch (error) {
      clearTimeout(timer)
      ttsPending.delete(id)
      resolve({ error: 'write-failed' })
    }
  })
}
let vpWorker = null
let vpReady = false
let vpSeq = 0
const vpPending = new Map()

function ensureVoiceprintWorker() {
  if (vpWorker && !vpWorker.killed && vpWorker.exitCode === null) return vpWorker
  const worker = spawn(pythonPath, [path.join(HERE, 'voiceprint_worker.py')], {
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
    env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
  })
  vpWorker = worker
  vpReady = false
  let buffer = ''
  worker.stdout.setEncoding('utf8')
  worker.stdout.on('data', (chunk) => {
    buffer += chunk
    let index = buffer.indexOf('\n')
    while (index >= 0) {
      const line = buffer.slice(0, index).trim()
      buffer = buffer.slice(index + 1)
      index = buffer.indexOf('\n')
      if (!line) continue
      try {
        const row = JSON.parse(line)
        const pending = vpPending.get(String(row.id))
        if (pending) { vpPending.delete(String(row.id)); pending(row) }
      } catch (error) { note('voiceprint/parse-failed', String(error)) }
    }
  })
  worker.stderr.setEncoding('utf8')
  worker.stderr.on('data', (chunk) => { if (String(chunk).includes('ready')) vpReady = true })
  worker.stdin.on('error', (error) => {
    note('voiceprint/worker-stdin-failed', String(error))
    if (vpWorker === worker) { vpWorker = null; vpReady = false }
    failPendingWorker(vpPending, 'worker-stdin-failed')
  })
  worker.on('error', (error) => {
    note('voiceprint/worker-error', String(error))
    if (vpWorker === worker) { vpWorker = null; vpReady = false }
    failPendingWorker(vpPending, 'worker-error')
  })
  worker.on('exit', () => {
    if (vpWorker === worker) { vpWorker = null; vpReady = false }
    failPendingWorker(vpPending, 'worker-exited')
  })
  return worker
}

function voiceprintScore(wavBase64, timeoutMs = 10_000) {
  let worker
  try { worker = ensureVoiceprintWorker() } catch (error) { return Promise.resolve({ error: 'spawn-failed' }) }
  const id = String(++vpSeq)
  return new Promise((resolve) => {
    const timer = setTimeout(() => { vpPending.delete(id); resolve({ error: 'timeout' }) }, timeoutMs)
    vpPending.set(id, (row) => { clearTimeout(timer); resolve(row) })
    const done = (error) => {
      if (!error) return
      note('voiceprint/worker-write-failed', String(error))
      if (vpPending.delete(id)) { clearTimeout(timer); resolve({ error: 'write-failed' }) }
    }
    try {
      worker.stdin.write(JSON.stringify({ id, wavBase64 }) + '\n', done)
    } catch (error) {
      clearTimeout(timer)
      vpPending.delete(id)
      resolve({ error: 'write-failed' })
    }
  })
}

function voiceprintEnroll(samples, timeoutMs = 30_000) {
  let worker
  try { worker = ensureVoiceprintWorker() } catch (error) { return Promise.resolve({ error: 'spawn-failed' }) }
  const id = String(++vpSeq)
  return new Promise((resolve) => {
    const timer = setTimeout(() => { vpPending.delete(id); resolve({ error: 'timeout' }) }, timeoutMs)
    vpPending.set(id, (row) => { clearTimeout(timer); resolve(row) })
    const done = (error) => {
      if (!error) return
      note('voiceprint/worker-write-failed', String(error))
      if (vpPending.delete(id)) { clearTimeout(timer); resolve({ error: 'write-failed' }) }
    }
    try {
      worker.stdin.write(JSON.stringify({ id, enroll: true, samples, at: new Date().toISOString() }) + '\n', done)
    } catch (error) {
      clearTimeout(timer)
      vpPending.delete(id)
      resolve({ error: 'write-failed' })
    }
  })
}

function writeLiveness() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true })
    fs.writeFileSync(path.join(DATA_DIR, 'streams.json'), JSON.stringify({ at: new Date().toISOString(), open: streams.size }), 'utf8')
  } catch (error) { /* best effort */ }
}

function broadcast(event) {
  const frame = `data: ${JSON.stringify(event)}\n\n`
  for (const res of streams) {
    try { res.write(frame) } catch { streams.delete(res) }
  }
}

function recentSessionId() {
  let best = null
  for (const entry of sessions.values()) {
    if (/^orchestrator-/i.test(String(entry.id))) continue
    if (!best || entry.updatedAt > best.updatedAt) best = entry
  }
  return best?.id ?? null
}

export { summarizeText }

const HOST_VERSION = 'v2'
const disposers = []

function track(disposer) {
  if (typeof disposer === 'function') disposers.push(disposer)
}

async function disposeGeneration() {
  while (disposers.length > 0) {
    const disposer = disposers.pop()
    try { await disposer() } catch (error) { /* ignore */ }
  }
}

function installSelfReload(ctx) {
  // Off by default: reloading in place has repeatedly dropped event listeners
  // (no deltas, no reports, no speech). Opt in with VOICE_SELF_RELOAD=1.
  if (process.env.VOICE_SELF_RELOAD !== '1') return
  try {
    if (globalThis.__voiceReloader && typeof globalThis.__voiceReloader.close === 'function') globalThis.__voiceReloader.close()
    let timer = null
    const watcher = fs.watch(HERE, (event, filename) => {
      if (!filename || filename !== 'index.js') return
      if (timer) clearTimeout(timer)
      timer = setTimeout(async () => {
        timer = null
        const url = pathToFileURL(path.join(HERE, 'index.js')).href + '?v=' + Date.now()
        let next = null
        try {
          next = await import(url)
        } catch (error) {
          note('reload/import-failed', String(error))
          return
        }
        await disposeGeneration()
        try {
          next.apply(ctx)
          note('reload/ok', { version: HOST_VERSION })
        } catch (error) {
          note('reload/apply-failed', String(error))
          log('reload failed', String(error))
        }
      }, 900)
    })
    globalThis.__voiceReloader = watcher
    fs.mkdirSync(DATA_DIR, { recursive: true })
    fs.writeFileSync(path.join(DATA_DIR, 'host-boot.json'), JSON.stringify({ at: new Date().toISOString(), version: HOST_VERSION, pid: process.pid }), 'utf8')
  } catch (error) {
    log('self-reload unavailable', String(error))
  }
}
export function apply(ctx) {
  pluginCtx = ctx
  installSelfReload(ctx)
  // ctx.agents requires an `inject` entry that only a full loader restart can add;
  // the registry lookup works right now, so the plugin prefers it and falls back.
  const agentsApi = (() => {
    try {
      const viaGet = typeof ctx.get === 'function' ? ctx.get('agents') : undefined
      if (viaGet) return viaGet
    } catch (error) { /* fall through */ }
    try { return ctx.agents } catch (error) { return null }
  })()
  note('host/apply', { pythonPath, edgeTts: fs.existsSync(edgeTtsPath) })
  void ensurePythonDeps()

  const trackAgent = (agent) => {
    const sessionId = sessionIdOf(agent)
    if (!sessionId) return null
    const entry = record(sessionId)
    const title = titleOf(agent)
    if (title && !titles.has(sessionId)) entry.title = title
    return entry
  }

  const listen = (name, handler) => track(ctx.on(name, handler))

  listen('session/title', (payload) => {
    try {
      const sessionId = payload?.sessionId ?? payload?.session?.id ?? payload?.agent?.sessionId
      const title = payload?.title ?? payload?.data?.title
      if (typeof sessionId !== 'string' || typeof title !== 'string' || title.trim().length === 0) return
      titles.set(sessionId, title.trim())
      const entry = sessions.get(sessionId)
      if (entry) entry.title = title.trim()
      broadcast({ type: 'title', sessionId, title: title.trim() })
    } catch (error) { note('session-title/failed', String(error)) }
  })

  listen('agent/error', (payload) => {
    try {
      const agent = payload && payload.agent ? payload.agent : payload
      const entry = trackAgent(agent)
      if (!entry) return
      const raw = (payload && (payload.error || payload.message)) || '会话出错'
      const message = typeof raw === 'string' ? raw : (raw && raw.message) || String(raw)
      reportCount += 1
      broadcast({
        type: 'report',
        sessionId: entry.id,
        title: entry.title,
        text: '出错了：' + String(message).slice(0, 200),
        level: 'error',
        at: Date.now(),
      })
      note('agent/error/reported', String(message).slice(0, 160))
    } catch (error) { note('agent/error/failed', String(error)) }
  })

  // A renderer-side setTimeout is throttled when the window is in the background,
  // so the end of a turn is detected here instead and pushed over SSE.
  const scheduleTurnReport = (sessionId) => {
    const existing = turnTimers.get(sessionId)
    if (existing) clearTimeout(existing)
    turnTimers.set(sessionId, setTimeout(() => {
      turnTimers.delete(sessionId)
      const entry = sessions.get(sessionId)
      if (!entry) return
      const text = String(entry.buffer || '').trim()
      if (!text) return
      if (entry.lastReport === text) return
      entry.lastReport = text
      entry.lastText = text
      entry.buffer = ''
      reportCount += 1
      broadcast({
        type: 'report',
        sessionId,
        title: entry.title,
        text: text.slice(0, REPORT_TEXT_LIMIT),
        source: 'idle',
        at: Date.now(),
      })
      note('report/idle', { sessionId, chars: text.length })
    }, 3000))
  }

  listen('agent/created', (payload) => {
    try { trackAgent(payload?.agent ?? payload) } catch (error) { note('agent/created/failed', String(error)) }
  })

  listen('agent/assistant-stream', (payload) => {
    try {
      const agent = payload?.agent
      const frame = payload?.frame
      const entry = trackAgent(agent)
      if (!entry || !frame) return
      if (frame.type !== 'chunk') return
      const chunk = frame.chunk
      if (!chunk || chunk.type !== 'text-delta' || typeof chunk.text !== 'string') return
      entry.buffer = (entry.buffer + chunk.text).slice(-8000)
      entry.updatedAt = Date.now()
      scheduleTurnReport(entry.id)
      deltaCount += 1
      if (deltaCount % 20 === 1) {
        try { fs.writeFileSync(path.join(DATA_DIR, 'host-events.json'), JSON.stringify({ at: new Date().toISOString(), deltaCount, sessionId: entry.id, lastChars: chunk.text.length }), 'utf8') } catch (error) { /* ignore */ }
      }
      broadcast({ type: 'delta', sessionId: entry.id, text: chunk.text })
    } catch (error) { note('assistant-stream/failed', String(error)) }
  })

  listen('agent/status', (payload) => {
    try {
      const agent = payload?.agent
      const status = payload?.status ?? payload?.agent?.status
      const entry = trackAgent(agent)
      if (!entry || typeof status !== 'string') return
      const previous = entry.status
      entry.status = status
      entry.updatedAt = Date.now()
      lastStatus = { at: new Date().toISOString(), sessionId: entry.id, status, previous }
      if (status === 'running') {
        entry.buffer = ''
      } else if (status === 'idle' && previous === 'running' && entry.buffer.trim().length > 0) {
        const turnText = entry.buffer.trim()
        entry.buffer = ''
        entry.lastText = turnText
        reportCount += 1
        broadcast({
          type: 'report',
          sessionId: entry.id,
          title: entry.title,
          text: turnText.slice(0, REPORT_TEXT_LIMIT),
          at: Date.now(),
        })
      }
    } catch (error) { note('agent/status/failed', String(error)) }
  })

  const handler = async (req, res) => {
    let route = ''
    try {
      const url = new URL(req.url ?? '/', 'http://local')
      route = url.pathname.replace(/^\/voice\/?/, '').replace(/\/$/, '')
      const method = (req.method ?? 'GET').toUpperCase()

      const asrInfo = () => {
        const controller = ctx.get('speechController')
        let catalog = null
        try { catalog = controller?.catalog?.() ?? null } catch (error) { note('health/catalog-failed', String(error)) }
        const providers = Array.isArray(catalog?.providers) ? catalog.providers : []
        const selected = providers.find((p) => p.id === catalog?.selection?.providerId) || providers[0] || null
        const phase = selected?.preparation?.phase || (catalog?.ready ? 'ready' : 'unknown')
        const local = Boolean(selected && selected.location === 'host-local')
        const cloud = providers.some((p) => p.location === 'cloud')
        const localReady = local && (phase === 'ready' || phase === 'standby')
        return {
          available: Boolean(controller),
          ready: Boolean(catalog?.ready),
          provider: catalog?.providerId ?? catalog?.selection?.providerId ?? null,
          engine: local ? 'local-sensevoice' : (selected ? (selected.location || 'cloud') : null),
          model: local ? phase : null,
          cloudAvailable: cloud,
          localModelReady: localReady,
          providers: providers.map((p) => ({ id: p.id, location: p.location || null, phase: p.preparation?.phase || null })),
          hint: !controller ? '官方「语音输入」Bundle 未启用：请到 设置 → 插件 → 语音输入 启用它。'
            : (local && !localReady ? '本地 SenseVoice 模型未就绪：请到 设置 → 插件 → 语音输入 下载本地模型（云端识别若可用则不影响）。' : null),
        }
      }

      if (route === 'health' && method === 'GET') {
        const controller = ctx.get('speechController')
        let catalog = null
        try { catalog = controller?.catalog?.() ?? null } catch (error) { note('health/catalog-failed', String(error)) }
        sendJson(res, 200, {
          ok: true,
          version: PKG_VERSION,
          tts: { edge: fs.existsSync(edgeTtsPath) || pythonPath !== 'python3', voice: DEFAULT_VOICE, sapi: true, officialVoices: officialVoices() },
          asr: asrInfo(),
          python: pythonDepsState(),
          sessions: sessions.size,
          client: lastClient,
          lastStatus,
          reportCount,
          summarizer: summarizerInfo,
          log: logs.slice(-20),
        })
        return
      }

      if (route === 'sessions' && method === 'GET') {
        let live = []
        try { live = agentsApi ? agentsApi.list().map((agent) => trackAgent(agent)).filter(Boolean) : [] } catch (error) { note('sessions/list-failed', String(error)) }
        const query = ctx.get('sessionQuery')
        const seen = new Set(live.map((entry) => entry.id))
        const items = [...live, ...[...sessions.values()].filter((entry) => !seen.has(entry.id))]
          .sort((a, b) => b.updatedAt - a.updatedAt)
          .map((entry) => ({
            id: entry.id,
            title: titles.get(entry.id) || entry.title || null,
            status: entry.status,
            updatedAt: entry.updatedAt,
            preview: (entry.lastText || entry.buffer).slice(0, 160),
          }))
        const debug = {
          at: new Date().toISOString(),
          queryAvailable: Boolean(query),
          readTitle: typeof query?.readTitle,
          readSession: typeof query?.readSession,
          items: [],
        }
        if (query && typeof query.readTitle === 'function') {
          await Promise.allSettled(items.map(async (item) => {
            const row = { id: item.id, title: item.title || null, from: item.title ? 'cache' : 'none' }
            debug.items.push(row)
            if (item.title) return
            try {
              const snapshot = await query.readTitle(item.id)
              const title = snapshot && typeof snapshot.title === 'string' ? snapshot.title.trim() : ''
              if (title) {
                item.title = title
                row.from = 'readTitle'
                titles.set(item.id, title)
                const entry = sessions.get(item.id)
                if (entry) entry.title = title
                return
              }
            } catch (error) {
              row.readTitleError = String(error && error.message ? error.message : error)
              note('title/readTitle-failed', row.readTitleError)
            }
            if (typeof query.readSession !== 'function') return
            try {
              const snapshot = await query.readSession(item.id)
              const events = snapshot && Array.isArray(snapshot.events) ? snapshot.events : []
              // A session the user never typed into (an orchestrator child, for
              // example) still has an opening assistant line worth labelling.
              const sourceType = events.some((event) => event && event.type === 'user/message') ? 'user/message' : 'assistant/message'
              for (const event of events) {
                if (!event || event.type !== sourceType) continue
                const payload = event.data && event.data.message ? event.data.message : event.data
                const content = payload && Array.isArray(payload.content) ? payload.content : []
                const text = content
                  .filter((block) => block && block.type === 'text' && typeof block.text === 'string')
                  .map((block) => block.text)
                  .join(' ')
                  .replace(/\s+/g, ' ')
                  .trim()
                if (!text) continue
                item.title = text.slice(0, 40)
                row.from = sourceType === 'user/message' ? 'first-user-message' : 'first-assistant-message'
                titles.set(item.id, item.title)
                const entry = sessions.get(item.id)
                if (entry) entry.title = item.title
                break
              }
            } catch (error) {
              row.readSessionError = String(error && error.message ? error.message : error)
              note('title/readSession-failed', row.readSessionError)
            }
          }))
        }
        try {
          fs.writeFileSync(path.join(DATA_DIR, 'session-debug.json'), JSON.stringify(debug, null, 2), 'utf8')
        } catch (error) { /* best effort */ }
        sendJson(res, 200, { items, active: recentSessionId() })
        return
      }

      if (route === 'ask' && method === 'POST') {
        const body = await readJson(req)
        const text = typeof body.text === 'string' ? body.text.trim() : ''
        if (!text) { sendJson(res, 400, { error: 'empty-text' }); return }
        const requested = typeof body.sessionId === 'string' && body.sessionId ? body.sessionId : null
        let target = requested
        let agent = target && agentsApi && !/^orchestrator-/i.test(target) ? agentsApi.get(target) : undefined
        let fellBack = false
        if (!agent) {
          // The panel's idea of "active" can lag behind: the session was disposed, or
          // it was only ever seen through events. Land the turn on a live agent
          // instead of failing it with 404/409.
          let best = null
          for (const candidate of (agentsApi ? agentsApi.list() : [])) {
            const id = sessionIdOf(candidate)
            if (!id) continue
            // Internal orchestrator sessions are not a place to deliver speech.
            if (/^orchestrator-/i.test(id)) continue
            const entry = sessions.get(id)
            const at = entry ? entry.updatedAt : 0
            if (!best || at > best.at) best = { id, at }
          }
          if (best) { target = best.id; agent = agentsApi ? agentsApi.get(target) : undefined; fellBack = Boolean(requested) }
        }
        if (!agent) { sendJson(res, 409, { error: 'no-live-session' }); return }
        const message = {
          id: randomUUID(),
          role: 'user',
          content: [{ type: 'text', text }],
          source: { kind: 'user' },
        }
        let delivered = null
        const attempts = [['followup', () => agent.followup(message)], ['steer', () => agent.steer && agent.steer(message)], ['inject', () => agent.inject && agent.inject(message)]]
        for (const [name, call] of attempts) {
          try { call(); delivered = name; break } catch (error) { note('ask/deliver-failed:' + name, String(error)) }
        }
        if (!delivered) { sendJson(res, 500, { error: 'deliver-failed', message: 'all delivery methods threw' }); return }
        if (delivered !== 'followup') note('ask/delivered-via', delivered)
        const entry = record(target)
        entry.updatedAt = Date.now()
        note('ask', { sessionId: target, chars: text.length })
        sendJson(res, 200, { sessionId: target, title: entry.title, fellBack })
        return
      }

      if (route === 'voiceprint' && method === 'GET') {
        const profile = readVoiceprintProfile()
        sendJson(res, 200, { profile, samples: listVoiceprintSamples().length, ready: vpReady, enrolled: Array.isArray(profile.centroid) && profile.centroid.length > 0 })
        return
      }

      if (route === 'voiceprint/verify' && method === 'POST') {
        const body = await readJson(req)
        const profile = readVoiceprintProfile()
        if (!Array.isArray(profile.centroid) || profile.centroid.length === 0) {
          sendJson(res, 200, { enrolled: false, pass: true })
          return
        }
        const wavBase64 = typeof body.wavBase64 === 'string' ? body.wavBase64 : ''
        if (!wavBase64) { sendJson(res, 400, { error: 'empty-audio' }); return }
        const row = await voiceprintScore(wavBase64)
        if (row.error) {
          note('voiceprint/verify-failed', row.error)
          sendJson(res, 503, { error: row.error, pass: true, degraded: true })
          return
        }
        const threshold = Number.isFinite(profile.threshold) ? profile.threshold : 0.55
        const short = Number(row.duration) < 1.5
        sendJson(res, 200, {
          enrolled: true,
          score: row.score,
          threshold,
          duration: row.duration,
          short,
          pass: short || row.score >= threshold,
        })
        return
      }

      if (route === 'voiceprint/sample' && method === 'POST') {
        const body = await readJson(req)
        const encoded = typeof body.wavBase64 === 'string' ? body.wavBase64 : ''
        if (!encoded) { sendJson(res, 400, { error: 'empty-audio' }); return }
        ensureVoiceprintDirs()
        const next = listVoiceprintSamples().length + 1
        fs.writeFileSync(path.join(VOICEPRINT_SAMPLES, `sample-${next}.wav`), Buffer.from(encoded, 'base64'))
        note('voiceprint/sample', { index: next })
        sendJson(res, 200, { samples: listVoiceprintSamples().length })
        return
      }

      if (route === 'voiceprint/enroll' && method === 'POST') {
        const names = listVoiceprintSamples()
        if (names.length < 3) { sendJson(res, 400, { error: 'need-3-samples', samples: names.length }); return }
        const samples = names.map((name) => fs.readFileSync(path.join(VOICEPRINT_SAMPLES, name)).toString('base64'))
        const row = await voiceprintEnroll(samples)
        if (row.error) { note('voiceprint/enroll-failed', String(row.error)); sendJson(res, 500, { error: row.error }); return }
        const profile = readVoiceprintProfile()
        note('voiceprint/enroll', { dim: row.dim, samples: row.samples, scores: row.scores })
        sendJson(res, 200, { enrolled: true, dim: row.dim, samples: row.samples, scores: row.scores, threshold: profile.threshold })
        return
      }

      if (route === 'voiceprint/reset' && method === 'POST') {
        const body = await readJson(req)
        ensureVoiceprintDirs()
        for (const name of listVoiceprintSamples()) fs.rmSync(path.join(VOICEPRINT_SAMPLES, name), { force: true })
        const profile = readVoiceprintProfile()
        const next = body && body.keepName === false ? { ...profile, name: '我', enrolledAt: null } : { ...profile, enrolledAt: null }
        writeVoiceprintProfile(next)
        // worker 内存里还有旧质心，杀掉它以便下次校验时重新加载空 profile。
        if (vpWorker) { try { vpWorker.kill() } catch (error) { /* ignore */ } vpWorker = null; vpReady = false }
        note('voiceprint/reset', { keepName: !(body && body.keepName === false) })
        sendJson(res, 200, { profile: next, samples: 0 })
        return
      }

      if (route === 'voiceprint/config' && method === 'POST') {
        const body = await readJson(req)
        const profile = readVoiceprintProfile()
        if (typeof body.name === 'string' && body.name.trim()) profile.name = body.name.trim().slice(0, 20)
        if (Number.isFinite(body.threshold)) profile.threshold = Math.min(0.95, Math.max(0.5, Number(body.threshold)))
        writeVoiceprintProfile(profile)
        sendJson(res, 200, { profile })
        return
      }

      if (route === 'correct' && method === 'POST') {
        const body = await readJson(req)
        const text = typeof body.text === 'string' ? body.text.trim() : ''
        if (!text) { sendJson(res, 400, { error: 'empty-text' }); return }
        if (text.length > 600) { sendJson(res, 200, { text, engine: 'skipped' }); return }
        let fixed = ''
        try {
          const llm = ctx.get('llm')
          if (llm && typeof llm.stream === 'function') {
            const picked = await pickSummaryModel(llm)
            if (picked && picked.model) {
              const prompt = [
                '下面是一段语音识别得到的文字，可能有同音字或错别字。',
                '请只修正明显错误，保持口语、保持原意和长度，不要解释、不要加标点以外的内容。',
                '如果本来就正确，原样输出。只输出修正后的这一句。',
                '',
                text,
              ].join('\n')
              for await (const chunk of llm.stream({
                provider: picked.provider,
                model: picked.model,
                messages: [{ role: 'user', content: [{ type: 'text', text: prompt }] }],
                maxTokens: 200,
                temperature: 0,
              })) {
                if (chunk && chunk.type === 'text-delta' && typeof chunk.text === 'string') fixed += chunk.text
              }
            }
          }
        } catch (error) { note('correct/failed', String(error)) }
        const cleaned = String(fixed || '').replace(/\s+/g, ' ').trim()
        if (!cleaned || cleaned.length > text.length * 2 + 20) {
          sendJson(res, 200, { text, engine: 'unchanged' })
          return
        }
        sendJson(res, 200, { text: cleaned, original: text, engine: 'llm' })
        return
      }

      if (route === 'terms' && method === 'GET') {
        // 本机私有的读音纠错表，放在 plugin-data 里（不进仓库、不随包发布）。
        let terms = []
        try {
          const row = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'terms.json'), 'utf8'))
          if (Array.isArray(row)) terms = row.filter((t) => Array.isArray(t) && t.length >= 2).map((t) => [String(t[0]), String(t[1]), typeof t[2] === 'string' ? t[2] : 'gi'])
        } catch (error) { /* 没有本机纠错表 */ }
        sendJson(res, 200, { terms })
        return
      }

      if (route === 'diagnostics' && method === 'GET') {
        const profile = readVoiceprintProfile()
        sendJson(res, 200, {
          version: 1,
          uptimeSec: Math.round((Date.now() - startedAt) / 1000),
          ttsOrder: ttsOrder(),
          ttsCache: ttsCache.size,
          labelCache: labelCache.size,
          streams: streams.size,
          voiceprint: {
            enrolled: Array.isArray(profile.centroid) && profile.centroid.length > 0,
            threshold: Number.isFinite(profile.threshold) ? profile.threshold : 0.55,
            samples: listVoiceprintSamples().length,
            ready: vpReady,
          },
          summarize: { provider: summarizerInfo.provider, model: summarizerInfo.model, lastError: summarizerInfo.lastError },
          asr: asrInfo(),
          python: pythonDepsState(),
        })
        return
      }

      if (route === 'label' && method === 'POST') {
        const body = await readJson(req)
        const title = typeof body.title === 'string' ? body.title.trim() : ''
        if (!title) { sendJson(res, 400, { error: 'empty-title' }); return }
        const cached = labelCache.get(title)
        if (cached) { sendJson(res, 200, { label: cached, cached: true, engine: 'cache' }); return }
        let viaModel = null
        try { viaModel = await llmLabel(ctx, title) } catch (error) { note('label/failed', String(error)) }
        const label = viaModel || shortTitle(title)
        if (labelCache.size > 120) labelCache.clear()
        labelCache.set(title, label)
        sendJson(res, 200, { label, engine: viaModel ? 'llm' : 'local' })
        return
      }

      if (route === 'summarize' && method === 'POST') {
        const body = await readJson(req)
        const text = typeof body.text === 'string' ? body.text : ''
        const limit = Number.isFinite(body.limit) ? Math.min(Math.max(Number(body.limit), 60), 600) : 220
        const key = limit + ':' + text.slice(0, 400)
        const cached = summaryCache.get(key)
        if (cached) { sendJson(res, 200, { summary: cached.summary, engine: cached.engine, cached: true }); return }
        let engine = 'extractive'
        let summary = ''
        try {
          const viaModel = await llmSummary(ctx, text, limit)
          if (viaModel) { summary = viaModel; engine = 'llm' }
        } catch (error) { note('summarize/unexpected', String(error)) }
        if (!summary) summary = summarizeText(text, limit)
        const reason = engine === 'llm' ? null : (summarizerInfo.lastError || 'model-returned-empty')
        if (summaryCache.size > 50) summaryCache.clear()
        summaryCache.set(key, { summary, engine })
        sendJson(res, 200, { summary, engine, reason, provider: summarizerInfo.provider, model: summarizerInfo.model })
        return
      }

      if (route === 'client-log' && method === 'POST') {
        const body = await readJson(req)
        lastClient = {
          at: new Date().toISOString(),
          stage: typeof body.stage === 'string' ? body.stage : 'unknown',
          detail: body.detail ?? null,
        }
        note('client/' + lastClient.stage, lastClient.detail)
        try {
          fs.appendFileSync(CLIENT_LOG, JSON.stringify(lastClient) + '\n', 'utf8')
        } catch (error) { /* disk is best effort */ }
        sendJson(res, 200, { ok: true })
        return
      }

      if (route === 'asr' && method === 'POST') {
        const controller = ctx.get('speechController')
        if (!controller) { sendJson(res, 503, { error: 'asr-unavailable' }); return }
        const body = await readJson(req)
        const audioBase64 = typeof body.wavBase64 === 'string' ? body.wavBase64 : ''
        if (!audioBase64) { sendJson(res, 400, { error: 'empty-audio' }); return }
        const abort = new AbortController()
        const timer = setTimeout(() => abort.abort(), 60_000)
        try {
          const result = await controller.transcribe({
            audioBase64,
            language: typeof body.language === 'string' ? body.language : undefined,
          }, abort.signal)
          const text = typeof result?.text === 'string' ? result.text : String(result ?? '')
          note('asr', { chars: text.length, ms: Date.now() - (Number(res.__startedAt) || Date.now()) })
          sendJson(res, 200, { text })
        } finally {
          clearTimeout(timer)
        }
        return
      }

      if (route === 'tts' && method === 'POST') {
        const body = await readJson(req)
        const text = typeof body.text === 'string' ? body.text.trim() : ''
        if (!text) { sendJson(res, 400, { error: 'empty-text' }); return }
        if (text.length > 1200) { sendJson(res, 400, { error: 'text-too-long', limit: 1200 }); return }
        const voice = typeof body.voice === 'string' && body.voice ? body.voice : DEFAULT_VOICE
        const rate = Number.isFinite(body.rate) ? Math.max(-50, Math.min(50, Number(body.rate))) : 0
        const cacheKey = voice + '|' + rate + '|' + text
        const hit = ttsCache.get(cacheKey)
        if (hit) {
          res.writeHead(200, {
            'content-type': hit.contentType,
            'content-length': hit.audio.length,
            'cache-control': 'no-store',
            'x-voice-engine': hit.engine,
            'x-voice-cache': 'hit',
          })
          res.end(hit.audio)
          return
        }
        let produced = null
        let lastError = null
        for (const name of ttsOrder()) {
          const provider = TTS_PROVIDERS[name]
          if (!provider) continue
          try {
            produced = await provider(text, voice, rate)
          } catch (error) {
            lastError = error
            note('tts/provider-threw', name + ': ' + String(error))
          }
          if (produced) break
        }
        if (!produced) {
          sendJson(res, 503, { error: 'tts-failed', detail: String(lastError || 'all-providers-failed'), order: ttsOrder() })
          return
        }
        if (ttsCache.size >= TTS_CACHE_LIMIT) ttsCache.clear()
        ttsCache.set(cacheKey, produced)
        res.writeHead(200, {
          'content-type': produced.contentType,
          'content-length': produced.audio.length,
          'cache-control': 'no-store',
          'x-voice-engine': produced.engine,
          'x-voice-cache': 'miss',
        })
        res.end(produced.audio)
        return
      }

      if (route === 'stream' && method === 'GET') {
        res.writeHead(200, {
          'content-type': 'text/event-stream; charset=utf-8',
          'cache-control': 'no-store, no-transform',
          connection: 'keep-alive',
          'x-accel-buffering': 'no',
        })
        res.write(`data: ${JSON.stringify({ type: 'hello', at: Date.now() })}\n\n`)
        streams.add(res)
        writeLiveness()
        const pingMs = Number(process.env.VOICE_SSE_PING_MS) || 15_000
        const heartbeat = setInterval(() => {
          // A bare `: ping` comment keeps the socket alive but is invisible to EventSource,
          // so the client cannot use it to notice a half-open stream. Send real data.
          try { res.write(`data: ${JSON.stringify({ type: 'ping', at: Date.now() })}\n\n`) } catch { /* closed */ }
        }, pingMs)
        const close = () => { clearInterval(heartbeat); streams.delete(res); writeLiveness() }
        req.on('close', close)
        res.on('close', close)
        return
      }

      sendJson(res, 404, { error: 'not-found', route })
    } catch (error) {
      note('route/error', { route, message: String(error) })
      const status = error instanceof SyntaxError ? 400 : 500
      try { sendJson(res, status, { error: status === 400 ? 'invalid-json' : 'internal', message: String(error), route }) } catch { /* closed */ }
    }
  }

  track(ctx.effect(
    () => ctx.webServer.register({ kind: 'prefix', path: PREFIX, handler }),
    'voice-assistant: /voice routes',
  ))

  // Warm the resident TTS worker at start so playback never falls back to the
  // one-shot CLI (which costs a python spawn and a fresh TLS handshake per sentence).
  try { if (process.env.VOICE_TTS_PREWARM !== '0') ensureTtsWorker() } catch (error) { note('tts/prewarm-failed', String(error)) }

  track(() => {
    try { if (vpWorker && typeof vpWorker.kill === 'function') vpWorker.kill() } catch (error) { /* ignore */ }
    try { if (ttsWorker && typeof ttsWorker.kill === 'function') ttsWorker.kill() } catch (error) { /* ignore */ }
    for (const timer of turnTimers.values()) clearTimeout(timer)
    turnTimers.clear()
    vpPending.clear()
  })
}
