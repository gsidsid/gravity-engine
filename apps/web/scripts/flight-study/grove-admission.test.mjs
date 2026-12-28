// Node 24. Exercise the actual transformed queue, no renderer needed.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {test} from 'node:test'
import {grovePlugin} from './grove-admission-build.mjs'
import {installGrove} from './grove-admission-page.mjs'
import {assess,compare,displacement,stressHooks} from './grove-admission.mjs'

const plugin=grovePlugin()
const transformed=name=>{
  const file=new URL('../../src/sandbox/'+name,import.meta.url)
  return stripTypeScriptTypes(plugin.transform(readFileSync(file,'utf8'),file.pathname))
}
const source=transformed('genesis/gardenQueue.ts')
const {gardenQueue}=await import('data:text/javascript,'+encodeURIComponent(source))
test('the exact queue, stand and branch hook points still exist',async()=>{
  assert.match(transformed('land/stands.ts'),/__groveStudy/)
  assert.match(transformed('genesis/woods.ts'),/studyLists/)
  plugin.buildEnd()
  const hook=stressHooks()
  try{
    const {runRoute,routeSummary}=await import('./route.mjs')
    assert.equal(typeof runRoute,'function')
    assert.match(routeSummary.toString(),/3\*steps\/4-i/)
  }finally{hook.deregister()}
})

function setup(policy='pause'){
  globalThis.__routeLog={frames:[]}
  installGrove(policy)
  const study=globalThis.__groveStudy
  const root={position:{x:0,z:0}},trees=new Float32Array(8*12),patches=[{trees}]
  const axis=new Float64Array(257),heights=new Float32Array(257*257)
  axis[0]=-128;axis[256]=128
  const field={east:axis,south:axis,nested:true,heights}
  const down=new Set(),lists={grown:new Set(),branches:new Set(),hidden:new Set()}
  const sent=[],replies=[]
  const queue=gardenQueue(o=>sent.push(o.id))
  const ask=(id,z=-8,extra={})=>queue.ask({id,x:0,z,leaves:8192,fine:false,...extra},r=>replies.push(r.id))
  function view(z,y=48,gaze=1,fov=.82){
    study.eye(root,patches,[0,y,z],{x:0,y:0,z:gaze},fov,down,field,()=>0)
    study.draw(root,lists)
    globalThis.__routeLog.frames.push({})
  }
  view(0);view(4);view(8)
  return {sent,replies,queue,ask,study,view,field,down,lists}
}
test('no eligible work is changed by freezing pending jobs and soliciting fresh ones',()=>{
  const {sent,replies,queue,ask,view}=setup()
  ask(1,22)
  ask(2,24)
  const cancel=ask(3)
  ask(4,30)
  ask(5)
  assert.deepEqual(sent,[1,2])
  queue.receive({id:1,ms:2})
  queue.receive({id:2,ms:1})
  assert.deepEqual(sent,[1,2,4])
  assert.deepEqual(replies,[1,2])
  assert.equal(cancel(),true)
  view(8)
  assert.deepEqual(sent,[1,2,4,5])
  queue.receive({id:4,ms:1});queue.receive({id:5,ms:1})
  assert.deepEqual(replies,[1,2,4,5])
})
test('brakes, reciprocal motion, yaw reversal and lens changes wake a held queue',()=>{
  for(const move of [[8],[4],[12,48,-1],[12,48,1,.84],[12,46]]){
    const {sent,queue,ask,view,study}=setup()
    ask(2)
    assert.equal(queue.queued,1)
    assert.equal(queue.sent,0)
    view(...move)
    assert.deepEqual(sent,[2])
    assert.equal(study.report.jobs[0].sent.defer,false)
  }
})
test('current eligibility is protected even behind the eye, including a snapped root',()=>{
  const {field,down,ask,sent,queue}=setup()
  // At z=-8, cell offset is -32. A raised root takes it inside 47 m.
  field.heights[96*257+128]=6
  ask(1)
  down.add(2)
  ask(2,-14)
  assert.deepEqual(sent,[1,2])
  queue.receive({id:1,ms:1})
  queue.receive({id:2,ms:1})
  field.nested=false
  ask(3)
  ask(4,-24,{leaves:undefined})
  assert.deepEqual(sent,[1,2,3,4])
})
test('a busy rank queue bypasses stale work but accepts it if nothing else is waiting',()=>{
  for(const policy of ['fifo','rank']){
    const {sent,queue,ask}=setup(policy)
    ask(0,15);ask(1,20);ask(2);ask(3,30)
    queue.receive({id:0,ms:2})
    queue.receive({id:1,ms:3})
    assert.deepEqual(sent,policy==='rank'?[0,1,3,2]:[0,1,2,3])
  }
})
test('optional high-flight ceiling defers the next forward tree only while safely above its root',()=>{
  const {sent,ask,view}=setup('glide')
  ask(2,14)
  assert.deepEqual(sent,[])
  view(12,47.6)
  assert.deepEqual(sent,[2])
})
test('monitor counts a missing full form even if no corresponding job was posted',()=>{
  const {study,view,ask,lists}=setup()
  ask(1)
  lists.grown.add(1)
  view(8,40)
  const trace=study.report
  const trial=structuredClone(trace)
  trial.eyes.at(-1).samples=[]
  assert.equal(compare(trace,trial).lostFull,1)
  const frames=trace.eyes.map(e=>({index:e.frame,observer:e.eye,began:e.at,ms:e.at}))
  const log={frames,errors:[]}
  assert.equal(assess(log,trace).metrics.errors.length,0)
  frames[2].observer=[0,0,0]
  assert.ok(assess(log,trace).metrics.errors.length)
})
test('displacement compares posted multisets, not counts of cancelled requests',()=>{
  const one={id:2,x:4,z:9,species:12,height:8,leaves:8192,fine:false,coarse:true,
    sent:{recording:true},reply:{recording:true,workerMs:200}}
  const a={jobs:[one,one,{...one,sent:{recording:false}}]}
  const b={jobs:[{...one,id:15},{...one,z:21,reply:undefined}]}
  assert.deepEqual(displacement(a,b),{before:2,after:2,matched:1,removed:1,added:1,
    removedCoarse:1,addedCoarse:1,removedWorkerMs:200,addedWorkerMs:0})
})
