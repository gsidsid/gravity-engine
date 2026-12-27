import { type V } from '../../vessel/geometry'
import { brake, diode } from '../../motorpool/shop'
import { type Car, sides, lamps, tyre, pane, iron } from './schedule'
import { sweep } from '../terminal/profiles'

// The cast bezel is flush with the end cap in the distance envelope.
// Positive Z is always the driving end even on the twin-cab shuttle.
export function lights(b: Car) {
  const { rig, id, mid, t, half } = b
  const [x, y, f, r] = lamps[id]
  for (const s of sides)
    for (const q of sides) {
      const width = id === 0 ? 0.307 : id === 2 ? 0.332 : 0.365
      const h = (id === 0 ? 0.067 : id === 1 ? 0.127 : 0.104) * (s === 1 ? 1 : 0.83)
      const z = s === 1 ? f : r
      const n: V = [0, 0, s]
      const strip = (c: number, w: number, dy: number) =>
        [
          [c - w * 0.5, y + dy, z],
          [c + w * 0.5, y + dy, z],
          [c + w * 0.5, y - dy, z],
          [c - w * 0.5, y - dy, z],
        ] as V[]
      rig.skin(s === 1 ? 0xe2f5ff : 0xff3724, strip(x * q, width, h * 0.5), n, s === 1 ? diode : brake)
      if (!mid) continue
      const c = q * (x + width * 0.5 + 0.055)
      rig.skin(0xffb143, strip(c, 0.064, h * 0.5), n, 9)
      t.box(
        iron,
        [q * (x + 0.053), y, z - s * 0.061],
        [width + 0.188, h + 0.116, 0.118],
        b.fine ? 0.019 : 0,
      )
      if (!b.fine) continue
      for (const k of sides)
        t.box(
          b.livery,
          [x * q, y + k * (h * 0.5 + 0.032), z - 0.017 * s],
          [width + 0.034, 0.013, 0.042],
        )
      t.box(iron, [q * (half * 0.59), y - 0.121, z - s * 0.078], [0.131, 0.096, 0.146], 0.017)
    }
}

export function distance(b: Car) {
  const { t, nose, half, sill, belt, ink, height, id, r, track } = b
  const length = nose - 0.036
  const base = (z: number, w: number, h: number): V[] => [
    [-w, sill, z],
    [w, sill, z],
    [w, h, z],
    [-w, h, z],
  ]
  const tip = id === 0 ? 0.747 : belt - 0.083
  sweep(
    b.g,
    [
      base(-length, half - 0.12, tip),
      base(-length + 0.47, half, belt),
      base(length - 0.53, half, belt),
      base(length, half - 0.12, tip),
    ],
    [iron, ink, b.accent, ink],
    ink,
  )
  const side = (s: number): V[] => {
    if (b.model === 4)
      return [
        [-2.25, 0.768],
        [1.65, 0.781],
        [0.72, 1.523],
        [0.292, 1.732],
        [-1.841, 1.732],
        [-2.181, 1.42],
      ].map(([z, y]): V => [s * (half - 0.097 - (y - belt) * 0.137), y, z])
    const points =
      id === 0
        ? [
            [-2.14, 0.768],
            [1.48, 0.781],
            [0.48, 1.42],
            [-0.44, height],
            [-1.21, 1.386],
          ]
        : id === 1
          ? [
              [-1.88, 0.931],
              [1.87, 0.922],
              [1.79, 1.83],
              [1.46, height],
              [0.13, 2.31],
              [-1.41, 2.03],
            ]
          : id === 2
            ? [
                [0.21, 1.08],
                [3.02, 1.027],
                [2.68, 1.847],
                [2.17, 2.12],
                [0.17, 2.09],
              ]
            : [
                [-2.78, 0.938],
                [2.78, 0.938],
                [2.59, 2.26],
                [2.28, height],
                [-2.28, height],
                [-2.59, 2.26],
              ]
    return points.map(([z, y]): V => [s * (half - 0.168 - (y - belt) * 0.092), y, z])
  }
  const m = id === 1 ? [iron, pane, pane, ink, b.accent, b.accent] : [iron, pane, pane, ink, ink, pane]
  sweep(b.g, [side(-1), side(1)], m, pane)
  if (b.model === 5)
    t.loft(
      b.livery,
      [
        [-3.111, 0.99, 0.71, 0.095],
        [-2.961, 1.102, 0.809, 0.139],
        [-0.013, 1.102, 0.809, 0.139],
        [0.196, 0.975, 0.713, 0.143],
      ],
      [0, 1.952, 0],
      [
        [0, 0, 1],
        [1, 0, 0],
        [0, 1, 0],
      ],
    )
  for (const z of b.axles)
    for (const q of sides) {
      const x = q * (track + b.halfTyre)
      const face: V[] = [
        [x, 0, z - r * 0.48],
        [x, 0, z + r * 0.48],
        [x, r * 0.76, z + r * 0.93],
        [x, r * 1.71, z + r * 0.53],
        [x, r * 1.71, z - r * 0.53],
        [x, r * 0.76, z - r * 0.93],
      ]
      t.face(face, tyre, [q, 0, 0])
      t.face(
        [face[0], face[1], [x - q * 0.21, sill, z + r * 0.51], [x - q * 0.21, sill, z - r * 0.51]],
        tyre,
        [0, -1, 0],
      )
    }
  lights(b)
}
