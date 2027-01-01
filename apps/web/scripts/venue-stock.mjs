// Produce only the two reduced forms. Run without --release to price each
// form against live fabrication on the same CPU, e.g. node scripts/venue-stock.mjs badlands
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { cpus, totalmem } from 'node:os'
import { fileURLToPath } from 'node:url'
import { gzipSync, gunzipSync } from 'node:zlib'
import { attributes, pack } from './venue-buffer.mjs'

const root = new URL('../', import.meta.url)
const inputs = new Set(['scripts/venue-stock.mjs', 'scripts/venue-buffer.mjs', 'package-lock.json'])
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    const resolved = next(name, context)
    if (resolved.url.startsWith(root.href + 'src/')) inputs.add(resolved.url.slice(root.href.length))
    return resolved
  },
})
const from = '../src/sandbox/streetscape/promenade/'
const { fabricate } = await import(from + 'workshop.ts')
const { furniture, reduce, selection } = await import(from + 'forms.ts')
const { stockKey, unpack } = await import(from + 'stock.ts')
hooks.deregister()

const release = process.argv[2] === '--release'
const streams = [...Object.keys(attributes), 'idx']
const climates = ['badlands', 'alpine', 'ice']
function bake() {
  const stock = {}
  function measure(weather, venue, form, build, body) {
    const start = performance.now(), plan = body && selection(body, form)
    const parts = build(plan)
    const buildMs = performance.now() - start
    if (release && !form) return parts
    const bytes = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength)
    const raw = form ? pack(parts, form === 1 ? plan : undefined) : Buffer.concat(streams.map(key => bytes(parts[key])))
    const compressed = gzipSync(raw, { level: 9 })
    const read = performance.now(), copy = gunzipSync(compressed)
    const inflateMs = performance.now() - read
    assert(raw.equals(copy))
    if (form) {
      const restored = unpack(venue, copy.buffer.slice(copy.byteOffset, copy.byteOffset + copy.length), form === 1 ? body : undefined)
      assert.equal(restored.idx.length, parts.idx.length)
      for (const [key, width] of Object.entries(attributes)) {
        const bits = a => new Uint32Array(a.buffer, a.byteOffset, a.length)
        const old = bits(parts[key]), now = bits(restored[key])
        for (let i = 0; i < parts.idx.length; i++)
          for (let k = 0; k < width; k++)
            assert.equal(now[restored.idx[i] * width + k], old[parts.idx[i] * width + k], key)
      }
      stock[stockKey(venue, weather, form)] = compressed.toString('base64')
    }
    if (!release) console.log(JSON.stringify({ weather, venue, form, triangles: parts.idx.length / 3,
      buildMs, bytes: raw.length, compressed: compressed.length, inflateMs }))
    return parts
  }
  const requested = release ? [] : process.argv.slice(2)
  for (const weather of requested.length ? requested : climates) {
    assert(climates.includes(weather))
    for (const venue of ['garden', 'porch', 'bar']) {
      if (venue === 'bar' && weather !== 'alpine') continue
      const full = measure(weather, venue, 0, () => fabricate(venue, weather))
      for (let form = furniture.forms.length - 1; form > 0; form--)
        measure(weather, venue, form, plan => reduce(full, form, plan), full)
    }
  }
  return JSON.stringify(stock)
}

// Derive the key from all actual imports, including the common lighting and
// reduction functions. No checkout paths or time stamps enter a release.
function stock() {
  const inputsHash = createHash('sha256').update(process.version)
  for (const file of [...inputs].sort()) inputsHash.update(file).update(readFileSync(new URL(file, root)))
  const key = inputsHash.digest('hex')
  const digest = (body) => createHash('sha256').update(key).update(body).digest('hex')
  const dir = new URL('artifacts/port-packages/', root)
  const file = fileURLToPath(new URL('venue-stock.json', dir))
  try {
    const cached = JSON.parse(readFileSync(file, 'utf8'))
    if (cached.key === key && cached.digest === digest(cached.body)) return cached.body
  } catch {
    // A missing or incomplete build cache has no authority over the release.
  }
  const body = bake()
  try {
    mkdirSync(dir, { recursive: true })
    const temp = file + '.' + process.pid
    writeFileSync(temp, JSON.stringify({ key, digest: digest(body), body }))
    renameSync(temp, file)
  } catch {
    // Builds in read-only source trees can still emit the generated stock.
  }
  return body
}

if (release) process.stdout.write(stock())
else {
  console.log(JSON.stringify({ model: cpus()[0].model, cores: cpus().length, ram: totalmem() }))
  bake()
}
