import type { PortTheme } from '../../../../berths/reserve'
import { Works } from '../../../../port/kit'
import { district, house, type House, length } from '../../../commons/district'
import type { Point } from '../../../commons/plans'
import { cuts, inside, routes } from '../access/survey'
import { corners, terraces } from '../berths'
import { tenants } from '../tenancy'

export type Walk = {
  path: Point[]
  outward: Point
  level: number
  code: number
  room: number
  wing: number
}

function close(at: Point, p: Point, q: Point) {
  const x = q[0] - p[0],
    z = q[1] - p[1]
  const u = at[0] - p[0],
    v = at[1] - p[1]
  const t = Math.max(0, Math.min(1, (u * x + v * z) / (x * x + z * z)))
  return (u - t * x) ** 2 + (v - t * z) ** 2 < 2.27 ** 2
}

// The area beyond a tenancy is never assumed to be free. Project the
// *whole* walk between the upper walls, leases, entrance mats and coping.
// A clipped end to a balcony can leave only one usable approach.
function aisles(b: House, paths: Walk[]) {
  const uses = tenants(b)
  if (!uses) return
  const grants = terraces(b).slice(0, uses.length)
  const leases = grants.map(corners)
  const walks = routes(b)
  const upper = b.d.plan.houses.filter(([, bottom, top]) => bottom <= b.hi + 2.23 && top > b.hi)
  const clear = (a: Point, p: Point) =>
    length(a, p) >= 2.43 &&
    !walks.some((w) => close(w.start, a, p)) &&
    !leases.some((ring) => cuts(ring, a, p, 0.766)) &&
    !upper.some((h) => cuts(h[3], a, p, 1.045))

  for (const { room, code, end } of walks) {
    // No guests in the workshops or on the household drying walks.
    if (code === 5 || (code >= 10 && code < 20)) continue
    const { x, z, c, s, a, r } = grants[room]
    const at = (u: number, v: number): Point => [x + u * c + v * s, z - u * s + v * c]
    const landing = (end[0] - x) * c - (end[1] - z) * s
    // The outer walk is 1.93 m. Leave 1.145 m on the guard side,
    // including the inner 515 mm upstand on the thickest winter coping.
    const front = r + 0.784
    const rear = -r - 0.861
    const choices = paths.length
    function admit(path: Point[]) {
      if (!path.every((p, i) => inside(b.outline, p, 1.143) && (!i || clear(path[i - 1], p))))
        return false
      paths.push({ path, outward: [s, c], code, level: b.hi, room, wing: b.index })
      return true
    }
    for (const dir of [-1, 1]) {
      const tip = dir * (a + 0.782)
      const elbow = at(tip, front),
        lookout = at(-dir * a * 0.48, front)
      // Along the service side from beside the entrance, around the
      // end of the lease to the gallery. Never stop on a threshold.
      const start = Math.max(-a + 1, Math.min(a - 1, landing + dir * 2.68))
      if (!admit([at(start, rear), at(tip, rear), elbow, lookout]))
        admit([at(tip, -r * 0.69), elbow, lookout])
    }
    // At a chamfered end only the public gallery can take a walker.
    if (paths.length === choices && a >= 5.4) admit([at(-a * 0.67, front), at(a * 0.81, front)])
  }
}

// Compiled only for a drawing that actually appears in the near detail
// pass. The same plan supplies every occurrence and every return visit.
export function walks(theme: PortTheme, role: number, edition: number) {
  const d = district(new Works(), theme, role, 2, edition)
  const lines: Walk[] = []
  d.plan.houses.forEach((row, i) => aisles(house(d, row, i), lines))
  return lines
}
