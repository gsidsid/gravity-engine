import { type V, unit } from '../../vessel/geometry'

// The two existing large mitres carry stairs. Add a 45-degree plate to
// each remaining right angle. At pedestrian scale two narrow tangent
// facets catch the light at the plate edges. The main face stays flat.
export type PlanPoint = [x: number, z: number] & { radial?: V }
export type Mitre = { reach: number; lip: number }

export function mitredPlan(points: PlanPoint[], mitre: Mitre, scale: number, inset: number) {
  const cut = mitre.reach * scale - (2 - Math.SQRT2) * inset
  const lip = mitre.lip * scale
  const out: PlanPoint[] = []
  for (let j = 0; j < points.length; j++) {
    const p = points[j],
      prev = points[(j + points.length - 1) % points.length],
      next = points[(j + 1) % points.length]
    const x = Math.sign(p[0] - next[0]),
      z = Math.sign(p[1] - next[1]),
      X = Math.sign(p[0] - prev[0]),
      Z = Math.sign(p[1] - prev[1])
    if (x * X + z * Z !== 0) {
      out.push(p)
      continue
    }
    const add = (a: number, b: number, normal: V) => {
      const q: PlanPoint = [p[0] - x * a - X * b, p[1] - z * a - Z * b]
      q.radial = normal
      out.push(q)
    }
    const normal: V = [(x + X) * Math.SQRT1_2, 0, (z + Z) * Math.SQRT1_2]
    // The break comes out of the plate. Cutting the walls instead would
    // move every window survey and reseed the rooms on the near swap.
    const end = lip * Math.SQRT1_2
    if (lip) add(0, cut, [x, 0, z])
    add(end, cut - end - lip, normal)
    add(cut - end - lip, end, normal)
    if (lip) add(cut, 0, [X, 0, Z])
  }
  return out
}

// Tilt each normal off the horizontal by the actual lean at that tangent.
// Only the edge break blends between adjacent planar highlights.
export function shoulderNormals(a: PlanPoint, b: PlanPoint, A: PlanPoint, B: PlanPoint, height: number) {
  if (!a.radial || !b.radial) return
  const on = (p: PlanPoint, q: PlanPoint, n: V) =>
    unit([n[0], ((p[0] - q[0]) * n[0] + (p[1] - q[1]) * n[2]) / height, n[2]])
  const l = on(a, A, a.radial),
    r = on(b, B, b.radial)
  return [l, r, r, l]
}
