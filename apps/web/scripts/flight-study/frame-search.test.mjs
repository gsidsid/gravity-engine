import test from 'node:test'
import assert from 'node:assert/strict'
import {factorial} from './frame-search.mjs'

test('each combination exactly once between matched baseline measurements',()=>{
  const a=factorial(1280,{timed:true})
  const b=factorial(1280,{timed:true,reverse:true})
  const unlabel=({inner,grid,paths})=>[inner,grid,paths]
  assert.deepEqual(a.map(unlabel),b.reverse().map(unlabel))
  assert.equal(new Set(a.map(v=>v.label)).size,9)
  assert.equal(a[0].label,'base')
  assert.equal(a.at(-1).label,'repeat')
  for(const w of [1280,960,640,512])for(const g of [2,4]){
    const item=a.slice(0,-1).filter(v=>v.grid===g&&v.inner[0]===w)
    assert.equal(item.length,1)
    assert.deepEqual(item[0].paths,[w/g,w*9/16/g])
  }
})

test('no timer or readback traffic inside FPS sweeps',()=>{
  for(const invalid of [{gpu:true},{timed:false},{sizes:'960'},{grids:'3'}])
    assert.throws(()=>factorial(1280,{timed:true,...invalid}))
})
