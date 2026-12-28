import assert from 'node:assert/strict'
import { test } from 'node:test'
import { selection, simulate, windows, median } from './flyby.mjs'
const eye={x:0,y:8,z:0,fov:.82,yaw:0}
const trees=Array.from({length:60},(_,i)=>({x:(i%3)-1,y:0,z:8+i*3,h:12,species:0}))
const samples=[{fine:{ms:40,bytes:100},coarse:{ms:20,bytes:60}}]
const record=(z,i,stopped=false)=>{
  const pose={...eye,z}
  return {time:i/60,eye:pose,...selection(trees,pose),stopped}
}
test('a turn splits windows, even if the same tree returns',()=>{
  const pose=record(0,0)
  const a=windows(trees,[pose,{...pose,fine:[]},pose],60)
  assert.equal(a.windows,2*pose.fine.length)
  assert.equal(a.onScreen,a.windows)
  assert.equal(a.under100ms,a.windows)
  assert.equal(median([2,1,5,4]),3)
})
test('a brake eventually restores every eligible close tree, with all work accounted for',()=>{
  const frames=Array.from({length:350},(_,i)=>record(Math.min(96,i*2),i,i>=48))
  const paths=['fifo','cancel','forecast'].map(p=>simulate({trees,samples},frames,60,p))
  assert.equal(paths[0].cancelled,0)
  assert.ok(paths[1].cancelled>0)
  for(const path of paths){
    assert.equal(path.visible,paths[0].visible)
    assert.equal(path.requested,path.cancelled+path.completed+path.unfinished)
    assert.ok(path.full+path.middle<=path.visible)
    assert.ok(path.stopAllMs!==null&&path.stopAllMs<3000)
    assert.equal(path.unfinished,0)
  }
})
test('at rest fine arrivals supersede queued middle forms with identical coverage and timing',()=>{
  const frames=Array.from({length:180},(_,i)=>record(0,i,true))
  const a=simulate({trees,samples},frames,60,'fifo')
  const b=simulate({trees,samples},frames,60,'cancel')
  assert.equal(a.stale,frames[0].fine.length)
  assert.ok(b.cancelled>0)
  assert.equal(b.stale+b.cancelled,a.stale)
  assert.equal(b.completed+b.cancelled,a.completed)
  for(const key of ['visible','full','middle','stopFirstMs','stopAllMs','weightedCoverage'])
    assert.equal(b[key],a[key])
  assert.equal(a.stopFirstMs,100)
  assert.equal(a.visible,frames[0].fine.length*180)
})
