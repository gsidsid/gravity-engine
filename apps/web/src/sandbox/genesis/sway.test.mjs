import test from 'node:test'
import assert from 'node:assert/strict'
import { bough, leafHalf, pace, pushed, stem } from './sway.ts'

const air = 1.2
test('leaves move first, then boughs, then the stem', () => {
  for (const v of [2, 5, 10, 20, 35]) {
    const [leaf, branch, trunk] = [leafHalf, bough.half, stem.half].map((h) => pushed(v, air, h))
    assert.ok(leaf > branch && branch > trunk && leaf < 1)
  }
})
test('a breeze hardly leans a tree, and a gale does so plainly but not flat', () => {
  assert.ok(stem.most * pushed(4, air, stem.half) < 0.01)
  const gale = stem.most * pushed(27, air, stem.half)
  assert.ok(gale > 0.07 && gale < 0.15)
})
test('thin air pushes less, and none not at all', () => {
  assert.ok(pushed(27, 0.02, stem.half) < 0.03)
  assert.equal(pushed(27, 0, stem.half), 0)
})
test('a tall tree swings in seconds and a sapling faster', () => {
  const seconds = (h) => (2 * Math.PI) / pace(h)
  assert.ok(seconds(25) > 3 && seconds(25) < 6)
  assert.ok(seconds(2) < 1.5)
})
