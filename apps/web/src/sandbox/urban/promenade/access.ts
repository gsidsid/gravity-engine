import type { Address } from '../chart'
import type { Footprint } from '../pavement/survey'
import type { PortTheme } from '../../berths/reserve'
import { clients, estateIndex, firstAddition } from '../estates/ledger'
import { plans } from '../stacks/plans'
import { programmes } from '../strata/station'
import { concourseBays, flankBays, freight, jambOffset, stackBays } from './openings'
import { across, way } from '../pavement/surface'
import { access, reserve } from '../pavement/loading'

const cos = [1, 0, -1, 0]
const sin = [0, 1, 0, -1]

const hands = [-1, 1]

// The side arcade can face straight down the boulevard. Work from its
// actual rear and front returns, not the centre of the enclosing lot.
export function bankReturn(side: number, b: number) {
  const rear = 0.284 - b
  const { runs, pier, end } = flankBays(plans[15].name, side, b - 4.337 - rear)
  const anchor = side > 0 ? runs[runs.length - 1] : runs[0]
  return rear + end + anchor[1] + pier * 0.5
}

// Keep straight cart routes out to the near kerb, including when the
// receiving shutter is on a return, separate from the main vestibule.
export function receiving(
  doors: Footprint[],
  [x, z, a, b, , family, , turn]: Address,
  theme: PortTheme,
) {
  const stack = family >= 52 && family < 68
  const concourse = family >= 68 && family < 76
  if (!stack && !concourse && !((family >= 16 && family < 46) || family >= firstAddition)) return
  function reach(t: number, edge: number) {
    const toRoad = -(sin[t] * x + cos[t] * z) - edge - (t % 2 ? across : way)
    return Math.max(0, Math.min(9.5, toRoad)) * 0.5
  }
  function route(t: number, edge: number, depth: number, at: number, wide: number) {
    if (depth <= 0 || wide <= 0) return
    const r = edge + depth
    doors.push({
      x: x + cos[t] * at + sin[t] * r,
      z: z - sin[t] * at + cos[t] * r,
      u: t % 2 ? depth : wide,
      v: t % 2 ? wide : depth,
    })
  }
  const run = reach(turn, b)
  if (run > 0 && stack) {
    const { span, bays, width, shutter } = stackBays(family - 52, a - 0.398, theme)
    for (const s of hands)
      for (let k = 0; k < bays; k++) {
        if (shutter(s, k))
          route(turn, b, run, s * (span + (k + 0.5) * width), Math.min(3.38, width * 0.5 - 1.048))
      }
  }
  if (run > 0 && concourse) {
    const { gate, bays, width } = concourseBays(a - 0.237)
    for (const s of hands) {
      route(turn, b, run, s * 9, 2.31)
      for (let k = 0; k < bays; k++)
        if (freight(family - 68, s, k))
          route(
            turn,
            b,
            run,
            s * (gate + (k + 0.5) * width + jambOffset),
            Math.min(3.44, (width - 5.261) * 0.5),
          )
    }
  }
  const name = stack
    ? plans[family - 52].name
    : concourse
      ? programmes[family - 68][0]
      : clients[estateIndex(family)]?.name
  if (!name) return
  const back = -b + (stack ? 0.284 : concourse ? 0.193 : 0.514)
  const front = b - (stack ? 4.337 : concourse ? 5.763 : 2.85)
  for (const side of hands) {
    const t = (turn + side + 4) % 4
    const depth = reach(t, a)
    if (depth <= 0) continue
    const { runs, pier, end } = flankBays(name, side, front - back)
    // The local right direction of the east wall points to -Z.
    let start = (side > 0 ? -front : back) + end
    for (const [kind, width] of runs) {
      if (kind === 'dock')
        route(t, a, depth, start + width * 0.5, Math.min(3.38, (width - 2.688) * 0.5))
      start += width + pier
    }
  }
}

// The adjoining sidewalk can run along either street. Keep the front
// landing and both mouths of glazed passages free of fixtures and queues.
export function frontage(
  homes: Footprint[],
  doors: Footprint[],
  lot: Address,
) {
  const [x, z, a, b, , family, , turn] = lot
  const aisle = turn % 2 !== 0
  homes.push({ x, z, u: aisle ? b : a, v: aisle ? a : b })
  const door = (t: number) =>
    doors.push({
      x: x + sin[t] * (b + 2.4),
      z: z + cos[t] * (b + 2.4),
      u: aisle ? 2.4 : 3.68,
      v: aisle ? 3.68 : 2.4,
    })
  door(turn)
  const loading = access(lot)
  if (loading) reserve(doors, loading, homes)
  if (family >= 90 && family < 102) door((turn + 2) % 4)
}
