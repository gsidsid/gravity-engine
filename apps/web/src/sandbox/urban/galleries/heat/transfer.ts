import { tile } from '../../../port/kit'
import { label } from '../../../port/legends'
import { type V, X, Y, Z } from '../../../vessel/geometry'
import { type Site, both, hall, ribbon, back } from '../../valley/frame'
import { walk, branch, seal, bronze, hot, sign, horizontal } from './common'

// A recessed fan in a rolled inlet and an outer safety grille. The
// vanes are twisted towards the hub and remain behind the guard.
function fan(b: Site, x: number) {
  const { t, p, fine } = b
  const c: V = [x, -3.43, -1.43]
  const n = fine ? 28 : 10
  const axes: [V, V, V] = [Z, X, Y]
  t.turn(
    b.zinc,
    c,
    [
      [0, 2.19],
      [-0.62, 2.19],
      [-0.79, 2.48],
      [-0.78, 2.73],
      [-0.56, 2.89],
      [0.54, 2.89],
    ],
    n,
    axes,
  )
  t.turn(
    p.dark,
    c,
    [
      [-0.12, 0],
      [-0.12, 2.41],
    ],
    n,
    axes,
  )
  t.turn(
    p.trim,
    c,
    [
      [-0.61, 0],
      [-0.61, 0.57],
      [-0.24, 0.78],
      [0.19, 0.78],
    ],
    fine ? 18 : 8,
    axes,
  )
  if (!fine) return
  t.turn(
    seal,
    c,
    [
      [-0.8, 0],
      [-0.74, 0.34],
      [-0.57, 0.34],
    ],
    16,
    axes,
  )
  for (let j = 0; j < 11; j++) {
    const point = (v: number, r: number, d: number): V => {
      const a = ((j + v) * Math.PI * 2) / 11
      return [x + r * Math.sin(a), c[1] + r * Math.cos(a), c[2] + d]
    }
    const a = point(0.01, 0.61, -0.55),
      d = point(0.72, 0.61, -0.24)
    const e = point(-0.18, 2.14, -0.47),
      f = point(0.32, 2.14, -0.21)
    const m = b.ice ? bronze : b.rail
    t.face([a, d, e], m, back)
    t.face([d, f, e], m, back)
  }
  for (let i = -5; i <= 5; i++) {
    const dx = i * 0.387
    const h = Math.sqrt(2.66 * 2.66 - dx * dx)
    t.pipe(p.frame, [x + dx, c[1] - h, c[2] - 0.76], [x + dx, c[1] + h, c[2] - 0.76], 0.046, 6)
  }
  t.turn(
    p.rib,
    c,
    [
      [-0.87, 1.869],
      [-0.87, 1.97],
      [-0.731, 1.97],
    ],
    26,
    axes,
  )
}

function crosswalk(b: Site) {
  const { t, fine, p } = b
  b.g.heatedFloor(() => t.face(horizontal(15.61, 19.38, walk, -4.73, -1.59), b.retaining, Y))
  t.box(p.frame, [17.495, walk - 0.266, -3.216], [3.83, 0.486, 3.27])
  for (const a of [15.61, 19.38]) {
    t.beam(p.rib, [a, -6.69, -4.88], [a, walk - 0.111, -2.39], 0.27, 0.34)
    t.box(b.zinc, [a, walk + 0.538, -4.986], [0.166, 1.18, 0.238])
    t.box(p.trim, [a, walk + 1.123, -3.32], [0.179, 0.133, 3.43])
    if (!fine) continue
    t.box(p.frame, [a, walk + 0.501, -2.68], [0.181, 1.16, 0.18])
    t.pipe(b.rail, [a, walk + 0.64, -5.02], [a, walk + 0.64, -1.59], 0.064, 7)
    t.box(b.signal, [a, walk + 0.42, -5.096], [0.137, 0.36, 0.078])
  }
}

// Transfer tee, sealed pressure doors on the right and twin condensate
// blowers beneath a single stepped heat shield on the left.
export function turbine(b: Site) {
  const { t, p, fine, dry, ice, mid } = b
  if (!mid) {
    hall(
      b,
      [b.zinc, p.frame],
      [
        [-24, -7.8, -1.88, -0.87, 4.74],
        [-16, -7.8, 0, -2.49, 7.97],
        [-6, -7.8, 0, -2.49, 7.97],
        [8, -7.8, -1.46, -1.11, 4.4],
        [22, -7.8, -0.88, -1.72, 4.73],
        [25, -7.8, -2.43, -0.59, 4.27],
      ],
    )
    return
  }
  hall(
    b,
    [p.rib, p.frame, p.trim],
    [
      [-24, -7.75, -1.94, -0.87, 4.74],
      [-21, -7.75, -0.37, -1.36, 5.29],
      [-7, -7.75, -0.37, -1.36, 5.29],
      [5.67, -7.75, -1.03, -1.36, 4.67],
      [9, -7.75, -1.54, -0.87, 4.31],
    ],
    false,
    0.39,
  )
  hall(
    b,
    [ice ? p.shell : b.brick, p.rib, p.trim],
    [
      [-23, -1.24, -0.72, -1.16, 7.89],
      [-16, -1.24, 0, -2.49, 7.97],
      [-6, -1.24, 0, -2.49, 7.97],
      [7, -1.96, -0.63, -1.81, 7.84],
    ],
    false,
    0.23,
  )
  hall(
    b,
    [b.zinc, p.frame, p.trim],
    [
      [8, -7.8, -2.73, -0.73, 4.47],
      [11, -7.8, -0.88, -1.72, 4.73],
      [23, -7.8, -0.88, -1.72, 4.73],
      [25, -7.8, -2.43, -0.59, 4.27],
    ],
    false,
    0.34,
  )
  fan(b, -16.83)
  fan(b, -9.21)
  ribbon(b, tile.vent, [4.76, -5.21, -1.36], [-4.28, -5.21, -1.36], 3.57, 0.69, 4.17)
  ribbon(b, tile.door, [18.87, walk, -1.72], [16.12, walk, -1.72], 2.82, 0.53)
  ribbon(b, tile.offices, [15.37, walk + 0.81, -1.72], [11.54, walk + 0.81, -1.72], 1.97, 0.48)
  ribbon(b, tile.service, [22.67, walk + 0.34, -1.72], [19.83, walk + 0.34, -1.72], 2.44, 0.47)
  crosswalk(b)
  const lip = dry ? -3.89 : ice ? -2.99 : -3.36
  t.box(b.brick, [17.51, -1.53, (lip - 1.24) / 2], [10.76, 0.81, -lip - 1.24])
  t.box(b.lamp, [17.51, -1.94, lip + 0.19], [4.1, 0.21, 0.33])
  sign(b, label.pressure, 17.51, -1.45, lip - 0.022, 2.86, 0.66)
  branch(b, 12.73, 1, -3.24, 4.71)
  branch(b, 21.31, 0, -1.74, 4.71)
  for (const x of [-21.4, -5.39, 5.69]) {
    t.beam(p.trim, [x, -6.87, -1.23], [x, -1.16, -2.11], 0.39, 0.53)
    t.box(b.lamp, [x, -2.98, -2.11], [0.23, 1.47, 0.31])
  }
  if (!fine) return
  t.loft(
    p.frame,
    [
      [-22.83, 0.544, 1.03, 0.183],
      [-16, 0.67, 1.35, 0.24],
      [-7, 0.67, 1.35, 0.24],
      [5, 0.53, 1.03, 0.17],
    ],
    [0, -1.41, 0.64],
  )
  for (const x of [-15, -11, -7, -3, 1, 5]) {
    t.beam(p.rib, [x, -1.43, 4.71], [x, -1.44, 7.84], 0.71, 0.65)
    t.box(b.signal, [x, -1.81, 6.27], [0.411, 0.141, 2.41])
  }
  const q = (a: number, z: number): V => [a, -0.491, z]
  for (const z of [1.17, 3.57, 5.97]) {
    t.beam(ice ? hot : b.zinc, q(-23.26, z), q(7.29, z), 0.78, 0.57, 0.07)
  }
  for (const s of both) {
    const x = 17.49 + s * 1.59
    t.box(p.rib, [x, -3.31, -1.94], [0.32, 3.19, 0.92], 0.084)
    t.box(seal, [x, -3.44, -2.425], [0.37, 0.67, 0.17], 0.063)
    t.box(b.signal, [x, -3.42, -2.512], [0.21, 0.34, 0.047])
    t.beam(b.rail, [x + s * 3.67, -3.03, -1.61], [x + s * 3.67, -1.58, lip + 0.21], 0.18, 0.23, 0.036)
  }
  for (const x of [-3.86, -2.19, -0.52, 1.15, 2.82, 4.49]) {
    t.beam(p.rib, [x, -5.33, -1.39], [x, -1.44, -2.167], 0.226, 0.297)
    t.box(p.dark, [x, -5.01, -1.66], [0.28, 0.31, 0.75])
  }
}
