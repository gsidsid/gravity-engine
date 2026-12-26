import { grown, natives, organs } from '../genesis/natives.ts'
import { heightOf, rivals, settle, type Room } from '../genesis/settle.ts'
import { locate } from './detail.ts'
import { smooth, triangle, type LandData } from './field.ts'

// Which kind the small plants between grass are: flowers, ferns, low wood and
// what stands in water. The place decides, by warmth, water, soil and shade.

export type Part = 'bloom' | 'fern' | 'low' | 'wet'
const fits: Record<Part, (species: number) => boolean> = {
  // A cactus flowers too, but does not stand in drifts of flowers.
  bloom: (s) => natives[s].genome.bloom > 0.4 && natives[s].genome.height_m < 0.8 && !natives[s].genome.swell,
  fern: (s) => natives[s].genome.bloom < 0.1 && natives[s].leaf === organs.frond,
  // Taller ones are shrubs, which stand in the records of `scatter.ts`.
  low: (s) => natives[s].genome.height_m < 0.6 && (!fits.bloom(s) || natives[s].genome.mat > 0.15),
  wet: () => true,
}
/** Ground that a reed can stand in: its roots need water all year. */
export const soaked = (moist: number) => smooth((moist - 0.62) / 0.2)

export type Company = ReturnType<typeof company>
export function company(data: LandData) {
  const { axis, south = axis, vertices, biomes, seed } = data,
    n = axis.length
  const known = new Map<string, ReturnType<typeof rivals>>()
  const read = (x: number, z: number) => {
    const i = locate(axis, x),
      j = locate(south, z)
    const u = (x - axis[i]) / (axis[i + 1] - axis[i]),
      v = (z - south[j]) / (south[j + 1] - south[j])
    const k = j * n + i
    const at = (c: number) => triangle(vertices, n, k, u, v, c)
    return {
      moist: at(1),
      rock: at(2),
      kelvin: at(3),
      shade: biomes ? triangle(biomes, n, k, u, v, 1, 8) : 0.3,
      slope: 0,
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
