'use strict'
const fs = require('fs')
const os = require('os')
const path = require('path')
const { runTests } = require('@vscode/test-electron')
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'osb-'))
fs.writeFileSync(path.join(dir, 'a.txt'), 'hello\n')
runTests({
  version: process.argv[2] || 'stable',
  extensionDevelopmentPath: path.join(__dirname, '..', '..'),
  extensionTestsPath: __dirname,
  extensionTestsEnv: { ORCA_SIDEBAR_HOME: fs.mkdtempSync(path.join(os.tmpdir(), 'osb-home-')), SMOKE_SHOT: path.join(process.cwd(), 'screen.png') },
  launchArgs: [dir, '--disable-extensions', '--disable-workspace-trust']
}).catch((error) => {
  console.error(error)
  process.exit(1)
})
