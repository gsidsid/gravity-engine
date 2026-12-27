import assert from 'node:assert/strict'
import test from 'node:test'
import { ventRange, ventVisibility, ventsAround } from './vents.ts'
import { look, reach, sharpen } from '../view/detail.ts'

const flat = () => 5
test('cold ground does not steam', () => assert.equal(ventsAround(0, 0, () => 0, flat).length, 0))
test('a vent keeps its place while the ship moves', () => {
  const spot = (x, z) => (Math.hypot(x - 80, z + 40) < 60 ? 1 : 0)
  const a = ventsAround(0, 0, spot, flat),
    b = ventsAround(33, -71, spot, flat)
  assert.ok(a.length > 1 && a.length <= 11)
  const places = (list) => list.map((v) => v.x + ' ' + v.z).sort()
  assert.deepEqual(places(a), places(b))
})


test('the steam core fades with the lens and considers height above the outlet', () => {
  look(.8,1080)
  sharpen(1/3)
  const r = ventRange()
  assert.ok(r>340)
  assert.equal(ventVisibility(.6,reach(2,4)),1)
  assert.ok(Math.abs(ventVisibility(.6,reach(2,3))-.5)<1e-10)
  assert.equal(ventVisibility(.6,reach(2,2)),0)
  assert.deepEqual(ventsAround(0,0,()=>1,flat,2*r),[])
  assert.ok(ventsAround(0,0,()=>1,flat,30).length>0)
  look(.2,1080)
  assert.ok(ventRange()>3*r)
  let calls=0
  const far=ventsAround(0,0,()=>{calls++;return 1},flat,2*r)
  assert.ok(far.length>0)
  assert.ok(calls<8000)
})

test('extreme zoom has bounded survey work and cannot repeat a vent',()=>{
  look(.025,2160)
  sharpen(2)
  let calls=0
  const vents=ventsAround(-240,809,()=>{calls++;return .9},flat,0)
  assert.equal(new Set(vents.map(v=>v.x+','+v.z)).size,vents.length)
  assert.ok(calls<18000)
})
