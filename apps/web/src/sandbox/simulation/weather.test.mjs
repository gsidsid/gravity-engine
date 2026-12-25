import assert from 'node:assert/strict'
import test from 'node:test'
import { hydrometeors, transport } from './weather.ts'

test('advection is seekable, anchored at takeoff and responds to bounded gusts',()=>{
  const wind=[12,1,-3], t=4000
  assert.deepEqual(transport('meadow',0,wind),[0,0,0])
  const at=transport('marsh',t,wind)
  transport('marsh',5,[3,4,0])
  assert.deepEqual(transport('marsh',t,wind),at)
  const calm=transport('marsh',t,[4,0,7])
  assert.deepEqual(calm,[4*t,0,7*t])
  assert.ok(Math.hypot(...at.map((v,i)=>v-calm[i]))<48)
  assert.notDeepEqual(transport('ice',t,wind),at)
})

test('rain turns to snow continuously and ice can blow snow without precipitation',()=>{
  const still=[0,0,0]
  assert.deepEqual(hydrometeors('alpine',280,.8,still),{snow:0,rain:.8,drift:0})
  assert.deepEqual(hydrometeors('alpine',273.15,.8,still),{snow:.4,rain:.4,drift:0})
  assert.deepEqual(hydrometeors('alpine',266,.8,still),{snow:.8,rain:0,drift:0})
  assert.ok(hydrometeors('ice',243,0,[11,0,0]).snow>0)
  assert.equal(hydrometeors('ice',254,1,[22,0,0]).snow,1)
})

test('dry crosswinds lift dust, rain suppresses it',()=>{
  for(const terrain of ['badlands','dune']){
    assert.equal(hydrometeors(terrain,320,0,[0,15,0]).drift,0)
    assert.equal(hydrometeors(terrain,320,0,[0,0,16]).drift,.5)
    assert.equal(hydrometeors(terrain,310,1,[26,0,0]).drift,0)
  }
  assert.equal(hydrometeors('marsh',310,0,[26,0,0]).drift,0)
})

