import test from 'node:test'
import assert from 'node:assert/strict'
import { boughs, habits, levels, most, pack, person, pieces, sides } from './far.ts'
import { grow } from './grow.ts'
import { natives } from './natives.ts'
import { variety } from './variety.ts'

const world = 4101
const trees = natives.map((s, i) => (s.tree ? i : -1)).filter((i) => i >= 0)
const tree = (species, i) => ({ species, x: Math.fround(i * 37.3 - 200), z: Math.fround(i * 11.9), height: 6 + (i % 13), seed: ((i * 0.377) % 1) })

test('the distant tree has the branches of the near one', () => {
  for (const species of trees.filter((i) => natives[i].form === 'boughs'))
    for (let i = 0; i < 6; i++) {
      const t = tree(species, i)
      const { key, g, setting } = person(t, world)
      const full = grow(g, key, setting, t.height, 1).axes.filter((a) => a.order === 1)
      const { list } = boughs(t, world)
      assert.equal(list.length, full.length)
      let sum = 0
      full.forEach((a, k) => {
        const tip = a.points[a.points.length - 1]
        const off = Math.hypot(...tip.map((v, c) => v - list[k].tip[c])) / t.height
        assert.ok(off < 0.05, `${natives[species].name ?? species}: a tip is off by ${off}`)
        sum += off
      })
      // Small kinks of straight branches are left out on purpose.
      assert.ok(sum / full.length < 0.01, `mean ${sum / full.length}`)
    }
})
test('order of growth does not matter', () => {
  const all = Array.from({ length: 2 * trees.length }, (_, i) => tree(trees[i % trees.length], i))
  const one = all.map((t) => pack(t, world))
  const other = [...all].reverse().map((t) => pack(t, world)).reverse()
  one.forEach((a, i) => assert.deepEqual(a, other[i]))
})
test('no two trees share an outline, and none is empty', () => {
  const all = []
  for (let i = 0; i < 40 * trees.length; i++) {
    const t = tree(trees[i % trees.length], i), p = pack(t, world)
    assert.ok(p.count > (natives[t.species].form === 'boughs' ? 8 : 1) && p.count <= most, `${natives[t.species].id}: ${p.count} branches`)
    const form = Array.from({ length: sides * levels }, (_, k) => p.body[k * 2] / 255)
    assert.ok(Math.max(...form) < 1, `${natives[t.species].id}: a crown is cut off`)
    all.push({ kind: String(t.species), form })
  }
  const v = variety(all)
  console.log(v)
  assert.equal(v.repeats, 0)
  assert.ok(v.nearest[0] > 0.1)
})
test('the common habit lies between the trees it stands for', () => {
  const h = habits(world, 6)
  assert.equal(h.length, natives.length * levels * 4)
  for (const s of trees) {
    let widest = 0
    for (let l = 0; l < levels; l++) widest = Math.max(widest, h[(l * natives.length + s) * 4])
    assert.ok(widest > 10 && widest < 240, `${natives[s].id} ${widest}`)
  }
})
test('stems and leaves of palms, bamboo and cacti stand where the near plant has them', () => {
  for (const species of trees.filter((i) => natives[i].form !== 'boughs'))
    for (let i = 0; i < 4; i++) {
      const t = tree(species, i),
        { key, g, setting } = person(t, world),
        near = grow(g, key, setting, t.height),
        far = pieces(t, world)
      const foot = (p, list) => Math.min(...list.map((q) => Math.hypot(...p.map((v, c) => v - q[c])))) / t.height
      const stems = near.axes.map((a) => a.points[0]), leaves = near.leaves.map((l) => l.at)
      for (const s of far.stems) assert.ok(foot(s.foot, [...stems, ...leaves]) < 1e-6, `${natives[species].id}: a stem from nowhere`)
      for (const l of far.leaves) assert.ok(foot(l.foot, [...leaves, ...near.axes.flatMap((a) => a.points)]) < 0.3, `${natives[species].id}: a leaf from nowhere`)
    }
})
