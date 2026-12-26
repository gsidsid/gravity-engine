import { Buffer, type VertexBuffer } from '@babylonjs/core/Buffers/buffer.js'
import type { ThinEngine } from '@babylonjs/core/Engines/thinEngine.js'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { Facing } from './facing.ts'

// Only the main view gets this compact instance stream. The yard, probes,
// shadow maps and intersection tests retain their original buffers and order.
// The camera can select a subset of indices with the same vertices and shader.
export function cameraStream(mesh: Mesh, engine: ThinEngine, attributes: string[], facing?: Facing) {
  const stride = attributes.length * 4
  const override: Record<string, VertexBuffer> = {}
  let buffer: Buffer | undefined
  let packed = new Float32Array()
  let vao: WebGLVertexArrayObject | undefined
  let program: Effect | undefined
  let indices = mesh.geometry?.getIndexBuffer()
  let queued = false
  let packedBinding = false
  let base = 0,
    total = 0

  // Lost WebGL handles belong to the old context. Dropping references
  // releases the wrappers without issuing deletes on a different context.
  function forget() {
    vao = undefined
    program = undefined
    indices = undefined
    buffer = undefined
    queued = false
  }
  function reset() {
    if (vao) engine.releaseVertexArrayObject(vao)
    buffer?.dispose()
    forget()
  }

  const binding = mesh.onBeforeDrawObservable.add(() => {
    if (!queued && !facing) return
    const sub = mesh.subMeshes?.[0]
    const geometry = mesh.geometry
    if (!sub || !geometry || !mesh.material) return
    const effect = sub.effect ?? mesh.material.getEffect()!
    const filtered = effect && facing?.select()
    if (!queued && !filtered) return
    const index = filtered ?? geometry.getIndexBuffer()
    if (!vao || program !== effect || index !== indices || packedBinding !== queued) {
      if (vao) engine.releaseVertexArrayObject(vao)
      indices = index
      program = effect
      packedBinding = queued
      vao = engine.recordVertexArrayObject(
        geometry.getVertexBuffers()!,
        index,
        effect,
        queued ? override : undefined,
      )
    }
    engine.bindVertexArrayObject(vao, index)
    // Draw the shared silhouette once for every placement. Babylon issues
    // the remaining detail only for the near prefix, with this same binding.
    if (queued && base) {
      engine.drawElementsType(0, 0, base, total)
      mesh.getScene().totalActiveIndicesPerfCounter.addCount(base * total, false)
    }
  })
  const context = engine.onContextRestoredObservable.add(forget)
  return {
    get ready() {
      return !!buffer
    },
    reserve(capacity: number) {
      if (!buffer || capacity * stride > packed.length) {
        reset()
        packed = new Float32Array(capacity * stride)
        buffer = new Buffer(engine, packed, true, stride, false, true)
        attributes.forEach(
          (kind, j) => (override[kind] = buffer!.createVertexBuffer(kind, j * 4, 4, stride, true)),
        )
      }
      return packed
    },
    bind(count: number, changed: boolean, shared = 0) {
      if (changed) buffer!.updateDirectly(packed, 0, count)
      total = count
      base = shared
      queued = true
    },
    restore() {
      queued = false
    },
    dispose() {
      binding.remove()
      context.remove()
      reset()
    },
  }
}
