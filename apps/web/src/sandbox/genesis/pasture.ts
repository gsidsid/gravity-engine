import { child, clamp, fractal, mix, rise, root, type Key } from './exact.ts'
import { thrives } from './genome.ts'
import { natives } from './natives.ts'
import * as litter from './litter.ts'
import * as sward from './sward.ts'

// Ground cover for the graphics card, one square plot at a time. A plot is a
// list of blades, which the vertex shader bends, and a mesh of what does not
// bend: fallen leaves, twigs, clods, low herbs. A chart holds the colour of the same
// ground from further off. All of it follows from seed and place.

/** Side of a plot, and how finely the caller samples what it is like there. */
export const span = 4
export const steps = 4
/** height, moist, light, soil, stone, shed, worn, frozen, kelvin, sand, clay,
 * the colour of the bare ground, and how much of the grass is straw. */
export const channels = 15

/** Blades there are, blades that are drawn, and how far they reach. The
 * shader holds the same rule, so a plot can be drawn at any distance beyond
 * the one it was sown for. */
export const thinning = { most: 0.26, from: 2.7, reach: 32 }
export const shareAt = (d: number) =>
  thinning.most * Math.min(1, Math.pow(thinning.from / Math.max(d, 1e-3), 2))
/** Retain the close blade count. Beyond the first two plots the same
 * projected 18 cm blade still spans four pixels at 40 m on the 1080p
 * cockpit lens. At most 44 m, leaving room in the wrapping height table. */
export const full = 2 * span
export const stretchFor = (pixel: number, bladeReach = 0) =>
  pixel > 0
    ? Math.min(1.5, Math.max(1, 0.0015 / pixel, (bladeReach - full) / (thinning.reach - full)))
    : 1
export const lawnReach = (stretch: number) => full + (thinning.reach - full) * stretch
export const bladeRange = (distance: number, stretch: number) =>
  distance <= full ? distance : full + (distance - full) / stretch

/** Use the same smoothstep as the shader. A linear ramp throws away
 * visible blades in the inner half and submits dead ones in the outer. */
export function bladeShare(d: number) {
  const t = clamp((d / thinning.reach - 0.6) / 0.4)
  return shareAt(d) * (1 - t * t * (3 - 2 * t))
}
/** Nearest distance a level serves, and its steps along a blade. */
export const levels = [
  { from: 0, rows: 3 },
  { from: 4, rows: 3 },
  { from: 7, rows: 2 },
  { from: 11, rows: 1 },
  { from: 17, rows: 1 },
  { from: 24, rows: 1 },
] as const
/** What lies on the ground is built once for a plot and drawn this near. Then
 * the smallest length that its leaves, wood, clods and herbs show. */
export const litterReach = 7
const smallest = { leaves: 0.018, wood: 0.03, clods: 0.022, herbs: 0.045 }

export type Order = {
  id: number
  world: number
  i: number
  j: number
  level: number
  /** For what lies on it: kind and share of the trees around, in pairs. */
  trees?: number[]
  /** (steps + 1)² samples of `channels` numbers. */
  ground: Float32Array
}
/** What does not bend on a plot: vertices of `vertexBytes` and triangles. */
export type Strewn = { id: number; mesh: ArrayBuffer; indices: Uint16Array | Uint32Array }
export type Plot = {
  id: number
  level: number
  /** Records of `bladeBytes`, lowest rank first on the near plots, and how
   * many have a rank below k / 32 of the share this level was sown for. */
  blades: ArrayBuffer
  count: number
  ranks: Uint32Array
  /** Distant fields are ordered by last possible sight instead. */
  sight?: Sight
}
export const bladeBytes = 16
export const vertexBytes = 16

/** Ranges of what a blade record holds in a byte or half of one. */
export const ranges = {
  lean: [-0.6, 2.4],
  bend: [-0.6, 3.4],
  twist: [-3.2, 3.2],
  drop: [0, 2.2],
} as const
export const longest = 1.4,
  widest = 0.03
/** At the end of the lawn the remaining blades have widened twelvefold.
 * Their apparent height stays the same in the first distant plot. */
export const tallestTuft = longest * 12 ** 0.16

const cache = new Map<number, { key: Key; turf: sward.Turf; from: litter.Shedder[] }>()
function flora(world: number) {
  let f = cache.get(world)
  if (!f) {
    const key = child(root(world), 72)
    const share = [0.12, 0.08, 0.2, 0.6]
    f = {
      key,
      turf: sward.turf(key),
      from: natives.slice(0, 4).map((s, i) => ({ genome: s.genome, key: s.key, share: share[i] })),
    }
    cache.set(world, f)
  }
  return f
}

/** Ground between the samples of an order. */
export function field(key: Key, ground: Float32Array, x0: number, z0: number, side: number, n: number) {
  const v = new Float64Array(channels)
  const read = (x: number, z: number, many = channels) => {
    const u = clamp((x - x0) / side) * n,
      w = clamp((z - z0) / side) * n
    const i = Math.min(n - 1, Math.floor(u)),
      j = Math.min(n - 1, Math.floor(w))
    const a = u - i,
      b = w - j
    const p = (j * (n + 1) + i) * channels,
      q = p + (n + 1) * channels
    for (let c = 0; c < many; c++)
      v[c] =
        (ground[p + c] * (1 - a) + ground[p + channels + c] * a) * (1 - b) +
        (ground[q + c] * (1 - a) + ground[q + channels + c] * a) * b
    return v
  }
  const cell = side / n
  const edge = child(key, 73)
  const land: sward.Land = (x, z) => {
    const east = read(x + cell / 2, z, 1)[0] - read(x - cell / 2, z, 1)[0],
      south = read(x, z + cell / 2, 1)[0] - read(x, z - cell / 2, 1)[0]
    read(x, z)
    const sx = east / cell,
      sz = south / cell
    const slope = Math.sqrt(sx * sx + sz * sz)
    // The ground turns to rock and scree where `land/appearance.wgsl.ts` draws them.
    const grade = 1 - 1 / Math.sqrt(1 + slope * slope)
    const held = (1 - rise(grade, 0.13, 0.25)) * (1 - rise(grade, 0.075, 0.16) * rise(v[4], 0.1, 0.32))
    return {
      height: v[0],
      slope,
      sx,
      sz,
      moist: v[1],
      light: v[2],
      soil: v[3] * held,
      stone: v[4],
      // Litter ends in tongues and islands, not along the smooth survey.
      shed:
        v[5] > 0
          ? held * clamp(v[5] + 3.2 * v[5] * (1 - v[5]) * fractal(edge, x / 2.6, 0.3, z / 2.6, 4))
          : 0,
      worn: v[6],
      frozen: v[7],
      kelvin: v[8],
      sand: v[9],
      clay: v[10],
      pool: 0,
      fresh: 0.35 * v[6],
      tone: [v[11], v[12], v[13]],
      sere: v[14],
    }
  }
  return { land, read }
}

/** Can any species have positive weight anywhere in this order? Bilinear
 * interpolation stays inside the sample bounds. The slope and scree terms
 * can only take soil away. Give each species its best temperature, no
 * flooding or frost, and all the light, water and soil in the square at
 * once. A positive result still needs the ordinary per-point calculation. */
export function bareGround(turf: sward.Turf, ground: Float32Array, chart: boolean) {
  let moist = 0, light = 0, soil = 0, low = Infinity, high = -Infinity
  for (let k = 0; k < ground.length; k += channels) {
    if (chart && !(ground[k + 5] <= 0)) return false
    moist = Math.max(moist, ground[k + 1])
    light = Math.max(light, ground[k + 2])
    soil = Math.max(soil, ground[k + 3])
    low = Math.min(low, ground[k + 8])
    high = Math.max(high, ground[k + 8])
  }
  if (!Number.isFinite(moist + light + soil + low + high)) return false
  // Widen the range beyond interpolation roundoff. At its thirst a species
  // gets full water, before the high-moisture penalty starts in thrives.
  const margin = 1e-8
  function possible(species: sward.Turf['grasses'], depth: number) {
    for (const { genome: g } of species) {
      if (thrives(g, {
        kelvin: clamp(g.warm_k, low - margin, high + margin),
        moist: Math.min(moist + margin, g.wet * 0.75 + 0.04),
        light: light + margin, soil: depth + margin, slope: 0, pool: 0, frozen: 0,
      }) !== 0) return true
    }
    return false
  }
  // Zero grass fit also means zero thatch. The chart additionally carries
  // herbs and moss. Moss alone can take root even on bare stone.
  return !possible(turf.grasses, soil) && (!chart ||
    (!possible(turf.herbs, soil) && !possible(turf.mosses, Math.max(soil, 0.02))))
}

/** The worker and the owner of a road survey must agree on which
 * distant fields cannot support a single blade. */
export const emptyField = (world: number, ground: Float32Array) =>
  bareGround(flora(world).turf, ground, false)

const byte = (v: number) => Math.round(clamp(v) * 255)
const within = (v: number, [low, high]: readonly [number, number]) => byte((v - low) / (high - low))
const ink = (v: number) => byte(Math.sqrt(clamp(v)))
const flat = () => 0
const word = (v: number) => Math.round(clamp(v) * 65535)
// Feet stand up to a stride outside the plot, so places are kept with a margin.
const place = (v: number, side: number = span) => word((v + 0.5) / (side + 1))

export function sow(o: Order): Plot {
  const { key, turf } = flora(o.world)
  const x0 = o.i * span,
    z0 = o.j * span
  const { land } = field(key, o.ground, x0, z0, span, steps)
  const share = shareAt(levels[o.level].from)
  if (bareGround(turf, o.ground, false))
    return { id: o.id, level: o.level, ...pack([], x0, z0, span, share) }
  const n = Math.round(span / sward.tuft)
  const list = sward.grass(turf, land, flat, o.i * n, o.j * n, (o.i + 1) * n, (o.j + 1) * n, flat, {
    share,
    cell: o.level < 2 ? 0.125 : 0.25,
    // Most dead blades lie hidden. The chart has their colour.
    thatch: 0.2,
  }, 'card')
  return { id: o.id, level: o.level, ...pack(list, x0, z0, span, share) }
}

// A dry plot can have tens of thousands of blades. Keep just the packed
// record and its full rank while sowing. Partition once before comparing
// ranks to avoid a large comparison sort and restore the exact draw order.
function rankedBlades(records: ArrayBuffer, ranks: Float64Array, n: number, share: number) {
  const counts = new Uint32Array(n)
  const scale = n / share
  const key = (i: number) => Math.min(n - 1, Math.floor(ranks[i] * scale))
  let largest = 0
  for (let i = 0; i < n; i++) largest = Math.max(largest, ++counts[key(i)])
  const order = new Uint32Array(n)
  if (largest > 64) {
    // Prevent a quadratic tail if a plant gives many blades the same rank.
    for (let i = 0; i < n; i++) order[i] = i
    order.sort((a, b) => ranks[a] - ranks[b])
  } else {
    for (let i = 1; i < n; i++) counts[i] += counts[i - 1]
    for (let i = n - 1; i >= 0; i--) order[--counts[key(i)]] = i
    for (let i = 1; i < n; i++) {
      const current = order[i]
      let j = i
      while (j && ranks[order[j - 1]] > ranks[current]) {
        order[j] = order[j - 1]
        j--
      }
      order[j] = current
    }
  }
  const words = bladeBytes / Uint32Array.BYTES_PER_ELEMENT
  const packed = new Uint32Array(records), sorted = new Uint32Array(n * words)
  for (let i = 0; i < n; i++)
    for (let k = 0; k < words; k++) sorted[i * words + k] = packed[words * order[i] + k]
  return sorted.buffer
}

/** A list of distant blades already has the required order. Pack near
 * blades directly from their generator before sorting by rank. */
function pack(list: sward.Card[] | Generator<sward.Card>, x0: number, z0: number, side: number, share: number) {
  // Start with one plot of full tufts (up to 34 stems each), scaled
  // by the requested share. Last year's thatch can take it beyond this.
  const capacity = Array.isArray(list) ? list.length : Math.ceil((span / sward.tuft) ** 2 * 34 * share)
  let exactRanks = Array.isArray(list) ? undefined : new Float64Array(capacity)
  let blades = new ArrayBuffer(capacity * bladeBytes)
  let u16 = new Uint16Array(blades), u8 = new Uint8Array(blades)
  const ranks = new Uint32Array(33)
  const half = (v: number) => Math.round(clamp(v) * 15)
  let count = 0
  for (const b of list) {
    const i = count++
    if (exactRanks) {
      if (i === exactRanks.length) {
        const more = new Float64Array(i * 2)
        more.set(exactRanks)
        exactRanks = more
        blades = new ArrayBuffer(i * 2 * bladeBytes)
        u16 = new Uint16Array(blades)
        const bytes = new Uint8Array(blades)
        bytes.set(u8)
        u8 = bytes
      }
      exactRanks[i] = b.rank
    }
    const q = i * bladeBytes
    u16[q / 2] = place(b.x - x0, side)
    u16[q / 2 + 1] = place(b.z - z0, side)
    u8[q + 4] = ink(b.length / longest)
    u8[q + 5] = ink(b.width / widest)
    const way = b.way / 6.283185307179586
    u8[q + 6] = Math.floor((way - Math.floor(way)) * 256)
    u8[q + 7] = within(b.lean, ranges.lean)
    u8[q + 8] = within(b.bend, ranges.bend)
    u8[q + 9] = within(b.twist, ranges.twist)
    u8[q + 10] = half(b.snap) * 16 + half(b.drop / ranges.drop[1])
    // A dead blade needs one colour. A living one dries to straw.
    const dead = b.age >= 1
    u8[q + 11] = (b.kind === 1 ? 128 : 0) + Math.round(b.own * 127)
    u8[q + 12] = byte(b.rank / share)
    u8[q + 13] = dead ? 255 : Math.min(254, byte(b.age))
    const c = dead ? b.old : b.fresh
    if (!c) throw new Error('A dead blade requires its straw colour')
    const five = (v: number, top: number) => Math.round(Math.sqrt(clamp(v)) * top)
    u16[q / 2 + 7] = five(c[0], 31) * 2048 + five(c[1], 63) * 32 + five(c[2], 31)
    // Bin the exact byte read by the GPU. A value just above a bucket
    // boundary can round down, and still be visible at that boundary.
    ranks[Math.min(32, Math.floor((u8[q + 12] / 255) * 32) + 1)]++
  }
  for (let k = 1; k <= 32; k++) ranks[k] += ranks[k - 1]
  return { blades: exactRanks ? rankedBlades(blades, exactRanks, count, share) : blades, count, ranks }
}

/** Grass past the plots above. Each ring starts where the one before it ends,
 * with plots twice as wide and blades twice as far apart, so every doubling of
 * the distance costs the same. The shader keeps a blade as wide as a pixel, and
 * lets it go once it is no taller than one. */
export const rings = [16, 32, 64, 128, 256].map((side, k) => ({
  side,
  /** Tufts for which one blade stands. */
  apart: 4 * 2 ** k,
  from: 0.6 * thinning.reach * 2 ** k,
  /** A ring grows in from `from` to `full`, while the last one gives way. */
  full: (k ? 1.25 * 0.6 : 1) * thinning.reach * 2 ** k,
}))
export const ringEnd = (k: number) => rings[k + 1]?.full ?? 2.5 * rings[k].from
/** These rings draw paired blades in low turf. Preserve the full height
 * distribution there to keep both the pairing and its opacity stable. */
export const pairedRings = 2
/** The incoming ramp is the inverse of bladeRange over the lawn's final
 * fade. The next ring waits until that ramp has finished on a long lens. */
export const ringStart = (k: number, stretch: number) =>
  k === 0
    ? full + (rings[0].from - full) * stretch
    : k === 1
      ? Math.max(rings[1].from, lawnReach(stretch))
      : rings[k].from
export type Expanse = {
  id: number
  world: number
  i: number
  j: number
  ring: number
  /** Samples along one side, less one, and (n + 1)² of `channels` numbers. */
  n: number
  ground: Float32Array
  /** A blade must be at least this tall per metre of range. */
  minimum?: number
  /** Metres to the next road or pad, (m + 1)² of them, if one is near. */
  room?: { m: number; metres: Float32Array }
}
export function sowFar(o: Expanse): Plot {
  const { key, turf } = flora(o.world)
  const { side, apart } = rings[o.ring]
  const x0 = o.i * side,
    z0 = o.j * side
  const { land } = field(key, o.ground, x0, z0, side, o.n)
  const n = Math.round(side / sward.tuft)
  const free = (x: number, z: number) => {
    if (!o.room) return true
    const { m, metres } = o.room
    const u = clamp((x - x0) / side) * m,
      v = clamp((z - z0) / side) * m
    const i = Math.min(m - 1, Math.floor(u)),
      j = Math.min(m - 1, Math.floor(v)),
      q = j * (m + 1) + i
    return (
      mix(
        mix(metres[q], metres[q + 1], u - i),
        mix(metres[q + m + 1], metres[q + m + 2], u - i),
        v - j,
      ) > 0.2
    )
  }
  const blades = bareGround(turf, o.ground, false) ? [] : [
    ...sward.grass(turf, land, flat, o.i * n, o.j * n, (o.i + 1) * n, (o.j + 1) * n, flat, {
      share: o.minimum && o.ring >= pairedRings ? visibleShare[o.ring] : 1,
      cell: side / 32,
      thatch: 0,
      apart,
    }, 'card'),
  ]
  const list = o.room ? blades.filter((b) => free(b.x, b.z)) : blades
  if (!o.minimum) list.sort((a, b) => a.rank - b.rank)
  const plot = { id: o.id, level: o.ring, ...pack(list, x0, z0, side, 1) }
  return o.minimum ? bySight(plot, o.minimum) : plot
}

// The vertex shader discards most distant blades: the closest corner of a
// plot can be much nearer than most of it and the tallest stalk can exceed
// the rest several times over. Order by the last distance at which *both*
// height and rank could pass. One immutable buffer and one draw per field.
const bands = 64
type Sight = { minimum: number; counts: Uint32Array; tallest: number; thin: number }
const lastByRank = rings.map(({ from, full }, ring) => {
  // The incoming ramp smoothstep(a,b,d) * (a/d)^2 peaks where
  // (b-a)t² = 3a(1-t), t=(d-a)/(b-a). For the first ring stretching the
  // lens widens the ramp faster than its start recedes. The second ramp
  // narrows. All the others are fixed.
  const start = ringStart(ring, 1.5)
  const a = ring ? start : from
  const t = 2 / (1 + Math.sqrt(1 + (4 * (full - a)) / (3 * a)))
  const peak = t * t * (3 - 2 * t) * (a / (a + t * (full - a))) ** 2
  const reach = ringEnd(ring)
  const next = ring + 1 < rings.length ? ringStart(ring + 1, 1.5) : 2 * from
  return Float64Array.from({ length: 256 }, (_, byte) => {
    // Leave room for float arithmetic and normalized attributes.
    const rank = byte / 255 - 0.0001
    if (rank > peak) return -1
    let lo = 0, hi = reach
    for (let i = 0; i < 12; i++) {
      const d = (lo + hi) / 2, u = clamp((d - next) / (reach - next))
      if (rank * d * d < start * start * (1 - u * u * (3 - 2 * u))) lo = d
      else hi = d
    }
    return hi
  })
})
// Conservatively round up to the first byte no lens can show. The final
// packing pass uses the actual byte, and needs no camera-specific cutoff.
const visibleShare = lastByRank.map((cuts) => {
  const first = cuts.findIndex((d) => d < 0)
  return first < 0 ? 1 : first / 255
})
function bySight(plot: Plot, minimum: number): Plot {
  const { count, level, blades } = plot
  const cuts = lastByRank[level], bytes = new Uint8Array(blades)
  const bucket = new Uint8Array(count), counts = new Uint32Array(bands + 1)
  const many = new Uint32Array(256), per = bands / ringEnd(level)
  let tall = 0
  for (let i = 0; i < count; i++) {
    const k = i * bladeBytes
    const length = bytes[k + 4]
    many[length]++
    tall = Math.max(tall, length)
    const height = (length / 255) ** 2 * tallestTuft
    const last = Math.min(cuts[bytes[k + 12]], (height * 1.001) / minimum)
    const band = last < 0 ? bands : Math.max(0, bands - 1 - Math.floor(per * last))
    counts[band]++
    bucket[i] = band
  }
  for (let i = 1; i <= bands; i++) counts[i] += counts[i - 1]
  // Pairing uses the original upper quartile, including the hidden tail.
  let upper = tall
  for (let above = many[upper]; upper && above < count / 4;) above += many[--upper]
  const t = clamp((0.32 - (upper / 255) ** 2 * longest) / 0.14)
  const sight = { minimum, counts, tallest: (tall / 255) ** 2 * longest, thin: t * t * (3 - 2 * t) }
  const visible = counts[bands - 1]
  counts[bands] = visible
  const at = counts.slice(), from = new Uint32Array(blades), to = new Uint32Array(visible * 4)
  for (let i = count - 1; i >= 0; i--) {
    if (bucket[i] === bands) continue
    const j = --at[bucket[i]] * 4
    for (let k = 0; k < 4; k++) to[j + k] = from[i * 4 + k]
  }
  for (let i = 0; i < plot.ranks.length; i++) plot.ranks[i] = Math.min(visible, plot.ranks[i])
  return { ...plot, count: visible, blades: to.buffer, sight }
}

export function fieldCount(sight: Sight, ring: number, near: number, minimum: number) {
  // A closer lens can only stretch the height limit. Conservatively stretch
  // both limits, so a zoom never needs to wait for another worker answer.
  const d = Math.max(near, rings[ring].from) * Math.min(1, minimum / sight.minimum)
  return d >= ringEnd(ring) ? 0 : sight.counts[bands - 1 - Math.floor(d * bands / ringEnd(ring))]
}

/** Fallen leaves, twigs, clods and low herbs of a plot. */
export function strew(o: Omit<Order, 'level'>): Strewn {
  const { key, turf, from: usual } = flora(o.world)
  const kinds: number[] = []
  for (let k = 0; k < (o.trees?.length ?? 0); k += 2) kinds.push(k)
  const from = kinds.length
    ? kinds.map((k) => ({ ...natives[o.trees![k]], share: o.trees![k + 1] }))
    : usual
  const x0 = o.i * span,
    z0 = o.j * span
  const { land } = field(key, o.ground, x0, z0, span, steps)
  const grid = (side: number) => {
    const m = Math.round(span / side)
    return [o.i * m, o.j * m, (o.i + 1) * m, (o.j + 1) * m] as const
  }
  const parts: {
    positions: number[]
    normals: number[]
    indices: number[]
    tones: number[]
    kinds: number[]
    cuts?: number[]
  }[] = [
    litter.clods(
      key,
      land,
      flat,
      ...grid(litter.clump),
      () => smallest.clods,
      0,
      // Moss and lichen close over the clods of cold ground.
      (s, x, z) => Math.max(sward.hides(turf, s, x, z), 0.97 * (1 - rise(s.kelvin, 274, 281))),
    ),
    sward.herbs(turf, land, flat, ...grid(sward.plot), () => smallest.herbs),
  ]
  if (o.ground.some((v, k) => k % channels === 5 && v > 0.02)) {
    const { sheet, bed } = litter.leaves(
      key,
      land,
      from,
      flat,
      x0,
      z0,
      span,
      () => smallest.leaves,
      0.016,
      true,
    )
    const low = (x: number, z: number) => litter.rests(bed, x, z)
    parts.push(
      sheet,
      litter.twigs(key, land, from, low, ...grid(litter.snag), () => smallest.wood),
    )
  }
  let v = 0,
    t = 0
  for (const p of parts) {
    v += p.positions.length / 3
    t += p.indices.length
  }
  const mesh = new ArrayBuffer(v * vertexBytes),
    indices = v < 65536 ? new Uint16Array(t) : new Uint32Array(t)
  const u16 = new Uint16Array(mesh),
    i8 = new Int8Array(mesh),
    u8 = new Uint8Array(mesh)
  v = t = 0
  for (const p of parts) {
    for (const i of p.indices) indices[t++] = v + i
    for (let i = 0; i < p.positions.length; i += 3, v++) {
      const q = v * vertexBytes
      u16[q / 2] = place(p.positions[i] - x0)
      u16[q / 2 + 1] = place(p.positions[i + 2] - z0)
      u16[q / 2 + 2] = word((p.positions[i + 1] + 0.05) / 0.5)
      for (let c = 0; c < 3; c++) {
        i8[q + 8 + c] = Math.round(p.normals[i + c] * 127)
        u8[q + 12 + c] = ink(p.tones[i + c])
      }
      u8[q + 15] = p.kinds[i / 3] ? 255 : 0
      if (p.cuts) {
        // Its kind and one, place on the leaf, and what is its own.
        i8[q + 11] = 1 + (kinds.length ? o.trees![2 * p.cuts[i]] : p.cuts[i])
        u8[q + 6] = p.cuts[i + 1]
        u8[q + 7] = p.cuts[i + 2]
      }
    }
  }
  return { id: o.id, mesh, indices }
}

/** The chart: squares of `block` texels, at four widths of a texel. */
export const block = 16
export const across = 128
export const texels = [0.125, 0.5, 2, 8] as const
/** Average the standing cover over four by four colour samples. */
export const tuftCell = 4
export const tuftTop = 0.75 * longest
export type Survey = {
  id: number
  world: number
  scale: number
  i: number
  j: number
  /** Samples along one side, less one, if not `steps`. */
  n?: number
  ground: Float32Array
}
/** Colour of the ground cover as it leaves the ground, by the square root.
 * The light stage finds part of the shade between blades by itself. The last
 * channel is 128 and more: how much of the soil the cover hides. */
export function survey(o: Survey) {
  const { key, turf, from } = flora(o.world)
  const texel = texels[o.scale],
    side = texel * block
  const x0 = o.i * side,
    z0 = o.j * side
  const { land, read } = field(key, o.ground, x0, z0, side, o.n ?? steps)
  const bare = bareGround(turf, o.ground, true)
  const pixels = new Uint8Array(block * block * 4)
  const heights = new Float32Array((block / tuftCell) ** 2)
  const looks = Math.max(1, o.scale)
  for (let j = 0; j < block; j++)
    for (let i = 0; i < block; i++) {
      const sum = [0, 0, 0]
      let hides = 0
      for (let n = 0; n < looks; n++) {
        const x = x0 + (i + (n + 0.5) / looks) * texel,
          z = z0 + (j + ((n * 0.618 + 0.5) % 1)) * texel
        if (bare) {
          // Even an empty chart has colour. Keep the same sample positions,
          // wetting and averaging, with zero height and no shade.
          const sample = read(x, z)
          const wet = mix(1, 0.62, clamp(sample[1]))
          for (let c = 0; c < 3; c++) sum[c] += (sample[11 + c] * wet) / looks
          continue
        }
        const s = land(x, z)
        const wet = mix(1, 0.62, clamp(s.moist))
        const soil = [s.tone[0] * wet, s.tone[1] * wet, s.tone[2] * wet] as const
        const m = sward.canopy(turf, s, soil, x, z, (below) => litter.carpet(key, s, from, below, x, z))
        heights[Math.floor(j / tuftCell) * (block / tuftCell) + Math.floor(i / tuftCell)] +=
          m.height / (looks * tuftCell * tuftCell)
        for (let c = 0; c < 3; c++) sum[c] += (m.tone[c] * Math.pow(m.shade[c], 0.55)) / looks
        hides += m.hides / looks
      }
      const q = (j * block + i) * 4
      for (let c = 0; c < 3; c++) pixels[q + c] = ink(sum[c])
      pixels[q + 3] = 128 + Math.round(127 * clamp(hides))
    }
  return { id: o.id, pixels, heights }
}
