import assert from 'node:assert/strict'
import test from 'node:test'
import { sharedSurvey } from './shared.ts'

test('rolling charts share GPU storage once and cancellation never invalidates the visible survey',()=>{
  let uploads=0, disposals=0
  const take=sharedSurvey(()=>({serial:++uploads,dispose(){disposals++}}))
  const scene={},paint={}
  const a=take(scene,paint,2026)
  for(let i=0;i<30;i++){
    const cancelled=take(scene,paint,2026)
    assert.equal(a.value,cancelled.value)
    cancelled.release()
    cancelled.release()
  }
  const b=take(scene,paint,2026)
  a.release()
  assert.equal(uploads,1)
  assert.equal(disposals,0)
  b.release()
  assert.equal(disposals,1)
  const restored=take(scene,paint,2026)
  assert.notEqual(restored.value,a.value)
  restored.release()
  assert.equal(disposals,2)
})

test('different climate descriptions, seeds and contexts never share an allocation',()=>{
  const take=sharedSurvey((scene,input,seed)=>({scene,input,seed,dispose(){}}))
  const world={}, climate={}
  const all=[take(world,climate,1),take(world,climate,2),take(world,{},1),take({},climate,1)]
  assert.equal(new Set(all.map(x=>x.value)).size,4)
  for(const lease of all)lease.release()
})

test('a failed initial upload can retry safely',()=>{
  let retries=0
  const take=sharedSurvey(()=>{
    if(!retries++)throw Error('simulated failed allocation')
    return {dispose(){}}
  })
  const world={}, climate={}
  assert.throws(()=>take(world,climate,0))
  take(world,climate,0).release()
  assert.equal(retries,2)
})
