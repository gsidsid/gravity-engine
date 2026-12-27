import { grown, natives, organs } from '../genesis/natives.ts'
import { bareness, coldSeason, falls } from '../genesis/fall.ts'
import { heightOf, rivals, settle, type Room } from '../genesis/settle.ts'
import { smooth, sowing, type LandData } from './field.ts'
import { reading } from './reading.ts'
import { drying, seasonOf } from './sere.ts'

// Which kind the small plants between grass are: flowers, ferns, low wood and
// what stands in water. The place decides, by warmth, water, soil and shade.

export type Part = 'bloom' | 'fern' | 'low' | 'wet'
const fits: Record<Part, (species: number) => boolean> = {
  // A cactus flowers too, but does not stand in drifts of flowers.
  bloom: (s) => natives[s].genome.bloom > 0.4 && natives[s].genome.height_m < 0.8 && !natives[s].genome.swell,
  // What lives in the shade of trees: ferns, and broad leaves.
  fern: (s) => {
    const { bloom, shade, mat } = natives[s].genome
    return bloom < 0.1 && (natives[s].leaf === organs.frond || (shade > 0.8 && !mat))
  },
  // Taller ones are shrubs, which stand in the records of `scatter.ts`.
  low: (s) => natives[s].genome.height_m < 0.6 && (!fits.bloom(s) || natives[s].genome.mat > 0.15),
  // Leaves that float belong on water, see `scatter.ts`.
  wet: (s) => natives[s].genome.shield < 0.12,
}
/** Ground that a reed can stand in: its roots need water all year. Much rain is
 * not enough, or reeds stand on the dry floor of a wood. */
export const soaked = (moist: number, marsh = 1) =>
  smooth((moist - 0.62) / 0.2) * smooth((marsh - 0.2) / 0.4)

export type Company = ReturnType<typeof company>
export function company(data: LandData) {
  const { axis, south = axis, biomes } = data,
    seed = sowing(data),
    n = axis.length,
    ground = reading(data)
  const known = new Map<string, ReturnType<typeof rivals>>()
  const read = (x: number, z: number) => {
    ground.go(x, z)
    return {
      moist: ground.moist(),
      rock: ground.rock(),
      kelvin: ground.kelvin(),
      // A survey without a yearly mean reads as 200 K.
      yearly: ground.yearly() > 200 ? ground.yearly() : undefined,
      shade: biomes ? ground.cover(1) : 0.3,
      slope: 0,
      marsh: biomes ? ground.cover(2) : undefined,
    }
  }
  return {
    read,
    /** The kind that grows here, or -1. */
    kind(part: Part, x: number, z: number) {
      // What competes changes slowly. Who wins is settled at the very place.
      const key = part + Math.floor(x / 16) + ' ' + Math.floor(z / 16)
      let list = known.get(key)
      if (!list) {
        const room: Room = part === 'wet' ? 'wet' : 'low'
        const x0 = Math.min(axis[n - 1], Math.max(axis[0], (Math.floor(x / 16) + 0.5) * 16)),
          z0 = Math.min(south[n - 1], Math.max(south[0], (Math.floor(z / 16) + 0.5) * 16))
        list = rivals(read(x0, z0), room).filter(
          ({ species: s }) => s >= grown && !natives[s].tree && fits[part](s),
        )
        if (known.size > 6000) known.clear()
        known.set(key, list)
      }
      return settle(list, seed, x, z)
    },
    height: (species: number, age: number, x: number, z: number) => heightOf(species, age, seed, x, z),
  }
}

/** What to add to the kind of a small plant so that shaders know how dry it
 * stands: 0 on fresh ground, 0.4 where all grass is straw. For a tree that
 * drops its leaves, how far the cold season is: 0 in full leaf, 0.4 when bare. */
export function drought(data: LandData) {
  const ground = reading(data),
    sere = drying(data),
    [, summer] = seasonOf(data)
  return (species: number, x: number, z: number) => {
    if (!data.globe) return 0
    if (falls[species]) {
      if (summer > 0.95) return 0
      ground.go(x, z)
      const yearly = ground.yearly()
      // A survey without a yearly mean reads as 200 K.
      return yearly > 200 ? 0.4 * coldSeason(ground.kelvin(), yearly, summer) : 0
    }
    if (species < grown || natives[species].tree) return 0
    ground.go(x, z)
    return 0.4 * sere(ground)
  }
}

/** What the crown of each tree still shades, 0 to 1, for one patch of plant
 * records, or nothing where all have their leaves. Bare twigs hold back about a third. */
export function shading(data: LandData) {
  const dry = drought(data),
    known = new WeakMap<Float32Array, Float32Array | null>()
  return (trees: Float32Array) => {
    let held = known.get(trees)
    if (held !== undefined) return held
    held = null
    for (let k = 0; k < trees.length; k += 8) {
      if (!falls[trees[k + 7]]) continue
      const stage = 2.5 * dry(trees[k + 7], trees[k], trees[k + 2])
      if (stage <= 0) continue
      held ??= new Float32Array(trees.length / 8).fill(1)
      held[k / 8] = 1 - 0.7 * bareness(stage, trees[k + 6])
    }
    known.set(trees, held)
    return held
  }
}
export type Shading = ReturnType<typeof shading>
