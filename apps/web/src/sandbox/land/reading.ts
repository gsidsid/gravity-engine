import { locate } from './detail.ts'
import { grain, soilBytes } from '../simulation/survey.ts'
import { smooth, triangle, wooded, woodland, type LandData } from './field.ts'

// What the ground is like at a place, for everything that grows there. The
// cells of a survey are up to a hundred metres wide away from its middle, so
// one vertex on a crest calls a whole meadow bare. The even grid under plants
// sees what is drawn, and is asked wherever it reaches.

/** Where a seat keeps the still water of a vertex and of the places beside it. */
const between = [3, 24, 25, 26]

/** Tree cover at the vertices of an even grid, made when first asked for. */
const stands = new WeakMap<object, Float32Array>()

export function reading(data: LandData) {
  const { axis, south = axis, vertices, biomes, soils, theme } = data,
    n = axis.length
  const seat = data.seat?.cover ? data.seat : undefined
  const side = seat ? Math.round(Math.sqrt(seat.heights.length)) : 0
  const share = woodland(data)
  let trees: Float32Array | undefined
  if (seat) {
    trees = stands.get(seat)
    if (!trees) stands.set(seat, (trees = new Float32Array(side * side).fill(-1)))
  }
  const [east, down] = data.at ?? [0, 0]
  const at = { k: 0, u: 0, v: 0, s: 0, t: 0 }
  const fine = { on: false, k: 0, u: 0, v: 0 }
  const byte = (channel: number) =>
    triangle(seat!.cover!, side, fine.k, fine.u, fine.v, channel, grain) / 255
  /** Still water is known at every half step, as the ground is drawn. */
  function still() {
    const u = 2 * fine.u,
      v = 2 * fine.v,
      i = Math.min(1, Math.floor(u)),
      j = Math.min(1, Math.floor(v)),
      x = u - i,
      z = v - j
    const at = (a: number, b: number) =>
      seat!.cover![grain * (fine.k + (a >> 1) + side * (b >> 1)) + between[(a & 1) + 2 * (b & 1)]]
    return x + z <= 1
      ? at(i, j) * (1 - x - z) + at(i + 1, j) * x + at(i, j + 1) * z
      : at(i + 1, j + 1) * (x + z - 1) + at(i, j + 1) * (1 - x) + at(i + 1, j) * (1 - z)
  }
  function treesAt(k: number) {
    const held = trees![k]
    if (held >= 0) return held
    const { heights, step, cover } = seat!
    const i = k % side,
      j = Math.floor(k / side)
    const a = Math.max(0, i - 1),
      b = Math.min(side - 1, i + 1),
      c = Math.max(0, j - 1),
      d = Math.min(side - 1, j + 1)
    const slope = Math.hypot(
      (heights[j * side + b] - heights[j * side + a]) / ((b - a) * step),
      (heights[d * side + i] - heights[c * side + i]) / ((d - c) * step),
    )
    const of = (channel: number) => cover![grain * k + channel] / 255
    const middle = (side - 1) / 2
    return (trees![k] = share(
      east + (i - middle) * step,
      down + (j - middle) * step,
      heights[k],
      1 / Math.sqrt(1 + slope * slope),
      of(0),
      of(1),
      wooded((c) => of(4 + c)),
    ))
  }
  const cover = (channel: number) =>
    !biomes ? 0 : fine.on ? byte(4 + channel) : triangle(biomes, n, at.k, at.u, at.v, channel, 8)
  const of = (list: Float32Array, channel: number) => triangle(list, n, at.k, at.u, at.v, channel)
  const soil = (channel: number) =>
    fine.on ? byte(12 + channel) : soils ? triangle(soils, n, at.k, at.u, at.v, channel, soilBytes) / 255 : 0
  const ebbed = () => fine.on && data.sea !== undefined && seat!.heights[fine.k] < data.sea + 1.6
  return {
    /** The place in the survey: cell, share of it, and in its own pictures. */
    at,
    /** False outside the survey, where the rim is read. */
    go(x: number, z: number) {
      const inside = x >= axis[0] && x < axis[n - 1] && z >= south[0] && z < south[n - 1]
      x = Math.min(axis[n - 1], Math.max(axis[0], x))
      z = Math.min(south[n - 1], Math.max(south[0], z))
      const i = locate(axis, x),
        j = locate(south, z)
      at.k = j * n + i
      at.u = (x - axis[i]) / (axis[i + 1] - axis[i])
      at.v = (z - south[j]) / (south[j + 1] - south[j])
      at.s = (i + at.u + 0.5) / n
      at.t = (j + at.v + 0.5) / n
      if (seat) {
        const u = (x - east) / seat.step + (side - 1) / 2,
          v = (z - down) / seat.step + (side - 1) / 2
        fine.on = u >= 0 && v >= 0 && u < side - 1 && v < side - 1
        if (fine.on) {
          const a = Math.floor(u),
            b = Math.floor(v)
          fine.k = b * side + a
          fine.u = u - a
          fine.v = v - b
        }
      }
      return inside
    },
    moist: () => (fine.on ? byte(0) : of(vertices, 1)),
    rock: () => (fine.on ? byte(1) : of(vertices, 2)),
    kelvin: () => (fine.on ? 200 + 127.5 * byte(2) : of(vertices, 3)),
    /** Meadow, forest, riparian, steppe, scrub, desert, snow, stone. */
    cover,
    /** Grey to rust red, dark to white, clay to gravel, bare ground to deep soil. */
    iron: () => soil(0),
    pale: () => soil(1),
    grain: () => soil(2),
    depth: () => soil(3),
    /** Dried clay, glacier ice and blown sand, each a share of the ground. */
    pan: () => soil(4),
    ice: () => soil(5),
    sand: () => soil(6),
    /** Depth of still water in metres, -0.5 where none is near. */
    pool: () => (fine.on && !ebbed() ? (2 * still()) / 255 - 0.5 : -0.5),
    /** Whether the tide comes here: what stands on its flats is salt water. */
    ebbed,
    /** Lava and cinders without soil, and warm ground with steam. */
    lava: () => soil(8),
    rough: () => soil(9),
    ash: () => soil(10),
    heat: () => soil(11),
    /** Share where nothing can root: ice, new lava, sand that the wind moves, and clay that
     * salt and drying seal. */
    laid: () => Math.max(soil(5), 0.95 * soil(8), smooth(soil(4) / 0.3), 0.9 * smooth((soil(6) - 0.3) / 0.4)),
    /** Mean of the whole year in kelvin. `kelvin` is that of a summer day. */
    yearly: () => 200 + 127.5 * soil(7),
    /** Share under trees, for which `climate` of `grid` is asked beyond the even grid. */
    trees(climate: Float32Array) {
      if (!fine.on || (theme === 'ice' && !biomes)) return of(climate, 3)
      const { k, u, v } = fine
      return u + v <= 1
        ? treesAt(k) * (1 - u - v) + treesAt(k + 1) * u + treesAt(k + side) * v
        : treesAt(k + side + 1) * (u + v - 1) + treesAt(k + side) * (1 - u) + treesAt(k + 1) * (1 - v)
    },
  }
}
