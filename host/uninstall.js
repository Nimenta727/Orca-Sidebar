'use strict'
// VS Code runs this after the extension is removed: ends anything still running. The downloaded Orca goes too; the person's data stays.
const fs = require('fs')
const os = require('os')
const path = require('path')
const home = path.join(os.homedir(), '.orca-sidebar')
try {
  if (fs.existsSync(path.join(home, 'host.json'))) fs.writeFileSync(path.join(home, 'stop'), '')
} catch {}
// The programs are in use until Orca has ended, which takes a few seconds.
const runtime = path.join(home, 'runtime')
const end = Date.now() + 25000
const clear = () => {
  try {
    if (fs.existsSync(path.join(home, 'host.json'))) throw new Error('still running')
    // Moved first, so a copy that is somehow still in use is kept whole.
    fs.renameSync(runtime, `${runtime}.old`)
    fs.rmSync(`${runtime}.old`, { recursive: true, force: true })
  } catch {
    if (fs.existsSync(runtime) && Date.now() < end) setTimeout(clear, 1000)
  }
}
clear()
