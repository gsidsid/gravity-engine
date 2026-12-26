import type { Plane } from '@babylonjs/core/Maths/math.plane'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { fall } from '../land/curve.ts'

// Return the fraction of a tile side reachable from the most restrictive
// corner, measured along X plus Z. Two spans the whole diagonal, negative
// excludes the tile. Only translation-only ground is eligible.
export function coverage(mesh: Mesh, planes: readonly Plane[], corner: { x: boolean; z: boolean }) {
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
    if (extent < reach) {
      reach = extent
      corner.x = n.x > 0
      corner.z = n.z > 0
    }
  }
  return reach
}
