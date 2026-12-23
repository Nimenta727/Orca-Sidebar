'use strict'
const test = require('node:test')
const assert = require('node:assert')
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

test('a package without its runtime says so', async () => {
  const vs = fakeVscode(null)
  const stop = activate(vs, path.join(__dirname, 'smoke'))
  const { webview } = vs.openPanel()
  await new Promise((r) => setTimeout(r, 100))
  assert.match(webview.html, /缺少 Orca 运行文件/)
  stop()
})
