import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { packRoads, unpackRoads } from './roadEncoding.ts'

test('A release road plan restores exact contact data across bends, grades and disconnected starts', () => {
  const roads = new Float64Array([
    -30.25, 17, -30, 34, 8.22, 8.01, -82.3656024455, 169.5, 170.001,
    -30, 34, 0, 51, 8.01, 7.93, -65.3623, 170.001, 180,
    0, 51, 5.117, 68, 7.93, 9.5, -24.499, 180, 179.00000000001,
    -0, -56, -7.2, 0, 8, 7, -56, -2.553, 1,
  ])
  const copy = roads.slice()
  const packed = packRoads(roads)
  assert.deepEqual(roads, copy)
  assert.deepEqual(unpackRoads(packed), copy)
  assert.deepEqual(unpackRoads(packRoads(new Float64Array())), new Float64Array())
  assert.throws(() => unpackRoads(packed.subarray(1)), /Incomplete/)
  assert.throws(() => packRoads(roads.subarray(1)), /layout/)
})
