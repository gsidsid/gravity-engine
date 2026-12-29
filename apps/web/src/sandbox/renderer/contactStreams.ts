import { Buffer, VertexBuffer } from '@babylonjs/core/Buffers/buffer.js'
import type { Mesh } from '@babylonjs/core/Meshes/mesh.js'

// Contact ecology has nine floating-point attributes. WebGPU guarantees
// eight vertex streams. The three fields that are replaced on every survey
// share a binding and a write. Keep the position stream separate for bounds,
// and retain independent uploads for unchanged or empty material maps.
export function contactVectors(
  mesh: Mesh, uv: Float32Array, normal: Float32Array, climate: Float32Array,
  moving: boolean, update = false,
) {
  const count = uv.length / 2, stride = 9
  const owner = update ? mesh.getVertexBuffer('uv') : null
  const resident = owner?.getData()
  const reuse = resident instanceof Float32Array && resident.length === count * stride &&
    resident === mesh.getVertexBuffer('normal')?.getData() &&
    resident === mesh.getVertexBuffer('climate')?.getData()
  const data = reuse ? resident : new Float32Array(count * stride)
  for (let i = 0, j = 0; i < count; i++, j += stride) {
    data[j] = uv[2 * i]
    data[j + 1] = uv[2 * i + 1]
    data[j + 2] = normal[3 * i]
    data[j + 3] = normal[3 * i + 1]
    data[j + 4] = normal[3 * i + 2]
    data[j + 5] = climate[4 * i]
    data[j + 6] = climate[4 * i + 1]
    data[j + 7] = climate[4 * i + 2]
    data[j + 8] = climate[4 * i + 3]
  }
  if (reuse) {
    owner!.update(data)
    return
  }
  const engine = mesh.getScene().getEngine()
  const buffer = new Buffer(engine, data, moving, stride)
  for (const [kind, offset, size] of [['uv', 0, 2], ['normal', 2, 3], ['climate', 5, 4]] as const) {
    mesh.setVerticesBuffer(new VertexBuffer(engine, buffer, kind, {
      stride, offset, size, updatable: moving, takeBufferOwnership: kind === 'uv',
    }), true, count)
  }
}
