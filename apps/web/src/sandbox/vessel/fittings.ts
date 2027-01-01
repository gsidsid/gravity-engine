import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Triple } from '../simulation/schema'

// Equipment that other modules bolt to the hull, such as nozzles and legs. Each
// kind is one mesh for the whole ship, so what sat on a lost part is folded away.

type Mounts = readonly (readonly [number,number,number])[]
type Fitting = { mesh: Mesh; places: string; index?: Uint32Array; mounts?: Mounts; ids?: Uint8Array }
const fitted = new WeakMap<TransformNode, Fitting[]>()

/** `places` names the vertices that say where a triangle is mounted. */
export function mount(root: TransformNode, mesh: AbstractMesh, places = 'position', mounts?: Mounts) {
  const list = fitted.get(root) ?? []
  fitted.set(root, list)
  const fitting = { mesh: mesh as Mesh, places, mounts }
  list.push(fitting)
  mesh.onDisposeObservable.addOnce(() => list.splice(list.indexOf(fitting), 1))
}
// Do not saw through a valve or a wheel where it straddles an axial
// station. Its fixture follows the part holding the actual socket.
// Allocate the ownership table only if something ever breaks.
function attachments(f: Fitting, at: ArrayLike<number>, index: ArrayLike<number>) {
  const { mounts } = f
  const stride = f.mesh.getVertexBuffer(f.places)?.getSize() ?? 3
  const out: Triple = [0,0,0]
  if (mounts?.length && !f.ids) f.ids = new Uint8Array(index.length/3)
  return (i:number) => {
    const which = f.ids?.[i/3]
    if (which && mounts) return mounts[which-1]
    const a = index[i]*stride, b = index[i+1]*stride, c = index[i+2]*stride
    for (let j=0; j<3; j++) out[j] = (at[a+j]+at[b+j]+at[c+j])/3
    if (!mounts?.length) return out
    let best = Infinity, id = 0
    for (let j=0; j<mounts.length; j++) {
      const q = mounts[j]
      const d = (out[0]-q[0])**2+(out[1]-q[1])**2+(out[2]-q[2])**2
      if (d<best) { best = d; id = j }
    }
    f.ids![i/3] = id+1
    return mounts[id]
  }
}

/** Show only what is mounted where `held` is true. The number of triangles stays. */
export function strip(root: TransformNode, held: (at: readonly [number,number,number]) => boolean) {
  for (const f of fitted.get(root) ?? []) {
    const at = f.mesh.getVerticesData(f.places)
    const first = !f.index
    f.index ??= Uint32Array.from(f.mesh.getIndices() ?? [])
    if (!at) continue
    const index = f.index.slice()
    const socket = attachments(f,at,f.index)
    for (let t=0; t<index.length; t+=3)
      if (!held(socket(t))) index[t+1] = index[t+2] = index[t]
    if (!first) f.mesh.updateIndices(index)
    else {
      const count = f.mesh.subMeshes[0].indexCount
      f.mesh.setIndices(index, null, true)
      f.mesh.subMeshes[0].indexCount = count
    }
  }
}


/** Copy just the corners on a departing assembly, once. Valves and
 * wheels keep the last physical pose, including a compressed strut.
 * Dynamic exhaust is regenerated from the live outlet report instead. */
export function takeFittings(
  root: TransformNode,
  node: TransformNode,
  owns: (x: number, y: number, z: number) => boolean,
) {
  for (const f of fitted.get(root) ?? []) {
    const { mesh, places, index } = f
    if (places !== 'position') continue
    const at = mesh.getVerticesData(places)
    const all = index ?? mesh.getIndices()
    if (!at || !all) continue
    const chosen: number[] = []
    const keys = new Map<number, number>()
    const socket = attachments(f,at,all)
    for (let i=0; i<all.length; i+=3) {
      if (!owns(...socket(i))) continue
      for (let v=i; v<i+3; v++) {
        const k = all[v]
        let mapped = keys.get(k)
        if (mapped===undefined) keys.set(k, mapped=keys.size)
        chosen.push(mapped)
      }
    }
    if (!chosen.length) continue
    const shell = new Mesh(mesh.name + ' • released', node.getScene())
    for (const kind of mesh.getVerticesDataKinds()) {
      const src = mesh.getVerticesData(kind)!
      const width = mesh.getVertexBuffer(kind)!.getSize()
      const data = new Float32Array(keys.size*width)
      for (const [i,k] of keys) for (let j=0; j<width; j++) data[k*width+j] = src[i*width+j]
      shell.setVerticesData(kind,data,false,width)
    }
    shell.setIndices(chosen)
    shell.parent = node
    shell.material = mesh.material
    shell.isPickable = false
  }
}
