import assert from 'node:assert/strict'
import test from 'node:test'
import { grain } from '../src/sandbox/simulation/survey.ts'
import { company } from '../src/sandbox/land/company.ts'
import { nursery } from '../src/sandbox/land/groundcover.ts'
import { betterBeds, packBeds, staleBeds, validBeds } from '../src/sandbox/land/herbBeds.ts'
import { forecast, seedAhead } from '../src/sandbox/land/seedAhead.ts'
import { finish } from '../src/sandbox/view/slices.ts'

function site() {
  const n = 49
  const axis = Float64Array.from({ length: n }, (_, i) => (i - 24) * 16)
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

function lane() {
  const sent = []
  let closed = 0
  const worker = { postMessage: job => sent.push(job), terminate: () => closed++ }
  const client = seedAhead(worker)
  return { client, sent, worker, get closed() { return closed } }
}

test('forecast preserves the entire near prefix and the ordered far clumps through turns, zoom and local fallback', () => {
  const data = site()
  const baseline = forecast(data), predict = forecast(data)
  const local = nursery(data, company(data), false), expected = nursery(data, company(data), false)
  const { worker, client } = lane()
  let overlap = 0, count = 0, inner = 0, previous = []
  for (const [x, z, range] of [[-64, 0, 72], [-48, 0, 192], [-32, 0, 200], [-16, 16, 200], [-64, 48, 96], [-80, 48, 96]]) {
    const course = { x: x - 18, z, above: 33, east: 42, south: 0, clumps: true }
    const ordinary = baseline(course), packet = predict({ ...course, beds: { x, z, range } })
    assert.deepEqual(packet.subarray(0, ordinary.length), ordinary)
    inner += ordinary.length
    assert.equal(packet[ordinary.length], -1)
    assert.ok(packet.byteLength <= 768 * 1024)
    assert.equal(packet.buffer.byteLength, packet.byteLength)
    const moved = structuredClone(packet, { transfer: [packet.buffer] })
    worker.onmessage({ data: moved })
    const beds = client.arrivals()
    assert.ok(beds)
    assert.deepEqual([beds.x, beds.z, beds.range], [x, z, range])
    assert.equal(client.arrivals(), undefined)
    const actual = local.receive(beds)
    assert.deepEqual(actual, finish(expected.horizon(x, z, range)))
    const all = [...actual.flowers, ...actual.reeds]
    for (const part of all) {
      count += part.length
      assert.notEqual(part.buffer, moved.buffer, 'one surviving cell pinned an entire old survey')
      if (previous.includes(part)) overlap++
    }
    previous = all
    const cold = finish(local.horizon(x, z, range))
    assert.deepEqual(cold, actual)
    for (const part of [...cold.flowers, ...cold.reeds]) assert.ok(previous.includes(part))
  }
  assert.ok(inner > 0 && count > 0 && overlap > 0)
  client.dispose()
})

test('one request at a time, a stationary first ring, one-frame lookahead and no extrapolated teleport', () => {
  const l = lane(), { client, sent, worker } = l
  client.move(5, -1, 121, false, 192)
  assert.deepEqual(sent[0].beds, { x: 0, z: -0, range: 192 })
  client.move(24, 0, 121, false, 192)
  assert.equal(sent.length, 1)
  worker.onmessage({ data: Float32Array.of(-1, 0, 0, 192) })
  client.move(40, 0, 121, false, 192)
  assert.deepEqual(sent[1].beds, { x: 64, z: 0, range: 192 })
  worker.onmessage({ data: new Float32Array() })
  assert.equal(client.arrivals(), undefined)
  client.move(40, 0, 121, false, 192)
  assert.equal(sent.length, 2)
  client.move(40, 0, 121, false, 200)
  assert.equal(sent[2].beds.range, 200)
  worker.onmessage({ data: new Float32Array() })
  client.move(4096, 0, 44, true, 200)
  assert.deepEqual(sent[3].beds, { x: 4096, z: 0, range: 200 })
  assert.equal(sent[3].east, 0)
  client.move(-8192, 0, 44, true, 200)
  assert.equal(sent.length, 4)
  worker.onmessage({ data: new Float32Array() })
  client.move(-8192, 0, 44, true, 200)
  assert.equal(sent[4].beds.x, -8192)
  client.move(-8192, 0, 600, false)
  worker.onmessage({ data: new Float32Array() })
  client.move(-8192, 0, 44, true, 200)
  assert.equal(sent[5].beds.x, -8192)
  const late = worker.onmessage
  client.dispose()
  late({ data: Float32Array.of(-1, 4096, 0, 200) })
  assert.equal(client.arrivals(), undefined)
  assert.equal(l.closed, 1)
})

test('an old heading or lens cannot replace a better patch and a full ring beats a cold starter', () => {
  const zoom = { x: 0, z: 0, range: 72, cells: new Float32Array() }
  assert.ok(betterBeds(zoom, 0, 0, 72, 0, 0, 200))
  assert.ok(!staleBeds(zoom, 0, 0, 72, 0, 0, 200))
  assert.ok(!staleBeds(zoom, 0, 0, 72, 16, 0, 200))
  const goal = { x: 144, z: 0, range: 72 }
  assert.ok(staleBeds(goal, 0, 0, 72, 0, 0, 72))
  assert.ok(staleBeds(goal, 144, 0, 192, 0, 0, 72))
  assert.ok(!staleBeds(goal, 288, 0, 72, 0, 0, 72))
  assert.ok(!staleBeds(goal, 0, 0, 72, Infinity, Infinity, 0))
  const beds = { x: 32, z: 0, range: 192, cells: new Float32Array() }
  assert.ok(betterBeds(beds, 32, 0, 192, 32, 0, 64))
  assert.ok(betterBeds(beds, 16, 0, 192, -80, 0, 192))
  assert.ok(!betterBeds(beds, 16, 0, 192, 16, 0, 192))
  assert.ok(!betterBeds(beds, 32, 0, 200, 32, 0, 64))
  assert.ok(!betterBeds(beds, 280, 0, 192, 0, 0, 0))
  assert.ok(!betterBeds(beds, 32, 0, 192, 32, 0, 192))
})

test('overflow omits the complete extension and invalid packets fall back without publishing any part', () => {
  const tiny = new Float32Array(16), packed = packBeds(tiny, 4)
  packed.put(1, 2, new Float32Array(8), new Float32Array())
  assert.equal(packed.end, 16)
  assert.ok(validBeds(tiny.subarray(4)))
  packed.put(2, 2, new Float32Array(), new Float32Array(8))
  assert.equal(packed.end, Infinity)
  const nearTooLong = new Float32Array(65542)
  nearTooLong[3] = 65536
  for (const bad of [
    [-1, 1, 2], [-1, 0, 0, 201], [-1, 0, NaN, 192], [-1, 0, 0, 192, 1, 2, 8, 0],
    [-1, 0, 0, 192, 1, 2, -8, 16], [-1, 0, 0, 192, 1, 2, 0, 0],
    [1, 0, 0, 1, -1, 0], [0, 1, 2, 0, 0, 0, -1, 0, 0, 100, 1], nearTooLong,
  ]) {
    const l = lane()
    l.worker.onmessage({ data: Float32Array.from(bad) })
    assert.equal(l.client.arrivals(), undefined)
    assert.equal(l.client.nursery(1, 2), undefined)
    assert.equal(l.closed, 1)
  }
})
