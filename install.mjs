import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const profileDir = process.env.DSH_PROFILE_DIR ?? path.join(os.homedir(), '.dsh', 'profiles', 'desktop')
const pkgPath = path.join(profileDir, 'package.json')
const pnpmCli = process.env.DSH_PNPM_CLI ?? path.join(os.homedir(), '.dsh', 'dsh-runtimes', 'dsh-primary-runtime', 'dependencies', 'pnpm', 'bin', 'pnpm.mjs')
const NAME = 'dsh-smart-voice'
const OLD_NAME = 'dsh-voice-assistant'

// ---------- 官方「语音输入」与本地 SenseVoice 模型自检 ----------
const VOICE_INPUT_BUNDLE = '@deepseek-ai/dsh-experimental-voice-input-bundle'
function reportVoiceInput() {
  const profilePkg = fs.existsSync(pkgPath) ? JSON.parse(fs.readFileSync(pkgPath, 'utf8')) : {}
  const bundles = profilePkg?.dsh?.profile?.bundles ?? []
  const hasBundle = bundles.includes(VOICE_INPUT_BUNDLE)
  // 本地 SenseVoice 模型由官方语音输入插件按需下载，缓存通常在 ~/.dsh/<dataRoot> 下。
  const candidates = [
    path.join(os.homedir(), '.dsh', 'speech-to-text', 'sensevoice', 'models', 'sensevoice-onnx', 'model.int8.onnx'),
    path.join(os.homedir(), '.dsh', 'speech-to-text', 'sensevoice', 'models', 'sensevoice-onnx', 'model.onnx'),
  ]
  let modelFound = false
  for (const file of candidates) { if (fs.existsSync(file)) { modelFound = true; break } }
  if (!hasBundle) {
    console.log('')
    console.log('⚠ 官方「语音输入」Bundle 未启用（' + VOICE_INPUT_BUNDLE + '）。')
    console.log('  本插件靠它提供的 speechController 做识别；没有它语音输入整条链路不可用。')
    console.log('  请打开 DSH → 设置 → 插件 → 语音输入，启用它（首次使用本地识别时会在那里提示下载 SenseVoice 模型）。')
  } else if (!modelFound) {
    console.log('')
    console.log('ℹ 官方「语音输入」已启用，但本地 SenseVoice 模型似乎还没下载。')
    console.log('  如果云端识别可用（已登录 DeepSeek 账号或配置 API Key），语音输入可以直接用；')
    console.log('  想用本地识别（离线、不上传音频）请到 DSH → 设置 → 插件 → 语音输入 → 下载本地模型。')
  } else {
    console.log('')
    console.log('✓ 官方「语音输入」已启用，本地 SenseVoice 模型已就绪。')
  }
}

// ---------- Python 依赖自检 ----------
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

const py = findPython()
const MODULES = ['edge_tts', 'sherpa_onnx', 'numpy']
const PACKAGES = { edge_tts: 'edge-tts', sherpa_onnx: 'sherpa-onnx', numpy: 'numpy' }
const probe = spawnSync(py, ['-c', "import importlib.util as u; print(','.join(m for m in ['edge_tts','sherpa_onnx','numpy'] if not u.find_spec(m)))"], { encoding: 'utf8' })
const missing = (probe.stdout || '').trim().split(',').filter(Boolean)
if (probe.status !== 0) {
  console.warn('无法用 Python 自检依赖（' + py + '）：' + (probe.stderr || '').slice(0, 200))
} else if (missing.length > 0) {
  console.log('缺少 Python 依赖：' + missing.join(', ') + ' → 正在安装…')
  const pip = spawnSync(py, ['-m', 'pip', 'install', ...missing.map((m) => PACKAGES[m] || m)], { stdio: 'inherit' })
  if (pip.status !== 0) console.warn('pip 安装失败（exit ' + pip.status + '）：Edge 语音合成会退到系统 SAPI；声纹校验会被跳开。')
  else console.log('Python 依赖安装完成。')
} else {
  console.log('Python 依赖齐全（' + MODULES.join(', ') + '）。')
}

// ---------- 写入 profile（依赖 + bundles） ----------
if (!fs.existsSync(pkgPath)) throw new Error(`找不到 profile package.json: ${pkgPath}`)
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
pkg.dependencies ??= {}
pkg.dsh ??= {}
pkg.dsh.profile ??= {}
pkg.dsh.profile.bundles ??= []

const linkSpec = 'link:' + here.replaceAll('\\', '/')
const before = JSON.stringify({ d: pkg.dependencies[NAME] ?? null, o: pkg.dependencies[OLD_NAME] ?? null, has: pkg.dsh.profile.bundles.includes(NAME), hasOld: pkg.dsh.profile.bundles.includes(OLD_NAME) })
pkg.dependencies[NAME] = linkSpec
if (OLD_NAME in pkg.dependencies) delete pkg.dependencies[OLD_NAME]
if (!pkg.dsh.profile.bundles.includes(NAME)) pkg.dsh.profile.bundles.push(NAME)
pkg.dsh.profile.bundles = pkg.dsh.profile.bundles.filter((b) => b !== OLD_NAME)
const after = JSON.stringify({ d: pkg.dependencies[NAME] ?? null, o: pkg.dependencies[OLD_NAME] ?? null, has: pkg.dsh.profile.bundles.includes(NAME), hasOld: pkg.dsh.profile.bundles.includes(OLD_NAME) })

if (before !== after) {
  const backup = `${pkgPath}.bak-voice-${new Date().toISOString().replace(/[:.]/g, '-')}`
  fs.copyFileSync(pkgPath, backup)
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8')
  console.log(`已写入 ${pkgPath}`)
  console.log(`备份 ${backup}`)
} else {
  console.log('profile 已包含 ' + NAME)
}

const code = await new Promise((resolve) => {
  const child = spawn(process.execPath, [pnpmCli, 'install', '--reporter=append-only'], { cwd: profileDir, stdio: 'inherit' })
  child.on('close', resolve)
})
if (code !== 0) throw new Error(`pnpm install 失败（exit ${code}）`)
reportVoiceInput()
console.log('')
console.log('安装完成：完全退出并重新打开 DeepSeek Harness，右下角会出现麦克风小球。')