'use strict'
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { fakeVscode, activate } = require('./fake-vscode')
const { stringsFor } = require('../lib/strings')

test('the manifest, both languages and the code agree', () => {
  const pkg = require('../package.json')
  const vs = fakeVscode(null)
  activate(vs, path.join(__dirname, '..'))()
  assert.deepEqual([...vs.registered.keys()].sort(), pkg.contributes.commands.map((c) => c.command).sort())
  const [en, zh] = [require('../package.nls.json'), require('../package.nls.zh-cn.json')].map((o) => Object.keys(o).sort())
  assert.deepEqual(en, zh)
  assert.deepEqual([...new Set([...JSON.stringify(pkg).matchAll(/%([\w.]+)%/g)].map((m) => m[1]))].sort(), en)
  assert.deepEqual(Object.keys(stringsFor('zh-cn')).sort(), Object.keys(stringsFor('en')).sort())
})

test('Orca is downloaded only after the person agrees', async (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-agree-'))
  const before = process.env.ORCA_SIDEBAR_HOME
  process.env.ORCA_SIDEBAR_HOME = home
  const vs = fakeVscode(null)
  const stop = activate(vs, path.join(__dirname, '..'))
  t.after(() => {
    stop()
    before === undefined ? delete process.env.ORCA_SIDEBAR_HOME : (process.env.ORCA_SIDEBAR_HOME = before)
    fs.rmSync(home, { recursive: true, force: true })
  })
  const { webview } = vs.openPanel()
  await new Promise((r) => setTimeout(r, 100))
  assert.match(webview.html, /需要下载 Orca/)
  assert.match(webview.html, /Claude Agent SDK/)
  assert.ok(!fs.existsSync(path.join(home, 'runtime')), 'nothing is fetched before that')
})

test('the package holds no part of Orca but its license', () => {
  const ignored = fs.readFileSync(path.join(__dirname, '..', '.vscodeignore'), 'utf8').split('\n')
  assert.ok(ignored.includes('runtime/**'))
  assert.ok(fs.existsSync(path.join(__dirname, '..', 'licenses', 'ORCA-LICENSE')))
})
