import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { Worker as Thread } from 'node:worker_threads'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'

function resolve(name, context, next) {
  if (context.parentURL?.includes('/src/sandbox/')) {
    if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
    if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
  }
  return next(name, context)
}
const hooks = registerHooks({ resolve })
const { pipelines } = await import('../src/sandbox/light/pipelineRegistry.ts')
const { looseFrames } = await import('../src/sandbox/vessel/reveal.ts')
const { createPieces } = await import('../src/sandbox/vessel/pieces.ts')
const { cutHull, pick, sizes } = await import('../src/sandbox/vessel/cuts.ts')
const { chassis } = await import('../src/sandbox/vessel/hull.ts')
const { Shell } = await import('../src/sandbox/vessel/geometry.ts')
const { resolveHull } = await import('../src/sandbox/vessel/shape.ts')
const { uploadShell } = await import('../src/sandbox/vessel/upload.ts')
const { partsOf } = await import('../src/sandbox/simulation/airframe.ts')
const { finish } = await import('../src/sandbox/view/slices.ts')
hooks.deregister()

// Exercise the Vite module worker itself with real transferred buffers.
const bridge = new URL('data:text/javascript,' + encodeURIComponent(`
  import { registerHooks } from 'node:module'
  import { parentPort, workerData } from 'node:worker_threads'
  registerHooks({ resolve: ${resolve.toString()} })
  globalThis.self = { postMessage(data, options) { parentPort.postMessage(data, options.transfer) } }
  await import(workerData)
  parentPort.on('message', data => self.onmessage({ data }))
`))

function rig(t, Worker, complete = false) {
  const old = globalThis.Worker
  globalThis.Worker = Worker
  t.mock.getter(navigator, 'hardwareConcurrency', () => 8)
  const engine = new NullEngine(), scene = new Scene(engine)
  const root = new TransformNode('ship', scene)
  let mesh, parts
  if (complete) {
    const shape = resolveHull(), body = new Shell(true)
    const side = () => ({ elevon: new Shell(true), rudder: new Shell(true) })
    chassis(body, shape, [side(), side()])
    mesh = uploadShell(body, 'chassis', root, scene, null, 'plates')
    parts = partsOf(shape)
  } else {
    mesh = new Mesh('test hull', scene)
    mesh.parent = root
    for (const [name, size] of Object.entries(sizes)) mesh.setVerticesData(name, new Float32Array(3 * size), false, size)
    mesh.setVerticesData('position', Float32Array.of(0,0,0, 1,0,0, 0,1,0))
    mesh.setIndices([0,1,2])
    parts = [{ points_m: [[-1,-1,-1],[2,1,1]] }, { points_m: [[2,-1,-1],[4,1,1]] }]
  }
  const pieces = createPieces(scene, root, null, () => mesh, () => [])
  pieces.place(parts)
  t.after(() => {
    if (old === undefined) delete globalThis.Worker
    else globalThis.Worker = old
    pieces.dispose()
    scene.dispose()
    engine.dispose()
  })
  const data = Object.fromEntries(Object.keys(sizes).map(k => [k, mesh.getVerticesData(k)]))
  const source = { data, index: mesh.getIndices() }
  return { pieces, parts, mesh, source }
}

test('the Kestrel worker preserves every chassis vertex, lining, joint and chunk index', { timeout: 30_000 }, async t => {
  const posted = Promise.withResolvers()
  let active = 0
  const { pieces, parts, source } = rig(t, class {
    constructor(url) {
      active++
      this.thread = new Thread(bridge, { workerData: url.href })
      this.thread.on('message', data => { this.onmessage({ data }); posted.resolve() })
      this.thread.on('error', posted.reject)
    }
    postMessage(message, transfer) { this.thread.postMessage(message, transfer) }
    terminate() { active--; void this.thread.terminate() }
  }, true)
  const input = structuredClone(source)
  for (let frame = 0; frame < 24; frame++) pieces.prepare(1/60)
  assert.equal(active, 1)
  assert.equal(pieces.cuts, undefined)
  await posted.promise
  assert.equal(active, 0)
  assert.deepEqual(source, input)
  const actual = pieces.cuts
  const expected = finish(cutHull(input, parts))
  for (const key of Object.keys(sizes)) {
    assert.equal(Buffer.compare(Buffer.from(actual.data[key].buffer), Buffer.from(expected.data[key].buffer)), 0)
  }
  for (const field of ['skin', 'lining'])
    assert.deepEqual(actual[field].map(row => row.map(index => [...index])), expected[field])
  assert.deepEqual(actual.caps.map(cap => ({ ...cap, index: [...cap.index] })), expected.caps)
  const group = { parts: new Set([0,2,4,6]) }
  assert.deepEqual(pick(actual, group), pick(expected, group))
  for (const _ of Object.keys(sizes)) pieces.prepare(1/60)
})

function pending(t) {
  const tasks = []
  const view = rig(t, class {
    constructor() { tasks.push(this) }
    postMessage() {}
    terminate() { this.stopped = true }
  })
  view.pieces.prepare(1/60)
  return { tasks, ...view }
}

test('reshape, early damage and disposal invalidate late replies without hiding the new hull', t => {
  const { pieces, parts, mesh, tasks, source } = pending(t)
  pieces.place(parts)
  assert.equal(tasks[0].stopped, true)
  pieces.prepare(1/60)
  tasks[0].onmessage({ data: {} })
  assert.equal(pieces.cuts, undefined)
  assert.equal(mesh.isVisible, true)
  const air = { restored: true, ended: false, step_s: 0, origin_m: [0,0,0], heightAt: () => NaN }
  assert.equal(pieces.update({ parts: [{}, { away: 1 }] }, air), true)
  assert.equal(tasks[1].stopped, true)
  tasks[1].onmessage({ data: {} })
  assert.deepEqual(pieces.cuts, finish(cutHull(source, parts)))
  assert.ok(pieces.main.getTotalIndices())
  pieces.place(parts)
  assert.equal(mesh.isVisible, true)
  pieces.prepare(1/60)
  pieces.dispose()
  assert.equal(tasks[2].stopped, true)
  tasks[2].onmessage({ data: {} })
  assert.equal(pieces.cuts, undefined)
})

test('a failed worker resumes the ordinary sliced preparation exactly once', t => {
  const { pieces, parts, tasks, source } = pending(t)
  tasks[0].onmessageerror()
  for (let frame = 0; !pieces.cuts && frame < 100; frame++) pieces.prepare(1/60)
  assert.equal(tasks.length, 1)
  assert.equal(tasks[0].stopped, true)
  assert.deepEqual(pieces.cuts, finish(cutHull(source, parts)))
})

test('a silent worker releases its lane and a restored break never needs a speculative copy', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { pieces, parts, tasks, source } = pending(t)
  t.mock.timers.tick(60_000)
  assert.equal(tasks[0].stopped, true)
  for (let frame = 0; !pieces.cuts && frame < 100; frame++) pieces.prepare(1/60)
  assert.deepEqual(pieces.cuts, finish(cutHull(source, parts)))
  pieces.place(parts)
  const hardware = { parts: [{}, { away: 1 }] }
  pieces.prepare(1/60, hardware)
  assert.equal(tasks.length, 1)
  const air = { restored: true, ended: false, step_s: 0, origin_m: [0,0,0], heightAt: () => NaN }
  assert.equal(pieces.update(hardware, air), true)
  assert.deepEqual(pieces.cuts, finish(cutHull(source, parts)))
})


test('a released section starts on the hull, inherits velocity and spin and owns its motion history', t => {
  const { pieces, mesh } = pending(t)
  const moved = [], released = []
  pipelines.set(mesh.getScene(), { motion: {
    claim: () => 4,
    move: (id, matrix) => moved.push([id, ...matrix.getTranslation().asArray()]),
    release: id => released.push(id),
  } })
  const air = {
    restored: false, ended: false, step_s: .05, origin_m: [0, 0, 0], heightAt: () => NaN,
    velocity_m_s: [240, 0, 0], omega_rad_s: [0, 0, 1], density_kg_m3: 0, wind_m_s: [0, 0, 0],
    gravity_m_s2: 0,
  }
  pieces.update({ parts: [{}, {}] }, air)
  const cut = { parts: [{ away: 1 }, {}] }
  const shed = []
  pieces.update(cut, air, (...params) => shed.push(params))
  const part = pieces.pieces[0]
  assert.equal(shed.length, 1)
  assert.equal(pieces.carrier(0), part.node)
  assert.equal(pieces.carrier(1), mesh.parent)
  assert.equal(looseFrames.get(part.node), 4)
  assert.deepEqual(part.body.speed, [240 - part.body.center[1], part.body.center[0], 0])
  assert.deepEqual(part.body.spin, [0, 0, 1])
  assert.deepEqual(moved, [[4, 0, 0, 0]])
  air.origin_m = [12, 0, 0]
  pieces.update(cut, air, (...params) => shed.push(params))
  assert.equal(shed.length, 1)
  assert.equal(moved.length, 2)
  assert.ok(Math.abs(moved[1][1]) < .05)
  pieces.update(undefined, air)
  assert.deepEqual(released, [4])
  assert.equal(mesh.isVisible, true)
})
