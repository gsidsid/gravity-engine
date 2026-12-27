import { address, building, type Capital } from '../chart'
import type { Cabinet } from './mounts'

type Pier = [x: number, y: number, z: number, scale: number, projector?: number]
// Surveyed faces of the solid stair cores, lift returns and end panels.
// The last column is present only where there's room to project a whole
// orrery out into the recess. Keep the service decks clear above.
const piers: Record<number, Pier> = {
  18: [3.62, 9.67, 16, 0.47],
  19: [5.87, 13.32, 19, 1.018],
  20: [-43.65, 15.37, 17, 1.164, 1.034],
  21: [-7.812, 18.164, 21, 1.544],
  23: [-20.846, 16.34, 17, 1.498, 0.927],
  24: [-39.86, 11.39, 22, 0.737],
  25: [-42.79, 13.624, 26, 0.593],
  26: [30.661, 9.95, 20, 0.52],
  27: [48.976, 14.051, 27, 1.236],
  29: [23.056, 13.52, 20, 0.748],
  30: [-36.808, 19.422, 21, 1.396, 0.963],
  31: [3.977, 20.175, 24, 2.21],
  32: [27.553, 17.738, 24, 1.667],
  34: [15.698, 17.847, 12, 1.351, 1.177],
  35: [23.977, 19.371, 19, 1.724, 1.485],
  37: [0, 19.715, 23, 1.773],
  40: [47.367, 12.411, 22, 0.839],
  41: [32.476, 11.363, 17, 0.583],
  42: [0, 14.686, 16, 1.191, 1.049],
  43: [24.847, 11.021, 20, 0.557],
  45: [-37.943, 17.457, 21, 1.741, 1.453],
}
const plinth = [12, 15, 18, 14, 22, 16, 11, 19]

// Cable railway, baths, observatory, theatre, noodle bar and parcel post.
// A residential street commissions different work from a freight concourse.
const programmes: Record<number, number[]> = {
  4: [1, 3, 0, 4, 5, 2],
  5: [4, 3, 1, 2, 5, 0],
  6: [0, 2, 5, 3, 4, 1],
  7: [5, 4, 0, 2, 3, 1],
}
function mix(n: number) {
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return (n ^ (n >>> 16)) >>> 0
}

export type Installation = {
  id: number
  x: number
  y: number
  z: number
  c: number
  s: number
  size: number
  kind: Cabinet
  campaign: number
  phase: number
}

type Offer = Installation & { corner: boolean; rank: number }

// Selection belongs to the street, never to the camera. Called only on
// entering a neighbourhood. The full address book can be several cities.
export function commissions(city: Capital, i: number): Installation[] {
  const w = city.wards[i]
  const [, , , , , , , , start, count, use, packed] = w
  if (!count || use < 4) return []
  const main = !!(packed & 2)
  const seed = mix(Math.floor(packed / 4))
  if (!main && seed % 3 === 0) return []
  const offers: Offer[] = []
  for (let j = start; j < start + count; j++) {
    const home = address(city, j)
    const [a, b, u, v, , family, , turn] = home
    if (turn % 2 || Math.abs(b) - v > 24) continue
    const pier = piers[family],
      stack = family >= 52 && family < 68,
      strata = family >= 68 && family < 76
    if (!pier && !stack && !strata) continue
    const [east, south, , , base, , c, s] = building(w, home)
    const dice = mix(seed ^ ((j - start + 1) * 1973))
    const phase = (dice & 65535) / 65536
    const corner = Math.abs(a) - u <= 14
    // A quarter turn puts the graphics on the face that looks INTO the
    // crossing, leaving all signs below the return glazing.
    function offer(
      kind: Cabinet,
      x: number,
      y: number,
      z: number,
      size: number,
      priority: number,
      side = 0,
    ) {
      offers.push({
        id: j,
        kind,
        size,
        campaign: 0,
        phase,
        x: east + c * x + s * z,
        y: base + y,
        z: south - s * x + c * z,
        c: side ? -s * side : c,
        s: side ? c * side : s,
        corner: side !== 0,
        rank: priority + phase,
      })
    }
    if (pier) {
      const [x, y, z, scale, orrery] = pier
      if (orrery && main && dice % 4 === 0) {
        offer('orrery', x, 13.706, z, orrery, 4)
      } else offer('totem', x, y, z, scale, 0.57 + Math.min(1.16, scale * 0.664))
      continue
    }
    if (corner) {
      const side = (a < 0 ? 1 : -1) * (turn === 0 ? 1 : -1)
      if (stack) offer('ribbon', side * (u - 0.398), 6.064, v - 9.716, 1, 2.08, side)
      else {
        const h = Math.min(9.774, plinth[family - 68] * 0.612)
        offer('totem', side * (u - 0.237), h * 0.729, v - 6.455, h < 8 ? 0.287 : 0.35, 2.42, side)
      }
    }
    const sign = dice & 4 ? 1 : -1
    if (stack) offer('ribbon', sign * u * 0.581, 6.013, v - 0.193, 1, 0.336)
    else offer('ribbon', sign * u * 0.384, plinth[family - 68] - 0.605, v - 0.312, 1, 0.47)
  }
  const issued: Offer[] = []
  const order = programmes[use] ?? programmes[5]
  const limit = main ? (use === 6 || use === 5 ? 4 : 3) : 1 + (seed % 2)
  offers.sort((a, b) => b.rank - a.rank)
  for (const r of offers) {
    if (issued.some((q) => q.id === r.id || (q.kind === 'orrery' && r.kind === 'orrery'))) continue
    // Cross streets can carry a pair on opposite walls. Between junctions
    // leave a clear run, even if there is another good site across the road.
    if (
      issued.some((q) => {
        if (q.corner && r.corner) return q.c * r.c + q.s * r.s > 0
        return (q.x - r.x) ** 2 + (q.z - r.z) ** 2 < (r.corner || q.corner ? 68 : 110) ** 2
      })
    )
      continue
    const first = ((seed >>> 7) + issued.length) % 3
    if (r.kind === 'orrery') r.campaign = 2
    else {
      for (let k = 0; k < order.length; k++) {
        const page = order[k < 3 ? (k + first) % 3 : k]
        if (!issued.some((q) => q.campaign === page)) {
          r.campaign = page
          break
        }
      }
    }
    issued.push(r)
    if (issued.length === limit) break
  }
  return issued
}
