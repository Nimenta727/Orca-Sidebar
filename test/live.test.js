'use strict'
// Whose change is marked, against what, and which file is named as being edited.
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { execFileSync } = require('child_process')
const { Live } = require('../lib/live')
const { fakeVscode } = require('./fake-vscode')

async function start(t) {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'orca live '))
  const dir = path.join(top, '项目')
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true })
  const g = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: dir })
  const file = path.join(dir, 'src', 'main.c')
  g('init', '-qb', 'main')
  g('config', 'core.autocrlf', 'false')
  fs.writeFileSync(file, 'one\ntwo\nthree\nfour\n')
  g('add', '.')
  g('commit', '-qm', 'x')
  let agents = []
  const server = { call: async () => ({ worktrees: [{ path: dir, displayName: 'x', agents }] }) }
  const opened = []
  const open = async () => {
    const live = new Live(server, path.join(top, 'store'))
    live.on('log', (text) => assert.fail(text))
    opened.push(live)
    await live.setFolders([dir])
    return { live, space: [...live.spaces.values()][0] }
  }
  t.after(async () => {
    // A last look at the folder may still be running.
    for (const live of opened) for (const space of live.spaces.values()) await space.busy
    fs.rmSync(top, { recursive: true, force: true, maxRetries: 5 })
  })
  const agent = (more) => (agents = more ? [{ paneKey: 'p', state: 'working', agentType: 'claude', updatedAt: Date.now(), ...more }] : [])
  return { dir, file, open, agent, ...(await open()) }
}

test('only what an agent changed is marked, counted from just before it', async (t) => {
  const { file, live, space, agent, open } = await start(t)
  fs.writeFileSync(file, 'one\ntwo\nthree\nfour\nmine\n')
  await live.refresh(space)
  assert.deepEqual(space.files.map((f) => f.path), ['src/main.c'])
  assert.equal(live.find(file), null, 'the person\'s own edit is not marked')

  agent({})
  await live.poll()
  await space.busy
  fs.writeFileSync(file, 'one\nTWO\nfour\nmine\n')
  await live.refresh(space)
  const found = live.find(file)
  assert.equal(found.path, 'src/main.c')
  const expected = [{ start: 2, count: 1, before: ['two', 'three'] }]
  assert.deepEqual(await live.hunks(space, found.path), expected)

  // Marks stay when the window is opened again.
  agent()
  const again = await open()
  assert.deepEqual(await again.live.hunks(again.space, 'src/main.c'), expected)

  // Undo does not come back as a new change, and leaves nothing marked.
  space.working = false
  await live.undo(space, 'src/main.c')
  assert.equal(fs.readFileSync(file, 'utf8'), 'one\ntwo\nthree\nfour\n')
  assert.equal(live.find(file), null)
})

test('keeping clears the marks, and GBK code stays readable', async (t) => {
  const { file, live, space, agent } = await start(t)
  fs.writeFileSync(file, Buffer.concat([Buffer.from('// '), Buffer.from([0xd6, 0xd0, 0xce, 0xc4]), Buffer.from('\r\nx\r\n')]))
  await live.refresh(space)
  agent({})
  await live.poll()
  await space.busy
  fs.writeFileSync(file, '// new\r\nx\r\n')
  await live.refresh(space)
  assert.deepEqual(await live.hunks(space, 'src/main.c'), [{ start: 1, count: 1, before: ['// 中文'] }])
  space.working = false
  await live.keep(space)
  assert.equal(live.find(file), null)
})

test('a folder opened through a link is one project, and files keep the name it was opened by', async (t) => {
  const { dir, file, live, agent } = await start(t)
  const link = `${dir}-link`
  fs.symlinkSync(dir, link, 'junction')
  const linked = new Live(live.server, path.join(path.dirname(dir), 'store2'))
  await linked.setFolders([path.join(link, 'src')])
  const [space] = linked.spaces.values()
  assert.equal(space.top, link)
  agent({ toolName: 'Edit', toolInput: file })
  live.server.call = async () => ({ worktrees: [{ path: path.join(dir, 'src'), agents: [{ paneKey: 'p', state: 'working', agentType: 'codex', updatedAt: Date.now(), toolName: 'Edit', toolInput: file }] }] })
  await linked.poll()
  assert.equal(linked.spaces.size, 1)
  assert.deepEqual(space.doing, [{ agent: 'Codex', name: 'main.c', path: 'src/main.c' }])
  await space.busy
  fs.appendFileSync(file, 'x\n')
  await linked.refresh(space)
  assert.equal(linked.find(path.join(link, 'src', 'main.c')).path, 'src/main.c')
  assert.equal(linked.find(file).path, 'src/main.c')
  await space.busy
})

test('names the file an agent is editing', async (t) => {
  const { file, live, space, agent } = await start(t)
  const says = async (more) => {
    agent(more)
    await live.poll()
    return space.doing
  }
  const main = [{ agent: 'Claude', name: 'main.c', path: 'src/main.c' }]
  assert.deepEqual(await says({ toolName: 'Edit', toolInput: file }), main)
  assert.deepEqual(await says({ toolName: 'write_to_file', toolInput: 'src/main.c' }), main)
  assert.deepEqual(await says({ toolName: 'Edit', toolInput: '…/src/main.c' }), main)
  assert.deepEqual(await says({ toolName: 'Write', toolInput: 'src/new.c' }), [{ agent: 'Claude', name: 'new.c', path: 'src/new.c' }])
  assert.deepEqual(await says({ toolName: 'Write', toolInput: path.join(os.homedir(), 'far.c') }), [{ agent: 'Claude', name: 'far.c', path: null }])
  assert.deepEqual(await says({ toolName: 'Read', toolInput: file }), [])
  assert.deepEqual(await says({ toolName: 'Bash', toolInput: 'rm x' }), [])
  // An edit made by a command is named once it is seen.
  fs.appendFileSync(file, 'x\n')
  await live.refresh(space)
  assert.deepEqual(await says({ toolName: 'Bash', toolInput: 'echo x >> src/main.c' }), main)
  assert.deepEqual(await says({ state: 'done', toolName: 'Edit', toolInput: file }), [])
})

test('deleted and replaced code is shown beside the line, and cannot break out of its box', async (t) => {
  const Module = require('module')
  const vs = fakeVscode(null)
  const original = Module._load
  Module._load = function (name, ...rest) { return name === 'vscode' ? vs : original.call(this, name, ...rest) }
  t.after(() => (Module._load = original))
  delete require.cache[require.resolve('../lib/marks')]
  const { Marks } = require('../lib/marks')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca marks '))
  t.after(() => fs.rmSync(dir, { recursive: true }))
  const file = path.join(dir, 'a.md')
  fs.writeFileSync(file, 'a\nb')
  const hunks = [{ start: 0, count: 0, before: ['', '```', '[x](command:evil)'] }, { start: 2, count: 1, before: ['B'] }, { start: 99, count: 3, before: [] }]
  let on = true
  const marks = new Marks({ s: require('../lib/strings').stringsFor('zh-cn'), on: () => on, find: () => ({ space: {}, path: 'a.md' }), hunks: async () => hunks, log: assert.fail })
  const editor = await vs.window.showTextDocument(vs.Uri.file(file))
  const { added, removed } = await marks.one(editor)
  assert.deepEqual(added.map((r) => [r.start.line, r.end.line]), [[1, 1], [1, 1]])
  assert.deepEqual(removed.map((r) => [r.range.start.line, r.renderOptions.after.contentText]), [[0, '已删除 3 行：```'], [1, '原：B']])
  assert.match(removed[0].hoverMessage.value, /\n````text\n\n```\n\[x\]\(command:evil\)\n````$/)
  assert.deepEqual(removed[0].hoverMessage.isTrusted, { enabledCommands: ['orcaSidebar.openDiff'] })
  on = false
  assert.deepEqual(await marks.one(editor), { added: [], removed: [] })
  marks.dispose()
})
