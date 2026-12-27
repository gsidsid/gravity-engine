import assert from 'node:assert/strict'
import test from 'node:test'
import {contactTarget, usefulContact} from './route.ts'

test('an arriving contact window must still carry the ship through its interior', () => {
  const piece = {
    east: Float64Array.of(-168,-40,88),
    south: Float64Array.of(272,400,528),
  }
  assert.deepEqual(usefulContact(piece,-40,400), [-40,400])
  assert.deepEqual(usefulContact(piece,79,281), [-40,400])
  assert.equal(usefulContact(piece,80,281), undefined)
  assert.equal(usefulContact(piece,-40,279), undefined)
})

test('flight lead uses the measured turnaround and respects the footprint and chart edge', () => {
  const travel = [535,15,-120]
  const predict = (limit,delay=.06,velocity=travel) => contactTarget(0,-100,velocity,limit,delay,20419)
  assert.deepEqual(predict(43), [32.1,-107.2])
  assert.deepEqual(predict(6), [0,-100])
  assert.deepEqual(predict(43,0), [0,-100])
  assert.deepEqual(predict(43,-1), [0,-100])
  assert.deepEqual(predict(43,.8,[2140,0,0]), [40,-100])
  assert.deepEqual(predict(21,.8,[-2140,0,0]), [-18,-100])
  assert.deepEqual(contactTarget(20400,-20410,[2140,0,-1600],43,.06,20419), [20419,-20419])
})
