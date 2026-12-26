import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Camera } from '@babylonjs/core/Cameras/camera.js'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh'
import type { Scene } from '@babylonjs/core/scene'
import { banded, drawRange } from '../land/bands.ts'
import { coverage } from '../visibility/tiles.ts'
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
  // Both the camera and ReflectionProbe install their final projection
  // before selecting the draw list. Use all four sides of each view, even
  // when looking straight up or down. Only tiled geometry owns band ranges.
  function draw(source: AbstractMesh) {
    const mesh = source as Mesh
    const planes = scene.frustumPlanes
    if (!planes || !eligible(mesh)) return true
    const buffer = mesh.geometry!.getIndexBuffer()
    if (!banded(buffer)) return true
    const reach = coverage(mesh, planes, limits)
    if (reach < 0) return false
    const sub = mesh.subMeshes[0]
    if (reach < 2 && drawRange(buffer, sub, limits)) active[used++] = sub
    return sub.indexCount > 0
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
    const list = scene.getActiveMeshes()
    for (let i = 0; i < list.length; i++) {
      const mesh = list.data[i] as Mesh
      if (!mesh.name.startsWith('Ground ') || mesh.renderingGroupId !== 0 || draw(mesh)) continue
      const sub = mesh.subMeshes[0]
      if (sub.indexCount) {
        active[used++] = sub
        sub.indexCount = 0
      }
    }
  }, 1)
  const after = scene.onAfterDrawPhaseObservable.add(restore)

  return {
    draw,
    restore,
    dispose() {
      before.remove()
      after.remove()
      restore()
    },
  }
}
