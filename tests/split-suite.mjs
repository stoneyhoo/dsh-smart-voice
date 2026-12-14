// 直接切 client.js 里的分句代码来测，避免另写一份实现。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

let pass = 0, fail = 0
function check(name, ok, extra = '') { if (ok) { pass += 1; console.log('PASS', name) } else { fail += 1; console.log('FAIL', name, extra) } }

const here = path.dirname(fileURLToPath(import.meta.url))
const source = fs.readFileSync(path.join(here, '..', 'client.js'), 'utf8')
const start = source.indexOf('var SPLIT_SILENCE_MS')
const end = source.indexOf('function rejectTranscript')
if (start < 0 || end < 0 || end < start) { console.log('FAIL slice', start, end); process.exit(1) }
const slice = source.slice(start, end)
const api = new Function(slice + '\nreturn { splitUtterance: splitUtterance, mergeFrames: mergeFrames, frameRms: frameRms }')()

const RATE = 16000
const FRAME = 1024
const frameMs = (FRAME / RATE) * 1000
function tone(amp, frames) {
  const out = []
  for (let f = 0; f < frames; f += 1) {
    const buf = new Float32Array(FRAME)
    for (let i = 0; i < FRAME; i += 1) buf[i] = amp * Math.sin((2 * Math.PI * 220 * i) / RATE)
    out.push(buf)
  }
  return out
}
function silence(frames) { const out = []; for (let f = 0; f < frames; f += 1) out.push(new Float32Array(FRAME)); return out }

const loud = 1.28 / frameMs
const shortSilence = Math.ceil(320 / frameMs)
const longSilence = Math.ceil(1200 / frameMs)

const twoPart = [...tone(0.3, 30), ...silence(longSilence), ...tone(0.5, 40)]
const split = api.splitUtterance(twoPart, RATE)
check('splits on a long pause', split.length === 2, 'parts=' + split.length)
check('first part keeps the leading segment', split[0] && split[0].length === 30, 'frames=' + (split[0] || []).length)
check('second part keeps the trailing segment', split[1] && split[1].length === 40, 'frames=' + (split[1] || []).length)

const onePart = [...tone(0.4, 30), ...silence(shortSilence), ...tone(0.4, 30)]
check('a short pause does not split', api.splitUtterance(onePart, RATE).length === 1)

const tailFragment = [...tone(0.4, 40), ...silence(longSilence), ...tone(0.4, 4)]
check('a too-short fragment is merged back', api.splitUtterance(tailFragment, RATE).length === 1)

const merged = api.mergeFrames([new Float32Array([1, 2]), new Float32Array([3])])
check('mergeFrames concatenates', merged.length === 3 && merged[2] === 3)

check('frameRms of silence is zero', api.frameRms(new Float32Array(FRAME)) === 0)

const keepSrc = source.slice(source.indexOf('var SHORT_PART_MIN_SCORE'), source.indexOf('function rejectTranscript'))
const keep = new Function(keepSrc + '\nreturn keepPart')()
check('short quiet blip is dropped', keep({ enrolled: true, pass: false, short: true, score: 0.05 }) === false)
check('short close match is kept', keep({ enrolled: true, pass: false, short: true, score: 0.31 }) === true)
check('long mismatch is dropped', keep({ enrolled: true, pass: false, short: false, score: 0.02 }) === false)
check('owner segment is kept', keep({ enrolled: true, pass: true, short: false, score: 0.9 }) === true)
check('no verdict fails open', keep(null) === true)
check('not enrolled fails open', keep({ enrolled: false, pass: true }) === true)
const misSrc = source.slice(source.indexOf('var MISMATCH_BEST_SCORE'), source.indexOf('function rejectTranscript'))
const mismatch = new Function(misSrc + '\nreturn mismatchDetected')()
check('all-low scores mean environment mismatch', mismatch([0.43, 0.32, 0.32]) === true)
check('one good segment is not a mismatch', mismatch([0.43, 0.81, 0.32]) === false)
check('a single score cannot be a mismatch', mismatch([0.3]) === false)
const termSrc = source.slice(source.indexOf('var TERM_FIXES'), source.indexOf('function taskMentions'))
const termApi = new Function(termSrc + '\nreturn { parseTermLines: parseTermLines, applyTermFixes: applyTermFixes, setTerms: function (list) { TERM_FIXES = list } }')()
check('term rules parse 错词=正词', JSON.stringify(termApi.parseTermLines('阿波罗=APOLLO\n\n错字=正字')) === JSON.stringify([['阿波罗', 'APOLLO'], ['错字', '正字']]))
termApi.setTerms(termApi.parseTermLines('阿波罗=APOLLO\n错字=正字'))
check('applies user-defined term', termApi.applyTermFixes('阿波罗计划推进到哪了') === 'APOLLO计划推进到哪了', termApi.applyTermFixes('阿波罗计划推进到哪了'))
check('applies second rule too', termApi.applyTermFixes('这里有个错字') === '这里有个正字')
termApi.setTerms(termApi.parseTermLines(''))
check('no rules leaves text alone', termApi.applyTermFixes('帮我看看今天的任务') === '帮我看看今天的任务')


const idxSrc = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.js'), 'utf8')
const seg = idxSrc.slice(idxSrc.indexOf('const OFFICIAL_TO_EDGE'), idxSrc.indexOf('function ttsOrder'))
const ev = new Function(seg + '\nreturn { edgeVoice: edgeVoice, OFFICIAL_TO_EDGE: OFFICIAL_TO_EDGE }')()
check('official voice stella falls back to Xiaoxiao', ev.edgeVoice('stella') === 'zh-CN-XiaoxiaoNeural')
check('official voice tide falls back to Yunxi', ev.edgeVoice('tide') === 'zh-CN-YunxiNeural')
check('normal edge voice unchanged', ev.edgeVoice('zh-CN-XiaoyiNeural') === 'zh-CN-XiaoyiNeural')
console.log(`SUMMARY pass=${pass} fail=${fail}`)
process.exit(fail === 0 ? 0 : 1)