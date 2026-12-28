import assert from 'node:assert/strict'
import test from 'node:test'
import {forestContact} from './forest-contact-guard.mjs'
import {alpineContact} from '../../src/sandbox/land/contactClimate.ts'

function sample(){
  const column=()=>new Float32Array(4*257**2)
  const state=column()
  for(let i=3;i<state.length;i+=4)state[i]=150/255
  return {state,mineral:column(),burnt:column(),indices:new Uint32Array(6*256**2),nested:true}
}
test('the contact proof includes a single exceptional value on the final blended edge',()=>{
  const p=sample()
  assert.equal(forestContact(p).eligible,true)
  for(const [name,k,x] of [['state',1,.295],['state',0,.016],['state',3,144.99/255],
    ['mineral',1,.075],['mineral',2,1e-10],['burnt',0,.016]]){
    const a=p[name],i=a.length-4+k,prior=a[i]
    a[i]=x
    assert.equal(forestContact(p).eligible,false)
    a[i]=NaN
    assert.equal(forestContact(p),null)
    assert.equal(alpineContact(p),false)
    a[i]=prior
  }
})
test('no non-nested or incomplete patch may qualify',()=>{
  const p=sample()
  for(const bad of [{nested:false},{indices:p.indices.subarray(3)},{state:p.state.subarray(4)},
    {mineral:null},{burnt:new Uint8Array(p.burnt.length)}]){
    assert.equal(forestContact({...p,...bad}),null)
    assert.equal(alpineContact({...p,...bad}),false)
  }
})
test('a whole-field certificate never covers the annual temperature or first tuple',()=>{
  const p=sample(),kept={arid:true,burnt:true}
  assert.equal(alpineContact(p,kept),true)
  p.state[p.state.length-1]=144/255
  assert.equal(alpineContact(p,kept),false)
  p.state[p.state.length-1]=150/255
  p.mineral[2]=.01
  assert.equal(alpineContact(p,kept),false)
  p.mineral[2]=0
  p.burnt[0]=.02
  assert.equal(alpineContact(p,kept),false)
})
