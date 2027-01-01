import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Triple } from '../simulation/schema'

// Equipment that other modules bolt to the hull, such as nozzles and legs. Each
// kind is one mesh for the whole ship, so what sat on a lost part is folded away.

type Mounts = readonly (readonly [number,number,number])[]
type Fitting = {
  mesh: Mesh
  places: string
  index?: Uint32Array
  mounts?: Mounts
  ids?: Uint8Array
  kept?: boolean[]
}
const fitted = new WeakMap<TransformNode, Fitting[]>()

/** `places` names the vertices that say where a triangle is mounted. */
export function mount(root: TransformNode, mesh: AbstractMesh, places = 'position', mounts?: Mounts) {
  const list = fitted.get(root) ?? []
  fitted.set(root, list)
  const fitting = { mesh: mesh as Mesh, places, mounts }
  list.push(fitting)
  mesh.onDisposeObservable.addOnce(() => list.splice(list.indexOf(fitting), 1))
}

// A valve or a wheel can straddle a hull station. It goes with its
// socket. Only compute triangle ownership on an actual break of this
// batch, then keep one byte per triangle for subsequent separations.
function selected(f: Fitting, index: ArrayLike<number>, sockets: boolean[] | undefined,
                  loose: (p: Triple) => boolean) {
  const mounts = f.mounts
  if (sockets && mounts) {
    if (!f.ids) {
      const at = f.mesh.getVerticesData(f.places)!
      const ids = f.ids = new Uint8Array(index.length/3)
      for (let t=0; t<index.length; t+=3) {
        const a = index[t]*3, b = index[t+1]*3, c = index[t+2]*3
        const x = (at[a]+at[b]+at[c])/3
        const y = (at[a+1]+at[b+1]+at[c+1])/3
        const z = (at[a+2]+at[b+2]+at[c+2])/3
        let best = Infinity, id = 0
        for (let j=0; j<mounts.length; j++) {
          const q = mounts[j]
          const d = (x-q[0])**2+(y-q[1])**2+(z-q[2])**2
          if (d<best) { best = d; id = j }
        }
        ids[t/3] = id
      }
    }
    const ids = f.ids
    return (i:number) => sockets[ids[i/3]]
  }
  const at = f.mesh.getVerticesData(f.places)!
  const stride = f.mesh.getVertexBuffer(f.places)?.getSize() ?? 3
  const out: Triple = [0,0,0]
  return (i:number) => {
    const a = index[i]*stride, b = index[i+1]*stride, c = index[i+2]*stride
    for (let j=0; j<3; j++) out[j] = (at[a+j]+at[b+j]+at[c+j])/3
    return loose(out)
  }
}

/** Show only what is mounted where `held` is true. The number of triangles stays. */
export function strip(root: TransformNode, held: (at: readonly [number,number,number]) => boolean) {
  for (const f of fitted.get(root) ?? []) {
    const keep = f.mounts?.map(held)
    if (keep?.every((value,i) => value === (f.kept?.[i] ?? true))) continue
    f.kept = keep
    const first = !f.index
    f.index ??= Uint32Array.from(f.mesh.getIndices() ?? [])
    const index = f.index.slice()
    const visible = selected(f,f.index,keep,held)
    for (let t=0; t<index.length; t+=3)
      if (!visible(t)) index[t+1] = index[t+2] = index[t]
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
    const sockets = f.mounts?.map(p => owns(...p))
    if (sockets && !sockets.some(Boolean)) continue
    const all = index ?? mesh.getIndices()
    if (!all) continue
    const include = selected(f,all,sockets,p => owns(...p))
    // A direct remap avoids a hash lookup for every index of a truck.
    const chosen = new Uint32Array(all.length)
    const keys = new Uint32Array(mesh.getTotalVertices())
    let corners = 0, vertices = 0
    for (let i=0; i<all.length; i+=3) {
      if (!include(i)) continue
      for (let v=i; v<i+3; v++) {
        keys[all[v]] = 1
        chosen[corners++] = all[v]
      }
    }
    if (!corners) continue
    // Truck hardware is constructed joint by joint. Copy contiguous
    // sections in bulk, preserving the exact local order and pose.
    const runs: number[] = []
    for (let i=0; i<keys.length;) {
      if (!keys[i]) { i++; continue }
      runs.push(i,vertices)
      while (keys[i]) keys[i++] = vertices++
      runs.push(i)
    }
    for (let i=0; i<corners; i++) chosen[i] = keys[chosen[i]]
    const shell = new Mesh(mesh.name + ' • released', node.getScene())
    for (const kind of mesh.getVerticesDataKinds()) {
      const src = mesh.getVerticesData(kind)!
      const width = mesh.getVertexBuffer(kind)!.getSize()
      const data = new Float32Array(vertices*width)
      for (let j=0; j<runs.length; j+=3) {
        const lo = runs[j]*width, to = runs[j+1]*width, hi = runs[j+2]*width
        data.set(Array.isArray(src) ? src.slice(lo,hi) : src.subarray(lo,hi),to)
      }
      shell.setVerticesData(kind,data,false,width)
    }
    shell.setIndices(chosen.slice(0,corners))
    shell.parent = node
    shell.material = mesh.material
    shell.isPickable = false
  }
}
