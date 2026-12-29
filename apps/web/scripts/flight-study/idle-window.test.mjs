import {strict as assert} from 'node:assert'
import test from 'node:test'
import {idleWindow} from './idle-window.mjs'
const point=(busyFraction=.01)=>({ticks:{busyFraction,coverage:1},elapsedMs:4000,status:'observed'})

test('requires consecutive low total load windows and preserves earlier contention',async()=>{
  const values=[.03,.66,.119,.12,.001,0,.7]
  const saved=[]
  const group=await idleWindow({sample:({seconds})=>{
    assert.equal(seconds,4)
    return point(values.shift())
  },save:r=>saved.push([r.history.length,r.status])})
  assert.equal(group.status,'quiet')
  assert.equal(saved.length,6)
  assert.equal(group.history[1].ticks.busyFraction,.66)
  assert.deepEqual(saved.at(-1),[6,'quiet'])
  assert.deepEqual(values,[.7])
})
test('incomplete accounting, bad ticks and high load do not delay indefinitely',async()=>{
  for(const suspect of [point(null),point(-.4),point(.45),{...point(),elapsedMs:1000},
    {...point(),ticks:{busyFraction:0,coverage:0}},{...point(),status:'invalid-ticks'}]){
    const seq=[point(),suspect,point()]
    const v=await idleWindow({sample:()=>seq.shift(),limit:3})
    assert.equal(v.status,'expired')
    assert.equal(v.history.length,3)
  }
  for(const limit of [NaN,1,4.5,99])await assert.rejects(idleWindow({limit}))
})
