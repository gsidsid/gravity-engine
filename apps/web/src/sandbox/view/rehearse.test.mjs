import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { askForCopies } from './rehearse.ts'

test('a hidden street requests its real shader before any address enters view', () => {
  const calls = []
  const mesh = {
    forcedInstanceCount: 0,
    doNotSyncBoundingInfo: false,
    get hasThinInstances() { return this.forcedInstanceCount !== 0 || !!this.count },
    isReady(whole, copies) {
      calls.push([whole, copies, this.hasThinInstances])
      if (this.fail) throw Error('compile')
      return true
    },
  }
  askForCopies(mesh)
  assert(mesh.isReady(true))
  mesh.metadata = { city: true }
  assert(mesh.isReady(true))
  mesh.metadata.streetInstances = true
  assert(mesh.isReady(true))
  assert.equal(mesh.forcedInstanceCount, 0)
  assert.equal(mesh.doNotSyncBoundingInfo, false)
  mesh.count = 12
  assert(mesh.isReady(true))
  mesh.count = 0
  mesh.fail = true
  assert.throws(() => mesh.isReady(true), /compile/)
  assert.equal(mesh.forcedInstanceCount, 0)
  assert.equal(mesh.doNotSyncBoundingInfo, false)
  assert.deepEqual(calls, [
    [true, undefined, false], [true, undefined, false], [true, true, true],
    [true, undefined, true], [true, true, true],
  ])
})

test('partial camera and repeating capture checks skip temporary copies and keep the original result', () => {
  for(const storage of [{metadata:{streetInstances:true}},{_thinInstanceDataStorage:{matrixBuffer:{}}}]){
    const calls=[]
    const mesh={
      ...storage,
      get hasThinInstances(){throw Error('read placements during a partial check')},
      isReady(whole,copies){calls.push([whole,copies,this===mesh]);return this.loaded},
      loaded:false,
    }
    askForCopies(mesh)
    assert.equal(mesh.isReady(),false)
    mesh.loaded=true
    assert.equal(mesh.isReady(false),true)
    assert.equal(mesh.isReady(false,true),true)
    assert.deepEqual(calls,[[undefined,undefined,true],[false,undefined,true],[false,true,true]])
  }
})

test('Babylon still rejects unloaded meshes and requests the real shader for a complete pass',t=>{
  const engine=new NullEngine(),scene=new Scene(engine)
  t.after(()=>{scene.dispose();engine.dispose()})
  const mesh=new Mesh('empty street',scene)
  mesh.setVerticesData('position',[0,0,0,1,0,0,0,1,0])
  mesh.setIndices([0,1,2])
  mesh.metadata={streetInstances:true}
  const mat=mesh.material=new StandardMaterial('street',scene)
  const calls=[]
  mat.isReadyForSubMesh=(model,part,instances)=>{
    calls.push([model===mesh,part===mesh.subMeshes[0],instances,model.hasThinInstances])
    return false
  }
  askForCopies(mesh)
  mesh.delayLoadState=2
  assert.equal(mesh.isReady(),false)
  mesh.delayLoadState=0
  assert.equal(mesh.isReady(false),true)
  assert.deepEqual(calls,[])
  assert.equal(mesh.isReady(true),false)
  assert.deepEqual(calls,[[true,true,true,true]])
  assert.equal(mesh.forcedInstanceCount,0)
  assert.equal(mesh.doNotSyncBoundingInfo,false)
})
