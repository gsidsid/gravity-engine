import assert from 'node:assert/strict'
import test from 'node:test'
import { row, treesNear, treesOf } from './trees.ts'

test('a survey handoff packs collision crowns in planting order, with no tail for smaller plants', () => {
  const patches = [
    { trees: Float32Array.of(2, 8, 3, 1.999, 0, 0, .5, 1, 4, 9, 6, 2, 0, 0, .2, 0) },
    { trees: new Float32Array() },
    { trees: Float32Array.of(-5, 1, 99, 17.5, 0, 0, .7, 1, 8, 2, 0, NaN, 0, 0, .1, 1) },
  ]
  const list = treesOf(patches, [.3, .7])
  assert.equal(list.buffer.byteLength, 2 * row * 4)
  assert.deepEqual(list, Float32Array.of(4, 6, .6, 11, 0, 2, .2, -5, 99, 12.25, 18.5, 1, 17.5, .7))
  assert.deepEqual(treesNear(list, 5, 6, 10), list.slice(0, 4))
  assert.deepEqual(treesOf([], []), new Float32Array())
})
