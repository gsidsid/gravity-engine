import { finish } from '../view/slices.ts'
import { grown, natives, spread } from '../genesis/natives.ts'
import { heightOf, rivals, seeded, settle } from '../genesis/settle.ts'
import { plots, type Plot } from '../simulation/stations.ts'
import type { Shading } from './company.ts'
import { overtopping } from './crownLight.ts'
import { frostTest } from './frost.ts'
import { reading } from './reading.ts'
import { plantingRim, plotBounds } from './shorePlants.ts'
import { retained, type Ranks, type Standing } from './standing.ts'
import { drying } from './sere.ts'
import {
  barren,
  beach,
  clearance,
  clamp,
  lattice,
  random,
  smooth,
  sown,
  parched,
  floored,
  elevation,
  hollow,
  crowded,
  thirst,
  type LandData,
} from './field.ts'

export const coverExtent = 9100

// Partition the basin into contiguous patches. A tree has one permanent
// record, shared by the distant canopy and its close-range branch geometry.
export type Patch = Ranks & {
  x: number
  z: number
  yMin: number
  yMax: number
  trees: Float32Array
  /** Outer radius in 16 m units for individual stems in a reed bed. */
  bank?: Uint8Array
}
type Growing = Omit<Patch, 'trees' | 'bank'> & { trees: number[]; bank?: number[] }
/** Trees with room for a wide crown, or the widest of those that can live there. */
const spreading = (list: ReturnType<typeof rivals>) => {
  const reach = (r: (typeof list)[number]) => (natives[r.species].form === 'boughs' ? natives[r.species].genome.reach : 0)
  const most = Math.min(0.42, Math.max(0, ...list.map(reach)))
  return list.filter((r) => reach(r) >= most)
}
/** Herbs and mats stand between the grass, see `groundcover.ts`. */
const shrubby = (list: ReturnType<typeof rivals>) =>
  list.filter(({ species: s }) => {
    const { bloom, wood, mat } = natives[s].genome
    return mat < 0.4 && (bloom < 0.4 || wood >= 0.3)
  })
export function scatter(data: LandData, climate: Float32Array) {
  return finish(scattering(data, climate))
}

/** Side of the squares of ground that plants are drawn by lot in. They lie on
 * the site's own grid, so a survey around another place finds the same plants. */
export const plotSide = 32
export const shadeSide = 2048
/** Deepest still water that a kind stands in, metres. The drawn rim is ragged, so
 * whatever needs firm ground keeps well up the bank. Few trees breathe through
 * their foot and can stand at the water's edge. */
const drowns = (species: number) =>
  natives[species].tree ? (natives[species].genome.wet > 0.92 ? 0.12 : -0.3) : -0.2
/** Of the trees that could live here, those that also stand in the water there is. */
const standing = (list: ReturnType<typeof rivals>, pool: number) =>
  pool > -0.3 ? list.filter((r) => r.species >= grown && drowns(r.species) > pool) : list
/** Side of a square of undergrowth. */
export const bedSide = plotSide / 2
const lot = (seed: number, i: number, j: number, k: number) =>
  random(
    seed ^
      Math.imul(i + 0x51f3, 0x2c1b3c6d) ^
      Math.imul(j - 0x2e35, 0x297a2d39) ^
      Math.imul(k + 1, 0x9e3779b1),
  )

/** The same, with a pause after each row of plots. Distances count from the
 * middle of the survey: farther out fewer of the same plants are kept. */
export function* scattering(data: LandData, climate: Float32Array, lane = 0, lanes = 1, inherited?: Standing) {
  const { axis, south = axis, seat, seed, sea = -Infinity } = data,
    n = axis.length
  const [midX, midZ] = data.at ?? [0, 0]
  const noise = lattice(seed + 61),
    read = reading(data),
    frosted = frostTest(data),
    land = (x: number, z: number) => elevation(data, x, z)
  const patches = new Map<number, Growing>()
  // The seed belongs to the plot. Workers can take alternate bands of rows
  // independently, provided the records are reunited in their original order.
  const records: Patch[] = []
  const bands: { row: number; start: number }[] = []
  let rows = 0
  function pack() {
    for (const { bank, ...patch } of patches.values()) {
      const p: Patch = { ...patch, trees: new Float32Array(patch.trees) }
      if (bank) {
        p.bank = new Uint8Array(p.trees.length / 8)
        p.bank.set(bank)
      }
      records.push(p)
    }
    patches.clear()
  }
  const reach = seat ? (seat.step * (Math.sqrt(seat.heights.length) - 1)) / 2 : Infinity
  const size = shadeSide,
    shade = new Uint8Array(size * size * 4)
  const stamp = (x: number, z: number, r: number, foot: number) => {
    const east = x - midX,
      down = z - midZ
    if (Math.abs(east) > coverExtent * 0.5 || Math.abs(down) > coverExtent * 0.5) return
    const q = (east / coverExtent + 0.5) * size - 0.5,
      p = (down / coverExtent + 0.5) * size - 0.5
    const radius = Math.max(0.77, (r * size) / coverExtent)
    // Subpixel footprints contribute proportionally. Without that weighting
    // a 20 cm pebble can leave an eight-metre dark spot on a snowy slope.
    const opacity = Math.min(1, ((r * size) / coverExtent / radius) ** 2)
    const root = foot * size / coverExtent
    const rootRadius = Math.max(0.77, root), weight = (root / rootRadius) ** 2
    for (let b = Math.max(0, Math.ceil(p - radius)); b <= Math.min(size - 1, p + radius); b++)
      for (let a = Math.max(0, Math.ceil(q - radius)); a <= Math.min(size - 1, q + radius); a++) {
        const distance = (a - q) * (a - q) + (b - p) * (b - p)
        const density = clamp(1 - distance / (radius * radius))
        const k = (b * size + a) * 4
        shade[k + 1] = Math.max(shade[k + 1], density * opacity * 255)
        // The fourth channel is the mean ground contact of actual trunks.
        // It survives both a new sun angle and a moving close survey.
        if (distance < rootRadius * rootRadius && foot > 0)
          shade[k + 3] = Math.max(shade[k + 3], (1 - distance / (rootRadius * rootRadius)) * weight * 255)
      }
  }
  function imprint(x: number, z: number, height: number, species: number) {
    const low = natives[species]?.tree === false && species >= grown
    stamp(
      x,
      z,
      species === 7
        ? 0.741
        : low
          ? height * Math.max(0.4, spread[species])
          : Math.max(1.73, height * 0.31),
      height >= 3 && (species >= grown ? natives[species].tree : species < 4) ? 0.119 * height : 0,
    )
  }
  // A single lane owns the copy of a retained stand. Across lanes only
  // additional ranks of its plots, if any, are candidates for planting.
  // Keep chart-space roots and seeds, never the previous exposure UVs.
  if (inherited?.patches.length) {
    bands.push({ row: lane - lanes, start: 0 })
    for (const p of inherited.patches) {
      let yMin = Infinity, yMax = -Infinity
      const t = p.trees, bank = p.bank
      let used = 0, group = 0
      for (let k = 0; k < t.length; k += 8) {
        while (p.advancing?.[group]?.start === k / 8) p.advancing[group++].start = used / 8
        const x = t[k], z = t[k + 2]
        if (k % 32768 === 32760) yield
        // Dense reed ranks have a fixed world-space visibility radius.
        // Retire only invisible ranks, with room for motion and turns.
        const limit = bank?.[k / 8]
        if (limit && (x - inherited.window.x) ** 2 + (z - inherited.window.z) ** 2 > (16 * limit + 512) ** 2 &&
          (x - midX) ** 2 + (z - midZ) ** 2 > (16 * limit) ** 2) continue
        read.go(x, z)
        if (Math.max(Math.abs(x - midX), Math.abs(z - midZ)) < reach)
          t[k + 1] = elevation(data, x, z)
        t[k + 4] = read.at.s
        t[k + 5] = read.at.t
        yMin = Math.min(yMin, t[k + 1])
        yMax = Math.max(yMax, t[k + 1] + t[k + 3])
        imprint(x, z, t[k + 3], t[k + 7])
        if (used !== k) {
          for (let c = 0; c < 8; c++) t[used + c] = t[k + c]
          if (bank) bank[used / 8] = bank[k / 8]
        }
        used += 8
      }
      if (!used) continue
      if (used !== t.length) {
        p.trees = t.slice(0, used)
        if (bank) p.bank = bank.slice(0, used / 8)
      }
      records.push({ ...p, yMin, yMax })
    }
  }
  // Plants are drawn by lot in the metres of the station that owns the land,
  // and stand where those lie on this chart.
  let owner: Plot, present = false
  function emit(
    east: number,
    south: number,
    height: number,
    species: number,
    shape: number,
    wading = false,
    radius = 0,
  ) {
    const [x, z] = owner.to(east, south)
    const a = Math.floor(x / 384),
      b = Math.floor(z / 384)
    const overlap = inherited && retained(inherited.window, (a + 0.5) * 384, (b + 0.5) * 384)
    if (present && overlap) return
    if (clearance(data, x, z) <= 0 || !read.go(x, z)) return
    const h = elevation(data, x, z)
    if (h < sea - 0.6) return
    // Few trees bear water around their feet all year, and none of the shrubs.
    const pool = read.pool()
    if (pool > (wading || species === 7 ? 0.75 : species >= grown ? drowns(species) : -0.3)) return
    // Even those stand in water only here and there.
    if (!wading && pool > -0.3 && species >= grown && natives[species].tree && seeded(seed ^ 0x6d21, east, south) > 0.2) return
    const washed = beach(data, h, read.cover(5))
    if (washed && seeded(seed ^ 0x3b1, east, south) < washed) return
    // A sloping cell can span the entire flooded margin. Use the individual
    // root height for this test: sedges emerge through the surface, whereas
    // mature conifers need enough elevation to clear ordinary wave crests.
    if (species !== 7 && !wading) {
      // What loves wet feet stands closer to the water.
      const wet = species >= grown ? smooth((natives[species].genome.wet - 0.4) / 0.35) : 0
      if (h < sea + (species === 3 || species === 4 ? 0.25 : 0.84 - 0.74 * wet)) return
    }
    if ((data.port || data.town) && shape > smooth(clearance(data, x, z) / 48)) return
    // Bare rock has no soil for a tree. Low wood holds on longer, in its cracks.
    const hardy = species >= grown ? !natives[species].tree : species > 3
    if (frosted(read, land, x, z, seeded(seed ^ 0x2f05, east, south))) return
    const bare = barren(data, x, z, read.cover(7))
    if (bare && seeded(seed ^ 0x51ab, east, south) < (hardy ? 1.02 * bare * bare : 1.15 * bare)) return
    const key = a + b * 1000
    let patch = patches.get(key)
    if (!patch) {
      patch = { x: (a + 0.5) * 384, z: (b + 0.5) * 384, yMin: h, yMax: h, trees: [] }
      if (inherited) patch.added = 0
      patches.set(key, patch)
    }
    patch.yMin = Math.min(patch.yMin, h)
    patch.yMax = Math.max(patch.yMax, h + height)
    if (radius) (patch.bank ??= [])[patch.trees.length / 8] = radius
    patch.trees.push(x, h, z, height, read.at.s, read.at.t, shape, species)
    imprint(x, z, height, species)
  }
  const far = Math.min(reach, 6700)
  // A plot on the rim of a small survey is read at that rim.
  const within = (axis: Float64Array, v: number) => Math.min(axis[n - 1] - 1e-6, Math.max(axis[0], v))
  const heightAt = (x: number, z: number) => elevation(data, within(axis, x), within(south, z))
  for (owner of plots(data.place, [midX, midZ], far)) {
    const [ownX, ownZ] = owner.from(midX, midZ),
      row = Math.floor((ownZ - far) / plotSide),
      column = Math.floor((ownX - far) / plotSide),
      count = Math.ceil((2 * far) / plotSide) + 1
    /** 0 where the owner has none of the 512 m block around a plot, 2 for all. */
    const blocks = new Map<number, number>()
    const share = (i: number, j: number, side: number) => {
      let corners = 0
      for (const [a, b] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
        [0.5, 0.5],
      ])
        if (owner.owns((i + a) * side, (j + b) * side)) corners++
      return corners === 5 ? 2 : corners ? 1 : 0
    }
    for (let j = row; j <= row + count; j++) {
      if (lanes > 1) {
        const band = Math.floor(rows++ / 16)
        if (band % lanes !== lane) continue
        if (bands.at(-1)?.row !== band) {
          pack()
          bands.push({ row: band, start: records.length })
        }
      }
      yield
      for (let i = column; i <= column + count; i++) {
        const X = (i + 0.5) * plotSide,
          Z = (j + 0.5) * plotSide
        const [x, z] = owner.to(X, Z)
        const d = Math.hypot(x - midX, z - midZ),
          e = plotSide / 2
        // Beyond the seats only the coarse survey is known, and it lies tens of
        // metres off the drawn ground.
        if (d > 6700 || Math.max(Math.abs(x - midX), Math.abs(z - midZ)) + e > reach) continue
        let earlier = Infinity, inside = false, bankAt = d, oldBank = Infinity
        if (inherited) {
          const u = (Math.floor(x / 384) + .5) * 384, v = (Math.floor(z / 384) + .5) * 384
          const w = inherited.window
          earlier = Math.hypot(x - w.east, z - w.south)
          // A predicted turn can place the next chart several kilometres
          // ahead. Budget its metre-high sedge from both the forecast and
          // the actual pilot, reserving the next 512 m of travel.
          bankAt = Math.max(d, Math.hypot(x - w.x, z - w.z) - 512)
          oldBank = Math.max(earlier, Math.hypot(x - w.eyeX, z - w.eyeZ) - 512)
          // Skip complete plots receding from the next survey. Even a
          // wayward seedling stays inside this stand's retained interior.
          inside = Math.max(Math.abs(x - u), Math.abs(z - v)) < 128 && retained(w, u, v)
          if (inside && d >= earlier && bankAt >= oldBank) continue
        }
        const block = Math.floor(i / 16) * 4096 + Math.floor(j / 16)
        let part = blocks.get(block)
        if (part === undefined)
          blocks.set(block, (part = share(Math.floor(i / 16), Math.floor(j / 16), 16 * plotSide)))
        if (part < 2) part = share(i, j, plotSide)
        if (!part) continue
        /** Along a border each owner sows only its own side. */
        const mine = (x: number, z: number) => part === 2 || owner.owns(x, z)
        if (!read.go(within(axis, x), within(south, z))) continue
        // Nothing woody lives where the ground hardly ever thaws.
        if (read.kelvin() < 252) continue
        const area = plotSide * plotSide,
          middle = read.pool()
        // A creek through the middle takes no wood from the banks beside it.
        if (middle > -0.3) {
          let best = read.cover(1),
            to = [x, z]
          for (const [a, b] of [
            [-11, 0],
            [11, 0],
            [0, -11],
            [0, 11],
          ])
            if (read.go(within(axis, x + a), within(south, z + b)) && read.cover(1) > best + 0.02) {
              best = read.cover(1)
              to = [x + a, z + b]
            }
          read.go(within(axis, to[0]), within(south, to[1]))
        }
        const still = read.pool()
        const [a, b, c, f] = [
          heightAt(x - e, z - e),
          heightAt(x + e, z - e),
          heightAt(x - e, z + e),
          heightAt(x + e, z + e),
        ]
        const slope = Math.hypot(b + f - a - c, c + f - a - b) / (2 * plotSide)
        const stand = read.trees(climate),
          bare = 1 - read.cover(6)
        const kelvin = read.kelvin(),
          moist = read.moist(),
          rock = read.rock()
        // Wet woods are open enough for a thicket below.
        const damp =
          0.18 * read.cover(4) +
          0.55 * read.cover(2) +
          0.1 * read.cover(3) +
          0.55 * read.cover(1) * smooth((moist - 0.55) / 0.25)
        // A survey without a yearly mean reads as 200 K.
        const yearly = read.yearly() > 200 ? read.yearly() : undefined
        /** What a root finds here. */
        // Every emitted reed and seedling moves the sample cursor. The
        // habitat of the plot is the surveyed bank, never the last reed.
        const marsh = read.cover(2), depth = read.depth(), laid = read.laid(),
          meadow = read.cover(0), forest = read.cover(1), steppe = read.cover(3),
          scrubland = read.cover(4), desert = read.cover(5)
        const site = (shade = 0) => ({ kelvin, yearly, moist, rock, slope, shade, marsh, pool: still })
        const sparse = 1 - smooth((d - 1840) / 4150)
        if (
          kelvin > 270 &&
          bankAt < 3120 &&
          ((Math.min(a, b, c, f) < sea + 2.1 && Math.max(a, b, c, f) > sea - 0.6) || (middle > -0.4 && middle < 0.7))
        ) {
          // Emergent sedges follow the actual water contour. Reed beds continue
          // beyond the close-view window and let the ground-height solver define
          // where the flooded edge cuts across every individual triangle.
          let wet: ReturnType<typeof rivals> | undefined
          const frond = lot(seed + 31, i, j, 0)
          const density = smooth((noise(X * 0.031 + Z * 0.041, Z * 0.021) - 0.168) / 0.531)
          // Farther out a stem more or less does not show.
          const kept = Math.min(1, (420 / Math.max(1, bankAt)) ** 1.5)
          const count = Math.floor(area * 1.627 * density * kept)
          const before = oldBank < 3120
            ? Math.floor(area * 1.627 * density * Math.min(1, (420 / Math.max(1, oldBank)) ** 1.5)) : 0
          for (let r = 0; r < count; r++) {
            const xx = (i + frond()) * plotSide,
              zz = (j + frond()) * plotSide
            const tall = frond(),
              shape = frond()
            present = r < before
            if (present && inside) continue
            if (!mine(xx, zz)) continue
            const [here, down] = owner.to(xx, zz)
            if (!read.go(here, down)) continue
            const h = elevation(data, here, down)
            const deep = read.pool(),
              pooled = deep > -0.25
            if (pooled ? deep > 0.5 : h < sea - 0.59 || h > sea + 2.1) continue
            const patch = 0.63 * noise(xx * 0.123, zz * 0.218) + 0.37 * noise(xx * 0.61, zz * 0.377)
            if (patch < (pooled ? 0.5 + 0.2 * Math.max(0, deep) : 0.39 + 0.091 * Math.abs(h - sea - 0.36))) continue
            const height = 0.81 + 0.92 * tall + 0.52 * patch
            // Taller reeds and floating leaves stand in the beds of sedge.
            const own =
              (pooled || h < sea + 0.7) && seeded(seed, xx, zz) < 0.045
                ? settle((wet ??= rivals(site(), 'wet')), seed, xx, zz)
                : -1
            if (own >= 0 && natives[own].genome.shield > 0.12 && h > sea - 0.1) continue
            if (own < 0) {
              // Invert the retention law. A rank that only resolves close
              // to its bank must not be carried forever after a low pass.
              const end = Math.min(3120, 420 * (area * 1.627 * density / (r + 1)) ** (2 / 3))
              emit(xx, zz, height, 7, shape, false, Math.ceil((end + 720) / 16))
            }
            else emit(xx, zz, heightOf(own, height / 2.3, seed, xx, zz), own, shape, true)
          }
        }
        const grove = noise((X - Z * 0.33) / 192, (X + Z * 0.74) / 291)
        const ridge =
          0.53 * noise(X * 0.017 + Z * 0.011, Z * 0.031) +
          0.29 * noise(X * 0.071, Z * 0.048) +
          0.18 * noise((X - Z) * 0.008, Z * 0.009)
        const rich = crowded(kelvin, moist, still) * forest,
          thick = rich * (1 - smooth((d - 350) / 900))
        // The banks of a swamp have no dry season, so trees stand close.
        const bank = thick * smooth((still + 0.5) / 0.03)
        const cohorts = 1 - (1 - smooth((ridge - 0.317) / 0.381)) * (1 - 0.7 * rich)
        const alive = smooth((kelvin - 252) / 12) * bare
        const bush = alive * (1 - smooth((d - 980) / 2260)) * 2.3 * smooth((ridge - 0.471) / 0.226)
        // Where trees could stand and few do, shrubs and saplings have the light.
        // They are thickest along the wood and thin out into the open.
        const margin =
          alive *
          (1 - smooth((d - 980) / 2260)) *
          forest *
          (0.04 + smooth(stand / 0.25)) *
          (1 - 0.85 * smooth((stand - 0.3) / 0.4)) *
          (0.3 + cohorts)
        const short = thirst(moist)
        const life = sown(data, x, z, desert, moist, laid)
        const dry = parched(data, moist)
        // Fire, grazing and drought keep trees out of grass. A rare one got away. The
        // rest stand in loose groups where water gathers. Hot grassland with a
        // dry season bears more of them, far apart. Where summers are colder than
        // that no tree stands without a wood.
        const grass = meadow + 1.6 * marsh + 0.55 * steppe + 0.35 * scrubland
        const group = smooth((noise(X / 71 + 40.3, Z / 71 + 9.7) - 0.79) / 0.09)
        const open = 1 - smooth((stand - 0.02) / 0.2)
        const rooted = grass * open * alive * sparse * smooth((moist - 0.2) / 0.3) * smooth((kelvin - 276.5) / 4)
        const savanna = smooth((kelvin - 293) / 6) * (1 - smooth((moist - 0.6) / 0.15))
        const rare = rooted * (0.0002 + savanna * (0.0008 + 0.006 * group)),
          watered = rooted * 0.055 * group
        const scrub =
          life * (bush * ((dry ? 0.042 : 0.132) * smooth((grove - 0.14) / 0.61) + damp) + 0.42 * margin + 1.1 * thick)
        const density =
          life *
          (0.66 * stand * stand * (1 + 0.7 * thick + 1.3 * bank) * (0.24 + 1.73 * cohorts) * (0.19 + 0.97 * sparse) * sparse + 0.07 * margin * (1 - open) + rare + watered)
        /** Rain and soil decide how high trees get. */
        const thrive = (0.55 + 0.45 * smooth((moist - 0.25) / 0.35)) * (0.7 + 0.3 * smooth(depth / 0.5))
        let tall: ReturnType<typeof rivals> | undefined, wide: typeof tall, roof: typeof tall, low: typeof tall, shrub: typeof tall, below: typeof tall
        // Shrubs and trees each come in a fixed order, and the density says how
        // many of them there are. So a change of it never moves the others.
        const start = lot(seed + 47, i, j, 0),
          shrubs = Math.min(400, Math.floor(start() + (area * scrub) / 87)),
          trees = Math.min(400, Math.floor(start() + (area * density) / 87))
        present = d >= earlier
        for (let t = 0; t < shrubs; t++) {
          const rand = lot(seed + 59, i, j, t)
          // They spread from a few that came first, so they stand in loose groups.
          const first = lot(seed + 67, i, j, Math.floor(t / 7))
          const way = 6.283185 * rand(),
            off = 1 + 7 * rand() ** 2
          const xx = (i + first()) * plotSide + Math.cos(way) * off,
            zz = (j + first()) * plotSide + Math.sin(way) * off
          if (!mine(xx, zz)) continue
          // In short summers most stay as low as the snow that shelters them.
          const reach = rand(),
            cool = 1 - smooth((kelvin - 272) / 12)
          const height = (0.46 + reach * 1.79) * (1 - cool * (0.92 - 0.75 * reach ** 3))
          low ??= rivals(site(stand), 'low')
          shrub ??= shrubby(low)
          if (!shrub.length) continue
          // Without water to spare they keep to hollows.
          if (short > 0 && rand() > 1 - short * (1 - hollow(data, ...owner.to(xx, zz)) ** 2)) continue
          const own = settle(shrub, seed, xx, zz)
          // Young trees need the wood around them. Out in the grass they are eaten.
          if (own >= 0 && natives[own].tree && lot(seed + 131, i, j, t)() < open) continue
          if (own >= 0) emit(xx, zz, heightOf(own, height / 2.25, seed, xx, zz), own, rand())
        }
        for (let t = 0; t < trees; t++) {
          const rand = lot(seed + 73, i, j, t)
          const u = rand(),
            v = rand(),
            xx = (i + u) * plotSide,
            zz = (j + v) * plotSide
          if (!mine(xx, zz)) continue
          // Species shift together in windward groves. Isolated survivors
          // appear between the warmer broadleaf belts and dark conifer stands.
          const species =
            0.41 * grove + 0.59 * noise((X + u * 15) / 42, (Z + v * 19) / 37) + 0.347 * (rand() - 0.5)
          const was = species < 0.238 ? 2 : species > 0.704 ? 3 : species > 0.43 ? 0 : 1
          // Where it is warm and wet a gap closes fast. The tallest kinds make a
          // roof over all of the wood, and what stands below bears their shade.
          const high = rich > 0 && lot(seed + 107, i, j, t)() < 0.17 * rich
          if (high && !roof) {
            const all = standing(rivals(site(), 'tall'), still)
            const lead = Math.max(...all.map((r) => r.lead))
            const fit = all.filter((r) => r.lead > lead - 2.5),
              top = Math.max(...fit.map((r) => natives[r.species].genome.height_m))
            roof = fit.filter((r) => natives[r.species].genome.height_m > 0.6 * top)
          }
          // In the open a crown has light on all sides, and wind and drought from
          // all sides too: it grows wide and stays low.
          const lone = lot(seed + 113, i, j, t)() < open
          if (lone) {
            const [here, down] = owner.to(xx, zz)
            const wet = Math.max(hollow(data, here, down) ** 2, 1 - smooth((elevation(data, here, down) - sea - 1) / 3))
            if (lot(seed + 127, i, j, t)() * (rare + watered) > rare + watered * wet) continue
            wide ??= spreading((tall ??= standing(rivals(site(0.9 * rich), 'tall'), still)))
            const kind = settle(wide, seed, xx, zz)
            if (kind < 0) continue
            const most = Math.min(1, 11 / natives[kind].genome.height_m)
            emit(xx, zz, most * thrive * heightOf(kind, 0.2 + 0.8 * v, seed, xx, zz), kind, rand())
            continue
          }
          const won = settle(high ? roof! : (tall ??= standing(rivals(site(0.9 * rich), 'tall'), still)), seed, xx, zz, was)
          // No tree that is known lives here.
          if (won < 0) continue
          const kind = won
          const large = 3.2 + 11.8 * rand() + 3.8 * cohorts + 3.1 * stand
          // The wood sends its young out first.
          const age = 1 - (1 - smooth((stand + 0.25 * v) / 0.4)) * 0.75
          const height =
            age *
            thrive *
            (kind < 4 ? large * (kind === 3 ? 0.789 : 1) : heightOf(kind, large / 20, seed, xx, zz))
          emit(xx, zz, height, kind, rand())
          if (height > 5 && d < 2600) {
            // Seeds lodge between roots, where nothing grazes or washes them away.
            const own = lot(seed + 101, Math.round(xx * 8), Math.round(zz * 8), 0)
            const around = Math.floor(own() * own() * 4.4 * (1 - 0.55 * stand))
            low ??= rivals(site(stand), 'low')
            const woody = (below ??= low.filter((r) => !natives[r.species].tree))
            for (let q = 0; q < around; q++) {
              const way = 6.283185 * own(),
                off = 0.35 + 0.035 * height * (0.6 + 1.1 * own()),
                grow = 0.25 + 0.6 * own(),
                shape = own()
              const a = xx + Math.cos(way) * off,
                b = zz + Math.sin(way) * off
              const kind = settle(woody, seed, a, b)
              if (kind >= 0) emit(a, b, heightOf(kind, grow, seed, a, b), kind, shape)
            }
          }
          if (!floored(data) || height <= 9 || stand <= 0.22 || d >= 4200)
            continue
          // Seed a small cohort in the lee of established trees.
          if (rand() > (0.116 + 0.23 * cohorts) * sparse) continue
          const azimuth = rand() * Math.PI * 2
          const apart = 1.6 + 0.224 * height * rand()
          const birth = rand()
          const cohort = 1 + Math.floor(rand() * 4.71)
          for (let q = 0; q < cohort; q++) {
            const bearing = azimuth + 1.33 * (rand() - 0.5)
            const away = apart * (0.58 + rand() * 1.61)
            const childX = xx + Math.cos(bearing) * away,
              childZ = zz + Math.sin(bearing) * away
            const young = rand() < 0.32 + 0.36 * birth
            // Seedlings of the wood itself, or what else lives in its shade.
            const specimen = young ? kind : settle((below ??= (low ??= rivals(site(stand), 'low')).filter((r) => !natives[r.species].tree)), seed, childX, childZ)
            const pick = rand()
            const age = young ? 0.194 + 0.152 * birth + 0.166 * rand() : 0.082 + 0.059 * rand()
            const shape = rand()
            const [here, down] = owner.to(childX, childZ)
            if (clearance(data, here, down) < 3 || !read.go(here, down)) continue
            if (read.trees(climate) < 0.14) continue
            if (specimen < 0) continue
            emit(
              childX,
              childZ,
              young ? Math.min(age * height, 8.4) : heightOf(specimen, pick, seed, childX, childZ),
              specimen,
              shape,
            )
          }
        }
      }
    }
  }
  pack()
  return { patches: records, shade, size, bands }
}

// Mid-distance clumps follow broad moisture streaks, with a short reach
// downwind. Sample every off-centre stem on its own triangle. A cluster can
// straddle a grid edge without the lattice outline showing through.
/** Records of a square of `bedSide` metres, by its column and row. `dead`: with
 * the shared clumps of dry scrub, where no grown shrubs stand. `grassy`: with
 * tufts, where no single blades reach that far. */
export function undergrowth(data: LandData, dead = true, grassy = true) {
  const { theme, seed, sea = -Infinity } = data
  const noise = lattice(seed + 539),
    read = reading(data),
    strawy = drying(data),
    frosted = frostTest(data),
    land = (x: number, z: number) => elevation(data, x, z)
  const floor = floored(data)
  const low = floor && grassy ? banks(data) : undefined
  return (i: number, j: number) => {
    const list: number[] = []
    // A bank drifts <1.48 m. The ellipses below reach at most 2.798 m.
    const bounds = plotBounds(data, i * bedSide, j * bedSide, bedSide, plantingRim)
    if (bounds?.submerged) return list
    const gentle = !!bounds?.gentle
    low?.(i, j, list, gentle)
    if (!read.go((i + 0.5) * bedSide, (j + 0.5) * bedSide) || read.pool() > 0.6) return list
    const rand = lot(seed + 11, i, j, 0)
    const life = sown(
      data,
      (i + 0.5) * bedSide,
      (j + 0.5) * bedSide,
      read.cover(5),
      read.moist(),
      read.laid(),
    )
    const dry = parched(data, read.moist())
    if (dry && !dead) return list
    const straw = strawy(read)
    const density = life * (1 - clamp(read.rock())) * (1 - read.cover(6)) * (dry ? 0.021 : 0.098)
    const count = Math.min(100, Math.floor(rand() + bedSide * bedSide * density))
    for (let q = 0; q < count; q++) {
      const x0 = (i + rand()) * bedSide,
        z0 = (j + rand()) * bedSide
      const warp = noise(x0 * 0.031, z0 * 0.047) * 13
      const patch =
        0.48 * noise((x0 + warp) * 0.011, z0 * 0.022) +
        0.32 * noise(z0 * 0.103, (x0 + z0) * 0.071) +
        0.2 * rand()
      const belt = smooth((patch - 0.362) / 0.32)
      if (rand() > belt) continue
      const short = thirst(read.moist())
      if (short > 0 && rand() > 1 - short * (1 - 0.6 * hollow(data, x0, z0))) continue
      const drySeason = dry || ((data.globe || theme !== 'marsh') && rand() < Math.max(0.128, 0.9 * straw))
      const kind = drySeason ? 6 : rand() > 0.76 ? 7 : 5
      const reach = 0.628 + rand() * 2.17
      const population = 2 + Math.floor(rand() * ((floor ? 5 : 8) + (floor ? 9 : 14) * belt))
      const rotation = rand() * 6.2832,
        c = Math.cos(rotation),
        s = Math.sin(rotation)
      for (let p = 0; p < population; p++) {
        const angle = rand() * 6.2832,
          r = rand() * reach
        const east = Math.cos(angle) * r,
          south = Math.sin(angle) * r * 0.441
        const a = x0 + east * c + south * s,
          b = z0 + east * s - south * c
        if (clearance(data, a, b) <= 0 || !read.go(a, b)) continue
        const h = elevation(data, a, b)
        if (h > 1720 || h < sea - 0.4 || read.pool() > (kind === 7 ? 0.35 : -0.08)) continue
        const roll = seeded(seed, a, b)
        if ((!gentle && roll < barren(data, a, b, read.cover(7))) || frosted(read, land, a, b, roll)) continue
        if (seeded(seed ^ 0x3b1, a, b) < beach(data, h, read.cover(5))) continue
        const height = (0.124 + 0.562 * rand()) * (0.73 + 0.355 * belt)
        list.push(a, h, b, height, read.at.s, read.at.t, rand(), kind + 0.4 * straw)
      }
    }
    return list
  }
}

// Project the trees from their actual root positions. Rasterize a continuous,
// tapered footprint, so a low sun cannot quantize into a row of dark dots.
// Four bytes a texel: shade of the sun, crowns overhead, how high above
// the ground the sunbeam is cut off, and the mean shade at the foot.
export function castCrowns(...input: Parameters<typeof castingCrowns>) {
  finish(castingCrowns(...input))
}
/** The same, with a pause after each patch. */
export function* castingCrowns(
  patches: readonly { trees: Float32Array }[],
  shade: Uint8Array,
  size: number,
  x: number,
  y: number,
  z: number,
  [east, south]: readonly [number, number] = [0, 0],
  held: Shading = () => null,
) {
  const scale = size / coverExtent
  const dx = -x / Math.max(0.145, y),
    dz = -z / Math.max(0.145, y)
  for (let i = 0; i < shade.length; i += 4) shade[i] = shade[i + 2] = 0
  if (y <= 0) return
  const slope = dz ? dx / dz : 0
  const across = Math.sqrt(1 + slope * slope)
  for (const { trees } of patches) {
    yield
    const left = held(trees)
    for (let k = 0; k < trees.length; k += 8) {
      const a = (trees[k] - east) * scale + 0.5 * (size - 1),
        b = (trees[k + 2] - south) * scale + 0.5 * (size - 1)
      const height = trees[k + 3],
        h = height * scale
      const vx = dx * h,
        vz = dz * h
      const shape = trees[k + 7]
      const cone = shape < 3
      const r =
        0.59 +
        h *
          (shape >= grown
            ? Math.min(1, 0.9 * spread[shape])
            : shape === 3
              ? 0.294
              : shape === 4
                ? 0.68
                : 0.224)
      // Width is linear in t. Each side of the footprint therefore
      // reaches its extreme at the root or tip, even for a low sun.
      const root = cone ? r : 0.63 * r,
        tip = r * (cone ? 1 - 0.69 : 0.63 + 0.34)
      const x0 = Math.max(0, Math.ceil(a + Math.min(-root, vx - tip))),
        x1 = Math.min(size - 1, a + Math.max(root, vx + tip))
      const z0 = Math.max(0, Math.ceil(b + Math.min(-root, vz - tip))),
        z1 = Math.min(size - 1, b + Math.max(root, vz + tip))
      if (x0 > x1 || z0 > z1) continue
      const inv = 1 / (vx * vx + vz * vz + 0.00001)
      const leafy = left ? left[k / 8] : 1,
        opacity = Math.min(1, h / 0.98) * leafy
      // Long diagonals leave large empty corners. A covered pixel lies
      // within r of the projected line, or r * across along its row.
      // For short spans, scanning the whole row costs less.
      const trim = Math.abs(vx) > 3 && Math.abs(vz) > 2
      const span = r * across
      for (let iy = z0; iy <= z1; iy++) {
        const v = iy - b,
          dot = v * vz,
          row = iy * size
        let start = x0,
          end = x1
        if (trim) {
          const centre = a + v * slope
          start = Math.max(start, Math.floor(centre - span))
          end = Math.min(end, Math.ceil(centre + span))
        }
        for (let ix = start; ix <= end; ix++) {
          const u = ix - a,
            projection = u * vx + dot
          // Behind the root t is zero. The beam cuts no height here.
          if (projection <= 0) {
            const d = u * u + v * v
            if (d < root * root) {
              const at = (row + ix) * 4
              shade[at] = Math.max(shade[at], (1 - d / (root * root)) * 0.81 * opacity * 255)
            }
            continue
          }
          const t = Math.min(1, projection * inv)
          const s = u - t * vx,
            q = v - t * vz
          const width = cone ? r * (1 - 0.69 * t) : r * (0.63 + 0.34 * t)
          const distance = s * s + q * q,
            reach = width * width
          if (distance >= reach) continue
          const strength = 1 - distance / reach
          const at = 4 * (row + ix)
          shade[at] = Math.max(shade[at], strength * (0.81 - 0.31 * t) * opacity * 255)
          shade[at + 2] = Math.max(shade[at + 2], (Math.min(1, 2 * strength) * leafy * t * height * 255) / overtopping)
        }
      }
    }
  }
}

// Low grass between the taller colonies. Jittered, terrain-anchored clumps
// share one instanced draw with the understory. Each world cell owns its
// seed, separate from the survey grid and the camera's active window.
function banks(data: LandData) {
  const read = reading(data)
  const strawy = drying(data)
  const frosted = frostTest(data)
  const land = (x: number, z: number) => elevation(data, x, z)
  const field = lattice(data.seed ^ 0xa381)
  const pitch = 1.48
  /** Cells that start in square `k`, along one axis. */
  const first = (k: number) => Math.ceil((k * bedSide) / pitch)
  return (column: number, row: number, list: number[], gentle: boolean) => {
    for (let j = first(row); j < first(row + 1); j++)
      for (let i = first(column); i < first(column + 1); i++) {
        const seed = random(data.seed ^ Math.imul(i, 0xc01adc71) ^ Math.imul(j, 0xa038b9ef))
        const east = (i + seed()) * pitch,
          south = (j + seed()) * pitch
        if (clearance(data, east, south) < 2.1 || !read.go(east, south) || read.pool() > -0.08) continue
        const h = elevation(data, east, south)
        if (seed() < beach(data, h, read.cover(5))) continue
        const rock = read.rock()
        const green = data.biomes ? read.cover(0) + read.cover(1) + 0.72 * read.cover(2) : 1
        const bend = field(east * 0.014, south * 0.021) * 6.83
        const streak =
          0.53 * field((east - south * 0.49) * 0.119, south * 0.061 + bend) +
          0.37 * field(south * 0.037, east * 0.024) +
          0.1 * seed()
        const density = smooth((streak - 0.284) * 2.68)
        const vitality = smooth(green * 2.47) * (1 - smooth((h - 1430) / 341)) * (1 - clamp(rock))
        // Clumps crowd in patches with open ground between, large ones in the middle.
        if (seed() > 1.4 * vitality * density * density) continue
        const roll = seeded(data.seed, east, south)
        if ((!gentle && roll < barren(data, east, south, read.cover(7))) ||
          frosted(read, land, east, south, roll)) continue
        const height = (0.184 + 0.386 * density) * (0.72 + 0.588 * seed())
        // The shader reads how dry it stands from the fraction of its kind.
        const straw = 0.4 * strawy(read)
        list.push(east, h, south, height, read.at.s, read.at.t, seed(), (seed() < 0.34 ? 9 : 8) + straw)
      }
  }
}
