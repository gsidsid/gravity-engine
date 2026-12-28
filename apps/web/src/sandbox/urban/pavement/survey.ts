import { address, type Capital, type Ward } from '../chart'

export type { GroundLot as Footprint } from '../../citykit/access/routes'
import type { GroundLot as Footprint } from '../../citykit/access/routes'

/** Both public furniture and street surfaces use the inward edge of
 * the actual leases, measured in the survey axes after the quarter turn. */
export function setback(lots: readonly Footprint[]) {
  let street = Infinity,
    cross = Infinity
  for (const { x, z, u, v } of lots) {
    const a = Math.abs(z) - v,
      b = Math.abs(x) - u
    if (a > 6.2) street = Math.min(street, a)
    if (b > 5.3) cross = Math.min(cross, b)
  }
  return { street: Number.isFinite(street) ? street : 15, cross: Number.isFinite(cross) ? cross : 13 }
}

export function footprints(city: Capital, w: Ward) {
  const first = w[8],
    end = first + w[9]
  const leases: Footprint[] = []
  for (let i = first; i < end; i++) {
    const [x, z, u, v, , , , turn] = address(city, i)
    leases.push({ x, z, u: turn % 2 ? v : u, v: turn % 2 ? u : v })
  }
  return leases
}
