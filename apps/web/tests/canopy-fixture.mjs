import { Buffer } from '@babylonjs/core/Buffers/buffer.js'
import { woods as grow } from '../src/sandbox/genesis/woods.ts'
import { crownFar, glance, order } from './canopy-reference.ts'
export { studyWoods } from '../src/sandbox/genesis/woods.ts'

// NullEngine does not have a compute encoder. Give the branch residency
// tests a synchronous CPU reference for the IDs requested by each camera.
// gpu-canopy exercises the real shader, indirect draw and exact output IDs.
export function woods(scene, stands, canopy, material, make, world, dry, study, previous) {
  return grow(scene, stands, canopy, material, make, world, dry, study, previous, (mesh, _, spans, banks) => {
    const engine = scene.getEngine()
    const trees = new Float32Array(4 * spans.length)
    for (const [i, s] of stands.entries()) {
      for (let j=0; j<s.trees.length; j+=8) trees.set(s.trees.subarray(j,j+4),4*banks[i].start+j/2)
    }
    const list = new Buffer(engine, new Float32Array(spans.length),true,1,false,true)
    const first = banks.map(b => b.start), held = new Float32Array(spans.length)
    mesh.setVerticesBuffer(list.createVertexBuffer('pick',0,1,1,true))
    mesh.forcedInstanceCount = Math.min(1,spans.length)
    return {
      update(eye) {
        const data = eye.edges ? order(trees,eye,crownFar,spans) :
          held.subarray(0,glance(stands,first,eye,crownFar,held,spans))
        mesh.forcedInstanceCount = data.length
        if (data.length) list.updateDirectly(data,0,undefined,true)
      },
      dispose() { list.dispose() },
    }
  })
}
