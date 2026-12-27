import type { Ward } from '../chart'

/** Paired street foundations support one lower roof between them. Its
 * survey travels as two indices. Local +z always faces the higher wall.
 * Same coordinate system and limits as capital/galleries.rs. */
export function section(a: Ward, b: Ward) {
  const [x, z, u, v, y, d, c, s] = a
  const [bx, bz, bu, bv, by, bd] = b
  if (y > by || c !== b[6] || s !== b[7] || y - Math.max(y - d, by - bd) < 38) return
  const dx = (bx - x) * c - (bz - z) * s
  const dz = (bx - x) * s + (bz - z) * c
  const [run, across, left, right, near, far, cosine, sine] =
    Math.abs(dx) > u + bu ? [-dz, dx, v, bv, u, bu, -s, c] : [dx, dz, u, bu, v, bv, c, s]
  const gap = Math.abs(across) - near - far
  const lo = Math.max(-left, run - right), hi = Math.min(left, run + right)
  if (gap < 6 || gap > 65 || hi - lo < 75) return
  const sign = Math.sign(across), t = (hi + lo) * 0.5, r = sign * (near + gap * 0.5)
  const level = y - 18
  return {
    x: x + t * cosine + r * sine, z: z - t * sine + r * cosine,
    u: (hi-lo)*0.5 - 1.5, v: gap*0.5, c: sign*cosine, s: sign*sine,
    level, bottom: Math.min(y - d, by - bd)
  }
}
export type Section = NonNullable<ReturnType<typeof section>>
