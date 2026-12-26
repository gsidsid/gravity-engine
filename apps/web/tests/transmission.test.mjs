import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pressureCycle,jetCurve } from '../src/sandbox/acoustics/propulsion.ts'

test('a long feathered burn only releases pressure three continuous seconds after the final pulse',()=>{
 const pump=pressureCycle()
 assert.equal(pump.advance(0,0),undefined)
 assert.deepEqual(pump.advance(.1,.9),{phase:'ignite',load:.9})
 for(let i=1;i<=38;i++){
   assert.equal(pump.advance(i,0).phase,'coast')
   assert.equal(pump.advance(i+.11,0),undefined)
   assert.equal(pump.advance(i+.16,.14).phase,'resume')
 }
 assert.equal(pump.advance(39,0).phase,'coast')
 assert.equal(pump.advance(41.999,0),undefined)
 assert.deepEqual(pump.advance(42,0),{phase:'shutdown',load:.9})
 assert.equal(pump.advance(42.00001,0),undefined)
 assert.deepEqual(pump.advance(42.005,.17),{phase:'ignite',load:.17})
})
test('a throttle input on a boundary wins over shutdown, and pause or reset cancels any pending cue',()=>{
 const pump=pressureCycle()
 for(const how of ['pause','reset','restart']){
   pump.advance(0,.82)
   pump.advance(.5,0)
   if(how==='pause')pump.advance(.6,0,false)
   if(how==='reset')pump.reset()
   if(how==='restart')assert.equal(pump.advance(3.5,.2).phase,'ignite')
   assert.equal(pump.advance(5,how==='restart'?.2:0),undefined)
   pump.reset()
 }
})
test('jet pressure is continuous and soft at zero, direction affects pan only',()=>{
 for(const axis of [0,1,2]){
   const full=jetCurve(axis,1,0),reverse=jetCurve(axis,-1,0)
   assert.deepEqual({...reverse,pan:-reverse.pan},full)
   assert.ok(full.gain<.11&&full.cutoff<=2600&&full.lag>=.05)
   assert.ok(jetCurve(axis,.001,1).gain<.001)
   assert.equal(jetCurve(axis,0,1).gain,0)
   assert.ok(jetCurve(axis,0,1).lag>=.05)
   assert.equal(jetCurve(axis,0,-1).pan,reverse.pan)
 }
})
