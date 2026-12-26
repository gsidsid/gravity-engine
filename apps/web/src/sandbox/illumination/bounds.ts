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
    const { centerWorld: c, radiusWorld } = mesh.getBoundingInfo().boundingSphere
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
