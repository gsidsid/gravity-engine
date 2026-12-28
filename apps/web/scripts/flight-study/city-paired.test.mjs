import assert from 'node:assert/strict'
import {test} from 'node:test'
import {runInNewContext} from 'node:vm'
import {cityPlan,pairedPage,pairedSummary} from './city-paired.mjs'

function replay(change=()=>{},arms) {
  const o={keys:[0],settle:8,size:32,arms}
  const plan=cityPlan(o), log={launch:{},frames:[],errors:[]}
  function mesh(name,visible){
    const atlas=name==='atlas'
    return {
      name:atlas?'Urban • distant 8/0':'Urban • profile 3/0',
      metadata:{city:true,streetInstances:true,cityShapes:atlas},
      material:{}, geometry:{},isVisible:true,isEnabled:()=>true,thinInstanceCount:1,
      alwaysSelectAsActiveMesh:false,isInFrustum:()=>visible,getTotalIndices:()=>6000,
      _thinInstanceDataStorage:{matrixData:new Float32Array(48)},
      _userThinInstanceBuffersStorage:{data:{cityDrawing:new Float32Array([1,4,8])}},
      worldMatrixFromCache:{m:new Float32Array(16)},
    }
  }
  const meshes=[mesh('atlas',true),mesh('profile',false)]
  const scene={meshes,frustumPlanes:[],getEngine:()=>({currentRenderPassId:1}),_isInIntermediateRendering:()=>false}
  const camera=scene.activeCamera={getScene:()=>scene,renderPassId:1}
  const window={__vista:log,__beforeFlightFrame:sample=>sample,__afterFlightFrame:({frame})=>log.frames.push(frame)}
  runInNewContext('('+pairedPage+')(plan)',{window,plan})
  for(const [index,requested] of plan.entries()){
    change(meshes,requested)
    window.__beforeFlightFrame({}, {camera})
    const data=meshes.filter(m=>m.alwaysSelectAsActiveMesh||m.isInFrustum(scene.frustumPlanes))
    scene.getActiveMeshes=()=>({data,length:data.length})
    const calls=data.length,dt=requested.tick===1?1000:20+5*calls
    const frame={index,requested,calls,dt,cpu:calls+2,range:70,eye:[1,2,3],view:[0],projection:[1],fov:.8,
      render:[1280,720],target:{observer:[1,2,3]},jitter:[0,0],phase:index%32}
    window.__afterFlightFrame({frame,scene})
  }
  return {log,o}
}

test('ABBA brackets a live frustum and a separately invalid removal at identical camera phases',()=>{
  const {log,o}=replay((meshes,step)=>{
    // Unused capacity is outside the active prefix and may be replaced.
    meshes[0]._thinInstanceDataStorage.matrixData[21]=step.block??0
  })
  const {pairs,errors,groups}=pairedSummary(log,o)
  assert.deepEqual(errors,[])
  assert.deepEqual(groups.map(r=>r.active),[2,1,1,2,0,0,2])
  assert.deepEqual(groups.map(r=>r.submission.n),Array(7).fill(28))
  assert.deepEqual(pairs.map(p=>[p.arm,p.mean.stock,p.mean.saved]),[['cut',30,5],['missing',30,10]])
  log.frames.at(-2).phase++
  assert.match(pairedSummary(log,o).errors.join(),/drift/)
})

test('changing one active bit or row breaks attribution, even on an invisible address',()=>{
  const {log,o}=replay((meshes,step)=>{
    if(step.block===2)meshes[1]._thinInstanceDataStorage.matrixData[1]=-0
    if(step.block===5)meshes[0]._userThinInstanceBuffersStorage.data.cityDrawing[0]=3
  })
  const report=pairedSummary(log,o)
  assert.match(report.errors.join(),/profile/)
  assert.match(report.errors.join(),/distant/)
})

test('lighter cuts leave the atlas visible even when it could be culled',()=>{
  const {log,o}=replay((meshes,step)=>{
    if(!step.tick&&step.arm==null){
      meshes[0].getTotalIndices=()=>54
      meshes[0].isInFrustum=()=>false
    }
  },['lite','profiles','cut'])
  const {groups,errors}=pairedSummary(log,o)
  assert.deepEqual(errors,[])
  assert.deepEqual(groups.map(r=>r.active),[2,1,1,2,1,1,2,0,0,2])
})

test('non-cycle sizes and unknown exclusions cannot masquerade as a baseline',()=>{
  assert.throws(()=>cityPlan({size:40}))
  assert.throws(()=>cityPlan({arms:['unknown']}))
  assert.throws(()=>cityPlan({keys:[50]}))
})
