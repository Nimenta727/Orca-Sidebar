'use strict'
// Change tracking and worktrees. Snapshots use a private index and object folder, so the person's
// staged files, commits and stashes are never touched.
const fs = require('fs')
const os = require('os')
const path = require('path')
const { spawn } = require('child_process')
const { cleanEnv } = require('./env')

const EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904'
const SKIP_WITHOUT_GITIGNORE = ['node_modules/', '.venv/', 'venv/', '__pycache__/', '.git/', 'dist/', 'build/', 'target/', '.idea/', '.vs/', '*.o', '*.obj', '*.exe', '*.pdb', '']

function git(args, { cwd, env, input, buffer = false, timeout = 60000, ok = [0] } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn('git', args, { cwd, env: { ...cleanEnv(), GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C', ...env }, windowsHide: true })
    const out = []
    let err = ''
    const timer = setTimeout(() => child.kill(), timeout)
    child.stdout.on('data', (d) => out.push(d))
    child.stderr.on('data', (d) => (err = (err + d).slice(-4000)))
    child.stdin.on('error', () => {})
    child.on('error', (e) => {
      clearTimeout(timer)
      reject(Object.assign(new Error(e.code === 'ENOENT' ? 'Git was not found' : e.message), { code: e.code === 'ENOENT' ? 'no_git' : 'git' }))
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      if (!ok.includes(code)) return reject(Object.assign(new Error(err.trim() || `git ${args[0]} failed`), { code: 'git' }))
      const data = Buffer.concat(out)
      resolve(buffer ? data : data.toString('utf8'))
    })
    child.stdin.end(input)
  })
}

/** Source files are UTF-8, or often GBK on Chinese Windows. */
function decode(data) {
  for (const name of ['utf-8', 'gb18030']) {
    try {
      return new TextDecoder(name, { fatal: true }).decode(data)
    } catch {}
  }
  return data.toString('utf8')
}

async function repoRoot(dir) {
  try {
    const top = (await git(['rev-parse', '--show-toplevel'], { cwd: dir })).replace(/\r?\n$/, '')
    return top ? path.resolve(top) : null
  } catch (error) {
    if (error.code === 'no_git') throw error
    return null
  }
}

class Tracker {
  /** `store` is a folder of the extension's own, one per chat. */
  constructor(dir, store) {
    this.dir = dir
    this.store = store
    this.queue = Promise.resolve()
  }

  async init() {
    fs.mkdirSync(this.store, { recursive: true })
    const repo = await repoRoot(this.dir)
    this.isRepo = Boolean(repo)
    this.root = repo || path.resolve(this.dir)
    const index = path.join(this.store, 'index')
    if (repo) {
      const [objects, realIndex] = (await git(['rev-parse', '--git-path', 'objects', '--git-path', 'index'], { cwd: repo })).split(/\r?\n/).map((p) => path.resolve(repo, p))
      const own = path.join(this.store, 'objects')
      fs.mkdirSync(own, { recursive: true })
      this.env = { GIT_INDEX_FILE: index, GIT_OBJECT_DIRECTORY: own, GIT_ALTERNATE_OBJECT_DIRECTORIES: objects }
      // Starting from the real index means only changed files are hashed.
      if (!fs.existsSync(index) && fs.existsSync(realIndex)) fs.copyFileSync(realIndex, index)
    } else {
      const root = this.root
      if (root === path.parse(root).root || root === path.resolve(os.homedir())) {
        throw Object.assign(new Error('This folder is too broad to track'), { code: 'too_broad' })
      }
      const gitDir = path.join(this.store, 'shadow')
      if (!fs.existsSync(path.join(gitDir, 'HEAD'))) {
        await git(['init', '-q', '--bare', gitDir], { cwd: this.store })
        fs.mkdirSync(path.join(gitDir, 'info'), { recursive: true })
        fs.writeFileSync(path.join(gitDir, 'info', 'exclude'), SKIP_WITHOUT_GITIGNORE.join('\n'))
      }
      this.env = { GIT_DIR: gitDir, GIT_WORK_TREE: root, GIT_INDEX_FILE: index }
    }
    return this
  }

  run(args, options = {}) {
    const quiet = ['-c', 'core.fsmonitor=false', '-c', 'core.safecrlf=false', '-c', 'core.hooksPath=/dev/null', '-c', 'core.quotePath=false']
    return git([...quiet, ...args], { cwd: this.root, env: this.env, ...options })
  }

  /** The folder's content right now, as a tree ID. Ignored files are left out. */
  snapshot() {
    const work = async () => {
      // A file may vanish while git reads it; --ignore-errors then exits 1 with the rest recorded.
      await this.run(['add', '-A', '--ignore-errors', '.'], { ok: [0, 1] })
      return (await this.run(['write-tree'])).trim()
    }
    const result = this.queue.then(work)
    this.queue = result.catch(() => {})
    return result
  }

  async has(tree) {
    try {
      await this.run(['cat-file', '-e', `${tree}^{tree}`])
      return true
    } catch {
      return false
    }
  }

  async changes(base, current) {
    if (base === current) return []
    const [names, counts] = await Promise.all([
      this.run(['diff-tree', '-r', '-z', '--no-renames', '--name-status', base, current]),
      this.run(['diff-tree', '-r', '-z', '--no-renames', '--numstat', base, current])
    ])
    const stats = new Map()
    for (const record of counts.split('\0').filter(Boolean)) {
      const [added, removed, ...rest] = record.split('\t')
      stats.set(rest.join('\t'), { added: added === '-' ? null : Number(added), removed: removed === '-' ? null : Number(removed) })
    }
    const fields = names.split('\0').filter(Boolean)
    const files = []
    for (let i = 0; i + 1 < fields.length; i += 2) {
      files.push({ status: fields[i][0], path: fields[i + 1], ...(stats.get(fields[i + 1]) || { added: null, removed: null }) })
    }
    return files
  }

  /** What differs in one file: where the new lines are (`start` is 1-based) and the lines that were there before. */
  async hunks(from, to, file) {
    const data = await this.run(['diff-tree', '-r', '-p', '-U0', '--inter-hunk-context=0', '--no-color', '--no-renames', '--no-ext-diff', '--no-textconv', from, to, '--', `:(literal,top)${file}`], { buffer: true })
    const hunks = []
    for (const line of decode(data).split('\n')) {
      const m = /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/.exec(line)
      if (m) hunks.push({ start: Number(m[1]), count: m[2] === undefined ? 1 : Number(m[2]), before: [] })
      else if (hunks.length && line[0] === '-') hunks[hunks.length - 1].before.push(line.slice(1).replace(/\r$/, ''))
    }
    return hunks
  }

  /** Files whose path ends this way. */
  async endingWith(tail) {
    return (await this.run(['ls-files', '-z', '--full-name', '--', `:(top,glob)**/${tail.replace(/[\\*?[\]]/g, '\\$&')}`])).split('\0').filter(Boolean)
  }

  async entry(tree, file) {
    const line = await this.run(['ls-tree', '-z', tree, '--', `:(literal,top)${file}`]).catch(() => '')
    const m = /^(\d+) (\w+) ([0-9a-f]+)\t/.exec(line)
    return m ? { mode: m[1], type: m[2], id: m[3] } : null
  }

  /** A file as it was, with the line endings it has on disk; null when it did not exist. */
  async read(tree, file) {
    const entry = await this.entry(tree, file)
    if (!entry || entry.type !== 'blob') return null
    return this.run(['cat-file', '--filters', `${tree}:${file}`], { buffer: true })
  }

  async restore(tree, file) {
    const target = path.resolve(this.root, file)
    if (!target.startsWith(this.root + path.sep)) throw new Error('Path is outside the folder')
    const entry = await this.entry(tree, file)
    if (!entry) return fs.promises.rm(target, { force: true })
    if (entry.type !== 'blob' || entry.mode === '120000') throw new Error(`Cannot restore ${file}: not a regular file`)
    const data = await this.read(tree, file)
    await fs.promises.mkdir(path.dirname(target), { recursive: true })
    await fs.promises.writeFile(target, data)
    if (entry.mode === '100755' && process.platform !== 'win32') await fs.promises.chmod(target, 0o755)
  }

  patch(base, current) {
    return this.run(['diff-tree', '-r', '-p', '--binary', '--full-index', '--no-renames', '--no-ext-diff', '--no-textconv', base, current], { buffer: true })
  }
}

/** A sibling folder keeps the copy out of the project's own file tree and search. */
async function createWorktree(root, name) {
  try {
    await git(['rev-parse', '--verify', 'HEAD'], { cwd: root })
  } catch (error) {
    throw error.code === 'no_git' ? error : Object.assign(new Error('The repository has no commits yet'), { code: 'no_commit' })
  }
  const dir = path.join(path.dirname(root), `${path.basename(root)}-worktrees`, name)
  const branch = `agent/${name}`
  await git(['worktree', 'add', '-b', branch, dir, 'HEAD'], { cwd: root, timeout: 300000 })
  return { dir, branch, main: root }
}

async function removeWorktree({ dir, branch, main }) {
  if (fs.existsSync(dir)) await git(['worktree', 'remove', '--force', dir], { cwd: main, timeout: 300000 })
  else await git(['worktree', 'prune'], { cwd: main })
  await git(['branch', '-D', branch], { cwd: main }).catch(() => {})
}

/** All or nothing: checked first, then written as ordinary uncommitted changes. */
async function applyPatch(root, patch) {
  if (!patch.length) return
  try {
    await git(['apply', '--check', '--whitespace=nowarn', '-'], { cwd: root, input: patch })
  } catch (error) {
    throw Object.assign(new Error(error.message), { code: 'conflict' })
  }
  await git(['apply', '--whitespace=nowarn', '-'], { cwd: root, input: patch })
}

module.exports = { EMPTY_TREE, git, repoRoot, Tracker, createWorktree, removeWorktree, applyPatch }
