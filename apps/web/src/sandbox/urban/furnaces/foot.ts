import { type Coating, type V, sub, dot, cross, unit, mul } from '../../vessel/geometry'
import { type Site, mix } from '../valley/frame'

// A coved curb protects a metal facade from road grit. The toe stays
// inside the purchased footprint. The shoulder on every side, including
// the mitres, uses the same interpolation through the actual battered wall.
function tint(m: Coating, amount: number): Coating {
  const ch = (k: number) => Math.min(255, Math.round(((m[0] >> k) & 255) * amount))
  return [ch(16) * 65536 + ch(8) * 256 + ch(0), m[1], m[2]]
}
export function washed(b: Site, face: V[], outward: V, m: Coating, bottom: number, top: number) {
  const normal = unit(cross(sub(face[1], face[0]), sub(face[2], face[0])))
  const reverse = dot(normal, outward) > 0,
    n = reverse ? normal : mul(normal, -1)
  const index = b.t.pos.length / 3
  for (let i = 0; i < 4; i++) b.t.vertex(face[i], n, tint(m, i < 2 ? bottom : top))
  if (reverse) b.t.idx.push(index, index + 2, index + 1, index, index + 3, index + 2)
  else b.t.idx.push(index, index + 1, index + 2, index, index + 2, index + 3)
}

export function base(b: Site, lower: V[], upper: V[], outward: V[], m: Coating) {
  const level = upper[0][1]
  const { ice, dry } = b
  const cx = (lower[0][0] + lower[4][0]) * 0.5,
    cz = (lower[0][2] + lower[4][2]) * 0.5
  const waist = ice ? 1.36 : dry ? 0.86 : 1.07
  // Deep toe, abrasion strip, capillary break, then the full-height
  // shell. Occlusion and wear are part of the surface, never decals.
  const rows: [number, number, Coating, number, number][] = [
    [0.29, 0, b.p.frame, 0.37, 0.71],
    [waist, 0.004, b.retaining, 0.52, 1.09],
    [waist + 0.17, 0.006, b.p.dark, 0.54, 0.49],
    [waist + 0.42, 0, b.zinc, 0.69, 0.91],
    [level, 0, m, 0.68, 0.95],
  ]
  let last = lower
  for (const [y, q, paint, lo, hi] of rows) {
    const ring = lower.map((p, j): V => {
      const [x, , z] = mix(p, upper[j], y / level)
      const inset = q * Math.min(1, 18 / Math.max(cx - lower[6][0], cz - lower[3][2]))
      return [x + (cx - x) * inset, y, z + (cz - z) * inset]
    })
    for (let i = 0; i < last.length; i++) {
      const k = (i + 1) % last.length
      washed(b, [last[i], last[k], ring[k], ring[i]], outward[i], paint, lo, hi)
    }
    last = ring
  }
}
