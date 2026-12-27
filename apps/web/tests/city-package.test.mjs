import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { gzipSync } from 'node:zlib'

const raw = Uint8Array.of(0, 0, 15, 7, 1, 31, 198, 255)
const bytes = gzipSync(raw)
const digest = v => createHash('sha256').update(v).digest('base64')
const manifest = {
  port: { city: { digest: digest(bytes), url: '/port.bin' } },
  corrupt: { city: { digest: digest(raw), url: '/bad.bin' } },
  roads: { url: '/roads.bin' },
}
const hooks = registerHooks({
  load(url, context, next) {
    if (url.endsWith('/simulation/releasePlans.ts'))
      return { format: 'module', shortCircuit: true, source: 'export default ' + JSON.stringify(manifest) }
    return next(url, context)
  },
})
const { releasedCity } = await import('../src/sandbox/simulation/releasedRoads.ts')
hooks.deregister()

test('only an active packaged port requests a city, in parallel with WASM startup', async (t) => {
  const urls = []
  t.mock.method(globalThis, 'fetch', async (url) => {
    urls.push(url)
    return new Response(bytes)
  })
  const { resolve, promise } = Promise.withResolvers()
  assert.equal(await releasedCity('unknown', promise), undefined)
  assert.equal(await releasedCity('roads', promise), undefined)
  const reading = releasedCity('port', promise)
  assert.deepEqual(urls, ['/port.bin'])
  resolve()
  assert.deepEqual(await reading, raw)
})

test('an interrupted, stale or incomplete release leaves the procedural planner available', async (t) => {
  const ready = Promise.resolve()
  const send = t.mock.method(globalThis, 'fetch', async () => new Response(bytes))
  assert.equal(await releasedCity('corrupt', ready), undefined)
  send.mock.mockImplementation(async () => new Response(raw))
  assert.equal(await releasedCity('corrupt', ready), undefined)
  send.mock.mockImplementation(async () => new Response(null, { status: 404 }))
  assert.equal(await releasedCity('port', ready), undefined)
  send.mock.mockImplementation(async () => { throw new Error('offline') })
  assert.equal(await releasedCity('port', ready), undefined)
})

test('a nearby chart uses the visible port and shares the current terrain cuts across its workers', async (t) => {
  const { worldFor, siteFor } = await import('../src/sandbox/simulation/worlds.ts')
  const { keepRoads, packageKey, roadsOf, roadSite } = await import('../src/sandbox/simulation/roadPlan.ts')
  const { foresee, summon } = await import('../src/sandbox/view/crew.ts')
  const mission = 'snowport'
  const home = worldFor({ mission, ...siteFor(mission) })
  const day = 78
  const [lat, lon] = home.place
  const near = worldFor({ mission: 'dune', place: [lat + 18_000, lon], globe: true, day })
  assert.equal(near.town, true)
  const port = roadSite(near)
  assert.deepEqual(port, { ...home, day })
  assert.equal(packageKey(port), JSON.stringify(home))
  assert.equal(roadSite(worldFor({ mission: 'dune' })), undefined)
  assert.deepEqual(roadSite(port), port)
  const workers = []
  const previous = globalThis.Worker
  globalThis.Worker = class {
    jobs = []
    constructor() { workers.push(this) }
    postMessage(q) { this.jobs.push(q) }
    terminate() {}
  }
  t.after(() => { globalThis.Worker = previous })
  keepRoads({ world: home, numbers: Float64Array.of(-1) })
  assert.equal(roadsOf(port), undefined)
  foresee(near)
  assert.ok(workers.length >= 3)
  for (const { jobs } of workers) {
    assert.equal(jobs[0].kind, 'roads')
    assert.equal(jobs[0].plan, undefined)
    assert.deepEqual(jobs[0].world, port)
    assert.deepEqual(jobs[1].world, near)
  }
  const numbers = Float64Array.of(1, 2, 3)
  keepRoads({ world: port, numbers })
  assert.equal(roadsOf({ ...port, place: near.place }), undefined)
  assert.equal(roadsOf({ ...port, globe: undefined }), undefined)
  const crew = summon(near, () => {}, assert.fail)
  await Promise.resolve()
  for (const { jobs } of workers) {
    const plans = jobs.filter(q => q.kind === 'roads')
    assert.equal(plans.length, 2)
    assert.deepEqual(plans[1].world, port)
    assert.deepEqual(plans[1].plan, numbers)
  }
  crew.dispose()
})

test('dev and repeated builds reuse only complete bakes from the matching WASM and encoder', async (t) => {
  const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = await import('node:fs')
  const { join } = await import('node:path')
  const { tmpdir } = await import('node:os')
  const { developmentRoads, releaseRoads } = await import('../scripts/releaseRoads.ts')
  const root = mkdtempSync(join(tmpdir(), 'gravity-ports-'))
  t.after(() => rmSync(root, { force: true, recursive: true }))
  const pkg = join(root, 'src/pkg')
  const simulation = join(root, 'src/sandbox/simulation')
  const id = join(simulation, 'releasePlans.ts')
  mkdirSync(pkg, { recursive: true })
  mkdirSync(simulation, { recursive: true })
  writeFileSync(join(root, 'package.json'), '{"type":"module"}')
  writeFileSync(join(simulation, 'roadEncoding.ts'), 'first')
  writeFileSync(join(pkg, 'gravity_bg.wasm'), 'original')
  writeFileSync(join(pkg, 'gravity.js'), `
    let builds = 0
    export function initSync() {}
    export function planned_roads() { return new Float64Array(9) }
    export function planned_city() { return Uint8Array.of(++builds) }
  `)
  const dev = () => JSON.parse(developmentRoads().load(id).slice('export default '.length))
  async function build() {
    const files = []
    await releaseRoads().load.call({ emitFile: item => files.push(item) }, id)
    return files.map(({ name, source }) => [name, digest(source)])
  }
  assert.deepEqual(dev(), {})
  const cold = await build()
  assert.equal(cold.length, 6)
  assert.deepEqual(await build(), cold)
  const entries = Object.values(dev())
  assert.equal(entries.length, 3)
  for (const entry of entries) {
    assert.match(entry.city.url, /^\/artifacts\/port-packages\/(ice|alpine|badlands)\/districts\.bin\?v=/)
    assert.ok(cold.some(([file, hash]) => file.startsWith('districts-') && hash === entry.city.digest))
  }
  writeFileSync(join(root, 'artifacts/port-packages/ice/districts.bin'), 'incomplete')
  assert.equal(Object.keys(dev()).length, 2)
  const newer = await build()
  assert.equal(newer.filter(([, hash], i) => cold[i][1] !== hash).length, 1)
  assert.equal(Object.keys(dev()).length, 3)
  writeFileSync(join(simulation, 'roadEncoding.ts'), 'second')
  assert.deepEqual(dev(), {})
  writeFileSync(join(simulation, 'roadEncoding.ts'), 'first')
  writeFileSync(join(pkg, 'gravity_bg.wasm'), 'different')
  assert.deepEqual(dev(), {})
})
