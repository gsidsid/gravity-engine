import assert from 'node:assert/strict'
import test from 'node:test'
import {runInNewContext} from 'node:vm'
import {installAdjacent} from './adjacent-page.mjs'
import {result} from './adjacent.mjs'

function replay(ceiling=false){
  const window={},calls=[]
  runInNewContext('('+installAdjacent.toString()+')('+ceiling+')',{window})
  const event={hasObservers:()=>false}
  const e={isReady:()=>true},engine={_currentEffect:e}
  const a={name:'Terminal • shell and glazing',_storeEffectOnSubMeshes:true,stencil:{},
    needAlphaBlendingForMesh:()=>false,needAlphaTestingForMesh:()=>false,
    onBindObservable:event,onUnBindObservable:event,isReadyForSubMesh:m=>m.ready}
  const data=Array.from({length:9},(_,id)=>{
    const m={ready:true,getClassName:()=>'Mesh',material:a,visibility:1,thinInstanceCount:2,hasThinInstances:true,
      _internalMeshDataInfo:{},_internalAbstractMeshDataInfo:{},metadata:{daylight:id<3?1:undefined},
      onBeforeBindObservable:event,onBeforeRenderObservable:event,onAfterRenderObservable:event,
      onBetweenPassObservable:event,_hasDrawObservers:()=>id===4,
      getWorldMatrix:()=>({m:[id===7?1:0]}),
      _renderWithThinInstances(p,mode,fx,target){
        assert.equal(mode,0)
        assert.equal(fx,e)
        assert.equal(target,engine)
        calls.push('reuse'+id)
      }}
    if(id===8)m.material={name:'Other'}
    return {effect:e,indexCount:6,getMaterial:()=>m.material,getMesh:()=>m,getRenderingMesh:()=>m,
      materialDefines:{LUMEN:true,THIN_INSTANCES:true},_drawWrapper:{_wasPreviouslyReady:true,_wasPreviouslyUsingInstances:true},
      render(){calls.push('draw'+id)}}
  })
  const group={_opaqueSubMeshes:{data,length:data.length},_renderOpaque(){data.forEach(p=>p.render(false))}}
  const scene={_beforeRenderingMeshStage:[],_afterRenderingMeshStage:[]},report={rounds:1}
  const arm=window.__terrainDepth({scene,group,engine,report})
  function step(fast=false){
    calls.length=0
    if(fast)arm()
    group._renderOpaque()
    return calls.slice()
  }
  return {report,data,step}
}

test('warm plan preserves full order, adjacent run boundaries and fresh readiness',()=>{
  const {report,data,step}=replay()
  const baseline=step()
  assert.equal(report.adjacent.followers,3)
  assert.equal(report.adjacent.runs,2)
  assert.equal(report.adjacent.longest,3)
  assert.equal(report.adjacent.reason.observer,1)
  data[1].getMesh().ready=false
  assert.deepEqual(step(true),['draw0','draw1','reuse2','draw3','draw4','draw5','reuse6','draw7','draw8'])
  assert.deepEqual(step(),baseline)
  data.reverse()
  assert.throws(()=>step(true),/sorted order/)
})

test('bounds require complete treatment, order signature and exact attachments',()=>{
  const {step,report}=replay(true)
  const arms=[false,true,false,true,true,false]
  report.samples=arms.map((b,i)=>{
    step(b)
    return {arm:b?'primed':'clear',warm:i<2,calls:9,mismatch:-1,differing:[0,0,0,0,0],
      submitMs:b?1:3,elapsedMs:b?6:7}
  })
  Object.assign(report,{queues:{opaque:9},errors:[],covered:4,calls:9,exact:true})
  assert.equal(result(report).submitSavedMs,2)
  report.samples[4].differing[4]=1
  assert.throws(()=>result(report),/paired replay/)
  report.samples[4].differing[4]=0
  report.adjacent.passes[3].used=0
  assert.throws(()=>result(report),/No eligible/)
})
