// From apps/web, node scripts/flight-study/urban-sky.mjs alpine [census.json] [rounds] [--release]
// --release reads the packaged channels and exercises the actual worker.
// With no package flag, model the upper bound of baking every fixed asset.
// Model an optional asset of exact ambient visibility per vertex. Execute
// the production worker in-process with the full draw, fit, lighting and
// transfer path. The comparison bypasses only the twelve sky projections.
// These are serial CPU times. No claim about overlapped launch time or GPU.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { gzipSync, gunzipSync } from 'node:zlib'

const release = process.argv.includes('--release')
const [theme = 'alpine', census, rounds = '2'] = process.argv.slice(2).filter(a => a !== '--release')
assert(['alpine', 'ice', 'badlands'].includes(theme) && Number.isSafeInteger(+rounds) && +rounds >= 1)
const source = new URL('../../src/sandbox/', import.meta.url).href
const loader = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.startsWith(source)) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|js|json)$/.test(name))
        name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
    }
    return next(name, context)
  },
  load(url, context, next) {
    const read = () => readFileSync(new URL(url), 'utf8')
    if (url.startsWith(source) && url.endsWith('.json'))
      return { format: 'module', shortCircuit: true, source: 'export default ' + read() }
    if (url === source + 'view/streetWarm.ts')
      return { format: 'module-typescript', shortCircuit: true, source: read() + '\nexport {library, key}\n' }
    if (url === source + 'vessel/occlusion.ts')
      return { format: 'module-typescript', shortCircuit: true, source: read()
        .replace('export function* bakeSlices(', 'function* project(')
        + '\nexport function* bakeSlices(...args) {return yield* globalThis.bakeProbe(project,args)}\n' }
    return next(url, context)
  },
})
let reply, sky, captured, bakeMs
globalThis.self = {
  postMessage({ part }, { transfer }) { reply = { part, transfer } },
}
globalThis.bakeProbe = function* (project, args) {
  const [pos, , , tint, span, encoding, output] = args
  assert.equal(encoding, undefined)
  assert.equal(output, undefined)
  assert.equal(span, 30)
  const start = performance.now()
  if (sky) {
    assert.equal(sky.length, pos.length / 3)
    for (let i = 0; i < sky.length; i++) tint[i * 4 + 3] = sky[i]
  } else {
    yield* project(...args)
    bakeMs = performance.now() - start
    if (captured === null) {
      captured = new Float32Array(pos.length / 3)
      for (let i = 0; i < captured.length; i++) captured[i] = tint[i * 4 + 3]
    }
  }
}
const { library, key, warmLimit } = await import(source + 'view/streetWarm.ts')
const { decodeStreetSky } = await import(source + 'view/streetSky.ts')
const { roofStudy } = await import(source + 'urban/daylight/relief.ts')
await import(source + 'view/streetModels.worker.ts')
loader.deregister()

let book
if (release) {
  const root = 'artifacts/port-packages/'
  const manifest = JSON.parse(readFileSync(root + 'elevations.json', 'utf8'))
  const file = readFileSync(root + 'street-sky-' + theme + '.bin')
  assert.equal(createHash('sha256').update(file).digest('base64'), manifest.skies[theme])
  const raw = gunzipSync(file)
  book = decodeStreetSky(theme, raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length))
  assert(book)
  console.log(JSON.stringify({ theme, packageBytes: file.length, decodedBytes: raw.length }))
}

function run(design, input) {
  reply = undefined
  sky = release ? undefined : input
  bakeMs = 0
  const start = performance.now()
  self.onmessage({ data: { id: 0, design, sky: release ? input?.slice() : undefined } })
  const ms = performance.now() - start
  const hash = createHash('sha256')
  let bytes = 0
  const { data, panel, ...rest } = reply.part
  for (const buffer of reply.transfer) {
    hash.update(new Uint8Array(buffer))
    bytes += buffer.byteLength
  }
  hash.update(JSON.stringify(rest))
  return { ms, bakeMs, bytes, digest: hash.digest('hex') }
}

const groups = new Map([['fixed', [...library(theme)]]])
if (census) {
  const rows = JSON.parse(readFileSync(census, 'utf8')).filter(r => r.theme === theme)
  assert(rows.length, 'No such theme in census')
  groups.set('occupied', rows.map(({ family, variant, landmark, size }) => ({
    family, variant, theme, level: 0, roof: landmark ? undefined : roofStudy(family, variant, ...size),
  })))
}
for (const [group, designs] of groups) {
  const channels = []
  const samples = []
  let bytes = 0
  let outside = 0
  for (const design of designs) {
    captured = null
    const baseline = run(design)
    assert(captured && captured.length > 0, key(design))
    bytes += baseline.bytes
    // A fully warmed catalogue has finished only the prefix which fits.
    // A slow warm worker can leave a longer tail, never a shorter one.
    const onPath = group === 'occupied' || (design.family !== undefined && bytes > warmLimit)
    if (onPath) outside++
    const channel = release ? book.get(design) : captured
    if (release) {
      assert.equal(!!channel, onPath, 'Unexpected release coverage ' + key(design))
      if (channel) assert.deepEqual(channel, captured, 'Release differs from live sky ' + key(design))
    }
    if (channel) channels.push(Buffer.from(channel.buffer, channel.byteOffset, channel.byteLength))
    captured = undefined
    for (let i = 0; i < +rounds; i++) {
      const [normal, cached] = i % 2 === 0
        ? [run(design), run(design, channel)]
        : [run(design, channel), run(design)].reverse()
      assert.equal(normal.digest, baseline.digest, 'Unstable baseline ' + key(design))
      assert.equal(cached.digest, baseline.digest, 'Cached output changed ' + key(design))
      if (release && onPath) assert.equal(cached.bakeMs, 0, 'Worker rebaked ' + key(design))
      samples.push({ onPath, normal: normal.ms, cached: cached.ms, sky: normal.bakeMs })
    }
  }
  const raw = Buffer.concat(channels)
  const packed = gzipSync(raw)
  const t = performance.now()
  const inflated = gunzipSync(packed)
  const inflateMs = performance.now() - t
  assert(raw.equals(inflated))
  const meanTotal = (field, tail = false) =>
    samples.reduce((s, row) => s + (tail && !row.onPath ? 0 : row[field]), 0) / +rounds
  const peak = field => Math.max(...samples.map(row => row[field]))
  console.log(JSON.stringify({ theme, group, release, orders: designs.length, rounds: +rounds,
    transferBytes: bytes, skyBytes: raw.length, gzipBytes: packed.length, inflateMs,
    liveMs: meanTotal('normal'), bakeMs: meanTotal('sky'), cachedMs: meanTotal('cached'),
    outsideWarmQueue: { orders: outside, liveMs: meanTotal('normal', true),
      bakeMs: meanTotal('sky', true), cachedMs: meanTotal('cached', true) },
    livePeakMs: peak('normal'), cachedPeakMs: peak('cached'), identical: samples.length }))
}
