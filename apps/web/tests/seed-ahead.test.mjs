import assert from 'node:assert/strict'
import test from 'node:test'
import { Worker } from 'node:worker_threads'
import { grain } from '../src/sandbox/simulation/survey.ts'
import { company } from '../src/sandbox/land/company.ts'
import { grid } from '../src/sandbox/land/field.ts'
import { nursery } from '../src/sandbox/land/groundcover.ts'
import { undergrowth } from '../src/sandbox/land/scatter.ts'
import { forecast, seedAhead } from '../src/sandbox/land/seedAhead.ts'
import { sow } from '../src/sandbox/land/sowing.ts'
import { thickets } from '../src/sandbox/land/understorey.ts'
import { advance, finish } from '../src/sandbox/view/slices.ts'

function woods() {
  const n = 49
  const axis = Float64Array.from({ length: n }, (_, i) => 16 * (i - 24))
  const vertices = new Float32Array(n * n * 4), biomes = new Float32Array(n * n * 8)
  const seat = { step: 16, heights: new Float32Array(n * n), cover: new Uint8Array(n * n * grain) }
  for (let i = 0; i < n * n; i++) {
    const h = i % n > 16 ? 120 : 1
    vertices.set([h, 0.79, 0.1, 287], i * 4)
    biomes.set([0.36, 0.56, 0.08], i * 8)
    seat.heights[i] = h
    seat.cover.set([192, 25, 174, 0, 92, 142, 21], i * grain)
  }
  return { theme: 'meadow', globe: true, seed: 2026, axis, vertices, biomes, seat, sea: 12 }
}

test('a late worker cannot delay planting or select different beds through a turn', () => {
  const data = woods(), prepare = forecast(data), pending = []
  const worker = { postMessage(q) { pending.push(q) }, terminate() {} }
  const warm = seedAhead(worker)
  const hits = { nursery: 0, floor: 0, clumps: 0 }
  const tracked = {}
  for (const key of Object.keys(hits)) tracked[key] = (...args) => {
    const ready = warm[key](...args)
    if (ready) hits[key]++
    return ready
  }
  function plant(ready) {
    const friends = company(data), beds = nursery(data, friends, false, ready)
    const floor = thickets(data, [], undefined, friends, true, ready)
    return (x, y, angle) => [
      finish(beds(x, 0)), finish(floor(x, y, 0, angle, y - 120 < 52)),
    ]
  }
  const ordinary = plant(), aided = plant(tracked), grow = undergrowth(data, false, false)
  for (let k = 0; k < 23; k++) {
    const x = k <= 10 ? k * 16 - 128 : 32 - (k - 10) * 16
    const y = k % 6 === 0 ? 192 : 136, angle = k < 10 ? 0 : 13
    warm.move(x, 0, y - 120, true)
    assert.ok(pending.length <= 1, 'more than one pending forecast')
    assert.deepEqual(aided(x, y, angle), ordinary(x, y, angle))
    for (let i = -16; i <= 17; i++) {
      const predicted = tracked.clumps(i, 0)
      if (predicted) assert.deepEqual(predicted, Float32Array.from(grow(i, 0)))
    }
    if (pending.length && (k < 7 || k > 11)) {
      const cells = prepare(pending.shift())
      assert.ok(cells.buffer.byteLength <= 256 * 1024)
      worker.onmessage({ data: cells })
    }
  }
  for (const [part, count] of Object.entries(hits)) assert.ok(count > 0, part)
  warm.dispose()
})

test('an old reply or a failed lane cannot repopulate a disposed survey', () => {
  for (const why of ['dispose', 'clone', 'error', 'invalid']) {
    let sent = 0, terminations = 0
    const worker = {
      postMessage() { sent++; if (why === 'clone') throw Error('clone refused') },
      terminate() { terminations++ },
    }
    const warm = seedAhead(worker), reply = worker.onmessage
    warm.move(0, 0, 24, true)
    warm.move(16, 0, 24, true)
    warm.move(-16, 0, 24, true)
    if (why === 'invalid') reply({ data: new Float32Array(2) })
    if (why === 'dispose') warm.dispose()
    if (why === 'error') worker.onerror({})
    reply({ data: Float32Array.of(0, 0, 0, 0, 0, 0) })
    warm.move(32, 0, 24, true)
    assert.equal(warm.nursery(0, 0), undefined)
    warm.dispose()
    assert.deepEqual([sent, terminations], [1, 1])
  }
})

test('lane zero keeps its own original survey after peer assembly without another survey copy',
  { timeout: 30000 }, async t => {
    const before = globalThis.Worker, nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
    globalThis.Worker = Worker
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { hardwareConcurrency: 6 } })
    const threads = [], sent = [], stopped = new Set()
    t.after(async () => {
      if (before === undefined) delete globalThis.Worker
      else globalThis.Worker = before
      if (nav) Object.defineProperty(globalThis, 'navigator', nav)
      else delete globalThis.navigator
      await Promise.all(threads.map(thread => thread.terminate()))
    })
    const crop = Promise.withResolvers(), response = Promise.withResolvers()
    const data = woods(), climate = grid(data).climate
    let lane, plants
    const create = () => {
      const id = threads.length, thread = new Worker(new URL('./fixtures/sowing-worker.mjs', import.meta.url))
      threads.push(thread)
      const worker = {
        postMessage(job, transfer) {
          sent.push(job)
          thread.postMessage(job, transfer)
        },
        terminate() { stopped.add(id); void thread.terminate() },
      }
      thread.on('error', error => { if (lane) response.reject(error); else crop.reject(error) })
      thread.on('message', data => {
        worker.onmessage?.({ data })
        if (data instanceof Float32Array) response.resolve(data)
      })
      return worker
    }
    const task = (function* () {
      plants = yield* sow(data, climate, undefined, 0, create, () => () => {}, 0, undefined,
        undefined, worker => { lane = seedAhead(worker) })
    })()
    assert.equal(advance(task, 10000, undefined, crop.resolve), false)
    await crop.promise
    assert.equal(advance(task, 10000), true)
    assert.ok(plants.patches.length)
    assert.equal(threads.length, 2)
    assert.deepEqual([...stopped], [1])
    lane.move(0, 0, 10, true)
    lane.move(16, 0, 10, true)
    const cells = await response.promise
    assert.equal(sent.length, 3)
    assert.equal(sent[2].data, undefined)
    assert.ok(cells.length)
    assert.deepEqual(cells, forecast(data)(sent[2]))
    lane.dispose()
    assert.deepEqual([...stopped], [1, 0])
  })
