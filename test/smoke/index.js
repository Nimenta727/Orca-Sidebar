'use strict'
// Runs inside a real VS Code (see run.js): the panel must really show Orca's interface.
const assert = require('assert')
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
    assert.ok(Date.now() < end, 'Orca\'s interface appears in the panel')
    await new Promise((r) => setTimeout(r, 200))
  }
}
