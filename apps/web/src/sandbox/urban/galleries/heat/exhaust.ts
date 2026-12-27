import { tile } from '../../../port/kit'
import { formedTube } from '../../../port/metalwork'
import { label } from '../../../port/legends'
import { type V, X, Y, Z } from '../../../vessel/geometry'
import { type Site, hall, ribbon } from '../../valley/frame'
import { bronze, ceramic, hot, seal, sign, branch } from './common'

// Locations are shared with the atmospheric effects layer. The bright lip
// has a physical 2.06m clear throat and the rotor sits 2.3m below the rim.
export const outlets = [-17, -8, 17] as const
export const outletZ = 2.2
const axes: [V, V, V] = [Y, Z, X]
function exhaust(b: Site, x: number) {
  const { p, t, mid, fine, dry, ice } = b
  const c: V = [x, 0, outletZ]
  const n = fine ? 24 : 10
  const throat = dry ? bronze : ice ? ceramic : p.rib
  if (!mid) {
    // Looking down the hollow vent, only the catch basin is visible.
    t.turn(
      throat,
      c,
      [
        [-7.8, 3.33],
        [0, 2.87],
        [0, 2.06 / Math.cos(Math.PI / 6)],
      ],
      6,
      axes,
    )
    return
  }
  const aperture = 2.06 / Math.cos(Math.PI / n)
  t.turn(
    throat,
    c,
    [
      [-6.81, 3.64],
      [-4.26, 3.33],
    ],
    n,
    axes,
  )
  t.turn(
    fine ? throat : b.brick,
    c,
    [
      [-4.26, 3.33],
      [-3.32, 2.99],
    ],
    n,
    axes,
  )
  t.turn(
    throat,
    c,
    [
      [-3.32, 2.99],
      [-2.16, 2.56],
      [-0.59, 2.56],
      [-0.25, 2.88],
      [-0.108, 2.88],
      [0, aperture],
    ],
    n,
    axes,
  )
  t.turn(
    seal,
    c,
    [
      [0, aperture],
      [-2.84, aperture],
      [-2.84, 0],
    ],
    n,
    axes,
  )
  if (!fine) return
  t.turn(
    b.brick,
    c,
    [
      [-3.96, 3.02],
      [-3.77, 3.38],
      [-3.29, 3.27],
      [-3.13, 2.78],
    ],
    n,
    axes,
  )
  t.turn(
    hot,
    c,
    [
      [-0.55, 2.35],
      [-0.39, 2.963],
      [-0.24, 2.963],
      [-0.16, 2.66],
    ],
    n,
    axes,
  )
  t.turn(
    p.frame,
    c,
    [
      [-5.93, 3.32],
      [-5.81, 3.61],
      [-5.56, 3.61],
      [-5.49, 3.29],
    ],
    n,
    axes,
  )
  t.turn(
    ice ? b.fire : b.signal,
    c,
    [
      [-0.64, 2.09],
      [-0.64, 2.021],
      [-0.77, 2.021],
      [-0.77, 2.12],
    ],
    n,
    axes,
  )
  t.turn(
    b.zinc,
    c,
    [
      [-3.27, 0.57],
      [-1.92, 0.61],
      [-1.81, 0.41],
      [-1.81, 0],
    ],
    14,
    axes,
  )
  const at = (a: number, r: number, h: number): V => [x + Math.sin(a) * r, h, outletZ + Math.cos(a) * r]
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6
    t.face([at(a, 0.49, -2.19), at(a + 0.32, 0.49, -2.52), at(a + 0.16, 2.14, -2.62)], b.rail, Y)
    t.face([at(a, 0.49, -2.19), at(a + 0.16, 2.14, -2.62), at(a - 0.23, 2.14, -2.24)], b.rail, Y)
    t.turn(
      p.frame,
      at(a, 2.47, 0),
      [
        [-0.14, 0.106],
        [0, 0.106],
        [0, 0],
      ],
      6,
      axes,
    )
    if (k % 3 === 0) {
      t.beam(b.zinc, at(a, 3.23, -3.77), at(a, 2.37, -0.59), 0.326, 0.39)
      t.beam(p.rib, at(a, 3.38, -5.71), at(a, 3.18, -3.66), 0.42, 0.27)
    }
  }
}

export function stacks(b: Site) {
  const { t, p, mid, fine } = b
  for (const x of outlets) exhaust(b, x)
  if (!mid) return
  hall(
    b,
    [p.frame, b.brick, p.trim],
    [
      [-22, -7.8, -5.41, -1.04, 4.81],
      [-18, -7.8, -5.04, -2.11, 5.21],
      [1, -7.8, -5.39, -2.11, 5.21],
      [12, -7.8, -5.04, -1.98, 5.32],
      [19, -7.8, -5.41, -1.98, 5.32],
      [23, -7.8, -6.29, -1.32, 4.01],
    ],
    false,
    0.413,
  )
  // Condensate controls are reached at walk height. The box is raised
  // clear of the channel and the three blow-down lines remain separate.
  hall(
    b,
    [b.zinc, p.frame, p.trim],
    [
      [-2, -6.46, -3.46, -0.44, 3.01],
      [1, -6.46, -1.87, -1.88, 3.94],
      [8, -6.46, -1.87, -1.88, 3.94],
      [11, -6.46, -3.46, -0.44, 3.01],
    ],
    false,
    0.531,
  )
  branch(b, 1.86, 1, -2.4, 3.66)
  branch(b, 7.11, 0, -5.61, 3.66)
  ribbon(b, tile.vent, [7.87, -5.23, -1.88], [1.11, -5.23, -1.88], 2.89, 0.53)
  t.box(p.dark, [4.3, -3.64, -2.313], [3.96, 1.26, 0.39])
  sign(b, label.regulator, 4.3, -3.64, -2.523, 3.76, 0.94)
  if (!fine) return
  // Each abatement line leaves a condensate receiver and bends into
  // the same pressure panel. It passes behind the regulator display.
  for (const [x, u] of [
    [-17, 1.48],
    [17, 7.51],
  ]) {
    formedTube(
      t,
      b.ice ? ceramic : hot,
      [
        [x, -3.39, 0.31],
        [x, -3.39, -2.53],
        [u, -3.39, -2.53],
        [u, -3.39, -1.04],
      ],
      0.243,
      0.691,
      9,
    )
    t.pipe(p.rib, [x, -3.39, -1.17], [x, -3.39, -1.62], 0.486, 12)
    t.pipe(b.rail, [x, -3.39, -1.48], [x, -3.39, -1.604], 0.54, 12)
  }
  for (const x of [-14.7, -8, 14.61]) {
    t.box(b.zinc, [x, -3.47, -1.36], [0.38, 0.47, 2.99])
    t.pipe(p.frame, [x - 0.178, -3.39, -2.53], [x + 0.178, -3.39, -2.53], 0.34, 11)
  }
  for (const x of outlets) {
    t.box(p.frame, [x, -5.62, -1.68], [4.21, 1.36, 1.41], 0.148)
    t.box(p.trim, [x, -5.49, -2.38], [1.73, 0.69, 0.22], 0.058)
    t.box(b.lamp, [x, -5.53, -2.512], [1.28, 0.22, 0.13])
    formedTube(
      t,
      b.zinc,
      [
        [x, -4.56, -0.68],
        [x, -4.56, -2.64],
        [x, -6.43, -2.64],
        [x, -6.43, -1.42],
      ],
      0.283,
      0.582,
      10,
    )
    t.pipe(b.rail, [x, -5.61, -2.64], [x, -5.36, -2.64], 0.437, 11)
  }
}
