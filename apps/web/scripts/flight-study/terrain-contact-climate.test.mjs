import assert from 'node:assert/strict'
import test from 'node:test'
import { sandContact } from '../../src/sandbox/land/contactClimate.ts'

function patch() {
  const n=257*257, column=()=>new Float32Array(n*4)
  const state=column()
  for(let j=0;j<n;j++)state.set([4/255,75/255,116/255,155/255],4*j)
  return {nested:true,indices:new Uint32Array(6*256*256),climate:column(),grass:column(),mineral:column(),burnt:column(),state}
}

test('a single unsupported field anywhere, including the last rim vertex, rejects sand contact',()=>{
  const high=patch()
  assert.ok(sandContact(high))
  for(const [name,k,bad] of [['grass',0,1e-9],['grass',1,1],['grass',2,1],['grass',3,1],
    ['mineral',0,1],['mineral',2,1],['state',0,.02],['state',1,.30],['state',2,.45],
    ['state',3,154/255],['climate',3,.015],['burnt',0,.021],['state',2,NaN]]){
    const field=high[name]
    const last=field.length-4+k, prior=field[last]
    field[last]=bad
    assert.equal(sandContact(high),false,name+' channel '+k)
    field[last]=prior
  }
  assert.equal(sandContact({...high,nested:false}),false)
  assert.equal(sandContact({...high,indices:high.indices.subarray(3)}),false)
  assert.equal(sandContact({...high,grass:high.grass.subarray(4)}),false)
})

test('a constant cover certificate saves only that field, never the moving state or canopy scan',()=>{
  const high=patch(), kept={pasture:true,arid:true,burnt:true,earth:true}
  assert.ok(sandContact(high,kept))
  high.climate[9011]=.04
  assert.equal(sandContact(high,kept),false)
  high.climate[9011]=0
  high.state[10334]=.35
  assert.equal(sandContact(high,kept),false)
  high.state[10334]=.55
  high.grass.fill(.1)
  assert.equal(sandContact(high,kept),false)
})
