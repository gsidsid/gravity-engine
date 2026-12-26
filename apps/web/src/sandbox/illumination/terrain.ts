import { ThinEngine } from '@babylonjs/core/Engines/thinEngine.js'
import type { DataBuffer } from '@babylonjs/core/Buffers/dataBuffer'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { faces, translated } from './bounds.ts'

type Face = {
  count: number
  generation: number
  indices?: DataBuffer
  vao?: WebGLVertexArrayObject
  program?: Effect
}
const width = 96 // 32 consecutive triangles
const margin = 96 // metres of probe travel before reclassifying pages

// land/field emits adjacent triangles in row order. Clip short runs once
// for all six directions. The visible camera still uses the original mesh,
// and clipped runs keep their exact indices, ordering, shader and vertices.
export function terrain(source: AbstractMesh) {
  const mesh = source as Mesh
  if (mesh.material?.name !== 'Mountain ecology') return
  const scene = mesh.getScene(),
    engine = scene.getEngine()
  const sub = mesh.subMeshes?.[0],
    material = mesh.material
  if (
    !(engine instanceof ThinEngine) ||
    engine.version !== 2 ||
    !engine.getCaps().vertexArrayObject ||
    !sub ||
    mesh.subMeshes.length !== 1 ||
    sub.indexStart ||
    // Avoid overhead on small grids, and cap scratch space at 3.2 MB.
    sub.indexCount < 72000 ||
    sub.indexCount > 800000 ||
    mesh.isPickable ||
    mesh.isAnInstance ||
    mesh.hasInstances ||
    mesh.hasThinInstances ||
    !mesh.isVertexBufferUpdatable ||
    mesh.isVertexBufferUpdatable('position')
  )
    return
  const vertices = mesh.getVerticesData('position'),
    indices = mesh.getIndices()
  if (
    !(vertices instanceof Float32Array) ||
    !(indices instanceof Uint32Array) ||
    indices.length !== sub.indexCount
  )
    return
  const p = vertices,
    src = indices
  const pages = Math.ceil(src.length / width)
  const spheres = new Float32Array(pages * 4)
  const visible = new Uint8Array(pages)
  const slots: Face[] = Array.from({ length: 6 }, () => ({ count: 0, generation: 0 }))
  const packed = new Uint32Array(src.length)
  let built = 0,
    generation = 0,
    cx = 0,
    cy = 0,
    cz = 0
  let active: Face | undefined

  // Incremental bounds build. Never scan an entire basin in one frame,
  // nor spend time on it during the initial capture.
  function prepare() {
    const stop = Math.min(pages, built + 128)
    for (; built < stop; built++) {
      let x = Infinity,
        y = Infinity,
        z = Infinity,
        u = -Infinity,
        v = -Infinity,
        w = -Infinity
      const end = Math.min(src.length, (built + 1) * width)
      for (let j = built * width; j < end; j++) {
        const i = src[j] * 3
        x = Math.min(x, p[i])
        u = Math.max(u, p[i])
        y = Math.min(y, p[i + 1])
        v = Math.max(v, p[i + 1])
        z = Math.min(z, p[i + 2])
        w = Math.max(w, p[i + 2])
      }
      const i = built * 4
      spheres[i] = (x + u) * 0.5
      spheres[i + 1] = (y + v) * 0.5
      spheres[i + 2] = (z + w) * 0.5
      spheres[i + 3] = 0.5 * Math.sqrt((u - x) ** 2 + (v - y) ** 2 + (w - z) ** 2) + margin + 1
    }
  }
  function refresh(slot: Face, face: number) {
    const bit = 1 << face
    let n = 0
    for (let i = 0; i < pages;) {
      if (!(visible[i] & bit)) {
        ++i
        continue
      }
      const start = i * width
      while (i < pages && visible[i] & bit) ++i
      const end = Math.min(i * width, src.length)
      packed.set(src.subarray(start, end), n)
      n += end - start
    }
    slot.generation = generation
    slot.count = n
    if (!n || n === src.length) return
    const payload = packed.subarray(0, n)
    if (slot.indices) engine.updateDynamicIndexBuffer(slot.indices, payload)
    else slot.indices = engine.createIndexBuffer(payload, true)
  }
  function restore() {
    if (!active) return
    active = undefined
    sub.indexCount = src.length
  }
  // Restored WebGL contexts cannot delete handles from the previous
  // context. Recreate each index buffer and VAO on its next draw.
  function reset() {
    restore()
    for (const slot of slots) {
      slot.generation = 0
      slot.indices = slot.vao = slot.program = undefined
    }
  }
  const restored = engine.onContextRestoredObservable.add(reset)
  const binding = mesh.onBeforeDrawObservable.add(() => {
    if (!active?.indices) return
    const effect = sub.effect ?? material.getEffect()
    if (!effect) {
      restore()
      return
    }
    if (!active.vao || active.program !== effect) {
      if (active.vao) engine.releaseVertexArrayObject(active.vao)
      active.program = effect
      active.vao = engine.recordVertexArrayObject(
        mesh.geometry!.getVertexBuffers()!,
        active.indices,
        effect,
      )
    }
    engine.bindVertexArrayObject(active.vao, active.indices)
  })
  return {
    draw(face: number, origin: Vector3) {
      const m = mesh.getWorldMatrix().m
      if (
        !translated(m) ||
        scene.forceWireframe ||
        scene.forcePointsCloud ||
        mesh.material !== material ||
        material.fillMode !== 0 ||
        mesh.subMeshes[0] !== sub ||
        sub.indexCount !== src.length ||
        mesh.getIndices() !== src ||
        mesh.getVerticesData('position') !== p
      )
        return true
      if (built !== pages) {
        prepare()
        return true
      }
      const x = origin.x - m[12],
        y = origin.y - m[13],
        z = origin.z - m[14]
      // Inflating each sphere by the travel radius retains every page
      // that could enter a face before the next refresh.
      if (!generation || (x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2 > margin * margin) {
        cx = x
        cy = y
        cz = z
        generation++
        for (let j = 0; j < pages; j++) {
          const i = j * 4
          visible[j] = faces(spheres[i] - x, spheres[i + 1] - y, spheres[i + 2] - z, spheres[i + 3])
        }
      }
      const slot = slots[face]
      if (slot.generation !== generation) refresh(slot, face)
      if (!slot.count) return false
      if (slot.count !== src.length) {
        active = slot
        sub.indexCount = slot.count
      }
      return true
    },
    restore,
    dispose() {
      restored.remove()
      binding.remove()
      for (const slot of slots) {
        if (slot.vao) engine.releaseVertexArrayObject(slot.vao)
        // DataBuffer (unlike VertexBuffer) is reference-counted by ThinEngine.
        if (slot.indices) engine._releaseBuffer(slot.indices)
      }
      reset()
    },
  }
}
