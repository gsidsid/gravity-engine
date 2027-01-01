import assert from 'node:assert/strict'
import test from 'node:test'
import { branchLayers, branchReach, branchStep } from '../src/sandbox/land/branchLayers.ts'
import { crossed } from '../src/sandbox/land/foliage.wgsl.ts'

const forward = { x: 0, y: 0, z: 1 }
const down = { x: 0, y: -1, z: 0 }
const root = (x, z, species = 7, h = 1, seed = .5) => [x, 10, z, h, .5, .5, seed, species]
const patch = (...rows) => ({ trees: Float32Array.from(rows.flat()) })

test('secondary cards retain the small trees, reeds and order of a mixed stand', () => {
  const a = root(2, 110, 2, 4.499)
  const b = root(0, 90, 3, 4.5)
  const c = root(0, 120, 4, 5)
  const d = root(0, 120, 7, 1)
  const records = [patch(a, b, root(0, 105, 8), c), patch(d)]
  const draw = branchLayers(8, true)
  assert.deepEqual(draw(records, 0, 0, forward, .7), patch(a, c, d).trees)
  assert.equal(draw(undefined, 0, 0, forward, .7), undefined, 'held camera does not upload')
  // Without a portrait the crossed selection still retains each whole tree.
  assert.deepEqual(branchLayers(8, false)(records, 0, 0, forward, .7), patch(a, b, c, d).trees)
  assert.ok(crossed.vertexSource.includes('if (d >= select(' + branchReach + '.,'))
})

test('a turn, wider lens, empty survey or renewed ground replaces the live selection', () => {
  const show = branchLayers(8, true)
  const bank = patch(root(0, 300), root(300, 100), root(0, -300), root(0, 510))
  assert.deepEqual(show([bank], 0, 0, forward, .5), bank.trees.subarray(0, 8))
  const first = bank.trees.slice()
  bank.trees[1] = -30
  assert.deepEqual(show(undefined, 0, 0, forward, 1.4), first.subarray(0, 16))
  assert.deepEqual(show(undefined, 0, 0, { x: 0, y: 0, z: -1 }, .5), bank.trees.subarray(16, 24))
  assert.deepEqual(show(undefined, 0, 0, down, .5), first.subarray(0, 24))
  assert.equal(show([], 0, 0, forward, .5).length, 0)
  assert.deepEqual(show([bank], 0, 0, forward, .5), bank.trees.subarray(0, 8))
})

test('all potentially visible roots survive cell corners, lens turns and arbitrary contact heights', () => {
  const records = []
  let state = 310
  const random = () => (state = Math.imul(state, 1664525) + 1013904223 >>> 0) / 2 ** 32
  const x = -branchStep * 43, z = branchStep * 55
  for (let i = 0; i < 6500; i++) {
    const distance = branchReach * Math.sqrt(random()), a = random() * Math.PI * 2
    records.push(root(x + distance * Math.sin(a), z + distance * Math.cos(a), 7, random() * 2.3, i / 8192))
  }
  const bank = patch(...records)
  const show = branchLayers(8, true)
  let visible = 0
  for (const tilt of [0, .55, .91, 1.4]) {
    const direction = yaw => ({ x: Math.cos(tilt) * Math.sin(yaw), z: Math.cos(tilt) * Math.cos(yaw), y: -Math.sin(tilt) })
    const draw = show([bank], x, z, direction(0), .65)
    const ids = new Set()
    for (let i = 6; i < draw.length; i += 8) ids.add(draw[i] * 8192)
    if (!tilt) assert.ok(ids.size < records.length * .5)
    const gaze = direction(.065)
    assert.equal(show(undefined, x, z, gaze, .67), undefined)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const eye = [x + sx * branchStep * .499, z + sz * branchStep * .499]
      for (let i = 0; i < bank.trees.length; i += 8) {
        const a = bank.trees[i] - eye[0], b = bank.trees[i + 2] - eye[1]
        const dy = (random() - .5) * 480
        if (Math.hypot(a, dy, b) > branchReach) continue
        const h = bank.trees[i + 3]
        const east = a + 2 * h, south = b - h
        if (east * gaze.x + dy * gaze.y + south * gaze.z < Math.cos(.67) * Math.hypot(east, dy, south)) continue
        visible++
        assert.ok(ids.has(i / 8))
      }
    }
  }
  assert.ok(visible > 5000)
})
