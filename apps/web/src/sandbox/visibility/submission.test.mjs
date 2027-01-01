import test from 'node:test'
import assert from 'node:assert/strict'
import { submissionPool } from './submission.ts'

test('different shadow, probe and primary selections never overwrite an encoded view', () => {
  let count = 0
  const released = []
  const pool = submissionPool(() => ++count, slot => released.push(slot))
  assert.equal(pool.current, undefined)
  const sun = pool.take(2, true)
  const faces = Array.from({ length: 6 }, () => pool.take(2, true))
  const camera = pool.take(2, true)
  assert.equal(new Set([sun, ...faces, camera]).size, 8)
  assert.equal(pool.take(2, false), camera)
  assert.equal(pool.take(3, false), camera)
  const next = Array.from({ length: 7 }, () => pool.take(3, true))
  assert.ok(!next.includes(camera))
  assert.equal(new Set(next).size, 7)
  assert.equal(count, 8)
  pool.clear()
  assert.deepEqual(released, [sun, ...faces, camera])
  assert.equal(pool.current, undefined)
  assert.equal(pool.take(4, true), 9)
  pool.clear()
  pool.clear()
  assert.equal(released.length, 9)
})
