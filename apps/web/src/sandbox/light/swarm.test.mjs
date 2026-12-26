import test from 'node:test'
import assert from 'node:assert/strict'
import { period, places, share, shells } from './swarm.ts'

test('no weather draws nothing, more weather draws more', () => {
  assert.equal(share({ rain: 0, snow: 0, drift: 0, amount: 1 }), 0)
  assert.equal(share({ rain: 0, snow: 1, drift: 0, amount: 0 }), 0)
  const some = share({ rain: 0, snow: 0.2, drift: 0, amount: 1 })
  assert.ok(some > 0 && some < share({ rain: 0, snow: 0.6, drift: 0, amount: 1 }))
  assert.equal(share({ rain: 1, snow: 1, drift: 1, amount: 1 }) % shells.length, 0)
})
test('a flake keeps its place in the air when the lens crosses a box', () => {
  const a = places([6.9, 0, 0], [0, 0, 0], []),
    b = places([7.1, 0, 0], [0, 0, 0], [])
  assert.ok(Math.abs(((b[0] - a[0] + 7) % 7) - 0.2) < 1e-9)
  const still = places([1e5 + 3, 40, -2e5], [1e5, 0, -2e5], [])
  assert.deepEqual(still.slice(6), [3, 40, 0])
})
test('the clock can wrap for every shell', () => {
  for (const size of shells) assert.equal(period % size, 0)
})
