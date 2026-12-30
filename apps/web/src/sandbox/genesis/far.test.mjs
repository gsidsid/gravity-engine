import test from 'node:test'
import assert from 'node:assert/strict'
import { boughs, habits, held, levels, most, pack, person, pieces, sides } from './far.ts'
import { grow } from './grow.ts'
import { natives } from './natives.ts'
import { ahead, frameEdges, glance, groups, inFrame, order, shrubSpan } from '../../../tests/canopy-reference.ts'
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
    assert.equal(p.table[3] & 0xffff, p.count, 'the shader sees every limb, including the last one')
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
  assert.deepEqual([...all].sort((a, b) => a - b), Array.from({ length: n }, (_, i) => i).filter((i) => away(i) <= far))
  // One step of the sort is less than a hundredth of the way.
  for (let k = 1; k < all.length; k++) assert.ok(away(all[k]) > away(all[k - 1]) - 0.01 * far, `place ${k}`)
  assert.ok(some.length < all.length * 0.35 && kept.size === some.length)
  for (const i of all) {
    const x = trees[i * 4] - eye.x, z = trees[i * 4 + 2] - eye.z
    if ((x * 0.6 + z * 0.8) / Math.hypot(x, z) > Math.cos(0.55)) assert.ok(kept.has(i), `tree ${i} is missing`)
  }
})

test('a first glance holds every tree in the picture, and few others', () => {
  const stands = [],
    first = [],
    trees = []
  for (let i = -8; i < 8; i++)
    for (let j = -8; j < 8; j++) {
      const list = []
      for (let k = 0; k < 40; k++) {
        const x = i * 384 + ((k * 97) % 384),
          z = j * 384 + ((k * 211) % 384)
        list.push(x, 100, z, 25, 0, 0, 0, 0)
        trees.push(x, 100, z, 25)
      }
      first.push((trees.length - list.length / 2) / 4)
      stands.push({ x: i * 384 + 192, z: j * 384 + 192, yMin: 100, yMax: 125, trees: list })
    }
  const eye = { x: 50, y: 160, z: -300, gaze: { x: 0.6, y: 0, z: 0.8 }, cone: 0.7 }
  const out = new Float32Array(trees.length / 4)
  const shown = out.subarray(0, glance(stands, first, eye, 3900, out))
  const set = new Set(shown)
  assert.equal(set.size, shown.length)
  for (const i of order(Float32Array.from(trees), eye, 3900)) assert.ok(set.has(i))
  assert.ok(shown.length < trees.length / 4 / 2)
  const away = (i) => Math.hypot(trees[4 * i] - eye.x, trees[4 * i + 2] - eye.z)
  assert.ok(away(shown[0]) < away(shown.at(-1)))
})

test('only small plants beyond both the last pixel and the moving close range leave a list', () => {
  const eye = { x: 0, y: 0, z: 0, gaze: { x: 0, y: 0, z: 1 }, cone: 0.8, pixel: 0.002 }
  const trees = Float32Array.from([
    0, 0, 1800, 12, // full tree, no density thinning
    0, 0, 1600, 0.5, // shrub below an effective pixel
    0, 0, 125 + ahead, 0.5, // crosses two pixels as the eye advances
    0, 0, 47 + ahead, 0.02, // close geometry still possible
    0, 300, 700, 1, // broad shrub on a changeable slope
  ])
  const spans = Uint8Array.from([0, shrubSpan(0.5, 0.1), shrubSpan(0.5, 0.1), shrubSpan(0.02, 0.2), shrubSpan(1, 1.4)])
  assert.deepEqual([...order(trees, eye, 3900, spans)], [3, 2, 4, 0])
  assert.deepEqual([...order(trees, { ...eye, pixel: 0.0001 }, 3900, spans)], [...order(trees, eye, 3900)])
  assert.equal(shrubSpan(100, 1), 0)
})

test('the four screen edges follow a bank and retain trees near the moving corners', () => {
  // Camera facing along z, with horizontal slope 1 and vertical slope 0.5.
  const frame = (angle) => {
    const c = Math.cos(angle), s = Math.sin(angle)
    return frameEdges([c, -2 * s, 0, 0, s, 2 * c, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0])
  }
  const eye = { x: 0, y: 0, z: 0, gaze: { x: 0, y: 0, z: 1 }, cone: 1.2, edges: frame(0) }
  const bank = { ...eye, edges: frame(Math.PI / 2) }
  assert.ok(inFrame(eye, { ...eye, edges: frame(0.075) }))
  assert.ok(!inFrame(eye, bank))
  assert.ok(!inFrame(eye, { ...eye, edges: undefined }))
  assert.equal(frameEdges(new Float32Array(16)), undefined)
  const trees = Float32Array.from([1800, 0, 2000, 8, 0, 1800, 2000, 8, 2015, 1040, 2000, 20])
  assert.deepEqual([...order(trees, eye, 3900)], [0, 2])
  assert.deepEqual([...order(trees, bank, 3900)], [1])
  // A plant a few metres behind the old view can be in front by the
  // next frame. The two-pixel test and clip edges leave room for that.
  assert.deepEqual([...order(Float32Array.of(0, 0, -10, 1), eye, 3900)], [0])
})

test('skipping groups preserves every record and the exact order across partial end groups', () => {
  const n = 6219, trees = new Float32Array(4 * n), spans = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    const row = i >> 7, tall = i % 5 ? 4 + i % 19 : 0.8
    trees.set([(row % 7 - 3) * 830 + i % 64, 100 + i % 40, (Math.floor(row / 7) - 2) * 730 + i % 32, tall], i * 4)
    if (tall < 2) spans[i] = shrubSpan(tall, 0.7)
  }
  const bounds = groups(trees)
  for (let i = 0; i < 24; i++) {
    const a = i / 4, c = Math.cos(a), s = Math.sin(a)
    const eye = { x: i * 10, y: 50, z: -75, gaze: { x: s, y: 0, z: c }, cone: 1, pixel: 0.002 }
    for (const edges of [undefined, frameEdges([c, 0, 0, s, 0, 2, 0, 0, -s, 0, 1, c, 0, 0, 0, 0])]) {
      const view = { ...eye, edges }
      assert.deepEqual(order(trees, view, 3900, spans, bounds), order(trees, view, 3900, spans))
    }
  }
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
