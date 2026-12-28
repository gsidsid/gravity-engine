import assert from 'node:assert/strict'
import test from 'node:test'
import { grid } from '../src/sandbox/land/field.ts'
import { plotSide } from '../src/sandbox/land/scatter.ts'
import { openWater } from '../src/sandbox/land/submerged.ts'
import { prepare, sow } from '../src/sandbox/land/sowing.ts'
import { established, standing } from '../src/sandbox/land/standing.ts'
import { goTo } from '../src/sandbox/simulation/body.ts'
import { finish } from '../src/sandbox/view/slices.ts'

function site(x = 0) {
  const axis = Float64Array.from({ length: 21 }, (_, i) => x + (i - 10) * 160)
  const south = Float64Array.from(axis, a => a - x)
  const vertices = new Float32Array(4 * axis.length ** 2)
  for (let k = 0; k < vertices.length; k += 4) vertices.set([1, .82, 0, 292], k)
  const heights = new Float32Array(65 ** 2).fill(1)
  const cover = new Uint8Array(heights.length * 27)
  for (let k = 0; k < cover.length; k += 27) cover.set([220, 0, 184, 0, 0, 127, 128], k)
  return {
    axis, south, vertices, sea: 12, globe: true, place: [0, 0], theme: 'meadow',
    at: [x, 0], seed: 2026, seat: { step: 16, heights, cover },
  }
}

goTo({ globe: true })
const sun = { x: .7, y: .5, z: -.5 }
const launch = (data, previous) =>
  finish(sow(data, grid(data).climate, sun, 0, undefined, undefined, 0, undefined, previous))

test('a wholly submerged chart yields the same empty crop and shade', () => {
  const data = site()
  assert.equal(openWater(data, plotSide), true)
  const ordinary = finish(prepare({ data, climate: grid(data).climate, sun, lane: 0, lanes: 1 }))
  assert.equal(ordinary.patches.length, 0)
  assert.deepEqual(launch(data), ordinary)
})

test('one high vertex, cold reed shelf, coarse coast or incomplete survey needs full planting', () => {
  const data = site()
  data.theme = 'marsh'
  data.seat.cover.fill(0)
  data.seat.heights[7 * 65 + 12] = 11.401
  assert.equal(openWater(data, plotSide), false)
  data.seat.heights.fill(1)
  // The immediate coarse vertex to the east can support a wandering seedling.
  data.vertices[4 * (10 * 21 + 14)] = 13
  assert.equal(openWater(data, plotSide), false)
  data.vertices[4 * (10 * 21 + 14)] = 1
  data.seat.heights[21] = NaN
  assert.equal(openWater(data, plotSide), false)
  for (const partial of [{ globe: false }, { seat: undefined }, { sea: undefined }])
    assert.equal(openWater({ ...site(), ...partial }, plotSide), false)
})

test('approaching a coast tests each new seat and departing with live trees keeps the old bank', () => {
  for (const x of [0, 512, 1024, 1536, 2048, 2560, 3072, 3584, 4096]) {
    const data = site(x)
    assert.equal(openWater(data, plotSide), true)
    data.seat.heights[64 * 65] = 14
    assert.equal(openWater(data, plotSide), false)
  }
  const origin = site(), next = site(512)
  const old = [{ x: -192, z: 192, yMin: 14, yMax: 25, trees: Float32Array.of(-140, 14, 20, 11, .2, .3, .6, 1) }]
  established(old, origin)
  const prior = standing(old, 512, 0)
  const result = launch(next, prior)
  assert.equal(result.patches.length, 1)
  assert.deepEqual(result.patches[0].trees.subarray(0, 4), old[0].trees.subarray(0, 4))
  assert.ok(result.shade.some(Boolean))
})
