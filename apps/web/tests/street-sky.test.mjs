// node --test tests/street-sky.test.mjs
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { gzipSync } from 'node:zlib'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|js|json)$/.test(name))
        name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
    }
    return next(name, context)
  },
  load(url, context, next) {
    if (url.includes('/src/sandbox/') && url.endsWith('.json'))
      return { format: 'module', shortCircuit: true, source: 'export default ' + readFileSync(new URL(url), 'utf8') }
    return next(url, context)
  },
})
const { decodeStreetSky, writeStreetSky, primeStreetSky, streetSkyFor, skyKey } =
  await import('../src/sandbox/view/streetSky.ts')
const { drawStock } = await import('../src/sandbox/view/streetStock.ts')
const { drawStreet } = await import('../src/sandbox/view/streetModels.ts')
const { advance, finish } = await import('../src/sandbox/view/slices.ts')
const { bakeVisibility } = await import('../src/sandbox/vessel/occlusion.ts')
const { prepareWorks } = await import('../src/sandbox/port/prepared.ts')
const { supplySky } = await import('../src/sandbox/vessel/buffers.ts')
const { roofStudy } = await import('../src/sandbox/urban/daylight/relief.ts')
const { dimensions } = await import('../src/sandbox/urban/chart.ts')
const { Streets } = await import('../src/sandbox/urban/batches.ts')
const saved = globalThis.self
const worker = globalThis.self = { postMessage(data) { this.result = data.part } }
await import('../src/sandbox/view/streetModels.worker.ts')
if (saved === undefined) delete globalThis.self
else globalThis.self = saved
hooks.deregister()

const profile = { theme: 'ice', family: 82, variant: 1, level: 0 }
const wall = { theme: 'ice', family: 60, variant: 0, level: 1 }
const channel = Float32Array.of(0.1, 0.9, 1)
const tiny = (theme = 'ice') => writeStreetSky(theme, new Map([
  [skyKey(profile), channel], [skyKey(wall), Float32Array.of(0.4)],
]))
function asset(data) {
  const file = gzipSync(new Uint8Array(data))
  return { url: 'data:application/octet-stream;base64,' + file.toString('base64'),
    digest: createHash('sha256').update(file).digest('base64') }
}
function survey(design) {
  const works = drawStock(design)
  works.fit()
  const { pos, norm, tint } = works.g.content()
  bakeVisibility(pos, works.g.idx, norm, tint)
  return Float32Array.from(tint.filter((_, i) => i % 4 === 3))
}

test('sky keys distinguish climates, leases and tiers, reject damaged layouts and never cover close-ups', () => {
  const book = decodeStreetSky('ice', tiny())
  assert.deepEqual(book.get(profile), channel)
  for (const change of [{ variant: 0 }, { variant: 5 }, { theme: 'alpine' }, { level: 1 }, { level: 2 }])
    assert.equal(book.get({ ...profile, ...change }), undefined)
  assert.equal(decodeStreetSky('badlands', tiny()), undefined)
  assert.equal(decodeStreetSky('ice', tiny().slice(0, -4)), undefined)
  for (const [index, value] of [[0, 0], [3, 0], [7, skyKey(profile)]]) {
    const data = tiny()
    new Uint32Array(data)[index] = value
    assert.equal(decodeStreetSky('ice', data), undefined)
  }
})

test('reuse one download, discard late and invalid responses and release the book on close', async t => {
  t.after(() => { for (const theme of ['ice', 'alpine']) streetSkyFor(theme)?.close() })
  const fetch = globalThis.fetch
  let reply, signal
  const spy = t.mock.method(globalThis, 'fetch', (url, options) => {
    if (url !== 'delayed') return fetch(url, options)
    signal = options.signal
    return new Promise(resolve => { reply = () => resolve(new Response(gzipSync(new Uint8Array(tiny())))) })
  })
  const old = primeStreetSky('ice', { ...asset(tiny()), url: 'delayed' })
  assert.equal(primeStreetSky('ice', asset(tiny())), old)
  assert.equal(spy.mock.callCount(), 1)
  const cancelled = streetSkyFor('ice')
  assert.equal(cancelled.get(profile), undefined)
  await primeStreetSky('alpine', asset(tiny('alpine')))
  assert(signal.aborted)
  reply()
  await old
  cancelled.close()
  assert.equal(cancelled.get(profile), undefined)
  const active = streetSkyFor('alpine'), model = { ...profile, theme: 'alpine' }
  assert.deepEqual(active.get(model), channel)
  active.close()
  assert.equal(active.get(model), undefined)
  assert.equal(streetSkyFor('alpine'), undefined)
  await primeStreetSky('ice', { ...asset(tiny()), digest: 'stale' })
  assert.equal(streetSkyFor('ice').get(profile), undefined)
})

test('shared sky and fallback produce the full original transfer including roof, lamps and panel data', t => {
  globalThis.self = worker
  t.after(() => { if (saved === undefined) delete globalThis.self; else globalThis.self = saved })
  for (const base of [profile, { ...wall, theme: 'alpine' }, { ...profile, theme: 'badlands', variant: 3 }]) {
    const { family, variant } = base
    const design = { ...base, roof: roofStudy(family, variant, ...dimensions(family, 0)) }
    const expected = finish(prepareWorks(drawStock(design), false, true))
    const sky = survey(base)
    assert(sky.some(v => v < 1))
    for (const input of [sky, sky.subarray(1), undefined]) {
      worker.result = undefined
      worker.onmessage({ data: { id: 1, design, sky: input } })
      assert.deepEqual(worker.result, expected)
    }
    // A different sky at the correct length must change the paint. This
    // negative control catches a test that unwittingly just bakes twice.
    const wrong = drawStock(design)
    supplySky(wrong.g, new Float32Array(sky.length))
    assert.notDeepEqual(finish(prepareWorks(wrong)).data.color, expected.data.color)
  }
})

for (const cores of [4, 8]) test('street preparation consumes only each needed channel and releases it, cores ' + cores, async t => {
  const engine = new NullEngine(), scene = new Scene(engine), root = new TransformNode('terminal', scene)
  const original = globalThis.Worker, jobs = []
  t.after(() => {
    streetSkyFor('ice')?.close()
    if (original === undefined) delete globalThis.Worker
    else globalThis.Worker = original
    scene.dispose()
    engine.dispose()
  })
  t.mock.getter(navigator, 'hardwareConcurrency', () => cores)
  globalThis.Worker = class {
    constructor(url) { assert(url.pathname.endsWith('streetModels.worker.ts'), 'unexpected rebake') }
    postMessage(data, transfer) {
      const copy = structuredClone(data, { transfer })
      assert.equal(data.sky.byteLength, 0)
      jobs.push({ copy, send: this.onmessage })
    }
    terminate() {}
  }
  const streets = new Streets(root, { material: new StandardMaterial('metal', scene) })
  const model = streets.part('shared', g => drawStreet(g, profile))
  model.street = profile
  const values = survey(profile)
  await primeStreetSky('ice', asset(writeStreetSky('ice', new Map([
    [skyKey(profile), values], [skyKey(wall), channel],
  ]))))
  const book = streetSkyFor('ice'), work = streets.prepare()
  if (cores === 8) {
    assert(!advance(work, Infinity))
    assert.equal(jobs.length, 1)
    const [{ copy, send }] = jobs
    assert.deepEqual(copy.sky, values)
    assert.equal(copy.sky.buffer.byteLength, values.byteLength)
    assert.deepEqual(book.get(wall), channel)
    send({ data: { id: copy.id, part: finish(prepareWorks(drawStock(profile), false, true)) } })
  }
  assert(advance(work, Infinity))
  assert.equal(streetSkyFor('ice'), undefined)
  assert.equal(book.get(profile), undefined)
  assert.deepEqual(model.mesh.getVerticesData('color'), finish(prepareWorks(drawStock(profile))).data.color)
})
