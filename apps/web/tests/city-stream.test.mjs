import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { advance, finish } from '../src/sandbox/view/slices.ts'
import { bakeVisibility } from '../src/sandbox/vessel/occlusion.ts'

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
const { Streets } = await import('../src/sandbox/urban/batches.ts')
const { Workshop } = await import('../src/sandbox/urban/admiralty/workshop.ts')
const { drawSection } = await import('../src/sandbox/urban/admiralty/drawing.ts')
const { prepareWorks } = await import('../src/sandbox/port/prepared.ts')
const { Works } = await import('../src/sandbox/port/kit.ts')
const { dimensions } = await import('../src/sandbox/urban/chart.ts')
const { roofStudy } = await import('../src/sandbox/urban/daylight/relief.ts')
const { drawStreet } = await import('../src/sandbox/view/streetModels.ts')
const { StreetQueue } = await import('../src/sandbox/view/streetQueue.ts')
hooks.deregister()

function crews(t) {
  const previous = globalThis.Worker
  const jobs = [], threads = []
  const machine = { cores: 8, jobs, threads }
  t.mock.getter(navigator, 'hardwareConcurrency', () => machine.cores)
  globalThis.Worker = class {
    constructor(url) {
      assert(url.pathname.endsWith('/streetModels.worker.ts'))
      threads.push(this)
    }
    postMessage({ id, design }) {
      const { onmessage } = this
      jobs.push({ id, design, reply: part => onmessage({ data: { id, part } }) })
    }
    terminate() { this.closed = true }
  }
  t.after(() => {
    if (previous === undefined) delete globalThis.Worker
    else globalThis.Worker = previous
  })
  return machine
}

test('street walls publish in order with identical roofs, lighting and material attributes', t => {
  const { jobs, threads } = crews(t)
  const engine = new NullEngine(), scene = new Scene(engine)
  const root = new TransformNode('capital', scene)
  const streets = new Streets(root, { material: new StandardMaterial('port metal', scene) })
  t.after(() => { scene.dispose(); engine.dispose() })
  const catalogue = [16, 52, 82].map((family, i) => {
    const roof = roofStudy(family, 0, ...dimensions(family, 0))
    const design = { theme: 'ice', family, variant: 0, level: +(i === 0), roof }
    const reference = streets.part('ordinary ' + i, g => drawStreet(g, design))
    finish(streets.load(reference))
    const building = streets.part('shared ' + i, () => assert.fail('drawing prepared twice'))
    building.street = design
    return { reference, building }
  })
  const prepare = streets.prepare()
  let signals = 0
  const run = () => advance(prepare, Infinity, undefined, () => signals++)
  assert.equal(run(), false)
  assert.equal(threads.length, 1)
  const send = ({ design, reply }) => {
    const g = new Works()
    drawStreet(g, design)
    reply(structuredClone(finish(prepareWorks(g, false, true))))
  }
  send(jobs[1])
  assert.equal(signals, 0)
  assert.equal(run(), false)
  assert.equal(root.getChildMeshes().length, catalogue.length)
  send(jobs[0])
  assert.equal(signals, 1)
  assert.equal(root.getChildMeshes().length, catalogue.length)
  send(jobs[2])
  assert.equal(signals, 1)
  assert(run())
  assert(threads[0].closed)
  assert.deepEqual(root.getChildMeshes().slice(3).map(m => m.name), catalogue.map(x => x.building.mesh.name))
  for (const { reference, building } of catalogue) {
    assert.equal(building.mesh.isVisible, false)
    assert.deepEqual(Array.from(building.mesh.getIndices()), Array.from(reference.mesh.getIndices()))
    for (const kind of reference.mesh.getVerticesDataKinds()) {
      assert.deepEqual(building.mesh.getVerticesData(kind), reference.mesh.getVerticesData(kind))
    }
  }
})

test('street preparation bounds lookahead, leaves busy orders to ordinary bakers and survives teardown', t => {
  const machine = crews(t)
  const { jobs, threads } = machine
  const designs = Array.from({ length: 30 }, (_, family) => ({ family, level: 0 }))
  function start() {
    let result
    function* open() { result = new StreetQueue(designs) }
    assert(advance(open(), Infinity))
    t.after(() => result.dispose())
    return result
  }
  machine.cores = 4
  assert(!start().claim(designs[0]))
  machine.cores = 8
  assert(!new StreetQueue(designs).claim(designs[0]), 'synchronous callers never wait')
  assert.equal(threads.length, 0)
  const queue = start()
  assert(!start().claim(designs[0]), 'an overlapping district cannot start a second lane')
  assert.equal(threads.length, 1)
  assert(!queue.claim(designs[4]))
  for (const job of jobs) job.reply({ name: job.id })
  assert.equal(jobs.length, 8)
  assert(!jobs.some(job => job.id === 4))
  assert.deepEqual(finish(queue.take(designs[0])), { name: 0 })
  assert.equal(jobs.length, 9)
  const pending = jobs.at(-1)
  let result = 'pending'
  function* receive() { result = yield* queue.take(pending.design) }
  const work = receive()
  let signals = 0
  assert(!advance(work, Infinity, undefined, () => signals++))
  threads[0].onerror()
  assert(threads[0].closed)
  assert.equal(signals, 1)
  pending.reply({ name: 'stale' })
  assert.equal(signals, 1)
  assert(advance(work, Infinity))
  assert.equal(result, undefined)
  const next = start()
  assert(next.claim(designs[0]))
  const abandoned = next.take(designs[0])
  assert(!advance(abandoned, Infinity, undefined, () => signals++))
  abandoned.return()
  jobs[9].reply({ name: 'cancelled' })
  assert.equal(signals, 1)
  next.dispose()
  assert(threads[1].closed)
})

test('a changing field of view uploads newly visible instances and reuses unchanged placements', t => {
  const engine = new NullEngine(), scene = new Scene(engine)
  const root = new TransformNode('capital', scene)
  scene.activeCamera = new FreeCamera('approach', Vector3.Zero(), scene)
  const streets = new Streets(root, { material: new StandardMaterial('port', scene) })
  t.after(() => { scene.dispose(); engine.dispose() })
  const part = streets.part('street', g => g.box(0x476a51, [0, 0, 0], [1, 2, 1]))
  finish(streets.load(part))
  let x = 0
  const frame = (...visible) => {
    assert(streets.begin({ x: x += 10, y: 0, z: 0 }))
    for (const [position, scale = 1] of visible) streets.stand(part, position, 0, 0, 1, 0, scale)
    streets.end()
  }
  frame([12])
  const { mesh } = part
  // Babylon updates only the current draw count. Mirror that GPU prefix
  // to catch newly exposed rows still containing an earlier camera view.
  const uploaded = mesh._thinInstanceDataStorage.matrixData.slice()
  let writes = 0
  t.mock.method(mesh._thinInstanceDataStorage.matrixBuffer, 'updateDirectly', (data, offset, rows) => {
    writes++
    uploaded.set(data.subarray(0, rows * 16), offset)
  })
  frame([12], [16], [24])
  assert.equal(mesh.thinInstanceCount, 3)
  assert.equal(uploaded[44], 24)
  frame([12], [16], [24])
  frame([12])
  frame()
  assert.equal(mesh.isVisible, false)
  assert.equal(mesh.isEnabled(), false)
  assert.equal(writes, 1)
  frame([12, 3], [16], [8])
  assert(mesh.isEnabled() && mesh.isVisible)
  assert.equal(writes, 2)
  assert.equal(uploaded[0], 3)
  assert.equal(uploaded[44], 8)
})

test('a near street waits for worker lighting and never exposes a partial model', t => {
  const previous = globalThis.Worker
  const jobs = []
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const material = new StandardMaterial('terminal shell', scene)
  const eye = new Vector3(1, 20, 12)
  scene.activeCamera = new FreeCamera('approach', eye, scene)
  const root = new TransformNode('street', scene)
  const streets = new Streets(root, { material })
  t.after(() => {
    scene.dispose()
    engine.dispose()
    if (previous === undefined) delete globalThis.Worker
    else globalThis.Worker = previous
  })
  globalThis.Worker = class {
    postMessage(q) {
      jobs.push(() => {
        const light = bakeVisibility(q.pos, q.tri, q.norm, q.rgba, q.span, q.encoding)
        const sky = Float64Array.from({ length: q.rgba.length / 4 }, (_, i) => q.rgba[4 * i + 3])
        this.onmessage({ data: { id: q.id, sky, light } })
      })
    }
    terminate() {}
  }

  let stages = 0
  function* floor(g) {
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < 35; i++) {
        g.heatedFloor(() => g.box(0x476a51, [i, 1, row], [.9, .1, .9]))
      }
      stages++
      yield
    }
  }

  const expected = streets.part('ordinary upload', floor)
  finish(streets.load(expected))
  assert.equal(jobs.length, 0)
  stages = 0
  const near = streets.part('close terminal', floor, true)
  assert.ok(streets.begin(eye))
  assert.equal(streets.request(near, 10), false)
  streets.end()

  // Advance a deterministic clock beyond budget at every interruption.
  let now = 0
  t.mock.method(performance, 'now', () => ++now)
  streets.stream()
  assert.equal(stages, 1)
  for (let i = 0; i < 12; i++) streets.stream()
  assert.equal(stages, 4)
  assert.equal(jobs.length, 1)
  assert.equal(near.mesh, undefined)
  assert.equal(root.getChildMeshes().length, 1)
  jobs.shift()()
  for (let i = 0; i < 12; i++) streets.stream()
  assert.ok(near.mesh)
  assert.equal(near.mesh.isVisible, false)
  assert.equal(near.mesh.parent, root)
  assert.deepEqual(near.mesh.getIndices(), expected.mesh.getIndices())
  for (const kind of expected.mesh.getVerticesDataKinds()) {
    assert.deepEqual(near.mesh.getVerticesData(kind), expected.mesh.getVerticesData(kind))
  }
  assert.ok(streets.begin(eye))
  assert.equal(streets.request(near, 10), true)
  streets.stand(near, 1, 0, 1, 1, 0)
  streets.end()
  assert.equal(near.mesh.isVisible, true)
  assert.equal(near.mesh.thinInstanceCount, 1)
})

test('late terminal replies cannot replace another drawing, and a failed worker keeps the authored fallback', t => {
  const previous = globalThis.Worker
  const pending = []
  globalThis.Worker = class {
    postMessage(order) {
      const complete = this.onmessage
      pending.push({ order, worker: this, complete })
    }
    terminate() { this.closed = true }
  }
  const factory = new Workshop()
  t.after(() => {
    factory.dispose()
    if (previous === undefined) delete globalThis.Worker
    else globalThis.Worker = previous
  })
  const job = { section: 'spine', level: 1, theme: 'ice', rise: 112 }
  const cancelled = factory.build({ ...job, section: 'apron' })
  assert.equal(advance(cancelled, 10), false)
  cancelled.return()
  assert.equal(pending[0].worker.closed, true)
  let result
  function* receive() { result = yield* factory.build(job) }
  const current = receive()
  assert.equal(advance(current, 10), false)
  pending[0].complete({ data: 'old' })
  assert.equal(advance(current, 10), false)
  const direct = transferable => {
    const g = new Works()
    finish(drawSection(g, job))
    return finish(prepareWorks(g, false, transferable))
  }
  const expected = direct(false)
  const prepared = direct(true)
  assert.ok(ArrayBuffer.isView(prepared.data.indices))
  pending[1].complete({ data: structuredClone(prepared) })
  assert.equal(advance(current, 10), true)
  result.data.indices = Array.from(result.data.indices)
  assert.deepEqual(result, expected)

  const failed = receive()
  assert.equal(advance(failed, 10), false)
  pending[2].worker.onerror()
  assert.equal(advance(failed, 10), true)
  assert.equal(result, undefined)
  assert.equal(pending[2].worker.closed, true)
  assert.equal(advance(receive(), 10), true)
  assert.equal(pending.length, 3)
})
