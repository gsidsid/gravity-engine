import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'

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
const { Works } = await import('../src/sandbox/port/kit.ts')
const { Yard } = await import('../src/sandbox/port/fabrication.ts')
const { raiseAtOnce } = await import('../src/sandbox/port/raise.ts')
const { quays } = await import('../src/sandbox/urban/quays.ts')
const { QuayFittings } = await import('../src/sandbox/urban/quays/fittings.ts')
const former = globalThis.self, thread = globalThis.self = {}
try { await import('../src/sandbox/urban/quays/fittings.worker.ts') } finally {
  if (former === undefined) delete globalThis.self
  else globalThis.self = former
  hooks.deregister()
}

function draw(request) {
  let result
  const prior = globalThis.self
  globalThis.self = {
    postMessage(data, { transfer }) {
      assert.equal(transfer.reduce((n, b) => n + b.byteLength, 0), data.bytes)
      assert(data.bytes <= request.room)
      result = structuredClone(data, { transfer })
    },
  }
  try { thread.onmessage({ data: request }) } finally {
    if (prior === undefined) delete globalThis.self
    else globalThis.self = prior
  }
  assert(result)
  return result
}

function workers(t) {
  const old = globalThis.Worker, requests = []
  globalThis.Worker = class {
    constructor() { requests.push(this) }
    postMessage(order) {
      this.order = order
      const receive = this.onmessage
      this.reply = data => receive({ data })
      this.fail = this.onerror
    }
    terminate() { this.closed = true }
  }
  t.after(() => {
    if (old === undefined) delete globalThis.Worker
    else globalThis.Worker = old
  })
  return requests
}

test('turning away, changing berths and disposing a city release workers and stale results', t => {
  const orders = workers(t)
  const yard = new QuayFittings('ice')
  t.after(() => yard.dispose())
  const visit = (role, distance) => yard.approach(role, distance ** 2, distance < 600)
  visit(2, 4000)
  visit(2, 2350)
  assert.equal(orders.length, 0)
  visit(2, 2200)
  visit(1, 1800)
  assert.equal(orders.length, 1)
  assert.deepEqual(orders[0].order, { theme: 'ice', role: 2, room: 12 * 1024 * 1024 })
  visit(2, 2650)
  assert(!orders[0].closed)
  visit(2, 2701)
  assert(orders[0].closed)
  visit(1, 1200)
  orders[0].reply('stale')
  orders[0].fail()
  assert(!orders[1].closed)
  assert.equal(visit(2, 500), undefined)
  orders[1].reply('ready')
  assert(orders[1].closed)
  assert.equal(visit(1, 599), 'ready')
  assert.equal(visit(1, 600), undefined)
  assert.equal(visit(1, 599), undefined, 'late work never delays a close drawing')
  assert(orders[2].closed)
  visit(0, 1400)
  orders[3].reply('old')
  visit(0, 3300)
  assert.equal(visit(0, 10), undefined)
  visit(1, 2200)
  yard.dispose()
  assert(orders[4].closed)
  orders[4].reply('retired')
  assert.equal(visit(1, 500), undefined)
  visit(1, 800)
  assert.equal(orders.length, 5)
})

test('a failed worker retires without a retry storm', t => {
  const orders = workers(t), yard = new QuayFittings('alpine')
  yard.approach(1, 1000 ** 2, false)
  orders[0].onmessageerror()
  assert(orders[0].closed)
  for (let i = 0; i < 10; i++) assert.equal(yard.approach(1, 900 ** 2, false), undefined)
  assert.equal(yard.approach(1, 10, true), undefined)
  assert.equal(orders.length, 1)
})

test('a worker prioritises terminal shells and fits all nine models inside the city budget', t => {
  const orders = workers(t)
  const keys = [2, 'apron', 'gallery', 'gate house', 'service head', 'orbital courier', 'baggage tractor', 0, 1]
  for (const theme of ['ice', 'alpine', 'badlands']) {
    const yard = new QuayFittings(theme)
    for (const key of keys) yard.approach(key, 1300 ** 2, false)
    const thread = orders.at(-1), parts = new Map()
    let bytes = 0
    for (const role of [2, 0, 1, ...keys.slice(1, -2)]) {
      const { order, reply } = thread
      assert.equal(order.role, role)
      assert.equal(order.room, 12 * 1024 * 1024 - bytes)
      const part = draw(order)
      parts.set(role, part)
      bytes += part.bytes
      reply(part)
      reply(undefined) // A prior order cannot cancel the next on the same worker.
    }
    assert(thread.closed)
    for (const key of keys) assert.equal(yard.approach(key, 1, true), parts.get(key))
    yard.dispose()
  }
  assert.equal(orders.length, 3)
})

test('the detailed terminal enters at exactly the original distance with the local data and lamps', t => {
  const orders = workers(t)
  const engine = new NullEngine(), scene = new Scene(engine), camera = new FreeCamera('eye', Vector3.Zero(), scene)
  t.after(() => { scene.dispose(); engine.dispose() })
  function build(warm) {
    const root = new TransformNode('quay', scene), yard = new Yard(new Works())
    quays(yard, [[0,0,0,160,1,0,2,1,0]], 'ice', warm ? root : undefined)
    const blocks = raiseAtOnce(yard, root, { street: null, apron: null, material: null })
    const view = z => {
      camera.position.z = z
      camera.getViewMatrix(true)
      blocks.update(0)
      return root.getChildMeshes().find(m => m.name.includes('terminal 2 • close'))
    }
    assert.equal(view(2050), undefined)
    if (warm) {
      assert.equal(orders.length, 1)
      orders[0].reply(draw(orders[0].order))
      assert(orders[0].closed)
    }
    assert.equal(view(600), undefined)
    if (warm) t.mock.method(Works.prototype, 'fit', () => assert.fail('redrew terminal on the pilot thread'))
    const mesh = view(599)
    assert.equal(mesh.thinInstanceCount, 1)
    return { mesh, lamps: yard.lights.lamps }
  }
  const base = build(false), warm = build(true)
  assert.deepEqual(warm.lamps, base.lamps)
  assert.deepEqual([...warm.mesh.getIndices()], [...base.mesh.getIndices()])
  assert.deepEqual(warm.mesh.getVerticesDataKinds(), base.mesh.getVerticesDataKinds())
  for (const key of warm.mesh.getVerticesDataKinds()) {
    if (key.startsWith('world')) continue
    assert.deepEqual(warm.mesh.getVertexBuffer(key).getData(), base.mesh.getVertexBuffer(key).getData(), key)
  }
  assert.deepEqual(warm.mesh._thinInstanceDataStorage.matrixData, base.mesh._thinInstanceDataStorage.matrixData)
})
