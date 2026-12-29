import type { Plane } from '@babylonjs/core/Maths/math.plane'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { GroundBounds } from '../land/bounds.ts'
import { submerged } from './seabed.ts'

// Return the fraction of a tile side reachable from the most restrictive
// corner, measured along X plus Z. Two spans the whole diagonal, negative
// excludes the tile. Only translation-only ground is eligible.
export function coverage(mesh: Mesh, planes: readonly Plane[], corner: { x: boolean; z: boolean; hidden?: number }) {
  // The shared position buffer measures cells (0..64), not world metres.
  // Use the same physical extents as the whole-mesh frustum test, including
  // morph and skirt heights, planetary curvature and the contact aperture.
  if ('hidden' in corner) corner.hidden = 0
  const info = mesh.getBoundingInfo()
  if (!('terrainFloor' in info)) return 2
  const { minimumWorld: min, maximumWorld: max } = info.boundingBox
  const west = min.x, east = max.x, north = min.z, south = max.z, size = east - west
  const low = (info as GroundBounds).terrainFloor
  const high = max.y
  let reach = 2
  // Side planes of the final scene projection, including the sample offset.
  // Keep one metre for floating point error. Leave near/far clipping to the GPU.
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
  return submerged(mesh, info as GroundBounds, 'hidden' in corner ? corner : undefined) ? -1 : reach
}
