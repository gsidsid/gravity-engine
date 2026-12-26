import type { Shell, V } from '../vessel/geometry'
import { tau, Z } from '../vessel/geometry'
import { metal, milled, formedTube } from '../port/metalwork'
import { label, legend } from '../port/legends'
import {
  joint,
  dark,
  trim,
  frame,
  steel,
  zinc,
  white,
  red,
  gold,
  lamp,
  amber,
  blue,
  front,
  both,
  cover,
  ink,
  stud,
  serial,
} from './shop'

/** Spring-loaded dogs lock behind the outer collar. Inside the socket a
 * recessed poppet, rather than the skin of the enclosure, closes the bore. */
export function coupling(g: Shell, x: number, y: number, z: number, power = false) {
  const p: V = [x, y, z]
  g.turn(
    trim,
    p,
    [
      [-0.017, 0.121],
      [0.015, 0.121],
      [0.023, 0.114],
      [0.023, 0.087],
      [0.059, 0.087],
    ],
    20,
    front,
  )
  g.turn(
    steel,
    p,
    [
      [0.044, 0.086],
      [0.059, 0.101],
      [0.105, 0.101],
      [0.116, 0.089],
      [0.116, 0.071],
      [0.044, 0.071],
    ],
    20,
    front,
  )
  g.turn(
    dark,
    p,
    [
      [0.015, 0.073],
      [0.095, 0.07],
      [0.077, 0.054],
      [0.064, 0.049],
      [0.064, 0],
    ],
    20,
    front,
  )
  g.turn(
    zinc,
    p,
    [
      [0.063, 0.049],
      [0.077, 0.042],
      [0.078, 0],
    ],
    18,
    front,
  )
  g.turn(
    power ? gold : red,
    p,
    [
      [0.064, 0.102],
      [0.086, 0.102],
    ],
    20,
    front,
  )
  for (const s of both) {
    for (const t of both) stud(g, [x + s * 0.073, y + t * 0.073, z + 0.023], 0.012)
    g.box(trim, [x + 0.107 * s, y, z + 0.074], [0.045, 0.044, 0.068], 0.008)
    g.pipe(steel, [x + 0.111 * s, y - 0.028, z + 0.069], [x + 0.111 * s, y + 0.028, z + 0.069], 0.014)
  }
}

function dial(g: Shell, x: number, y: number, z: number, needle: number) {
  const p: V = [x, y, z]
  g.turn(
    joint,
    p,
    [
      [-0.006, 0.103],
      [0.029, 0.103],
      [0.034, 0.097],
      [0.035, 0],
    ],
    24,
    front,
  )
  g.turn(
    steel,
    p,
    [
      [0.028, 0.097],
      [0.052, 0.096],
      [0.055, 0.088],
      [0.054, 0.084],
      [0.042, 0.083],
    ],
    24,
    front,
  )
  g.turn(
    white,
    p,
    [
      [0.033, 0.086],
      [0.041, 0.085],
      [0.041, 0],
    ],
    24,
    front,
  )
  for (let i = 0; i <= 16; i++) {
    const a = 3.96 - i * 0.296
    const v = (d: number, r: number): V => [
      x + Math.cos(a) * r + Math.sin(a) * d,
      y + Math.sin(a) * r - Math.cos(a) * d,
      z + 0.042,
    ]
    const l = i % 4 ? 0.063 : 0.052
    g.face([v(-0.002, 0.078), v(0.002, 0.078), v(0.002, l), v(-0.002, l)], i > 13 ? red : dark, Z)
  }
  const at = (r: number): V => [x + Math.cos(needle) * r, y + Math.sin(needle) * r, z + 0.046]
  g.pipe(red, at(-0.022), at(0.061), 0.004, 6, 0.0014)
  g.band(frame, p, 0.044, 0.052, 0.009, 0, 0, 10, front)
}

/** This cabinet's work lamp and spill originate on the same underside. */
export function regulator(g: Shell, x: number, y: number, z: number) {
  cover(g, frame, [x, y, z - 0.03], 0.94, 0.691, 0.148, 0.059)
  cover(g, joint, [x, y, z + 0.044], 0.863, 0.606, 0.031, 0.037)
  cover(g, trim, [x, y, z + 0.056], 0.839, 0.58, 0.035, 0.03)
  cover(g, dark, [x, y + 0.123, z + 0.077], 0.75, 0.203, 0.049, 0.029)
  legend(g, label.regulator, [x, y + 0.123, z + 0.102], 0.709, 0.17, 0.61)
  for (const s of both) {
    dial(g, x + 0.239 * s, y - 0.126, z + 0.075, 1.01 - s * 0.535)
    for (const t of both) stud(g, [x + s * 0.386, y + t * 0.254, z + 0.075], 0.015)
    const p: V = [x + s * 0.055, y - 0.204, z + 0.07]
    g.turn(
      joint,
      p,
      [
        [0, 0.038],
        [0.029, 0.038],
        [0.034, 0],
      ],
      12,
      front,
    )
    g.turn(
      s < 0 ? blue : amber,
      p,
      [
        [0.031, 0.026],
        [0.043, 0.026],
        [0.048, 0.022],
        [0.048, 0],
      ],
      16,
      front,
    )
  }
  g.turn(
    zinc,
    [x, y - 0.081, z + 0.073],
    [
      [0, 0.054],
      [0.024, 0.054],
      [0.029, 0],
    ],
    16,
    front,
  )
  g.turn(
    red,
    [x, y - 0.081, z + 0.099],
    [
      [0, 0.033],
      [0.023, 0.046],
      [0.034, 0.046],
      [0.039, 0.039],
      [0.039, 0],
    ],
    16,
    front,
  )
  milled(g, frame, [x, y + 0.353, z + 0.07], 1.01, 0.074, 0.286, 0.026, 0.019, 3)
  cover(g, lamp, [x, y + 0.321, z + 0.183], 0.764, 0.043, 0.066, 0.018)
}

export function shutoff(g: Shell, x: number, y: number, z: number) {
  const p: V = [x, y, z]
  g.turn(
    trim,
    p,
    [
      [0, 0.055],
      [0.24, 0.055],
      [0.281, 0.071],
      [0.305, 0.063],
      [0.305, 0],
    ],
    14,
    front,
  )
  g.turn(
    steel,
    p,
    [
      [0.298, 0.021],
      [0.399, 0.021],
      [0.407, 0],
    ],
    10,
    front,
  )
  const profile: [number, number][] = []
  for (let i = 0; i <= 8; i++)
    profile.push([0.387 + 0.013 * Math.sin((tau * i) / 8), 0.132 + 0.013 * Math.cos((tau * i) / 8)])
  g.turn(red, p, profile, 24, front)
  for (let j = 0; j < 3; j++)
    g.pipe(
      red,
      [x, y, z + 0.365],
      [x + 0.132 * Math.sin((tau * j) / 3), y + 0.132 * Math.cos((tau * j) / 3), z + 0.387],
      0.012,
    )
  g.turn(
    zinc,
    p,
    [
      [0.367, 0.031],
      [0.406, 0.031],
      [0.411, 0],
    ],
    6,
    front,
    0,
    tau,
    true,
  )
}

export function ladder(g: Shell, x: number, y: number, z: number) {
  for (const s of both) {
    const u = x + s * 0.22
    formedTube(
      g,
      zinc,
      [
        [u, y, z],
        [u, y, z + 0.22],
        [u, y + 1.37, z + 0.22],
        [u, y + 1.807, z + 0.055],
        [u, y + 1.807, z - 0.23],
      ],
      0.022,
      0.102,
      10,
    )
    g.pipe(steel, [u, y + 0.764, z], [u, y + 0.764, z + 0.219], 0.022)
    for (const v of [y, y + 0.764]) {
      g.turn(
        trim,
        [u, v, z],
        [
          [0, 0.068],
          [0.039, 0.068],
          [0.051, 0.044],
          [0.052, 0.022],
        ],
        14,
        front,
      )
    }
  }
  for (let i = 0; i < 6; i++) {
    const h = y + 0.041 + i * 0.262
    g.pipe(trim, [x - 0.227, h, z + 0.22], [x + 0.227, h, z + 0.22], 0.022, 12)
    g.pipe(gold, [x - 0.181, h, z + 0.22], [x + 0.181, h, z + 0.22], 0.026, 12)
  }
}

// Hydrogen placard sewn to a single ring of the pressure jacket. UV
// stickers would stretch over the end caps. All dimensions follow the drum.
export function hydrogen(g: Shell, x: number, y: number, z: number) {
  const placard = metal.enamel(0xf2eedc)
  const p: V = [x, y, z]
  cover(g, joint, p, 1.37, 0.526, 0.063, 0.044)
  cover(g, placard, [x, y, z + 0.039], 1.33, 0.485, 0.024, 0.033)
  const u = z + 0.056
  for (const q of both) ink(g, dark, x - 0.429 + 0.116 * q, y, u, 0.072, 0.334)
  ink(g, dark, x - 0.429, y, u, 0.165, 0.061)
  const number: V = [x - 0.145, y - 0.062, u]
  // A raised two on the hazard panel distinguishes the fuel from the
  // parallel nitrogen purge line.
  serial(g, dark, '2', number, 0.206)
  g.face(
    [
      [x + 0.071, y, u],
      [x + 0.293, y + 0.221, u],
      [x + 0.515, y, u],
      [x + 0.293, y - 0.221, u],
    ],
    red,
    Z,
  )
  g.face(
    [
      [x + 0.214, y - 0.019, u + 0.003],
      [x + 0.294, y - 0.098, u + 0.003],
      [x + 0.365, y - 0.028, u + 0.003],
      [x + 0.36, y + 0.074, u + 0.003],
      [x + 0.224, y + 0.062, u + 0.003],
    ],
    white,
    Z,
  )
  g.face(
    [
      [x + 0.232, y + 0.039, u + 0.0031],
      [x + 0.251, y + 0.132, u + 0.0031],
      [x + 0.302, y + 0.047, u + 0.0031],
    ],
    white,
    Z,
  )
  g.face(
    [
      [x + 0.274, y + 0.043, u + 0.0032],
      [x + 0.297, y + 0.15, u + 0.0032],
      [x + 0.359, y + 0.045, u + 0.0032],
    ],
    white,
    Z,
  )
  ink(g, white, x + 0.29, y - 0.112, u + 0.003, 0.148, 0.013)
}
