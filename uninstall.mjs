import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const profileDir = process.env.DSH_PROFILE_DIR ?? path.join(os.homedir(), '.dsh', 'profiles', 'desktop')
const pkgPath = path.join(profileDir, 'package.json')
const pnpmCli = process.env.DSH_PNPM_CLI ?? path.join(os.homedir(), '.dsh', 'dsh-runtimes', 'dsh-primary-runtime', 'dependencies', 'pnpm', 'bin', 'pnpm.mjs')
const NAME = 'dsh-smart-voice'

const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
const backup = `${pkgPath}.bak-voice-uninstall-${new Date().toISOString().replace(/[:.]/g, '-')}`
fs.copyFileSync(pkgPath, backup)
if (pkg.dependencies) delete pkg.dependencies[NAME]
if (pkg.dsh?.profile?.bundles) pkg.dsh.profile.bundles = pkg.dsh.profile.bundles.filter((entry) => entry !== NAME)
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8')
const code = await new Promise((resolve) => {
  const child = spawn(process.execPath, [pnpmCli, 'install', '--reporter=append-only'], { cwd: profileDir, stdio: 'inherit' })
  child.on('close', resolve)
})
console.log(code === 0 ? `已移除 ${NAME}；备份 ${backup}` : `已改写配置，但 pnpm install 退出码 ${code}`)