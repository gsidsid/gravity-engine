import test from 'node:test'
import assert from 'node:assert/strict'
import { delivery, plantingPlan, pose } from './plantingPlan.ts'
import { smallSurvey } from './plantingLane.ts'
import { maskSize } from './groundcover.ts'
import { Worker } from 'node:worker_threads'
import { advance, finish } from '../view/slices.ts'
import { contacts, nursery } from './groundcover.ts'
import { floorContacts, thickets } from './understorey.ts'
import { company } from './company.ts'
import { wooded } from '../genesis/natives.ts'
import { grain } from '../simulation/survey.ts'
import { grid } from './field.ts'
import { sow } from './sowing.ts'
import { drawLists } from './plantingLane.ts'

const up = { x: 0, y: 1, z: 0 }
const eye = (z, angle = 6, sun = up) => ({ x: 0, y: 24, z, angle, low: true, sun })

function testWorker(lead = false) {
  const live = { p: pose(eye(0)) }
  const log = []
  let pending
  const control = delivery((p, spare) => {
    assert.ok(!pending, 'overlapping work')
    assert.notEqual(spare, control.live, 'recycled the displayed texture')
    pending = { p }
    log.push(p.z)
  }, live, lead)
  const finish = () => {
    assert.ok(pending, 'expected pending work')
    const packet = pending
    pending = undefined
    control.receive(packet)
  }
  assert.equal(control.submit(eye(0)), live)
  return { control, finish, log }
}

test('coalesce demands under load, keep at most one request active and progress on continuous motion', () => {
  const { control, finish, log } = testWorker()
  for (const z of [8, 16, 24]) assert.equal(control.submit(eye(z)).p.z, 0)
  assert.deepEqual(log, [8])
  finish()
  assert.deepEqual(log, [8, 24])
  assert.equal(control.submit(eye(24)).p.z, 8)
  finish()
  assert.equal(control.submit(eye(24)).p.z, 24)
  assert.equal(control.busy, false)
  assert.equal(control.counts.superseded, 2)
})

test('use a correct lead, discard one on reversal and never show a future pose', () => {
  const { control, finish, log } = testWorker(true)
  control.submit(eye(8))
  finish()
  finish()
  assert.deepEqual(log, [8, 16])
  assert.equal(control.live.p.z, 0)
  assert.equal(control.submit(eye(16)).p.z, 16)
  assert.equal(control.counts.hits, 1)
  finish()
  assert.equal(control.submit(eye(8)).p.z, 16)
  assert.equal(control.counts.drops, 1)
  assert.deepEqual(log, [8, 16, 24, 8])
  finish()
  assert.equal(control.submit(eye(8)).p.z, 8)
  finish()
  assert.equal(control.submit(eye(8)).p.z, 8)
  assert.equal(control.busy, false)
})

test('pose discontinuities invalidate stale jobs, including ABA light and heading changes', () => {
  const { control, finish } = testWorker(true)
  control.submit(eye(8))
  control.submit(eye(8, null))
  control.submit(eye(8))
  finish()
  assert.equal(control.counts.ignored, 1)
  assert.equal(control.submit(eye(8)).p.z, 0)
  control.submit(eye(408))
  finish()
  const next = eye(408, -6, { x: .8, y: .6, z: 0 })
  control.submit(next)
  finish()
  assert.equal(control.submit(next).p.z, 0)
  finish()
  assert.equal(control.submit(next).p.key, pose(next).key)
  assert.equal(control.counts.ignored, 3)
})

test('no out-of-order publication or work after chart disposal', () => {
  const { control, finish, log } = testWorker()
  control.submit(eye(8))
  assert.throws(() => control.receive({ p: pose(eye(16)) }), /Unexpected/)
  control.dispose()
  finish()
  assert.deepEqual(log, [8])
  assert.equal(control.retained.length, 0)
  assert.throws(() => control.submit(eye(16)), /Closed/)
})

class MockWorker extends EventTarget {
  calls = []
  stopped = 0
  postMessage(job, transfer) {
    this.calls.push(structuredClone(job, { transfer }))
  }
  reply() {
    const { p, spare } = this.calls.shift()
    const mask = spare?.mask ?? new Uint8Array(2 * maskSize * maskSize)
    const records = spare?.records ?? new Float32Array(8)
    this.onmessage({ data: { p, mask, records, ends: [8, 8, 8, 8] } })
  }
  terminate() { this.stopped++ }
}

test('replace all live buffers before transfer, release stale replies after climbing', () => {
  const worker = new MockWorker(), plan = plantingPlan(worker, [])
  let current, writes = 0
  function show(packet) {
    if (current) assert.equal(current.mask.byteLength, maskSize * maskSize * 2)
    current = packet
    writes++
  }
  assert.equal(plan.update(eye(0), show), true)
  worker.reply()
  plan.update(eye(0), show)
  const first = current
  plan.update(eye(80), show)
  worker.reply()
  plan.update(eye(80), show)
  assert.equal(writes, 2)
  plan.update(eye(88), show)
  assert.equal(first.mask.byteLength, 0)
  assert.equal(first.records.byteLength, 0)
  assert.ok(current.mask.length)
  plan.clear()
  worker.reply()
  assert.equal(worker.calls.length, 0)
  plan.update(eye(72), show)
  assert.equal(writes, 2)
  worker.reply()
  plan.update(eye(72), show)
  assert.equal(writes, 3)
  plan.dispose()
  assert.equal(worker.stopped, 1)
})

test('lost, malformed, late and uncloneable replies return control to frame slices', () => {
  for (const failure of ['post', 'messageerror', 'payload', 'worker', 'reply', 'dispose']) {
    let time = 0
    const worker = new MockWorker(), plan = plantingPlan(worker, [], () => time)
    if (failure === 'post') worker.postMessage = () => { throw Error('refused') }
    const receive = worker.onmessage
    assert.equal(plan.update(eye(0), assert.fail), failure !== 'post')
    switch (failure) {
      case 'messageerror': worker.dispatchEvent(new MessageEvent('messageerror')); break
      case 'payload': receive({ data: { ends: [] } }); break
      case 'worker': worker.onerror(); break
      case 'reply': worker.calls[0].p.key = 'wrong'; worker.reply(); break
      case 'dispose': plan.dispose(); break
    }
    assert.equal(plan.update(eye(0), assert.fail), false, failure)
    receive({ data: null })
    plan.dispose()
    assert.equal(worker.stopped, 1)
    assert.equal(plan.stats.reason, failure === 'dispose' ? '' : failure)
  }
})

const nextTask = () => new Promise(resolve => setTimeout(resolve, 1))
test('a busy renderer with a queued reply never expires just because one frame takes seconds', async () => {
  let time = 0
  const worker = new MockWorker(), plan = plantingPlan(worker, [], () => time)
  for (let i = 0; i < 12; i++) {
    assert.equal(plan.update(eye(0), assert.fail), true)
    time += 2500
  }
  assert.equal(plan.stats.turns, 0)
  await nextTask()
  assert.equal(plan.stats.turns, 1)
  assert.equal(plan.update(eye(0), assert.fail), true)
  worker.reply()
  plan.update(eye(0), packet => assert.equal(packet.p.key, pose(eye(0)).key))
  await nextTask()
  assert.equal(plan.stats.published, 1)
  assert.equal(plan.stats.turns, 0)
  assert.equal(plan.stats.maxWaitMs, time)
  assert.equal(plan.stats.reason, '')
  plan.dispose()
})

test('only repeated foreground opportunities can retire a silent worker', async t => {
  const orig = Object.getOwnPropertyDescriptor(globalThis, 'document')
  const page = Object.assign(new EventTarget(), { hidden: false })
  Object.defineProperty(globalThis, 'document', { configurable: true, value: page })
  t.after(() => {
    if (orig) Object.defineProperty(globalThis, 'document', orig)
    else delete globalThis.document
  })
  let time = 0
  const worker = new MockWorker(), plan = plantingPlan(worker, [], () => time)
  const update = () => plan.update(eye(0), assert.fail)
  assert.equal(update(), true)
  time = 1001
  assert.equal(update(), true)
  await nextTask()
  await nextTask()
  assert.equal(plan.stats.turns, 1, 'a pause offers no new frames')
  page.hidden = true
  page.dispatchEvent(new Event('visibilitychange'))
  for (let i = 0; i < 4; i++) {
    time += 10000
    assert.equal(update(), true)
    await nextTask()
  }
  assert.equal(plan.stats.turns, 0)
  page.hidden = false
  page.dispatchEvent(new Event('visibilitychange'))
  for (let i = 0; i < 3; i++) {
    assert.equal(update(), true)
    await nextTask()
  }
  assert.equal(update(), false)
  assert.equal(plan.stats.reason, 'timeout')
  assert.equal(plan.stats.turns, 3)
  assert.equal(plan.stats.fallback, 1)
  assert.equal(worker.stopped, 1)
})

test('no city or oversized survey remains in an otherwise idle worker', () => {
  const data = { seat: { cover: new Uint8Array() } }
  assert.ok(smallSurvey(data))
  assert.equal(smallSurvey({}), false)
  assert.equal(smallSurvey({ ...data, port: true }), false)
  assert.equal(smallSurvey({ ...data, town: {} }), false)
  assert.equal(smallSurvey({ ...data, vertices: { byteLength: 8, buffer: { byteLength: 21 * 1024 * 1024 } } }), false)
})

test('pan across the angle seam, changing light and fast travel progress without fallback', () => {
  const worker = new MockWorker()
  let time = 0, current
  const plan = plantingPlan(worker, [], () => time)
  const show = packet => { current = packet.p }
  const submit = target => {
    time += 33
    assert.equal(plan.update(target, show), true)
    assert.equal(plan.stats.outstanding, worker.calls.length)
    assert.ok(worker.calls.length <= 1)
    if (worker.calls.length) worker.reply()
  }
  for (let i = 0; i < 48; i++) submit(eye(0, ((10 + i + 12) % 25) - 12))
  assert.ok(plan.stats.published >= 44)
  const lit = plan.stats.published
  for (let i = 0; i < 36; i++) submit(eye(0, 7, { x: i / 100, y: 1, z: 0 }))
  assert.ok(plan.stats.published > lit + 30)
  for (let i = 1; i < 12; i++) submit(eye(i * 48))
  assert.ok(current.z >= 9 * 48)
  for (let i = 0; i < 24; i++) {
    const target = eye(528, i % 2 ? -6 : null)
    submit(target)
    if (i >= 6) assert.equal(current.key, pose(target).key)
  }
  const stop = eye(528, 6)
  for (let i = 0; i < 3; i++) submit(stop)
  assert.equal(current.key, pose(stop).key)
  assert.equal(plan.stats.fallback, 0)
  assert.equal(plan.stats.outstanding, 0)
  assert.equal(plan.stats.active, true)
  plan.dispose()
})

test('rapid zoom reuses only matching packets across two brief climbs and late delivery', () => {
  const worker = new MockWorker(), plan = plantingPlan(worker, [])
  const target = h => ({ ...eye(2 * (h - 48)), y: h, low: h < 52 })
  const shown = []
  let current
  function visit(h) {
    if (h > 87) {
      plan.above()
      assert.equal(plan.stats.active, false)
    } else {
      const next = target(h)
      plan.update(next, packet => {
        assert.equal(packet.p.key, pose(next).key)
        shown.push(h)
        current = packet
      })
    }
    // The 75 m request finishes after the first climb.
    if (h !== 75 && worker.calls.length) worker.reply()
    if (current) assert.equal(current.mask.length, 2 * maskSize * maskSize)
    assert.ok(worker.calls.length <= 1)
  }
  visit(48)
  const route = [48, 75, 142, 337, 110, 53, 36, 53, 110, 337, 142, 75, 48]
  for (const h of route) visit(h)
  assert.deepEqual(shown, [48, 53, 75, 48])
  assert.equal(plan.stats.returns, 3)
  assert.equal(plan.stats.requests, 4)
  for (const h of route.slice(1)) visit(h)
  assert.deepEqual(shown.slice(4), route.slice(1).filter(h => h <= 87))
  assert.equal(plan.stats.requests, 4)
  assert.equal(plan.stats.published, shown.length)
  assert.equal(plan.stats.fallback, 0)
  plan.dispose()
})

test('resume republishes a hidden texture, never a stale sun or a long abandoned bed', () => {
  const worker = new MockWorker(), plan = plantingPlan(worker, [])
  let current
  const publish = packet => { current = packet }
  plan.update(eye(0), assert.fail)
  worker.reply()
  plan.update(eye(0), publish)
  const original = current
  plan.above()
  current = undefined
  plan.update(eye(0), publish)
  assert.equal(current, original)
  assert.equal(plan.stats.returns, 1)
  plan.above()
  const noon = eye(0, 6, { x: .0001, y: 1, z: 0 })
  plan.update(noon, assert.fail)
  worker.reply()
  plan.update(noon, publish)
  assert.equal(current.p.key, pose(noon).key)
  for (let i = 0; i < 30; i++) plan.above()
  plan.update(noon, assert.fail)
  assert.equal(worker.calls.length, 1)
  assert.ok(current.mask.length)
  assert.equal(plan.stats.returns, 1)
  plan.dispose()
})

test('zoom and turn packets share a four-packet pool including the one in flight', () => {
  const { control, finish } = testWorker(true)
  for (let i = 0; i < 100; i++) {
    if (i % 4 === 0) control.suspend()
    control.submit(eye(i * 16, i % 2 ? 9 : null))
    if (control.busy && i % 3 !== 0) finish()
    const held = control.retained
    assert.equal(new Set(held).size, held.length)
    assert.ok(held.length + Number(control.busy) <= 4)
  }
})

for (const cores of [3, 6]) test('joining worker handed off once on ' + cores + ' cores', { timeout: 30000 }, async t => {
  const original = globalThis.Worker
  const navigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  globalThis.Worker = Worker
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { hardwareConcurrency: cores } })
  const workers = [], ready = Promise.withResolvers(), answered = Promise.withResolvers()
  t.after(async () => {
    if (original === undefined) delete globalThis.Worker
    else globalThis.Worker = original
    if (navigator) Object.defineProperty(globalThis, 'navigator', navigator)
    else delete globalThis.navigator
    await Promise.all(workers.map(w => w.thread.terminate()))
  })
  const create = () => {
    const thread = new Worker(new URL('../../../tests/fixtures/sowing-worker.mjs', import.meta.url))
    const w = Object.assign(new EventTarget(), {
      thread, stopped: false,
      postMessage: (job, transfer) => thread.postMessage(job, transfer),
      terminate() { this.stopped = true; void thread.terminate() },
    })
    thread.on('message', data => {
      w.onmessage({ data })
      if (data.mask) answered.resolve()
    })
    thread.on('error', e => { ready.reject(e); answered.reject(e) })
    workers.push(w)
    return w
  }
  const axis = Float64Array.of(-400, -200, 0, 200, 400)
  const vertices = new Float32Array(25 * 4), biomes = new Float32Array(25 * 8)
  for (let i = 0; i < 25; i++) {
    vertices.set([0, .71, .1, 285], 4 * i)
    biomes.set([.12, .79, .09, 0, 0, 0, 0, 0], 8 * i)
  }
  const heights = new Float32Array(25 ** 2), cover = new Uint8Array(grain * heights.length)
  for (let i = 0; i < cover.length; i += grain) cover.set([181,26,170,0,31,201,23], i)
  const data = { theme: 'alpine', seed: 444, axis, vertices, biomes, seat: { step: 16, heights, cover } }
  let plan
  const task = sow(data, grid(data).climate, undefined, 0, create, () => () => {}, 0, undefined, undefined, undefined,
    (worker, patches) => { plan = plantingPlan(worker, patches) })
  t.after(() => { task.return(); plan?.dispose() })
  assert.equal(advance(task, 10000, undefined, ready.resolve), false)
  await ready.promise
  const crop = finish(task)
  assert.ok(plan)
  assert.equal(workers.length, cores / 3)
  assert.deepEqual(workers.filter(w => !w.stopped), [workers[0]])
  const target = eye(0)
  assert.ok(plan.update(target, assert.fail))
  await answered.promise
  let result
  assert.ok(plan.update(target, packet => { result = packet }))
  const friends = company(data), near = finish(nursery(data, friends, false)(0, 0))
  const floor = finish(thickets(data, crop.patches, kind => wooded(kind, 9), friends)(0, 24, 0, 6, true))
  const mask = new Uint8Array(maskSize * maskSize * 2)
  finish(contacts(mask, near, 0, 0, up))
  finish(floorContacts(mask, floor, 0, 0, up))
  assert.ok(mask.some(Boolean))
  assert.equal(Buffer.compare(mask, result.mask), 0)
  const merge = list => Float32Array.from(list.flatMap(a => [...a]))
  assert.deepEqual(drawLists(result), [merge(near.flowers), merge(near.reeds),
    Float32Array.from(floor.bracken), Float32Array.from(floor.debris)])
  plan.dispose()
  assert.ok(workers.every(w => w.stopped))
})
