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
  const index = mesh.getIndices()!
  const form = lump(metres, mesh.getVerticesData('normal')!, index, cell)
  const paint = seen(metres, index, form.place, mesh.getVerticesData('color'), cell)
  const far = new Mesh(mesh.name + ' • far', mesh.getScene())
  far.setVerticesData('position', gather(place, 3, form.place))
  for (const [kind, size] of kinds) {
    const data = mesh.getVerticesData(kind)
    if (data)
      far.setVerticesData(
        kind,
        gather(data, size, kind === 'normal' ? form.source : paint),
        false,
        size,
      )
  }
  far.setIndices(form.index)
  far.parent = mesh.parent
  far.material = mesh.material
  far.isPickable = false
  far.metadata = mesh.metadata
  return far
}

/** The paint that an eye in front of each new triangle would mostly see. The
 * largest triangle nearby may as well be the floor inside. */
function seen(
  at: Float32Array,
  index: ArrayLike<number>,
  place: Uint32Array,
  colour: ArrayLike<number> | null,
  cell: number,
) {
  const side = (a: number, b: number, c: number) => {
    const [ux, uy, uz, vx, vy, vz] = [
      at[b] - at[a],
      at[b + 1] - at[a + 1],
      at[b + 2] - at[a + 2],
      at[c] - at[a],
      at[c + 1] - at[a + 1],
      at[c + 2] - at[a + 2],
    ]
    return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx].concat(
      [0, 1, 2].map((k) => (at[a + k] + at[b + k] + at[c + k]) / 3),
    )
  }
  const count = index.length / 3,
    old = new Float32Array(count * 6),
    key = Array.from({ length: count }, (_, t) =>
      colour ? [0, 1, 2].map((k) => Math.round(colour[index[t * 3] * 4 + k] * 32)).join() : '',
    )
  for (let t = 0; t < count; t++)
    old.set(side(index[t * 3] * 3, index[t * 3 + 1] * 3, index[t * 3 + 2] * 3), t * 6)
  const paint = new Uint32Array(place.length)
  for (let i = 0; i < place.length; i += 3) {
    const [x, y, z, a, b, c] = side(place[i] * 3, place[i + 1] * 3, place[i + 2] * 3)
    const size = Math.hypot(x, y, z)
    const share = new Map<string, { sum: number; most: number; t: number }>()
    for (let t = 0; t < count; t++) {
      const k = t * 6
      const facing = (old[k] * x + old[k + 1] * y + old[k + 2] * z) / size
      if (facing <= 0) continue
      const [u, v, w] = [old[k + 3] - a, old[k + 4] - b, old[k + 5] - c]
      // Triangles are wound so that this product points inwards.
      const out = -(u * x + v * y + w * z) / size
      // A roof over a floor is another surface.
      if (out > cell) continue
      const aside = u * u + v * v + w * w - out * out
      // What lies further out hides the rest.
      const weight = facing * Math.exp(-aside / (cell * cell + facing) + (4 * out) / cell)
      const one = share.get(key[t]) ?? { sum: 0, most: 0, t }
      one.sum += weight
      if (weight > one.most) [one.most, one.t] = [weight, t]
      share.set(key[t], one)
    }
    const best = [...share.values()].reduce((p, q) => (q.sum > p.sum ? q : p), {
      sum: 0,
      most: 0,
      t: 0,
    })
    for (let k = 0; k < 3; k++) paint[i + k] = index[best.t * 3 + k]
  }
  return paint
}
