import { Buffer, type VertexBuffer } from '@babylonjs/core/Buffers/buffer.js'
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine.js'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { submissionPool } from './submission.ts'

type Selection = {
  observer: unknown
  readonly override?: Record<string, VertexBuffer>
  readonly base: number
  readonly total: number
}
const bindings = new WeakMap<Mesh, Selection>()

/** A direct draw may replace only the instance binding installed here.
 * Any other draw observer must be run by the ordinary mesh path. */
export function viewBinding(mesh: Mesh) {
  if (!mesh._hasDrawObservers()) return
  const selection = bindings.get(mesh), observers = mesh.onBeforeDrawObservable.observers
  if (!selection || observers.length !== 1 || observers[0] !== selection.observer) return false
  return selection.override ? selection : undefined
}

// A compact stream for each distinct camera, light and probe view in a frame.
// The geometry and the permanent instance stream stay intact for other views.
export function cameraStream(mesh: Mesh, engine: AbstractEngine, attributes: string[], channels: string[] = []) {
  const width = attributes.length * 4
  const stride = width + channels.length * 4
  let packed = new Float32Array()
  let queued = false
  let base = 0,
    total = 0
  const pool = submissionPool(() => ({
    buffer: undefined as Buffer | undefined, limit: 0, count: 0, override: {} as Record<string, VertexBuffer>,
  }), slot => slot.buffer?.dispose())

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
  bindings.set(mesh, {
    observer: binding,
    get override() { return queued ? pool.current?.override : undefined },
    get base() { return base },
    get total() { return total },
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
      if (!stream.buffer || stream.limit < count) {
        // Each camera or face needs only its visible prefix. Grow by powers
        // of two up to the batch capacity, without an initial full upload.
        stream.buffer?.dispose()
        stream.limit = Math.min(packed.length / stride, Math.max(8, 2 ** Math.ceil(Math.log2(count))))
        const storage = engine.createVertexBuffer(stream.limit * stride * 4, true, 'View • ' + mesh.name)
        const buffer = stream.buffer = new Buffer(engine, storage, true, stride, false, true)
        attributes.forEach((kind, j) => {
          stream.override[kind] = buffer.createVertexBuffer(kind, j * 4, 4, width, true)
        })
        stream.count = 0
        changed = true
      }
      // Keep the permanent vertex layout even when a camera clips the batch.
      // Each extra vec4 occupies its own range after the compact matrices,
      // so WebGPU can reuse the same pipeline with a single queue write.
      if (channels.length && stream.count !== count) {
        for (let i = 0; i < channels.length; i++) {
          const kind = channels[i]
          stream.override[kind] = stream.buffer.createVertexBuffer(kind, count * (width + i * 4), 4, 4, true)
        }
        stream.count = count
      }
      if (changed) stream.buffer.updateDirectly(packed, 0, count)
      total = count
      base = shared
      queued = true
    },
    restore() {
      queued = false
    },
    dispose() {
      bindings.delete(mesh)
      binding.remove()
      context.remove()
      reset()
    },
  }
}
