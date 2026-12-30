import test from 'node:test'
import { finish } from '../view/slices.ts'
import assert from 'node:assert/strict'
import { wilts } from '../genesis/leaf.ts'
import { grown, natives } from '../genesis/natives.ts'
import { company, drought, soaked } from './company.ts'
import { nursery } from './groundcover.ts'

// Level ground, dry in the west and soaked in the east.
const n = 65,
  axis = Float64Array.from({ length: n }, (_, i) => (i - 32) * 8)
const vertices = new Float32Array(4 * n * n),
  biomes = new Float32Array(8 * n * n)
for (let j = 0; j < n; j++)
  for (let i = 0; i < n; i++) {
    const wet = i / (n - 1)
    vertices.set([200, 0.3 + 0.6 * wet, 0.05, 291], 4 * (j * n + i))
    biomes.set([1 - 0.7 * wet, 0, 0.7 * wet], 8 * (j * n + i))
  }
const data = { theme: 'meadow', seed: 11, axis, vertices, biomes }
const rows = (blocks) => {
  const out = []
  for (const b of blocks) for (let k = 0; k < b.length; k += 8) out.push([...b.subarray(k, k + 8)])
  return out
}

test('each part is filled with kinds of its own', () => {
  const c = company(data)
  for (let x = -200; x < 200; x += 23) {
    const bloom = c.kind('bloom', x, 5),
      fern = c.kind('fern', x, 5),
      wet = c.kind('wet', x, 5)
    assert.ok(natives[bloom].genome.bloom > 0.4 && !natives[bloom].tree)
    assert.ok(fern < 0 || natives[fern].genome.bloom < 0.1)
    assert.ok(['reed', 'cattail', 'lotus'].includes(natives[wet].id))
  }
})

test('a place has the same kinds in whatever order it is asked', () => {
  const places = Array.from({ length: 60 }, (_, k) => [((k * 37) % 400) - 200, ((k * 91) % 400) - 200])
  const ask = (list) => {
    const c = company(data)
    return new Map(list.map(([x, z]) => [x + ' ' + z, c.kind('bloom', x, z)]))
  }
  assert.deepEqual([...ask(places)].sort(), [...ask([...places].reverse())].sort())
})

test('reeds stand in soaked ground and not in a dry meadow', () => {
  const c = company(data),
    beds = nursery(data, c),
    grow = (x, z) => finish(beds(x, z))
  const swims = (r) => ['reed', 'cattail', 'lotus'].includes(natives[r[7]].id)
  const dry = rows(grow(-120, 0).reeds).filter((r) => c.read(r[0], r[2]).moist < 0.6),
    wet = rows(grow(170, 0).reeds).filter((r) => soaked(c.read(r[0], r[2]).moist) > 0.9)
  assert.ok(wet.filter(swims).length > 20, String(wet.length))
  assert.equal(dry.filter(swims).length, 0)
})

test('a clipped contact receiver preserves all reachable reeds and flowers, including after a stop', () => {
  const all = nursery(data, company(data), false), clipped = nursery(data, company(data), false)
  const x = 147, z = -3, radius = 23
  const a = finish(all(144, 0)), b = finish(clipped(144, 0, 0, 0, radius))
  const inside = blocks => rows(blocks).filter(r => Math.hypot(r[0] - x, r[2] - z) <= radius)
  assert.ok(inside(a.reeds).length > 0)
  for (const k of ['flowers', 'reeds']) {
    assert.deepEqual(inside(b[k]), inside(a[k]))
    assert.ok(b[k].length < a[k].length)
  }
  assert.deepEqual(finish(clipped(144, 0)), a)
})

test('the outer beds retain entire original seed cells and their positions during travel', () => {
  const all = nursery(data, company(data))
  const beds = nursery(data, company(data), false)
  const first = finish(beds.horizon(0, 0, 144))
  const shifted = finish(beds.horizon(16, -16, 144))
  let overlap = 0
  for (const field of ['flowers', 'reeds']) {
    const common = first[field].filter((group) => shifted[field].includes(group))
    assert.ok(common.length > 20)
    const near = new Set()
    for (const x of [-96, -32, 32, 96]) for (const z of [-96, -32, 32, 96]) {
      const old = finish(all(x, z)), next = finish(beds(x, z))
      assert.deepEqual(next[field], old[field])
      assert.equal(rows(next.grasses).length, 0)
      for (const record of rows(old[field])) near.add(record.join())
    }
    for (const record of rows(common)) {
      if (Math.max(Math.abs(record[0]), Math.abs(record[2])) > 114) continue
      overlap++
      assert.ok(near.has(record.join()), 'no invented root in the distance')
    }
  }
  assert.ok(overlap > 200)
})

test('small plants dry out where the grass is straw, trees and flesh do not', () => {
  const herb = natives.findIndex((s) => s.id === 'swordfern'),
    tree = natives.findIndex((s, i) => s.tree && i >= grown)
  const dry = drought({ ...data, globe: true })
  assert.ok(dry(herb, -240, 0) > 0.3 && dry(herb, 240, 0) === 0)
  assert.ok(dry(herb, -240, 0) <= 0.4, 'the kind still rounds to its own number')
  assert.equal(dry(tree, -240, 0), 0)
  assert.equal(drought(data)(herb, -240, 0), 0)
  assert.equal(wilts(natives.find((s) => s.id === 'agave').genome), 0)
  assert.ok(wilts(natives[herb].genome) > 0.8)
})
