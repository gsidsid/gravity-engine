import type { Plane } from '@babylonjs/core/Maths/math.plane'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { fall } from '../land/curve.ts'

// Per ordering, intervals in [0, 2] that may intersect the view.
// u + v, u - v + 1, 2u and 2v, with u,v coordinates on the tile.
export function clear(limits: Float64Array) {
  for (let k = 0; k < 8; k += 2) {
    limits[k] = 0
    limits[k + 1] = 2
  }
}
export function restrict(limits: Float64Array, k: number, positive: boolean, extent: number) {
  if (positive) limits[k] = Math.max(limits[k], 2 - extent)
  else limits[k + 1] = Math.min(limits[k + 1], extent)
}
// Return -1 for an empty tile, 2 for a complete one. Bound every
// permissible range for a partial tile without visiting the vertices.
export function coverage(mesh: Mesh, planes: readonly Plane[], limits: Float64Array) {
  clear(limits)
  // Geometry extents include the actual skirt and any cuts. The scene's
  // broad box reserves the deepest curvature for the entire 75 km site.
  const { minimum: min, maximum: max } = mesh.geometry!.extend
  const m = mesh.getWorldMatrix().m
  const west = min.x + m[12],
    east = max.x + m[12]
  const north = min.z + m[14],
    south = max.z + m[14]
  const size = max.x - min.x
  const dx = Math.max(-west, east),
    dz = Math.max(-north, south)
  const low = min.y + m[13] - fall(Math.sqrt(dx * dx + dz * dz))
  const high = max.y + m[13]
  let reach = 2
  // Side planes of the final scene projection, including the sample offset.
  // Keep one metre for floating point error. Leave near/far clipping to GL.
  for (let i = 2; i < 6; i++) {
    const { normal: n, d } = planes[i]
    const limit =
      n.x * (n.x > 0 ? east : west) +
      n.z * (n.z > 0 ? south : north) +
      n.y * (n.y > 0 ? high : low) +
      d +
      1
    if (limit < 0) return -1
    if (!(size > 0) || size !== max.z - min.z) continue
    const a = Math.abs(n.x),
      b = Math.abs(n.z)
    if (limit >= (a + b) * size) continue
    // For the largest possible X+Z travel before crossing the plane,
    // traverse the axis with the smaller projection first, then the other.
    const near = Math.min(a, b),
      far = Math.max(a, b),
      span = limit / size
    const extent = span < near ? span / near : 1 + (span - near) / far
    reach = 1
    restrict(limits, n.x > 0 === n.z > 0 ? 0 : 2, n.x > 0, extent)
    if (span < a) restrict(limits, 4, n.x > 0, (2 * span) / a)
    if (span < b) restrict(limits, 6, n.z > 0, (2 * span) / b)
  }
  return reach
}
