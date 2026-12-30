import { Buffer, VertexBuffer } from '@babylonjs/core/Buffers/buffer.js'
import type { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import type { LandData } from '../land/field.ts'

/** A low departure over open water can cross a shore before any of
 * the land-only pipelines has drawn. Check the original survey once.
 * Inland, high and entirely oceanic starts need no extra launch work. */
export function approachingLand(root: TransformNode, data: LandData) {
  if (!data.globe || data.port || data.town || data.sea === undefined ||
      root.getScene().getEngine().getRenderingCanvas()?.dataset.launch !== 'preparing' ||
      -root.position.y - data.sea >= 800) return false
  const { axis, south = axis, sea, vertices } = data
  const i = axis.length >> 1, j = south.length >> 1
  if (!(vertices[(j * axis.length + i) * 4] < sea)) return false
  // A few seconds of fast flight, well inside the plant survey.
  const reach = 3000
  for (let z = 0; z < south.length; z++) {
    if (Math.abs(south[z] - south[j]) > reach) continue
    for (let x = 0; x < axis.length; x += 2)
      if (Math.abs(axis[x] - axis[i]) <= reach && vertices[(z * axis.length + x) * 4] > sea + 1) return true
  }
  return false
}

// The MRT and attribute layouts must both match the first live draw.
// A repeated index also guarantees zero area for gl_VertexID-based plants.
function triangle(mesh: Mesh) {
  mesh.setVerticesData('position', new Float32Array(9))
  mesh.setIndices(new Uint16Array(3))
  mesh.forcedInstanceCount = 1
}

/** Wide fields in genesis/afar. Position plus one packed 16-byte blade. */
export function fieldTriangle(mesh: Mesh) {
  triangle(mesh)
  const engine = mesh.getScene().getEngine()
  const buffer = new Buffer(engine, new Uint8Array(16), false, 16, false, true, true)
  mesh.setVerticesBuffer(new VertexBuffer(engine, buffer, 'place', false, false, 16, true, 0, 2, VertexBuffer.UNSIGNED_SHORT, true, true))
  for (const [i, name] of ['turn', 'form', 'rest'].entries())
    mesh.setVerticesBuffer(new VertexBuffer(engine, buffer, name, false, false, 16, true, 4 + i * 4, 4, VertexBuffer.UNSIGNED_BYTE, true, true))
  mesh.onDisposeObservable.addOnce(() => buffer.dispose())
}

/** Individual trees in genesis/woods. */
export function limbTriangle(mesh: Mesh) {
  triangle(mesh)
  mesh.setVerticesData('corner', new Float32Array(12), false, 4)
  const engine = mesh.getScene().getEngine()
  const buffer = new Buffer(engine, new Uint16Array(1), true, 2, false, true, true)
  mesh.setVerticesBuffer(new VertexBuffer(engine, buffer, 'plot', true, false, 2, true, 0, 1, VertexBuffer.UNSIGNED_SHORT, false, true))
  mesh.onDisposeObservable.addOnce(() => buffer.dispose())
}

/** The second crown pass in land/stands. */
export function branchTriangle(mesh: Mesh) {
  triangle(mesh)
  const buffer = new Buffer(mesh.getScene().getEngine(), Float32Array.of(0, 0, 0, 1, 0, .5, .5, 0), true, 8, false, true)
  mesh.setVerticesBuffer(buffer.createVertexBuffer('origin', 0, 4, 8, true))
  mesh.setVerticesBuffer(buffer.createVertexBuffer('detail', 4, 4, 8, true))
  mesh.onDisposeObservable.addOnce(() => buffer.dispose())
}
