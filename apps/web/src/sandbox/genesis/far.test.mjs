import test from 'node:test'
import assert from 'node:assert/strict'
import { boughs, habits, levels, most, pack, person, sides } from './far.ts'
import { grow } from './grow.ts'
import { natives } from './natives.ts'
import { order } from './order.ts'
import { variety } from './variety.ts'

const world = 4101
const tree = (species, i) => ({ species, x: Math.fround(i * 37.3 - 200), z: Math.fround(i * 11.9), height: 6 + (i % 13), seed: ((i * 0.377) % 1) })

test('the distant tree has the branches of the near one', () => {
  for (let species = 0; species < natives.length; species++)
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
  for (let s = 0; s < natives.length; s++) {
    let widest = 0
    for (let l = 0; l < levels; l++) widest = Math.max(widest, h[(l * natives.length + s) * 4])
    assert.ok(widest > 20 && widest < 200, `${widest}`)
  }
})
test('trees are drawn nearest first, and only those out of the picture are left out', () => {
  const n = 5000, trees = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) trees.set([((i * 0.618) % 1) * 2000 - 1000, (i % 40) - 20, ((i * 0.414) % 1) * 2000 - 1000, 6 + (i % 13)], i * 4)
  const eye = { x: 10, y: 5, z: -30, gaze: { x: 0.6, y: 0, z: 0.8 }, cone: 0.6 }, far = 900
  const away = (i) => Math.hypot(trees[i * 4] - eye.x, trees[i * 4 + 1] + 0.5 * trees[i * 4 + 3] - eye.y, trees[i * 4 + 2] - eye.z)
  const all = order(trees, { ...eye, cone: 4 }, far), some = order(trees, eye, far), kept = new Set(some)
  assert.deepEqual([...all].sort((a, b) => a - b), Array.from({ length: n }, (_, i) => i).filter((i) => away(i) <= far))
  // One step of the sort is less than a hundredth of the way.
  for (let k = 1; k < all.length; k++) assert.ok(away(all[k]) > away(all[k - 1]) - 0.01 * far, `place ${k}`)
  assert.ok(some.length < all.length * 0.35 && kept.size === some.length)
  for (const i of all) {
    const x = trees[i * 4] - eye.x, z = trees[i * 4 + 2] - eye.z
    if ((x * 0.6 + z * 0.8) / Math.hypot(x, z) > Math.cos(0.55)) assert.ok(kept.has(i), `tree ${i} is missing`)
  }
})
