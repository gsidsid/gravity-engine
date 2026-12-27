// Loads go from the two edge girders into open, paired compression arches.
// The long members are cut to the local rock elevation. The bearing and
// its drill pattern use absolute dimensions at the foot of each arch.
import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Coating, type V, Y, X, Z } from '../../vessel/geometry'
import { limbs, skin, core, web, loom, zinc, brass } from '../section'

type Station = [y: number, z: number, depth: number]
export function frame(g: Works, theme: PortTheme, close = true) {
  const t = g.g,
    { white, dark, accent } = skin[theme]
  const crown = theme === 'badlands' ? accent : white
  // Sweep a continuous chord through the survey. Neighbouring lengths
  // share the same ring instead of drawing two end plates inside a bend.
  // The distant section carries the outer flange colours on its own edges.
  function thrust(x: number, rows: Station[], half: number, frame: Coating, cap: Coating) {
    const path = (
      w: number,
      z0: number,
      z1: number,
      top: number,
      bottom: number,
      body: Coating,
      front = body,
      rear = body,
    ) => {
      let prev: V[] = []
      for (const [i, [y, z, d]] of rows.entries()) {
        const a = z + z0 + top * d,
          b = z + z1 + bottom * d
        const row: V[] = [
          [x - w, y, a],
          [x + w, y, a],
          [x + w, y, b],
          [x - w, y, b],
        ]
        if (!i) t.face(row, body, Y)
        else {
          t.face([prev[0], prev[1], row[1], row[0]], front, [0, 0, -1])
          t.face([prev[1], prev[2], row[2], row[1]], body, X)
          t.face([prev[2], prev[3], row[3], row[2]], rear, Z)
          t.face([prev[3], prev[0], row[0], row[3]], body, [-1, 0, 0])
        }
        if (i === rows.length - 1) t.face(row, body, [0, -1, 0])
        prev = row
      }
    }
    if (!close) return path(half, -0.125, 0.088, 0, 1, frame, cap, zinc)
    path(half * 0.74, 0.141, -0.128, 0, 1, frame)
    path(half, -0.125, 0.141, 0, 0, cap)
    path(half * 0.88, -0.128, 0.088, 1, 1, zinc)
  }
  for (const s of limbs) {
    const x = s * 8.856
    thrust(
      x,
      [
        [0, -19.78, 1.31],
        [-0.84, -15.58, 1.69],
        [-2.75, -9.06, 1.29],
        [-6.14, -1.48, 1.54],
        [-8.45, 3.31, 2.14],
        [-10, 6.24, 2.26],
      ],
      0.774,
      dark,
      crown,
    )
    thrust(
      x,
      [
        [0, 15.93, 1.52],
        [-4.36, 14.49, 1.12],
        [-8.45, 11.42, 1.84],
        [-10, 10.15, 2.12],
      ],
      0.72,
      loom,
      white,
    )
    // Brace the open throat of each arch. The upper ends stay on the
    // surveyed underside even when a deep ravine lengthens the transfer.
    thrust(
      x,
      [
        [0, 6.56, 1.99],
        [-4.04, 7.03, 1.32],
        [-10, 7.89, 2.37],
      ],
      0.85,
      white,
      dark,
    )
    web(g, zinc, x, 0.54, [
      [-6.48, -0.06],
      [-6.11, -0.32],
      [0, 4.42],
      [0, 5.23],
    ])
    web(g, accent, x, 0.39, [
      [0, -6.019],
      [0, -5.27],
      [-3.94, 7.58],
      [-4.39, 7.49],
    ])
    web(g, dark, x, 0.53, [
      [-7.18, 1.32],
      [-6.79, 1.15],
      [-6.43, 8.22],
      [-6.86, 8.22],
    ])
    const u = s * 13.228
    thrust(
      u,
      [
        [0, -11.38, 1.08],
        [-2.87, -5.07, 0.81],
        [-6.31, -0.88, 1.11],
      ],
      0.491,
      loom,
      white,
    )
    thrust(
      u,
      [
        [0, 8.12, 0.98],
        [-6.31, -0.88, 1.11],
      ],
      0.436,
      dark,
      zinc,
    )
    t.box(dark, [s * 11.068, -6.178, -0.19], [5.6, 0.436, 1.86])
    t.box(crown, [s * 11.068, -6.31, -0.19], [5.78, 0.21, 2.04])
    // Rock-side triangulation leaves the centre of the viewing slot clear.
    t.beam(zinc, [x, -0.147, 7.61], [0, -4.24, 7.61], 0.32, 0.29)
    t.beam(dark, [0, -4.24, 7.61], [x, -8.474, 8.57], 0.34, 0.31)
    for (const k of [-0.52, 0.52]) {
      t.beam(loom, [x + k, -0.048, 10.38], [x + k, -9.71, 10.38], 0.174, 0.138)
      t.beam(accent, [x + k, -0.05, 10.54], [x + k, -9.64, 10.54], 0.082, 0.09)
    }
  }
  t.box(dark, [0, -4.24, 7.61], [17.89, 0.46, 1.35])
  t.box(white, [0, -8.49, 8.57], [19.18, 0.76, 1.83])
}

export function saddle(g: Works, theme: PortTheme, close: boolean) {
  const t = g.g,
    { dark, accent } = skin[theme]
  const grip = metal.grit(0x686763)
  for (const s of limbs) {
    const x = s * 8.856
    core(
      g,
      x,
      9.246,
      close
        ? [
            [0, 2.74, 4.51, 0.869, grip],
            [0.249, 2.74, 4.51, 0.869, grip],
            [0.453, 2.36, 4.12, 0.739, zinc],
            [0.56, 2.16, 3.832, 0.544, dark],
          ]
        : [
            [0, 2.74, 4.51, 0.869, grip],
            [0.56, 2.16, 3.832, 0.544, dark],
          ],
    )
    for (const k of [-1, 0, 1]) {
      const u = x + s * 1.789,
        z = 9.246 + 3.15 * k
      t.turn(
        accent,
        [u, 0.529, z],
        close
          ? [
              [0, 0.278],
              [0.124, 0.278],
              [0.179, 0.197],
              [0.268, 0.197],
              [0.27, 0],
            ]
          : [
              [0, 0.278],
              [0.27, 0.197],
              [0.27, 0],
            ],
        close ? 16 : 5,
        [Y, Z, X],
      )
      if (!close) continue
      t.pipe(loom, [u, 0.607, z], [u, 0.247, z - 0.647], 0.05, 9)
      t.pipe(zinc, [u, 0.781, z], [u, 0.864, z], 0.127, 6)
      t.pipe(brass, [u, 0.832, z], [u, 0.89, z], 0.059, 12)
    }
  }
}
