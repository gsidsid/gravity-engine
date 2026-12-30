import type { Address, Ward } from '../chart'
import { plans, type Plan } from './plans.ts'
import { habitation } from './habitation.ts'
import { atelier } from './atelier.ts'
import { apartments, workshops, institutions } from './grand.ts'
import { assembly } from './assembly.ts'

export type UseAbove =
  'orchard' | 'lantern' | 'vault' | 'loom' | 'water' | 'thermal' | 'kitchen' | 'extraction'
export type Commission = Plan & { roofs: (UseAbove | null)[] }
export const commissions = [
  [...habitation, ...apartments],
  [...atelier, ...workshops],
  [...assembly, ...institutions],
] as const

export function drawing(role: number, edition: number): Plan & { roofs?: Commission['roofs'] } {
  return edition ? commissions[edition - 1][role] : plans[role]
}

// A street receives complete architectural commissions. The four drawings
// share only the land reservation and approach. There is no adjustment to
// the dimensions or materials at an individual address.
export function commissionsForStreet() {
  let street: Ward | undefined
  let occupied = 0,
    institution = false
  return (w: Ward, a: Address) => {
    const [x, z, u, v, , family, variant, turn] = a
    if (family < 82 || family > 89) return variant
    if (w !== street) {
      street = w
      occupied = 0
      institution = false
    }
    const use = w[10],
      code = w[11],
      avenue = !!(code & 2),
      across = turn % 2
    const corner = w[2] - Math.abs(x) - (across ? v : u) < 31
    const freight = use === 7 || use === 11
    // Service streets favour working courtyards. A bathhouse, clinic
    // or college needs the public approach of an avenue or a corner.
    let key =
      code ^ Math.imul(Math.round(w[0] + x), 0x145b6819) ^ Math.imul(Math.round(w[1] + z), 0x57f7b845)
    key = Math.imul(key ^ (key >>> 16), 0x85ebca6b)
    key = (key ^ (key >>> 13)) >>> 0
    const publicDoor = !institution && !freight && (corner || avenue)
    const craft = freight ? 62 : avenue ? 32 : 16
    const first =
      publicDoor && key % 100 < (corner ? 31 : 14)
        ? 3
        : (key >>> 8) % 100 < craft
          ? 2
          : (key >>> 22) & 1
    const shift = (family - 82) * 4
    let mask = (occupied >>> shift) & 15
    if ((mask & 7) === 7) {
      mask = 0
      occupied &= ~(15 << shift)
    }
    let k = first
    if (mask & (1 << k)) {
      const start = (key >>> 24) % 3
      for (let i = 0; i < 3; i++) {
        k = (start + i) % 3
        if (!(mask & (1 << k))) break
      }
    }
    occupied |= 1 << (shift + k)
    if (k === 3) institution = true
    return k
  }
}
