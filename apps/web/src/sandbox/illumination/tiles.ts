import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Camera } from '@babylonjs/core/Cameras/camera.js'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh'
import type { Scene } from '@babylonjs/core/scene'
import { drawRange } from '../land/bands.ts'
import { clear, coverage, restrict } from '../visibility/tiles.ts'
import { translated } from './bounds.ts'

export function tiles(scene: Scene, camera: Camera) {
  const active: (SubMesh | undefined)[] = []
  let used = 0
  function restore() {
    while (used) {
      const sub = active[--used]!
      sub.indexStart = 0
      sub.indexCount = sub.getMesh().getTotalIndices()
      active[used] = undefined
    }
  }
  function eligible(mesh: Mesh) {
    const sub = mesh.subMeshes?.[0]
    return (
      sub &&
      mesh.subMeshes.length === 1 &&
      !sub.indexStart &&
      sub.indexCount === mesh.getTotalIndices() &&
      mesh.material?.name === 'Mountain ecology' &&
      mesh.material.fillMode === 0 &&
      !scene.forceWireframe &&
      !scene.forcePointsCloud &&
      !mesh.isPickable &&
      !mesh.isAnInstance &&
      !mesh.hasInstances &&
      !mesh.hasThinInstances &&
      translated(mesh.getWorldMatrix().m) &&
      !!mesh.geometry &&
      !mesh.isVertexBufferUpdatable('position')
    )
  }
  const limits = new Float64Array(8)
  function select(mesh: Mesh) {
    const sub = mesh.subMeshes[0]
    if (drawRange(mesh.geometry!.getIndexBuffer(), sub, limits)) active[used++] = sub
  }
  // Run after temporal projection offsets, only for the main opaque group.
  const before = scene.onBeforeRenderingGroupObservable.add((info) => {
    if (
      info.renderingManager !== scene.renderingManager ||
      info.camera !== camera ||
      camera.cameraRigMode ||
      scene.activeCameras?.length ||
      camera.mode !== Camera.PERSPECTIVE_CAMERA
    )
      return
    const list = scene.getActiveMeshes(),
      planes = scene.frustumPlanes
    if (!planes) return
    for (let i = 0; i < list.length; i++) {
      const mesh = list.data[i] as Mesh
      if (!mesh.name.startsWith('Ground ') || mesh.renderingGroupId !== 0 || !eligible(mesh)) continue
      const reach = coverage(mesh, planes, limits)
      if (reach < 0) {
        const sub = mesh.subMeshes[0]
        active[used++] = sub
        sub.indexCount = 0
      } else if (reach < 2) select(mesh)
    }
  }, 1)
  const after = scene.onAfterDrawPhaseObservable.add(restore)

  return {
    draw(source: AbstractMesh, face: number, origin: Vector3) {
      const mesh = source as Mesh
      if (face === 2 || face === 3 || !eligible(mesh)) return true
      const { centerWorld: c, extendSize: half } = mesh.getBoundingInfo().boundingBox
      const width = half.x * 2
      if (!(width > 0) || half.z !== half.x) return true
      const x = c.x - origin.x,
        z = c.z - origin.z
      // A horizontal face needs forward >= |side|. Clip against the
      // nearer seam only. Curvature and elevation move vertices in Y.
      const positiveX = face < 2 ? face === 0 : x <= 0
      const positiveZ = face < 2 ? z <= 0 : face === 5
      const distance = (positiveX ? x : -x) + (positiveZ ? z : -z) + 1 // one metre of overlap
      if (distance < -width) return false
      if (distance < width) {
        clear(limits)
        restrict(limits, positiveX === positiveZ ? 0 : 2, positiveX, 1 + distance / width)
        select(mesh)
      }
      return true
    },
    restore,
    dispose() {
      before.remove()
      after.remove()
      restore()
    },
  }
}
