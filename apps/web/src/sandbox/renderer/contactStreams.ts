import { Buffer, VertexBuffer } from '@babylonjs/core/Buffers/buffer.js'
import type { DataBuffer } from '@babylonjs/core/Buffers/dataBuffer.js'
import type { Mesh } from '@babylonjs/core/Meshes/mesh.js'

/** Eight vec4 lanes per contact vertex. Position stays independent so
 * culling, reflection slicing and elevation can inspect it synchronously. */
export const contactStride = 32
export function contactAttributes(mesh: Mesh, data: DataBuffer | Float32Array, count: number) {
  const engine = mesh.getScene().getEngine()
  const buffer = new Buffer(engine, data, false, contactStride)
  const names = ['normal', 'uv', 'climate', 'pasture', 'arid', 'earth', 'state', 'burnt']
  for (let i = 0; i < names.length; i++) {
    mesh.setVerticesBuffer(new VertexBuffer(engine, buffer, names[i], {
      stride: contactStride, offset: 4*i, size: i === 0 ? 3 : i === 1 ? 2 : 4, takeBufferOwnership: i === 0,
    }), true, count)
  }
}
