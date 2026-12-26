import { type Shell, type V } from '../vessel/geometry'
import type { Works } from '../port/kit'
import { formedTube, milled } from '../port/metalwork'
import { label, legend } from '../port/legends'
import {
  both,
  steel,
  joint,
  frame,
  duct,
  dark,
  gold,
  zinc,
  trim,
  blue,
  lamp,
  vertical,
  stud,
  cover,
  type Paint,
} from './shop'

// Each bank pitches about its yoke pins. Both backs are exposed on the
// walk round the cart, including the cooling fins and flexible strain relief.
function bank(g: Shell, x: number, fine: boolean) {
  const start = g.pos.length
  if (fine) {
    milled(g, frame, [x, 4.028, 0], 0.528, 0.329, 0.141, 0.046, 0.018)
    cover(g, steel, [x, 4.028, 0.071], 0.483, 0.286, 0.034, 0.033)
    cover(g, joint, [x, 4.028, 0.086], 0.446, 0.246, 0.033, 0.028)
    for (const t of both) {
      for (let i = -2; i <= 2; i++)
        cover(g, lamp, [x + 0.081 * i, 4.028 + 0.056 * t, 0.105], 0.073, 0.094, 0.021, 0.017)
      for (const u of both) stud(g, [x + 0.24 * t, 4.028 + 0.134 * u, 0.071], 0.012)
    }
    for (let j = -7; j <= 7; j++)
      g.box(trim, [x + 0.031 * j, 4.028, -0.09], [0.012, 0.241, 0.056], 0.004)
  } else {
    g.box(frame, [x, 4.028, 0], [0.53, 0.328, 0.144])
    g.box(lamp, [x, 4.028, 0.076], [0.466, 0.24, 0.022])
  }
  const c = Math.cos(0.741),
    s = Math.sin(0.741)
  for (const a of [g.pos, g.norm]) {
    const y = a === g.pos ? 4.028 : 0
    for (let i = start + 1; i < a.length; i += 3) {
      const v = a[i] - y,
        z = a[i + 1]
      a[i] = y + c * v - s * z
      a[i + 1] = s * v + c * z
    }
  }
  if (fine) {
    for (const t of both) {
      const u = x + t * 0.29
      g.beam(trim, [x, 3.764, 0], [u, 3.764, 0], 0.033, 0.058, 0.006)
      g.beam(trim, [u, 3.747, 0], [u, 4.045, 0], 0.032, 0.057, 0.006)
      g.turn(
        steel,
        [u, 4.028, 0],
        [
          [-0.043, 0],
          [-0.043, 0.026],
          [0.043, 0.026],
          [0.043, 0],
        ],
        10,
      )
    }
    formedTube(
      g,
      duct,
      [
        [x, 4.059, -0.044],
        [x, 4.128, -0.212],
        [x, 3.695, -0.155],
        [0, 3.649, 0],
      ],
      0.014,
      0.078,
      8,
    )
  } else g.box(trim, [x, 3.896, 0], [0.062, 0.267, 0.069])
}

// Portable work light on four screw jacks. The ballasted battery cabinet
// supports a sleeved mast, leaving the forklift slots free at the base.
export function flood(w: Works, p: Paint, fine: boolean) {
  const g = w.g
  g.loft(
    frame,
    [
      [0.196, 0.414, 0.561, 0.089],
      [0.276, 0.481, 0.621, 0.089],
      [0.337, 0.481, 0.621, 0.089],
    ],
    [0, 0, 0],
    vertical,
  )
  for (const s of both)
    for (const t of both) {
      const at: V = [s * 0.677, 0, t * 0.526]
      g.beam(
        zinc,
        [s * 0.31, 0.257, t * 0.26],
        [s * 0.677, 0.257, t * 0.526],
        0.108,
        0.112,
        fine ? 0.013 : 0,
      )
      g.turn(
        joint,
        at,
        [
          [0, 0],
          [0, 0.115],
          [0.055, 0.115],
          [0.066, 0.042],
          [0.325, 0.042],
          [0.325, 0],
        ],
        fine ? 14 : 6,
        vertical,
      )
      if (fine) {
        g.turn(
          steel,
          at,
          [
            [0.045, 0.111],
            [0.064, 0.111],
            [0.084, 0.057],
            [0.196, 0.057],
          ],
          16,
          vertical,
        )
        g.turn(
          p.body,
          at,
          [
            [0.149, 0.076],
            [0.353, 0.076],
            [0.364, 0.063],
            [0.366, 0],
          ],
          12,
          vertical,
        )
        g.turn(
          zinc,
          at,
          [
            [0.358, 0.024],
            [0.4, 0.024],
            [0.4, 0],
          ],
          8,
          vertical,
        )
        g.pipe(steel, [at[0] - 0.114, 0.395, at[2]], [at[0] + 0.114, 0.395, at[2]], 0.014, 8)
      }
    }
  if (fine) {
    milled(g, p.body, [0, 0.673, 0], 1.023, 0.704, 0.802, 0.064, 0.027)
    cover(g, joint, [0, 0.687, 0.402], 0.921, 0.521, 0.036, 0.048)
    cover(g, frame, [0, 0.687, 0.422], 0.882, 0.475, 0.031, 0.037)
    legend(g, label.interlock, [0, 0.804, 0.439], 0.628, 0.14)
    for (const s of both) {
      g.box(dark, [s * 0.233, 0.27, 0.484], [0.252, 0.081, 0.021])
      stud(g, [s * 0.371, 0.525, 0.443], 0.027)
      formedTube(
        g,
        zinc,
        [
          [s * 0.497, 0.865, -0.313],
          [s * 0.609, 0.865, -0.314],
          [s * 0.609, 0.865, 0.314],
          [s * 0.497, 0.865, 0.314],
        ],
        0.024,
        0.059,
        10,
      )
    }
    for (let j = 0; j < 5; j++)
      g.box(j === 0 ? blue : trim, [(j - 2) * 0.121, 0.578, 0.453], [0.084, 0.094, 0.062], 0.016)
    for (let j = 0; j < 8; j++) g.box(trim, [0, 0.49 + j * 0.055, -0.412], [0.748, 0.031, 0.054], 0.011)
    for (const s of both) g.pipe(steel, [s * 0.433, 0.944, 0], [0, 1.692, 0], 0.033, 8)
    // Panel power is routed through the telescoping sections.
    for (const y of [1.112, 1.936, 2.89, 3.665]) {
      g.turn(
        dark,
        [0, y, 0],
        [
          [-0.061, 0.123],
          [0.055, 0.123],
          [0.066, 0.108],
          [0.066, 0.042],
        ],
        14,
        vertical,
      )
      g.turn(
        gold,
        [0, y, 0],
        [
          [-0.031, 0.125],
          [0.031, 0.125],
        ],
        14,
        vertical,
      )
      g.pipe(zinc, [0.063, y, 0], [0.178, y, 0], 0.019)
    }
  } else g.box(p.body, [0, 0.673, 0], [1.023, 0.704, 0.802])
  g.turn(
    zinc,
    [0, 0, 0],
    [
      [0.98, 0.101],
      [1.957, 0.101],
      [1.957, 0.08],
      [2.897, 0.08],
      [2.897, 0.056],
      [3.769, 0.056],
    ],
    fine ? 18 : 7,
    vertical,
  )
  g.pipe(frame, [-0.442, 3.745, 0], [0.442, 3.745, 0], 0.043, 10)
  for (const s of both) bank(g, 0.349 * s, fine)
  w.lamp([0, 3.883, 0.174], 0xffedd5, 4.132, -1.816)
}
