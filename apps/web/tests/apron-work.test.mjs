import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import '@babylonjs/core/Meshes/thinInstanceMesh.js'
import { apronWork, ApronWork } from '../src/sandbox/port/apronWork.ts'
import { pipelines } from '../src/sandbox/light/pipelineRegistry.ts'
import { trackCourse, trackFlight, viewCourse } from '../src/sandbox/renderer/motionDetail.ts'
import { finish } from '../src/sandbox/view/slices.ts'

const resolver = registerHooks({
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
const { Works, cream } = await import('../src/sandbox/port/kit.ts')
const { prepareWorks } = await import('../src/sandbox/port/prepared.ts')
const { Yard } = await import('../src/sandbox/port/fabrication.ts')
const { outfit } = await import('../src/sandbox/port/groundOps.ts')
const { motorDetail } = await import('../src/sandbox/port/apronModel.ts')
const { assignVehicle } = await import('../src/sandbox/port/traffic.ts')
const { raiseAtOnce } = await import('../src/sandbox/port/raise.ts')
const worker = {}, prior = globalThis.self
try {
  globalThis.self = worker
  await import('../src/sandbox/port/apronWork.worker.ts')
} finally {
  if (prior === undefined) delete globalThis.self
  else globalThis.self = prior
  resolver.deregister()
}

function replace(t, name, value) {
  const original = globalThis[name]
  globalThis[name] = value
  t.after(() => {
    if (original === undefined) delete globalThis[name]
    else globalThis[name] = original
  })
}

test('a worker transfers the exact bay and motor drawings, including colours, wheel tags and baked light', t => {
  replace(t, 'self', worker)
  const yard = new Yard(new Works())
  for (const site of ['copper', 'range', 'frost']) outfit(yard, site, [['work', 4, 0, 5, 0, 3]])
  yard.order('truck', () => {}, [0, 0, 0])
  yard.detail('truck', motorDetail('tanker', { paint: cream, variant: 0 }))
  let n = 0
  for (const { detail } of yard.parts()) {
    const g = new Works()
    detail.create(g)
    const expected = finish(prepareWorks(g, false, true))
    let received
    worker.postMessage = (packet, options) => {
      assert.equal(packet.bytes, options.transfer.reduce((s, b) => s + b.byteLength, 0))
      assert(packet.bytes > 0 && packet.bytes < 24 * 1024 ** 2)
      received = structuredClone(packet, options)
      assert(options.transfer.every(b => b.byteLength === 0))
    }
    worker.onmessage({ data: structuredClone(detail.model) })
    assert.deepEqual(received.part, expected)
    n++
  }
  assert.equal(n, 4)
})

function defer(t) {
  const messages = []
  replace(t, 'Worker', class {
    postMessage(model) {
      messages.push({ model, worker: this, send: this.onmessage, fail: this.onerror })
    }
    terminate() { this.closed = true }
  })
  return messages
}

test('one queue across two yards prioritizes the subject and admits just one ready upload per frame', async t => {
  let dispose
  const messages = defer(t), scene = { onDisposeObservable: { addOnce(fn) { dispose = fn } } }, q = apronWork(scene)
  assert.equal(apronWork(scene), q)
  const truck = {}, pump = {}
  q.approach(pump, 127, 80 ** 2, false, 0)
  q.approach(truck, 55, 16 ** 2, false, 0)
  await Promise.resolve()
  assert.equal(messages.length, 1)
  assert.equal(messages[0].model, truck)
  messages[0].send({ data: { part: 'cab', bytes: 8 } })
  assert.equal(messages[1].model, pump)
  assert.equal(messages[0].worker, messages[1].worker)
  messages[1].send({ data: { part: 'valve', bytes: 4 } })
  assert.equal(q.approach(truck, 55, 256, false, 0), undefined)
  assert.equal(q.approach(truck, 55, 256, true, 1), 'cab')
  assert.equal(q.approach(pump, 127, 6400, true, 1), undefined)
  assert.equal(q.approach(pump, 127, 6400, true, 2), 'valve')
  dispose()
  assert(messages[0].worker.closed)
})

test('a full stationary cache does not rebuild the same distant model on every update', async t => {
  const messages = defer(t), q = new ApronWork(), a = {}, b = {}
  q.approach(a, 60, 16, false, 0)
  q.approach(b, 60, 100, false, 0)
  await Promise.resolve()
  messages[0].send({ data: { part: 'a', bytes: 18 * 1024 ** 2 } })
  messages[1].send({ data: { part: 'b', bytes: 7 * 1024 ** 2 } })
  for (let i = 1; i < 20; i++) {
    q.approach(b, 60, 100, false, i)
    await Promise.resolve()
  }
  assert.equal(messages.length, 2)
  q.approach(b, 60, 1, true, 20)
  await Promise.resolve()
  messages[2].send({ data: { part: 'b', bytes: 7 * 1024 ** 2 } })
  assert.equal(q.approach(b, 60, 1, true, 21), 'b')
  q.forget(a)
  q.dispose()
})

test('a chart change rejects a late parcel and a worker error admits a single local rebuild', async t => {
  const messages = defer(t), q = new ApronWork(), a = {}
  q.approach(a, 60, 400, true, 0)
  await Promise.resolve()
  q.approach(a, 60, Infinity, false, 1)
  assert(messages[0].worker.closed)
  q.approach(a, 60, 400, true, 2)
  await Promise.resolve()
  messages[0].send({ data: { part: 'old', bytes: 4 } })
  assert.equal(q.approach(a, 60, 400, true, 3), undefined)
  messages[1].fail()
  assert(messages[1].worker.closed)
  assert.equal(q.approach(a, 60, 400, false, 4), undefined)
  assert.equal(q.approach(a, 60, 400, true, 4), null)
  assert.equal(q.approach({}, 60, 400, true, 4), undefined)
  assert.equal(q.approach({}, 60, 400, true, 5), null)
})

test('a tanker camera keeps its own course as the ship crosses the two speed bands', () => {
  const scene = {}, truck = t => [2 * t, 0, -3 * t, 2]
  for (const [t, speed] of [[0, 94.46], [5.6, 65], [6.7, 61.98]]) {
    const tracked = trackCourse(truck, t, truck(t), 1)
    const sample = trackFlight(scene, t, viewCourse([speed, 0, 0], tracked))
    assert(Math.abs(sample.speed - Math.sqrt(13)) < 1e-10)
    assert.equal(sample.tier, 0)
    assert.equal(sample.handover, 0)
  }
  const ship = [102, 4, 7]
  const halfway = trackCourse(truck, 0, truck(0), .5)
  assert.deepEqual(viewCourse(ship, halfway), [52, 2, 2])
  assert.equal(viewCourse(ship), ship)
  assert.equal(trackFlight(scene, 6.7, viewCourse(ship)).tier, 1)
})

test('braking keeps the vehicle and its wheel phase in the road batch until the replacement arrives', async t => {
  const engine = new NullEngine(), scene = new Scene(engine)
  const root = new TransformNode('apron', scene)
  const eye = new FreeCamera('tracking', new Vector3(0, 1, -10), scene)
  t.after(() => { root.dispose(); scene.dispose(); engine.dispose() })
  const moving = s => [s, 0, 0], parked = () => [70, 0, 0]
  assignVehicle(moving, 'tanker', s => s)
  const body = g => g.box(0x664422, [0, 1, 0], [2, 2, 5])
  const yard = new Yard(new Works())
  yard.motion('vehicles', body, moving, parked)
  yard.detail('vehicles', { model: {}, create: () => assert.fail('blocked the active frame') }, 55)
  const standing = raiseAtOnce(yard, root, { material: null, apron: null, street: null })
  const messages = defer(t)
  pipelines.set(scene, {})
  eye.getViewMatrix(true)
  const step = (time, speed, tracked) => {
    trackFlight(scene, time, viewCourse([speed, 0, 0], tracked))
    standing.update(time, true)
  }
  const road = scene.getMeshByName('vehicles • launch facilities')
  const name = 'vehicles • close • launch facilities'
  step(0, 94)
  await Promise.resolve()
  assert.equal(messages.length, 0)
  step(.5, 65)
  await Promise.resolve()
  assert.equal(messages.length, 1)
  step(1, 61)
  assert.equal(scene.getMeshByName(name), null)
  assert(road.isVisible)
  assert.equal(road.thinInstanceCount, 2)
  const phases = mesh => mesh.getVertexBuffer('motorPhase').getData()
  assert.deepEqual(Array.from(phases(road).slice(0, 4)), [0, 0, 0, 0])
  const active = Array.from(phases(road).slice(4, 8))
  assert(active[0] > 0)
  const g = new Works()
  body(g)
  messages[0].send({ data: { part: finish(prepareWorks(g, false, true)), bytes: 1000 } })
  step(1, 61)
  const close = scene.getMeshByName(name)
  assert(close?.isVisible)
  assert.equal(road.thinInstanceCount, 1)
  assert.equal(close.thinInstanceCount, 1)
  assert.deepEqual(Array.from(phases(close).slice(0, 4)), active)
  assert.deepEqual(Array.from(phases(road).slice(0, 4)), [0, 0, 0, 0])
  step(2, 120)
  assert.equal(road.thinInstanceCount, 2)
  assert(!close.isVisible)
  const ride = trackCourse(moving, 2.25, moving(2.25), 1)
  step(2.25, 160, ride)
  assert(close.isVisible)
  assert.equal(road.thinInstanceCount, 1)
  step(2.5, 120)
  assert(!close.isVisible)
  step(3, 59)
  assert(close.isVisible)
  assert.equal(messages.length, 1)
})
