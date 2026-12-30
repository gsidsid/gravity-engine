import test from 'node:test'
import assert from 'node:assert/strict'
import { navigation, lenses } from '../src/sandbox/view/navigation.ts'
import { anticipate } from '../src/sandbox/land/lensPath.ts'

test('preview follows the live zoom spring including reversal without moving the view', () => {
  for (const [from, goal] of [[1,3],[3,1.72],[3.9,2],[2,4],[2.8,1]]) {
    const route = navigation(from)
    route.go(goal)
    route.step(.05)
    for (const to of [goal,from]) {
      route.go(to)
      const before = route.level
      const path = route.forecast()
      assert.deepEqual(route.forecast(),path)
      assert.equal(route.level,before)
      assert.equal(route.destination,to)
      let step = 0
      for (const stop of path) {
        while (step < Math.round(stop.seconds*120)) {route.step(1/120);step++}
        assert.ok(Math.abs(stop.level-route.level) < 1e-8, JSON.stringify({stop,actual:route.level}))
      }
    }
  }
})
test('a cold globe and an instant camera change never create a false crossing', () => {
  const route = navigation(2)
  assert.equal(route.forecast(),undefined)
  route.go(4)
  assert.ok(route.forecast(false).every(p => p.level <= lenses.far))
  route.go(3,true)
  assert.equal(route.forecast(),undefined)
})
const zero={x:0,y:0,z:0}, near={four:512,two:256}
function collect(eye, origin=zero, speed=zero, port=false) {
  const calls=[]
  anticipate([{eye,seconds:.5}],origin,speed,port,near,()=>50,(...r)=>calls.push(r))
  return calls
}
test('a forecast uses the camera, ship motion and each chart origin, in metres', () => {
  const eye={x:-1152,y:0,z:512}
  const future=collect(eye,{x:-1024,y:-400,z:128},{x:512,y:-300,z:-1024})
  assert.deepEqual(future.map(r=>r.slice(0,3)),[[2,0,-1],[1,0,-1],[0,0,-1],[-1,0,-1]])
  assert.ok(future.every(r=>r[3]>-.5 && r[3]<0))
  assert.deepEqual(collect({...eye,y:3500}).map(r=>r[0]), [2])
  assert.deepEqual(collect({...eye,y:9000}), [])
  assert.deepEqual(collect({...eye,x:-33000}), [])
  assert.deepEqual(collect({...eye,x:-21600}).map(r=>r[0]), [2,1])
  assert.equal(collect({...eye,x:-33000}, zero,zero,true).length,4)
  assert.deepEqual(collect({...eye,x:NaN}), [])
})
test('a wide exterior view reserves only the two ship columns, never an entire second view', () => {
  const calls=[]
  const flight={x:535,y:0,z:0},origin={x:0,y:-110,z:0}
  const ask=(...r)=>calls.push(r)
  anticipate([],origin,flight,false,near,()=>0,ask)
  assert.equal(calls.length,0)
  anticipate([],origin,flight,false,near,()=>0,ask,true)
  assert.equal(calls.length,8)
  assert.deepEqual(calls.filter(r=>r[0]===-1).map(r=>r.slice(1,3)),[[0,0],[2,0]])
  assert.ok(calls.every(r=>r[3]>-.4 && r[3]<0))
})
