import { Camera } from '@babylonjs/core/Cameras/camera.js'
import { Buffer, type VertexBuffer } from '@babylonjs/core/Buffers/buffer.js'
import type { DataBuffer } from '@babylonjs/core/Buffers/dataBuffer'
import { ThinEngine } from '@babylonjs/core/Engines/thinEngine.js'
import type { Effect } from '@babylonjs/core/Materials/effect'
import { Frustum } from '@babylonjs/core/Maths/math.frustum.js'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import type { Scene } from '@babylonjs/core/scene'
import { channels, widths, stride, type Survey } from './surface.ts'
import { selection, type Terrain } from './window.ts'

// A survey remains authoritative for collisions, picking, shadows, probes and
// the separate contact patch. Swap only the active camera draw binding. The
// geographic shader interprets position.w - 1 as a visual height correction,
// faded out around the eye. A regular vec3 vertex has an implicit w of one.
function prepare(mesh: Mesh, camera: Camera, engine: ThinEngine) {
  const scene = mesh.getScene()
  const sub = mesh.subMeshes?.[0],
    material = mesh.material,
    indices = mesh.getIndices()
  if (
    !sub ||
    mesh.subMeshes.length !== 1 ||
    sub.indexStart ||
    !(indices instanceof Uint32Array) ||
    indices.length !== sub.indexCount ||
    indices.length < 72000 ||
    indices.length > 800000 ||
    mesh.isPickable ||
    material?.name !== 'Mountain ecology' ||
    mesh.isVertexBufferUpdatable('position')
  )
    return
  const survey: Survey = { indices } as Survey
  for (const channel of channels) {
    const data = mesh.getVerticesData(channel)
    if (!(data instanceof Float32Array)) return
    survey[channel] = data
  }

  // The 289-square survey in worker/planet.rs is distinct from streamed
  // ground tiles and the high resolution contact grid. Forest roots carry
  // UVs in the survey. Pin all four corners of every occupied cell.
  const canopy = mesh.parent?.getChildMeshes(true).find((m) => m.name === 'Canopy')
  const roots = canopy?.getVertexBuffer('origin')?.getData()
  const n = Math.round(0.5 / survey.uv[0])
  if (n !== 289) return
  if (roots instanceof Float32Array) {
    const planted = (survey.planted = new Uint8Array(n * n))
    for (let at = 0; at < roots.length; at += 8) {
      const i = Math.floor(roots[at + 4] * n - 0.5)
      const j = Math.floor(roots[at + 5] * n - 0.5)
      const k = i + n * j
      planted[k] = planted[k + 1] = planted[k + n] = planted[k + n + 1] = 1
    }
  }
  // Keep rendering the survey while the worker computes its refinement.
  // Never transfer the live survey buffers. They back several other passes.
  let job: Worker
  try {
    job = new Worker(new URL('./refine.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    return
  }
  let field: Terrain | undefined, select: ReturnType<typeof selection> | undefined
  job.onmessage = ({ data }: MessageEvent<Terrain | undefined>) => {
    job.terminate()
    if (data) {
      field = data
      select = selection(data)
    }
  }
  job.onerror = () => job.terminate()
  job.postMessage(survey)

  const clip = Matrix.Identity(),
    planes = Frustum.GetPlanes(clip)
  let vao: WebGLVertexArrayObject | undefined
  let program: Effect | undefined
  let index: DataBuffer | undefined
  let vertex: Buffer | undefined
  let attributes: Record<string, VertexBuffer> = {}
  let previous: Uint32Array | undefined
  let queued = false

  const restore = () => {
    if (queued) sub.indexCount = indices.length
    queued = false
  }
  // The lost context owns its old handles. Recreate lazily from CPU data.
  const reset = engine.onContextRestoredObservable.add(() => {
    restore()
    vao = program = index = vertex = previous = undefined
    attributes = {}
  })
  const binding = mesh.onBeforeDrawObservable.add(() => {
    if (!queued || !index) return
    const effect = sub.effect ?? material.getEffect()
    if (!effect) {
      restore()
      return
    }
    if (!vao || program !== effect) {
      if (vao) engine.releaseVertexArrayObject(vao)
      vao = engine.recordVertexArrayObject(attributes, index, effect)
      program = effect
    }
    engine.bindVertexArrayObject(vao, index)
  })
  return {
    draw() {
      if (
        !field ||
        !select ||
        scene.activeCamera !== camera ||
        scene.activeCameras?.length ||
        camera.cameraRigMode ||
        camera.mode !== Camera.PERSPECTIVE_CAMERA ||
        scene.forceWireframe ||
        scene.forcePointsCloud ||
        !mesh.isEnabled() ||
        !mesh.isVisible ||
        mesh.material !== material ||
        mesh.getIndices() !== indices ||
        mesh.subMeshes[0] !== sub ||
        sub.indexCount !== indices.length ||
        sub.indexStart ||
        material.fillMode !== 0
      )
        return
      mesh.getWorldMatrix().multiplyToRef(scene.getTransformMatrix(), clip)
      Frustum.GetPlanesToRef(clip, planes, engine.isNDCHalfZRange)
      const range = select(planes)
      if (!range.length) return
      if (!vertex) {
        vertex = new Buffer(engine, field.points, false, stride)
        let at = 0
        for (let j = 0; j < channels.length; j++) {
          attributes[channels[j]] = vertex.createVertexBuffer(channels[j], at, widths[j], stride)
          at += widths[j]
        }
      }
      if (range !== previous) {
        if (!index) index = engine.createIndexBuffer(range, true)
        else engine.updateDynamicIndexBuffer(index, range)
        previous = range
      }
      sub.indexCount = range.length
      queued = true
    },
    restore,
    dispose() {
      restore()
      job.terminate()
      binding.remove()
      reset.remove()
      if (vao) engine.releaseVertexArrayObject(vao)
      vertex?.dispose()
      if (index) engine._releaseBuffer(index)
    },
  }
}

export function installRidges(scene: Scene, camera: Camera) {
  const engine = scene.getEngine()
  if (
    !(engine instanceof ThinEngine) ||
    engine.version !== 2 ||
    !engine.getCaps().vertexArrayObject ||
    typeof Worker === 'undefined'
  )
    return { dispose() {} }
  const batches = new Map<Mesh, NonNullable<ReturnType<typeof prepare>>>()
  const add = (mesh: unknown) => {
    if (
      !(mesh instanceof Mesh) ||
      mesh.name !== 'Geological surface' ||
      mesh.isDisposed() ||
      batches.has(mesh) ||
      !scene.meshes.includes(mesh)
    )
      return
    const batch = prepare(mesh, camera, engine)
    if (batch) batches.set(mesh, batch)
  }
  const added = scene.onNewMeshAddedObservable.add(add)
  for (const m of scene.meshes) add(m)
  const removed = scene.onMeshRemovedObservable.add((mesh) => {
    if (mesh instanceof Mesh) {
      batches.get(mesh)?.dispose()
      batches.delete(mesh)
    }
  })
  const before = scene.onBeforeDrawPhaseObservable.add(() => {
    for (const batch of batches.values()) batch.draw()
  })
  const after = scene.onAfterDrawPhaseObservable.add(() => {
    for (const batch of batches.values()) batch.restore()
  })
  return {
    dispose() {
      added.remove()
      removed.remove()
      before.remove()
      after.remove()
      for (const batch of batches.values()) batch.dispose()
      batches.clear()
    },
  }
}
