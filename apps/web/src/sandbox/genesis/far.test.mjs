import test from 'node:test'
import assert from 'node:assert/strict'
import { boughs, habits, held, levels, most, pack, person, pieces, sides } from './far.ts'
import { grow } from './grow.ts'
import { natives } from './natives.ts'
import { leaves, lone, order } from './order.ts'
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
test('trees are drawn nearest first, and only those out of the picture are left out', () => {
  const n = 5000, trees = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) trees.set([((i * 0.618) % 1) * 2000 - 1000, (i % 40) - 20, ((i * 0.414) % 1) * 2000 - 1000, 6 + (i % 13)], i * 4)
  const eye = { x: 10, y: 5, z: -30, gaze: { x: 0.6, y: 0, z: 0.8 }, cone: 0.6 }, far = 900
  const away = (i) => Math.hypot(trees[i * 4] - eye.x, trees[i * 4 + 1] + 0.5 * trees[i * 4 + 3] - eye.y, trees[i * 4 + 2] - eye.z)
  const all = order(trees, { ...eye, cone: 4 }, far), some = order(trees, eye, far), kept = new Set(some)
  assert.deepEqual([...all].sort((a, b) => a - b), Array.from({ length: n }, (_, i) => i).filter((i) => away(i) <= Math.min(far, leaves(i, trees[i * 4 + 3]) + 0.5 * trees[i * 4 + 3] + 20)))
  // One step of the sort is less than a hundredth of the way.
  for (let k = 1; k < all.length; k++) assert.ok(away(all[k]) > away(all[k - 1]) - 0.01 * far, `place ${k}`)
  assert.ok(some.length < all.length * 0.35 && kept.size === some.length)
  for (const i of all) {
    const x = trees[i * 4] - eye.x, z = trees[i * 4 + 2] - eye.z
    if ((x * 0.6 + z * 0.8) / Math.hypot(x, z) > Math.cos(0.55)) assert.ok(kept.has(i), `tree ${i} is missing`)
  }
})
test('single trees of a plain stay in view, and most of a wood gives way to the ground', () => {
  const n = 600, trees = new Float32Array(n * n * 4), axis = [-3200, 0, 3200]
  for (let i = 0; i < n * n; i++) trees.set([(i % n) * 10 - 3000, 0, Math.floor(i / n) * 10 - 3000, 12], i * 4)
  // Wood on the ground west of the middle, thinning out to none in the east.
  const wood = new Float32Array(9)
  for (let k = 0; k < 9; k++) wood[k] = k % 3 === 2 ? 0 : 1
  const alone = lone(trees, { axis, south: axis, wood }), eye = { x: 0, y: 5, z: 0, gaze: { x: 0, y: 0, z: 1 }, cone: 4 }
  const seen = Array.from(order(trees, eye, 9000, alone)), kept = new Set(seen.map(Math.floor))
  const share = (from, to) => {
    let all = 0, some = 0
    for (let i = 0; i < n * n; i++) if (trees[i * 4] >= from && trees[i * 4] < to) { all++; if (kept.has(i)) some++ }
    return some / all
  }
  assert.ok(share(-3000, -2400) < 0.4, `wood ${share(-3000, -2400)}`)
  assert.ok(share(2900, 3000) > 0.97, `plain ${share(2900, 3000)}`)
  // None leaves while the paint below it is still thin.
  for (let i = 0; i < n * n; i++) if (Math.hypot(trees[i * 4], trees[i * 4 + 2]) < 1290) assert.ok(kept.has(i))
  // Snow buries the crowns that are painted on the ground, so all trees stay.
  assert.equal(order(trees, { ...eye, snow: 0.05 }, 9000, alone).length, n * n)
  for (const v of seen.slice(0, 2000)) assert.equal((v % 1) * 8, alone[Math.floor(v)])
})

test('a distant tree has room for every bend of its trunk and its branches', () => {
  for (const species of [0, 3, 8, 9, 10, 11, 12])
    for (let i = 0; i < 12; i++) {
      const height = natives[species].genome.height_m,
        { trunk, list } = boughs({ species, x: 13 * i, z: 5, height, seed: 0.37 }, 7)
      const most = (points, limit, what) => {
        const far = Math.max(...points.flat().map(Math.abs)) / height
        assert.ok(far <= limit, `${natives[species].id}: ${what} ${far.toFixed(3)}`)
      }
      most(trunk.map((p) => [p[0], p[2]]), held.off, 'trunk')
      most(list.map((b) => [b.foot[0], b.foot[2]]), held.off, 'foot of a branch')
      most(list.map((b) => [0, 1, 2].map((k) => b.middle[k] - 0.5 * (b.foot[k] + b.tip[k]))), held.bow, 'bow')
    }
})
