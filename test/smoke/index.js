'use strict'
// Runs inside a real VS Code (see run.js): the panel must really show Orca's interface.
const assert = require('assert')
const fs = require('fs')
const path = require('path')
const vscode = require('vscode')
exports.run = async () => {
  const extension = vscode.extensions.getExtension('nimenta727.orca-sidebar')
  assert.ok(extension, 'the extension is installed')
  const app = await extension.activate()
  const commands = await vscode.commands.getCommands(true)
  for (const c of extension.packageJSON.contributes.commands) assert.ok(commands.includes(c.command), c.command)
  await vscode.commands.executeCommand('orcaSidebar.open')
  const end = Date.now() + 120000
  while (!app.shown) {
    if (Date.now() >= end) {
      const read = (f) => { try { return fs.readFileSync(path.join(app.home, f), 'utf8').replace(/(pairing=|code=)[^"\s]+/g, '$1…').slice(-6000) } catch (e) { return e.code } }
      console.log('DIAG frames', JSON.stringify([...app.frames].map((f) => [f.place, f.state, f.webview.html.length])))
      console.log('DIAG log', app.lines.join('\nDIAG '))
      for (const f of ['host.json', 'last-error.txt', 'server.log']) console.log(`DIAG ${f}`, read(f).split('\n').join('\nDIAG '))
      if (process.platform === 'win32') {
        const shot = "Add-Type -A System.Windows.Forms,System.Drawing;$b=[Windows.Forms.SystemInformation]::VirtualScreen;$i=New-Object Drawing.Bitmap $b.Width,$b.Height;[Drawing.Graphics]::FromImage($i).CopyFromScreen($b.X,$b.Y,0,0,$i.Size);$i.Save('" + process.env.SMOKE_SHOT + "')"
        require('child_process').spawnSync('powershell', ['-NoProfile', '-Command', shot])
      }
    }
    assert.ok(Date.now() < end, 'Orca\'s interface appears in the panel')
    await new Promise((r) => setTimeout(r, 200))
  }
}
