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

  // An agent's edit, made here by hand while the folder counts as worked in, is marked in the file itself.
  const wait = async (check, what) => {
    for (const stop = Date.now() + 30000; ; await new Promise((r) => setTimeout(r, 200))) {
      const value = await check()
      if (value) return value
      assert.ok(Date.now() < stop, what)
    }
  }
  const file = path.join(vscode.workspace.workspaceFolders[0].uri.fsPath, 'main.c')
  const space = await wait(() => app.live && [...app.live.spaces.values()].find((s) => s.ready), 'the folder is tracked')
  await space.busy
  // Orca itself knows of no agent here, so its answer is replaced.
  const { call } = app.server
  app.server.call = async (method, ...rest) => {
    const answer = await call.call(app.server, method, ...rest)
    if (method === 'worktree.ps') for (const w of answer.worktrees) w.agents = [{ paneKey: 'p', state: 'working', agentType: 'claude', updatedAt: Date.now(), toolName: 'Edit', toolInput: file }]
    return answer
  }
  const row = await wait(() => space.doing[0], 'the file being edited is named')
  assert.deepEqual([row.agent, row.path], ['Claude', 'main.c'])
  assert.match(app.status.text, /Claude .*main\.c/)
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('    int sum = 0;\n    int i;\n', '    int sum = 0;\n').replace('i <= n', 'i < n').replace('for (i', 'for (int i').replace('    int unused;\n', '').replace('    return 0;', '    printf("done\\n");\n    return 0;'))
  const editor = await wait(() => vscode.window.visibleTextEditors.find((e) => e.document.uri.fsPath === vscode.Uri.file(file).fsPath), 'the file opens by itself')
  const marks = await wait(async () => { const m = await app.marks.one(editor); return m && m.added.length === 2 && m }, 'marks')
  assert.deepEqual(marks.added.map((r) => r.start.line), [4, 12])
  assert.deepEqual(marks.removed.map((r) => r.range.start.line), [4, 10])
  assert.equal(vscode.window.activeTextEditor === undefined || vscode.window.activeTextEditor.document === editor.document, true)
  await new Promise((r) => setTimeout(r, 1000))
  if (process.platform === 'linux') require('child_process').spawnSync('import', ['-window', 'root', process.env.SMOKE_SHOT])
}
