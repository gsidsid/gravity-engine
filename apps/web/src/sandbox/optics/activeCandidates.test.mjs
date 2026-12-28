import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import '@babylonjs/core/Meshes/thinInstanceMesh.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { instanceBounds } from '../port/instanceBounds.ts'
import { askForCopies } from '../view/rehearse.ts'
import { activeCandidates } from './activeCandidates.ts'

function fixture(t){
  const engine=new NullEngine(),scene=new Scene(engine)
  const camera=new FreeCamera('flight',new Vector3(0,0,-20),scene)
  scene.activeCamera=camera
  scene.updateTransformMatrix(true)
  engine.currentRenderPassId=camera.renderPassId
  const paint=new StandardMaterial('port',scene)
  const dataset={state:'ready',scenery:'whole'}
  const canvas=engine.getRenderingCanvas
  engine.getRenderingCanvas=()=>({dataset})
  t.after(()=>{engine.getRenderingCanvas=canvas;scene.dispose();engine.dispose()})
  const make=name=>{
    const m=new Mesh(name,scene)
    m.material=paint
    m.setVerticesData('position',[0,0,0,1,0,0,0,1,0])
    m.setIndices([0,1,2])
    m.isPickable=false
    m.alwaysSelectAsActiveMesh=true
    return m
  }
  function mobile(name,owned=true){
    const m=make(name)
    m.metadata={gravityMobile:true}
    m.thinInstanceSetBuffer('matrix',Float32Array.from(Matrix.Identity().m),16,false)
    const refresh=owned&&instanceBounds(m)
    m.isVisible=false
    m.thinInstanceCount=0
    return {m,refresh}
  }
  function candidates(){
    for(const step of scene._beforeEvaluateActiveMeshStage)step.action()
    const list=scene.getActiveMeshCandidates()
    const names=list.data.slice(0,list.length).map(m=>m.name)
    scene.onAfterActiveMeshesEvaluationObservable.notifyObservers(scene)
    return names
  }
  return {engine,scene,camera,dataset,make,mobile,candidates}
}

test('ordinary evaluation preserves order and includes newly activated copies in the very same frame',t=>{
  const {scene,camera,make,mobile,candidates}=fixture(t)
  const parent=new TransformNode('parent',scene),first=make('first'),part=make('stored')
  part.parent=parent
  parent.setEnabled(false)
  const {m,refresh}=mobile('empty')
  askForCopies(m)
  askForCopies(part)
  const last=make('last'),all=[first,part,m,last]
  const source=scene.getActiveMeshCandidates
  const release=activeCandidates(scene,camera)
  assert.deepEqual(candidates(),['first','last'])
  assert.equal(scene.getActiveMeshCandidates,source)
  assert.equal(scene.getActiveMeshCandidates().data,scene.meshes)
  assert.deepEqual(scene.meshes,all)
  parent.setEnabled(true)
  m.thinInstanceCount=1
  m.isVisible=true
  refresh(true)
  assert.deepEqual(candidates(),['first','stored','empty','last'])
  m.thinInstanceCount=0
  m.isVisible=false
  assert.deepEqual(candidates(),['first','stored','last'])
  release()
  assert.deepEqual(candidates(),['first','stored','empty','last'])
})

test('Babylon real evaluator preserves its vertex counter, camera frustum and source list around every check',t=>{
  const {scene,camera,make,mobile}=fixture(t)
  const a=make('near'),stored=make('stored'),{m,refresh}=mobile('empty'),off=make('offscreen')
  stored.setEnabled(false)
  off.alwaysSelectAsActiveMesh=false
  off.position.x=100000
  const source=scene.getActiveMeshCandidates
  let full=0
  scene.onBeforeActiveMeshesEvaluationObservable.add(()=>{
    assert.equal(scene.getActiveMeshCandidates,source)
    full=scene.getActiveMeshCandidates().length
  })
  function evaluate(){
    scene.incrementRenderId()
    scene.totalVerticesPerfCounter.fetchNewFrame()
    scene._evaluateActiveMeshes()
    assert.equal(full,4)
    assert.equal(scene.getActiveMeshCandidates,source)
    const active=scene.getActiveMeshes()
    return [scene.getTotalVertices(),active.data.slice(0,active.length).map(mesh=>mesh.name)]
  }
  const before=evaluate()
  assert.deepEqual(before,[12,[a.name]])
  const release=activeCandidates(scene,camera)
  assert.deepEqual(evaluate(),before)
  const root=m.parent=new TransformNode('port',scene)
  root.position.x=107
  assert.deepEqual(evaluate(),before)
  scene.onBeforeActiveMeshesEvaluationObservable.addOnce(()=>{
    stored.setEnabled(true)
    m.isVisible=true
    m.thinInstanceCount=1
    refresh(true)
  })
  assert.deepEqual(evaluate(),[12,['near','stored','empty']])
  assert.equal(m.worldMatrixFromCache.m[12],107)
  m.isVisible=false
  m.thinInstanceCount=0
  root.position.x=217
  assert.deepEqual(evaluate(),[12,['near','stored']])
  m.isVisible=true
  m.thinInstanceCount=1
  refresh(false)
  assert.equal(m.worldMatrixFromCache.m[12],217)
  assert.equal(m.getBoundingInfo().boundingBox.minimumWorld.x,217)
  release()
})

test('custom checks, observers, actions, LODs, ray outlines and unowned hidden assemblies remain candidates',t=>{
  const {scene,camera,make,mobile,candidates}=fixture(t)
  const before=make('before'),after=make('after')
  before.setEnabled(false)
  after.setEnabled(false)
  before.isReady=()=>false
  askForCopies(before)
  askForCopies(after)
  after.isReady=()=>true
  mobile('unowned',false)
  mobile('outline').m.metadata.shadowOnly=true
  mobile('roof').m.metadata.movingRoof=true
  mobile('city').m.metadata.city=true
  mobile('masked').m.layerMask=0
  mobile('observer').m.onAfterWorldMatrixUpdateObservable.add(()=>{})
  mobile('withLOD').m.addLODLevel(12,null)
  mobile('still populated').m.thinInstanceCount=1
  mobile('rehearsal').m.forcedInstanceCount=1
  mobile('animated').m.animations.push({})
  const parent=mobile('parent').m
  new TransformNode('fitting',scene).parent=parent
  const action=mobile('action').m
  action.actionManager={}
  const release=activeCandidates(scene,camera)
  assert.deepEqual(candidates(),scene.meshes.map(m=>m.name))
  action.actionManager=null
  release()
})

test('complete lists during launch, streaming, side cameras, captures and custom rendering',t=>{
  const {scene,camera,engine,make,dataset,candidates}=fixture(t)
  make('stored').setEnabled(false)
  const full=['stored']
  const release=activeCandidates(scene,camera)
  assert.deepEqual(candidates(),[])
  for(const [obj,key,value] of [
    [dataset,'launch','preparing'],[dataset,'state','loading'],[dataset,'scenery','loading'],
    [scene,'metadata',{portCapture:true}],[scene,'customLODSelector',m=>m],
    [scene,'_activeMeshesFrozen',true],[scene,'_intermediateRendering',true],
    [engine,'currentRenderPassId',camera.renderPassId+1],[scene,'activeCameras',[camera]],
    [scene,'activeCamera',null],
  ]){
    const old=obj[key]
    obj[key]=value
    assert.deepEqual(candidates(),full,key)
    obj[key]=old
  }
  const custom=()=>({data:scene.meshes,length:1})
  scene.getActiveMeshCandidates=custom
  assert.deepEqual(candidates(),full)
  release()
  assert.equal(scene.getActiveMeshCandidates,custom)
  const stop=activeCandidates(scene,camera)
  assert.deepEqual(candidates(),full)
  stop()
})
