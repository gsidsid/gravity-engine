import type { Ward } from '../chart'
import type { Piece, Seat } from '../fittings'
import type { Footprint } from '../pavement/survey'
import { across, way } from '../pavement/surface'
import { radius } from './returns'

const right = [1, 0, -1, 0],
  forward = [0, 1, 0, -1]

// Use the same public frontage as the benches. All dimensions include
// the mature crown, the planters, and lamps. Leave a strip in front for
// people to sit down without obstructing the actual through route.
export function landscape(
  w: Ward,
  seats: Seat[],
  greens: readonly Piece[],
  empty: (q: Footprint) => boolean,
  place: (p: Piece, x: number, z: number, turn: number) => boolean,
  taken: Footprint[],
) {
  const [, , u, v, , , , , , , use, code] = w
  if (use < 4 || !greens.length) return
  const [hedge, grove, glade] = greens
  const used = new Set<Piece>()
  const seed = code >>> 2
  const works = use === 7 || use === 11
  const gardens = works ? [hedge, grove] : seed & 8 ? [glade, grove, hedge] : [grove, glade, hedge]
  const budget = works || ((seed & 3) !== 0 && use !== 12) ? 1 : 2
  const margin = Math.max(13, 4.1 + Math.hypot(u / 28, v / 17) * 0.81)
  // +x follows the row, +z points from the seat to the path. 'line'
  // is the near edge of the path, in the corresponding signed axis.
  function recess(
    turn: number,
    line: number,
    left: number,
    rightEnd: number,
    reverse: boolean,
    stock: Piece[],
  ) {
    const c = right[turn],
      s = forward[turn]
    for (const p of stock) {
      if (used.has(p) || p.width + 0.42 > rightEnd - left) continue
      const a = 0.5 * p.width,
        b = 0.5 * p.depth
      const z = line - b - 0.98
      const spare = rightEnd - left - 2 * a - 0.42
      const passes = spare < 0.6 ? [0] : [0, Math.min(spare, 3.37), spare * 0.5, spare]
      for (const dx of passes) {
        const x = reverse ? rightEnd - a - 0.21 - dx : left + a + 0.21 + dx
        const X = c * x + s * z,
          Z = c * z - s * x
        const box = {
          x: X + 0.28 * s,
          z: Z + 0.28 * c,
          u: turn % 2 ? b + 0.46 : a + 0.19,
          v: turn % 2 ? a + 0.19 : b + 0.46,
        }
        const ax = Math.abs(box.x),
          az = Math.abs(box.z)
        // Do not straddle the main promenades or a mitred parapet.
        if (
          ax - box.u < across + 3.2 ||
          az - box.v < way + 3.18 ||
          ax + box.u > u - 5.22 ||
          az + box.v > v - 5.22 ||
          (ax + box.u > u - margin && az + box.v > v - margin) ||
          !empty(box)
        )
          continue
        if (place(p, X, Z, turn)) {
          taken.push(box)
          used.add(p)
          return true
        }
      }
    }
    return false
  }
  // First extend an existing inn terrace down an occupied street.
  // The transformer enclosure receives only a low windbreak, with
  // additional separation for the handling trolley at the service end.
  for (const seat of seats) {
    const q = seat.approach
    if (!q) continue
    const t = seat.turn,
      c = right[t],
      s = forward[t]
    const path = q.walk,
      gap = q.utility ? 5.1 : 2.37
    const row = c * path.x - s * path.z,
      half = t % 2 ? path.v : path.u
    const center = c * seat.x - s * seat.z,
      jamb = seat.piece.width * 0.5 + gap
    const line = s * path.x + c * path.z - radius
    const available = q.utility ? [hedge] : gardens
    const side = (positive: boolean) =>
      positive
        ? recess(t, line, center + jamb, row + half - 0.8, false, available)
        : recess(t, line, row - half + 0.8, center - jamb, true, available)
    const hand = (seed & 256) !== 0
    if (side(hand) || side(!hand)) if (used.size >= budget) return
  }
  // On deeper residential and civic lots work back from the edge
  // promenade. Look on the next face if a pier or a door occupies the
  // strip. Each court retains only one copy of a particular planting.
  const publicPark = use === 12 || (seed >>> 10) % 100 < (works ? 12 : use === 4 ? 78 : 53)
  if (!publicPark) return
  for (let i = 0; i < 4; i++) {
    const turn = ((seed >>> 6) + i * (seed & 32 ? 3 : 1)) & 3
    const half = (turn % 2 ? v : u) - margin
    const line = (turn % 2 ? u : v) - 5.105
    const main = turn % 2 ? way : across
    const sense = (seed >> (i + 4)) & 1
    for (let k = 0; k < 2; k++) {
      const hand = k === sense
      const ok = hand
        ? recess(turn, line, main + 4.17, half, !!(seed & 16), gardens)
        : recess(turn, line, -half, -main - 4.17, !!(seed & 128), gardens)
      if (ok) break
    }
    if (used.size >= budget) return
  }
}
