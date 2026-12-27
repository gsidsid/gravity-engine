// Rolled and flanged stock. Distances in each profile are axial distances
// and radii; the profile is followed continuously, even round the return.
import { add, mul, type V, type Axes, type Coating } from '../../../vessel/geometry.ts'
import { coordinate, shade, skin, tau } from '../form.ts'
import { type Plant } from './stock.ts'

export type Course = [distance: number, radius: number, tint?: number]

// The oxide layer changes where the roll was pressed and where water runs
// from the joint above it. Steps around the roll are deterministic.
export function roll(
  p: Plant,
  stock: Coating,
  at: V,
  basis: Axes,
  section: Course[],
  n = 48,
  arc?: [number, number],
) {
  const a = arc?.[0] ?? 0,
    b = arc?.[1] ?? tau
  const rings = section.map(([u, r]) =>
    Array.from({ length: n + (arc ? 1 : 0) }, (_, j) => {
      const phi = a + ((b - a) * j) / n
      return coordinate(at, basis, u, r * Math.cos(phi), r * Math.sin(phi))
    }),
  )
  skin(
    p.g,
    rings,
    (j, k) => {
      const moisture = Math.sin(11.36 * k + 3.7 * at[0]) + Math.cos(4.12 * k + 0.732 * at[2])
      const grain = Math.sin(j * 2.352 + k * 1.163)
      return shade(
        stock,
        (section[j][2] ?? 1) + 0.031 * moisture + 0.017 * grain,
        0.7 * moisture + 1.3 * grain,
      )
    },
    !arc,
  )
  return rings
}

// Faired sheet following the contour of a vessel. A turned-down edge
// returns into the liner at every seam, including both vertical ends.
export function skinPanel(
  p: Plant,
  stock: Coating,
  at: V,
  basis: Axes,
  a: number,
  b: number,
  lo: number,
  hi: number,
  base: number,
  top: number,
  t: number,
  n = 16,
) {
  const f = Math.min(0.021, (hi - lo) * 0.1),
    d = (top - base) / (hi - lo),
    s = base + f * d,
    e = top - f * d
  const rows = roll(
    p,
    stock,
    at,
    basis,
    [
      [lo, base - t, 0.49],
      [lo + 0.001, base - 0.004, 0.83],
      [lo + 0.005, base - 0.001, 0.98],
      [lo + f, s, 1.03],
      [lo + (hi - lo) * 0.29, base + (top - base) * 0.29, 0.97],
      [hi - (hi - lo) * 0.21, top - (top - base) * 0.21, 1.03],
      [hi - f, e, 1.01],
      [hi - 0.006, top - 0.002, 1.04],
      [hi - 0.001, top - 0.004, 0.85],
      [hi, top - t, 0.59],
    ],
    n,
    [a, b],
  )
  for (const j of [0, n]) {
    const theta = j ? b : a
    const tangent = add(mul(basis[1], -Math.sin(theta)), mul(basis[2], Math.cos(theta)))
    const out = mul(tangent, j ? 1 : -1)
    // Return each edge down to the straight chord at the backing layer.
    for (let h = 1; h < rows.length - 2; h++) {
      const u = rows[h][j],
        v = rows[h + 1][j]
      const radial = add(mul(basis[1], Math.cos(theta)), mul(basis[2], Math.sin(theta)))
      p.g.face([u, v, add(v, mul(radial, -t)), add(u, mul(radial, -t))], shade(stock, 0.59), out)
    }
  }
}
