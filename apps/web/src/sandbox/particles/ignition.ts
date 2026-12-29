import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'

/** These meshes stay disabled until a jet fires. Ask for their real programs
 * at the first render, when the flight fog defines are set. No dust maps,
 * uniforms or draws are needed until the usual update enables the mesh. */
export function prepareIgnition(mesh: Mesh, material: ShaderMaterial) {
  mesh.getScene().onBeforeRenderObservable.addOnce(() => {
    if (mesh.isDisposed() || mesh.material !== material) return
    const part = mesh.subMeshes[0]
    if (part) material.isReadyForSubMesh(mesh, part, false)
  })
}
