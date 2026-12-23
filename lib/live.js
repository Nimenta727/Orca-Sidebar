'use strict'
// Watches the folders Orca's agents work in and reports each code change. No VS Code imports.
const crypto = require('crypto')
const fs = require('fs')
const path = require('path')
const { EventEmitter } = require('events')
const { Tracker, git } = require('./git')

const same = (a, b) => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b)

class Live extends EventEmitter {
  constructor(server, store) {
    super()
    this.server = server
    this.store = store
    this.file = path.join(store, 'bases.json')
    this.spaces = new Map()
    this.folders = []
    try {
      this.bases = JSON.parse(fs.readFileSync(this.file, 'utf8'))
    } catch {
      this.bases = {}
    }
  }

  save() {
    fs.mkdirSync(this.store, { recursive: true })
    fs.writeFileSync(this.file, JSON.stringify(this.bases))
  }

  /** Folders open in VS Code are tracked from the start, so an agent's first edit is never missed. */
  async setFolders(folders) {
    this.folders = folders
    await Promise.all(folders.map((dir) => this.track({ path: dir, name: path.basename(dir), main: true })))
  }

  /** One look at what Orca is running. */
  async poll() {
    const { worktrees } = await this.server.call('worktree.ps', { limit: 200 })
    const now = Date.now()
    this.rows = worktrees
    for (const row of worktrees) {
      if (row.isArchived || (row.hostId && row.hostId !== 'local') || !path.isAbsolute(row.path)) continue
      const agents = row.agents || []
      const known = [...this.spaces.values()].find((s) => same(s.path, path.resolve(row.path)))
      if (!known && !agents.length) continue
      const space = known || (await this.track({ path: row.path, name: row.displayName, repo: row.repo, main: row.isMainWorktree !== false }))
      if (!space) continue
      Object.assign(space, { name: row.displayName || space.name, repo: row.repo, agent: (agents[0] || {}).agentType || '' })
      const working = agents.some((a) => a.state === 'working' || a.state === 'blocked' || a.state === 'waiting')
      // A quick turn can start and end between two looks; its own time still tells.
      const last = Math.max(0, ...agents.map((a) => a.updatedAt || 0))
      if (last > (space.heard || 0)) {
        space.heard = last
        space.dirty = true
      }
      space.activeAt = working ? now : Math.max(space.activeAt, last)
      if (space.working !== working) {
        space.working = working
        space.dirty = true
        this.emit('state', space)
      }
      if (working || space.dirty) this.refresh(space)
    }
    for (const space of this.spaces.values()) {
      if (!fs.existsSync(space.path)) {
        this.spaces.delete(space.path)
        delete this.bases[space.path]
        this.emit('gone', space)
      }
    }
  }

  async track({ path: dir, name, repo, main }) {
    const key = path.resolve(dir)
    if (this.spaces.has(key)) return this.spaces.get(key)
    const space = { path: key, name, repo, main, files: [], working: false, activeAt: 0, ready: false }
    this.spaces.set(key, space)
    try {
      const id = crypto.createHash('sha256').update(key).digest('hex').slice(0, 16)
      space.id = id
      space.tracker = await new Tracker(key, path.join(this.store, id)).init()
      const saved = this.bases[key]
      if (saved && (await space.tracker.has(saved))) space.base = saved
      // A worktree Orca just made starts from its commit, whatever the agent managed to write already.
      else if (!main) space.base = (await git(['rev-parse', 'HEAD^{tree}'], { cwd: key })).trim()
      else space.base = await space.tracker.snapshot()
      this.bases[key] = space.base
      this.save()
      space.current = space.base
      space.ready = true
      this.emit('tracked', space)
      await this.refresh(space)
    } catch (error) {
      space.error = error
      this.emit('log', `${key}: ${error.message}`)
    }
    return space
  }

  /** Re-reads one folder; overlapping requests become one more pass. */
  refresh(space) {
    if (!space.ready) return Promise.resolve()
    if (space.busy) {
      space.again = true
      return space.busy
    }
    const pass = async () => {
      do {
        space.again = false
        space.dirty = false
        const previous = space.current
        const current = await space.tracker.snapshot()
        if (current === previous && space.shown === space.base) continue
        const files = await space.tracker.changes(space.base, current)
        // Old changes found at startup are not followed: no agent was active then.
        const latest = await space.tracker.changes(previous, current)
        Object.assign(space, { files, current, shown: space.base })
        this.emit('changes', space, { previous, current, latest })
      } while (space.again)
    }
    space.busy = pass()
      .catch((error) => this.emit('log', `${space.path}: ${error.message}`))
      .finally(() => (space.busy = null))
    return space.busy
  }

  requireIdle(space) {
    if (space.working) throw Object.assign(new Error('An agent is still working here'), { code: 'busy' })
  }

  /** Accepts everything so far; later changes are counted from here. */
  async keep(space) {
    this.requireIdle(space)
    space.base = this.bases[space.path] = await space.tracker.snapshot()
    this.save()
    await this.refresh(space)
  }

  async undo(space, file) {
    this.requireIdle(space)
    await this.refresh(space)
    for (const f of space.files.filter((x) => !file || x.path === file)) await space.tracker.restore(space.base, f.path)
    await this.refresh(space)
  }
}

module.exports = { Live }
