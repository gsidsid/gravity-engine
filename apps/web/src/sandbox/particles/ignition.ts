import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'

const engines = new WeakSet<Mesh>()
const departure = new WeakMap<Scene, number>()

/** The covered launch can try one disabled mesh per frame on the actual
 * translucent target. Never carry this request across a change of flight. */
export function requestIgnition(scene: Scene) {
  departure.set(scene, scene.getEngine().frameId)
}

export function warmingIgnition(mesh: Mesh) {
  if (!engines.has(mesh)) return false
  const scene = mesh.getScene()
  return departure.get(scene) === scene.getEngine().frameId
}

/** Ask for the real programs at the first render with the flight fog
 * defines. The meshes stay disabled until a jet fires. */
export function prepareIgnition(mesh: Mesh, material: ShaderMaterial) {
  mesh.getScene().onBeforeRenderObservable.addOnce(() => {
    if (mesh.isDisposed() || mesh.material !== material) return
    const part = mesh.subMeshes[0]
    if (!part) return
    engines.add(mesh)
    material.isReadyForSubMesh(mesh, part, false)
  })
}
