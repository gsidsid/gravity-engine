import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { BladeBatch, bladesOf } from '../src/sandbox/genesis/bladeBatch.ts'

test('each ranked prefix selects just its blades through growth, handoff and retirement', t => {
  const engine = new NullEngine(), scene = new Scene(engine), second = new Scene(engine)
  t.after(() => { second.dispose(); scene.dispose(); engine.dispose() })
  const make = (count,rows,mate = 0,owner = scene) => {
    const mesh = new Mesh('Lawn',owner)
    const blades = new ArrayBuffer(16 * count)
    const batch = new BladeBatch(mesh,{count,blades},rows,mate)
    assert.equal(bladesOf(mesh),batch)
    assert.equal(batch.buffer.getData().buffer,blades)
    return batch
  }
  const drop = ({mesh,buffer}) => { mesh.dispose(); buffer.dispose() }
  for (const [rows,mate,strip] of [
    [3,0,[0,1,2,1,3,2,2,3,4,3,5,4,4,5,6]],
    [2,0,[0,1,2,1,3,2,2,3,4]],
    [1,0,[0,1,2]], [0,0,[0,1,2]], [0,1.827,[0,1,2,3,4,5]],
  ]) {
    const original = make(8192,rows,mate), shared = make(125,rows,mate)
    const geometry = original.mesh.geometry
    assert.equal(geometry,shared.mesh.geometry)
    assert.equal(original.mesh.getIndices().BYTES_PER_ELEMENT,2)
    original.count = 732
    const larger = make(8193,rows,mate), independent = make(94,rows,mate,second)
    assert.notEqual(geometry,larger.mesh.geometry)
    assert.notEqual(larger.mesh.geometry,independent.mesh.geometry)
    assert.equal(larger.mesh.getIndices().BYTES_PER_ELEMENT,4)
    for (const [batch,n] of [[original,732],[shared,125],[larger,8193],[independent,94]]) {
      const part = batch.mesh.subMeshes[0], indices = batch.mesh.getIndices()
      assert.equal(part.indexCount,n * strip.length)
      assert.equal(batch.form,rows || mate)
      for (const i of [0,1,n-1]) {
        const at = i * strip.length
        assert.deepEqual(Array.from(indices.subarray(at,at + strip.length)),strip.map(c => i*8 + c))
      }
    }
    drop(shared)
    assert.equal(geometry.isDisposed(),false)
    original.count = 8192
    assert.equal(original.mesh.subMeshes[0].indexCount,8192 * strip.length)
    drop(original)
    assert.equal(geometry.isDisposed(),true)
    const grown = larger.mesh.geometry
    drop(larger)
    assert.equal(grown.isDisposed(),true)
    const resumed = make(128,rows,mate)
    assert.notEqual(grown,resumed.mesh.geometry)
    drop(resumed)
    drop(independent)
  }
  assert.equal(scene.geometries.length,0)
  assert.equal(second.geometries.length,0)
})
