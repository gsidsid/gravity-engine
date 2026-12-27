import { address, type Address, type Capital, type Ward } from '../chart'
import { access, type Access } from './loading'

export type Footprint = {
  x: number
  z: number
  u: number
  v: number
  access?: Access
  /** Original dimensions and facing, before the pavement mirrors its quadrant. */
  awning?: Address
}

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
    const lot = address(city, i)
    const [x, z, u, v, , , , turn] = lot
    leases.push({
      x,
      z,
      u: turn % 2 ? v : u,
      v: turn % 2 ? u : v,
      access: access(lot),
      awning: lot[5] <= 4 ? lot : undefined,
    })
  }
  return leases
}
