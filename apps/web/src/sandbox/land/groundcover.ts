import { soaked, type Company } from './company.ts'
import {
  beach,
  clearance,
  clamp,
  lattice,
  random,
  smooth,
  sowing,
  sown,
  parched,
  elevation,
  barren,
  hollow,
  thirst,
  type LandData,
} from './field.ts'
import { locate } from './detail.ts'
import { frostTest } from './frost.ts'
import { reading } from './reading.ts'
import { plantingRim, plotBounds } from './shorePlants.ts'
import type { HerbBeds } from './herbBeds.ts'
import type { PlotPriority } from './motionDetail.ts'
import type { Ahead } from './seedAhead.ts'
import type { Slices } from '../view/slices.ts'

// Each seed belongs to one persistent world cell. Regenerating a nearby
// window retains the same flowers, shape, height and wind phase in the overlap.
/** With `company`, records name a kind to grow. Without, they hold a colour for the shared shapes. */
export function nursery(data: LandData, company?: Company, withGrass = true, ready?: Ahead) {
  const { axis, south: down = axis, theme, biomes } = data
  const n = axis.length
  const seed = sowing(data)
  const soil = lattice(seed + 11041),
    ground = reading(data),
    footing = reading(data),
    frosted = frostTest(data),
    land = (x: number, z: number) => elevation(data, x, z)
  const sea = data.sea ?? -Infinity
  const ice = theme === 'ice' && !data.globe,
    dry = !data.globe && parched(data, 1)
  const space = 2.75
  const limit = axis[n - 1],
    end = down[n - 1]
  const span = space * 4
  function sow(col: number, row: number, distant = false) {
    const grasses: number[] = [],
      flowers: number[] = [],
      reeds: number[] = []
    // Grass roots shift by at most (0.91 + 2.42 + 1.12) / 2 m.
    const x0 = col * span, z0 = row * span
    const bounds = plotBounds(data, x0, z0, span, plantingRim)
    const skipGrass = (!withGrass || distant) && !data.town && !data.port &&
      x0 - 3 >= axis[0] && x0 + span + 3 < limit && z0 - 3 >= down[0] && z0 + span + 3 < end &&
      (sea === -Infinity || (bounds && bounds.low > sea - 0.5))
    if (bounds?.submerged)
      return { grasses: new Float32Array(), flowers: new Float32Array(), reeds: new Float32Array() }
    for (let j = 4 * row; j < 4 * row + 4; j++)
      for (let i = 4 * col; i < 4 * col + 4; i++) {
        const site = Math.imul(i, 0x48174813) ^ Math.imul(j, 0x37787ddb) ^ seed
        // Keep a flower clump together. Select whole seed cells before
        // asking about the soil, without advancing their random sequence.
        if (distant && (Math.imul(site ^ (site >>> 16), 0x85ebca6b) >>> 29) !== 0) continue
        const rand = random(site)
        const a = (i + rand()) * space,
          b = (j + rand()) * space
        if (a < axis[0] || b < down[0] || a >= limit || b >= end) continue
        ground.go(a, b)
        const weight = (channel: number, fallback: number) =>
          biomes ? ground.cover(channel) : fallback
        const h = elevation(data, a, b)
        if (rand() < beach(data, h, weight(5, 0))) continue
        // In still water only what lives in water stands, in beds of its own.
        const pool = ground.pool(),
          drowned = pool > -0.08
        if (pool > 0.8) continue
        const rock = ground.rock()
        const meadow = weight(0, dry || ice ? 0 : 0.72)
        const woods = weight(1, dry || ice ? 0 : 0.23)
        const wet = weight(2, theme === 'marsh' ? 0.9 : 0)
        const steppe = weight(3, dry ? 0.18 : 0.09),
          scrub = weight(4, dry ? 0.32 : 0)
        const shore = 1 - smooth((Math.abs(h - sea - 0.3) - 0.44) / 2.5)
        const thicket =
          0.63 * soil((a + 0.73 * b) * 0.078, (b - a * 0.4) * 0.183) + 0.37 * soil(a * 0.388, b * 0.239)
        const fertility = clamp(meadow * 1.9 + woods * 0.9 + wet * 0.64 + steppe * 0.72 + scrub * 0.48)
        const blossom = smooth((0.49 * soil(a * 0.058, b * 0.081) + 0.51 * thicket - 0.332) / 0.393)
        const life = sown(data, a, b, weight(5, dry ? 0.7 : 0), ground.moist(), ground.laid())
        const density = life * (0.09 + 1.22 * smooth((thicket - 0.207) / 0.533)) * (1 - 0.59 * rock)
        const hue = soil((a + 0.29 * b) * 0.24, b * 0.197)
        const color = soil(a * 0.153, b * 0.097)
        // Re-evaluate the local triangle after jitter. The vertex shader applies
        // exactly the same diagonal to the optional high-resolution heightfield.
        function plant(items: number[], east: number, south: number, height: number, kind: number) {
          if (
            clearance(data, east, south) <= 0 ||
            east < axis[0] ||
            east >= limit ||
            south < down[0] ||
            south >= end
          )
            return
          // Grass has its own worker in a meadow. Advance exactly the same
          // births without building the discarded stems and texture UVs.
          if (items === grasses && (!withGrass || distant)) {
            if (sea === -Infinity || elevation(data, east, south) + height >= sea - 0.52) rand()
            return
          }
          const col = locate(axis, east),
            row = locate(down, south)
          const s = (east - axis[col]) / (axis[col + 1] - axis[col]),
            t = (south - down[row]) / (down[row + 1] - down[row])
          const y = elevation(data, east, south)
          if (y + height < sea - 0.52) return
          if (company && items !== grasses) {
            footing.go(east, south)
            const roll = rand()
            if ((!bounds?.gentle && roll < barren(data, east, south)) ||
              frosted(footing, land, east, south, roll)) return
          }
          items.push(east, y, south, height, (col + s + 0.5) / n, (row + t + 0.5) / n, rand(), kind)
        }
        const seedlings =
          clamp(shore + 0.979 * wet + scrub * 1.53 + (dry ? 0.066 : 0)) *
          (drowned ? (1 - smooth((pool - 0.08) / 0.3)) * smooth((soil(a * 0.041 + 7.3, b * 0.037) - 0.42) / 0.16) : 1)
        const shrubs = Math.floor(rand() + seedlings * 8.3 * smooth((thicket - 0.351) / 0.418))
        for (let l = 0; l < shrubs; l++) {
          const marsh = shore > 0.1 || wet > 0.225
          if (company) {
            const east = a + (rand() - 0.5) * 2.26,
              south = b + (rand() - 0.5) * 1.79
            const { moist, marsh: share } = company.read(east, south)
            const flooded = shore > 0.1 || rand() < soaked(moist, share)
            // Few low bushes, and reeds only where the ground is soaked.
            if (!flooded && (marsh || rand() > 0.12)) continue
            const kind = company.kind(flooded ? 'wet' : 'low', east, south)
            if (kind >= 0) plant(reeds, east, south, company.height(kind, rand(), east, south), kind)
            continue
          }
          plant(
            reeds,
            a + (rand() - 0.5) * 2.26,
            b + (rand() - 0.5) * 1.79,
            (marsh ? 0.76 + rand() * 1.18 : 0.29 + rand() * 0.72) * (0.78 + 0.38 * thicket),
            marsh ? 1 : 0,
          )
        }

        if (drowned) continue
        if (company) {
          // Grass leaves cold and dry ground open. What is low and slow lives
          // there: mats where it freezes, tussocks in hollows where it is dry.
          const { moist } = company.read(a, b)
          const open = 1 - clamp(1.6 * fertility),
            short = thirst(moist)
          const many =
            life *
            open *
            (1 - 0.6 * rock) *
            (1 - weight(6, ice ? 1 : 0)) *
            (1 - 0.85 * weight(7, 0)) *
            (0.25 + 2.6 * smooth((thicket - 0.3) / 0.4)) *
            (1 - short + short * (0.03 + 0.6 * hollow(data, a, b) ** 2))
          for (let l = Math.floor(rand() + many); l > 0; l--) {
            const east = a + (rand() - 0.5) * 2.6,
              south = b + (rand() - 0.5) * 2.6
            const kind = company.kind('low', east, south)
            if (kind >= 0) plant(reeds, east, south, company.height(kind, rand(), east, south), kind)
          }
        }

        const shoots = Math.floor(rand() + density * fertility * (dry ? 21 : 36) * (1 - 0.77 * shore))
        // A discarded blade consumes six draws if all possible roots are
        // within the survey, clear of construction and above the sea floor.
        if (skipGrass) for (let l = 0; l < 6 * shoots; l++) rand()
        for (let l = 0; !skipGrass && l < shoots; l++) {
          const high = (0.19 + 0.358 * rand()) * (0.78 + 0.68 * thicket) * (dry ? 0.84 : 1)
          const local = 0.91 + thicket * 2.42 + rand() * 1.12
          plant(
            grasses,
            a + (rand() - 0.5) * local,
            b + (rand() - 0.5) * local,
            high,
            clamp(0.71 * hue + 0.29 * rand() + 0.17 * steppe - 0.2 * wet),
          )
        }
        const richness =
          (theme === 'meadow' || company ? 1 : dry ? 0.16 : 0.41) *
          clamp(2.8 * meadow + 0.47 * woods + 0.62 * steppe + (company ? 0.9 * wet : 0))
        const clusters = Math.floor(rand() + richness * (company ? 2.8 : 5.93) * blossom * density)
        for (let l = 0; l < clusters; l++) {
          const east = a + (rand() - 0.5) * 2.5,
            south = b + (rand() - 0.5) * 3.1
          const palette = clamp(0.74 * color + 0.26 * rand())
          const count = 1 + Math.floor(rand() * 4)
          const kind = company ? company.kind('bloom', east, south) : -1
          if (company && kind < 0) continue
          for (let s = 0; s < count; s++) {
            if (company) {
              const x = east + (rand() - 0.5) * 1.5,
                z = south + (rand() - 0.5) * 1.5
              plant(flowers, x, z, company.height(kind, rand(), x, z), kind)
              continue
            }
            plant(
              flowers,
              east + (rand() - 0.5) * 0.86,
              south + (rand() - 0.5) * 1.01,
              0.27 + 0.29 * rand() + 0.21 * blossom,
              palette,
            )
          }
        }
      }
    return {
      grasses: Float32Array.from(grasses),
      flowers: Float32Array.from(flowers),
      reeds: Float32Array.from(reeds),
    }
  }
  // Cache small world-anchored blocks. A flight updates only the entering
  // strip, never reseeding the entire disk as it crosses a cell boundary.
  let cache = new Map<string, ReturnType<typeof sow>>()
  function* nearby(x: number, z: number, east = 0, south = 0, radius = Infinity,
    priority?: PlotPriority,
  ): Slices<Groundcover> {
    const grasses: Float32Array[] = [],
      flowers: Float32Array[] = [],
      reeds: Float32Array[] = []
    const next = new Map<string, ReturnType<typeof sow>>()
    const centerX = Math.floor(x / span),
      centerZ = Math.floor(z / span)
    // Pad the eye's horizontal stock radius by the 8 m camera snap,
    // a whole bed's half diagonal and the furthest jittered stem.
    const limit = radius + (8 + span) * Math.SQRT1_2 + 3
    for (let row = centerZ - 7; row <= centerZ + 7; row++)
      for (let col = centerX - 7; col <= centerX + 7; col++) {
        const dx = (col + 0.5) * span - x,
          dz = (row + 0.5) * span - z
        const d = Math.sqrt(dx * dx + dz * dz)
        if (d > 69) continue
        const key = col + ' ' + row
        const seen = cache.get(key)
        // Keep an extra block of margin behind and to each side. At steep
        // camera pitches or wide fields of view the caller passes zeroes.
        if (d > limit || (east * dx + south * dz < 0.34 * d - 13 && (east || south))) {
          if (seen) next.set(key, seen)
          continue
        }
        // Keep resident roots during a turn. A missing bed may also cast
        // into view from outside the lens at low sun. Only the contact
        // receiver needs that extra reach.
        if (!seen && priority && !priority(col, row, span, radius === Infinity ? 24 : 12, 12)) continue
        const plants = seen ?? ready?.nursery(col, row) ?? sow(col, row)
        next.set(key, plants)
        if (!seen) yield
        reeds.push(plants.reeds)
        if (d < 51) {
          grasses.push(plants.grasses)
          flowers.push(plants.flowers)
        }
      }
    cache = next
    return { grasses, flowers, reeds }
  }
  // The outer ring keeps only one cell in eight. It must never hold up
  // contact shadows or the first full plants below a descending craft.
  let outer = new Map<string, ReturnType<typeof sow>>()
  function* horizon(x: number, z: number, reach: number,
    send?: (i: number, j: number, flowers: Float32Array, reeds: Float32Array) => void,
    priority?: PlotPriority,
  ): Slices<Groundcover> {
    const next = new Map<string, ReturnType<typeof sow>>()
    const flowers: Float32Array[] = [], reeds: Float32Array[] = []
    const r = reach + 2 * span
    const a = Math.floor(x / span), b = Math.floor(z / span)
    // The seed heads nearest the lens get first use of a finite buffer.
    for (let d = 0; d <= Math.ceil(r / span); d++) {
      for (let row = b - d; row <= b + d; row++) {
        const step = Math.abs(row - b) === d ? 1 : 2 * d
        for (let col = a - d; col <= a + d; col += step) {
          if (((col + 0.5) * span - x) ** 2 + ((row + 0.5) * span - z) ** 2 > r * r) continue
          const key = col + ' ' + row, known = outer.get(key)
          // The far seed heads have no contact map. Retain complete
          // beds, including their first-frame identity, through a turn.
          if (!known && priority && !priority(col, row, span, 12, 12)) continue
          const bed = known ?? sow(col, row, true)
          next.set(key, bed)
          send?.(col, row, bed.flowers, bed.reeds)
          if (bed.flowers.length) flowers.push(bed.flowers)
          if (bed.reeds.length) reeds.push(bed.reeds)
          if (!known) yield
        }
      }
      yield
    }
    outer = next
    return { grasses: [], flowers, reeds }
  }
  // The shader remembers a clump's first frame by its array identity.
  // Keep residents through both worker replies and a return to local
  // generation. Copy new clumps so old beds cannot pin whole packets.
  const empty = new Float32Array()
  function receive({ cells }: HerbBeds): Groundcover {
    const next = new Map<string, ReturnType<typeof sow>>()
    const flowers: Float32Array[] = [], reeds: Float32Array[] = []
    for (let k = 0; k < cells.length;) {
      const key = cells[k] + ' ' + cells[k + 1], n = cells[k + 2], m = cells[k + 3]
      k += 4
      const bed = outer.get(key) ?? {
        flowers: n ? cells.slice(k, k + n) : empty,
        reeds: m ? cells.slice(k + n, k + n + m) : empty,
        grasses: empty,
      }
      k += n + m
      if (n) flowers.push(bed.flowers)
      if (m) reeds.push(bed.reeds)
      next.set(key, bed)
    }
    outer = next
    return { flowers, reeds, grasses: [] }
  }
  return Object.assign(nearby, { horizon, receive, sow })
}
export type Groundcover = { grasses: Float32Array[]; flowers: Float32Array[]; reeds: Float32Array[] }
// A shift of one 8 m planting cell moves the contact field exactly 48
// texels. The old fractional shift moved shadows under stationary roots.
export const maskSize = 768,
  maskExtent = 128

// Receiver mask in world metres for nearby pebbles, seed heads and roots.
// The two channels preserve direct extinction and contact shade separately.
export function* contacts(
  field: Uint8Array,
  plants: Groundcover,
  cx: number,
  cz: number,
  sun: { x: number; y: number; z: number },
): Slices<void> {
  field.fill(0)
  const scale = maskSize / maskExtent
  const east = -sun.x / Math.max(0.163, sun.y),
    south = -sun.z / Math.max(0.163, sun.y)
  function* stamp(groups: Float32Array[], spread: number, strength: number) {
    for (const group of groups) {
      yield
      for (let i = 0; i < group.length; i += 8) {
        const x = (group[i] - cx) * scale + maskSize * 0.5 - 0.5,
          z = (group[i + 2] - cz) * scale + maskSize * 0.5 - 0.5
        const h = group[i + 3] * scale
        const vx = h * east,
          vz = h * south,
          inv = 1 / (vx * vx + vz * vz + 0.0001)
        const r = 0.76 + spread * h,
          falloff = 1 / (r * r)
        const amount = Math.min(255, h * 164) * strength
        const i0 = Math.max(0, Math.ceil(x + Math.min(vx, 0) - r)),
          i1 = Math.min(maskSize - 1, Math.floor(x + Math.max(vx, 0) + r))
        const j0 = Math.max(0, Math.ceil(z + Math.min(vz, 0) - r)),
          j1 = Math.min(maskSize - 1, Math.floor(z + Math.max(vz, 0) + r))
        for (let b = j0; b <= j1; b++)
          for (let a = i0; a <= i1; a++) {
            const px = a - x,
              pz = b - z
            const t = clamp((px * vx + pz * vz) * inv)
            const dx = px - t * vx,
              dz = pz - t * vz
            const shadow = 1 - (dx * dx + dz * dz) * falloff
            const contact = 1 - (px * px + pz * pz) * falloff
            const k = (b * maskSize + a) * 2
            field[k] = Math.max(field[k], amount * shadow * (1 - 0.59 * t))
            field[k + 1] = Math.max(field[k + 1], amount * contact)
          }
      }
    }
  }
  yield* stamp(plants.grasses, 0.48, 0.61)
  yield* stamp(plants.flowers, 0.15, 0.42)
  yield* stamp(plants.reeds, 0.32, 0.86)
}
