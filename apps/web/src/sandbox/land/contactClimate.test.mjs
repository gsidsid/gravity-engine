import test from 'node:test'
import assert from 'node:assert/strict'
import { allowsContact, contactProgram } from './contactClimate.ts'

function piece(count=9) {
  const state=new Float32Array(count*4)
  const mineral=new Float32Array(count*4)
  const burnt=new Float32Array(count*4)
  for(let i=0; i<state.length; i+=4) {
    state.set([4/255,75/255,0,155/255],i)
    mineral.set([1,19/255,0,1],i)
    burnt[i]=4/255
  }
  return {state,mineral,burnt}
}

test('a single desert, ice or snow vertex always restores all materials',()=>{
  for(const kind of ['warm','temperate']){
    const p=piece()
    assert.ok(allowsContact(kind,p))
    for(const [name,channel,x] of [
      ['state',0,5/255], ['state',1,76/255], ['burnt',0,5/255],
      ['mineral',1,20/255], ['mineral',2,1e-7],
    ]) {
      for(const i of [0,1,4,7,8]) {
        const a=p[name],j=i*4+channel,old=a[j]
        a[j]=x
        assert.equal(allowsContact(kind,p),false,kind+' '+name+' '+j)
        a[j]=NaN
        assert.equal(allowsContact(kind,p),false)
        a[j]=old
        assert.equal(allowsContact(kind,p),true)
      }
    }
    assert.equal(allowsContact(kind,piece(0)),false)
    for(const field of Object.keys(p)) assert.equal(allowsContact(kind,{...p,[field]:p[field].subarray(4)}),false)
  }
})

test('retain heave, cracks and heath until every annual mean clears frost',()=>{
  const p=piece()
  for(const temperature of [154/255,140/255,0]){
    p.state[15]=temperature
    assert.equal(allowsContact('warm',p),false)
    assert.equal(allowsContact('temperate',p),true)
  }
  const cold=contactProgram('temperate','meadow')
  assert.deepEqual(cold.defines,['#define NO_DESERT_TILE','#define NO_GROUND_SNOW'])
})

test('only reuse a drawn program and always recheck the actual patch arrays',()=>{
  const p=piece()
  const region=contactProgram('warm','meadow')
  assert.equal(region.permits(p,false),false)
  assert.equal(region.permits(p,true),true)
  assert.equal(region.permits(p,false),false)
  region.used('cube')
  assert.equal(region.ready,false)
  assert.equal(region.permits(p,false),false)
  region.used('main')
  assert.equal(region.ready,true)
  assert.equal(region.permits(p,false),true)
  p.mineral[2]=.2
  assert.equal(region.permits(p,false),false)
  p.mineral[2]=0
  assert.equal(region.permits(p,false),true)
  const next=contactProgram('warm','meadow')
  assert.equal(next.permits(p,false),false)
  next.used('main')
  assert.equal(next.permits(p,false),false)
  assert.equal(next.permits(p,true),true)
})
