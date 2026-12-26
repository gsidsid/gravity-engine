import assert from 'node:assert/strict'
import test from 'node:test'
import { ventsAround } from './vents.ts'

const flat = () => 5
test('cold ground does not steam', () => assert.equal(ventsAround(0, 0, () => 0, flat).length, 0))
test('a vent keeps its place while the ship moves', () => {
  const spot = (x, z) => (Math.hypot(x - 80, z + 40) < 60 ? 1 : 0)
  const a = ventsAround(0, 0, spot, flat),
    b = ventsAround(33, -71, spot, flat)
  assert.ok(a.length > 1 && a.length <= 11)
  const places = (list) => list.map((v) => v.x + ' ' + v.z).sort()
  assert.deepEqual(places(a), places(b))
})
