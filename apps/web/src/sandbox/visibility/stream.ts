import { Buffer, type VertexBuffer } from '@babylonjs/core/Buffers/buffer.js'
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine.js'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { submissionPool } from './submission.ts'

// A compact stream for each distinct camera, light and probe view in a frame.
// The geometry and the permanent instance stream stay intact for other views.
export function cameraStream(mesh: Mesh, engine: AbstractEngine, attributes: string[]) {
  const stride = attributes.length * 4
  let packed = new Float32Array()
  let queued = false
  let base = 0,
    total = 0
  const pool = submissionPool(() => {
    const buffer = new Buffer(engine, packed, true, stride, false, true)
    const override: Record<string, VertexBuffer> = {}
    attributes.forEach(
      (kind, j) => (override[kind] = buffer.createVertexBuffer(kind, j * 4, 4, stride, true)),
    )
    return { buffer, override }
  }, ({ buffer }) => buffer.dispose())

  function reset() {
    pool.clear()
    queued = false
  }
  const binding = mesh.onBeforeDrawObservable.add(() => {
    const stream = pool.current
    if (!queued || !stream) return
    const sub = mesh.subMeshes[0]
    const geometry = mesh.geometry!
    const effect = sub.effect ?? mesh.material!.getEffect()!
    engine.bindBuffers(geometry.getVertexBuffers()!, geometry.getIndexBuffer(), effect, stream.override)
    // Draw the shared silhouette for every placement. Babylon issues the
    // remaining detail only for the near prefix, with this same binding.
    if (base) {
      engine.drawElementsType(0, 0, base, total)
      mesh.getScene().totalActiveIndicesPerfCounter.addCount(base * total, false)
    }
  })
  const context = engine.onContextRestoredObservable.add(reset)
  return {
    get ready() {
      return !!pool.current
    },
    reserve(capacity: number) {
      if (capacity * stride > packed.length) {
        reset()
        packed = new Float32Array(capacity * stride)
      }
      return packed
    },
    bind(count: number, changed: boolean, shared = 0) {
      const stream = pool.take(engine.frameId, changed)
      if (changed) stream.buffer.updateDirectly(packed, 0, count)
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
