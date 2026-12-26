import assert from 'node:assert/strict'
import test from 'node:test'
import { advance, finish } from './slices.ts'
import { bakeSlices, bakeVisibility } from '../vessel/occlusion.ts'

function* count(to) {
  let sum = 0
  for (let i = 1; i <= to; i++) {
    sum += i
    yield
  }
  return sum
}

test('work in pieces ends with the same result', () => {
  assert.equal(finish(count(4)), 10)
  const work = count(3)
  // Without time to spare, one piece is done at a time.
  assert.deepEqual(
    [0, 0, 0, 0].map((spare) => advance(work, spare)),
    [false, false, false, true],
  )
  assert.equal(advance(count(1000), 1000), true)
})

test('light baked in pieces is the light baked at once', () => {
  const box = () => [
    [-4, 0, -4, 4, 0, -4, 4, 0, 4, -4, 0, 4, 1, 0, -4, 1, 5, -4, 1, 5, 4, 1, 0, 4],
    [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7],
    [...Array(4).fill([0, 1, 0]), ...Array(4).fill([-1, 0, 0])].flat(),
    Array(32).fill(0.5),
  ]
  const once = box(),
    pieces = box()
  const light = bakeVisibility(...once, 30, 'linear')
  let pauses = 0
  const work = bakeSlices(...pieces, 30, 'linear')
  let step = work.next()
  for (; !step.done; step = work.next()) pauses++
  assert.ok(pauses >= 12)
  assert.deepEqual(step.value, light)
  assert.deepEqual(pieces[3], once[3])
})
