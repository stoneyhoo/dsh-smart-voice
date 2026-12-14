import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

// client.log 写在 DATA_DIR（~/.dsh/plugin-data/dsh-smart-voice），不再在包目录里。
const dataDir = process.env.VOICE_ASSISTANT_DATA ?? path.join(os.homedir(), '.dsh', 'plugin-data', 'dsh-smart-voice')
const logPath = path.join(dataDir, 'client.log')

if (!fs.existsSync(logPath)) {
  console.log('客户端从未上报：面板没有挂载。')
  console.log('排查顺序：1) 是否已完全退出并重开 DSH；2) /voice/health 是否 401（说明宿主在）；3) 看 DSH 是否报 client-modules 组合错误。')
  process.exit(0)
}
const lines = fs.readFileSync(logPath, 'utf8').trim().split('\n').filter(Boolean).slice(-8)
const rows = lines.map((line) => {
  try { return JSON.parse(line) } catch { return { stage: 'unparsable', detail: line.slice(0, 120) } }
})
for (const row of rows) console.log(`${row.at ?? ''}  ${row.stage}  ${JSON.stringify(row.detail)}`)
const stages = new Set(rows.map((row) => row.stage))
if (stages.has('mounted')) console.log('\n结论：客户端已挂载，右下角应该有麦克风小球。')
else if (stages.has('apply-failed')) console.log('\n结论：apply 阶段抛错，看上面 apply-failed 的 detail。')
else if (stages.has('apply')) console.log('\n结论：插件被应用了但没挂载（等 DOM 或 mount 内部异常）。')
else console.log('\n结论：模块被装载但没进入 apply。')