// Assembles Orca's own server and browser interface for one platform into runtime/, from an official
// Orca release. Every server file is checked against the hashes in that release's manifest.
//   node scripts/build-runtime.mjs --resources <Orca resources folder> --node <node binary> --target win32-x64
import { createHash } from 'node:crypto'
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

const { values: args } = parseArgs({ options: { resources: { type: 'string' }, node: { type: 'string' }, target: { type: 'string' }, out: { type: 'string', default: 'runtime' }, version: { type: 'string' } } })
const resources = resolve(args.resources)
const out = resolve(args.out)
const template = join(resources, 'orcad-template')
const manifest = JSON.parse(readFileSync(join(template, 'orcad-template.json'), 'utf8'))
if (manifest.schemaVersion !== 5) throw new Error(`Unknown Orca release layout: ${manifest.schemaVersion}`)
const target = manifest.targets[args.target]
if (!target) throw new Error(`This Orca release has no ${args.target}`)

const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex')
const executable = /(?:^|\/)(?:rg|spawn-helper|orca-provider-exec|journal-file-lock|orca-terminal-host|orca-sidecar)$/
function copy(from, to, expected, mode) {
  if (expected && sha256(from) !== expected) throw new Error(`${from} does not match the release manifest`)
  mkdirSync(dirname(to), { recursive: true })
  copyFileSync(from, to)
  if (mode) chmodSync(to, 0o755)
}

rmSync(out, { recursive: true, force: true })
const server = join(out, 'orcad')
const shared = manifest.packagedCommonPaths || {}
for (const [name, hash] of Object.entries(manifest.commonSha256)) {
  copy(shared[name] ? join(resources, shared[name]) : join(template, name), join(server, name), hash, executable.test(name))
}
for (const [name, hash] of Object.entries(target.files)) {
  const from = target.packagedRipgrep && name.startsWith('ripgrep/') ? join(resources, name) : join(template, 'targets', args.target, name)
  copy(from, join(server, name), hash, executable.test(name))
}
// The server refuses to start unless its version matches its content, hashed in Orca's own order:
// shared files with the platform's markers and watcher in place, then platform files, then phone pages.
const common = Object.keys(manifest.commonSha256)
const phone = common.filter((f) => f.startsWith('out/mobile-web/') && f !== 'out/mobile-web/manifest.json')
const placed = ['.server-target', '.runtime-node', 'node_modules/@parcel/watcher/watcher.node']
const order = common.filter((f) => !phone.includes(f)).flatMap((f) => (f === 'node_modules/@parcel/watcher/index.js' ? [placed[0], placed[1], f, placed[2]] : [f]))
order.push(...Object.keys(target.files).filter((f) => !placed.includes(f)), ...phone)
const content = createHash('sha256')
for (const file of order) content.update(readFileSync(join(server, file)))
const version = `0.1.0+${content.digest('hex').slice(0, 12)}`
writeFileSync(join(server, '.version'), `${version}\n`)

const nodeHash = readFileSync(join(server, '.runtime-node'), 'utf8').trim()
const nodeName = args.target.startsWith('win32') ? 'node.exe' : 'bin/node'
const nodePath = `runtimes/node-${nodeHash}/${nodeName}`
copy(resolve(args.node), join(out, nodePath), nodeHash, true)

// The interface as Orca serves it to browsers: only the files its list names.
const renderer = join(resources, 'app.asar.unpacked', 'out', 'renderer')
const listFile = '.orca-web-client-files.json'
const files = JSON.parse(readFileSync(join(renderer, listFile), 'utf8'))
for (const file of [...files, listFile]) copy(join(renderer, file), join(out, 'web', file))
if (!existsSync(join(out, 'web', 'web-index.html'))) throw new Error('The release has no browser interface')

// The one change to Orca's interface: a script ahead of it that fits it to a VS Code panel.
const portFile = 'assets/orca-sidebar-port.js'
copyFileSync(new URL('../media/port.js', import.meta.url), join(out, 'web', portFile))
const page = join(out, 'web', 'web-index.html')
const html = readFileSync(page, 'utf8')
const patched = html.replace('<head>', `<head>\n    <script src="./${portFile}"></script>`)
if (patched === html) throw new Error('Could not add the port script to the interface')
writeFileSync(page, patched)
writeFileSync(join(out, 'web', listFile), JSON.stringify([...files, portFile]))

writeFileSync(join(out, 'runtime.json'), `${JSON.stringify({ orca: args.version || '', orcad: version, target: args.target, node: nodePath }, null, 2)}\n`)
console.log(`${args.target}: ${Object.keys(manifest.commonSha256).length + Object.keys(target.files).length} server files verified, ${files.length} interface files`)
