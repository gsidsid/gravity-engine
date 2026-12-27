import type { Address } from '../chart'
import { casting, dispatch } from '../roofline/trades/plans'
import { across, way } from './surface'
import type { Footprint } from './survey'

export type Gap = [from: number, to: number]

// Work in the same positive quadrant as the pavement cutter. The first
// coordinate runs along the frontage, the second out from the public way.
// Only the centre of the lobby coincides with the centre of the lease.
export function access([x, z, u, v, h, family, k, turn]: Address) {
  if (family !== 0 && family !== 3 && family !== 4) return
  const side = !!(turn & 1)
  const dx = Math.sign(x),
    dz = Math.sign(z)
  const hand = [dx, -dz, -dx, dz][turn]
  const center = Math.abs(side ? z : x)
  const depth = Math.abs(side ? x : z)
  const inward = [-dz, -dx, dz, dx][turn] > 0
  if (!inward || !dx || !dz) return
  const front = depth - v,
    back = depth + v
  const edge = side ? across : way
  const road = front - edge <= 9.5
  // Climate changes the eaves and clerestory, never the plan of a door.
  const foundry = family === 3 ? casting(k, u, v, h, false, false) : undefined
  const hall = family === 4 ? dispatch(k, u, v, h, false, false) : foundry
  const exit = center + hand * (foundry?.x ?? 0)
  const rear = depth - (hall ? hall.a - (family === 3 ? 0.209 : 0.303) : 1.301 - v)
  const lobby = depth - (hall?.b ?? v - 3.71) - 0.138
  const gates = hall?.ports.map((at) => center + hand * at) ?? []
  const half = (hall?.shutterWidth ?? 0) / 2
  const sill = hall ? depth - hall.b + (family === 3 ? 0.391 : 0.392) : lobby
  // The outer shoulders can take a turning van. The seven-metre service
  // alley behind the first bank only admits small carts from the crosswalk.
  const mouth = half + (road && !side ? 0.658 : 0.21)
  const start = road ? edge : front - 5.72
  return {
    dx,
    dz,
    side,
    center,
    family,
    exit,
    rear,
    lobby,
    front,
    back,
    gates,
    half,
    sill,
    mouth,
    start,
    road,
  }
}
export type Access = NonNullable<ReturnType<typeof access>>

// A civic anchor may occupy the entire corner, including the usual
// approach from the crosswalk. In that case serve the same loading pad
// from the continuous perimeter walk. A trapped yard gets no through line.
export function feeder(q: Access, lots: readonly Footprint[], outer: number): Gap | undefined {
  const { dx, dz, side, start, mouth, gates, road } = q
  if (road || !gates.length) return
  const from = side ? way : across
  const left = Math.min(...gates) - mouth,
    right = Math.max(...gates) + mouth
  let inward = true,
    outward = true
  for (const lot of lots) {
    if (lot.x * dx <= 0 || lot.z * dz <= 0) continue
    const z = Math.abs(side ? lot.x : lot.z),
      v = side ? lot.u : lot.v
    if (z - v >= start + 4.14 || z + v <= start) continue
    const x = Math.abs(side ? lot.z : lot.x),
      u = side ? lot.v : lot.u
    if (x - u < right && x + u > from) inward = false
    if (x + u > left && x - u < outer) outward = false
  }
  if (inward) return [from, right]
  if (outward) return [left, outer]
}

// Reserve the entire swept width before lights, canopies, social groups
// or return courts are sited. The rear fire stair has its own landing.
export function reserve(doors: Footprint[], q: Access, homes: Footprint[]) {
  const { dx, dz, side, back, front, exit, start, mouth, gates } = q
  function keep(at: number, width: number, a: number, b: number) {
    const r = (a + b) * 0.5,
      depth = (b - a) * 0.5
    if (depth <= 0) return
    doors.push(
      side
        ? { x: dx * r, z: dz * at, u: depth, v: width }
        : { x: dx * at, z: dz * r, u: width, v: depth },
    )
  }
  keep(exit, 1.735, back, back + 2.25)
  // A 13 m boulevard leaves another 2.13 m past the standard vestibule
  // reserve. Preserve that connection through the sheltered stop strip.
  if (q.road && front - start > 4.8) keep(q.center, 2.553, start, front - 4.8)
  for (const at of gates) keep(at, mouth, start, front)
  // The corner is surveyed before the second bank. For an outward lane
  // protect the strip right to the survey limit, including the last turn.
  const span = feeder(q, homes, side ? 256 : 512)
  if (span) keep((span[0] + span[1]) / 2, (span[1] - span[0]) / 2, start, start + 4.14)
}

// Exactly the same gaps split the raised curb and the outer traffic
// stripe. No continuous white line or marker lamps through a driveway.
export function mouths(lots: readonly Footprint[], dx: number, dz: number) {
  const gaps: Gap[] = []
  for (const { access: q } of lots) {
    if (!q || q.dx !== dx || q.dz !== dz || q.side || !q.road) continue
    for (const at of q.gates) gaps.push([at - q.mouth, at + q.mouth])
  }
  return gaps.sort((a, b) => a[0] - b[0])
}

export function spans(l: number, r: number, gaps: Gap[], run: (a: number, b: number) => void) {
  for (const [a, b] of gaps) {
    if (a >= r) break
    if (a > l) run(l, a)
    l = Math.max(l, b)
  }
  if (l < r) run(l, r)
}
