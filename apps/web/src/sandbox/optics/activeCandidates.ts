import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import type { Scene } from '@babylonjs/core/scene'
import { deferEmptyTier } from '../port/instanceBounds.ts'
import { partialCheck } from '../view/rehearse.ts'

// No distance, previous-frame visibility or occlusion assumptions. The port
// has already published an empty draw for this view. Its worker, animation,
// ray placements and any shadow-only outline have independent lifetimes.
function emptyPortTier(mesh: Mesh) {
  const meta = mesh.metadata
  return !mesh.isVisible && meta?.gravityMobile && !meta.city && !meta.shadowOnly && !meta.movingRoof &&
    mesh.layerMask && mesh.alwaysSelectAsActiveMesh && mesh._thinInstanceDataStorage.matrixBuffer &&
    !mesh.hasThinInstances && !mesh.hasInstances && !mesh.actionManager && !mesh.animations.length &&
    !mesh.skeleton && !mesh.morphTargetManager && !mesh.getLODLevels().length &&
    !mesh.onLODLevelSelection && mesh.computeWorldMatrix === Mesh.prototype.computeWorldMatrix &&
    mesh.getLOD === Mesh.prototype.getLOD && !mesh.getChildren().length
}

/** Babylon checks every mesh for readiness before enablement, then updates
 * transforms and LODs before visibility. Give only its main evaluation a
 * shorter list in the same order. Keep scene.meshes and all pass lists intact. */
export function activeCandidates(scene: Scene, camera: Camera) {
  const engine = scene.getEngine(), source = scene.getActiveMeshCandidates
  const ordinary = scene._getDefaultMeshCandidates()
  const stage = scene._beforeEvaluateActiveMeshStage
  const list = { data: [] as AbstractMesh[], length: 0 }
  function select() {
    // One shot. Other hooks, including calls from inside mesh evaluation,
    // see the original provider even if a readiness check throws.
    scene.getActiveMeshCandidates = source
    const all = source.call(scene)
    if (all !== ordinary || all.data !== scene.meshes || all.length !== scene.meshes.length) return all
    let n = 0, vertices = 0
    for (let i = 0; i < all.length; i++) {
      const mesh = all.data[i]
      if (mesh instanceof Mesh && mesh.isEnabled === Mesh.prototype.isEnabled) {
        const disabled = !mesh.isEnabled()
        if ((disabled || emptyPortTier(mesh)) && !mesh.isBlocked &&
            partialCheck(mesh) === Mesh.prototype.isReady && (disabled || deferEmptyTier(mesh))) {
          vertices += mesh.getTotalVertices()
          continue
        }
      }
      list.data[n++] = mesh
    }
    // Keep the scene's total-vertex statistic inclusive of inactive stock.
    if (vertices) scene.totalVerticesPerfCounter.addCount(vertices, false)
    list.length = list.data.length = n
    return list
  }
  // The last step runs after all camera, plant and rehearsal callbacks and
  // immediately before getActiveMeshCandidates in Babylon 9.40. Leave any
  // custom provider and any later step in control of its own evaluation.
  function prepare() {
    const state = engine.getRenderingCanvas()?.dataset
    if (state?.state !== 'ready' || state.launch || state.scenery === 'loading' ||
        scene.getActiveMeshCandidates !== source || stage[stage.length - 1]?.component !== component ||
        scene.activeCamera !== camera || scene.activeCameras?.length || camera.cameraRigMode ||
        camera.outputRenderTarget || engine.currentRenderPassId !== camera.renderPassId ||
        scene.metadata?.portCapture || typeof scene.customLODSelector === 'function' || scene.frameGraph ||
        scene._activeMeshesFrozen || scene._isInIntermediateRendering()) return
    scene.getActiveMeshCandidates = select
  }
  function clear() {
    list.length = list.data.length = 0
  }
  const after = scene.onAfterActiveMeshesEvaluationObservable.add(clear)
  const component = {
    name: 'Flight mesh candidates', scene,
    register() { stage.registerStep(Number.MAX_SAFE_INTEGER, component, prepare) },
    rebuild() {},
    dispose() {
      const i = stage.findIndex(step => step.component === component)
      if (i >= 0) stage.splice(i, 1)
      if (scene.getActiveMeshCandidates === select) scene.getActiveMeshCandidates = source
      after.remove()
      clear()
    },
  }
  component.register()
  return component.dispose
}
