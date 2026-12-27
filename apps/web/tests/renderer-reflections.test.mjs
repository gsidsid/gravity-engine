import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { prepareLanding, needsLandingCapture } from '../src/sandbox/renderer/landing.ts'

test('landing trials exercise both target layouts without a real patch or a single covered pixel', t => {
  const engine=new NullEngine(), scene=new Scene(engine)
  t.after(()=>{scene.dispose();engine.dispose()})
  const canvas={dataset:{launch:'preparing'}}
  scene.activeCamera=new FreeCamera('test',Vector3.Zero(),scene)
  scene.metadata={}
  t.mock.method(engine,'getRenderingCanvas',()=>canvas)
  const root=new TransformNode('basin',scene)
  const material=new ShaderMaterial('trial material',scene,'unused')
  prepareLanding(root,material)
  prepareLanding(root,material)
  const [trial]=root.getChildMeshes()
  assert.equal(root.getChildMeshes().length,1)
  assert.equal(trial.getTotalIndices(),3)
  for(const name of ['position','normal','climate','pasture','arid','earth','state','burnt','uv']){
    const data=trial.getVerticesData(name)
    const n=data.length/3
    assert.deepEqual(data.slice(0,n),data.slice(n,n*2))
    assert.deepEqual(data.slice(0,n),data.slice(n*2))
  }
  let linked=false
  t.mock.method(trial,'isReady',()=>linked)
  assert.ok(!needsLandingCapture(root))
  assert.ok(!trial.isEnabled())
  for(let n=0;n<3;n++)scene.onAfterRenderObservable.notifyObservers(scene)
  assert.ok(trial.isEnabled())
  assert.ok(trial.metadata.skipRadiance)
  linked=true
  assert.ok(!needsLandingCapture(root))
  engine.currentRenderPassId=scene.activeCamera.renderPassId
  trial.onBeforeDrawObservable.notifyObservers(trial)
  scene.onAfterRenderObservable.notifyObservers(scene)
  assert.ok(!trial.metadata.skipRadiance)
  assert.ok(!trial.isDisposed())
  linked=false
  assert.ok(!needsLandingCapture(root))
  linked=true
  root.setEnabled(false)
  assert.ok(!needsLandingCapture(root))
  root.setEnabled(true)
  assert.ok(needsLandingCapture(root))
  scene.metadata.portCapture=true
  trial.onBeforeDrawObservable.notifyObservers(trial)
  assert.ok(!needsLandingCapture(root))
  scene.onAfterRenderObservable.notifyObservers(scene)
  assert.ok(trial.isDisposed())
  assert.ok(!needsLandingCapture(root))
  prepareLanding(root,material)
  const [second]=root.getChildMeshes()
  assert.ok(second)
  delete canvas.dataset.launch
  scene.onAfterRenderObservable.notifyObservers(scene)
  assert.ok(second.isDisposed())
  prepareLanding(root,material)
  assert.equal(root.getChildMeshes().length,0)
})
