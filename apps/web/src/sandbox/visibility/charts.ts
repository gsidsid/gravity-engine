import type { Plane } from '@babylonjs/core/Maths/math.plane'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { GroundBounds } from '../land/bounds.ts'
import { obscured, type Horizon } from './weather.ts'
import { fall } from '../land/curve.ts'

type Box = { x: number; y: number; z: number; u: number; v: number; w: number; geometry: Mesh['geometry'] }

// Only chart publishers with known vertex motion opt in. Keep this separate
// from Babylon's scene-wide bounds, which other views and lighting still use.
export const chartBounds = new WeakMap<AbstractMesh, Box | GroundBounds>()

export function rigidFootprint(mesh: Mesh) {
  // Capture before the first placement expands the box.
  const { center: c, extendSize: e } = mesh.getBoundingInfo().boundingBox
  const box = { x: c.x, y: c.y, z: c.z, u: e.x, v: e.y, w: e.z, geometry: mesh.geometry }
  chartBounds.set(mesh, box)
  return box
}

/** A street survey keeps an extra ring for turns, lamps and shadow casters.
 * Cull the whole draw only when every current placement misses the lens.
 * Larger sets already have a separate instance or district selection. */
function outside(box: Box, mesh: Mesh, root: ArrayLike<number>, planes: Plane[], eye: Vector3, air?: Horizon) {
  const count = mesh.thinInstanceCount
  const m = mesh._thinInstanceDataStorage.matrixData
  if (!count || (!air && count > 64) || !m || count * 16 > m.length || box.geometry !== mesh.geometry ||
      mesh.isVerticesDataPresent('motorPhase') ||
      !mesh.material || !('terminalSurface' in mesh.material) || mesh.metadata?.cityShapes) return false
  const { x, y, z, u, v, w } = box
  const curve = fall(1)
  // Transform the centre and project each half-axis separately. Preserve
  // the full height and width of graded bridges and nonuniformly scaled rows.
  rows: for (let i = 0; i < count * 16; i += 16) {
    const a = m[i]*x + m[i+4]*y + m[i+8]*z + m[i+12]
    const b = m[i+1]*x + m[i+5]*y + m[i+9]*z + m[i+13]
    const c = m[i+2]*x + m[i+6]*y + m[i+10]*z + m[i+14]
    const ex = Math.abs(m[i])*u + Math.abs(m[i+4])*v + Math.abs(m[i+8])*w
    const ey = Math.abs(m[i+1])*u + Math.abs(m[i+5])*v + Math.abs(m[i+9])*w
    const ez = Math.abs(m[i+2])*u + Math.abs(m[i+6])*v + Math.abs(m[i+10])*w
    const X = root[0]*a + root[8]*c + root[12], Z = root[2]*a + root[10]*c + root[14]
    const Y = b + root[13] - curve*(X*X + Z*Z)
    const U = Math.abs(root[0])*ex + Math.abs(root[8])*ez
    const W = Math.abs(root[2])*ex + Math.abs(root[10])*ez
    const V = ey + curve*(U*(2*Math.abs(X)+U) + W*(2*Math.abs(Z)+W))
    if (air && obscured(air, X-eye.x, Y-eye.y, Z-eye.z, U,V,W)) continue
    // Only the four sides. Reserve a metre for shader and matrix rounding.
    for (let p = 2; p < 6; p++) {
      const { normal: n, d } = planes[p]
      const distance = d + n.x*X + n.y*Y + n.z*Z
      if (distance < -1 && distance + Math.abs(n.x)*U + Math.abs(n.y)*V + Math.abs(n.z)*W < -1)
        continue rows
    }
    return false
  }
  return true
}

export function offChart(candidate: AbstractMesh, planes: Plane[], eye: Vector3, air?: Horizon) {
  const box = chartBounds.get(candidate)
  if (!box) return false
  const mesh = candidate as Mesh
  const { parent, position: p, rotation: r, scaling: s } = mesh
  if (!parent || mesh.hasInstances || mesh.isAnInstance || mesh.actionManager || mesh.hasLODLevels ||
      mesh.forcedInstanceCount || mesh.isWorldMatrixFrozen || mesh.billboardMode || mesh.isUsingPivotMatrix() ||
      mesh.rotationQuaternion || p.x || p.y || p.z || r.x || r.y || r.z || s.x !== 1 || s.y !== 1 || s.z !== 1)
    return false
  // The parent is the live chart, including this evaluation's origin shift.
  // Non-upright charts and the scaled-down rehearsal keep the normal path.
  const root = parent.computeWorldMatrix().m
  if (root[5] !== 1 || root[1] || root[4] || root[6] || root[9]) return false
  if ('inView' in box)
    return !mesh.alwaysSelectAsActiveMesh && mesh.getBoundingInfo() === box &&
      root[0] === 1 && root[10] === 1 && !root[2] && !root[8] && !box.inView(planes, eye, root, air)
  return outside(box, mesh, root, planes, eye, air)
}
