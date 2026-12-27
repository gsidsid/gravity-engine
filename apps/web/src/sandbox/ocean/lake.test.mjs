import { test } from 'node:test'
import assert from 'node:assert/strict'
import { closedLakes, lakeEdge, minerals, mineralsAt } from './lake.ts'
import { seas } from './liquids.ts'

// Land 100 m high with the sea in the west, a round crater and a shallow lagoon.
const n = 101,
  axis = Float64Array.from({ length: n }, (_, i) => (i - 50) * 20)
const land = (height) => {
  const vertices = new Float32Array(n * n * 4)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) vertices[4 * (j * n + i)] = height(axis[i], axis[j])
  return { east: axis, south: axis, vertices }
}
const crater = (x, z) => Math.min(100, Math.hypot(x - 200, z + 100) - 150)

test('a crater holds a lake, and its circle ends on dry land', () => {
  const lakes = closedLakes(land((x, z) => (x < -600 ? -20 : crater(x, z))), 0)
  assert.equal(lakes.length, 1)
  const [x, z, r] = lakes[0]
  assert.ok(Math.hypot(x - 200, z + 100) < 20)
  for (let a = 0; a < 6.28; a += 0.1)
    assert.ok(crater(x + (r - lakeEdge) * Math.cos(a), z + (r - lakeEdge) * Math.sin(a)) > 0)
})

test('the sea is no lake, nor is a crater it breaks into or a lagoon', () => {
  const breached = (x, z) => (Math.abs(z + 100) < 45 && x < 200 ? -5 : crater(x, z))
  assert.deepEqual(closedLakes(land(breached), 0), [])
  assert.deepEqual(closedLakes(land((x, z) => Math.min(2, crater(x, z))), 0), [])
  assert.deepEqual(closedLakes(land(() => -5), 0), [])
})

test('the shallows of a young lake are paler than its deep, and its age sets the colour', () => {
  const deep = ({ absorbs, scatters }) => scatters.map((b, i) => (0.33 * b) / (absorbs[i] + b))
  // Turquoise: as much green as blue, much less red. The bed is paler still.
  const young = minerals(0, 0),
    [r, g, b] = deep(young)
  assert.ok(g > 3 * r && Math.abs(g / b - 1) < 0.2 && g > 0.2)
  assert.ok(young.bed.every((v, i) => v > deep(young)[i]))
  const green = deep(minerals(0.55, 0))
  assert.ok(green[1] > 1.8 * green[0] && green[1] > 1.8 * green[2])
  // The lake of a dead volcano is about as clear as the sea.
  assert.ok(minerals(1, 1).scatters[2] < 2 * seas.ocean.scatters[2])
  // The same lake looks the same from two charts.
  const fire = [1, 0.4, 1e-5, 0, 0]
  assert.deepEqual(mineralsAt(fire, [5000, 0, 100]), mineralsAt([1, 0.45, 1e-5, 0, 0], [0, 0, 100]))
})
