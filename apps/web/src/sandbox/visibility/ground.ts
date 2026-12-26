import { ThinEngine } from '@babylonjs/core/Engines/thinEngine.js'
import { Frustum } from '@babylonjs/core/Maths/math.frustum.js'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { cameraStream } from './stream.ts'
import { stableFrustum } from './frustum.ts'

// land/stands.ts concatenates spatially adjacent patches. Clipping pages
// avoids visiting tens of thousands of trees on every camera rotation.
function pages(source: Float32Array, size: number) {
  const width = size * 8
  const count = Math.ceil(source.length / width)
  const bounds = new Float32Array(count * 6)
  const active = new Uint8Array(count)
  for (let i = 0; i < count; i++) {
    const a = i * 6
    bounds.fill(Infinity, a, a + 3)
    bounds.fill(-Infinity, a + 3, a + 6)
    for (let j = i * width; j < Math.min(source.length, (i + 1) * width); j += 8) {
      // Shader-displaced crowns, leaning rocks and the local heightfield
      // correction must stay inside the same conservative bound.
      const extent = 4 * Math.abs(source[j + 3]) + 32
      for (let axis = 0; axis < 3; axis++) {
        bounds[a + axis] = Math.min(bounds[a + axis], source[j + axis] - extent)
        bounds[a + axis + 3] = Math.max(bounds[a + axis + 3], source[j + axis] + extent)
      }
    }
  }
  let extent = 0
  for (let j = 0; j < bounds.length; j++) extent = Math.max(extent, Math.abs(bounds[j]))
  return { width, source, bounds, active, cache: stableFrustum(Math.sqrt(3) * extent), previous: 0 }
}

export function groundBatch(mesh: Mesh) {
  const scene = mesh.getScene(),
    engine = scene.getEngine()
  if (
    !(engine instanceof ThinEngine) ||
    !engine.getCaps().vertexArrayObject ||
    !mesh.metadata?.skipRadiance ||
    mesh.isPickable ||
    mesh.subMeshes.length !== 1
  )
    return
  const stream = cameraStream(mesh, engine, ['origin', 'detail'])
  const clip = Matrix.Identity(),
    planes = Frustum.GetPlanes(clip)
  const sub = mesh.subMeshes[0],
    indices = sub.indexCount
  let group: ReturnType<typeof pages> | undefined
  let original = 0
  function restore() {
    if (!original) return
    stream.restore()
    mesh.forcedInstanceCount = original
    sub.indexCount = indices
    original = 0
  }
  return {
    draw() {
      const count = mesh.forcedInstanceCount
      if (count * indices < 15000) return
      const origin = mesh.getVertexBuffer('origin')
      const source = origin?.getData()
      if (
        !(source instanceof Float32Array) ||
        source.length !== count * 8 ||
        origin?.byteStride !== 32 ||
        mesh.getVertexBuffer('detail')?.getData() !== source
      )
        return
      const fresh = group?.source !== source
      if (!group || fresh) group = pages(source, count > 10000 ? 96 : 12)
      const { active, bounds, width, cache } = group
      mesh.getWorldMatrix().multiplyToRef(scene.getTransformMatrix(), clip)
      Frustum.GetPlanesToRef(clip, planes, engine.isNDCHalfZRange)
      if (cache.unchanged(planes) && stream.ready) {
        original = count
        if (!group.previous) sub.indexCount = 0
        else if (group.previous < count) {
          mesh.forcedInstanceCount = group.previous
          stream.bind(group.previous, false)
        }
        return
      }
      let changed = fresh || !stream.ready,
        total = 0
      for (let j = 0; j < active.length; j++) {
        const a = j * 6
        let hit = 1
        for (let i = 0; i < 6; i++) {
          const p = planes[i],
            n = p.normal
          const far =
            n.x * bounds[n.x < 0 ? a : a + 3] +
            n.y * bounds[n.y < 0 ? a + 1 : a + 4] +
            n.z * bounds[n.z < 0 ? a + 2 : a + 5] +
            p.d
          if (far < -cache.margin) {
            hit = 0
            break
          }
        }
        if (hit !== active[j]) {
          active[j] = hit
          changed = true
        }
        if (hit) total += Math.min(width, source.length - j * width)
      }
      group.previous = total / 8
      if (total === source.length) return
      original = count
      if (!total) {
        sub.indexCount = 0
        return
      }
      if (changed) {
        const out = stream.reserve(count)
        let at = 0
        for (let j = 0; j < active.length; j++)
          if (active[j]) {
            const start = j * width
            const end = Math.min(start + width, source.length)
            out.set(source.subarray(start, end), at)
            at += end - start
          }
      }
      mesh.forcedInstanceCount = total / 8
      stream.bind(total / 8, changed)
    },
    restore,
    dispose() {
      restore()
      stream.dispose()
    },
  }
}
