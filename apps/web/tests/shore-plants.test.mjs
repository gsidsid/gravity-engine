import assert from 'node:assert/strict'
import test from 'node:test'
import { company } from '../src/sandbox/land/company.ts'
import { barren } from '../src/sandbox/land/field.ts'
import { contacts, maskSize, nursery } from '../src/sandbox/land/groundcover.ts'
import { inView } from '../src/sandbox/land/inview.ts'
import { undergrowth } from '../src/sandbox/land/scatter.ts'
import { plantingRim, plotBounds } from '../src/sandbox/land/shorePlants.ts'
import { floorContacts, thickets } from '../src/sandbox/land/understorey.ts'
import { finish } from '../src/sandbox/view/slices.ts'

// The same piecewise linear surface in the ordinary and even grids lets
// the unbounded point tests serve as an independent shore reference.
function coast() {
  const n = 49, step = 16, at = [32, -48]
  const line = (origin) => Float64Array.from({ length: n }, (_, i) => origin + step * (i - 24))
  const axis = line(at[0]), south = line(at[1])
  const heights = new Float32Array(n * n), vertices = new Float32Array(n * n * 4)
  const biomes = new Float32Array(n * n * 8)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i
    heights[k] = i >= 24 ? 32 : i === 19 && j === 24 ? 24 : 2
    vertices.set([heights[k], 0.79, 0.04, 288], 4 * k)
    biomes.set([0.54, 0.36, 0.10], 8 * k)
  }
  return { theme: 'meadow', globe: true, seed: 2026, at, sea: 8,
    axis, south, vertices, biomes, seat: { heights, step } }
}

test('a single high vertex in the interior or jitter margin keeps a plot alive', () => {
  const data = coast()
  assert.ok(plotBounds(data, -144, -80, 32).submerged)
  assert.equal(plotBounds(data, -80, -80, 64).submerged, false)
  assert.equal(plotBounds(data, -81, -48, 16).submerged, true)
  assert.equal(plotBounds(data, -81, -48, 16, 3).submerged, false)
  assert.equal(plotBounds(data, -353, 0, 8), undefined)
  assert.equal(plotBounds(data, 408, 0, 8), undefined)
  assert.equal(plotBounds({ ...data, seat: undefined }, -144, -80, 32), undefined)
  assert.equal(plotBounds({ ...data, theme: 'marsh', globe: undefined }, -144, -80, 32).submerged, false)
  data.seat.heights[24 * 49 + 19] = NaN
  assert.equal(plotBounds(data, -80, -80, 64), undefined)
})

test('a slope bound may replace every scree lookup only on a gently graded patch', () => {
  const data = coast(), { heights, step } = data.seat
  function slope(amount) {
    for (let j = 0; j < 49; j++) for (let i = 0; i < 49; i++) {
      heights[j * 49 + i] = 32 + amount * step * (i + j - 48)
    }
    return plotBounds(data, 32, -48, 16, plantingRim)
  }
  assert.ok(slope(.229).gentle)
  assert.equal(plotBounds(data, 32, -48, 16, 3).gentle, false)
  for (let j = -3; j <= 19; j++) for (let i = -3; i <= 19; i++)
    assert.equal(barren(data, 32 + i, -48 + j, 1), 0)
  assert.equal(slope(.24).gentle, false)
  assert.ok(barren(data, 32, -48, 1) > 0)
  // The leftmost jittered root is still on the flat side of the lip.
  // Its western slope sample is beyond it.
  heights.fill(32)
  heights[24 * 49 + 23] = 90
  assert.equal(plotBounds(data, 36, -48, 16, plantingRim).gentle, false)
  assert.ok(barren(data, 33, -48, 1) > 0)
})

test('turns across a small island and the main coast preserve all rendered beds and mask bytes', () => {
  const fast = coast(), plain = { ...fast, seat: undefined }
  const trees = Float32Array.of(36, 32, -44, 13, 0, 0, 0.2, 1)
  function plant(data, shelf) {
    const friends = company(data), near = nursery(data, friends, !shelf)
    const floor = thickets(data, [{ x: 36, z: -44, trees }], undefined, friends, shelf)
    return (x, y, angle) => {
      const beds = finish(near(x, -48))
      const { grasses, ...kept } = beds
      const layer = finish(floor(x, y, -48, angle, Math.abs(y - 32) < 52))
      const { heath, shoots, ...shown } = layer
      const sun = { x: -.72, y: .19, z: .36 }
      const field = new Uint8Array(maskSize * maskSize * 2)
      finish(contacts(field, { ...kept, grasses: [] }, x, -48, sun))
      finish(floorContacts(field, layer, x, -48, sun))
      return { kept, shown, field, bushes: heath.length + shoots.length }
    }
  }
  const normal = plant(plain, false), screened = plant(fast, true)
  let cropped = 0, flowers = 0
  for (const pose of [[-160, 50, 0], [-48, 26, null], [0, 48, 0], [48, 74, 3],
    [64, 86, 13], [160, 32, null], [64, 32, -12], [-48, 48, 0]]) {
    const a = normal(...pose), b = screened(...pose)
    assert.deepEqual(b.kept, a.kept)
    assert.deepEqual(b.shown, a.shown)
    assert.ok(Buffer.from(b.field).equals(Buffer.from(a.field)), String(pose))
    cropped += a.bushes - b.bushes
    flowers += b.kept.flowers.reduce((n, batch) => n + batch.length, 0)
  }
  assert.ok(flowers > 0 && cropped > 0)
  for (const grassy of [false, true]) {
    const original = undergrowth(plain, true, grassy), next = undergrowth(fast, true, grassy)
    let island = 0
    for (let i = -11; i < 9; i++) for (let j = -4; j <= -2; j++) {
      const batch = Float32Array.from(next(i, j))
      assert.deepEqual(batch, Float32Array.from(original(i, j)))
      if (i === -3) island += batch.length
    }
    if (grassy) assert.ok(island > 0)
  }
})

test('clump preparation keeps the same nearest-first order and retention across a reversal', () => {
  const requested = [], retained = new Set()
  const plots = inView((i, j) => { requested.push(i + ' ' + j); return [] }, 16, 175)
  for (const [x, z] of [[0, 0], [2, -1], [9, -12], [2, -1]]) {
    const order = []
    for (const key of retained) {
      const [i, j] = key.split(' ').map(Number)
      if (Math.hypot(i - x, j - z) * 16 > 255) retained.delete(key)
    }
    for (let j = z - 14; j <= z + 14; j++) for (let i = x - 14; i <= x + 14; i++) {
      const d = Math.hypot(i - x, j - z) * 16, key = i + ' ' + j
      if (d <= 223 && !retained.has(key)) order.push({ d, key })
    }
    requested.length = 0
    plots.advance(16 * x, 16 * z, Infinity)
    assert.deepEqual(requested, order.sort((a, b) => b.d - a.d).reverse().map(p => p.key))
    for (const key of requested) retained.add(key)
  }
})
