// Moves the extension to an official Orca release: reads it, checks that everything still fits, and writes orca.json.
//   node scripts/update-orca.mjs 1.4.320 24.22.3
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { Remote, Zip, serverFiles, readManifest, readWeb, digestOf, sha256 } = require('../lib/install.js')
const { fitInterface, entryOf, WEB_LIST } = require('../lib/interface.js')

const [orca, node] = process.argv.slice(2)
if (!orca || !node) throw new Error('usage: update-orca.mjs <Orca version> <Node.js version that Orca uses>')
const url = `https://github.com/stablyai/orca/releases/download/v${orca}/Orca-${orca}-arm64-mac.zip`
let read = 0
const zip = await new Zip(new Remote(url, { onBytes: (n) => (read += n) })).open()
const { data, manifest } = await readManifest(zip)
const web = await readWeb(zip)
const html = web['web-index.html'].toString()
fitInterface(html, web[entryOf(html)].toString(), web[WEB_LIST].toString())
const server = serverFiles(manifest, 'win32-x64')
const runs = zip.plan(Object.values(server).map((f) => f.from))
const archive = new Remote(`https://registry.npmjs.org/node-win-x64/-/node-win-x64-${node}.tgz`)
// For the progress display only, so one platform stands for all.
const bytes = read + runs.reduce((sum, run) => sum + run.end - run.start + 1, 0) + (await archive.length())
writeFileSync(new URL('../orca.json', import.meta.url), `${JSON.stringify({ orca, node, url, manifestSha256: sha256(data), webSha256: digestOf(web), bytes }, null, 2)}\n`)
console.log(`Orca ${orca}: ${Object.keys(web).length} interface files, ${Object.keys(server).length} server files, about ${Math.round(bytes / 1e6)} MB`)
