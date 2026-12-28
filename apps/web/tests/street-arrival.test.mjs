import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { advance, finish } from '../src/sandbox/view/slices.ts'

const modules = {
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name))
        name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
    }
    return next(name, context)
  },
}
const hooks = registerHooks(modules)
const { Streets } = await import('../src/sandbox/urban/batches.ts')
const { Works } = await import('../src/sandbox/port/kit.ts')
const { Yard } = await import('../src/sandbox/port/fabrication.ts')
const { prepareWorks } = await import('../src/sandbox/port/prepared.ts')
const { raiseAtOnce } = await import('../src/sandbox/port/raise.ts')
const { primePaths } = await import('../src/sandbox/urban/paths.ts')
const { primeStreets, primeArrival } = await import('../src/sandbox/view/streetQueue.ts')
const { takeWalls } = await import('../src/sandbox/view/streetWarm.ts')
hooks.deregister()

function setup(t, cores = 8) {
  const engine = new NullEngine(), scene = new Scene(engine), root = new TransformNode('arrival', scene)
  const workers = [], saved = globalThis.Worker
  t.mock.getter(navigator, 'hardwareConcurrency', () => cores)
  globalThis.Worker = class {
    sent = []
    constructor() { workers.push(this) }
    postMessage(request) {
      const callback = this.onmessage
      this.sent.push({ request, reply: data => callback({ data }) })
    }
    terminate() { this.closed = true }
  }
  t.after(() => {
    takeWalls()
    scene.dispose()
    engine.dispose()
    if (saved === undefined) delete globalThis.Worker
    else globalThis.Worker = saved
  })
  return { root, workers, scene }
}

function draw(g) {
  g.heatedFloor(() => g.box(0x475869, [0, 0, 0], [3, 1, 2]))
  g.lamp([0, 2, 3], 0x991166, 8, 4)
  g.face(2, 0, 1, 0, 1, 1, 1)
}
function block(name) {
  const g = new Works()
  draw(g)
  return { name, part: finish(prepareWorks(g, false, true)), faces: g.faces, bytes: 2048 }
}
function identical(a, b) {
  assert.deepEqual([...a.getIndices()], [...b.getIndices()])
  assert.deepEqual(a.getVerticesDataKinds(), b.getVerticesDataKinds())
  // Instance rows have one entry per pose, not one per vertex.
  for (const kind of a.getVerticesDataKinds())
    assert.deepEqual(a.getVertexBuffer(kind).getData(), b.getVertexBuffer(kind).getData(), kind)
}

test('small hosts skip both speculative queues', t => {
  const { root, workers } = setup(t, 4)
  primeStreets('ice')
  assert.equal(primePaths(root, { capital: {} }, 'ice'), undefined)
  assert.equal(workers.length, 0)
})

function launch(t, cores = 3) {
  const env = setup(t, cores)
  const canvas = { dataset: { launch: 'preparing' } }
  t.mock.method(env.scene.getEngine(), 'getRenderingCanvas', () => canvas)
  const original = Object.getOwnPropertyDescriptor(navigator, 'deviceMemory')
  Object.defineProperty(navigator, 'deviceMemory', { configurable: true, value: 8 })
  t.after(() => {
    if (original) Object.defineProperty(navigator, 'deviceMemory', original)
    else delete navigator.deviceMemory
  })
  return { ...env, canvas, plan: { capital: {}, roads: [] } }
}

test('a covered three-core arrival prepares one library at a time without requiring a reply', t => {
  const { root, workers, plan } = launch(t)
  const end = primeArrival(root, plan, 'ice')
  assert.equal(workers.length, 1)
  const stock = workers[0], [first, full, late] = stock.sent
  assert.equal(first.request.limit, 96 * 1024 * 1024)
  const { part } = block('terminal')
  first.reply({ id: 0, part })
  assert.equal(workers.length, 1)
  full.reply({ id: 1 })
  assert(stock.closed)
  assert.equal(workers.length, 2)
  const paths = workers[1], paving = block('paving')
  paths.sent[0].reply([paving])
  end()
  const job = primePaths(root, plan, 'ice')
  assert.equal(job.take('paving'), paving)
  assert.equal(job.take('other'), undefined)
  const take = takeWalls()
  assert.equal(take(first.request.design), part)
  late.reply({ id: 2, part })
  assert.equal(take(late.request.design), undefined)
  root.dispose()
  assert(paths.closed)
  assert.equal(workers.length, 2)
})

test('a late or retired library never starts a path worker after assembly takes over', t => {
  const { root, workers, plan } = launch(t)
  const end = primeArrival(root, plan, 'ice')
  end()
  workers[0].sent[0].reply({ id: 0 })
  assert.equal(primePaths(root, plan, 'ice'), undefined)
  assert.equal(workers.length, 1)
  takeWalls()
  primeArrival(root, plan, 'ice')
  const second = workers[1]
  root.dispose()
  assert(second.closed)
  second.sent[0].reply({ id: 0 })
  assert.equal(workers.length, 2)
  assert.equal(takeWalls(), undefined)
})

test('no speculative launch on live arrival, missing capital or a memory-constrained host', t => {
  const { root, workers, plan, canvas } = launch(t)
  primeArrival(root, {}, 'ice')
  canvas.dataset.launch = 'complete'
  primeArrival(root, plan, 'ice')
  canvas.dataset.launch = 'preparing'
  Object.defineProperty(navigator, 'deviceMemory', { configurable: true, value: 2 })
  primeArrival(root, plan, 'ice')
  assert.equal(workers.length, 0)
})

test('large hosts reuse their fixed library and the early path queue in place', t => {
  const { root, workers, plan } = launch(t, 8)
  primeStreets('alpine')
  primeArrival(root, plan, 'alpine')
  assert.equal(workers.length, 2)
  assert.equal(workers[1].sent[0].request.theme, 'alpine')
  const job = primePaths(root, plan, 'alpine')
  assert(job)
  assert.equal(workers.length, 2)
  root.dispose()
  assert(workers[1].closed)
})

test('a six-core city can pass a delayed drawing and skip the next local streets before baking', t => {
  const { root, workers } = setup(t, 6)
  const job = primePaths(root, { capital: {}, roads: [] }, 'ice')
  const yard = new Yard(new Works())
  for (const name of ['first', 'second', 'third', 'last']) {
    yard.order(name, name === 'second' || name === 'third' ? () => assert.fail('redrew ' + name) : draw, [0, 0, 0])
  }
  const local = new Set()
  const source = yard.parts(local)
  const worker = workers[0]
  assert.equal(source.next().value.name, 'first')
  for (const name of ['first', 'second', 'third']) assert.equal(job.take(name), undefined)
  assert.equal(worker.sent.length, 1, 'one request in flight')
  worker.sent[0].reply([block('first')])
  assert.deepEqual(worker.sent[1].request, ['first', 'second', 'third'])
  for (const name of worker.sent[1].request) local.add(name)
  assert.equal(source.next().value.name, 'last')
  assert(source.next().done)
  const final = block('last')
  worker.sent[1].reply([final])
  assert.equal(worker.sent[2].request, null, 'names are sent once')
  assert.equal(job.take('last'), final)
  assert.equal(job.take('first'), undefined, 'ignore superseded reply')
  job.close()
  assert(worker.closed)
})

test('the fixed catalogue runs across a stalled event loop and keeps finished orders at the byte limit', t => {
  const { workers } = setup(t, 6)
  primeStreets('ice')
  const worker = workers[0], { part } = block('first')
  assert(worker.sent.length > 54, 'the terminal, basins and street walls are queued before any reply')
  for (const [i, { request }] of worker.sent.entries()) {
    assert.equal(request.id, i)
    assert.equal(request.limit, 96 * 1024 * 1024)
  }
  const [first, full, late] = worker.sent
  first.reply({ id: 0, part })
  full.reply({ id: 1 })
  assert(worker.closed)
  late.reply({ id: 2, part })
  const take = takeWalls()
  assert.equal(take(first.request.design), part)
  assert.equal(take(full.request.design), undefined)
  assert.equal(take(late.request.design), undefined)
})

test('the worker counts all buffers before sending, and only limits the startup library', async t => {
  const previous = globalThis.self, replies = []
  const worker = globalThis.self = {
    postMessage(data, options) { replies.push({ data, buffers: options?.transfer ?? [] }) },
  }
  t.after(() => {
    if (previous === undefined) delete globalThis.self
    else globalThis.self = previous
  })
  const hooks = registerHooks(modules)
  try { await import('../src/sandbox/view/streetModels.worker.ts') } finally { hooks.deregister() }
  const design = { theme: 'ice', family: 16, variant: 0, level: 1 }
  const ask = (id, limit) => worker.onmessage({ data: { id, design, limit } })
  ask(0)
  const limit = replies[0].buffers.reduce((n, a) => n + a.byteLength, 0)
  assert(limit > 0)
  ask(1, limit)
  ask(2, limit)
  ask(3, limit)
  ask(4)
  assert.deepEqual(replies.map(({ data }) => data.id), [0, 1, 2, 4])
  assert.deepEqual(replies[1].data.part, replies[0].data.part)
  assert.deepEqual(replies[2], { data: { id: 2 }, buffers: [] })
  assert.deepEqual(replies[3].data.part, replies[0].data.part)
})

test('early terminal keeps guide lamps and heated surfaces in the ordinary order', t => {
  const { root, workers, scene } = setup(t)
  const streets = new Streets(root, { material: new StandardMaterial('port', scene) })
  const live = streets.part('reference', draw)
  finish(streets.load(live))
  primeStreets('ice')
  primeStreets('ice')
  assert.equal(workers.length, 1)
  const worker = workers[0], order = worker.sent[0], { part } = block('command')
  const early = streets.part('early', () => assert.fail('drew terminal twice'))
  early.early = { theme: 'ice', section: 'command' }
  const records = []
  early.record = lamps => records.push(lamps)
  assert.deepEqual(order.request.design, early.early)
  order.reply({ id: 0, part })
  const late = worker.sent[1]
  assert.equal(advance(streets.prepare(), 1000), true)
  assert.deepEqual(records, [part.lamps])
  identical(live.mesh, early.mesh)
  assert(worker.closed)
  late.reply({ id: 1, part })
  assert.equal(takeWalls(), undefined)
})

test('a drawing belongs to one site theme and exact dimensions, and is consumed once', t => {
  const { workers } = setup(t), { part } = block('tower')
  primeStreets('ice')
  primeStreets('badlands')
  assert(workers[0].closed)
  workers[0].sent[0].reply({ id: 0, part })
  const worker = workers[1]
  let design
  for (let i = 0; i < 40; i++) {
    const entry = worker.sent[i]
    design = entry.request.design
    entry.reply({ id: i, part })
    if (design.roof) break
  }
  const take = takeWalls()
  assert.equal(take({ theme: 'ice', section: 'command' }), undefined)
  assert.equal(take({ ...design, roof: { ...design.roof, height: design.roof.height + 1 } }), undefined)
  assert.equal(take(design), part)
  assert.equal(take(design), undefined)
  primeStreets('ice')
  workers[2].onerror()
  assert.equal(takeWalls(), undefined)
})

test('footways installed from the survey match local geometry, poses, signs and lamps', t => {
  const { root, workers, scene } = setup(t)
  const plan = { capital: {}, roads: [] }
  const job = primePaths(root, plan, 'ice')
  assert.equal(job, primePaths(root, plan, 'ice'))
  const data = block('footway')
  workers[0].sent[0].reply([data])
  const build = (node, prepared) => {
    const yard = new Yard(new Works(), prepared?.take)
    yard.order('footway', prepared ? () => assert.fail('redrew footway') : draw, [1, 2, 3], [5, 7, 4, 1])
    yard.order('late', draw, [10, 9, 8])
    raiseAtOnce(yard, node, { material: null, apron: null, street: null })
    return { lamps: yard.lights.lamps, meshes: node.getChildMeshes() }
  }
  const live = build(new TransformNode('live', scene)), early = build(root, job)
  assert.deepEqual(early.lamps, live.lamps)
  assert.deepEqual(early.meshes.map(m => m.name), live.meshes.map(m => m.name))
  assert(early.meshes.length >= 2)
  for (const [i, mesh] of early.meshes.entries()) identical(mesh, live.meshes[i])
  assert.equal(job.take('footway'), undefined)
  workers[0].sent[1].reply([block('late')])
  assert.equal(job.take('late'), undefined)
  root.dispose()
  assert(workers[0].closed)
})

test('footway work pauses at the memory bound and retires on site change or failure', t => {
  const { root, workers } = setup(t)
  const plan = { capital: {}, roads: [] }
  const first = primePaths(root, plan, 'ice')
  const data = { ...block('arcade'), bytes: 24 * 1024 * 1024 }
  workers[0].sent[0].reply([data])
  assert.equal(workers[0].sent.length, 1)
  assert.equal(first.take('arcade'), data)
  assert.equal(workers[0].sent.length, 2)
  const next = primePaths(root, plan, 'badlands')
  assert(workers[0].closed)
  workers[0].sent[1].reply([block('late')])
  assert.equal(first.take('late'), undefined)
  assert.equal(next.take('late'), undefined)
  workers[1].onmessageerror()
  assert(workers[1].closed)
  assert.equal(next.take('arcade'), undefined)
})
