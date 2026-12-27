import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { X, Y, Z, type Axes, type Coating } from '../../vessel/geometry'
import { stock } from '../terminal/profiles'

const upright: Axes = [Y, Z, X]
const traverse: Axes = [Z, Y, X]
const elastic = metal.elastic(0x171c20)
const alloy = metal.satin(0x929b9a)
const ferrule = metal.turned(0xb3b9b7)
const amber = metal.optic(0xffb75c)

// Cut heights, transverse centres and local section radii of one rib.
// The tangent flattens as it enters the shoe of the heavier street shaft.
const course = [
  [-36, 17.35, 1.86],
  [-30.4, 16.44, 1.58],
  [-25.2, 15.22, 1.382],
  [-20.2, 13.618, 1.257],
  [-15.24, 11.481, 1.254],
  [-11.01, 9.14, 1.324],
  [-7.38, 6.595, 1.515],
  [-4.01, 3.823, 1.744],
  [0.54, 1.736, 1.423],
]

/** The rib is a cast web with two folded load flanges and a recessed
 * inspection track, rising to a common keystone. Its outriggers are
 * cut back at the transfer hall, where the enclosed walkway passes. */
export function haunch(g: Works, theme: PortTheme, terminal: boolean, lod: number) {
  const t = stock[theme],
    b = g.g
  b.box(t.frame, [0, -1.34, 0], [5.974, 3.476, 4.803], lod ? 0.397 : 0)
  for (const a of [-1, 1]) {
    const run = lod ? course : course.filter((_, i) => !(i % 2))
    function rib(paint: Coating, x: number, width: number, ratio: number) {
      b.loft(
        paint,
        run.map(([y, z, u]) => [y, u * ratio, width, lod ? Math.min(width * 0.45, 0.16) : 0, a * z]),
        [x, 0, 0],
        upright,
      )
    }
    rib(t.rib, 0, 2.178, 1)
    b.loft(
      t.frame,
      [
        [-35.62, 1.62, 2.912, 0.373, 16.592 * a],
        [-33.54, 1.744, 3.231, 0.381, 16.511 * a],
        [-30.532, 1.525, 2.342, 0.274, 16.161 * a],
      ],
      [0, 0, 0],
      upright,
    )
    // Reverse haunch picking up the outer edge of the pier head.
    b.loft(
      t.flank,
      [
        [-20.246, 0.984, 1.668, 0, 13.666 * a],
        [-13.437, 0.844, 1.298, 0, 14.893 * a],
        [-8.757, 0.922, 1.392, 0, 16.247 * a],
        [-5.293, 1.097, 1.896, 0, 17.068 * a],
      ],
      [0, 0, 0],
      upright,
    )
    if (!lod) continue
    for (const i of [-1, 1]) {
      rib(t.shell, 2.204 * i, 0.273, 1.12)
      rib(t.dark, 2.465 * i, 0.108, 0.6)
      rib(theme === 'ice' ? amber : t.trim, 2.587 * i, 0.044, 0.148)
      b.box(t.trim, [3.188 * i, -33.488, a * 16.643], [0.244, 0.728, 1.943], 0.074)
      if (lod < 2) continue
      for (let j = 2; j < run.length - 1; j++) {
        const [y, z, u] = run[j]
        b.box(t.frame, [i * 2.62, y, z * a], [0.374, 0.391, u * 1.582], 0.064)
        for (const side of [-1, 1]) {
          const v = (z + u * 0.474 * side) * a
          b.pipe(ferrule, [i * 2.768, y, v], [i * 2.926, y, v], 0.12, 8)
        }
      }
    }
    if (!terminal) {
      b.beam(t.frame, [0, -11.014, a * 9.137], [0, -0.652, a * 10.235], 1.066, 1.423)
      b.box(t.shell, [0, -1.423, a * 10.2], [2.243, 2.446, 2.305], 0.187)
    }
  }
  if (!terminal) return
  // The roll-on lifts have a heated, enclosed crew crossing. Glazing
  // sits behind the jambs. Only the braces pass through its perimeter.
  b.loft(
    t.dark,
    [
      [-17.45, 2.451, 3.018, 0.616],
      [-12.94, 2.267, 2.809, 0.593],
      [-9.12, 1.994, 2.379, 0.512],
      [9.12, 1.994, 2.379, 0.512],
      [12.94, 2.267, 2.809, 0.593],
      [17.45, 2.451, 3.018, 0.616],
    ],
    [0, -11.67, 0],
    traverse,
  )
  if (!lod) return
  for (const a of [-1, 1]) {
    b.box(t.glass, [2.366 * a, -11.321, 0], [0.113, 1.596, 14.128])
    b.box(t.rib, [2.413 * a, -10.329, 0], [0.44, 0.412, 14.653], 0.076)
    b.box(t.light, [2.594 * a, -10.566, 0], [0.062, 0.113, 12.921])
    b.box(t.flank, [2.383 * a, -12.522, 0], [0.289, 0.416, 13.988], 0.064)
    for (let j = -5; j <= 5; j++) {
      const d = j * 1.316
      b.box(t.frame, [2.465 * a, -11.41, d], [0.17, 1.969, 0.091])
      if (lod === 2) {
        b.box(alloy, [2.375 * a, -12.952, d], [0.214, 0.722, 0.174])
        b.box(elastic, [2.412 * a, -12.811, d], [0.36, 0.213, 0.207], 0.038)
      }
    }
  }
}
