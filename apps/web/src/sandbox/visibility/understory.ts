import { ThinEngine } from '@babylonjs/core/Engines/thinEngine.js'
import { Frustum } from '@babylonjs/core/Maths/math.frustum.js'
import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { Plane } from '@babylonjs/core/Maths/math.plane'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { translated } from '../illumination/bounds.ts'
import { cameraStream } from './stream.ts'

const width = 24 * 8
// Layer 2 in land/foliage.ts collapses to a point at 175 m. Horizontal
// distance is a lower bound even when the terrain under the roots changes.
const travel = 6
const margin = 3
const reach = 175 + travel + 1

// Project the four side planes onto the ground without assuming a root
// elevation. A positive combination of two inward planes is still inward.
// Pair opposite Y signs to cancel Y, retaining at most four inequalities.
function project(planes: Plane[], x: number, z: number, out: Float64Array) {
  let n = 0
  for (let i = 2; i < 6; i++) {
    const p = planes[i],
      a = p.normal
    if (a.y === 0) {
      out[n++] = a.x
      out[n++] = a.z
      out[n++] = a.x * x + a.z * z + p.d
    } else if (a.y > 0) {
      for (let j = 2; j < 6; j++) {
        const q = planes[j],
          b = q.normal
        if (!(b.y < 0)) continue
        const t = a.y / (a.y - b.y)
        const u = a.x + (b.x - a.x) * t,
          v = a.z + (b.z - a.z) * t
        out[n++] = u
        out[n++] = v
        out[n++] = u * x + v * z + p.d + (q.d - p.d) * t
      }
    }
  }
  return n
}

function pages(source: Float32Array) {
  const count = Math.ceil(source.length / width)
  const active = new Uint8Array(count)
  const bounds = new Float32Array(4 * count)
  // Use a nearby origin so the guard for a small turn only needs to cover
  // the width of this patch, even kilometres from the centre of the site.
  const x = source[0],
    z = source[2]
  let extent = 0
  for (let j = 0; j < count; j++) {
    const k = 4 * j
    let west = Infinity,
      north = Infinity,
      east = -Infinity,
      south = -Infinity
    const end = Math.min(source.length, (j + 1) * width)
    for (let i = j * width; i < end; i += 8) {
      const u = source[i] - x,
        v = source[i + 2] - z
      // A pitched card spans at most 1.7 * (2.86 * (.5 + .59) + .32)
      // heights with gust and lean. Bank grass spans < 2.21 + 1.41 + .32.
      const r = 7 * Math.abs(source[i + 3])
      west = Math.min(west, u - r)
      north = Math.min(north, v - r)
      east = Math.max(east, u + r)
      south = Math.max(south, v + r)
    }
    bounds[k] = west
    bounds[k + 1] = north
    bounds[k + 2] = east
    bounds[k + 3] = south
    extent = Math.max(extent, -west, -north, east, south)
  }
  const last = new Float64Array(12)
  let length = -1,
    eyeX = 0,
    eyeZ = 0
  return {
    source,
    active,
    x,
    z,
    total: 0,
    select(lines: Float64Array, n: number, u: number, v: number) {
      // Compare to the last full selection so many small steps accumulate.
      let same = n === length && (u - eyeX) ** 2 + (v - eyeZ) ** 2 < travel * travel
      for (let i = 0; same && i < n; i += 3)
        same =
          Math.abs(last[i + 2] - lines[i + 2]) +
            extent * (Math.abs(last[i] - lines[i]) + Math.abs(last[i + 1] - lines[i + 1])) <
          margin
      if (same) return false
      length = n
      last.set(lines)
      eyeX = u
      eyeZ = v
      let changed = false
      this.total = 0
      for (let j = 0; j < count; j++) {
        const k = 4 * j
        const dx = Math.max(0, bounds[k] - u, u - bounds[k + 2])
        const dz = Math.max(0, bounds[k + 1] - v, v - bounds[k + 3])
        let hit = dx * dx + dz * dz > reach * reach ? 0 : 1
        for (let i = 0; hit && i < n; i += 3) {
          const a = lines[i],
            b = lines[i + 1]
          if (
            a * bounds[a < 0 ? k : k + 2] + b * bounds[b < 0 ? k + 1 : k + 3] + lines[i + 2] <
            -margin - 1
          )
            hit = 0
        }
        if (hit !== active[j]) {
          changed = true
          active[j] = hit
        }
        if (hit) this.total += Math.min(width, source.length - j * width)
      }
      return changed
    },
  }
}

export function understoryBatch(mesh: Mesh, camera: Camera) {
  const scene = mesh.getScene(),
    engine = scene.getEngine()
  const sub = mesh.subMeshes?.[0],
    material = mesh.material
  if (
    !(engine instanceof ThinEngine) ||
    engine.version !== 2 ||
    !engine.getCaps().vertexArrayObject ||
    material?.name !== 'Understory' ||
    !mesh.metadata?.skipRadiance ||
    mesh.isPickable ||
    !sub ||
    sub.indexCount !== 12 ||
    mesh.subMeshes.length !== 1
  )
    return
  const planes = Frustum.GetPlanes(scene.getTransformMatrix())
  const lines = new Float64Array(12)
  let group: ReturnType<typeof pages> | undefined
  let original = 0,
    armed = false
  function reset() {
    if (!original) return
    stream.restore()
    mesh.forcedInstanceCount = original
    sub.indexCount = 12
    original = 0
  }
  // After temporal jitter, before cameraStream binds the compact attributes.
  const before = mesh.onBeforeDrawObservable.add(() => {
    reset()
    const count = mesh.forcedInstanceCount
    if (
      !armed ||
      count < 1200 ||
      engine.currentRenderPassId !== camera.renderPassId ||
      scene.activeCamera !== camera ||
      scene._mirroredCameraPosition ||
      scene.forceWireframe ||
      scene.forcePointsCloud ||
      mesh.material !== material ||
      material.fillMode !== 0 ||
      mesh.subMeshes?.[0] !== sub ||
      sub.indexStart ||
      sub.indexCount !== 12
    )
      return
    const m = mesh.getWorldMatrix().m
    if (!translated(m) || m[3] || m[7] || m[11] || m[15] !== 1) return
    const origin = mesh.getVertexBuffer('origin'),
      detail = mesh.getVertexBuffer('detail')
    if (!origin || !detail || !origin.getIsInstanced() || !detail.getIsInstanced()) return
    const source = origin.getData()
    if (
      !(source instanceof Float32Array) ||
      source.length !== count * 8 ||
      origin.byteStride !== 32 ||
      origin.byteOffset !== 0 ||
      origin.isUpdatable() ||
      detail.getData() !== source ||
      detail.byteStride !== 32 ||
      detail.byteOffset !== 16 ||
      origin.getSize() !== 4 ||
      detail.getSize() !== 4
    )
      return
    if (!group || group.source !== source) group = pages(source)
    const x = group.x + m[12],
      z = group.z + m[14]
    const eye = camera.globalPosition
    Frustum.GetPlanesToRef(scene.getTransformMatrix(), planes, engine.isNDCHalfZRange)
    const n = project(planes, x, z, lines)
    const changed = group.select(lines, n, eye.x - x, eye.z - z) || !stream.ready
    const total = group.total / 8
    if (total === count) return
    original = count
    if (!total) {
      sub.indexCount = 0
      return
    }
    if (changed) {
      const out = stream.reserve(Math.ceil(total / 8192) * 8192)
      let at = 0
      for (let j = 0; j < group.active.length; j++) {
        if (!group.active[j]) continue
        const end = Math.min(source.length, (j + 1) * width)
        for (let i = j * width; i < end; i++) out[at++] = source[i]
      }
    }
    stream.bind(total, changed)
    mesh.forcedInstanceCount = total
  })
  const stream = cameraStream(mesh, engine, ['origin', 'detail'])
  return {
    draw() {
      armed = true
    },
    restore() {
      armed = false
      reset()
    },
    dispose() {
      reset()
      before.remove()
      stream.dispose()
    },
  }
}
