import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Triple } from '../simulation/schema'

// Equipment that other modules bolt to the hull, such as nozzles and legs. Each
// kind is one mesh for the whole ship, so what sat on a lost part is folded away.

type Fitting = { mesh: Mesh; places: string; index?: Uint32Array }
const fitted = new WeakMap<TransformNode, Fitting[]>()

/** `places` names the vertices that say where a triangle is mounted. */
export function mount(root: TransformNode, mesh: AbstractMesh, places = 'position') {
  const list = fitted.get(root) ?? []
  fitted.set(root, list)
  const fitting = { mesh: mesh as Mesh, places }
  list.push(fitting)
  mesh.onDisposeObservable.addOnce(() => list.splice(list.indexOf(fitting), 1))
}
/** Show only what is mounted where `held` is true. The number of triangles stays. */
export function strip(root: TransformNode, held: (at: Triple) => boolean) {
  for (const f of fitted.get(root) ?? []) {
    const at = f.mesh.getVerticesData(f.places)
    const stride = f.mesh.getVertexBuffer(f.places)?.getSize() ?? 3
    const first = !f.index
    f.index ??= Uint32Array.from(f.mesh.getIndices() ?? [])
    if (!at) continue
    const index = f.index.slice()
    for (let t = 0; t < index.length; t += 3) {
      const mid = [0, 1, 2].map(
        (k) =>
          (at[index[t] * stride + k] + at[index[t + 1] * stride + k] + at[index[t + 2] * stride + k]) /
          3,
      )
      if (!held(mid as Triple)) index[t + 1] = index[t + 2] = index[t]
    }
    if (!first) f.mesh.updateIndices(index)
    else {
      const count = f.mesh.subMeshes[0].indexCount
      f.mesh.setIndices(index, null, true)
      f.mesh.subMeshes[0].indexCount = count
    }
  }
}
