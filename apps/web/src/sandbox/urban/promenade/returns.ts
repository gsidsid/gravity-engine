import { address, type Capital, type Ward } from '../chart'
import type { Footprint } from '../pavement/survey'
import type { Piece, Seat } from '../fittings'
import { across, way } from '../pavement/surface'
import { access } from '../pavement/loading'

export type Approach = {
  pad: Footprint
  walk: Footprint
  utility: boolean
  // Entry is an absolute station along the walk in positive court axes.
  entry: number
  kind: 'arbor' | 'lodge' | 'water' | 'power'
  inner: boolean
  outer: boolean
  inside: number
  outside: number
  spur?: Footprint
}

export const radius = 1.29
export const fan = 2.23

const right = [1, 0, -1, 0],
  forward = [0, 1, 0, -1]

/** Lay out in a rear garden only if the short public way along its
 * front can actually reach the promenade. Reserve both before the
 * unstaffed furniture, customers and pedestrian trips are distributed.
 * On narrow lots the garden gives way to the return walk. */
export function backyards(
  city: Capital,
  ward: Ward,
  yards: readonly Piece[],
  seats: Seat[],
  empty: (q: Footprint) => boolean,
  place: (p: Piece, x: number, z: number, turn: number) => boolean,
  taken: Footprint[],
) {
  const [, , u, v, , , , , first, count, use, code] = ward
  if (use < 4 || use >= 12 || !count || !yards.length) return
  const [arbor, lodge, water, power] = yards
  const used = new Set<Piece>()
  const corners = new Set<number>()
  function visit(index: number) {
    const house = address(city, index)
    const [x, z, a, b, , f, k, turn] = house
    if (f > 8 || f === 5 || f === 6) return
    const key = (x > 0 ? 1 : 0) + (z > 0 ? 2 : 0)
    if (corners.has(key)) return
    const along = !(turn & 1)
    const c = right[turn],
      s = forward[turn],
      hand = along ? Math.sign(x) : Math.sign(z)
    const edge = along ? u : v,
      lane = along ? across : way
    const rear = along ? v : u,
      depth = b - s * x - c * z
    // Respect the cut corners of the outer parapet and its 3.87 m walk.
    const limit = rear - 6.6
    const ground = (offset: number, behind: number) => [
      x + c * offset - s * behind,
      z - s * offset - c * behind,
    ]
    if (depth < 9 || limit - depth < 15.6) return
    const shop = f === 3 || f === 4
    const exit = access(house)?.exit
    const publicHall = f === 7 || f === 8
    // A deeper building along the same block can hide the garden from
    // the cross street. Sight past the back corner (and its fire landing)
    // before trying to route against a blank wall.
    let shoulder = depth
    for (let j = first; j < first + count; j++) {
      if (index === j) continue
      const lot = address(city, j)
      const [px, pz, l, r, , , , yaw] = lot
      const alongRow = hand * (along ? px : pz)
      const transverse = -s * px - c * pz
      const parallel = (yaw & 1) === (turn & 1)
      if (alongRow <= 0 || alongRow >= hand * (along ? x : z) || transverse <= 0) continue
      const extent = parallel ? r : l
      if (transverse - extent > depth) continue
      shoulder = Math.max(shoulder, transverse + extent + (parallel && access(lot) ? 2.25 : 0))
    }
    const court = shop
      ? [power, water]
      : publicHall
        ? [water, lodge, arbor]
        : (code + index + k) & 4
          ? [arbor, lodge, water]
          : [lodge, arbor, water]
    for (const piece of court) {
      if (used.has(piece)) continue
      const { width, depth: d } = piece
      const room = limit - depth - d - 5.1
      if (room < 0) continue
      const pitch = 4.1 + Math.min(9, room * (publicHall ? 0.62 : shop ? 0.41 : 0.25))
      const half = width * 0.5
      const kind =
        piece === arbor ? 'arbor' : piece === lodge ? 'lodge' : piece === power ? 'power' : 'water'
      // Centre the paving on the projecting stone tongues. The serving
      // counter is offset from the building axis in both inn drawings.
      const inlet = piece === arbor ? 4.07 : piece === lodge ? -2.35 : piece === power ? 0 : -0.214
      const minimum = exit === undefined ? 4.1 : 5.45
      const base = Math.max(minimum, pitch)
      // Front of the occupied court, measured back from its house.
      // Slide along the row to stop on a jamb, never resize to fit.
      const shift = Math.max(0, a - half - 1.62)
      // Look along the bank for a through connection first. If a deeper
      // neighbour blocks it, keep the original position and use the return.
      const pitches = [base, base + 1.67, base - 1.67, base + 3.34]
      const bypass = shoulder - depth + radius + 1.83 + 0.263
      if (bypass > base + 3.34) pitches.push(bypass, bypass + 2.47)
      const stations = shift > 0 ? [0, shift, -shift] : [0]
      for (const through of [true, false])
        for (const gap of pitches) {
          if (gap < minimum || gap > room + 5.1) continue
          const walk = depth + gap - 1.83
          for (const offset of stations) {
            const [X, Z] = ground(offset, b + gap + d * 0.5)
            const center = hand * (along ? X : Z)
            if (center - half < lane + 2.8 || center + half > edge - 6.6) continue
            if (center + half > edge - 13 && depth + gap + d > rear - 13) continue
            const band = (l: number, r: number, near: number, far: number): Footprint => {
              const span = (r - l) / 2,
                depth = (far - near) / 2
              const A = hand * 0.5 * (l + r),
                B = (along ? -c : -s) * 0.5 * (near + far)
              return along ? { x: A, z: B, u: span, v: depth } : { x: B, z: A, u: depth, v: span }
            }
            const pad = band(
              center - half - 0.7,
              center + half + 0.7,
              depth + gap - 0.68,
              depth + gap + d + 0.71,
            )
            if (!empty(pad)) continue
            // Offer both paths when unobstructed. If only one connects,
            // terminate at the last seat of the public threshold.
            const left = center - half - 0.46,
              end = center + half + 0.46
            const outer = edge - 3.17
            const bandAt = (a: number, b: number, w = radius) => band(a, b, walk - w, walk + w)
            const inward = empty(bandAt(lane, end))
            if (through !== inward) continue
            const corner = Math.max(7.4, Math.hypot(u / 28, v / 17) * 0.81)
            const returns =
              walk + 2.28 < rear - 3.17 - corner - 1.935 * (Math.SQRT2 - 1) &&
              empty(bandAt(left, outer))
            if (!inward && !returns) continue
            const from = inward ? lane : left,
              to = returns ? outer : end
            const path = bandAt(from, to)
            const apron: Footprint[] = []
            function widen(l: number, r: number) {
              for (const half of [2.28, 1.81]) {
                const test = bandAt(l, r, half)
                if (empty(test)) {
                  apron.push(test)
                  return half
                }
              }
              return radius
            }
            const inside = inward ? widen(lane, lane + fan) : radius
            const outside = returns ? widen(outer - 1.935 - fan, outer) : radius
            // The house pad is already reserved, so test only the gap from
            // the last course of its landing up to the edge of this walk.
            let spur: Footprint | undefined
            if (
              exit !== undefined &&
              exit - 1.2 >= from + (inward ? fan : 0.87) &&
              exit + 1.2 <= to - (returns ? fan + 1.935 : 0.87)
            ) {
              const landing = depth + 2.25
              if (
                walk - radius > landing + 0.032 &&
                empty(band(exit - 1.2, exit + 1.2, landing + 0.03, walk - radius))
              )
                spur = band(exit - 1.2, exit + 1.2, landing, walk - radius)
            }
            if (!place(piece, X, Z, turn)) continue
            taken.push(pad, path, ...apron)
            if (spur) taken.push(spur)
            const entry = center + hand * (along ? c : -s) * inlet
            seats[seats.length - 1].approach = {
              pad,
              walk: path,
              utility: piece === power,
              entry,
              kind,
              inner: inward,
              outer: returns,
              inside,
              outside,
              spur,
            }
            used.add(piece)
            corners.add(key)
            return
          }
        }
    }
  }
  // Give the serviced yards priority for the one transformer court.
  // Each quadrant can subsequently have at most one independent venue.
  const start = (code >>> 3) % count
  for (let pass = 0; pass < 2; pass++)
    for (let j = 0; j < count; j++) {
      const i = first + ((j + start) % count)
      const f = address(city, i)[5]
      if ((f === 3 || f === 4) === (pass === 0)) visit(i)
      if (used.size === yards.length) return
    }
}
