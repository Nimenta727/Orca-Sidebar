'use strict'
// Gets Orca from its own official release, and Node.js from the npm registry, onto this computer.
// Neither is part of this extension. Only the files needed here are read out of the release's zip,
// and every one of them is checked before it is used.
const fs = require('fs')
const path = require('path')
const zlib = require('zlib')
const { promisify } = require('util')
const { createHash } = require('crypto')
const { fitInterface, fitVersion, entryOf, WEB_LIST } = require('./interface')

const PIECE = 3 << 20
const TRIES = 8
const STALL = 15000
const RESOURCES = 'Orca.app/Contents/Resources/'
const TEMPLATE = `${RESOURCES}orcad-template/`
const WEB = `${RESOURCES}app.asar.unpacked/out/renderer/`
const PROGRAM = /(?:^|\/)(?:rg|spawn-helper|orca-provider-exec|journal-file-lock|orca-terminal-host|orca-sidecar|orca)$/

const sha256 = (data) => createHash('sha256').update(data).digest('hex')
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const coded = (code, message) => Object.assign(new Error(message), { code })

/** Orca's name for this computer, and the npm package with its Node.js. */
function platform() {
  const { platform: system, arch } = process
  const known = { 'win32-x64': 'node-win-x64', 'win32-arm64': 'node-win-arm64', 'darwin-x64': 'node-darwin-x64', 'darwin-arm64': 'node-bin-darwin-arm64', 'linux-x64': 'node-linux-x64', 'linux-arm64': 'node-linux-arm64' }[`${system}-${arch}`]
  const glibc = system !== 'linux' || process.report.getReport().header.glibcVersionRuntime
  if (!known || !glibc) throw coded('unsupported', `${system}-${arch}`)
  return { target: `${system}-${arch}${system === 'linux' ? '-glibc' : ''}`, node: known, program: system === 'win32' ? 'node.exe' : 'bin/node' }
}

/** One digest for a set of files, whatever their order. */
const digestOf = (files) => sha256(Object.keys(files).sort().map((name) => `${sha256(files[name])} ${name}\n`).join(''))

/** A file on the web, read in pieces. With a folder to keep them in, a broken download goes on where it stopped. */
class Remote {
  constructor(url, { keep, onBytes = () => {}, get = fetch } = {}) {
    Object.assign(this, { url, keep, onBytes, get })
  }

  async piece(start, end) {
    const kept = this.keep && path.join(this.keep, `${sha256(this.url).slice(0, 8)}-${start}-${end}`)
    if (kept) {
      const data = await fs.promises.readFile(kept).catch(() => null)
      if (data && end > start && data.length === end - start + 1) return this.onBytes(data.length), data
    }
    for (let attempt = 1; ; attempt++) {
      // A connection that goes quiet is given up and made again; a slow one may take its time.
      const stop = new AbortController()
      let timer
      const alive = () => {
        clearTimeout(timer)
        timer = setTimeout(() => stop.abort(new Error('No answer')), STALL)
      }
      try {
        alive()
        const reply = await this.get(this.url, { headers: { range: `bytes=${start}-${end}` }, signal: stop.signal })
        if (reply.status !== 206) throw new Error(`HTTP ${reply.status}`)
        this.size = Number(/\/(\d+)$/.exec(reply.headers.get('content-range') || '')?.[1]) || this.size
        const parts = []
        for await (const part of reply.body) {
          alive()
          parts.push(part)
        }
        const data = Buffer.concat(parts)
        if (data.length !== Math.min(end + 1, this.size) - start) throw new Error('The download was cut short')
        if (kept) {
          await fs.promises.writeFile(`${kept}.tmp`, data)
          await fs.promises.rename(`${kept}.tmp`, kept)
        }
        this.onBytes(data.length)
        return data
      } catch (error) {
        const why = error.cause ? `${error.message}: ${error.cause.code || error.cause.message}` : error.message
        if (attempt >= TRIES) throw coded('download', `${why} (${new URL(this.url).host})`)
        await pause(Math.min(1000 * 2 ** (attempt - 1), 10000))
      } finally {
        clearTimeout(timer)
        stop.abort()
      }
    }
  }

  /** The size of the whole file; kept too, since pieces read from disk do not tell it. */
  async length() {
    const kept = this.keep && path.join(this.keep, `${sha256(this.url).slice(0, 8)}-size`)
    if (!this.size && kept) this.size = Number(await fs.promises.readFile(kept, 'utf8').catch(() => 0))
    if (!this.size) {
      await this.piece(0, 0)
      if (!this.size) throw coded('download', `No size given (${new URL(this.url).host})`)
      if (kept) await fs.promises.writeFile(kept, String(this.size))
    }
    return this.size
  }

  /** Several pieces at once: a slow connection to GitHub is often slow per connection. */
  async read(start, end) {
    const pieces = []
    for (let at = start; at <= end; at += PIECE) pieces.push([at, Math.min(at + PIECE - 1, end)])
    const data = new Array(pieces.length)
    let next = 0
    const work = async () => {
      while (next < pieces.length) {
        const i = next++
        data[i] = await this.piece(...pieces[i])
      }
    }
    await Promise.all(Array.from({ length: Math.min(5, pieces.length) }, work))
    return Buffer.concat(data)
  }
}

/** The few parts of the zip format that Orca's release uses. */
class Zip {
  constructor(remote) {
    this.remote = remote
  }

  async open() {
    const size = await this.remote.length()
    const tail = await this.remote.read(Math.max(0, size - 65557), size - 1)
    const at = tail.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'))
    if (at < 0) throw coded('changed', 'Not a zip file')
    const length = tail.readUInt32LE(at + 12)
    const start = tail.readUInt32LE(at + 16)
    const list = await this.remote.read(start, start + length - 1)
    this.entries = new Map()
    const all = []
    for (let p = 0; p + 46 <= list.length && list.readUInt32LE(p) === 0x02014b50; ) {
      const name = list.readUInt16LE(p + 28)
      const entry = { method: list.readUInt16LE(p + 10), size: list.readUInt32LE(p + 20), start: list.readUInt32LE(p + 42) }
      this.entries.set(list.toString('utf8', p + 46, p + 46 + name), entry)
      all.push(entry)
      p += 46 + name + list.readUInt16LE(p + 30) + list.readUInt16LE(p + 32)
    }
    // What follows a file's data is not always the next file, but it never reaches past it.
    all.sort((a, b) => a.start - b.start).forEach((entry, i) => (entry.end = (all[i + 1] ? all[i + 1].start : start) - 1))
    return this
  }

  /** Neighbours are read together, small gaps included. */
  plan(names) {
    const wanted = names.map((name) => {
      const entry = this.entries.get(name)
      if (!entry) throw coded('changed', `The release has no ${name}`)
      return { name, ...entry }
    }).sort((a, b) => a.start - b.start)
    const runs = []
    for (const file of wanted) {
      const last = runs[runs.length - 1]
      if (last && file.start - last.end < 200000) {
        last.files.push(file)
        last.end = Math.max(last.end, file.end)
      } else runs.push({ start: file.start, end: file.end, files: [file] })
    }
    return runs
  }

  async read(names) {
    const out = {}
    for (const run of this.plan(names)) {
      const data = await this.remote.read(run.start, run.end)
      for (const file of run.files) {
        const head = file.start - run.start
        if (data.readUInt32LE(head) !== 0x04034b50) throw coded('changed', `Unreadable file: ${file.name}`)
        const from = head + 30 + data.readUInt16LE(head + 26) + data.readUInt16LE(head + 28)
        const raw = data.subarray(from, from + file.size)
        out[file.name] = file.method === 8 ? await promisify(zlib.inflateRaw)(raw) : raw
      }
    }
    return out
  }
}

/** One file out of an npm package. */
async function fromPackage(archive, name) {
  const tar = await promisify(zlib.gunzip)(archive)
  for (let p = 0; p + 512 <= tar.length && tar[p]; ) {
    const size = parseInt(tar.toString('latin1', p + 124, p + 136), 8)
    if (tar.toString('utf8', p, p + 100).replace(/\0.*$/s, '') === name) return tar.subarray(p + 512, p + 512 + size)
    p += 512 + Math.ceil(size / 512) * 512
  }
  throw coded('changed', `The package has no ${name}`)
}

/** Which files of the release this computer needs: { place here: { from: name in the zip, hash } }. */
function serverFiles(manifest, target) {
  const mine = manifest.targets[target]
  if (!mine) throw coded('unsupported', target)
  const shared = manifest.packagedCommonPaths || {}
  const files = {}
  for (const [name, hash] of Object.entries(manifest.commonSha256)) files[name] = { from: shared[name] ? RESOURCES + shared[name] : TEMPLATE + name, hash }
  for (const [name, hash] of Object.entries(mine.files)) files[name] = { from: mine.packagedRipgrep && name.startsWith('ripgrep/') ? RESOURCES + name : `${TEMPLATE}targets/${target}/${name}`, hash }
  return files
}

/** The server refuses to start unless its version matches its content, hashed in Orca's own order:
 *  shared files with the platform's markers and watcher in place, then platform files, then phone pages. */
function serverVersion(manifest, target, files) {
  const common = Object.keys(manifest.commonSha256)
  const phone = common.filter((f) => f.startsWith('out/mobile-web/') && f !== 'out/mobile-web/manifest.json')
  const placed = ['.server-target', '.runtime-node', 'node_modules/@parcel/watcher/watcher.node']
  const order = common.filter((f) => !phone.includes(f)).flatMap((f) => (f === 'node_modules/@parcel/watcher/index.js' ? [placed[0], placed[1], f, placed[2]] : [f]))
  order.push(...Object.keys(manifest.targets[target].files).filter((f) => !placed.includes(f)), ...phone)
  const content = createHash('sha256')
  for (const file of order) content.update(files[file])
  return `0.1.0+${content.digest('hex').slice(0, 12)}`
}

/** The interface as Orca serves it to browsers: only the files its own list names. */
async function readWeb(zip) {
  const list = (await zip.read([WEB + WEB_LIST]))[WEB + WEB_LIST]
  const names = JSON.parse(list)
  const found = await zip.read(names.map((name) => WEB + name))
  return { [WEB_LIST]: list, ...Object.fromEntries(names.map((name) => [name, found[WEB + name]])) }
}

async function readManifest(zip) {
  const name = `${TEMPLATE}orcad-template.json`
  const data = (await zip.read([name]))[name]
  const manifest = JSON.parse(data)
  if (manifest.schemaVersion !== 5) throw coded('changed', `Unknown Orca release layout: ${manifest.schemaVersion}`)
  return { data, manifest }
}

async function put(dir, files) {
  for (const [name, data] of Object.entries(files)) {
    const file = path.resolve(dir, name)
    if (!file.startsWith(path.resolve(dir) + path.sep)) throw coded('changed', `Bad file name: ${name}`)
    await fs.promises.mkdir(path.dirname(file), { recursive: true })
    await fs.promises.writeFile(file, data, { mode: PROGRAM.test(name) ? 0o755 : 0o644 })
  }
}

class Installer {
  /** `pin` names the release and the digests of its contents (orca.json); `dir` is where the result goes. */
  constructor({ dir, pin, get }) {
    Object.assign(this, { dir, pin, get, parent: path.dirname(dir) })
  }

  info() {
    try {
      return JSON.parse(fs.readFileSync(path.join(this.dir, 'runtime.json'), 'utf8'))
    } catch {
      return null
    }
  }

  ready() {
    return Boolean(this.info())
  }

  /** Someone who has agreed to the download once is not asked again for a newer Orca. */
  agreed() {
    return fs.existsSync(path.join(this.parent, 'agreed'))
  }

  install(onProgress = () => {}) {
    this.running = this.running || this.run(onProgress).finally(() => (this.running = null))
    return this.running
  }

  async run(onProgress) {
    const { target, node, program } = platform()
    fs.mkdirSync(this.parent, { recursive: true })
    fs.writeFileSync(path.join(this.parent, 'agreed'), '')
    const lock = path.join(this.parent, 'install.lock')
    while (!this.take(lock)) {
      // Another window is downloading already.
      await pause(500)
      if (this.ready()) return
    }
    const keep = path.join(this.parent, `download-${this.pin.orca}`)
    const fresh = `${this.dir}.new`
    try {
      if (this.ready()) return
      fs.rmSync(fresh, { recursive: true, force: true })
      fs.mkdirSync(keep, { recursive: true })
      let done = 0
      const options = { keep, get: this.get, onBytes: (n) => onProgress(Math.min((done += n) / this.pin.bytes, 0.99)) }
      const zip = await new Zip(new Remote(this.pin.url, options)).open()
      const { data, manifest } = await readManifest(zip)
      if (sha256(data) !== this.pin.manifestSha256) throw coded('changed', "Orca's list of files is not the expected one")

      const wanted = serverFiles(manifest, target)
      const found = await zip.read(Object.values(wanted).map((f) => f.from))
      const server = {}
      for (const [name, { from, hash }] of Object.entries(wanted)) {
        if (sha256(found[from]) !== hash) throw coded('changed', `${name} is not the expected file`)
        server[name] = found[from]
      }
      const version = serverVersion(manifest, target, server)
      server['.version'] = Buffer.from(`${version}\n`)

      const web = await readWeb(zip)
      if (digestOf(web) !== this.pin.webSha256) throw coded('changed', "Orca's interface is not the expected one")

      const archive = new Remote(`https://registry.npmjs.org/${node}/-/${node}-${this.pin.node}.tgz`, options)
      const binary = await fromPackage(await archive.read(0, (await archive.length()) - 1), `package/bin/${path.basename(program)}`)
      const nodeHash = server['.runtime-node'].toString().trim()
      if (sha256(binary) !== nodeHash) throw coded('changed', 'Node.js is not the expected program')

      await put(path.join(fresh, 'orcad'), server)
      await put(path.join(fresh, 'web'), web)
      await put(path.join(fresh, 'untouched'), { 'web-index.html': web['web-index.html'], 'entry.js': web[entryOf(web['web-index.html'].toString())], 'files.json': web[WEB_LIST] })
      // Orca's server looks for its Node.js in exactly this place.
      const nodePath = `runtimes/node-${nodeHash}/${program}`
      await put(fresh, { [nodePath]: binary })
      fs.chmodSync(path.join(fresh, nodePath), 0o755)
      this.fit(fresh)
      fs.writeFileSync(path.join(fresh, 'runtime.json'), `${JSON.stringify({ orca: this.pin.orca, orcad: version, target, node: nodePath }, null, 2)}\n`)
      fs.rmSync(this.dir, { recursive: true, force: true })
      // Virus scanners hold new programs for a moment.
      for (let attempt = 1; ; attempt++) {
        try {
          fs.renameSync(fresh, this.dir)
          break
        } catch (error) {
          if (attempt >= 20) throw error
          await pause(500)
        }
      }
      fs.rmSync(keep, { recursive: true, force: true })
      onProgress(1)
    } catch (error) {
      // Pieces that turned out wrong are not used a second time.
      if (error.code === 'changed') fs.rmSync(keep, { recursive: true, force: true })
      throw error
    } finally {
      fs.rmSync(lock, { force: true })
    }
  }

  take(lock) {
    try {
      fs.writeFileSync(lock, String(process.pid), { flag: 'wx' })
      return true
    } catch {
      let owner = 0
      try {
        owner = Number(fs.readFileSync(lock, 'utf8'))
        if (owner !== process.pid) process.kill(owner, 0)
      } catch (error) {
        if (error.code !== 'EPERM' && (owner || error.code !== 'ENOENT')) fs.rmSync(lock, { force: true })
      }
      return false
    }
  }

  /** Puts this extension's changes into the interface; a new version of the extension does so again, without a download. */
  fit(dir = this.dir) {
    const mark = path.join(dir, 'fitted')
    const version = fitVersion()
    if (fs.existsSync(mark) && fs.readFileSync(mark, 'utf8') === version) return
    const read = (name) => fs.readFileSync(path.join(dir, 'untouched', name), 'utf8')
    for (const [name, data] of Object.entries(fitInterface(read('web-index.html'), read('entry.js'), read('files.json')))) fs.writeFileSync(path.join(dir, 'web', name), data)
    fs.writeFileSync(mark, version)
  }

  /** Earlier versions of Orca that this extension downloaded. One still in use stays until next time. */
  tidy() {
    for (const name of fs.readdirSync(this.parent)) {
      if (!/^(download-)?\d+\.\d+\.\d+$/.test(name) || name === path.basename(this.dir) || name === `download-${this.pin.orca}`) continue
      try {
        fs.rmSync(path.join(this.parent, name), { recursive: true, force: true })
      } catch {}
    }
  }
}

module.exports = { Installer, Remote, Zip, platform, serverFiles, readManifest, readWeb, digestOf, sha256 }
