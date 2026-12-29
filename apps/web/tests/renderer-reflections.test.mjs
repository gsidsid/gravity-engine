import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { probeTravel } from '../src/sandbox/renderer/probeTravel.ts'
import { prepareLanding, needsLandingCapture, landingPending, landingReady } from '../src/sandbox/renderer/landing.ts'

test('forest contact requires an eligible launch patch and the linked alternate on both targets', t => {
  const engine = new NullEngine(), scene = new Scene(engine)
  t.after(() => {scene.dispose(); engine.dispose()})
  const canvas = {dataset:{launch:'preparing',scenery:'whole',shadows:'ready'}}
  t.mock.method(engine,'getRenderingCanvas',()=>canvas)
  scene.activeCamera = new FreeCamera('test',Vector3.Zero(),scene)
  scene.metadata = {gravityRadianceTarget:'vessel'}
  const end = () => scene.onAfterRenderObservable.notifyObservers(scene)
  const defines = ['#define CONTACT_GROUND','#define NO_DESERT_TILE','#define ALPINE_TILE']
  const standard = {isReady:()=>true,defines:defines[0]}
  const linked = {isReady:()=>true,defines:defines.join('\n')}
  for(const phase of ['high','main','cube','held','failed','ready','loss']){
    const root = new TransformNode('chart',scene)
    const general = new ShaderMaterial('general',scene,'unused')
    const extra = new ShaderMaterial('forest',scene,'unused',{defines})
    const hold = t.mock.method(general,'isReady',()=>true)
    t.mock.method(extra,'isReady',()=>true)
    t.mock.method(extra,'getEffect',()=>phase==='held'?standard:linked)
    let resets=0, effect=standard
    prepareLanding(root,general,extra,{needed:()=>phase!=='high',reset:()=>resets++})
    const [trial] = root.getChildMeshes()
    t.mock.getter(trial.subMeshes[0],'effect',()=>effect)
    const draw = (reflected,pipeline) => {
      effect=pipeline
      scene.metadata.portCapture=reflected
      engine.currentRenderPassId=scene.activeCamera.renderPassId
      trial.onBeforeDrawObservable.notifyObservers(trial)
      end()
    }
    end()
    draw(false,standard)
    draw(true,standard)
    assert.equal(hold.mock.callCount(),1,'primary effect retained before any switch')
    assert.equal(landingReady(extra),false)
    if(phase!=='high'){
      assert.equal(trial.material,extra)
      if(phase==='failed'){extra.onError(linked,'compiler failed');end()}
      else {
        draw(false,phase==='main'?standard:linked)
        assert.equal(landingReady(extra),false)
        if(phase!=='main')draw(true,phase==='cube'?standard:linked)
      }
    }
    assert.ok(trial.isDisposed())
    assert.equal(landingPending(root),false)
    assert.equal(landingReady(extra),phase==='ready'||phase==='loss')
    if(phase==='loss'){
      engine.onContextLostObservable.notifyObservers(engine)
      engine.onContextRestoredObservable.notifyObservers(engine)
      assert.equal(landingReady(extra),false)
      assert.equal(resets,1)
    }
    root.dispose()
    assert.equal(landingReady(extra),false)
  }
})

test('a second landing material needs two actual draws, retained effects and a live context', t => {
  const engine = new NullEngine(), scene = new Scene(engine)
  t.after(() => {scene.dispose(); engine.dispose()})
  const canvas = {dataset: {launch:'preparing',scenery:'whole',shadows:'ready'}}
  scene.activeCamera = new FreeCamera('test',Vector3.Zero(),scene)
  scene.metadata = {gravityRadianceTarget:'vessel'}
  t.mock.method(engine,'getRenderingCanvas',()=>canvas)
  const end = () => scene.onAfterRenderObservable.notifyObservers(scene)
  for (const outcome of ['success','disposed','lost','unready','early']) {
    const root = new TransformNode('basin',scene)
    const [normal, extra] = ['regular', 'sand'].map(name => new ShaderMaterial(name,scene,'unused'))
    t.mock.method(normal,'isReady',()=>true)
    t.mock.method(extra,'isReady',()=>outcome!=='unready')
    prepareLanding(root,normal,extra)
    const [trial] = root.getChildMeshes()
    t.mock.getter(trial.subMeshes[0],'effect',()=>({isReady:()=>true}))
    t.mock.method(trial,'isReady',()=>true)
    const draw = reflected => {
      scene.metadata.portCapture = reflected
      engine.currentRenderPassId = scene.activeCamera.renderPassId
      trial.onBeforeDrawObservable.notifyObservers(trial)
      end()
    }
    end()
    assert.equal(trial.material,normal)
    draw(false)
    assert.equal(needsLandingCapture(root),true)
    draw(true)
    assert.equal(trial.material,extra)
    assert.equal(trial.metadata.skipRadiance,true)
    assert.equal(landingReady(extra),false)
    assert.equal(landingPending(root),true)
    assert.equal(needsLandingCapture(root),false)
    draw(false)
    assert.equal(needsLandingCapture(root),true)
    assert.equal(landingReady(extra),false)
    if (outcome==='lost') engine.onContextLostObservable.notifyObservers(engine)
    if (outcome==='early') {
      delete canvas.dataset.launch
      end()
      canvas.dataset.launch='preparing'
    } else draw(true)
    assert.ok(trial.isDisposed())
    assert.equal(landingReady(extra),outcome==='success'||outcome==='disposed')
    assert.equal(landingPending(root),false)
    if (outcome==='success') engine.onContextRestoredObservable.notifyObservers(engine)
    if (outcome==='disposed') root.dispose()
    assert.equal(landingReady(extra),false)
  }
})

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
