import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { fall } from '../land/curve.ts'
import { translated } from './bounds.ts'

const side = 256, stride = 6 * side, full = stride * side
type Height = { low: number; high: number }
type Contact = {
  position: Float32Array; indices: Uint32Array; east: Float64Array; south: Float64Array
  shore: boolean; range(x: number, z: number): Height | undefined
}

// In a 90 degree cube face a point needs forward >= |side|. Each
// interval of increasing Z spans one contiguous row of original indices.
// Preserve the whole row at a seam and leave a metre for roundoff.
export function rowRange(
  face: number, x: number, y: number, z: number,
  east: Float64Array, south: Float64Array, bounds?: Height,
) {
  let lo = -Infinity, hi = Infinity
  const dx = Math.max(0, east[0] - x, x - east[side])
  const dy = bounds ? Math.max(0, bounds.low - y, y - bounds.high) : 0
  if (face === 4) hi = z - Math.max(dx, dy) + 1
  else if (face === 5) lo = z + Math.max(dx, dy) - 1
  else if (face < 2 || bounds) {
    const reach = 1 + (face === 0 ? east[side] - x : face === 1 ? x - east[0]
      : face === 2 ? y - bounds!.low : bounds!.high - y)
    if (reach < (face < 2 ? dy : dx)) return { start: 0, count: 0 }
    lo = z - reach
    hi = z + reach
  }
  let start = 0, end = side
  while (start < end && south[start + 1] < lo) start++
  while (start < end && south[end - 1] > hi) end--
  return { start: start * stride, count: (end - start) * stride }
}

/** Derive once per probe pass, after the moving eye has been anchored.
 * The shader interpolates raw Y with the visible height ledger before
 * curvature. A missing bound leaves both vertical faces untouched. */
export function contactRows(mesh: Mesh, origin: Vector3, camera?: Vector3) {
  const shape = mesh.metadata?.contactRows as Contact | undefined
  const scene = mesh.getScene(), sub = mesh.subMeshes?.[0], m = mesh.getWorldMatrix().m
  if (!shape || !sub || mesh.subMeshes.length !== 1 || sub.indexStart || sub.indexCount !== full ||
      mesh.getTotalIndices() !== full || mesh.getTotalVertices() !== (side + 1) ** 2 ||
      mesh.getIndices() !== shape.indices || mesh.getVertexBuffer('position')?.getData() !== shape.position ||
      !mesh.isVertexBufferUpdatable('position') || mesh.material?.name !== 'Contact ecology' ||
      mesh.material.fillMode !== 0 || scene.forceWireframe || scene.forcePointsCloud ||
      mesh.isPickable || mesh.isAnInstance || mesh.hasInstances || mesh.hasThinInstances || !translated(m)) return
  const { east, south } = shape
  const x = origin.x - m[12], y = origin.y - m[13], z = origin.z - m[14]
  const box = mesh.getBoundingInfo().boundingBox
  const heights = shape.range(east[0], south[0])
  let bounds: Height | undefined
  if (heights) {
    const u = Math.max(Math.abs(east[0]+m[12]), Math.abs(east[side]+m[12]))
    const v = Math.max(Math.abs(south[0]+m[14]), Math.abs(south[side]+m[14]))
    bounds = {
      low: Math.min(heights.low, box.minimum.y) - fall(Math.hypot(u,v)) * 1.00001 - 1,
      high: Math.max(heights.high, box.maximum.y) + 1,
    }
  }
  // Shoreline depth shifts along the camera ray. The probe eye can
  // differ from the active camera. Require the shift to be exactly zero.
  if (shape.shore) {
    if (!bounds || !camera) return
    const u = camera.x - m[12], v = camera.y - m[13], w = camera.z - m[14]
    if (!(Math.hypot(Math.max(u - east[0], east[side] - u), Math.max(v - bounds.low, bounds.high - v),
      Math.max(w - south[0], south[side] - w)) < 1498)) return
  }
  return { sub, range: (face: number) => rowRange(face,x,y,z,east,south,bounds) }
}
