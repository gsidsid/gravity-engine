import assert from 'node:assert/strict'
import test from 'node:test'
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js'
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js'
import {Mesh} from '@babylonjs/core/Meshes/mesh.js'
import {Scene} from '@babylonjs/core/scene.js'
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js'
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js'
import {Vector3} from '@babylonjs/core/Maths/math.vector.js'
import {inheritLanding, landingReady, prepareLanding, needsLandingCapture} from '../src/sandbox/renderer/landing.ts'

for(const define of ['CONTACT_GROUND','TILED','TILED\n#define DUNE_TILE'])
test('a disabled, empty patch takes the existing '+define.replace('\n',' ')+' program before the previous survey releases it', t=>{
  const engine=new NullEngine(),scene=new Scene(engine)
  t.after(()=>{scene.dispose();engine.dispose()})
  const source={
    vertexSource:'attribute vec3 position; void main(){gl_Position=vec4(position,1.);}',
    fragmentSource:'void main(){gl_FragColor=vec4(1.);}',
  }
  function terrain(i,extra=[]){
    const patch=new Mesh('contact '+i,scene)
    patch.setEnabled(false)
    const shader=new ShaderMaterial('Contact ecology',scene,source,
      {attributes:['position'],defines:['#define '+define,...extra]})
    if(define.startsWith('TILED'))shader.freeze()
    // getEffect() reports the last *bound* submesh, which is absent on a
    // disabled patch. The creation observer also sees material-owned effects.
    const effects=[]
    shader.onEffectCreatedObservable.add(({effect})=>effects.push(effect))
    patch.material=shader
    return {patch,shader,effects,retire(){patch.dispose();shader.dispose()}}
  }
  let ground=terrain(0)
  assert.ok(ground.shader.isReady(ground.patch,false))
  const [original]=ground.effects
  assert.ok(original)
  for(let i=1;i<=12;i++){
    const next=terrain(i)
    assert.equal(next.patch.getTotalVertices(),0)
    inheritLanding(next.shader,next.patch)
    inheritLanding(next.shader,next.patch)
    ground.retire()
    assert.equal(original.isDisposed,false)
    assert.equal(next.effects.length,1)
    assert.equal(next.effects[0]===original,true)
    assert.equal(next.patch.isEnabled(),false)
    assert.equal(landingReady(next.shader),false)
    ground=next
  }
  const different=terrain(13,['#define ALPINE_TILE'])
  inheritLanding(different.shader,different.patch)
  assert.equal(different.effects.length,1)
  assert.equal(different.effects[0]===original,false)
  ground.retire()
  assert.ok(original.isDisposed)
  different.retire()
})

test('handoff asks for the non-instanced effect only and never marks an unready program drawn',()=>{
  const mesh={},orders=[]
  const material={isReady(...args){orders.push(args);return false}}
  inheritLanding(material,mesh)
  assert.deepEqual(orders,[[mesh,false]])
  assert.equal(landingReady(material),false)
})

test('only a prepared zero-area terrain trial warms the masked Metal pipeline before reflection',t=>{
  const engine=new NullEngine(),scene=new Scene(engine)
  t.after(()=>{scene.dispose();engine.dispose()})
  const canvas={dataset:{launch:'preparing',scenery:'whole',shadows:'ready'}}
  t.mock.method(engine,'getRenderingCanvas',()=>canvas)
  t.mock.method(engine,'applyStates',()=>{})
  t.mock.method(engine,'wipeCaches',()=>{})
  Object.defineProperty(engine,'version',{value:2})
  Object.defineProperty(engine,'getGlInfo',{value:()=>({renderer:'ANGLE Metal Renderer: Apple Paravirtual device'})})
  scene.activeCamera=new FreeCamera('main',Vector3.Zero(),scene)
  engine.currentRenderPassId=scene.activeCamera.renderPassId
  scene.metadata={}
  for(const phase of ['enabled','absent','ordinary']){
    const root=new TransformNode('chart',scene)
    const material=new ShaderMaterial('ground',scene,'unused',{defines:phase==='ordinary'?[]:['#define PRIME_CONTACT']})
    prepareLanding(root,material)
    const [mesh]=root.getChildMeshes(),part=mesh.subMeshes[0]
    assert.equal(part.indexCount,3)
    assert.ok(mesh.getVerticesData('position').every(v=>v===0))
    t.mock.getter(part,'effect',()=>({isReady:()=>true}))
    t.mock.method(material,'isReady',()=>true)
    t.mock.method(mesh,'isReady',()=>true)
    const mask=t.mock.method(material,'setInt',()=>material)
    const draw=t.mock.method(part,'render',()=>{
      assert.equal(engine.getColorWrite(),false)
      assert.deepEqual(mask.mock.calls.at(-1).arguments,['contactDepthOnly',1])
    })
    const group=()=>scene.onBeforeRenderingGroupObservable.notifyObservers({
      renderingManager:scene.renderingManager,camera:scene.activeCamera},1)
    const end=()=>scene.onAfterRenderObservable.notifyObservers(scene)
    group()
    end()
    group()
    assert.equal(draw.mock.callCount(),0)
    mesh.onBeforeDrawObservable.notifyObservers(mesh)
    end()
    assert.equal(needsLandingCapture(root),phase==='ordinary')
    scene.metadata.portCapture=true
    group()
    scene.metadata.portCapture=false
    assert.equal(draw.mock.callCount(),0)
    if(phase!=='absent'){group();group()}
    assert.equal(draw.mock.callCount(),+(phase==='enabled'))
    if(phase==='enabled')assert.deepEqual(mask.mock.calls.at(-1).arguments,['contactDepthOnly',0])
    assert.equal(engine.getColorWrite(),true)
    mesh.onBeforeDrawObservable.notifyObservers(mesh)
    end()
    assert.ok(needsLandingCapture(root))
    root.dispose()
    group()
    assert.equal(draw.mock.callCount(),+(phase==='enabled'))
  }
})
