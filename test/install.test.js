'use strict'
// Downloading, against a stand-in for GitHub.
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const os = require('os')
const path = require('path')
const zlib = require('zlib')
const { Installer, Remote, Zip } = require('../lib/install')

/** A zip with the given files, every other one compressed. */
function zipOf(files) {
  const parts = []
  const list = []
  let at = 0
  Object.entries(files).forEach(([name, text], i) => {
    const data = i % 2 ? zlib.deflateRawSync(text) : Buffer.from(text)
    const head = Buffer.alloc(30)
    head.writeUInt32LE(0x04034b50, 0)
    head.writeUInt16LE(Buffer.byteLength(name), 26)
    const row = Buffer.alloc(46)
    row.writeUInt32LE(0x02014b50, 0)
    row.writeUInt16LE(i % 2 ? 8 : 0, 10)
    row.writeUInt32LE(data.length, 20)
    row.writeUInt16LE(Buffer.byteLength(name), 28)
    row.writeUInt32LE(at, 42)
    parts.push(head, Buffer.from(name), data)
    list.push(row, Buffer.from(name))
    at += 30 + Buffer.byteLength(name) + data.length
  })
  const rows = Buffer.concat(list)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt32LE(rows.length, 12)
  end.writeUInt32LE(at, 16)
  return Buffer.concat([...parts, rows, end])
}

const serve = (data, broken = () => false) => {
  const get = async (_url, { headers }) => {
    get.asked++
    if (broken()) throw new TypeError('fetch failed')
    const [, start, end] = /bytes=(\d+)-(\d+)/.exec(headers.range)
    return new Response(data.subarray(Number(start), Number(end) + 1), { status: 206, headers: { 'content-range': `bytes ${start}-${end}/${data.length}` } })
  }
  get.asked = 0
  return get
}

const folder = (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-install-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}

test('single files come out of the zip, over a connection that breaks', async () => {
  const files = { 'a/one.txt': 'one', 'a/two.txt': 'two '.repeat(5000), 'three.txt': '三' }
  let calls = 0
  const get = serve(zipOf(files), () => ++calls === 2)
  const zip = await new Zip(new Remote('https://example.com/x.zip', { get })).open()
  const found = await zip.read(['three.txt', 'a/two.txt'])
  assert.deepEqual(Object.fromEntries(Object.entries(found).map(([k, v]) => [k, v.toString()])), { 'a/two.txt': files['a/two.txt'], 'three.txt': '三' })
  await assert.rejects(zip.read(['missing']), { code: 'changed' })
})

test('what was downloaded before is not downloaded again', async (t) => {
  const keep = folder(t)
  const data = Buffer.alloc(7 << 20, 'orca')
  const first = serve(data)
  assert.ok((await new Remote('https://example.com/y', { get: first, keep }).read(0, data.length - 1)).equals(data))
  assert.equal(first.asked, 3)
  const second = serve(data)
  assert.ok((await new Remote('https://example.com/y', { get: second, keep }).read(0, data.length - 1)).equals(data))
  assert.equal(second.asked, 0)

  // After a restart, even the list of files comes from what is kept.
  const zip = zipOf({ a: 'one', b: 'two' })
  const open = async (get) => (await (await new Zip(new Remote('https://example.com/z.zip', { get, keep })).open()).read(['b'])).b.toString()
  assert.equal(await open(serve(zip)), 'two')
  const later = serve(zip)
  assert.equal(await open(later), 'two')
  assert.equal(later.asked, 0)
})

test('a release with other contents is refused, and leaves nothing behind', async (t) => {
  const top = folder(t)
  const get = serve(zipOf({ 'Orca.app/Contents/Resources/orcad-template/orcad-template.json': '{"schemaVersion":5,"commonSha256":{},"targets":{}}' }))
  const installer = new Installer({ dir: path.join(top, '1.0.0'), get, pin: { orca: '1.0.0', url: 'https://example.com/z', manifestSha256: 'other', bytes: 1000 } })
  await assert.rejects(installer.install(), { code: 'changed' })
  assert.equal(installer.ready(), false)
  assert.deepEqual(fs.readdirSync(top), ['agreed'])
})
