import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { advance } from '../view/slices.ts'
import { order } from './bakery.ts'
import { Shell } from './geometry.ts'
import { bakeOrder, bakeVisibility } from './occlusion.ts'

test('a port wall exposes a complete zero plate channel to raw geometry readers', async () => {
  const hooks = registerHooks({
    resolve(name, context, next) {
      if (/^\.\.?\//.test(name) && !/[.](ts|js|json)$/.test(name)) name += '.ts'
      return next(name, context)
    },
  })
  try {
    const { Works } = await import('../port/kit.ts')
    const port = new Works().g, ship = new Shell(true)
    for (const shape of [port, ship]) shape.box([0x415263, 0.65, 0.1], [1, 2, 3], [2, 3, 4])
    assert.deepEqual(port.idx, ship.idx)
    for (const k of ['pos', 'norm', 'finish', 'tint'])
      assert.deepEqual(port.content()[k], ship.content()[k], k)
    const records = port.content().plate
    assert.deepEqual(records, Array(port.pos.length).fill(0))
    port.vertex([0, 0, 0], [1, 0, 0], [0x415263, 0.65, 0.1])
    assert.equal(port.content().plate, records)
    assert.equal(records.length, port.pos.length)
    assert.equal(ship.content().plate.length, ship.pos.length)
    assert(ship.content().plate.some(value => value > 0))
  } finally {
    hooks.deregister()
  }
})

test('the first hull plate backfills trim and stays aligned across cuts', () => {
  const hull = new Shell()
  const point = [0, 0, 0], normal = [1, 0, 0], paint = [0x415263, 0.65, 0.1]
  hull.vertex(point, normal, paint)
  hull.vertex([0, 1, 0], normal, paint, -1, -1, [1, 2, 3])
  hull.edgePoint(0, 1, 0.5)
  assert.deepEqual(hull.content().plate, [0, 0, 0, 1, 2, 3, 0, 0, 0])
})

test('plain visibility leaves RGB on the owner, coloured bounces retain full precision', t => {
  const previous = globalThis.Worker
  const jobs = []
  globalThis.Worker = class {
    postMessage(q, transfer) {
      const bytes = transfer.reduce((sum, a) => sum + a.byteLength, 0)
      jobs.push({ worker: this, bytes, q: structuredClone(q, { transfer }) })
    }
    terminate() {}
  }
  t.after(() => {
    jobs[0]?.worker.onerror()
    if (previous === undefined) delete globalThis.Worker
    else globalThis.Worker = previous
  })
  const hull = new Shell()
  hull.box([0x1c3a7b, 0.27, 0.43], [0, 0, 0], [4, 1, 3])
  hull.box([0xe8a215, 0.43, 0.65], [0, 1.1, 0], [8, 0.2, 7])
  const { pos, norm, tint } = hull.content()
  for (const encoding of [undefined, 'linear', 'srgb']) {
    function* send() { order(pos, hull.idx, norm, tint, 30, encoding) }
    assert(advance(send(), 100))
    const { q, bytes } = jobs.at(-1)
    assert.equal(bytes, (pos.length + norm.length + (encoding ? tint.length : 0)) * 8 + hull.idx.length * 4)
    assert.equal(!!q.rgba, !!encoding)
    const local = tint.slice()
    const light = bakeVisibility(pos, hull.idx, norm, local, 30, encoding)
    const result = bakeOrder(q)
    assert.deepEqual(result.sky, Float64Array.from(local.filter((_, i) => i % 4 === 3)))
    assert.deepEqual(result.light, light)
    assert(result.sky.some(x => x < 1))
    if (encoding) assert(light.transfer.some(value => value > 0))
  }
})
