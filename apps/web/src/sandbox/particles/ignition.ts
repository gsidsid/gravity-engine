import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { reserveSurfaces } from '../../gpu/surfaces.ts'

// Only an atmospheric departure requests draws. Each dormant plume joins
// the existing lit-target queue when its real fog variant is ready.
const pending = new WeakMap<Scene, Map<Mesh, ShaderMaterial>>()

export function requestIgnition(scene: Scene) {
  const jets = pending.get(scene)
  if (!jets) return
  for (const [mesh, material] of jets) {
    const part = mesh.subMeshes?.[0]
    if (part && mesh.material === material && !mesh.isDisposed()) {
      // The main camera may have acquired its own draw wrapper since the
      // first fog check. Resolve the material in the current render pass.
      if (!material.isReadyForSubMesh(mesh, part, false)) continue
      reserveSurfaces(scene, mesh, 'overlay')
    }
    jets.delete(mesh)
  }
  if (!jets.size) pending.delete(scene)
}

/** Ask for the real programs at the first render with the flight fog
 * defines. The meshes stay disabled until a jet fires. */
export function prepareIgnition(mesh: Mesh, material: ShaderMaterial) {
  mesh.getScene().onBeforeRenderObservable.addOnce(() => {
    if (mesh.isDisposed() || mesh.material !== material) return
    const part = mesh.subMeshes[0]
    if (!part) return
    const scene = mesh.getScene()
    let jets = pending.get(scene)
    if (!jets) pending.set(scene, jets = new Map())
    jets.set(mesh, material)
    mesh.onDisposeObservable.addOnce(() => jets.delete(mesh))
    material.isReadyForSubMesh(mesh, part, false)
  })
}
