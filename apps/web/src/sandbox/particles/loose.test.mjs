import test from 'node:test'
import assert from 'node:assert/strict'
import { Loose } from './loose.ts'

test('paving gives up its dust, and only where it was swept', () => {
  const loose = new Loose()
  let raised = 0
  for (let i = 0; i < 4000; i++) {
    const x = ((i * 7.13) % 20) - 10, z = ((i * 3.77) % 20) - 10
    if ((i * 0.618) % 1 > loose.gone(x, z)) (raised++, loose.take(x, z, 0.1))
  }
  assert.ok(raised > 30 && raised < 200, `${raised} bodies from 400 m2 that hold 40`)
  assert.ok(loose.gone(0, 0) > 0.9)
  assert.equal(loose.gone(60, 0), 0)
})
test('a deep bed hardly notices the same wash', () => {
  const loose = new Loose()
  for (let i = 0; i < 40; i++) loose.take(((i * 7.13) % 20) - 10, ((i * 3.77) % 20) - 10, 3)
  assert.ok(loose.gone(0, 0) < 0.15)
  loose.take(0, 0, Infinity)
  loose.clear()
  assert.equal(loose.gone(0, 0), 0)
})
