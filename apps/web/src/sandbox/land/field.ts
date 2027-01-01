import { groves } from './groves.ts'
import { soilBytes } from '../simulation/survey.ts'
import { between, sameChart } from '../simulation/stations.ts'
import type { Place } from '../simulation/worlds.ts'
import { routes } from '../districts/routes.ts'
import type { District, Road } from '../simulation/sites'

/** The simulation owns all positions and the NE–SW diagonal of every cell.
 * Channels are elevation (metres), moisture, stone fraction, temperature (K). */
export type LandData = {
  theme: 'alpine' | 'dune' | 'ice' | 'marsh' | 'meadow' | 'badlands'
  seed: number
  /** Reserve the graded spaceport footprint. Wilderness has no paving. */
  port?: boolean
  districts?: readonly District[]
  /** A port on another chart that this land reaches. */
  town?: Omit<LandData, 'axis' | 'vertices'>
  /** Laid by the simulation, on ground that is built for them. */
  roads?: readonly Road[]
  /** East of every column of the survey, in site metres. */
  axis: Float64Array
  /** South of every row. The same as `axis` for a survey around the site. */
  south?: Float64Array
  vertices: Float32Array
  /** Optional 8-channel meadow, forest, riparian, steppe, scrub, desert, snow, stone weights. */
  biomes?: Float32Array
  /** Bytes of `earth`, `state` and `burnt`, as in a tile. */
  soils?: Uint8Array
  /** Wind that shapes sand and snow here, east and south, m/s. */
  wind?: [number, number]
  /** On the globe the theme is only a look, and says nothing about the land. */
  globe?: true
  /** How far into its summer the land is, 1 to -1. Left out in the middle of it. */
  summer?: number
  /** Season at the north pole, shared by every station on this date. */
  northSummer?: number
  /** Mean level of open water, where some of it lies in this survey. */
  sea?: number
  /** Station of the chart that all of this is measured on. */
  place?: Place
  /** Middle of the survey, east and south. The site itself where it is left out. */
  at?: readonly [number, number]
  /** Heights, and what `reading.ts` tells of the ground, every `step` metres in a square around that middle, in rows. */
  seat?: { step: number; heights: Float32Array; cover?: Uint8Array }
}

/** Height above the water up to which bare sand is a beach and not a dune. */
const strandTop = 9
/** Share of a place that waves keep bare: their reach on any shore, and the
 * sand of a beach above it. A survey with wide cells sees little of a narrow
 * beach, so a small share of desert already counts. */
export function beach(data: LandData, h: number, desert: number) {
  if (data.sea === undefined || (data.theme === 'marsh' && !data.globe)) return 0
  const above = h - data.sea
  return Math.max(
    1 - smooth((above - 0.9) / 0.9),
    smooth((desert - 0.04) / 0.25) * (1 - smooth((above - strandTop) / 4)),
  )
}

/** Height of the ground as drawn. The survey axis widens away from the site,
 * so whatever stands on the ground asks the even grid where there is one. */
export function elevation(data: LandData, x: number, z: number) {
  const { seat, axis, south = axis, vertices } = data
  if (seat) {
    const [east, down] = data.at ?? [0, 0]
    const n = Math.round(Math.sqrt(seat.heights.length))
    const u = (x - east) / seat.step + (n - 1) / 2,
      v = (z - down) / seat.step + (n - 1) / 2
    if (u >= 0 && v >= 0 && u < n - 1 && v < n - 1) {
      const i = Math.floor(u),
        j = Math.floor(v)
      return triangle(seat.heights, n, j * n + i, u - i, v - j, 0, 1)
    }
  }
  const find = (axis: Float64Array, x: number) => {
    let a = 0,
      b = axis.length - 1
    while (b - a > 1) {
      const c = (a + b) >> 1
      if (axis[c] <= x) a = c
      else b = c
    }
    return a
  }
  const i = find(axis, x),
    j = find(south, z)
  return triangle(
    vertices,
    axis.length,
    j * axis.length + i,
    clamp((x - axis[i]) / (axis[i + 1] - axis[i])),
    clamp((z - south[j]) / (south[j + 1] - south[j])),
    0,
  )
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const clamp = (x: number) => Math.min(1, Math.max(0, x))
/** 0 on a crest to 1 in a hollow, by the ground some steps around. Rain runs
 * there, and wind leaves seed and fine soil. */
export function hollow(data: LandData, x: number, z: number, reach = 11) {
  const around =
    elevation(data, x + reach, z) +
    elevation(data, x - reach, z) +
    elevation(data, x, z + reach) +
    elevation(data, x, z - reach)
  return smooth((around / 4 - elevation(data, x, z)) / (0.09 * reach) + 0.3)
}
/** Whether anything can live here: somewhere the ground is free of ice for a while. */
export function alive({ vertices, biomes, theme }: LandData) {
  if (!biomes) return theme !== 'ice'
  for (let k = 0; 4 * k < vertices.length; k++)
    if (vertices[4 * k + 3] > 252 && biomes[8 * k + 6] < 0.95) return true
  return false
}
/** Share of a place that is bare rock, as `ground.ts` draws it: steep faces,
 * and crests a little sooner. Grass holds on
 * between ledges for a while, so it comes slowly. `stony` is the survey's own share of rock. */
export function barren(data: LandData, x: number, z: number, stony = 0) {
  const reach = 2.5
  const slope =
    Math.hypot(
      elevation(data, x + reach, z) - elevation(data, x - reach, z),
      elevation(data, x, z + reach) - elevation(data, x, z - reach),
    ) /
    (2 * reach)
  const grade = 1 - 1 / Math.sqrt(1 + slope * slope)
  if (grade < 0.05) return 0
  const crest = 1 - smooth(hollow(data, x, z) / 0.2)
  return Math.max(
    smooth((grade + 0.05 * crest - 0.14) / 0.19),
    smooth((stony - 0.4) / 0.4) * smooth((grade - 0.05) / 0.1),
  )
}
/** Where rain that falls around a place gathers: 0 on open ground, 1 in the bed
 * of a dry stream or at the foot of a slope, by the ground 20 and 60 m around. */
export function wash(data: LandData, x: number, z: number) {
  const low = (reach: number) =>
    ((elevation(data, x + reach, z) +
      elevation(data, x - reach, z) +
      elevation(data, x, z + reach) +
      elevation(data, x, z - reach)) /
      4 -
      elevation(data, x, z)) /
    reach
  return smooth((low(60) - 0.02) / 0.09) * smooth((low(20) - 0.01) / 0.07)
}
/** Whether the survey of a small world is dry country. On the globe only the
 * place itself can say, by its water. */
export const parched = ({ theme, globe }: Pick<LandData, 'theme' | 'globe'>, moist: number) =>
  globe ? thirst(moist) > 0.5 : theme === 'dune' || theme === 'badlands'
/** Whether woods have a floor of ferns, seedlings and litter. */
export const floored = ({ theme, globe }: Pick<LandData, 'theme' | 'globe'>) =>
  !!globe || theme === 'alpine' || theme === 'meadow'
/** Seed of what is sown in the metres of one landing site. Every site of a globe
 * shares the seed of the globe, and would else have the same plants. */
export const sowing = ({ seed, place }: Pick<LandData, 'seed' | 'place'>) =>
  place
    ? (seed ^ Math.imul(place[0] | 0, 0x2f0b4c47) ^ Math.imul(place[1] | 0, 0x5bd1e995)) >>> 0
    : seed

/** Where neither cold nor drought ever stops growth, 1. Such woods have no
 * gaps for long, and every height below the crowns is filled. */
export const lush = (kelvin: number, moist: number) =>
  smooth((kelvin - 290) / 8) * smooth((moist - 0.55) / 0.3)

/** The same for woods on the banks of a swamp, which never dry out, so they are
 * as thick in any warm summer. `pool` is the depth of water, below 0 on a bank. */
export const crowded = (kelvin: number, moist: number, pool: number) =>
  Math.max(lush(kelvin, moist), 0.85 * smooth((kelvin - 280) / 7) * smooth((pool + 0.5) / 0.03))

/** Share of what could grow here that does. A desert is bare, but for a rare
 * plant that lives on dew, and for places where the little rain runs together.
 * `laid` is the share of ground that no root holds on to, as `reading.ts` tells it. */
export function sown(data: LandData, x: number, z: number, desert: number, moist: number, laid = 0) {
  if (desert <= 0) return 1 - laid
  const held = (1 - laid) * (0.012 + 0.4 * smooth((moist - 0.05) / 0.15) * wash(data, x, z))
  // Dry steppe already thins out long before it is a desert.
  return mix(1 - laid, held, smooth((desert - 0.15) / 0.6))
}
/** How far short of water a place is: 0 where rain is plenty, 1 in a desert. */
export const thirst = (moist: number) => 1 - smooth((moist - 0.1) / 0.24)

export function smooth(x: number) {
  const t = clamp(x)
  return t * t * (3 - 2 * t)
}

export function random(seed: number) {
  let value = ((seed >>> 0) % 2147483646) + 1
  return () => {
    // The Park–Miller product is an exact integer below 2^46. Modulo
    // 2^31−1 its high bits add to its low 31 bits, with at most one
    // subtraction. Keep the original division to preserve every sample.
    const product = value * 16807
    value = (product & 0x7fff_ffff) + Math.floor(product / 0x8000_0000)
    if (value >= 2147483647) value -= 2147483647
    return value / 2147483647
  }
}

// A tiny periodic lattice feeds both the tree-line mask and the packed
// relief maps. World-space sampling keeps clearings stable across camera cuts.
export function lattice(seed: number) {
  const rng = random(seed)
  const pixels = Float32Array.from({ length: 256 * 256 }, rng)
  return (x: number, z: number, period = 256) => {
    const i = Math.floor(x),
      j = Math.floor(z),
      u = smooth(x - i),
      v = smooth(z - j)
    const a = i & (period - 1),
      b = (i + 1) & (period - 1),
      c = (j & (period - 1)) * 256,
      d = ((j + 1) & (period - 1)) * 256
    return (
      (1 - v) * (pixels[c + a] + u * (pixels[c + b] - pixels[c + a])) +
      v * (pixels[d + a] + u * (pixels[d + b] - pixels[d + a]))
    )
  }
}

// Physical grades in apps/worker/src/planet.rs. The smaller apron is the
// rendered pavement. Keep its weathering and the scatter setback independent.
const rangeSite = {
  center: [180, 20],
  half: [1615, 1305],
  apron: [175, 10, 1485, 1170],
  corner: 146,
  rounded: false,
  yard: true,
} as const
const frostSite = {
  center: [0, 0],
  half: [2190, 1860],
  apron: [0, 0, 2150, 1810],
  corner: 350,
  rounded: true,
  yard: false,
} as const
const copperSite = {
  center: [0, 0],
  half: [1710, 1610],
  apron: [0, 0, 1655, 1555],
  corner: 146,
  rounded: false,
  yard: false,
} as const

export function portSite(theme: LandData['theme']) {
  return theme === 'ice' ? frostSite : theme === 'badlands' ? copperSite : rangeSite
}

export function portHalfExtents(theme: LandData['theme'] | 'ocean'): readonly [number, number] {
  return theme === 'ocean' ? [0, 0] : portSite(theme).half
}

// A scatter query only consumes the inner 189 m of the shoulder. Index each
// immutable parcel once, rather than scanning an entire city per grass root.
type Parcels = readonly District[]
const survey = new WeakMap<Parcels, Map<number, District[]>>()
function parcels(plan: Parcels, x: number, z: number) {
  let cells = survey.get(plan)
  if (!cells) {
    cells = new Map()
    survey.set(plan, cells)
    const bin = (n: number) => Math.floor(Math.max(-21000, Math.min(21000, n)) / 512)
    for (const d of plan) {
      const u = d.halfX + 206,
        v = d.halfZ + 206
      for (let j = bin(d.z - v); j <= bin(d.z + v); j++)
        for (let i = bin(d.x - u); i <= bin(d.x + u); i++) {
          const key = i + j * 128
          const group = cells.get(key)
          if (group) group.push(d)
          else cells.set(key, [d])
        }
    }
  }
  return cells.get(Math.floor(x / 512) + Math.floor(z / 512) * 128)
}

/** From the chart in use to the one of the port. */
let toPort: { town: object; place?: Place; at: ReturnType<typeof between> } | undefined
// A 17 m crown setback keeps branches outside each physical grade. Only
// Range 04 has a runway service corridor protruding beyond its grade.
// The graded ground reaches past the pavement, and most of a settlement's plot
// is open. Low growth asks for the distance to pavement, roads and buildings
// alone and so covers the rest.
export function clearance(
  data: Omit<LandData, 'axis' | 'vertices'>,
  x: number,
  z: number,
  low = false,
) {
  if (data.town) {
    if (!toPort || toPort.town !== data.town || !sameChart(toPort.place, data.place))
      toPort = { town: data.town, place: data.place, at: between(data.place, data.town.place) }
    return clearance(data.town, ...toPort.at(x, z), low)
  }
  if (!data.port) return Infinity
  const site = portSite(data.theme)
  const [east, south, width, depth] =
    low && site === rangeSite ? site.apron : [...site.center, ...site.half]
  let perimeter = Math.max(Math.abs(x - east) - width, Math.abs(z - south) - depth) - 17
  const nearby = data.districts && parcels(data.districts, x, z)
  if (nearby)
    for (const d of nearby) {
      if (low && d.openGround) {
        for (const [u, v, w, h] of d.blocks)
          perimeter = Math.min(perimeter, Math.max(Math.abs(x - u) - w, Math.abs(z - v) - h) - 1.5)
        continue
      }
      const distance = Math.max(Math.abs(x - d.x) - d.halfX, Math.abs(z - d.z) - d.halfZ)
      perimeter = Math.min(perimeter, distance - 17)
    }
  if ((data.roads ?? data.districts)?.length && perimeter > -18) {
    perimeter = Math.min(perimeter, routes(data as LandData).clearance(x, z, low))
  }
  if (site !== rangeSite) return perimeter
  const approach = Math.max(Math.abs(x) - 104, Math.abs(z - 20) - 1518)
  return Math.min(perimeter, approach)
}

/** How surely a place lies in a wood, 0 to 1. `woods` is the share of the land
 * there that is wooded, not how thin the wood is: a tenth means that trees close
 * over one tenth and the rest is open. Woods follow slow noise, and keep off
 * steep and high ground and every graded site. The ground tiles and
 * the single trees both ask here, so far woods stand where near trees do. */
export function woodland(data: Pick<LandData, 'theme' | 'seed'> & Partial<LandData>) {
  const { band, rim } = groves(data.seed, data.place)
  const site = data as LandData
  return (x: number, z: number, h: number, up: number, wet: number, rock: number, woods: number) => {
    const suitable = smooth((up - 0.7) / 0.18) * (1 - smooth((h - 1090) / 580))
    // Less than this is single trees, which `scatter.ts` sets one by one.
    if (!suitable || woods < 0.03) return 0
    const water = data.sea === undefined ? 1 : smooth((h - data.sea + 0.29) / 1.86)
    // Land with water for few trees is open: what would grow scattered is lost to
    // fire and grazing. The noise lies around a half and passes `edge` over the
    // share of the land that is left.
    const f = Math.min(0.97, woods * smooth((woods - 0.02) / 0.3)),
      edge = 0.5 + 0.068 * Math.log((1 - f) / f)
    const share =
      suitable * water * smooth((band(x, z) + 0.05 * (wet - 0.5) - 0.06 * rock - edge) / 0.07 + 0.5)
    if (!share) return 0
    return share * smooth(clearance(site, x, z) / rim(x, z))
  }
}

/** Share of the land under trees that the eight covers of a place allow. */
export const wooded = (cover: (channel: number) => number) => clamp(cover(1) + 0.12 * cover(2))

export function grid(data: LandData) {
  const { axis, south = axis, vertices, theme, biomes, soils } = data
  const n = axis.length
  if (n < 2 || n > 1024 || vertices.length !== 4 * n * n || (biomes && biomes.length !== 8 * n * n))
    throw new RangeError('Invalid surface grid dimensions')
  for (let i = 0; i < n; i++)
    for (const line of [axis, south])
      if (!Number.isFinite(line[i]) || (i > 0 && line[i - 1] >= line[i]))
        throw new RangeError('Surface coordinates must increase')
  const position = new Float32Array(3 * n * n),
    normal = new Float32Array(3 * n * n)
  const uv = new Float32Array(2 * n * n),
    climate = new Float32Array(4 * n * n)
  const indices = new Uint32Array(6 * (n - 1) * (n - 1))
  const grass = new Float32Array(4 * n * n),
    mineral = new Float32Array(4 * n * n)
  const earth = new Float32Array(4 * n * n),
    state = new Float32Array(4 * n * n),
    burnt = new Float32Array(4 * n * n)
  const illumination = new Uint8Array(4 * n * n)
  const share = woodland(data)
  let head = 0
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i,
        x = axis[i],
        z = south[j],
        h = vertices[k * 4]
      const a = Math.max(0, i - 1),
        b = Math.min(n - 1, i + 1),
        c = Math.max(0, j - 1),
        d = Math.min(n - 1, j + 1)
      let nx = (vertices[4 * (j * n + a)] - vertices[4 * (j * n + b)]) / (axis[b] - axis[a])
      let nz = (vertices[4 * (c * n + i)] - vertices[4 * (d * n + i)]) / (south[d] - south[c])
      // A basin stretches towards its outer rim. A 10 m central difference
      // interpolated for 100 m in the other direction draws a vertical comb.
      // Estimate the narrow tangent over a comparable physical baseline,
      // preserving the measured vertices and the detail of regular cells.
      const dx = axis[b] - axis[a],
        dz = south[d] - south[c]
      const aspect = Math.max(dx, dz) / Math.min(dx, dz)
      if (aspect > 1.75) {
        const radius = Math.min(18, Math.ceil(0.566 * aspect))
        const weight = 0.83 * smooth((aspect - 1.75) / 2.91)
        if (dx > dz) {
          const lo = Math.max(0, j - radius),
            hi = Math.min(n - 1, j + radius)
          const broad =
            (vertices[4 * (lo * n + i)] - vertices[4 * (hi * n + i)]) / (south[hi] - south[lo])
          nz += (broad - nz) * weight
        } else {
          const lo = Math.max(0, i - radius),
            hi = Math.min(n - 1, i + radius)
          const broad =
            (vertices[4 * (j * n + lo)] - vertices[4 * (j * n + hi)]) / (axis[hi] - axis[lo])
          nx += (broad - nx) * weight
        }
      }
      const up = 1 / Math.sqrt(1 + nx * nx + nz * nz)
      position[k * 3] = x
      position[k * 3 + 1] = h
      position[k * 3 + 2] = z
      normal[k * 3] = nx * up
      normal[k * 3 + 1] = up
      normal[k * 3 + 2] = nz * up
      uv[k * 2] = (i + 0.5) / n
      uv[k * 2 + 1] = (j + 0.5) / n
      if (i + 1 < n && j + 1 < n) {
        indices[head++] = k
        indices[head++] = k + 1
        indices[head++] = k + n
        indices[head++] = k + n
        indices[head++] = k + 1
        indices[head++] = k + n + 1
      }
      // Sample eight horizons over several baselines. Concave cuts receive less
      // diffuse skylight than exposed crags, independently of sun orientation.
      let obstruction = 0
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dz) continue
          let slope = 0
          for (let step = 1; step <= 27; step *= 3) {
            const col = i + dx * step,
              row = j + dz * step
            if (col < 0 || col >= n || row < 0 || row >= n) break
            const dh = vertices[(row * n + col) * 4] - h
            const u = axis[col] - x,
              v = south[row] - z
            slope = Math.max(slope, dh / Math.sqrt(u * u + v * v))
          }
          obstruction += slope / Math.sqrt(1 + slope * slope)
        }
      const wet = vertices[k * 4 + 1],
        rock = vertices[k * 4 + 2],
        kelvin = vertices[k * 4 + 3]
      let woodland = 0
      if (biomes) {
        for (let c = 0; c < 4; c++) {
          if (!Number.isFinite(biomes[k * 8 + c] + biomes[k * 8 + c + 4]))
            throw new RangeError('Invalid surface coverage')
          grass[k * 4 + c] = biomes[k * 8 + c]
          mineral[k * 4 + c] = biomes[k * 8 + c + 4]
        }
      }
      if (soils)
        for (let c = 0; c < 4; c++) {
          earth[k * 4 + c] = soils[k * soilBytes + c] / 255
          state[k * 4 + c] = soils[k * soilBytes + c + 4] / 255
          burnt[k * 4 + c] = soils[k * soilBytes + c + 8] / 255
        }
      if (!Number.isFinite(h + wet + rock + kelvin)) throw new RangeError('Invalid surface vertex')
      if (theme !== 'ice' || biomes) {
        const woods = biomes
          ? wooded((c) => biomes[8 * k + c])
          : theme === 'dune' || theme === 'badlands'
            ? 0
            : 1
        woodland = share(x, z, h, up, wet, rock, woods)
      }
      climate[k * 4] = wet
      climate[k * 4 + 1] = rock
      climate[k * 4 + 2] = kelvin
      climate[k * 4 + 3] = woodland
      illumination[4 * k] = 255
      illumination[4 * k + 1] = 255 * clamp(1 - obstruction * 0.14)
      illumination[4 * k + 2] = 255 * woodland
      illumination[4 * k + 3] = 255
    }
  return { position, normal, uv, climate, grass, mineral, earth, state, burnt, indices, illumination }
}

// March a height envelope from the sunward edge in O(n²). The minor-axis
// interpolation accounts for the deliberately non-uniform sample spacing.
// A ridge continues to occlude a distant receiver across intervening valleys.
export function castShadows(
  data: LandData,
  field: Uint8Array,
  east: number,
  up: number,
  south: number,
) {
  const { axis: across, south: down = across, vertices } = data,
    n = across.length
  const xMajor = Math.abs(east) > Math.abs(south)
  const major = xMajor ? east : south,
    minor = xMajor ? south : east
  const order = major > 0 ? -1 : 1
  const width = Math.max(0.00001, Math.abs(major))
  // Along the light and across it.
  const along = xMajor ? across : down,
    axis = xMajor ? down : across
  const envelope = new Float32Array(n * n)
  const stride = xMajor ? 1 : n,
    lateral = xMajor ? n : 1
  for (let i = order === -1 ? n - 1 : 0; i >= 0 && i < n; i += order) {
    const last = i - order
    const step = last < 0 || last >= n ? 0 : Math.abs(along[i] - along[last]) / width
    let col = 0
    for (let j = 0; j < n; j++) {
      const at = i * stride + j * lateral
      const h = vertices[at * 4]
      const cross = axis[j] + minor * step
      while (col + 2 < n && axis[col + 1] < cross) col++
      let barrier = -Infinity
      if (step && cross >= axis[0] && cross <= axis[n - 1]) {
        const a = last * stride + col * lateral
        const blend = (cross - axis[col]) / (axis[col + 1] - axis[col])
        barrier = envelope[a] + blend * (envelope[a + lateral] - envelope[a]) - up * step
      }
      envelope[at] = Math.max(h, barrier)
      const softness = 1.49 + Math.min(49, step * 0.22)
      field[4 * at] = up <= 0 ? 0 : 255 * (1 - smooth((barrier - h + 0.16 * softness) / softness))
    }
  }
}

// Local barycentric interpolation matches the deck solver, including the
// upper half of a saddle cell where bilinear interpolation would float roots.
export function triangle(
  values: Float32Array | Uint8Array,
  n: number,
  k: number,
  x: number,
  z: number,
  channel: number,
  stride = 4,
) {
  const a = stride * k + channel,
    b = a + stride,
    c = a + stride * n,
    d = c + stride
  return x + z <= 1
    ? values[a] * (1 - x - z) + values[b] * x + values[c] * z
    : values[d] * (x + z - 1) + values[c] * (1 - x) + values[b] * (1 - z)
}
