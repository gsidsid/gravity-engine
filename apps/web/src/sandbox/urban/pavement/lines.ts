import { Inlay, area, type Plan } from '../../frontage/inlay'
import { finish } from '../../frontage/stock'
import type { Strip } from '../../citykit/access/frostWalks'

type Cell = Inlay['cells'][number]
const eps = 1e-6

function cell(points: Plan[], color: number, treatment: number): Cell {
  let a = Infinity,
    b = -Infinity,
    c = Infinity,
    d = -Infinity
  for (let i = 0; i < points.length; i++) {
    const x = points[i][0],
      z = points[i][1]
    a = Math.min(a, x)
    b = Math.max(b, x)
    c = Math.min(c, z)
    d = Math.max(d, z)
  }
  return { points, color, treatment, bounds: [a, b, c, d] }
}

// The standard inlay checks and cleans contours as an artist draws
// them. These survey stamps are already convex and ordered. Split only
// the polygon edges that actually cross a new line, keep the existing
// vertex order and reuse the cut points on both materials.
function clip(points: Plan[], mask: Plan[], out?: Cell[], old?: Cell) {
  const begin = out?.length ?? 0
  for (let j = 0; j < mask.length; j++) {
    const a = mask[j],
      c = mask[(j + 1) % mask.length],
      dx = c[0] - a[0],
      dz = c[1] - a[1]
    let pos = false,
      neg = false
    for (let k = 0; k < points.length; k++) {
      const q = points[k],
        d = dx * (q[1] - a[1]) - dz * (q[0] - a[0])
      if (d > eps) pos = true
      if (d < -eps) neg = true
    }
    if (!pos) {
      if (out && old) {
        out.length = begin
        out.push(old)
      }
      return undefined
    }
    if (!neg) continue
    const inside: Plan[] = [],
      other: Plan[] = []
    let p = points[points.length - 1]
    let u = dx * (p[1] - a[1]) - dz * (p[0] - a[0])
    for (let k = 0; k < points.length; k++) {
      const q = points[k],
        v = dx * (q[1] - a[1]) - dz * (q[0] - a[0])
      if ((u > eps && v < -eps) || (v > eps && u < -eps)) {
        const t = u / (u - v),
          r: Plan = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
        inside.push(r)
        other.push(r)
      }
      if (v >= -eps) inside.push(q)
      if (v <= eps) other.push(q)
      u = v
      p = q
    }
    if (out && old && other.length >= 3) out.push(cell(other, old.color, old.treatment))
    points = inside
  }
  return points
}

// Partition the existing drawing after the last aperture has been cut.
// A heater boundary can bisect a single long stone. Share the exact cut
// points with its cold half and retain the coating on BOTH halves.
export function heatedCells(d: Lines, runs: readonly Strip[]) {
  const warm: Cell[] = []
  let rest = d.cells
  for (const [l, r, b, f] of runs) {
    const mask: Plan[] = [[l, b], [r, b], [r, f], [l, f]]
    const next: Cell[] = []
    for (const old of rest) {
      const [a, c, u, v] = old.bounds
      if (a >= r - eps || c <= l + eps || u >= f - eps || v <= b + eps) {
        next.push(old)
      } else if (a >= l - eps && c <= r + eps && u >= b - eps && v <= f + eps) {
        warm.push(old)
      } else {
        const inside = clip(old.points, mask, next, old)
        if (inside && inside.length >= 3) warm.push(cell(inside, old.color, old.treatment))
      }
    }
    rest = next
  }
  return { warm, rest }
}

export class Lines extends Inlay {
  override cut(poly: Plan[], color: number | null, treatment = finish.paint) {
    if (color === null) return super.cut(poly, color, treatment)
    const a = area(poly)
    if (Math.abs(a) < eps) return
    if (a < 0) poly.reverse()
    const mask = clip(poly, this.perimeter)
    if (!mask || mask.length < 3) return
    const stamp = cell(mask, color, treatment),
      q = stamp.bounds
    const next: Cell[] = []
    for (let j = 0; j < this.cells.length; j++) {
      const old = this.cells[j],
        b = old.bounds
      if (q[0] >= b[1] - eps || q[1] <= b[0] + eps || q[2] >= b[3] - eps || q[3] <= b[2] + eps)
        next.push(old)
      else clip(old.points, mask, next, old)
    }
    next.push(stamp)
    this.cells = next
  }
}
