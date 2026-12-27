import { tile } from '../../port/kit'
import { type V, X, Y, Z } from '../../vessel/geometry'
import { both, type Site } from './frame'

// Intake and exhaust screens share the duct aperture and bearing pads.
// In ice a heated deflector shelters the mouth from wind-driven snow.
// Hot districts use capture fins and a deep shaker screen for grit.
// In alpine climates the lower slot drains into the sill beneath the hood.
export function intake(b: Site, x: number, y: number, z: number, w: number, h: number) {
  const { t, p, g, fine } = b
  const l = x - w * 0.5,
    r = x + w * 0.5
  const cap: V = [x, y + h, z]
  t.loft(
    p.frame,
    [
      [-1.05, w * 0.5 + 0.41, h * 0.5 + 0.49, 0.42],
      [0.94, w * 0.5, h * 0.5, 0.42],
    ],
    [x, y + h * 0.5, z],
    [Z, X, Y],
  )
  // The screen clips into the duct on two continuous return flanges.
  for (const u of [l + 0.48, r - 0.48])
    t.box(b.zinc, [u, y + h * 0.5, z + 0.936], [0.17, h - 0.76, 0.123])
  g.sheet(
    tile.vent,
    0xc7c9c7,
    [
      [l + 0.43, y + h - 0.51, z + 0.98],
      [r - 0.43, y + h - 0.51, z + 0.98],
      [r - 0.43, y + 0.49, z + 0.98],
      [l + 0.43, y + 0.49, z + 0.98],
    ],
    Z,
  )
  if (b.ice) {
    t.loft(
      p.rib,
      [
        [-0.5, w * 0.5 + 0.23, 1.14, 0.35, 0, 2.39],
        [1.17, w * 0.5 + 0.24, 1.37, 0.39, 0, 1.68],
        [4.68, w * 0.5, 0.54, 0.21, 0, -0.76],
      ],
      cap,
      [Z, X, Y],
    )
    t.box(b.fire, [x, y + h - 1.22, z + 4.4], [w - 1.26, 0.31, 0.63])
    // Carry the trace heater on stub brackets at both sides of the
    // aperture, including on the intermediate-distance housing.
    for (const s of both)
      t.box(p.frame, [x + s * (w * 0.5 - 1.07), y + h + 0.41, z + 0.29], [0.91, 3.44, 2.44], 0.12)
    if (!fine) return
    for (const s of both) {
      const u = x + s * (w * 0.5 - 0.4)
      t.beam(b.zinc, [u, y + h * 0.36, z + 0.51], [u, y + h - 0.83, z + 4.24], 0.65, 0.48, 0.08)
      t.box(p.trim, [u, y + h * 0.38, z + 0.83], [0.94, 1.82, 1.04], 0.15)
    }
    for (let i = 0; i < 5; i++)
      t.beam(
        p.frame,
        [l + 0.64, y + 1 + (i * (h - 3)) / 5, z + 1.18],
        [r - 0.64, y + 1 + (i * (h - 3)) / 5, z + 1.18],
        0.35,
        0.78,
      )
  } else if (b.dry) {
    const n = Math.max(3, Math.floor(w / 2))
    for (let i = 0; i < n; i++) {
      const q = l + 0.84 + (i * (w - 1.78)) / (n - 1)
      t.loft(
        i === 0 ? p.trim : b.zinc,
        [
          [-0.28, 0.24, h * 0.5 + 0.08, 0],
          [3.8, 0.21, h * 0.38, 0, 0.81, 0.61],
        ],
        [q, y + h * 0.5, z],
        [Z, X, Y],
      )
      if (fine) {
        t.pipe(p.frame, [q, y + 0.13, z + 0.79], [q, y + h - 0.12, z + 0.79], 0.31, 9)
        t.box(p.trim, [q + 0.83, y + h * 0.63, z + 3.81], [0.42, 0.77, 0.15])
      }
    }
    if (fine) t.box(b.lamp, [x, y + h - 0.31, z + 1.07], [w - 0.85, 0.26, 0.62])
  } else {
    t.loft(
      b.zinc,
      [
        [-0.4, w * 0.5 + 0.51, 0.43, 0],
        [3.71, w * 0.5, 0.22, 0, 0, -0.72],
      ],
      cap,
      [Z, X, Y],
    )
    if (!fine) return
    for (let i = 0; i < 3; i++) {
      const q = x + (i - 1) * (w * 0.5 - 0.47)
      t.pipe(b.rail, [q, y + h - 2.8, z + 0.78], [q, y + h - 0.74, z + 3.41], 0.118, 8)
    }
    t.box(p.dark, [x, y + 0.36, z + 1.09], [w - 0.1, 0.32, 1.12], 0.11)
    t.box(b.lamp, [x, y + h - 0.94, z + 3.31], [w - 1.61, 0.18, 0.37])
  }
}
