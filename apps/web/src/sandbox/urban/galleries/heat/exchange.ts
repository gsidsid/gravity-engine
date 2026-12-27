import { tile } from '../../../port/kit'
import { formedTube } from '../../../port/metalwork'
import { label } from '../../../port/legends'
import { type V, X, Y, Z } from '../../../vessel/geometry'
import { type Site, both, hall, ribbon } from '../../valley/frame'
import { branch, bronze, ceramic, hot, seal, sign } from './common'

// The two horizontal shells are different pressure classes. Their return
// heads remain accessible above the open sump. Saddles carry both the
// hoop and the axial loads back into the foundation.
function vessel(b: Site, left: number, right: number, y: number, z: number, r: number) {
  const { t, p, ice, dry, fine, mid } = b
  const n = fine ? 22 : mid ? 9 : 5
  const small = r < 2
  const shell = small ? b.brick : ice ? ceramic : dry ? bronze : p.flank
  const c: V = [0, y, z]
  if (!mid) {
    t.turn(
      shell,
      c,
      [
        [left, 0],
        [left + 1, r],
        [right - 1, r],
        [right, 0],
      ],
      n,
    )
    return
  }
  t.turn(
    shell,
    c,
    [
      [left, 0],
      [left, r * 0.58],
      [left + 0.63, r * 0.89],
      [left + 1.44, r],
      [right - 1.67, r],
      [right - 0.69, r * 0.93],
      [right, r * 0.67],
      [right, 0],
    ],
    n,
  )
  for (const x of [left + 4.36, right - 4.58]) {
    t.turn(
      p.trim,
      c,
      [
        [x - 0.34, r - 0.217],
        [x - 0.28, r + 0.146],
        [x + 0.29, r + 0.146],
        [x + 0.32, r - 0.217],
      ],
      n,
    )
    const h = y - r * 0.77
    t.loft(
      b.retaining,
      [
        [-7.8, 1.52, r + 0.31, fine ? 0.24 : 0],
        [h - 0.31, 1.03, r + 0.22, fine ? 0.18 : 0],
        [h, 1.41, r + 0.22, fine ? 0.14 : 0],
      ],
      [x, 0, z],
      [Y, X, Z],
    )
    if (!fine) continue
    t.turn(
      p.frame,
      c,
      [
        [x - 0.1, r + 0.051],
        [x - 0.06, r + 0.206],
        [x + 0.07, r + 0.206],
        [x + 0.1, r + 0.051],
      ],
      24,
    )
    for (const s of both) {
      t.box(p.frame, [x, h + 0.27, z + s * (r - 0.41)], [1.06, 1.24, 1.07], small ? 0 : 0.109)
      t.box(b.zinc, [x, h + 0.84, z + s * (r - 0.41)], [1.31, 0.21, 1.22])
      t.pipe(b.rail, [x, h + 0.73, z + s * (r - 0.41)], [x, h + 1.09, z + s * (r - 0.41)], 0.236, 7)
    }
  }
  if (!fine) return
  for (const [x, s] of [
    [left, 1],
    [right, -1],
  ]) {
    t.turn(
      b.rail,
      c,
      [
        [x + 0.91 * s, r * 0.77],
        [x + 1.01 * s, r + 0.12],
        [x + 1.39 * s, r + 0.12],
        [x + 1.47 * s, r * 0.93],
      ].sort((a, b) => a[0] - b[0]) as [number, number][],
      n,
    )
    t.turn(
      seal,
      c,
      [
        [x + 1.14 * s, r + 0.066],
        [x + 1.163 * s, r + 0.17],
        [x + 1.26 * s, r + 0.17],
        [x + 1.29 * s, r + 0.066],
      ].sort((a, b) => a[0] - b[0]) as [number, number][],
      n,
    )
    for (let i = 0; i < 12; i++) {
      const angle = (i * Math.PI) / 6
      const u = y + (r + 0.023) * Math.sin(angle),
        v = z + (r + 0.023) * Math.cos(angle)
      t.turn(
        p.rib,
        [x + 0.85 * s, u, v],
        s > 0
          ? [
              [0, 0],
              [0, 0.107],
              [0.22, 0.107],
            ]
          : [
              [-0.22, 0.107],
              [0, 0.107],
              [0, 0],
            ],
        6,
      )
    }
  }
  const a = (left + right) * 0.5
  t.box(p.dark, [a, y - 0.11, z - r - 0.014], [4.33, 0.956, 0.362], 0.087)
  sign(b, label.interlock, a, y - 0.11, z - r - 0.218, 3.74, 0.78)
}

// The bronze receiver returns condensate by gravity beneath the
// principal exchanger. A pair of visible elbows intercepts the two mains.
export function exchange(b: Site) {
  const { t, p, fine, ice, mid } = b
  vessel(b, -24.34, 2.67, -3.91, -0.86, 2.47)
  vessel(b, 8.71, 24.23, -4.23, 1.12, 1.89)
  hall(
    b,
    [b.zinc, p.frame, p.trim],
    [
      [1.88, -7.8, -3.43, -2.14, 3.63],
      [3.97, -7.8, -0.77, -2.89, 4.71],
      [6.34, -7.8, 0, -2.23, 4.51],
      [9.72, -7.8, -2.67, -1.13, 3.78],
    ],
    false,
    0.714,
  )
  if (!mid) return
  branch(b, -12.83, 1, -3.81, 0.73)
  branch(b, 15.37, 0, -5.63, 2.08)
  ribbon(b, tile.service, [5.97, -5.32, -2.46], [3.7, -5.32, -2.88], 3.36, 0.37)
  t.box(p.trim, [5.19, -1.66, -2.811], [2.17, 0.46, 0.51])
  t.box(b.lamp, [5.19, -1.71, -3.03], [1.88, 0.167, 0.23])
  for (const x of [-16.71, -6.38]) {
    t.pipe(p.frame, [x, -2.43, -0.68], [x, -1.01, -0.68], 0.771, fine ? 16 : 7)
    t.box(ice ? p.trim : b.brick, [x, -0.96, -0.68], [1.81, 0.51, 1.94], fine ? 0.17 : 0)
  }
  t.box(b.zinc, [-11.54, -0.67, -0.68], [11.97, 0.53, 1.23], fine ? 0.16 : 0)
  if (!fine) return
  // Pressure impulse lines enter radial taps below the collector.
  for (const [x, z] of [
    [-22.54, 0.33],
    [0.81, 0.33],
    [10.71, 2.37],
    [21.91, 2.37],
  ]) {
    formedTube(
      t,
      ice ? ceramic : bronze,
      [
        [x, -3.84, 6.79],
        [x, -3.84, 4.3],
        [x, -1.15, 4.3],
        [x, -1.15, z],
        [x, -3.31, z],
      ],
      0.232,
      0.69,
      10,
    )
    t.pipe(p.trim, [x, -2.63, 4.3], [x, -2.23, 4.3], 0.364, 12)
    t.pipe(b.rail, [x, -2.57, 4.3], [x, -2.47, 4.3], 0.416, 12)
  }
  for (const x of [-16.71, -6.38]) {
    t.pipe(p.rib, [x, -1.07, -0.977], [x, -1.07, -1.83], 0.386, 14)
    t.pipe(hot, [x, -1.07, -1.77], [x, -1.07, -1.986], 0.288, 12)
    t.pipe(p.dark, [x, -1.07, -1.93], [x, -1.07, -2.093], 0.154, 7)
    for (const z of [-1.12, -0.24]) t.pipe(b.rail, [x, -0.89, z], [x, -0.273, z], 0.153, 7)
  }
  for (const [a, c, y, z] of [
    [-22.73, 1.09, -6.58, -3.22],
    [10.24, 23.67, -6.16, -1.02],
  ]) {
    t.box(p.rib, [(a + c) * 0.5, y, z], [c - a, 0.316, 0.515])
    t.box(b.lamp, [(a + c) * 0.5, y - 0.063, z - 0.276], [c - a - 0.82, 0.097, 0.079])
  }
}
