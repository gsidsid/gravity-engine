import { type Coating, type V, Y } from '../../vessel/geometry'
import type { Site } from '../valley/frame'

// Two clipped plans meet on one floor. Only the part outside the second
// plan is exposed. Cutting in both directions handles a loading canopy
// and the walk on the other side, even with different corner mitres.
// Both outlines run clockwise in XZ. Every fragment is convex.
export function shoulder(b: Site, outline: V[], next: V[], paint: Coating, above: boolean) {
  const up: V = above ? Y : [0, -1, 0]
  let rest = outline
  for (let edge = 0; edge < next.length && rest.length >= 3; edge++) {
    const p = next[edge], q = next[(edge + 1) % next.length]
    const dx = q[0] - p[0], dz = q[2] - p[2]
    const off = (v: V) => {
      const d = (v[2] - p[2]) * dx - (v[0] - p[0]) * dz
      return Math.abs(d) < 1e-7 ? 0 : d
    }
    const cover: V[] = [], open: V[] = []
    let a = rest[rest.length - 1], u = off(a)
    for (const c of rest) {
      const v = off(c)
      if (u * v < 0) {
        const f = u / (u - v)
        const seam: V = [a[0] + f * (c[0] - a[0]), a[1], a[2] + f * (c[2] - a[2])]
        cover.push(seam)
        open.push(seam)
      }
      if (v >= 0) open.push(c)
      if (v <= 0) cover.push(c)
      a = c
      u = v
    }
    if (open.length >= 3) b.t.face(open, paint, up)
    rest = cover
  }
}
