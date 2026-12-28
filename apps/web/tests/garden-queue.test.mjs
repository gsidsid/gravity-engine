import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { gardenQueue } from '../src/sandbox/genesis/gardenQueue.ts'
import { natives } from '../src/sandbox/genesis/natives.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { gardener, grove } = await import('../src/sandbox/genesis/grove.ts')
hooks.deregister()

test('two posted requests, owner-specific withdrawal and FIFO stock with overlapping IDs', () => {
  const posted = [], finished = []
  const queue = gardenQueue(o => posted.push(o))
  const ask = owner => queue.ask({ id: 0, slot: 0, owner }, result => {
    assert.equal(result.owner, owner)
    finished.push(owner)
  })
  const first = ask('fine')
  ask('coarse')
  const stale = ask('left behind')
  ask('stock')
  ask('new survey')
  assert.equal(queue.sent, 2)
  assert.equal(queue.queued, 3)
  assert.equal(first(), false)
  assert.equal(stale(), true)
  assert.equal(stale(), false)
  while (posted.length) {
    assert.ok(posted.length <= 2)
    queue.receive(posted.shift())
  }
  assert.deepEqual(finished, ['fine', 'coarse', 'stock', 'new survey'])
  assert.equal(queue.cancelled, 1)
  assert.equal(queue.sent + queue.queued, 0)
  ask('discarded')
  queue.dispose()
  assert.equal(queue.receive(posted.shift()), false)
  assert.equal(finished.length, 4)
})

test('repeated changes of direction cannot starve shared stock or accumulate old requests', () => {
  const posted = [], complete = []
  const queue = gardenQueue(order => posted.push(order))
  let cancel = []
  for (let view = 0; view < 60; view++) {
    for (const drop of cancel) drop()
    cancel = []
    for (let i = 0; i < 48; i++)
      cancel.push(queue.ask({ view, id: i % 12 }, result => complete.push(result.view)))
    if (!view) queue.ask({ view: 'stock' }, result => complete.push(result.view))
    assert.equal(posted.length, 2)
    assert.ok(queue.queued <= 49)
    queue.receive(posted.shift())
  }
  while (posted.length) queue.receive(posted.shift())
  // One more job left the first list before the first camera cut.
  assert.deepEqual(complete.slice(0, 4), [0, 0, 0, 'stock'])
  assert.equal(complete.filter(v => v === 59).length, 48)
  assert.equal(complete.length + queue.cancelled, 60 * 48 + 1)
})

test('a real grove keeps fallback slots until presentation, then reuses only released slots', t => {
  const posted = [], original = globalThis.Worker
  let worker
  globalThis.Worker = class {
    constructor() { worker = this }
    postMessage(order) { posted.push(order) }
    terminate() {}
  }
  const engine = new NullEngine(), scene = new Scene(engine)
  const hire = gardener(), mesh = new Mesh('Nearby trees', scene)
  engine.updateDynamicVertexBuffer = () => {}
  const plot = grove(scene, mesh, { setTexture(_, tex) { tex.update = () => {} } }, 4, 4, false, 4101, hire)
  t.after(() => {
    plot.dispose()
    hire.dispose()
    scene.dispose()
    engine.dispose()
    if (original === undefined) delete globalThis.Worker
    else globalThis.Worker = original
  })
  const species = natives.findIndex(s => s.id === 'palm')
  const show = (...ids) => {
    plot.want(ids.map(id => ({ id, at: 0, record: [id, 0, 0, 12, 0, 0, .42, species], far: id })))
    plot.show(ids.filter(plot.has))
  }
  const reply = () => worker.onmessage({ data: {
    ...posted.shift(), data: new ArrayBuffer(4 * 28), quads: 1, reach: .2, ms: 1,
  } })
  show(1,2,3,4)
  assert.deepEqual(posted.map(o => o.id), [1,2])
  assert.equal(hire.stats.queued, 2, 'a cold empty draw must not cancel the request')
  show(3,4,5,6)
  assert.equal(hire.stats.cancelled, 0)
  show(5,6,7,8)
  assert.equal(hire.stats.cancelled, 2)
  reply()
  reply()
  assert.deepEqual(posted.map(o => [o.id, o.slot]), [[5,2], [6,3]])
  show(5,6,7,8)
  reply()
  reply()
  assert.deepEqual(posted.map(o => [o.id, o.slot]), [[7,0], [8,1]])
  assert.equal(plot.has(5), false)
  reply()
  reply()
  show(5,6,7,8)
  assert.ok([5,6,7,8].every(plot.has))
  assert.equal(mesh.subMeshes[0].indexCount, 24)
  show(9,10,11,12)
  plot.show([])
  assert.equal(hire.stats.queued, 0)
  assert.equal(hire.stats.sent, 2)
  reply()
  reply()
  show(5,6,7,8)
  assert.ok([5,6,7,8].every(plot.has))
  assert.equal(posted.length, 0)
})
