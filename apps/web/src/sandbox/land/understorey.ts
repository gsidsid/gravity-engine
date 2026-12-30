import { beach, clearance, clamp, lattice, random, smooth, crowded, sowing, elevation, type LandData } from './field.ts'
import type { Company } from './company.ts'
import { reading } from './reading.ts'
import { plotBounds } from './shorePlants.ts'
import type { Ahead } from './seedAhead.ts'
import type { PlotPriority } from './motionDetail.ts'
import { maskSize, maskExtent } from './groundcover.ts'
import type { Built, Slices } from '../view/slices.ts'

// World-anchored turf is the short growth between the existing flowering
// colonies. Keep each seeded 8 m tile while it intersects the moving view.
// The data layout is shared with the tall grass and detailed tree pass.
type Woodland = readonly { x: number; z: number; trees: Float32Array }[]
const heathReach = 54
export const floorReach = 43
export function woodlandFloor(data: LandData, company?: Company) {
  const { axis, south: down = axis, biomes } = data
  const n = axis.length,
    ground = reading(data),
    seed = sowing(data),
    noise = lattice(seed ^ 0xab921)
  return function tile(i: number, j: number, heath: boolean) {
    const grass: number[] = [],
      ferns: number[] = [],
      fallen: number[] = []
    const rnd = random(
      seed ^ Math.imul(i, 0x534dd261) ^ Math.imul(j, 0x621f03a7) ^ (heath ? 0xac23a : 0),
    )
    const side = heath ? 4 : 10,
      pitch = 8 / side
    for (let k = 0; k < side * side; k++) {
      const x = i * 8 + ((k % side) + rnd()) * pitch,
        z = j * 8 + (Math.floor(k / side) + rnd()) * pitch
      if (
        x < axis[0] ||
        z < down[0] ||
        x >= axis[n - 1] ||
        z >= down[n - 1] ||
        clearance(data, x, z) < (heath ? 1.5 : 0.9)
      )
        continue
      ground.go(x, z)
      if (ground.pool() > -0.06) continue
      const h = elevation(data, x, z)
      if (biomes && rnd() < beach(data, h, ground.cover(5))) continue
      const slope = Math.max(
        Math.abs(elevation(data, x + 8, z) - h) / 8,
        Math.abs(elevation(data, x, z + 8) - h) / 8,
      )
      const wet = ground.moist()
      const stone = ground.rock()
      const woods = biomes ? ground.cover(1) : 0.5
      const green = biomes
        ? ground.cover(0) + woods + 0.58 * ground.cover(3)
        : 1
      const vigor =
        smooth(green * 2.3) *
        (1 - smooth((h - 1560) / 520)) *
        (1 - smooth((slope - 0.31) / 0.51)) *
        (1 - 0.64 * stone)
      const warp = noise(x * 0.063, z * 0.083) * 2.97
      const pocket =
        0.44 * noise(x * 0.11 + warp, z * 0.167) +
        0.33 * noise((x + 0.67 * z) * 0.31, z * 0.349) +
        0.23 * noise(z * 0.89, x * 0.54)
      const spread = smooth((pocket - 0.21) / 0.573)
      if (rnd() > clamp(vigor * (0.77 + 0.84 * spread))) continue
      const { s: u0, t: v0 } = ground.at
      const gold = clamp(0.67 * noise(z * 0.086, x * 0.146) + 0.35 * rnd() + 0.2 * (0.44 - wet))
      const height = (0.49 + 0.94 * spread) * (0.76 + 0.44 * rnd())
      const dense = smooth(
        (0.62 * noise((x - 0.51 * z) * 0.095, z * 0.12) + 0.38 * pocket - 0.338) / 0.37,
      )
      if (heath) {
        // A second, lower-frequency population carries the canopy floor
        // through the approach. Warm light and rain accumulate differently
        // across these broad colonies and the short blades between them.
        const edge = noise(0.067 * z + 0.42 * warp, -0.052 * x + 0.03 * z)
        const mass = smooth(0.12 + 0.719 * dense + 0.71 * edge - 0.25)
        if (rnd() < 0.28 + 0.68 * mass) {
          grass.push(
            x,
            h,
            z,
            (0.394 + 0.578 * mass + 0.415 * spread) * (0.641 + 0.71 * rnd()),
            u0,
            v0,
            rnd(),
            gold,
          )
        }
        continue
      }
      grass.push(x, h, z, height, u0, v0, rnd(), gold)
      // Ferns live in shade, and a few trees in grass make none. In the open they need ground that never dries.
      if (rnd() < (0.024 * smooth((woods - 0.1) / 0.3) + 0.183 * woods * woods + 0.063 * smooth((wet - 0.62) / 0.25)) * dense) {
        const tall = (0.4 + 0.91 * rnd()) * (0.56 + 0.66 * spread),
          own = rnd()
        // The richer the wood, the more kinds stand between each other.
        const mixed = company ? 90 * crowded(ground.kelvin(), wet, ground.pool()) * woods : 0
        const kind = company ? company.kind('fern', x + mixed * (rnd() - 0.5), z + mixed * (rnd() - 0.5)) : -1
        if (!company) ferns.push(x, h, z, tall, u0, v0, own, gold)
        else if (kind >= 0) {
          // Where winter never stops them, leaves fill every place below the trees.
          const full = 0.4 + 0.6 * crowded(ground.kelvin(), wet, ground.pool()) * woods
          if (own < full) ferns.push(x, h, z, company.height(kind, own / full, x, z), u0, v0, (own * 97) % 1, kind)
        }
      }
      if (rnd() < 0.0062 * woods * woods && slope < 0.22 && clearance(data, x, z) > 3.8)
        fallen.push(x, h, z, 0.43 + 1.07 * rnd(), u0, v0, rnd(), gold)
    }
    return {
      grass: Float32Array.from(grass),
      ferns: Float32Array.from(ferns),
      fallen: Float32Array.from(fallen),
    }
  }
}

export function thickets(
  data: LandData,
  groves: Woodland,
  rooted = (kind: number) => kind < 4,
  company?: Company,
  heathContactsOnly = false,
  ready?: Ahead,
) {
  const { biomes } = data, tile = woodlandFloor(data, company)
  let cache = new Map<number, ReturnType<typeof tile>>()
  return function* (x: number, y: number, z: number, angle: number | null, close = true, priority?: PlotPriority) {
    const near: number[] = [],
      far: number[] = [],
      bracken: number[] = [],
      debris: number[] = [],
      roots: number[] = [],
      heath: number[] = [],
      shoots: number[] = []
    const ax = angle === null ? 0 : Math.cos(angle * 0.25),
      az = angle === null ? 0 : Math.sin(angle * 0.25)
    const next = new Map<number, ReturnType<typeof tile>>()
    const i0 = Math.floor(x / 8),
      j0 = Math.floor(z / 8)
    function fill(list: Float32Array, out: number[], limit: number, coarse?: number[], radius = 0) {
      for (let k = 0; k < list.length; k += 8) {
        const a = list[k] - x,
          b = list[k + 2] - z,
          c = list[k + 1] - y
        const range = a * a + b * b + c * c
        if (range > limit * limit || a * ax + b * az < -9) continue
        const bank = coarse && range > radius * radius ? coarse : out
        for (let q = k; q < k + 8; q++) bank.push(list[q])
      }
    }
    // The two density bands are separate caches. A forward camera pays
    // for full-resolution blades over only the nearest visible tiles.
    for (const shrubs of [false, true]) {
      if (!close && !shrubs) continue
      // When the shelf draws the actual bushes, only floorContacts uses
      // this heath. Its horizontal limit is 54 m plus half a tile diagonal.
      const mask = shrubs && heathContactsOnly
      const reach = !shrubs ? 49 : mask ? heathReach + 7 : 97
      const cells = !shrubs ? 6 : mask ? Math.ceil(reach / 8) : 12
      for (let j = j0 - cells; j <= j0 + cells; j++)
        for (let i = i0 - cells; i <= i0 + cells; i++) {
          const a = (i + 0.5) * 8 - x,
            b = (j + 0.5) * 8 - z
          if (a * a + b * b > reach * reach) continue
          const key = 2 * ((i + 8192) * 16384 + j + 8192) + (shrubs ? 1 : 0),
            saved = cache.get(key)
          if (a * ax + b * az < -15) {
            if (saved) next.set(key, saved)
            continue
          }
          if (!saved) {
            // In a grown wood this band contributes only its contact
            // marks. Even at grazing sun a mark reaches less than 6 m.
            if (mask && priority && !priority(i, j, 8, 8, 12)) continue
            const bounds = plotBounds(data, i * 8, j * 8, 8)
            if (bounds) {
              if (biomes && bounds.submerged) continue
              // Reject only if even the closest 3D point on the entire
              // tile lies beyond fill's longest range. Records use f32.
              const dy = Math.max(0, Math.fround(bounds.low) - y, y - Math.fround(bounds.high))
              const dx = Math.max(0, Math.fround(i * 8) - x, x - Math.fround(i * 8 + 8))
              const dz = Math.max(0, Math.fround(j * 8) - z, z - Math.fround(j * 8 + 8))
              const range = shrubs ? 91 : floorReach
              if (dx * dx + dy * dy + dz * dz > range * range + 0.01) continue
            }
          }
          const bed = saved ?? ready?.floor(i, j, shrubs) ?? tile(i, j, shrubs)
          next.set(key, bed)
          if (!saved) yield
          if (shrubs) fill(bed.grass, shoots, 91, heath, 19)
          else {
            fill(bed.grass, near, 32, far, 11.6)
            fill(bed.ferns, bracken, 38)
            fill(bed.fallen, debris, floorReach)
          }
        }
    }
    cache = next
    // Wood fibres grow from the very same trunk records, including species,
    // heading and scale, not a second estimate of the forest distribution.
    // Keep the contacts on every side, even when only a turning camera
    // brings the trunk itself into view. The field blends to the wider
    // canopy map before this ring ends.
    const footprint = (0.5 * maskExtent + 8) ** 2
    for (const p of groves) {
      if (Math.abs(p.x - x) > 274 || Math.abs(p.z - z) > 274) continue
      const trees = p.trees
      for (let i = 0; i < trees.length; i += 8) {
        if (!rooted(trees[i + 7])) continue
        const a = trees[i] - x,
          b = trees[i + 2] - z
        if (a * a + b * b > footprint) continue
        for (let q = i; q < i + 8; q++) roots.push(trees[q])
      }
    }
    return { near, far, bracken, debris, roots, heath, shoots }
  }
}
export type Floor = Built<ReturnType<typeof thickets>>

// Add local, world-fixed contact traces to the receiver already maintained
// for taller grass. Broad tree occlusion is handled by the canopy texture.
export function* floorContacts(
  field: Uint8Array,
  floor: Floor,
  cx: number,
  cz: number,
  sun: { x: number; y: number; z: number },
): Slices<void> {
  const scale = maskSize / maskExtent
  const dx = -sun.x / Math.max(0.16, sun.y),
    dz = -sun.z / Math.max(0.16, sun.y)
  function mark(x: number, z: number, r: number, occlusion: number, shadow: number) {
    const px = (x - cx) * scale + (maskSize - 1) * 0.5,
      pz = (z - cz) * scale + (maskSize - 1) * 0.5
    const radius = Math.max(0.795, r * scale)
    const left = Math.max(0, Math.ceil(px - radius)),
      right = Math.min(maskSize - 1, Math.floor(px + radius))
    const last = Math.min(maskSize - 1, Math.floor(pz + radius))
    const inv = 1 / (radius * radius)
    for (let j = Math.max(0, Math.ceil(pz - radius)); j <= last; j++) {
      const base = 1 - (j - pz) * (j - pz) * inv
      let k = (left + j * maskSize) * 2
      for (let i = left; i <= right; i++, k += 2) {
        const weight = base - (i - px) * (i - px) * inv
        if (weight * shadow > field[k]) field[k] = weight * shadow
        if (weight * occlusion > field[k + 1]) field[k + 1] = weight * occlusion
      }
    }
  }
  for (const line of [
    floor.near,
    floor.far,
    floor.bracken,
    floor.roots,
    floor.debris,
    floor.heath,
    floor.shoots,
  ]) {
    for (let i = 0; i < line.length; i += 8) {
      if (i % 2048 === 0) yield
      const x = line[i],
        z = line[i + 2],
        h = line[i + 3],
        seed = line[i + 6]
      if (line === floor.heath || line === floor.shoots) {
        const d2 = (x - cx) * (x - cx) + (z - cz) * (z - cz)
        if (d2 > heathReach * heathReach) continue
        mark(x, z, h * 0.51, 117, 58)
        mark(x + dx * 0.393 * h, z + dz * 0.393 * h, h * 0.575, 0, 129)
      } else if (line === floor.roots) {
        mark(x, z, 0.119 * h, 214, 181)
        for (let j = 0; j < 4; j++) {
          const a = seed * 6.283 + j * 2.4
          const r = h * (0.17 + 0.024 * Math.sin(29.11 * seed + j * 1.9))
          const t = h * (0.29 + 0.165 * j)
          mark(x + dx * t + r * Math.sin(a), z + dz * t + r * Math.cos(a), r, 0, 73)
        }
      } else if (line === floor.debris) {
        const a = seed * Math.PI * 2
        for (let j = -8; j <= 8; j++)
          mark(x + h * j * 0.21 * Math.cos(a), z + h * j * 0.21 * Math.sin(a), h * 0.283, 177, 195)
      } else if (line === floor.bracken) {
        mark(x, z, h * 0.46, 148, 117)
        mark(x + dx * 0.4 * h, z + dz * 0.4 * h, h * 0.446, 0, 119)
      } else mark(x, z, 0.439 * h, 41, 48)
    }
  }
}
