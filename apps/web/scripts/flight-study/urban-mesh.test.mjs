import { test } from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { recordMeshes } from './urban-mesh-page.mjs'

function study(options){
  const log={mode:'timed',ready:true,whole:true,frames:[]}
  const window={__routeLog:log}
  runInNewContext('('+recordMeshes.toString()+')(options)',{options,window,performance})
  const camera={layerMask:1,getScene:()=>scene}
  let available=false,queries=0
  const gl={
    QUERY_RESULT_AVAILABLE:1,QUERY_RESULT:2,ANY_SAMPLES_PASSED:3,
    createQuery(){return {id:queries++}},
    beginQuery(){},endQuery(){},deleteQuery(){},
    getQueryParameter(query,what){
      if(what===1)return available
      assert.ok(available,'attempted blocking read')
      return query.id!==0
    },
  }
  const engine={currentRenderPassId:7,_gl:gl,drawElementsType(){},drawArraysType(){}}
  class Mesh {
    constructor(name,enabled=true){
      this.name=name
      this.enabled=enabled
      this.isVisible=true
      this.visibility=1
      this.layerMask=1
      this.thinInstanceCount=35
      this.metadata={streetWall:true}
    }
    getClassName(){return 'Mesh'}
    isEnabled(){return this.enabled}
    isReady(){return true}
    isInFrustum(){return true}
    getLOD(){return this}
    computeWorldMatrix(){this.thinInstanceRefreshBoundingInfo()}
    thinInstanceRefreshBoundingInfo(){}
    render(){engine.drawElementsType(0,0,6,this.thinInstanceCount)}
  }
  const a=new Mesh('a'),b=new Mesh('b',false),c=new Mesh('c'),meshes=[a,b,c]
  if(options.hidden){
    for(const metadata of [{},{shadowOnly:true},{movingRoof:true},{city:true}]){
      const extra=new Mesh('part • launch facilities')
      Object.assign(extra,{metadata:{gravityMobile:true,...metadata},thinInstanceCount:0,
        isVisible:false,alwaysSelectAsActiveMesh:true,_thinInstanceDataStorage:{matrixBuffer:{}}})
      meshes.push(extra)
    }
  }
  const list={length:meshes.length,data:meshes},active={length:2,data:[a,c]}
  const scene={meshes,activeCamera:camera,getEngine:()=>engine,getActiveMeshCandidates:()=>list,
    getActiveMeshes:()=>active,_activeMesh(){}}
  const keys=['BeforeActiveMeshesEvaluation','AfterActiveMeshesEvaluation','BeforeDrawPhase','AfterDrawPhase']
  const ops=[]
  for(const key of keys)scene['on'+key+'Observable']={add:fn=>ops.push(fn)}
  window.__beforeFlightFrame=sample=>sample
  const frame=index=>{
    log.frames.length=index
    assert.equal(window.__beforeFlightFrame(index,{camera}),index)
    ops[0]()
    const chosen=scene.getActiveMeshCandidates()
    for(const mesh of chosen.data){
      if(!mesh.isReady()||!mesh.isEnabled())continue
      mesh.computeWorldMatrix()
      scene._activeMesh(mesh,mesh)
    }
    ops[1]()
    assert.equal(scene.getActiveMeshCandidates(),list)
    ops[2]()
    for(const mesh of active.data)mesh.render()
    ops[3]()
    return Array.from(chosen.data,m=>m.name)
  }
  return {frame,window,resolve(){available=true;window.__urbanMeshPoll()}}
}
test('query only on sampled frames, count nested work, wait for availability',()=>{
  const {frame,window,resolve}=study({sample:2,coverage:2})
  frame(1)
  frame(2)
  const t=window.__urbanMeshes,b=t.frames[1].groups.streetWall
  assert.equal(t.missing.length,0)
  assert.deepEqual([b.disabled,b.active,b.refreshCopies,b.submissions,b.work],[1,2,70,2,420])
  assert.equal(b.methods.ready.count,3)
  assert.equal(t.queries,2)
  window.__urbanMeshPoll()
  assert.equal(t.unresolved,2)
  resolve()
  assert.deepEqual([t.unresolved,b.resolved,b.noSamples,b.noSampleWork],[0,2,1,210])
})
test('paired trial keeps camera order, enables no queries and never mutates the provider input',()=>{
  const {frame,window}=study({paired:true})
  const all=['a','b','c'],filtered=['a','c']
  assert.deepEqual([frame(1),frame(2),frame(3),frame(4)],[all,filtered,filtered,all])
  assert.equal(window.__urbanMeshes.queries,0)
  assert.equal(window.__urbanMeshes.frames[1].skipped,1)
})
test('hidden trial excludes only zero-copy port detail, leaving shadow, city and roof tier controls',()=>{
  const {frame,window}=study({paired:true,hidden:true})
  assert.equal(frame(1).length,7)
  assert.equal(frame(2).length,5)
  assert.equal(window.__urbanMeshes.frames[1].idle,1)
  assert.equal(window.__urbanMeshes.frames[1].skipped,2)
  assert.equal(frame(4).length,7)
})
