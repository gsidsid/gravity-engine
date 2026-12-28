import assert from 'node:assert/strict'
import test from 'node:test'
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js'
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js'
import {Mesh} from '@babylonjs/core/Meshes/mesh.js'
import {Scene} from '@babylonjs/core/scene.js'
import {inheritLanding, landingReady} from '../src/sandbox/renderer/landing.ts'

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
