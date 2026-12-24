'use strict'
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { Server } = require('../lib/server')

test("the person's own Codex comes before one that another extension brings", (t) => {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-path-'))
  const before = process.env.PATH
  t.after(() => {
    process.env.PATH = before
    fs.rmSync(top, { recursive: true, force: true })
  })
  const bundled = path.join(top, '.vscode', 'extensions', 'openai.chatgpt', 'bin')
  const own = path.join(top, 'npm')
  for (const dir of [bundled, own]) {
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, 'codex'), '')
  }
  const found = () => {
    const { env } = new Server({ runtime: top, home: top })
    return env[Object.keys(env).find((k) => k.toLowerCase() === 'path')].split(path.delimiter).filter((dir) => dir.startsWith(top))
  }
  process.env.PATH = [bundled, own].join(path.delimiter)
  assert.deepEqual(found(), [own])
  process.env.PATH = bundled
  assert.deepEqual(found(), [bundled])
})
