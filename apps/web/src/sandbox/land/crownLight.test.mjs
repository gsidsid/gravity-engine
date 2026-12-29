import assert from 'node:assert/strict'
import test from 'node:test'
import { crownProjection } from '../../../tests/crown-reference.ts'
import { crownSize } from './crownLight.ts'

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
  return () => crownProjection(data, patches, alpha, held)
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
