import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { legend, label } from '../../port/legends'
import { type Axes, X, Y, Z } from '../../vessel/geometry'
import { stock } from '../terminal/profiles'
import { horizonMount, horizonSill, horizonPad } from '../../citykit/fitout/horizonMount'

const upright: Axes = [Y, Z, X],
  zinc = metal.satin(0x8d9691),
  black = metal.elastic(0x151b1d)
const bead = metal.optic(0xffad47)

/** Street-level vehicle intake. The return face of the bearing looks
 * into the pavement, with an armoured aperture behind the guide shoes.
 * Keep all of this at real scale regardless of the height of the lift. */
export function intake(g: Works, theme: PortTheme, lod: number) {
  const b = g.g,
    t = stock[theme]
  b.loft(
    t.rib,
    [
      [0, 2.628, 3.315, 0.346],
      [0.86, 2.579, 2.934, 0.416],
      [4.58, 2.472, 2.891, 0.468],
      [6.582, 2.661, 3.232, 0.459],
    ],
    [0, 0, -0.38],
    upright,
  )
  b.loft(
    t.frame,
    [
      [3.981, 2.996, 3.228, 0.225],
      [4.39, 3.158, 3.33, 0.298],
      [5.415, 3.116, 3.247, 0.338],
      [6.552, 3.074, 3.193, 0.429],
    ],
    [0, 0, 0],
    upright,
  )
  horizonSill(g, theme, lod)
  if (!lod) return
  b.box(black, [0, 2.119, 2.338], [4.787, 4.218, 0.494], 0.091)
  b.box(t.dark, [0, 2.094, 2.559], [4.317, 4.133, 0.143])
  b.box(t.trim, [0, 4.778, 3.098], [5.591, 0.784, 0.16], 0.062)
  b.box(t.frame, [0, 4.128, 2.733], [4.071, 0.131, 0.441])
  b.box(t.light, [0, 4.067, 2.836], [3.775, 0.044, 0.243])
  legend(b, label.lift, [0, 4.767, 3.191], 2.311, 0.559, 0.501)
  for (const s of [-1, 1])
    b.box(zinc, [s * 1.165, 4.767, 3.145], [0.043, 0.584, 0.107])
  for (const a of [-1, 1]) {
    b.loft(
      t.shell,
      [
        [0.008, 0.686, 0.489, 0.113],
        [1.127, 0.648, 0.408, 0.12],
        [4.13, 0.524, 0.376, 0.083],
      ],
      [a * 2.676, 0, 2.45],
      upright,
    )
    b.box(t.glass, [a * 2.681, 2.359, 3.044], [0.364, 2.562, 0.111])
    b.box(bead, [a * 2.681, 2.482, 3.108], [0.079, 2.069, 0.074])
    b.box(t.flank, [a * 3.092, 3.029, -0.17], [0.383, 4.323, 1.493])
    if (lod < 2) continue
    b.pipe(black, [a * 1.981, 0.083, 2.937], [a * 1.981, 4.146, 2.937], 0.059, 8)
    b.box(zinc, [a * 1.978, 0.163, 2.904], [0.191, 0.32, 0.369], 0.03)
    b.box(t.trim, [a * 1.949, 0.925, 2.952], [0.24, 1.02, 0.303], 0.063)
    for (let i = 0; i < 7; i++)
      b.box(t.dark, [a * 3.286, 1.67 + i * 0.39, -0.169], [0.102, 0.179, 1.211])
    for (let i = 0; i < 4; i++) {
      b.box(black, [a * 2.682, 0.211 + i * 0.119, 3.099], [0.58, 0.065, 0.101])
      b.box(zinc, [a * 2.769, 5.723 - i * 0.263, 3.118], [0.313, 0.123, 0.055])
    }
  }
  if (lod > 1) {
    for (let k = 0; k < 18; k++) {
      const y = 0.177 + k * 0.218
      b.box(t.frame, [0, y, 2.635], [4.161, 0.194, 0.039])
      b.box(zinc, [0, y + 0.056, 2.658], [4.017, 0.027, 0.018])
    }
    b.box(zinc, [0, 0.067, 2.656], [3.577, 0.112, 0.276])
    b.box(t.dark, [0, 0.087, 2.817], [3.659, 0.163, 0.229], 0.043)
    for (let j = -6; j < 7; j++) b.box(t.trim, [0.263 * j, 0.098, 2.932], [0.147, 0.088, 0.041])
  }
}

/** Cast piers live in the blind return of an occupied block. Only a
 * smooth stem and its continuous service runs scale with the shaft. */
export function pier(g: Works, theme: PortTheme, wide: boolean, lod: number) {
  const t = stock[theme],
    b = g.g,
    v = wide ? 8.3 : 3.075
  b.loft(
    t.rib,
    [
      [-100, v, 3.21, 0.82],
      [-92, v - 0.11, 3.12, 0.71],
      [-72, v - 0.626, 2.64, 0.638],
      [-8, v - 0.531, 2.675, 0.711],
      [0, v - 0.15, 3.13, 0.797],
    ],
    [0, 0, 0],
    upright,
  )
  const depth = v - 0.57
  if (!wide && lod) horizonPad(g, theme, lod)
  for (const a of [-1, 1]) {
    b.box(t.frame, [a * 2.674, -47.28, 0], [0.339, 84.44, depth * 0.965])
    if (!lod) continue
    b.box(t.dark, [0, -48, a * depth], [1.91, 81, 0.25])
    b.box(t.trim, [a * 2.847, -43.2, 0], [0.076, 66.3, depth * 0.636])
    b.box(t.flank, [a * 2.853, -6.85, 0], [0.295, 12.39, depth * 1.179])
    if (lod < 2) continue
    for (const s of [-1, 1]) {
      const x = 0.489 * s
      b.pipe(zinc, [x, -86, a * (depth + 0.195)], [x, -8.23, a * (depth + 0.195)], 0.158, 10)
      for (let k = -80; k <= -10; k += 10)
        b.pipe(black, [x, k - 0.19, a * (depth + 0.195)], [x, k + 0.19, a * (depth + 0.195)], 0.205, 8)
      b.box(t.flank, [s * 1.092, -48, a * depth], [0.129, 84, 0.289], 0.028)
    }
  }
}

export function tower(g: Works, theme: PortTheme, lod: number) {
  const t = stock[theme],
    b = g.g
  b.loft(
    t.rib,
    [
      [-2.18, 3, 3.13, 0.79],
      [4.1, 2.715, 2.665, 0.616],
      [10.1, 2.76, 2.821, 0.774],
      [12.36, 2.03, 2.291, 0.738],
    ],
    [0, 0, 0],
    upright,
  )
  b.box(t.dark, [0, 12.446, 0], [3.31, 0.214, 3.21])
  horizonMount(g, theme, lod)
  if (!lod) return
  for (const a of [-1, 1]) {
    b.box(black, [0, 7.47, a * 2.893], [3.134, 2.017, 0.468], 0.162)
    b.box(t.glass, [0, 7.52, a * 3.113], [2.865, 1.638, 0.132])
    b.box(bead, [0, 8.04, a * 3.178], [2.467, 0.108, 0.031])
    if (lod > 1) {
      for (let j = -1; j <= 1; j++) b.box(zinc, [0.75 * j, 7.45, a * 3.153], [0.059, 1.506, 0.077])
      b.box(zinc, [a * 3.241, -0.127, 0], [0.2, 0.61, 3.696], 0.06)
      b.box(bead, [a * 3.313, -0.121, 0], [0.079, 0.176, 2.764])
    }
  }
  b.turn(
    black,
    [0, 12.553, 0],
    [
      [0, 0.544],
      [0.19, 0.472],
      [0.247, 0.312],
    ],
    10,
    upright,
  )
  b.pipe(zinc, [0, 12.768, 0], [0, 12.823, 0], 0.364, 10)
  b.turn(
    bead,
    [0, 12.8, 0],
    [
      [0, 0.31],
      [0.151, 0.243],
    ],
    10,
    upright,
  )
  g.lamp([0, 12.953, 0], 0xff6b43, 1.91)
}

// A single fork reaches back over the low roofs. Shear the two upper
// struts together from their common lower socket towards the cap.
export function fork(g: Works, theme: PortTheme, lod: number) {
  const b = g.g,
    t = stock[theme]
  b.loft(
    t.frame,
    [
      [-39, 8.21, 3.091, 0.677],
      [-34.58, 8.029, 3.16, 0.68],
      [-32.74, 7.998, 2.696, 0.637],
    ],
    [0, 0, 0],
    upright,
  )
  for (const a of [-1, 1]) {
    b.loft(
      t.rib,
      [
        [-34.1, 3.378, 2.88, 0.61, 4.472 * a],
        [-27.9, 2.483, 2.517, 0.49, 6.24 * a],
        [-16.68, 2.877, 2.791, 0.561, 15.393 * a],
      ],
      [0, 0, 0],
      upright,
    )
    if (!lod) continue
    b.beam(t.flank, [0, -34, 2.65 * a], [0, -16.326, 7.62 * a], 1.31, 1.33)
    b.beam(zinc, [0, -34, 6.972 * a], [0, -16.72, 16.851 * a], 1.91, 0.812)
    if (lod > 1)
      for (const k of [-1, 1]) {
        b.beam(t.trim, [k * 2.61, -32.53, 4.769 * a], [k * 2.65, -16.6, 15 * a], 0.369, 0.254)
        b.pipe(t.dark, [k * 1.6, -32.98, 2.048 * a], [k * 1.6, -16.53, 8.348 * a], 0.387, 8)
      }
  }
}

export function cap(g: Works, theme: PortTheme, lod: number) {
  const t = stock[theme],
    b = g.g
  b.loft(
    t.frame,
    [
      [-21.74, 2.437, 2.48, 0.637, 1],
      [-14.29, 3.77, 3.34, 0.718],
      [-9.25, 2.674, 3, 0.671],
      [9.25, 2.674, 3, 0.671],
      [14.29, 3.77, 3.34, 0.718],
      [21.74, 2.437, 2.48, 0.637, 1],
    ],
    [0, -14.747, 0],
    [Z, Y, X],
  )
  for (const a of [-1, 1]) {
    b.beam(t.rib, [0, -14.47, a * 16.21], [0, -6.07, a * 8.066], 2.114, 5)
    if (!lod) continue
    b.box(black, [0, -12.34, a * 6.9], [5.691, 1.49, 3.616], 0.365)
    b.box(zinc, [0, -11.59, a * 6.85], [5.181, 0.644, 3.434], 0.14)
    b.box(t.trim, [0, -16.591, a * 11.613], [6.536, 0.821, 4.333], 0.219)
    b.box(t.dark, [0, -17.103, a * 11.613], [6.317, 0.316, 3.972])
    if (lod < 2) continue
    for (let i = -2; i <= 2; i++) {
      b.box(t.flank, [0, -14.371 + i * 0.39, a * 12.453], [6.509, 0.141, 2.609])
    }
  }
  if (lod > 1) {
    for (let i = -2; i <= 2; i++) {
      b.pipe(black, [i * 0.903, -17.924, -8.61], [i * 0.903, -17.924, 8.61], 0.166, 8)
    }
    for (const a of [-8.59, -4, 0, 4, 8.59]) {
      b.box(t.frame, [0, -18.186, a], [4.443, 0.209, 0.293], 0.048)
      for (const x of [-2.086, 2.086]) b.box(zinc, [x, -17.646, a], [0.14, 1.159, 0.158])
    }
  }
}
