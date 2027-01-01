// Everything on a site that gives light, as one list in real units. Lamps and
// windows are found in the geometry that is already there, so a new building
// brings its own light and nothing is placed by hand.

import type { Slices } from '../view/slices'

/** Numbers per source: place (3), candela, colour (3), radius (m), axis (3)
 * and beat. The colour has a luminance of one. The length of the axis is the
 * share of the light that leaves around that direction, the rest leaves evenly
 * on all sides. A negative radius tags a marker on the curved chart.
 * Its magnitude is the physical radius, as for rigid sources. */
export const EMBER = 12

/** Luminance of a painted glow, cd/m². A lit room seen through its window has
 * about 400, a lamp panel about 30 000. */
export const luminanceOf = (glow: number) => 400 * Math.pow(Math.max(0, glow) / 0.25, 1.44)

/** A marker lamp by the size it is drawn with: a kerb light has a few hundred
 * candela, a runway edge light a few thousand, a mast floodlight 30 000. */
export const candelaOf = (size: number) => 40 * Math.pow(size, 4.2)

const lum = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b

type Patch = { x: number; y: number; z: number; nx: number; ny: number; nz: number; area: number; flux: number; r: number; g: number; b: number }

/** Gathers glowing triangles into a few sources per face. */
export class Kindling {
  private readonly cells = new Map<string, Patch>()
  private readonly pitch: number
  constructor(pitch = 9) {
    this.pitch = pitch
  }

  /** Corners in metres, colour in display values, luminance in cd/m². */
  add(p: ArrayLike<number>, a: number, b: number, c: number, color: readonly [number, number, number], luminance: number) {
    if (!(luminance > 0)) return
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2]
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    const size = Math.hypot(nx, ny, nz)
    if (!(size > 1e-8)) return
    // A long wall is split, so that its light does not shrink to one point.
    const reach = Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz))
    const parts = Math.min(8, Math.max(1, Math.round(reach / this.pitch)))
    const r = Math.pow(color[0], 2.2), g = Math.pow(color[1], 2.2), bl = Math.pow(color[2], 2.2)
    const k = 1 / Math.max(1e-3, lum(r, g, bl))
    const w = Math.max(Math.abs(nx), Math.abs(ny), Math.abs(nz)) === Math.abs(nx) ? (nx > 0 ? 'e' : 'w') : Math.abs(ny) >= Math.abs(nz) ? (ny > 0 ? 'u' : 'd') : nz > 0 ? 's' : 'n'
    const count = (parts * (parts + 1)) / 2,
      area = (size * 0.5) / count
    for (let i = 0; i < parts; i++)
      for (let j = 0; j < parts - i; j++) {
        const s = (i + 1 / 3) / parts, t = (j + 1 / 3) / parts
        const x = p[a] + ux * s + vx * t, y = p[a + 1] + uy * s + vy * t, z = p[a + 2] + uz * s + vz * t
        const key = w + Math.floor(x / this.pitch) + ',' + Math.floor(y / this.pitch) + ',' + Math.floor(z / this.pitch)
        let cell = this.cells.get(key)
        if (!cell) this.cells.set(key, (cell = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, area: 0, flux: 0, r: 0, g: 0, b: 0 }))
        const f = area * luminance
        cell.x += x * f; cell.y += y * f; cell.z += z * f
        cell.nx += (nx / size) * f; cell.ny += (ny / size) * f; cell.nz += (nz / size) * f
        cell.r += r * k * f; cell.g += g * k * f; cell.b += bl * k * f
        cell.area += area
        cell.flux += f
      }
  }
  take(): Float32Array {
    const out = new Float32Array(this.cells.size * EMBER)
    let k = 0
    for (const c of this.cells.values()) {
      const f = 1 / c.flux
      out.set([c.x * f, c.y * f, c.z * f, c.flux, c.r * f, c.g * f, c.b * f, Math.sqrt(c.area / Math.PI), c.nx * f, c.ny * f, c.nz * f, 0], k)
      k += EMBER
    }
    this.cells.clear()
    return out
  }
}

/** Copies of `from` under a column-major placement, added to `to`.
 * Local surveys can limit the result to a sphere in destination space. */
export function placeEmbers(from: Float32Array, m: ArrayLike<number>, o: number, to: number[],
  within?: { eye: { x: number, y: number, z: number }, radius2: number }) {
  // Panels grow with the placement, so their light does too.
  const grow = Math.cbrt(Math.abs(
    m[o] * (m[o + 5] * m[o + 10] - m[o + 6] * m[o + 9]) -
    m[o + 4] * (m[o + 1] * m[o + 10] - m[o + 2] * m[o + 9]) +
    m[o + 8] * (m[o + 1] * m[o + 6] - m[o + 2] * m[o + 5])))
  if (!(grow > 1e-6)) return
  for (let i = 0; i < from.length; i += EMBER) {
    const x = from[i], y = from[i + 1], z = from[i + 2]
    const px = m[o] * x + m[o + 4] * y + m[o + 8] * z + m[o + 12]
    const py = m[o + 1] * x + m[o + 5] * y + m[o + 9] * z + m[o + 13]
    const pz = m[o + 2] * x + m[o + 6] * y + m[o + 10] * z + m[o + 14]
    // Most nearby street footprints lie well below a flying observer.
    // Reject each actual fitting before normalising its beam or packing it.
    if (within) {
      const dx = px - within.eye.x, dy = py - within.eye.y, dz = pz - within.eye.z
      if (dx * dx + dy * dy + dz * dz > within.radius2) continue
    }
    const a = from[i + 8], b = from[i + 9], c = from[i + 10]
    let nx = m[o] * a + m[o + 4] * b + m[o + 8] * c,
      ny = m[o + 1] * a + m[o + 5] * b + m[o + 9] * c,
      nz = m[o + 2] * a + m[o + 6] * b + m[o + 10] * c
    const share = Math.hypot(a, b, c), long = Math.hypot(nx, ny, nz) || 1
    nx *= share / long; ny *= share / long; nz *= share / long
    to.push(
      px, py, pz,
      from[i + 3] * grow * grow, from[i + 4], from[i + 5], from[i + 6], from[i + 7] * grow, nx, ny, nz, from[i + 11],
    )
  }
}

type Node = { ember: Float32Array; reach: number; kids?: Node[]; nodes?: number }

/** Sources grouped by place. From afar a group is drawn as one source with
 * the same total light, so a whole district costs a handful of halos. */
export class Hearth {
  private readonly rows: Float32Array
  private readonly reach: Float64Array
  private readonly next: Uint32Array
  private readonly separate: boolean
  readonly size: number
  private constructor(size: number, count: number, separate: boolean) {
    this.size = size
    this.separate = separate
    this.rows = new Float32Array(count * EMBER)
    this.reach = new Float64Array(count)
    this.next = new Uint32Array(count)
  }
  /** Group all sources in `list`, in many short pieces. */
  static *from(list: ArrayLike<number>): Slices<Hearth> {
    const size = Math.floor(list.length / EMBER)
    const all = Float32Array.from(list)
    // Keep curved and rigid emitters on separate branches. Otherwise a
    // distant group would borrow its neighbour's projection as it merges.
    const rigid: number[] = [], chart: number[] = []
    for (let i = 0; i < size; i++) {
      if (!(all[i * EMBER + 3] > 0)) continue
      if (all[i * EMBER + 7] < 0) chart.push(i)
      else rigid.push(i)
    }
    yield
    const split = chart.length ? rigid.length : 0
    const ids = split ? rigid.concat(chart) : chart.length ? chart : rigid
    const count = ids.length ? 2 * ids.length - 1 : 0
    const hearth = new Hearth(size, count, !!split)
    if (!count) return hearth
    // Pack once in draw order, right child first. Each accepted group
    // jumps over its entire subtree. The temporary survey can be released
    // before a moving eye starts revisiting thousands of emitters.
    const stack = [yield* Hearth.grow(all, ids, split)]
    for (let i = 0; i < count; i++) {
      const node = stack.pop()!
      hearth.rows.set(node.ember, i * EMBER)
      hearth.reach[i] = node.reach
      hearth.next[i] = i + (node.nodes ?? 1)
      if (node.kids) stack.push(node.kids[0], node.kids[1])
      if ((i & 2047) === 2047) yield
    }
    return hearth
  }
  private static *grow(all: Float32Array, ids: number[], split = 0): Slices<Node> {
    if (ids.length === 1) return { ember: all.subarray(ids[0] * EMBER, ids[0] * EMBER + EMBER), reach: 0 }
    const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity]
    for (const i of ids)
      for (let j = 0; j < 3; j++) {
        low[j] = Math.min(low[j], all[i * EMBER + j])
        high[j] = Math.max(high[j], all[i * EMBER + j])
      }
    const span = high.map((v, j) => v - low[j]), axis = span.indexOf(Math.max(...span))
    if (!split) ids.sort((a, b) => all[a * EMBER + axis] - all[b * EMBER + axis])
    const half = split || (ids.length >> 1)
    if (ids.length > 64) yield
    const kids = [yield* Hearth.grow(all, ids.slice(0, half)), yield* Hearth.grow(all, ids.slice(half))]
    const e = new Float32Array(EMBER)
    let total = 0
    for (const { ember: k } of kids) {
      const w = k[3]
      total += w
      for (const j of [0, 1, 2, 4, 5, 6, 8, 9, 10]) e[j] += k[j] * w
    }
    for (const j of [0, 1, 2, 4, 5, 6, 8, 9, 10]) e[j] /= total
    e[3] = total
    e[7] = Math.hypot(kids[0].ember[7], kids[1].ember[7])
    if (kids[0].ember[7] < 0 && kids[1].ember[7] < 0) e[7] = -e[7]
    // Lamps that blink out of step are steady as a group.
    e[11] = kids[0].ember[11] === kids[1].ember[11] ? kids[0].ember[11] : 0
    return { ember: e, reach: Math.hypot(...span) * 0.5, kids, nodes: 2 * ids.length - 1 }
  }

  // The halo and lamp tables have different capacities. A changing eye
  // usually needs the same grouping level as the preceding update.
  private readonly levels = new WeakMap<Float32Array, number>()

  /** Write the sources to draw from `eye` to `out`, at most `limit`. `fine` is
   * the angle in radians below which a group counts as one source. */
  pick(eye: readonly [number, number, number], fine: number, out: Float32Array, limit: number): number {
    const { rows, reach, next } = this
    if (!next.length || limit < 1) return 0
    // Every split adds one source. Keep the curved and rigid roots
    // separate if both fit, exactly as in the original survey.
    const first = this.separate && limit >= 2 ? 1 : 0
    const select = (angle: number, write: boolean) => {
      let needed = 1 + first, n = 0
      for (let i = first; i < next.length;) {
        const r = reach[i], offset = i * EMBER
        if (r > angle && next[i] !== i + 1) {
          const x = rows[offset] - eye[0], y = rows[offset + 1] - eye[1], z = rows[offset + 2] - eye[2]
          if (r > angle * Math.max(1, Math.sqrt(x*x + y*y + z*z) - r)) {
            if (++needed > limit) return -1
            i++
            continue
          }
        }
        if (write) for (let j = 0; j < EMBER; j++) out[n * EMBER + j] = rows[offset + j]
        n++
        i = next[i]
      }
      return n
    }
    let level = this.levels.get(out) ?? 0
    const angles = [fine]
    while (angles.length <= level) angles.push(angles[angles.length - 1] * 1.6)
    // Counts are monotone. Always check finer levels after a retreat.
    while (level > 0 && select(angles[level - 1], false) >= 0) level--
    for (;;) {
      const n = select(angles[level], true)
      if (n >= 0) {
        this.levels.set(out, level)
        return n
      }
      angles[level + 1] = angles[level] * 1.6
      ++level
    }
  }
}
