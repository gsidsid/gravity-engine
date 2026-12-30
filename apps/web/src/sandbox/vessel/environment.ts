import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'

// External fittings can use the same surface model without owning the
// vessel's textures or depending on the name of any rendered mesh.
const coatings = new WeakMap<TransformNode, ShaderMaterial>()
export function attachCoating(root: TransformNode, material: ShaderMaterial) {
  coatings.set(root, material)
  root.onDisposeObservable.addOnce(() => coatings.delete(root))
}
export function vesselCoating(root: TransformNode) {
  return coatings.get(root)
}
