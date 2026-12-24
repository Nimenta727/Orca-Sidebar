// Downloads Orca into runtime/ the way the extension does, for the tests:  node scripts/get-runtime.mjs
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const require = createRequire(import.meta.url)
const { Installer } = require('../lib/install.js')
const dir = fileURLToPath(new URL('../runtime/current', import.meta.url))
let shown = -1
await new Installer({ dir, pin: require('../orca.json') }).install((part) => {
  const tens = Math.floor(part * 10)
  if (tens > shown) console.log(`${(shown = tens) * 10}%`)
})
console.log(dir)
