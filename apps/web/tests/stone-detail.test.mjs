import assert from 'node:assert/strict'
import test from 'node:test'
import { farStones } from '../src/sandbox/land/farStones.ts'
import { row, stride, stonePrefix, stoneSpan } from '../src/sandbox/land/rubble.ts'
import { forms } from '../src/sandbox/view/forms.ts'
import { grain, look, reach, stays } from '../src/sandbox/view/detail.ts'

// Three stones after the road at row one removes a fourth. The first
// two survivors cast shadows. Each face has an extra painted vertex.
function packet() {
  const stones = new Float32Array(4 * row)
  const vertices = new Uint8Array(4 * 14 * stride)
  const points = new DataView(vertices.buffer)
  const ranges = new Uint32Array(8), indices = []
  for (let k = 0; k < 4; k++) {
    stones[k * row + 11] = [5, 3, 1, 0.3][k]
    if (k === 1) continue
    const first = indices.length
    const vertex = (id, p) => {
      const at = stride * (k * 14 + id)
      p.forEach((v, a) => points.setInt16(at + a * 2, v, true))
      points.setUint16(at + 6, k, true)
      vertices[at + 11] = id % 6
      vertices.set([75 + k, id, 132, 190], at + 12)
    }
    for (let i = 0; i < 8; i++)
      vertex(i, [0, 1, 2].map((axis) => (i & (1 << axis) ? 30000 : -30000)))
    for (let i = 0; i < 6; i++) {
      const axis = i >> 1, a = (i & 1) << axis
      const u = 1 << ((axis + 1) % 3), v = 1 << ((axis + 2) % 3)
      const ring = [a, a | u, a | u | v, a | v]
      if (!(i & 1)) ring.reverse()
      vertex(8 + i, [0, 1, 2].map((q) => q !== axis ? 0 : i & 1 ? 30000 : -30000))
      for (let j = 0; j < 4; j++)
        indices.push(k * 14 + ring[j], k * 14 + ring[(j + 1) % 4], k * 14 + 8 + i)
    }
    ranges[2 * k] = first
    ranges[2 * k + 1] = indices.length - first
  }
  return { stones, ranges, vertices, indices: Uint32Array.from(indices), casting: 144 }
}

test('far stones use the original painted vertices, close every edge and keep road gaps', () => {
  const base = packet(), d = farStones(base)
  assert.ok(d.far.at(-1) < base.indices.length)
  assert.deepEqual(d.indices.subarray(d.far.at(-1)), base.indices)
  assert.deepEqual(d.vertices.subarray(0, base.vertices.length), base.vertices)
  assert.deepEqual(d.stones, base.stones)
  assert.equal(d.far[1], d.far[2])
  assert.equal(d.ranges[3], 0)
  assert.equal(d.stones.buffer, d.vertices.buffer)
  assert.equal(d.indices.buffer, d.vertices.buffer)
  const edges = new Map()
  const join = d.far.at(-1)
  for (let i = 0; i < join; i += 3) for (let j = 0; j < 3; j++) {
    const a = d.indices[i + j], b = d.indices[i + (j + 1) % 3]
    const at = a * stride
    assert.notEqual(a, b)
    assert.notEqual(d.vertices[at + 6], 1)
    const source = d.vertices[at + 6] * 14 + d.vertices[at + 13]
    const v = d.vertices.slice(at, at + stride)
    assert.ok(v[11] & 128)
    v[11] &= 127
    assert.deepEqual(v, base.vertices.subarray(source * stride, (source + 1) * stride))
    const key = [Math.min(a, b), Math.max(a, b)].join('/')
    edges.set(key, (edges.get(key) ?? 0) + (a < b ? 1 : -1))
  }
  for (const total of edges.values()) assert.equal(total, 0)
  for (const k of [0, 2, 3])
    assert.equal(d.ranges[k * 2], base.ranges[k * 2] + join)
})

test('one index window covers both sides of a handover without submitting small tails', () => {
  const d = farStones(packet())
  const total = d.far.at(-1)
  assert.deepEqual(stoneSpan(d, 7, 20), { first: total, count: 0 })
  assert.deepEqual(stoneSpan(d, 2, 10), { first: total - d.far[1], count: d.far[1] })
  assert.deepEqual(stoneSpan(d, 0.5, 2), { first: total - d.far[3], count: d.far[3] + 72 })
  assert.deepEqual(stoneSpan(d, 0, 0, true), { first: total - d.far[3], count: d.far[3] + 144 })
  assert.deepEqual(stoneSpan(d, 0, 0), { first: 0, count: d.indices.length })
  assert.equal(stonePrefix(d, 0.5), 144)
  const raw = packet()
  assert.deepEqual(stoneSpan(raw, 0.5, 2), { first: 0, count: 144 })
})

test('the two forms preserve the shared lens mask as the ship moves up and down', () => {
  const d = farStones(packet())
  for (const height of [540, 1080, 2160]) {
    look(0.9, height)
    for (const px of [32, 27, 23, 19, 18, 12, 4, 3, 2.01, 1.99, 3, 20, 29]) {
      const distance = reach(1, px)
      const span = stoneSpan(d, 2 * grain() * distance, forms.stone.forms[0].until * grain() * distance)
      const submitted = d.indices.subarray(span.first, span.first + span.count)
      const formsHere = new Set()
      for (const vertex of submitted)
        if (d.vertices[vertex * stride + 6] === 2) formsHere.add(d.vertices[vertex * stride + 11] >> 7)
      let share = 0
      for (const k of formsHere) share += forms.stone.share(k, 1, distance)
      assert.ok(Math.abs(share - stays(1, distance)) < 1e-6)
    }
  }
})
