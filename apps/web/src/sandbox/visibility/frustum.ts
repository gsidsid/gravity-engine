import type { Plane } from '@babylonjs/core/Maths/math.plane'

// If a point is at most R metres from the origin, moving a plane changes
// its signed distance by at most R * |delta normal| + |delta offset|.
// Cull with this guard band, then reuse the immutable selection until a
// plane can cross the margin. Check against the last *full* selection,
// so subpixel jitter and many small camera steps cannot accumulate error.
export function stableFrustum(radius: number) {
  const margin = Math.max(1, 0.003 * radius)
  const last = new Float64Array(24)
  let valid = false
  return {
    margin,
    unchanged(planes: Plane[]) {
      if (valid) {
        let i = 0
        for (; i < 6; i++) {
          const a = 4 * i,
            p = planes[i],
            n = p.normal
          const d = margin - Math.abs(p.d - last[a + 3])
          if (
            !(d > 0) ||
            radius *
              radius *
              ((n.x - last[a]) ** 2 + (n.y - last[a + 1]) ** 2 + (n.z - last[a + 2]) ** 2) >=
              d * d
          )
            break
        }
        if (i === 6) return true
      }
      for (let i = 0; i < 6; i++) {
        const a = 4 * i,
          p = planes[i]
        last[a] = p.normal.x
        last[a + 1] = p.normal.y
        last[a + 2] = p.normal.z
        last[a + 3] = p.d
      }
      valid = true
      return false
    },
  }
}
