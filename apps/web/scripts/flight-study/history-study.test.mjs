import test from 'node:test'
import assert from 'node:assert/strict'
import {reduceHistory} from './history-study.mjs'

function fixture(){
  const fs=Array.from({length:5},(_,index)=>({index,active:true,low:true,whole:true,issues:[],tiles:{covered:true},
    view:Array(16).fill(0),eye:[1,2,3],projection:Array(16).fill(1),output:[2,2],render:[2,2]}))
  const mode='timed',options={width:2,height:2,steps:4,poses:[4],ages:[1,2,4],mode}
  const log={mode,frames:fs,done:true,settle:true,errors:[],gpu:'Apple'}
  const cameras=fs.map(f=>({index:f.index,eye:[...f.eye],sight:[...f.view],projection:[...f.projection]}))
  const total={pixels:4,excluded:0,far:0,outside:0,oldSky:1,occluded:0,behind:0,otherClass:0,overlap:3,
    base:3,material:1,all:1,loose1:1,loose4:2}
  const quads={groups:1,eligible:1,overlap:0,all:0,loose1:0,loose4:0}
  const observations=options.ages.map(age=>({age,mode,index:4,total:{...total},quads:{...quads}}))
  const data={errors:[],cameras,observations,identity:[{index:4,all:4,excluded:0,far:0}]}
  return {log,data,run:()=>reduceHistory(log,data,options)}
}

test('every age requires the same valid projection and all counted pixels',()=>{
  const {data,run}=fixture()
  assert.deepEqual(Object.keys(run()),['1','2','4'])
  data.cameras[0].sight[3]=4
  assert.throws(run,/camera/)
  data.cameras[0].sight[3]=0
  data.observations[0].total.behind=1
  assert.throws(run,/Unbalanced/)
})
test('drop incomplete scenery, substituted age, unmatched identity or false coverage',()=>{
  for(const invalidate of [
    ({log})=>log.frames[1].issues.push('under-resolution'),
    ({log})=>log.gpu='SwiftShader',
    ({data})=>data.observations[1].age=1,
    ({data})=>data.observations[1].quads.all=1,
    ({data})=>data.identity[0].all=3,
    ({data})=>data.observations[1].total.all=4
  ]){
    const f=fixture()
    invalidate(f)
    assert.throws(f.run)
  }
})
