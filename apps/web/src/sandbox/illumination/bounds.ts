import { GroundBounds } from '../land/bounds.ts'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'

// The draw adapter edits the live thin-instance matrices and compacts
// the visible prefix. thinInstanceGetWorldMatrices() caches copies that
// are stale after these uploads. Read the prefix without changing it.
export function instances(mesh: AbstractMesh) {
  const m = mesh as Mesh
  const data = m._thinInstanceDataStorage?.matrixData
  return data && m.thinInstanceCount > 0 && data.length >= 16 * m.thinInstanceCount ? data : undefined
}

// Babylon right-handed cube order is +X, -X, -Y, +Y, -Z, +Z. Distance
// to a side plane is (forward - abs(side)) / sqrt(2). Test all six faces
// in one pass, keeping spheres on seams in every overlapping face.
export function faces(x: number, y: number, z: number, radius: number) {
  const edge = Math.SQRT2 * radius
  const u = Math.max(Math.abs(y), Math.abs(z)) - edge
  const v = Math.max(Math.abs(x), Math.abs(z)) - edge
  const w = Math.max(Math.abs(x), Math.abs(y)) - edge
  return (
    (x >= u ? 1 : 0) |
    (-x >= u ? 2 : 0) |
    (-y >= v ? 4 : 0) |
    (y >= v ? 8 : 0) |
    (-z >= w ? 16 : 0) |
    (z >= w ? 32 : 0)
  )
}

// A terrain tile's general-purpose sphere includes the fall of the
// planet at the farthest possible chart edge. A 512 m tile can then
// intersect all six faces. Instead use the actual bent tile, including
// its skirt, the moving survey and the landing patch. The shore's
// extra depth is along the observation ray so it preserves the face.
export function groundFaces(
  x0:number, y0:number, z0:number, x1:number, y1:number, z1:number,
) {
  // For +X the box intersects the square frustum iff its largest X
  // reaches the nearest possible |Y| and |Z|. Keep one metre of overlap
  // for shader rounding, including the cases exactly on a cube edge.
  const dx = Math.max(0,x0,-x1), dy = Math.max(0,y0,-y1), dz = Math.max(0,z0,-z1)
  const x = Math.max(dy,dz)-1
  const y = Math.max(dx,dz)-1
  const z = Math.max(dx,dy)-1
  return (x1>=x?1:0) | (-x0>=x?2:0) | (-y0>=y?4:0) |
         (y1>=y?8:0) | (-z0>=z?16:0) | (z1>=z?32:0)
}

// Terrain and port placements (including camera rebases) are
// translation-only at the root. Keep unknown transforms unculled.
export function translated(m: ArrayLike<number>) {
  return m[0] === 1 && m[5] === 1 && m[10] === 1 && !m[1] && !m[2] && !m[4] && !m[6] && !m[8] && !m[9]
}

export function faceMask(mesh: AbstractMesh, x: number, y: number, z: number, wanted: number) {
  if (mesh.name === 'sky') return wanted
  const transform = mesh.computeWorldMatrix().m
  const data = instances(mesh)
  if (!data) {
    if (mesh.alwaysSelectAsActiveMesh || mesh.hasThinInstances) return wanted
    const info = mesh.getBoundingInfo()
    if (info instanceof GroundBounds && translated(transform)) {
      const {minimumWorld:a,maximumWorld:b} = info.boundingBox
      return groundFaces(a.x-x,info.terrainFloor-y,a.z-z,b.x-x,b.y-y,b.z-z)&wanted
    }
    const { centerWorld: c, radiusWorld } = info.boundingSphere
    return faces(c.x - x, c.y - y, c.z - z, radiusWorld + 0.5) & wanted
  }
  if (!translated(transform)) return wanted
  x -= transform[12]
  y -= transform[13]
  z -= transform[14]
  const { center: c, radius } = mesh.getRawBoundingInfo().boundingSphere
  let mask = 0
  for (let i = 0, end = 16 * (mesh as Mesh).thinInstanceCount; i < end; i += 16) {
    // The site's right, up and forward axes are orthogonal, but can
    // carry different scales, including a mirror transform.
    const scale = Math.sqrt(
      Math.max(
        data[i] ** 2 + data[i + 1] ** 2 + data[i + 2] ** 2,
        data[i + 4] ** 2 + data[i + 5] ** 2 + data[i + 6] ** 2,
        data[i + 8] ** 2 + data[i + 9] ** 2 + data[i + 10] ** 2,
      ),
    )
    mask |= faces(
      data[i] * c.x + data[i + 4] * c.y + data[i + 8] * c.z + data[i + 12] - x,
      data[i + 1] * c.x + data[i + 5] * c.y + data[i + 9] * c.z + data[i + 13] - y,
      data[i + 2] * c.x + data[i + 6] * c.y + data[i + 10] * c.z + data[i + 14] - z,
      radius * scale + 0.5,
    )
    if ((mask & wanted) === wanted) break
  }
  return mask & wanted
}
