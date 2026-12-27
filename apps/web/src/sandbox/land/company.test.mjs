import test from 'node:test'
import { finish } from '../view/slices.ts'
import assert from 'node:assert/strict'
import { wilts } from '../genesis/leaf.ts'
import { grown, natives } from '../genesis/natives.ts'
import { company, drought, soaked } from './company.ts'
import { seenTo } from './reach.ts'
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

test('small plants grow fewer with distance and have no edge', () => {
  const beds = nursery(data, company(data), true)
  const plants = finish(beds(0, 0))
  assert.equal(plants.grasses.flat().reduce((n, g) => n + g.length, 0), 0, 'the lawn sows the grass')
  const share = (from, to, all) => {
    const ring = rows(plants.flowers).filter((r) => Math.hypot(r[0], r[2]) >= from && Math.hypot(r[0], r[2]) < to)
    return all ? ring.length : ring.filter((r) => Math.hypot(r[0], r[2]) < seenTo(0.4, r[6])).length / ring.length
  }
  assert.ok(share(80, 90, true) > 50, 'sown to the very end')
  const seen = [20, 40, 50, 60, 70, 80].map((r) => share(r, r + 10))
  assert.equal(seen[0], 1)
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i] <= seen[i - 1] + 0.05 && seen[i] > seen[i - 1] - 0.4, String(seen))
  assert.ok(seen.at(-1) < 0.25, String(seen))
})
