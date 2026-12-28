import assert from 'node:assert/strict'
import test from 'node:test'
import { Worker } from 'node:worker_threads'
import { grain } from '../simulation/survey.ts'
import { urbanClearance } from '../simulation/sites.ts'
import { advance, finish } from '../view/slices.ts'
import { grid } from './field.ts'
import { combine, prepare, survey, sow } from './sowing.ts'
import { castCrowns } from './scatter.ts'
import { maskSize, maskExtent } from './groundcover.ts'
import { floorContacts, thickets } from './understorey.ts'

function grove() {
  const axis = Float64Array.from({ length: 11 }, (_, i) => (i - 5) * 160)
  const vertices = new Float32Array(121 * 4), biomes = new Float32Array(121 * 8)
  for (let i = 0; i < 121; i++) {
    vertices.set([120, 0.71, 0.1, 285], i * 4)
    biomes.set([0.12, 0.79, 0.09, 0, 0, 0, 0, 0], i * 8)
  }
  const seat = { step: 16, heights: new Float32Array(81 ** 2).fill(120) }
  const data = { theme: 'meadow', seed: 444, axis, vertices, biomes, seat, at: [73, -28] }
  return { data, climate: grid(data).climate, sun: { x: -0.42, y: 0.38, z: 0.77 } }
}

test('reordered workers produce the same tree identities, heights and initial sunlight across bands', () => {
  const request = grove()
  const reference = finish(prepare({ ...request, lane: 0, lanes: 1 }))
  const jobs = [2, 0, 1].map(lane => finish(prepare({ ...request, lane, lanes: 3 })))
  const result = finish(combine(jobs))
  assert.ok(reference.patches.length > 8)
  assert.ok(jobs.reduce((n, job) => n + job.patches.length, 0) > reference.patches.length)
  assert.deepEqual(result.patches, reference.patches)
  assert.ok(Buffer.from(result.shade.buffer).equals(Buffer.from(reference.shade.buffer)))
  assert.ok(reference.shade.some((value, i) => value && i % 4 === 0))
  assert.ok(reference.shade.some((value, i) => value && i % 4 === 3), 'trunk contact survives worker assembly')
  castCrowns(result.patches, result.shade, result.size, 0.6, 0.72, -0.3, request.data.at)
  for (let k = 3; k < result.shade.length; k += 4)
    if (result.shade[k] !== reference.shade[k]) assert.fail('a new sun direction moved a tree foot')
})

test('peers can finish and exit before the joining worker receives its first message', { timeout: 30000 }, async t => {
  const original = globalThis.Worker
  const navigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  globalThis.Worker = Worker
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { hardwareConcurrency: 9 } })
  const workers = []
  t.after(async () => {
    if (original === undefined) delete globalThis.Worker
    else globalThis.Worker = original
    if (navigator) Object.defineProperty(globalThis, 'navigator', navigator)
    else delete globalThis.navigator
    await Promise.all(workers.map(worker => worker.terminate()))
  })
  const { data, climate, sun } = grove()
  const cover = data.seat.cover = new Uint8Array(data.seat.heights.length * grain)
  for (let k = 0; k < cover.length; k += grain) cover.set([190, 20, 170, 0, 31, 202, 22], k)
  const lanes = 3, atlas = 128, shoots = 32
  const expected = finish(combine(Array.from({ length: lanes }, (_, lane) =>
    finish(prepare({ data, climate, sun, lane, lanes, atlas: lane === 1 ? atlas : 0, shoots: lane ? 0 : shoots })),
  )))
  assert.ok(expected.patches.length > 0 && expected.atlas && expected.shoots)
  const ready = Promise.withResolvers()
  let release, crop, peers = 0, starts = 0, wakes = 0, joined = 0
  const create = () => {
    const lane = workers.length
    const thread = new Worker(new URL('../../../tests/fixtures/sowing-worker.mjs', import.meta.url))
    workers.push(thread)
    thread.on('error', ready.reject)
    const wrapper = {
      postMessage(job, transfer) {
        if (lane) thread.postMessage(job, transfer)
        else release = () => thread.postMessage(job, transfer)
      },
      terminate() { void thread.terminate() },
    }
    thread.on('message', data => {
      if ('joined' in data) joined++
      else assert.equal(typeof data.planted, 'boolean', 'a separate crop reached the frame thread')
      wrapper.onmessage({ data })
    })
    if (lane) thread.on('exit', () => {
      if (++peers === lanes - 1) release()
    })
    return wrapper
  }
  const task = (function* () {
    crop = yield* sow(data, climate, sun, atlas, create, () => () => {}, shoots, () => starts++)
  })()
  t.after(() => task.return())
  assert.equal(advance(task, 10000, undefined, () => { wakes++; ready.resolve() }), false)
  assert.equal(workers.length, lanes)
  await ready.promise
  assert.equal(advance(task, 10000), true)
  assert.deepEqual([peers, starts, wakes, joined], [2, 1, 1, 1])
  assert.deepEqual(crop, expected)
  assert.equal(cover.length, data.seat.heights.length * grain)
})

test('turning, rising and crossing a planting cell leave contact at the same trunk', () => {
  const { data } = grove()
  const trees = Float32Array.of(-20, 120, 3, 9, 0, 0, 0.324, 1, 33, 120, -18, 11, 0, 0, 0.2, 2)
  const under = thickets(data, [{ x: 0, z: 0, trees }])
  const map = (x, y, angle) => {
    const { roots } = finish(under(x, y, 0, angle, false))
    assert.deepEqual(roots, [...trees])
    const field = new Uint8Array(maskSize * maskSize * 2)
    const floor = { near: [], far: [], bracken: [], roots, debris: [], heath: [], shoots: [] }
    finish(floorContacts(field, floor, x, 0, { x: 0.3, y: 0.75, z: 0.1 }))
    return field
  }
  const forward = map(0, 122, 0), behind = map(0, 185, 13)
  assert.ok(forward.some((v) => v > 180))
  assert.deepEqual(behind, forward)
  const next = map(8, 180, null), shift = 8 * maskSize / maskExtent
  assert.equal(shift, 48)
  for (let j = 0; j < maskSize; j++) {
    const start = 2 * maskSize * j, end = start + 2 * (maskSize - shift)
    assert.deepEqual(next.subarray(start, end), forward.subarray(start + shift * 2, end + shift * 2))
  }
})

test('local capital keeps wards and connecting structures spanning the ground survey', () => {
  const ward = x => [x, 0, 100, 100, 200, 80, 1, 0, 0, 0, 1, 1]
  const wards = [ward(81000), ward(12000), ward(12240)]
  const walks = [[6000, 250, 170, 18000, 250, 170, 5, 0], [81000, 200, 0, 82000, 200, 0, 6, 0]]
  const city = { wards, galleries: [[1, 2]], walks, houses: [[1]], quays: [], basins: [] }
  const site = { version: 2, theme: 'alpine', capital: city, districts: [], roads: [] }
  const short = finish(survey({ at: [12000, 0], site })).site
  assert.equal(city.wards.length, 3)
  assert.deepEqual(short.capital.wards, wards.slice(1))
  assert.deepEqual(short.capital.galleries, [[0, 1]])
  assert.deepEqual(short.capital.walks, [walks[0]])
  assert.deepEqual(short.capital.houses, [])
  const full = urbanClearance(site), local = urbanClearance(short)
  for (let x = 11600; x < 12700; x += 17)
    for (let z = -320; z <= 320; z += 23) assert.equal(local(x, z), full(x, z))
})

test('cancelling a survey terminates pending workers and a failed worker falls back to slices', (t) => {
  const original = globalThis.Worker
  globalThis.Worker = class {}
  t.after(() => {
    if (original === undefined) delete globalThis.Worker
    else globalThis.Worker = original
  })
  const { data, climate } = grove()
  data.seat.cover = new Uint8Array(data.seat.heights.length * 27).fill(150)
  data.sea = 200
  let pending, closed = false, detached = false, cancel
  const launch = () => pending = { postMessage() {}, terminate() { closed = true } }
  const watch = stop => { cancel = stop; return () => { detached = true } }
  const begin = () => sow(data, climate, undefined, 0, launch, watch)
  const first = begin()
  assert.equal(advance(first, 0), false)
  cancel()
  assert.ok(closed)
  first.return()
  assert.ok(detached)

  closed = detached = false
  const fallback = begin()
  assert.equal(advance(fallback, 0), false)
  pending.onerror()
  const crop = finish(fallback)
  assert.ok(closed && detached)
  assert.equal(crop.patches.length, 0)
})

test('an unreadable result releases a waiting survey once and ignores all late replies', t => {
  const original = globalThis.Worker
  globalThis.Worker = Worker
  t.after(() => {
    if (original === undefined) delete globalThis.Worker
    else globalThis.Worker = original
  })
  const { data, climate } = grove()
  data.seat.cover = new Uint8Array(data.seat.heights.length * grain).fill(150)
  data.sea = 200
  const jobs = []
  const create = () => {
    const job = Object.assign(new EventTarget(), {
      postMessage() {},
      terminate() { this.closed = true },
    })
    jobs.push(job)
    return job
  }
  let wakes = 0, sheets = 0
  const task = sow(data, climate, undefined, 0, create, () => () => {}, 0, () => sheets++)
  assert.equal(advance(task, 1000, undefined, () => wakes++), false)
  jobs.at(-1).dispatchEvent(new MessageEvent('messageerror'))
  assert.ok(jobs.every(j => j.closed))
  jobs[0].onerror()
  jobs[0].onmessage({ data: { planted: true } })
  assert.equal(wakes, 1)
  assert.equal(sheets, 0)
  assert.equal(finish(task).patches.length, 0)
})
