import type { ThinEngine } from '@babylonjs/core/Engines/thinEngine'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { translated } from './bounds.ts'

// Metres from the centre of the nested contact survey (worker detail_offsets).
const cells = 256, side = cells + 1, margin = 8
const axis = new Float32Array(side)
for (let i = 1; i <= cells / 2; i++) {
  const step = i <= 48 ? .25 : i <= 80 ? .5 : i <= 100 ? 1 : i <= 116 ? 2 : 4
  axis[128 + i] = axis[128 + i - 1] + step
  axis[128 - i] = -axis[128 + i]
}

// Each row of the +X wedge starts at the first cell whose far edge
// reaches the nearest possible |z|, with room for observer motion.
// Rotate the row limits for the other faces, preserving source order,
// diagonals and winding. One 2 MiB index buffer serves all moving grids.
export function contactRanges(engine: ThinEngine) {
  const first = new Uint16Array(cells)
  let count = 0
  for (let z = 0; z < cells; z++) {
    const nearest = Math.max(axis[z], -axis[z + 1])
    let x = 0
    while (axis[x + 1] + margin < nearest) x++
    first[z] = x
    count += (cells - x) * 6
  }
  const indices = new Uint32Array(count * 4)
  const ranges: Record<number, { start: number; count: number }> = {}
  let k = 0
  for (const face of [0, 1, 4, 5]) {
    ranges[face] = { start: k, count }
    for (let z = 0; z < cells; z++) {
      let start = face === 0 ? first[z] : 0
      let end = face === 1 ? cells - first[z] : cells
      if (face >= 4) {
        const forward = face === 4 ? cells - 1 - z : z
        while (start < cells / 2 && first[start] > forward) start++
        end = cells - start
      }
      for (let x = start; x < end; x++) {
        const a = z * side + x
        indices[k++] = a
        indices[k++] = a + 1
        indices[k++] = a + side
        indices[k++] = a + side
        indices[k++] = a + 1
        indices[k++] = a + side + 1
      }
    }
  }
  return { buffer: engine.createIndexBuffer(indices), ranges }
}

// bindSurface makes only uncut, moving surveys updatable. Check the
// full layout once per buffer pair. refine may refill the same position
// buffer, so recheck both rectilinear axes on every selection.
const checked = new WeakMap<Float32Array, Uint32Array>()
function regular(indices: Uint32Array, p: Float32Array, center: Vector3) {
  if (checked.get(p) === indices) return true
  let k = 0
  for (let z = 0; z < side; z++) {
    for (let x = 0; x < side; x++) {
      const a = z * side + x
      if (p[3 * a] !== center.x + axis[x] || p[3 * a + 2] !== center.z + axis[z]) return false
      if (x === cells || z === cells) continue
      if (indices[k++] !== a || indices[k++] !== a + 1 || indices[k++] !== a + side ||
          indices[k++] !== a + side || indices[k++] !== a + 1 || indices[k++] !== a + side + 1)
        return false
    }
  }
  checked.set(p, indices)
  return true
}

// Any omitted cell lies wholly beyond one side plane. For an observer
// moved from the grid centre by (forward, lateral), the gap can shrink
// by at most |lateral| - forward. Leave a metre for shader roundoff.
function inside(face: number, x: number, z: number) {
  const forward = face === 0 ? x : face === 1 ? -x : face === 4 ? -z : z
  return Math.abs(face < 2 ? z : x) - forward + 1 <= margin
}

export function contactRange(mesh: Mesh, face: number, origin: Vector3) {
  if (face !== 0 && face !== 1 && face !== 4 && face !== 5) return false
  const scene = mesh.getScene(), sub = mesh.subMeshes?.[0]
  const material = mesh.material as ShaderMaterial | null
  if (mesh.name !== 'Contact surface' || material?.name !== 'Contact ecology' ||
      material.fillMode !== 0 || scene.forceWireframe || scene.forcePointsCloud ||
      mesh.isPickable || mesh.isAnInstance || mesh.hasInstances || mesh.hasThinInstances ||
      !sub || mesh.subMeshes.length !== 1 || sub.indexStart !== 0 ||
      sub.indexCount !== cells * cells * 6 || mesh.getTotalIndices() !== sub.indexCount ||
      mesh.getTotalVertices() !== side * side || !mesh.isVertexBufferUpdatable('position'))
    return false
  const m = mesh.getWorldMatrix().m
  if (!translated(m)) return false
  const { center, extendSize } = mesh.getBoundingInfo().boundingBox
  if (extendSize.x !== 128 || extendSize.z !== 128) return false
  const cx = center.x + m[12], cz = center.z + m[14]
  if (!inside(face, origin.x - cx, origin.z - cz)) return false
  // Blending and curvature affect only Y. Shore depth can also move a
  // vertex away from the active camera, which may differ from the probe.
  // Keep it on the rejected side of the same plane for either viewpoint.
  if (material.options?.defines?.some(d => d.startsWith('#define SHORE'))) {
    const eye = scene.activeCamera?.globalPosition
    if (!eye || !inside(face, eye.x - cx, eye.z - cz)) return false
  }
  const p = mesh.getVerticesData('position'), indices = mesh.getIndices()
  if (!(p instanceof Float32Array) || p.length !== side * side * 3 ||
      !(indices instanceof Uint32Array) || indices.length !== sub.indexCount) return false
  for (let i = 0; i < side; i++) {
    const k = 3 * (side + 1) * i
    if (p[k] !== center.x + axis[i] || p[k + 2] !== center.z + axis[i]) return false
  }
  return regular(indices, p, center)
}
