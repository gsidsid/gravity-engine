import { type V, type Coating, Y, cross, sub } from '../../../vessel/geometry'
import { type District, zinc, bronze, seal } from '../../commons/district'
import type { Point } from '../../commons/plans'
import { mitres, frame } from './survey'

type Course = [offset: number, lift: number, m: Coating]
export const floor = -0.507

// A fold replaces the face beneath it. Only exact boundary vertices
// are shared with the surrounding lintel and the next slope.
function courses(d: District, p: Point[], base: number, y: number, profile: Course[]) {
  const inset = mitres(p)
  const row = (poly: Point[], h: number) => poly.map(([x, z]): V => [x, base + h, z])
  let last = row(p, y),
    q = p
  for (const [margin, h, m] of profile) {
    q = inset(margin)
    const current = row(q, h)
    for (let j = 0; j < 4; j++) {
      const k = (j + 1) % 4
      const normal = cross(sub(last[k], last[j]), sub(current[j], last[j]))
      d.t.face([last[j], last[k], current[k], current[j]], m, normal)
    }
    last = current
  }
  return q
}

export function rim(d: District, p: Point[], top: number) {
  const { ice, dry, p: stock } = d
  const lip = ice ? 0.393 : dry ? 0.271 : 0.313
  const m = ice ? stock.shell : dry ? d.clay : stock.rib
  const finish = dry ? bronze : zinc
  const cap: Course[] = d.fine
    ? [
        [0.061, -0.017, finish],
        [lip - 0.012, -0.029, m],
        [lip, -0.061, finish],
        [lip, -0.296, stock.frame],
        [lip + 0.092, -0.446, d.iron],
        [lip + 0.092, -0.565, seal],
        [0.704, -0.565, d.iron],
        [0.719, -0.522, finish],
        [0.879, floor, stock.flank],
      ]
    : [
        [lip, -0.027, m],
        [lip, -0.486, stock.frame],
        [0.689, -0.541, d.iron],
        [0.879, floor, stock.flank],
      ]
  return courses(d, p, top, 0, cap)
}

export function sill(d: District, p: Point[], y: number) {
  const m = d.ice ? d.p.flank : d.dry ? bronze : zinc
  const profile: Course[] = d.fine
    ? [
        [0.051, 0.021, d.iron],
        [0.082, 0.112, m],
        [0.128, 0.172, d.p.rib],
        [0.219, 0.172, m],
        [0.237, 0.137, seal],
        [0.237, 0.073, d.iron],
      ]
    : [
        [0.113, 0.166, m],
        [0.231, 0.166, d.p.rib],
        [0.237, 0.073, d.iron],
      ]
  return frame(courses(d, p, y, 0, profile), y)
}

// When a party wall meets the coping, one end of a flashing may taper
// to a point. Never turn the remaining triangle into a degenerate quad.
export function shoulder(d: District, p: Point[], q: Point[], y: number) {
  const end = (i: number, j: number) => {
    const row: V[] = []
    if (p[i][0] !== q[i][0] || p[i][1] !== q[i][1]) row.push([p[i][0], y, p[i][1]])
    row.push([q[i][0], y, q[i][1]], [q[j][0], y, q[j][1]])
    if (p[j][0] !== q[j][0] || p[j][1] !== q[j][1]) row.push([p[j][0], y, p[j][1]])
    if (row.length > 2) d.t.face(row, d.deck, Y)
  }
  end(0, 3)
  end(1, 2)
}
