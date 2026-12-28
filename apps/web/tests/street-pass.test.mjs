import test from 'node:test'
import assert from 'node:assert/strict'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import '@babylonjs/core/Meshes/thinInstanceMesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { RenderingGroup } from '@babylonjs/core/Rendering/renderingGroup.js'
import { TerminalMaterial } from '../src/sandbox/renderer/terminal.ts'
import { StreetPass } from '../src/sandbox/renderer/streetPass.ts'
import { check } from '../scripts/flight-study/street-pass.mjs'

// Exercise Babylon's queue, matrices, material and draw wrappers. Substitute
// only submission and readiness. The separate hardware replay verifies the
// actual program, bindings, draw arguments and all five attachments.
function setup(t){
  const engine=new NullEngine(),scene=new Scene(engine)
  const camera=scene.activeCamera=new FreeCamera('flight',new Vector3(0,0,-2),scene)
  engine.currentRenderPassId=camera.renderPassId
  const material=new TerminalMaterial('shell',scene),daylight={},effect={}
  material.disableLighting=true
  material.fogEnabled=false
  const events=[]
  function emit(part,reused){
    const m=part.getMesh()
    events.push({id:m.name,reused,count:m.thinInstanceCount,indices:part.indexCount})
    engine._drawCalls.addCount(1,false)
  }
  t.mock.method(Mesh.prototype,'render',function(part){
    if(!part.ready)return
    engine._currentEffect=scene._cachedEffect=part.effect
    scene._cachedVisibility=this.visibility
    scene._cachedMaterial=this.material
    emit(part,false)
  })
  t.mock.method(Mesh.prototype,'_renderWithThinInstances',function(part,mode,program,eng){
    assert.equal(mode,0);assert.equal(program,part.effect);assert.equal(eng,engine)
    emit(part,true)
  })
  material.isReadyForSubMesh=(m,p,instanced)=>p.ready&&p.getMesh()===m&&instanced
  function create(label,near){
    const m=new Mesh(label,scene)
    m.metadata={daylight,city:true,streetInstances:true}
    m.material=material
    m.setVerticesData('position',[0,0,0,1,0,0,0,1,0])
    m.setIndices([0,1,2])
    m.thinInstanceSetBuffer('matrix',Float32Array.from([...Matrix.Identity().m,...Matrix.Identity().m]),16,false)
    const p=m.subMeshes[0]
    Object.defineProperties(p,{
      effect:{value:effect,writable:true},
      materialDefines:{value:{LUMEN:true,CITY_COVER:true,CITY_OPAQUE:true,THIN_INSTANCES:true}},
    })
    p.ready=true;p.layer=0;p.near=near
    Object.assign(p._drawWrapper,{_wasPreviouslyReady:true,_wasPreviouslyUsingInstances:true,_forceRebindOnNextCall:false})
    return p
  }
  const a=create('a',2),b=create('b',1),c=create('c',2)
  const layer=p=>p.layer,near=p=>p.near
  const compare=(a,b)=>layer(a)-layer(b)||RenderingGroup.PainterSortCompare(a,b)||near(a)-near(b)
  scene.setRenderingOrder(0,compare)
  const group=scene.renderingManager.getRenderingGroup(0),stock=group._renderOpaque
  const pass=new StreetPass()
  const dispose=pass.install(scene,engine,()=>true,compare,layer,near)
  t.after(()=>{dispose();engine._currentEffect=null;scene.dispose();engine.dispose()})
  function render(enabled=true){
    pass.enabled=enabled
    events.length=0
    group._queues[0].reset()
    for(const p of [a,b,c])group._queues[0].push(p)
    group._renderOpaque(group._queues[0])
    return events.slice()
  }
  return {a,b,c,scene,pass,group,stock,render,dispose}
}

test('same camera queue, stable equal keys and current draw ranges',t=>{
  const {a,b,c,render,pass,group,stock,dispose}=setup(t)
  const stockDraw=render(false),trial=render()
  assert.deepEqual(trial.map(r=>({...r,reused:false})),stockDraw)
  assert.deepEqual(trial.map(r=>[r.id,r.reused]),[['b',false],['a',true],['c',true]])
  b.layer=2
  a.near=4
  c.near=1
  a.getMesh().thinInstanceCount=1
  assert.deepEqual(render().map(r=>[r.id,r.count]),[['c',2],['a',1],['b',2]])
  assert.equal(pass.passes,2)
  dispose()
  assert.equal(group._renderOpaque,stock)
  assert.ok(!render().some(r=>r.reused))
})

test('a world change, different survey, hidden callback, unready or different effect breaks the run',t=>{
  const {a,b,c,render,scene}=setup(t)
  const m=a.getMesh()
  m.position.x=77
  m.computeWorldMatrix(true)
  assert.ok(!render().some(r=>r.reused))
  m.position.x=0
  m.computeWorldMatrix(true)
  const saved=m.metadata.daylight
  m.metadata.daylight={}
  assert.ok(!render().some(r=>r.reused))
  m.metadata.daylight=saved
  m.metadata.cityShapes={}
  assert.ok(!render().some(r=>r.reused))
  delete m.metadata.cityShapes
  a.effect={}
  assert.ok(!render().some(r=>r.reused))
  a.effect=c.effect
  m.overrideRenderingFillMode=1
  assert.ok(!render().some(r=>r.reused))
  m.overrideRenderingFillMode=null
  a.ready=false
  assert.deepEqual(render().map(r=>r.id),['b','c'])
  a.ready=true
  b.ready=false
  assert.equal(render()[0].reused,false)
  b.ready=true
  m.onBeforeDrawObservable.add(()=>{})
  assert.ok(!render().some(r=>r.reused))
  scene.metadata={portCapture:true}
  assert.ok(!render().some(r=>r.reused))
})

test('reject a no-op trial, leakage into stock, or an incomplete replay',()=>{
  const a={enabled:false,reused:0,passes:0},b={enabled:true,reused:4,passes:1}
  assert.equal(check([a,b],[false,true]),4)
  assert.throws(()=>check([{...b,reused:0}],[true]),/No verified/)
  assert.throws(()=>check([b],[false]),/Incorrect/)
  assert.throws(()=>check([a],[false,true]),/Missing/)
})
