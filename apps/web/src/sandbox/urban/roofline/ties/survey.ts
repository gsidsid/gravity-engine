import { type House, length } from '../../commons/district'
import type { Point } from '../../commons/plans'
import type { V } from '../../../vessel/geometry'

export const mix = (a: Point, b: Point, t: number): Point =>
  t === 0 ? a : t === 1 ? b : [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

// Offset each edge by a true distance in metres. Returning the adjacent
// normals to a mitre keeps the gutter equally wide at the skew corners.
export function mitres(p: Point[]) {
  const normals = p.map(([x, z], i): Point => {
    const q = p[(i + 1) % 4],
      k = length(p[i], q)
    return [(q[1] - z) / k, (x - q[0]) / k]
  })
  const shifts = normals.map(([x, z], i): Point => {
    const [u, v] = normals[(i + 3) % 4],
      w = 1 + x * u + z * v
    return [(x + u) / w, (z + v) / w]
  })
  return (offset: number) =>
    p.map(([x, z], i): Point => [x + offset * shifts[i][0], z + offset * shifts[i][1]])
}

export function oriented(p: Point[]) {
  const across = length(p[0], p[1]) + length(p[2], p[3]) < length(p[1], p[2]) + length(p[3], p[0])
  return across ? [p[1], p[2], p[3], p[0]] : p
}

export function frame(p: Point[], height: number) {
  const [l, r, t, s] = p
  const at = (u: number, v: number, h: number): V => {
    const a = mix(l, r, u),
      b = mix(s, t, u)
    return [a[0] + v * (b[0] - a[0]), height + h, a[1] + v * (b[1] - a[1])]
  }
  const width = Math.min(length(l, r), length(s, t)),
    depth = Math.min(length(l, s), length(r, t))
  const quad = (u: number, x: number, v: number, z: number, h = 0) => [
    at(u, v, h),
    at(x, v, h),
    at(x, z, h),
    at(u, z, h),
  ]
  return { p, at, width, depth, quad }
}
export type Frame = ReturnType<typeof frame>

// The bridge continues into the towers. Select a separating wall for
// each neighbour, moving the ends of the two roof beams independently.
// All points of their convex hull then lie outside that neighbour,
// including on a diagonal crossing between two oblique party walls.
export function clear(b: House, p: Point[]) {
  const [l, r, t, s] = p
  let a = 0,
    c = 1,
    u = 0,
    v = 1
  for (const [i, [, lo, h, q]] of b.d.plan.houses.entries()) {
    if (i === b.index || lo > b.top || h < b.top - 0.58) continue
    let best = 0
    let keep: number[] = []
    const offer = (l: number, r: number, s: number, t: number) => {
      const merit = Math.min(r - l, t - s) + 0.44 * (r - l + t - s)
      if (r > l && t > s && merit > best) {
        best = merit
        keep = [l, r, s, t]
      }
    }
    for (let j = 0; j < q.length; j++) {
      const [x, z] = q[j],
        [f, g] = q[(j + 1) % q.length],
        span = Math.hypot(f - x, g - z)
      const [A, C, V, U] = p.map(([i, k]) => ((z - g) * (i - x) + (f - x) * (k - z)) / span - 0.415)
      if (C >= 0 && V >= 0)
        offer(A >= 0 ? a : Math.max(a, -A / (C - A)), c, U >= 0 ? u : Math.max(u, -U / (V - U)), v)
      if (A >= 0 && U >= 0)
        offer(a, C >= 0 ? c : Math.min(c, A / (A - C)), u, V >= 0 ? v : Math.min(v, U / (U - V)))
    }
    if (!best) return
    ;[a, c, u, v] = keep
  }
  return [mix(l, r, a), mix(l, r, c), mix(s, t, v), mix(s, t, u)]
}
