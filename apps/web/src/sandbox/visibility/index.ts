import { Camera } from '@babylonjs/core/Cameras/camera'
import { Frustum } from '@babylonjs/core/Maths/math.frustum'
import { Matrix } from '@babylonjs/core/Maths/math.vector'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh'
import { RenderingGroup } from '@babylonjs/core/Rendering/renderingGroup'
import type { Scene } from '@babylonjs/core/scene'
import { orderParts } from './islands'
import { instanceBatch } from './instances'
import { groundBatch } from './ground'
import { weatherHorizon, type ViewAir } from './weather.ts'
import { offChart } from './charts'

// Cluster by material inside each opaque layer. Cover buildings and pavement
// before shading obscured ground and sky. The separate shadow, cube, alpha
// test and blending queues keep their own order.
function layer(m: AbstractMesh) {
  if (m.name === 'sky') return 6
  if (
    m.name === 'Geological surface' ||
    (m.name.startsWith('Ground ') && m.material?.name === 'Mountain ecology')
  )
    return 5
  if (m.name === 'Contact surface') return 4
  if (m.name === 'Apron • landing surface') return 3
  if (m.name.endsWith(' • pavement')) return 2
  if (m.material?.name === 'Terminal • shell and glazing') return 1
  return 0
}
function opaque(a: SubMesh, b: SubMesh) {
  return layer(a.getMesh()) - layer(b.getMesh()) || RenderingGroup.PainterSortCompare(a, b)
}

// Distance to the nearest point of any instance in this draw. The yard
// repacks its live matrices even with a paused simulation. Reading cached
// Matrix objects would let a close vehicle disappear after a seek.
function footprint(mesh: Mesh, radius: number, view: Matrix, focus: number) {
  const data = mesh._thinInstanceDataStorage.matrixData
  if (!data || !mesh.thinInstanceCount || !(focus > 0)) return 0
  const m = view.m
  const worldScale = Math.sqrt(
    Math.max(
      m[0] ** 2 + m[1] ** 2 + m[2] ** 2,
      m[4] ** 2 + m[5] ** 2 + m[6] ** 2,
      m[8] ** 2 + m[9] ** 2 + m[10] ** 2,
    ),
  )
  let closest = Infinity
  for (let i = 0; i < mesh.thinInstanceCount * 16; i += 16) {
    const scale = Math.sqrt(
      Math.max(
        data[i] ** 2 + data[i + 1] ** 2 + data[i + 2] ** 2,
        data[i + 4] ** 2 + data[i + 5] ** 2 + data[i + 6] ** 2,
        data[i + 8] ** 2 + data[i + 9] ** 2 + data[i + 10] ** 2,
      ),
    )
    const depth = Math.abs(data[i + 12] * m[2] + data[i + 13] * m[6] + data[i + 14] * m[10] + m[14])
    if (!(scale * worldScale > 0)) return 0
    closest = Math.min(closest, depth / (scale * worldScale) - radius)
  }
  return closest > 0 ? closest / focus : 0
}

function detail(mesh: Mesh) {
  const sub = mesh.subMeshes?.[0]
  if (
    !sub ||
    mesh.subMeshes.length !== 1 ||
    sub.indexStart ||
    sub.indexCount < 1200 ||
    sub.indexCount > 750000 ||
    sub.indexCount !== mesh.getTotalIndices() ||
    mesh.geometry?.meshes.length !== 1 ||
    !mesh.isVerticesDataPresent('world0') ||
    mesh.hasVertexAlpha
  )
    return
  const original = mesh.getIndices(),
    p = mesh.getVerticesData('position'),
    uv = mesh.getVerticesData('uv')
  if (!original || !p || !uv) return
  const parts = orderParts(p, original, uv)
  if (!parts || parts.count(2) > 0.8 * original.length) return
  mesh.setIndices(parts.ordered, null, false, true)
  return {
    parts,
    draw(view: Matrix, focus: number) {
      if (!mesh.isVisible || !mesh.isEnabled()) return
      // Leave close geometry intact. Target 0.49 output pixels of area
      // with a margin for the transition and a cap on the physical size.
      const step = Math.min(1.2, 0.7 * footprint(mesh, parts.radius, view, focus) - 0.08)
      if (step > 0) sub.indexCount = parts.count(step * step)
    },
    restore() {
      sub.indexCount = original.length
    },
    dispose() {
      if (!mesh.isDisposed() && mesh.getIndices() === parts.ordered) {
        sub.indexCount = original.length
        mesh.setIndices(original, null, false, true)
      }
    },
  }
}

function prepare(mesh: Mesh, ground: boolean) {
  if (
    mesh.name === 'Canopy' ||
    mesh.name === 'Talus' ||
    mesh.name === 'Tumbled stone' ||
    mesh.name === 'Bedrock' ||
    mesh.name === 'Eroded outcrop'
  )
    return ground ? groundBatch(mesh) : undefined
  if (
    mesh.metadata?.movingRoof ||
    !(
      mesh.name.endsWith(' • launch facilities') ||
      mesh.name.endsWith(' • pavement') ||
      mesh.name.startsWith('District ')
    )
  )
    return
  const lod = mesh.metadata?.gravityMobile && !mesh.name.includes(' • close') ? detail(mesh) : undefined
  const batch = instanceBatch(mesh, lod?.parts)
  if (!batch) return lod
  return {
    draw: batch.draw,
    restore: batch.restore,
    dispose() {
      batch.dispose()
      lod?.dispose()
    },
  }
}

// A renderer supplying its own opaque ordering or GPU-generated foliage
// can retain those passes and still select port instances.
export function installVisibility(scene: Scene, camera: Camera, {
  order = true, ground = true, air,
}: { order?: boolean; ground?: boolean; air?: ViewAir } = {}) {
  // Flight keeps inactive streets, tiles and prototypes resident. Exclude
  // them before Babylon consults per-camera LOD, geometry and readiness.
  // An attachment or its parent can change between two views of one frame.
  // Reuse the storage, and make the decision from the live hierarchy.
  const source = scene.getActiveMeshCandidates
  const candidates = { data: [] as AbstractMesh[], length: 0 }
  const clip = Matrix.Identity(), guard = Matrix.Identity(), planes = Frustum.GetPlanes(clip)
  // Shadow and reflection consumers can ask for candidates while the pilot
  // is still the active camera. Restrict the crop to its actual evaluation.
  let evaluating = false, primaryView = false
  const enter = scene.onBeforeActiveMeshesEvaluationObservable.add(() => { evaluating = true })
  const leave = scene.onAfterActiveMeshesEvaluationObservable.add(() => { evaluating = false })
  function enabledMeshes() {
    const { data, length } = source.call(scene)
    const primary = evaluating && scene.activeCamera === camera && !camera.cameraRigMode &&
      !scene.activeCameras?.length && camera.mode === Camera.PERSPECTIVE_CAMERA &&
      !scene.skipFrustumClipping && !scene.customLODSelector && !scene.metadata?.portCapture &&
      scene.getEngine().currentRenderPassId === camera.renderPassId
    if (evaluating) primaryView = primary
    if (primary) {
      // The temporal pass shifts this projection after active evaluation.
      // One output pixel encloses a half-sample at the 60% resolution floor.
      const engine = scene.getEngine(), w = engine.getRenderWidth(true), h = engine.getRenderHeight(true)
      Matrix.ScalingToRef(w / (w + 2), h / (h + 2), 1, guard)
      scene.getTransformMatrix().multiplyToRef(guard, clip)
      Frustum.GetPlanesToRef(clip, planes, engine.isNDCHalfZRange)
    }
    const horizon = primary ? weatherHorizon(air, camera.globalPosition.y) : undefined
    let count = 0
    for (let i = 0; i < length; i++) {
      const mesh = data[i]
      if (!mesh.isEnabled()) continue
      // Port and street publishers hide empty placement tiers explicitly.
      // Only their next update can make one drawable. Keep Babylon instance
      // sources and intersection participants active even when invisible.
      if (!mesh.isVisible && mesh.metadata?.gravityMobile &&
          !mesh.hasInstances && !mesh.isAnInstance && !mesh.actionManager) continue
      if (primary && offChart(mesh, planes, camera.globalPosition, horizon)) continue
      candidates.data[count++] = mesh
    }
    candidates.length = candidates.data.length = count
    return candidates
  }
  scene.getActiveMeshCandidates = enabledMeshes
  type Batch = NonNullable<ReturnType<typeof prepare>>
  const batches = new Map<Mesh, Batch>()
  const prepared: Batch[] = []
  const add = (mesh: AbstractMesh) => {
    if (
      !(mesh instanceof Mesh) ||
      mesh.isDisposed() ||
      batches.has(mesh) ||
      // An asynchronous add notification can arrive after removal.
      !scene.meshes.includes(mesh)
    )
      return
    const batch = prepare(mesh, ground)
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
  const view = Matrix.Identity()
  const before = scene.onBeforeDrawPhaseObservable.add(() => {
    if (
      scene.activeCamera !== camera ||
      scene.activeCameras?.length ||
      camera.cameraRigMode ||
      camera.mode !== Camera.PERSPECTIVE_CAMERA
    )
      return
    if (!batches.size) return
    // The scene already has the lens for this pass. Querying the camera
    // again here can rebuild it at the internal render target's aspect.
    const lens = scene.getProjectionMatrix().m
    const engine = scene.getEngine()
    // Reconstructing at a lower internal resolution must not make detail
    // vanish, nor should a change of frame budget move a detail threshold.
    const focus =
      Math.max(
        engine.getRenderWidth(true) * Math.abs(lens[0]),
        engine.getRenderHeight(true) * Math.abs(lens[5]),
      ) * 0.5
    const eye = camera.getViewMatrix()
    const draw = (batch: Batch, mesh: Mesh) => {
      if (!mesh.isVisible || !mesh.isEnabled() || !(mesh.layerMask & camera.layerMask)) return
      mesh.getWorldMatrix().multiplyToRef(eye, view)
      batch.draw(view, focus)
      prepared.push(batch)
    }
    // Only compute instance and detail prefixes for meshes dispatched
    // by this camera. Keep independent draws outside evaluation intact.
    if (primaryView) {
      const { data, length } = camera.getActiveMeshes()
      for (let i = 0; i < length; i++) {
        const mesh = data[i] as Mesh, batch = batches.get(mesh)
        if (batch) draw(batch, mesh)
      }
    } else batches.forEach(draw)
  })
  // Restore the complete range before a subsequent shadow, reflection,
  // picking, or alternate camera pass can inspect this instance batch.
  const after = scene.onAfterDrawPhaseObservable.add(() => {
    primaryView = false
    for (const batch of prepared) batch.restore()
    prepared.length = 0
  })
  if (order) scene.setRenderingOrder(0, opaque)
  let disposed = false
  return {
    dispose() {
      if (disposed) return
      disposed = true
      if (scene.getActiveMeshCandidates === enabledMeshes) scene.getActiveMeshCandidates = source
      enter.remove()
      leave.remove()
      before.remove()
      after.remove()
      added.remove()
      removed.remove()
      for (const batch of batches.values()) batch.dispose()
      prepared.length = 0
      batches.clear()
      if (order) scene.setRenderingOrder(0)
    },
  }
}
