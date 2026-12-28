import test from 'node:test'
import assert from 'node:assert/strict'
import {auditAtlas} from './wood-scatter.mjs'

function fixture(arm){
  // 2x2 RG8 read as RGBA8, 3x4 RGBA32UI read without conversion.
  const trace={arm,shapes:[[2,2],[3,4]]},checked=2*2*4+3*4*16
  const row={writes:[0,0],bytes:[0,0],gap:0,flushes:0,uploads:0,subimages:0,
    staging:0,draws:0,copyMs:0,flushMs:0,consumers:[],checked}
  const work={...row,writes:[2,1],bytes:[8,16],gap:3,flushes:1,consumers:['main/layers'],
    staging:8192,uploads:1,draws:2}
  if(arm==='pbo')Object.assign(work,{staging:48,draws:0,subimages:3})
  if(arm==='early')Object.assign(work,{staging:24,draws:0,subimages:3,consumers:['entry']})
  if(arm==='queued')Object.assign(work,{staging:0,draws:0,uploads:3,subimages:3})
  if(arm==='stock')Object.assign(work,{staging:0,draws:0,uploads:3,subimages:3,flushes:0,consumers:[]})
  const log={frames:[{cut:{}},{index:1,cut:{atlas:work}},{index:2,cut:{atlas:row}}]}
  return {work,row,audit:(verify=true)=>auditAtlas(log,trace,arm,verify)}
}
test('proof includes the whole resident texture pair on quiet and active turns',()=>{
  for(const arm of ['stock','queued','pbo','scatter','early']){
    const {work,row,audit}=fixture(arm)
    assert.equal(audit().checked,416)
    assert.throws(()=>audit(false),/Unbalanced/)
    row.checked--
    assert.throws(()=>audit(),/Unbalanced/)
    row.checked=work.checked=0
    assert.equal(audit(false).gap,3)
    work.uploads--
    assert.throws(()=>audit(false),/Unbalanced/)
  }
})
test('early staging must preserve the exact byte total before the frame starts',()=>{
  const {work,audit}=fixture('early')
  work.staging++
  assert.throws(()=>audit(),/Unbalanced/)
  work.staging--
  work.consumers=['end']
  assert.throws(()=>audit(),/Unbalanced/)
})
test('reject empty streams, missing write sources and missing scatter submissions',()=>{
  const {work,audit}=fixture('scatter')
  work.draws=0
  assert.throws(()=>audit(),/Unbalanced/)
  work.draws=2
  work.staging=2
  assert.throws(()=>audit(),/Unbalanced/)
  work.staging=8192
  work.gap=0
  assert.throws(()=>audit(),/worker updates/)
  work.gap=2
  work.writes[1]=0
  work.bytes[1]=0
  assert.throws(()=>audit(),/worker updates/)
})
