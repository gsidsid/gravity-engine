import assert from 'node:assert/strict'
import test from 'node:test'
import { crownProjection, crownSize } from './crownLight.ts'

function forest() {
  const axis = Float64Array.of(-1000, 0, 1000)
  const vertices = new Float32Array(36)
  for (let i = 0; i < 9; i++) vertices[i * 4] = axis[i % 3] * 0.03 + axis[Math.floor(i / 3)] * 0.04
  const data = { axis, vertices }
  const patches = []
  for (let x = -225; x <= 225; x += 75) {
    const trees = []
    for (let k = 0; k < 69; k++) {
      const u = x + (k * 3.79) % 42 - 21, v = ((k * 31) % 61 - 30) * 8.002
      trees.push(u, 0.03 * u + 0.04 * v, v, k % 17 ? 1 + (k * 71) % 19 : 0.17,
        0, 0, (k * 0.53162) % 1, k % 13)
    }
    patches.push({ x, z: 0, trees: Float32Array.from(trees) })
  }
  const alpha = Uint8Array.from({ length: 256 * 256 }, (_, i) => i * 31 + 7)
  const held = trees => Float32Array.from({ length: trees.length / 8 }, (_, i) => i % 5 === 0 ? 0.37 : 1)
  return spare => crownProjection(data, patches, alpha, held, spare)
}

test('scrolls preserve every crown and trunk sample through diagonal, reversing and long jumps', () => {
  const create = forest(), live = create()
  const sun = { x: 0.6, y: 0.3, z: -0.8 }
  for (const [x, z] of [[0, 0], [26, -20], [65, 32], [12, 92], [-37, 57],
    [-53, -24], [0, 0], [1300, -860], [0, 0]]) {
    assert.equal(live.update(x, z, sun, true), true)
    const cold = create()
    cold.update(x, z, sun, true)
    assert.deepEqual(live.origin, cold.origin)
    assert.equal(Buffer.compare(live.map, cold.map), 0, 'map at ' + [x, z])
    assert.equal(live.update(x, z, sun, true), false)
  }
  assert.equal(live.map.length, crownSize * crownSize * 2)
  assert.ok(live.map.some((a, i) => i % 2 === 0 && a > 120))
  assert.ok(live.map.some((a, i) => i % 2 === 1 && a > 90))
})

test('sun rotation, night and high-altitude return discard obsolete crown ranges', () => {
  const create = forest(), live = create()
  for (const sun of [{ x: 0, y: 1, z: 0 }, { x: -0.8, y: 0.05, z: 0.6 }, { x: 0, y: 0.7, z: 1 }]) {
    for (const x of [0, 92]) {
      assert.equal(live.update(x, 0, sun, true), true)
      const cold = create()
      cold.update(x, 0, sun, true)
      assert.equal(Buffer.compare(live.map, cold.map), 0)
    }
  }
  const sun = { x: 0, y: 0.7, z: 1 }
  assert.equal(live.update(92, 0, sun, false), false)
  assert.equal(live.update(92, 0, sun, true), true)
  assert.equal(live.update(92, 0, { ...sun, y: -1 }, true), false)
  assert.ok(!live.origin.z && !live.origin.w)
  assert.equal(live.update(92, 0, sun, true), true)
  const cold = create()
  cold.update(92, 0, sun, true)
  assert.equal(Buffer.compare(live.map, cold.map), 0)
})

test('forecasting publishes the same texels on the same frame through holds, turns and interrupted strips', t => {
  let now = 0
  t.mock.method(performance, 'now', () => ++now)
  const create = forest(), direct = create(0), sliced = create(), early = create(Infinity)
  const sun = { x: 0, y: 0.6, z: -0.8 }
  function pose(x, z, light = sun, active = true) {
    const changed = direct.update(x, z, light, active)
    for (const live of [sliced, early]) {
      assert.equal(live.update(x, z, light, active), changed)
      assert.deepEqual(live.origin, direct.origin)
      assert.equal(Buffer.compare(live.map, direct.map), 0, 'map at ' + [x, z])
    }
  }
  for (let i = 0; i <= 25; i++) pose(i * 4, 0)
  assert.ok(now > 10, 'forecast slices ran')
  for (const x of [104, 108, 108, 108, 99, 90, 81, 72, 66, 51]) pose(x, 0)
  for (let i = 0; i <= 17; i++) pose(50 - 5 * i, 4 * i)
  pose(-40, 70, sun, false)
  for (const x of [0, 8, 16]) pose(x, 0)
  pose(24, 0, { x: -0.6, y: 0.8, z: 0 })
  pose(-600, 300)
})

test('a settled height in the predicted strip is repainted before publication', () => {
  const data = { axis: Float64Array.of(-512, 0, 512), vertices: new Float32Array(36) }
  const trees = Float32Array.of(205, 0, -16, 17, 0, 0, 0.4, 1)
  const alpha = new Uint8Array(256 * 256).fill(75)
  const create = spare => crownProjection(data, [{ x: 192, z: 0, trees }], alpha, undefined, spare)
  const direct = create(0), early = create(Infinity), stale = create(0)
  const sun = { x: 0, y: 0.6, z: -0.8 }
  for (const x of [0, 6, 12, 18]) for (const live of [early, direct, stale]) live.update(x, 0, sun, true)
  assert.ok(stale.update(24, 0, sun, true))
  trees[1] = 12
  for (const live of [early, direct]) assert.ok(live.update(24, 0, sun, true))
  assert.notEqual(Buffer.compare(stale.map, direct.map), 0)
  assert.equal(Buffer.compare(early.map, direct.map), 0)
})

test('a saturated sun beam still receives the next trunk contact on a scrolling edge', () => {
  const data = { axis: Float64Array.of(-512, 0, 512), vertices: new Float32Array(36) }
  const sun = { x: 0, y: 0.6, z: -0.8 }
  const atlas = new Uint8Array(256 * 256).fill(255)
  // The half-metre lattice has a sample at (205.25, .25). The first
  // tree reaches it only with its beam. The last trunk stands on it.
  const foot = [205.25, 0, 0.25, 12, 0, 0, 0, 1]
  const beam = [205.25, 0, -10, 12, 0, 0, 0, 1]
  function sample(records) {
    const trees = Float32Array.from(records)
    const projection = crownProjection(data, [{ x: 192, z: 0, trees }], atlas, undefined, Infinity)
    for (const x of [0, 6, 12, 18, 24]) projection.update(x, 0, sun, true)
    assert.equal(projection.origin.x, 32)
    const i = 2 * (730 + 384 * crownSize)
    return [...projection.map.subarray(i, i + 2)]
  }
  assert.deepEqual(sample(beam), [246, 0])
  assert.deepEqual(sample([...Array(128).fill(beam).flat(), ...foot]), [246, 158])
})

test('contact includes the centre but excludes the exact radius on both axes', () => {
  const data = { axis: Float64Array.of(-512, 0, 512), vertices: new Float32Array(36) }
  const trees = Float32Array.of(0.25, 0, 0.25, 0.25, 0, 0, 0, 1)
  const live = crownProjection(data, [{ x: 0, z: 0, trees }], new Uint8Array(256 * 256))
  live.update(0, 0, { x: 0, y: 1, z: 0 }, true)
  const contact = (x, z) => live.map[2 * (384 + x + (384 + z) * crownSize) + 1]
  assert.ok(contact(0, 0) > 0)
  for (const sign of [-1, 1]) {
    assert.equal(contact(0, sign), 0)
    assert.equal(contact(sign, 0), 0)
  }
})
