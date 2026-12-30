// Node 24, e.g. node scripts/street-stock.mjs badlands
// Price the exact fixed worker orders as independent lossless release entries.
// Generation and inflation are CPU costs on this host, not time saved at launch.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { cpus, totalmem } from 'node:os'
import { gzipSync, gunzipSync } from 'node:zlib'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name))
        name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
    }
    return next(name, context)
  },
})

let reply
globalThis.self = { postMessage({ part }, { transfer }) { reply = { part, transfer } } }
await import('../src/sandbox/view/streetModels.worker.ts')
const { wallPlans, wallBytes } = await import('../src/sandbox/view/streetWarm.ts')
hooks.deregister()

function measure(design, id) {
  reply = undefined
  const before = performance.now()
  self.onmessage({ data: { id, design } })
  const buildMs = performance.now() - before
  const { part, transfer } = reply
  const bytes = transfer.reduce((n, a) => n + a.byteLength, 0)
  const encode = performance.now()
  const metadata = JSON.stringify({ design, part }, (_, value) => {
    if (!ArrayBuffer.isView(value)) return value
    const buffer = transfer.indexOf(value.buffer)
    assert(buffer >= 0, 'missing transferable field')
    return { buffer, type: value.constructor.name, length: value.length, offset: value.byteOffset }
  })
  // Include lamp lists, optical flags and array boundaries as well as the
  // bytes of every prepared vertex/index stream. One record per request.
  const header = Buffer.from(JSON.stringify(transfer.map(b => b.byteLength)) + '\n' + metadata + '\n')
  const packet = Buffer.concat([header, ...transfer.map(b => Buffer.from(b))])
  const compressed = gzipSync(packet, { level: 6 })
  const start = performance.now()
  const unpacked = gunzipSync(compressed)
  const inflateMs = performance.now() - start
  assert(packet.equals(unpacked))
  return { count: 1, bytes, packetBytes: packet.length, gzipBytes: compressed.length,
    buildMs, encodeMs: start - encode, inflateMs, triangles: part.data.indices.length / 3 }
}

function add(total, cost) {
  for (const [key, value] of Object.entries(cost)) total[key] = (total[key] ?? 0) + value
}
const themes = ['badlands', 'ice', 'alpine']
const requested = process.argv.slice(2)
for (const theme of requested.length ? requested : themes) {
  assert(themes.includes(theme))
  const fixed = {}, admitted = {}, groups = {}
  for (const [id, design] of [...wallPlans(theme)].entries()) {
    const cost = measure(design, id)
    const kind = 'section' in design ? design.section : 'basin' in design ? 'basins' : design.level ? 'walls' : 'profiles'
    add(groups[kind] ??= {}, cost)
    add(fixed, cost)
    if (fixed.bytes <= wallBytes) add(admitted, cost)
  }
  console.log(JSON.stringify({ theme, cpu: cpus()[0].model, cores: cpus().length, memory: totalmem(),
    node: process.version, wallBytes, fixed, admitted, groups }))
}
