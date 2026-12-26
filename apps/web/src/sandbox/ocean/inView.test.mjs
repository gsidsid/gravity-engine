import assert from 'node:assert/strict'
import { test } from 'node:test'
import { shoreline } from './inView.ts'

const axis = Float64Array.from({ length: 101 }, (_, i) => (i - 50) * 400)
const survey = (height) => ({
  east: axis,
  south: axis,
  vertices: Float32Array.from({ length: 4 * 101 * 101 }, (_, k) =>
    k % 4 ? 0 : height(axis[(k >> 2) % 101], axis[Math.floor((k >> 2) / 101)]),
  ),
})
const at = (x, y, z) => ({ x, y, z })

test('the sea is drawn when the eye looks its way, stands in it or is high up', () => {
  const sees = shoreline(survey((x) => (x > 6000 ? -10 : 50)), 12)
  const far = 20000
  assert.ok(sees(at(0, 60, 0), at(1, 0, 0), 0.7, far))
  assert.ok(!sees(at(0, 60, 0), at(-1, 0, 0), 0.7, far))
  assert.ok(!sees(at(0, 60, 0), at(1, 0, 0), 0.7, 5000), 'lost in haze')
  assert.ok(sees(at(6300, 60, 0), at(-1, 0, 0), 0.7, far), 'at the shore')
  assert.ok(sees(at(0, 3000, 0), at(-0.1, -0.99, 0), 0.7, far), 'from above')
})

test('dry land never draws a sea', () => {
  const sees = shoreline(survey(() => 80), 12)
  assert.ok(!sees(at(0, 90, 0), at(1, 0, 0), 0, 1e6))
})
