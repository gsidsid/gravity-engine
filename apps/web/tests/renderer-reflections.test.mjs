import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { probeTravel } from '../src/sandbox/renderer/probeTravel.ts'
import { prepareLanding, needsLandingCapture, landingPending } from '../src/sandbox/renderer/landing.ts'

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
  for(let n=0;n<30;n++)scene.onAfterRenderObservable.notifyObservers(scene)
  assert.ok(!trial.isEnabled())
  canvas.dataset.scenery='whole'
  scene.onAfterRenderObservable.notifyObservers(scene)
  assert.ok(!trial.isEnabled())
  canvas.dataset.shadows='ready'
  scene.onAfterRenderObservable.notifyObservers(scene)
  assert.ok(landingPending(root))
  assert.ok(!trial.isEnabled(), 'the first view with ready shadows owns its own submission')
  scene.onAfterRenderObservable.notifyObservers(scene)
  assert.ok(landingPending(root))
  assert.ok(trial.isEnabled())
  assert.ok(trial.metadata.skipRadiance)
  linked=true
  assert.ok(!needsLandingCapture(root))
  engine.currentRenderPassId=scene.activeCamera.renderPassId
  // Babylon notifies the mesh even when the new pipeline omits the draw.
  engine._lastPipelineWaitFrameId=engine.frameId
  for(let n=0;n<2;n++){
    trial.onBeforeDrawObservable.notifyObservers(trial)
    scene.onAfterRenderObservable.notifyObservers(scene)
    assert.ok(landingPending(root))
    assert.ok(trial.metadata.skipRadiance)
    assert.ok(!needsLandingCapture(root))
    engine.endFrame()
  }
  trial.onBeforeDrawObservable.notifyObservers(trial)
  scene.onAfterRenderObservable.notifyObservers(scene)
  assert.ok(!trial.metadata.skipRadiance)
  assert.ok(!trial.isDisposed())
  assert.ok(!landingPending(root))
  scene.metadata.gravityRadianceTarget='vessel'
  assert.ok(landingPending(root))
  linked=false
  assert.ok(!needsLandingCapture(root))
  linked=true
  root.setEnabled(false)
  assert.ok(!landingPending(root))
  assert.ok(!needsLandingCapture(root))
  root.setEnabled(true)
  assert.ok(needsLandingCapture(root))
  scene.metadata.portCapture=true
  trial.onBeforeDrawObservable.notifyObservers(trial)
  assert.ok(!needsLandingCapture(root))
  scene.onAfterRenderObservable.notifyObservers(scene)
  assert.ok(trial.isDisposed())
  assert.ok(!landingPending(root))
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

test('a predicted 4x flight finishes reflection pairs without mistaking a late frame for a teleport', () => {
  const sample = probeTravel()
  let t = 0
  // All steps are longer than 64 m except for short display frames. The
  // uneven intervals must compare velocity, not raw distance per frame.
  const step = (dt, reset = false) => {
    t += dt
    return sample(t, { x: 2140*t, y: 1234, z: 0 }, 1000, reset)
  }
  assert.equal(step(0,true).jump,true)
  assert.equal(step(1/30).jump,true)
  for(const dt of [1/30,1/45,.1,1/60,1/20,.08]) {
    const {jump,period} = step(dt)
    assert.ok(!jump)
    assert.ok(Math.abs(period - 280/2140) < 1e-9)
  }
  assert.equal(step(.04,true).jump,true)
  assert.equal(step(.04).jump,true)
  assert.equal(step(.04).jump,false)
  assert.equal(step(.13).jump,true)
})

test('real jumps, sharp turns, stops and near passes still refresh the whole reflection immediately', () => {
  for (const [label,dt,x,y,z,height] of [
    ['teleport', .04, 700,0,0,1000],
    ['reverse', .04, 80,0,0,1000],
    ['turn', .04, 160,0,80,1000],
    ['dive', .04, 160,-80,0,1000],
    ['frozen time', 0, 240,0,0,1000],
    ['rewind', -.04, 240,0,0,1000],
    ['near surface', .04, 240,0,0,100],
    ['missing survey', .04, 240,0,0,NaN],
    ['late frame', .16, 480,0,0,4000],
  ]) {
    const s = probeTravel()
    s(0, {x:0,y:0,z:0},1000,true)
    s(.04, {x:80,y:0,z:0},1000,false)
    assert.ok(!s(.08, {x:160,y:0,z:0},1000,false).jump)
    assert.equal(s(.08+dt,{x,y,z},height,false).jump,true,label)
  }
})

test('ordinary cruises retain the quarter second cadence, with no change for missing altimetry', () => {
  for (const height of [0, 300, 1500]) {
    const s = probeTravel()
    for(let i=0;i<30;i++){
      const t = i/30
      const {jump,period} = s(t,{x:0,y:height,z:535*t},height,i===0)
      assert.equal(jump,i===0)
      assert.equal(period,.25)
    }
  }
})
