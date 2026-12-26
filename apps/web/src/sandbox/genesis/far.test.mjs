import test from 'node:test'
import assert from 'node:assert/strict'
import { boughs, habits, levels, most, pack, person, sides } from './far.ts'
import { grow } from './grow.ts'
import { natives } from './natives.ts'
import { variety } from './variety.ts'

const world = 4101
const tree = (species, i) => ({ species, x: Math.fround(i * 37.3 - 200), z: Math.fround(i * 11.9), height: 6 + (i % 13), seed: ((i * 0.377) % 1) })

/** Kinds made of one stem and its branches. */
const branched = natives.map((_, i) => i).filter((i) => natives[i].tree && natives[i].form === 'boughs')

test('the distant tree has the branches of the near one', () => {
  for (const species of branched)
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
        assert.ok(off < 0.05, `${natives[species].id}: a tip is off by ${off}`)
        sum += off
      })
      // Small kinks of straight branches are left out on purpose.
      assert.ok(sum / full.length < 0.01, `mean ${sum / full.length}`)
    }
})
test('order of growth does not matter', () => {
  const all = Array.from({ length: 24 }, (_, i) => tree(i % 4, i))
  const one = all.map((t) => pack(t, world))
  const other = [...all].reverse().map((t) => pack(t, world)).reverse()
  one.forEach((a, i) => assert.deepEqual(a, other[i]))
})
test('no two trees share an outline, and none is empty', () => {
  const all = []
  for (let i = 0; i < 480; i++) {
    const t = tree(i % 4, i), p = pack(t, world)
    assert.ok(p.count > 8 && p.count <= most, `${p.count} branches`)
    const form = Array.from({ length: sides * levels }, (_, k) => p.body[k * 2] / 255)
    assert.ok(Math.max(...form) < 1, 'a crown is cut off')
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
  for (const s of branched) {
    let widest = 0
    for (let l = 0; l < levels; l++) widest = Math.max(widest, h[(l * natives.length + s) * 4])
    assert.ok(widest > 20 && widest < 200, `${widest}`)
  }
})
