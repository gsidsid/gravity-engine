import { type Coating, type V, add } from '../../../../vessel/geometry'
import type { District } from '../../../commons/district'

// Mattress, seat pad or throw pillow, measured along the local sides.
// The broad faces meet rounded welts at a shallow waist. Keeping the
// seam in the section lets it sit on a raked back as well as a bench.
export function pillow(
  d: District,
  body: Coating,
  x: number,
  y: number,
  z: number,
  width: number,
  thickness: number,
  depth: number,
  pitch = 0,
  seam?: Coating,
) {
  const { t } = d
  const a = width / 2,
    b = depth / 2,
    h = thickness / 2
  const corner = Math.min(0.14, 0.45 * a, 0.53 * b, 1.46 * h)
  const c = Math.cos(pitch),
    s = Math.sin(pitch)
  const tilt = (u: number, k: number, v: number): V => [u, k * c - v * s, k * s + v * c]
  const centre: V = [x, y, z]
  const edge = Array.from({ length: 12 }, (_, i) => {
    const theta = ((Math.floor(i / 3) + (i % 3) / 2) * Math.PI) / 2
    return [i < 3 || i >= 9 ? 1 : -1, i < 6 ? 1 : -1, Math.cos(theta), Math.sin(theta)]
  })
  const band = (rise: number, radius: number, lift: number) => {
    const balance = Math.sqrt(1 - lift * lift)
    const p = edge.map(([u, v, l, m]) =>
      add(
        centre,
        tilt(
          (a - corner) * u + l * corner * radius,
          rise * h,
          (b - corner) * v + m * corner * radius,
        ),
      ),
    )
    const n = edge.map(([, , l, m]) => tilt(l * balance, lift, m * balance))
    return { p, n }
  }
  let prev = band(-1, 0.54, -0.937)
  t.face(prev.p, body, tilt(0, -1, 0))
  const row = (rise: number, radius: number, lift: number, paint: Coating) => {
    const next = band(rise, radius, lift)
    for (let i = 0; i < edge.length; i++) {
      const j = (i + 1) % edge.length
      const normals = [prev.n[i], prev.n[j], next.n[j], next.n[i]]
      t.face(
        [prev.p[i], prev.p[j], next.p[j], next.p[i]],
        paint,
        add(normals[0], normals[2]),
        normals,
      )
    }
    prev = next
  }
  row(-0.265, 1, -0.135, body)
  if (seam) row(-0.097, 0.945, 0, seam)
  row(0.412, 0.977, 0.365, body)
  row(1, 0.478, 0.966, body)
  t.face(prev.p, body, tilt(0, 1, 0))
}
