import { address, building, type Capital } from '../../urban/chart'
import type { Profile } from '../../urban/daylight/plan'
import { plazaPlan } from '../projectors/survey'

// These long precinct plots have no leased fronts, roof sockets or
// beacons. Drawing 0 remains the original precinct at every other address.
// Lift envelopes, including the obstruction lamps, stay inside the same
// registered parcel as the final building.
export type Contract = 103 | 105 | 110
export const isConstruction = (f: number, k: number): f is Contract =>
  k === 1 && (f === 103 || f === 105 || f === 110)

type Offer = { i: number; f: Contract; x: number; z: number; score: number }

/** Distribute a handful of discrete construction phases across the street
 * plan. Place the first of each high enough to read on approach and prefer
 * the open edge of the block, then keep identical cranes kilometres apart.
 * Nothing changes the collision, pavement or traffic surveys. */
export function constructionPlan(city: Capital): Set<number> {
  const [east, south] = city.gate ?? [0, 0]
  const plazas = plazaPlan(city)
  const bids: Offer[] = []
  for (const w of city.wards) {
    if (plazas.at.has(w)) continue
    const [, , u, v, y, , , , first, count] = w
    for (let i = first; i < first + count; ++i) {
      const home = city.houses[i]
      const f = home ? home[5] : city.frontage![i - city.houses.length] >>> 21
      if (!isConstruction(f, 1)) continue
      const a = home ?? address(city, i)
      if (a[6] !== 0) continue
      const [x, z, l, d, , h] = building(w, a)
      const distance = Math.hypot(x - east, z - south)
      if (distance > 19800) continue
      const across = a[7] % 2
      const edge = Math.min(u - Math.abs(a[0]) - (across ? d : l), v - Math.abs(a[1]) - (across ? l : d))
      const score = distance + Math.max(0, edge - 24) * 4.5 - 1.24 * Math.min(y + h, 1550)
      bids.push({ i, f, x, z, score })
    }
  }
  bids.sort((a, b) => a.score - b.score || a.i - b.i)
  const awarded: Offer[] = []
  const order = [105, 110, 103] as const
  for (let pass = 0; pass < 6; ++pass) for (const family of order) {
    const offer = bids.find(q => q.f === family && !awarded.some(p => {
      const min = p.f === q.f ? 4960 : 2180
      return (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < min ** 2
    }))
    if (offer) awarded.push(offer)
  }
  return new Set(awarded.map(q => q.i))
}

/** Concrete and the enclosed section cast full shadows. Open structures
 * and a tension cable should not black out an entire avenue. */
export function constructionProfile(f: number): Profile {
  if (f === 110) return [
    { x: -2, z: -5, u: 46, v: 20, top: 32.9 },
    { x: -28, z: -5, u: 10, v: 11, top: 71.4 },
    { x: 4, z: -12, u: 9, v: 8, top: 57.8 },
  ]
  if (f === 103) return [
    { x: 8, z: -4, u: 57, v: 29, top: 28.8 },
    { x: 23, z: -8, u: 37, v: 22, top: 91.2 },
    { x: 16, z: -9, u: 10, v: 11, top: 128.4 },
  ]
  return [
    { x: 1, z: -4, u: 80, v: 28, top: 36.4 },
    { x: -19, z: -5, u: 45, v: 23, top: 144.4 },
    { x: -42, z: -6, u: 12, v: 10, top: 163.8 },
  ]
}
