import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Slices } from './slices'

/** Too small for any pixel, but not so small that a matrix can't be inverted. */
const speck = 1e-6

/** A graphics driver finishes a shader when something is first drawn with it.
 * Showing a whole port at once makes it do all of them in one frame. This draws
 * one hidden mesh of each kind as a speck, one in each frame, so that nothing is
 * new once the node is shown. Every `yield` must last until the next frame. */
export function* rehearse(node: TransformNode): Slices<void> {
  const scene = node.getScene()
  const kinds = new Map<string, Mesh>()
  const cast: Mesh[] = []
  for (const mesh of node.getChildMeshes<Mesh>()) {
    if (!mesh.isVisible || !mesh.material || !mesh.getTotalVertices()) continue
    cast.push(mesh)
    const kind = [
      mesh.material.uniqueId,
      mesh.geometry?.getVerticesDataKinds().sort(),
      mesh.hasThinInstances,
      mesh.hasInstances,
      mesh.receiveShadows,
    ].join()
    if (!kinds.has(kind)) kinds.set(kind, mesh)
  }
  let on: Mesh | undefined,
    always = false
  const enter = scene.onBeforeActiveMeshesEvaluationObservable.add(() => {
    if (!on) return
    for (const mesh of cast) mesh.isVisible = mesh === on
    always = on.alwaysSelectAsActiveMesh
    on.alwaysSelectAsActiveMesh = true
    node.scaling.setAll(speck)
    node.setEnabled(true)
  })
  const leave = scene.onAfterActiveMeshesEvaluationObservable.add(() => {
    if (!on) return
    for (const mesh of cast) mesh.isVisible = true
    on.alwaysSelectAsActiveMesh = always
    node.scaling.setAll(1)
    node.setEnabled(false)
  })
  try {
    for (on of kinds.values()) yield
  } finally {
    scene.onBeforeActiveMeshesEvaluationObservable.remove(enter)
    scene.onAfterActiveMeshesEvaluationObservable.remove(leave)
  }
}
