import test from 'node:test'
import assert from 'node:assert/strict'
import {localDetail,poseDetail,reviewDetail} from './visible-detail.mjs'

function pose(branches=352){
  return {index:12,phase:12,historyAge:24,count:76,projection:[1],sun:[0],render:[480,270],
    output:[480,270],tiles:{covered:true,lensReady:true},woods:{branches,triangles:branches*520,drawn:146457}}
}
test('detects lost detailed trees even at equal card counts and never charges a disagreement to the new build',()=>{
  const loss=poseDetail([pose(),pose(),pose(36)],true)
  assert.deepEqual(loss.issues,[])
  assert.equal(loss.drawn.lost,0)
  assert.equal(loss.branches.lost,316)
  assert.equal(loss.branches.spread,0)
  const unstable=poseDetail([pose(),pose(0),pose(36)],true)
  assert.equal(unstable.branches.lost,0)
  assert.equal(unstable.branches.spread,352)
})
test('a shifted, missing or corrupted count cannot become a good frame',()=>{
  assert.throws(()=>poseDetail([pose(),pose()],true))
  assert.throws(()=>poseDetail([pose(),{...pose(),index:14},pose()],true))
  assert.throws(()=>poseDetail([pose(),pose(),pose(-1)],true))
  const p={...pose(),count:75,historyAge:7,tiles:{covered:true,lensReady:false}}
  assert.deepEqual(poseDetail([pose(),pose(),p],true).issues,['historyAge','grain','terrain'])
})
test('a single softened tile is localized even when the mean colour is unchanged',()=>{
  const rgb=Uint8Array.from({length:32*16*3},(_,i)=>(Math.floor(i/3)%2)*128)
  const blurred=rgb.map((v,i)=>Math.floor(i/3)%32>=16?64:v)
  const shifted=rgb.map(v=>128-v)
  const soft=localDetail([rgb,rgb,blurred],32,16)
  assert.deepEqual(soft.softest.at,[16,0])
  assert.ok(soft.softest.contrast>.2)
  const different=localDetail([rgb,rgb,shifted],32,16)
  assert.equal(different.softest.contrast,0)
  assert.ok(different.most.score>.49)
  const disagree=localDetail([rgb,shifted,shifted],32,16)
  assert.equal(disagree.most.score,0)
  assert.ok(disagree.most.errors[2]>.49)
})
test('a single changed border pixel and unsupported sizes stay visible',()=>{
  const a=new Uint8Array(17*17*3),t=a.slice()
  t.fill(210,t.length-3)
  const p=localDetail([a,a,t],17,17)
  assert.deepEqual(p.most.at,[16,16])
  assert.ok(p.most.score>.8)
  assert.throws(()=>localDetail([a,a,t],16,17))
})
test('a missing repeat or a timed or unregistered replay never produces a summary',async()=>{
  for(const links of [[{},null,{}],[{},{},{timed:true}],Array(3).fill({syncPhase:true,shots:[{index:0}],steps:0,mode:'pictures',done:false})]){
    const p=await reviewDetail(...links,()=>{throw Error('Unexpected read')})
    assert.equal(p.complete,false)
    assert.ok(p.errors.length)
    assert.equal(p.frames.length,0)
    assert.ok(!p.errors.includes('Unexpected read'))
  }
})
