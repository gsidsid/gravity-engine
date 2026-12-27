import assert from 'node:assert/strict'
import {existsSync, readFileSync} from 'node:fs'
import test from 'node:test'
import {contactTarget, usefulContact} from './route.ts'
import {unpack} from '../simulation/survey.ts'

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
  assert.deepEqual(contactTarget(20400,-20410,[2140,0,-1600],43,.06,20419), [20416,-20416])
  assert.deepEqual(contactTarget(-130940,130940,[-2140,0,1600],43,.06,130944), [-130944,130944])
})

const wasm = new URL('../../pkg/gravity_bg.wasm', import.meta.url)
test('the last contact window fits the outgoing survey on all four edges', {
  skip: !existsSync(wasm) && 'build the browser worker first',
}, async () => {
  const {initSync, landscape} = await import('../../pkg/gravity.js')
  initSync({module:readFileSync(wasm)})
  const key = JSON.stringify({theme:'marsh',globe:true,seed:2026,port:false,place:[601400,-169560700]})
  for (const [dx,dz] of [[-1,0],[1,0],[0,-1],[0,1]]) {
    const target = contactTarget(20409*dx,20409*dz,[2140*dx,0,2140*dz],43,.1,20419)
    const patch = unpack(landscape(key,true,...target))
    assert.deepEqual(usefulContact(patch,20409*dx,20409*dz), [20416*dx,20416*dz])
    const axis = dx ? patch.east : patch.south
    assert.equal(dx+dz < 0 ? axis[0] : axis.at(-1), (dx+dz)*20544)
  }
})
