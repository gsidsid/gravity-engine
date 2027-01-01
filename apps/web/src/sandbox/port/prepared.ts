import { terminals } from '../citykit/effluent/ports.ts'
import { cross, dot, sub } from '../vessel/geometry'
import { shellBuffers } from '../vessel/buffers'
import { orderFittings } from '../visibility/islands'
import type { Fixtures } from '../urban/fixtures'
import type { facesOf } from '../light/rooms'
import type { Built } from '../view/slices'
import type { Works } from './kit'

export type Prepared = Built<typeof prepareWorks> & {
  fixtures?: Fixtures
  glazing?: ReturnType<typeof facesOf>
  /** Local minima followed by maxima, measured on the uploaded positions. */
  localBounds?: readonly [number, number, number, number, number, number]
}

/** Finish every physical and optical attribute before touching a scene.
 * A terminal assembly worker can hand these exact buffers to the renderer. */
export function* prepareWorks(works: Works, pavement = false, transferable = false) {
  const vents = terminals(works.g.pos, works.g.idx)
  const { divisor, center } = works.fit()
  const p = works.g.pos
  // Restore metric positions directly from the doubles used for the bake.
  // A yield after creating the mesh would expose its unfinished buffers.
  const local = new Float32Array(p.length)
  for (let i = 0; i < p.length; i++) local[i] = p[i] * divisor + center[i % 3]
  const data = yield* shellBuffers(works.g, 'plain', local)
  yield
  const { uv: tags, color: paint, uv2: secondary } = data
  if (works.uniforms.length || works.smallEquipment) {
    if (works.smallEquipment)
      for (let i = 0; i < tags.length; i += 2)
        if (tags[i] < 0) {
          tags[i] = 0.09
          tags[i + 1] = -1.8
        }
    works.smallEquipment = false
    for (const [start, end, group, u] of works.uniforms)
      for (let i = start; i < end; i++) {
        tags[i * 2] = u
        tags[i * 2 + 1] = group
      }
    works.uniforms.length = 0
  }
  let panel: Float32Array | undefined
  let optical = 0
  let rigid = true
  for (let i = 0; i < paint.length; i += 4) {
    // The terminal vertex shader can move articulated crew beyond this
    // model's box. Check the final tag here, before transferring the mesh.
    const tag = tags[i / 2 + 1]
    if (tag < -1.87 && tag > -3.45) rigid = false
    const q = (i / 4) * 3
    const x = local[q],
      y = local[q + 1],
      z = local[q + 2]
    const light =
      (0.56 + 0.44 * paint[i + 3]) * (pavement ? 1 : 0.78 + 0.22 * Math.min(1, Math.max(0, y / 4.77)))
    for (let j = 0; j < 3; j++) paint[i + j] *= light
    paint[i + 3] = 1
    const stock = secondary[i / 2 + 1]
    if (stock === 75) {
      optical++
      paint[i + 3] = 0.32
    }
    if (stock >= 64) {
      panel ??= new Float32Array(paint.length)
      panel[i + 2] = stock
      panel[i + 3] = secondary[i / 2]
    }
    const horizontal = Math.abs(works.g.norm[q + 1]) > 0.61
    secondary[i / 2] = (horizontal ? x : x * 0.849 + z * 0.749) / 17.3
    secondary[i / 2 + 1] = (horizontal ? z : y) / 18.41
  }
  if (works.faces.length && !pavement) {
    panel ??= new Float32Array(paint.length)
    for (const { at, id, p, normal } of works.faces) {
      const side = dot(cross(sub(p[1], p[0]), sub(p[0], p[3])), normal) < 0 ? -1 : 1
      const w = Math.hypot(...sub(p[1], p[0])),
        h = Math.hypot(...sub(p[0], p[3]))
      for (let j = 0; j < 4; j++) {
        const i = 4 * (at + j)
        panel[i] = w
        panel[i + 1] = h
        panel[i + 2] = id
        panel[i + 3] = side * (1 + (at % 613))
      }
    }
  }
  if (works.heated) {
    // A negative width is reserved for heated walking faces. Keep UVs
    // and stock/roughness intact, and leave measured elevations alone.
    panel ??= new Float32Array(paint.length)
    for (const [first, end] of works.heated)
      for (let v = first; v < end; v++)
        if (works.g.norm[3 * v + 1] > 0.7 && panel[4 * v] === 0) panel[4 * v] = -1
  }
  if (optical && optical * 4 !== paint.length) throw Error('Glazing must have its own draw order')
  if (panel) works.chartStock?.(local, panel, paint)
  const parts = works.fittings && !optical
    ? orderFittings(data.position.length / 3, data.indices, works.fittings)
    : undefined
  const indices = parts?.ordered ?? (!transferable ? data.indices :
    data.position.length <= 65535 * 3 ? Uint16Array.from(data.indices) : Uint32Array.from(data.indices))
  // Keep lamps and the elevation survey, release large authoring arrays.
  works.clear()
  return {
    data: { ...data, indices }, optical, panel, relief: works.relief, lamps: works.lamps, pavement, rigid, ...vents,
    ...(parts && { bands: parts.bands }),
  }
}
