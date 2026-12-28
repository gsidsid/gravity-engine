import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh'
import type { Offshore } from '../visibility/coast.ts'
import { translated } from './bounds.ts'
import { contactRows as surveyedRows } from './contactRows.ts'

const rows = 256, side = rows + 1, perRow = 6 * rows, full = perRow * rows

// The uncut landing grid runs west to east in increasing rows of south.
// The spacing changes near the middle. Keep the actual two rows bordering
// each cut, with the original triangles, winding, attributes and index order.
export function contactRows() {
  let current: AbstractMesh | undefined, active: SubMesh | undefined
  let surveyed: ReturnType<typeof surveyedRows>
  let top = Infinity
  function restore() {
    if (active) {
      active.indexStart = 0
      active.indexCount = full
      active = undefined
    }
  }
  function reset() {
    restore()
    current = undefined
    surveyed = undefined
  }
  function draw(source: AbstractMesh, face: number, eye: Vector3, camera?: Vector3) {
    // A certified contact packet supplies both height extrema. Derive them
    // once per cube. If the shore can move, keep the projection-safe clip
    // below instead. Never apply two independent cuts to the same indices.
    if (source.metadata?.contactRows && (!current || source === current)) {
      if (!current) {
        surveyed = surveyedRows(source as Mesh, eye, camera)
        if (surveyed) current = source
      }
      if (surveyed) {
        const { start, count } = surveyed.range(face)
        if (!count) return false
        if (count !== full) {
          active = surveyed.sub
          active.indexStart = start
          active.indexCount = count
        }
        return true
      }
    }
    if (face === 2 || !camera || (current && source !== current)) return true
    const mesh = source as Mesh, part = mesh.subMeshes?.[0]
    const below = mesh.metadata?.probeBelow as Offshore | undefined
    if (typeof below !== 'function' || !part || mesh.subMeshes.length !== 1 || part.indexStart ||
        part.indexCount !== full || mesh.getTotalIndices() !== full || mesh.getTotalVertices() !== side * side ||
        !mesh.isVertexBufferUpdatable('position') || mesh.material?.name !== 'Contact ecology' ||
        mesh.material.fillMode || mesh.hasInstances || mesh.hasThinInstances || mesh.isAnInstance ||
        mesh.position.x || mesh.position.y || mesh.position.z) return true
    const world = mesh.getWorldMatrix().m
    if (!translated(world)) return true
    const { minimum: a, maximum: b } = mesh.getBoundingInfo().boundingBox
    if (source !== current) {
      current = source
      // Contact height blends the authored patch with the live tile atlas.
      // No upper bound is usable unless both are below it. Curvature only
      // lowers vertices. Include both sides of a knot on the footprint rim.
      const ceiling = b.y + Math.max(2, .1 * (eye.y - world[13] - b.y))
      top = below(a.x - 1, a.z - 1, b.x + 1, b.z + 1, ceiling, Infinity)
        ? ceiling + world[13] - eye.y : Infinity
    }

    // The shore vertex can move away from the main camera C, while the
    // reflection is anchored at a different eye. For every face plane P,
    // P(v + t(v-C)) < 0 for all t >= 0 if P(v) < min(0,P(C)). Keep a metre
    // for rounding in the terrain survey and projection matrices.
    const cx = camera.x - eye.x, cy = camera.y - eye.y, cz = camera.z - eye.z
    if (face === 3) return !(top < Math.min(0, cy) - 1)
    const left = a.x + world[12] - eye.x, right = b.x + world[12] - eye.x
    let from = -Infinity, to = Infinity
    if (face < 2) {
      const ahead = face === 0 ? right : -left, c = face === 0 ? cx : -cx
      if (ahead < Math.max(Math.min(0, c), Math.min(0, c + cy) - top) - 1) return false
      from = Math.min(0, c + cz) - ahead - 1
      to = ahead - Math.min(0, c - cz) + 1
    } else {
      const c = face === 4 ? -cz : cz
      const near = Math.max(Math.min(0, c), Math.min(0, c + cy) - top,
        Math.min(0, c + cx) - right, Math.min(0, c - cx) + left) - 1
      if (face === 4) to = -near
      else from = near
    }
    const z = world[14] - eye.z
    if (b.z + z < from || a.z + z > to) return false
    if (a.z + z >= from && b.z + z <= to) return true
    const p = mesh.getVerticesData('position')
    if (!(p instanceof Float32Array) || p.length !== 3 * side * side) return true
    let first = 0, end = rows
    while (first < rows && p[3 * side * (first + 1) + 2] + z < from) ++first
    while (end > first && p[3 * side * (end - 1) + 2] + z > to) --end
    if (first === end) return false
    active = part
    part.indexStart = first * perRow
    part.indexCount = (end - first) * perRow
    return true
  }
  return { draw, restore, reset }
}
