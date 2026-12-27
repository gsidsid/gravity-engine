import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { gather, lump } from '../light/coarse'

// What a whole object of the yards becomes when it covers few pixels. A dozen
// boxes keep its outline and its paint.

const kinds = [
  ['normal', 3],
  ['color', 4],
  ['uv', 2],
  ['uv2', 2],
  ['wallSpan', 3],
  ['wallAt', 2],
] as const

/** A copy with cells of `cell` metres. `scale` turns the units of the mesh into
 * metres, along each axis, as its instances do. */
export function distant(mesh: Mesh, scale: readonly number[], cell: number) {
  const place = mesh.getVerticesData('position')!
  const metres = Float32Array.from(place, (v, i) => v * scale[i % 3])
  const form = lump(metres, mesh.getVerticesData('normal')!, mesh.getIndices()!, cell)
  const far = new Mesh(mesh.name + ' • far', mesh.getScene())
  far.setVerticesData('position', gather(place, 3, form.place))
  for (const [kind, size] of kinds) {
    const data = mesh.getVerticesData(kind)
    if (data) far.setVerticesData(kind, gather(data, size, form.source), false, size)
  }
  far.setIndices(form.index)
  far.parent = mesh.parent
  far.material = mesh.material
  far.isPickable = false
  far.metadata = mesh.metadata
  return far
}
