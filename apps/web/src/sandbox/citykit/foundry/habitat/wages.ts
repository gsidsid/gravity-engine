import { X, Y, Z, add, mul, roll, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { web } from '../../market/craft.ts'
import { bezier, front, lateral, shade, sides, strand, tau, vertical } from '../form.ts'
import { stuffed } from '../household/fabrics.ts'
import {
  bone,
  bronze,
  copper,
  gun,
  hash,
  hide,
  ink,
  iron,
  oxide,
  screw,
  stencil,
  tin,
} from '../household/hardware.ts'
import { weep } from '../wear.ts'
import { ash, blue, flap, flange, paper, rub, spruce, zinc, type Bench } from './trim.ts'

/** Tokens have an inner bore to thread on the spindle. The pressed
 * denomination seats against a milled rim rather than a flat disc. */
function tokens(b: Bench, p: V, r: number, h: number, count: number, brass: boolean) {
  const { g, n, fine } = b
  const k = fine ? 18 : 10
  for (let i = 0; i < count; i++) {
    const stock = shade(brass ? bronze : iron, 0.932 + 0.146 * hash(i, count, 816))
    g.band(stock, add(p, [0, i * h, 0]), 0, h, r, r * 0.24, h * 0.14, k, vertical)
  }
  const top = add(p, [0, h * count, 0])
  g.band(brass ? copper : tin, top, -0.3 * h, 0.001, r * 0.913, r * 0.792, 0.0003, k, vertical)
  if (fine)
    for (let i = 0; i < 6; i++) {
      const a = (tau * i) / 6
      const q = add(top, [Math.cos(a) * r * 0.556, 0, Math.sin(a) * r * 0.556])
      g.band(ink, q, -0.0003, 0.0005, r * 0.081, 0, 0, n / 2, vertical)
    }
}

/** Locking cantilever tin, open with metal cash in the upper tray.
 * Low denomination notes are left banded in the broad lower pocket. */
export function change(b: Bench) {
  const { g, n, fine } = b
  g.loft(
    spruce,
    [
      [0, 0.16, 0.096, 0.016],
      [0.013, 0.168, 0.103, 0.016],
      [0.023, 0.163, 0.101, 0.015],
    ],
    [0, 0, 0.031],
    vertical,
  )
  flange(
    b,
    [0, 0, 0.031],
    spruce,
    [
      [0.017, 0.166, 0.101, 0.016],
      [0.093, 0.17, 0.107, 0.017],
      [0.096, 0.161, 0.098, 0.012, zinc],
      [0.022, 0.157, 0.096, 0.011, ink],
    ],
    vertical,
  )
  g.box(ink, [0.035, 0.052, 0.028], [0.012, 0.067, 0.179], 0.003)
  for (let j = 0; j < 5; j++) {
    const c: V = [-0.062 + 0.003 * Math.cos(j), 0.028 + j * 0.011, 0.05]
    g.box(shade(paper, 0.739 + 0.068 * j), c, [0.148, 0.011, 0.114], 0.002)
    if (fine) g.box(ink, add(c, [-0.016, 0, 0.056]), [0.074, 0.003, 0.004], 0.0005)
  }
  web(b, metal.grit(0x785d46), -0.037, 0.037, 0.002, [
    [0.022, -0.007],
    [0.079, -0.011],
    [0.08, 0.112],
    [0.027, 0.109],
  ])
  tokens(b, [0.09, 0.023, 0.062], 0.037, 0.009, 4, true)
  const c: V = [0.001, 0.111, -0.064]
  g.box(ink, c, [0.323, 0.021, 0.136], 0.004)
  flange(
    b,
    c,
    gun,
    [
      [0.001, 0.169, 0.076, 0.013],
      [0.061, 0.169, 0.076, 0.011],
      [0.065, 0.163, 0.068, 0.009, tin],
      [0.008, 0.157, 0.064, 0.008, ink],
    ],
    vertical,
  )
  for (let j = -2; j <= 2; j++) {
    const x = 0.061 * j
    tokens(b, [x, 0.1215, -0.066], 0.025, 0.008, 4 + (j % 3), j % 2 === 0)
    if (j < 2) g.box(zinc, [x + 0.03, 0.136, -0.064], [0.005, 0.053, 0.106], 0.001)
  }
  for (const s of sides) {
    const x = s * 0.174
    for (let i = 0; i < 2; i++) {
      const p: V = [x, 0.058, 0.061 - 0.081 * i]
      const q = add(p, [0, 0.077, -0.088])
      g.beam(iron, p, q, 0.016, 0.018, 0.003)
      for (const pos of [p, q]) {
        g.band(bronze, pos, -0.013, 0.013, 0.017, 0, 0.002, n, lateral)
        screw(b, add(pos, [s * 0.013, 0, 0]), mul(X, s), 0.009)
      }
    }
  }
  g.box(spruce, [0, 0.199, -0.142], [0.33, 0.129, 0.037], 0.009, roll(-0.136))
  g.box(gun, [0, 0.208, -0.127], [0.296, 0.083, 0.021], 0.005, roll(-0.136))
  flap(b, bronze, [0.011, 0.21, -0.124], 0.188, 0.052, 0.016, 0.007)
  stencil(b, '118', [0.011, 0.21, -0.108], front, 0.021, ink)
  for (const s of sides) screw(b, [0.011 + s * 0.071, 0.21, -0.108], Z, 0.005)
  g.pipe(iron, [-0.169, 0.157, -0.132], [0.172, 0.157, -0.132], 0.011, n)
  flap(b, zinc, [0, 0.062, 0.13], 0.111, 0.081, 0.024, 0.011)
  g.band(ink, [0, 0.062, 0.153], -0.009, 0.014, 0.024, 0, 0.003, n, front)
  g.box(bronze, [0, 0.062, 0.167], [0.005, 0.022, 0.007], 0.001)
  for (const s of sides) screw(b, [s * 0.042, 0.062, 0.154], Z, 0.006)
}

/** A spool capsule on an insulating shoe. Open end faces outward under
 * the split quarter-turn cap. The brass checks slide over the keyed post. */
export function capsule(b: Bench) {
  const { g, n, fine, tube } = b,
    c: V = [-0.035, 0, -0.011]
  g.loft(
    blue,
    [
      [0, 0.121, 0.079, 0.044],
      [0.024, 0.151, 0.101, 0.039],
      [0.042, 0.16, 0.114, 0.049],
    ],
    [-0.003, 0, -0.016],
    vertical,
  )
  g.band(ink, c, 0.031, 0.071, 0.132, 0, 0.007, n + 8, vertical)
  g.turn(
    iron,
    c,
    [
      [0.059, 0.108],
      [0.065, 0.127],
      [0.166, 0.13],
      [0.173, 0.124],
      [0.173, 0.112],
      [0.076, 0.103],
      [0.076, 0],
    ],
    n + 8,
    vertical,
  )
  for (const y of [0.077, 0.133]) g.band(blue, c, y, y + 0.021, 0.138, 0.121, 0.004, n + 6, vertical)
  for (let j = 0; j < 4; j++) {
    const a = (tau * j) / 4 + 0.26
    const p = add(c, [0.139 * Math.cos(a), 0.134, 0.139 * Math.sin(a)])
    g.box(gun, p, [0.036, 0.064, 0.034], 0.006)
    screw(b, add(p, [0, 0.032, 0]), Y, 0.008)
  }
  const post = add(c, [0.041, 0.074, 0.028])
  g.band(gun, post, -0.013, 0.167, 0.01, 0, 0.001, n, vertical)
  tokens(b, add(post, [0, 0.002, 0]), 0.046, 0.012, 11, true)
  g.box(oxide, add(post, [0, 0.157, 0]), [0.037, 0.011, 0.019], 0.002)
  const stub = add(c, [-0.042, 0.079, -0.027])
  g.band(paper, stub, -0.012, 0.15, 0.045, 0.018, 0.002, n + 4, vertical)
  g.band(ink, stub, 0.068, 0.093, 0.046, 0.042, 0.001, n + 4, vertical)
  g.band(iron, stub, -0.012, 0.141, 0.016, 0, 0.003, n, vertical)
  const cap: V = [0.117, 0.163, -0.032]
  g.band(blue, cap, -0.021, 0.022, 0.101, 0, 0.005, n + 6, lateral)
  g.band(ink, cap, 0.009, 0.039, 0.092, 0.052, 0.004, n + 6, lateral)
  g.band(tin, cap, 0.016, 0.043, 0.059, 0, 0.006, n + 6, lateral)
  screw(b, add(cap, [0.043, 0, 0]), X, 0.019)
  tube(
    gun,
    [
      [0.098, 0.092, -0.049],
      [0.155, 0.074, -0.051],
      [0.154, 0.039, -0.014],
    ],
    0.012,
    0.023,
  )
  flap(b, ink, [-0.009, 0.115, 0.095], 0.125, 0.063, 0.029, 0.011)
  stencil(b, 'DUE', [-0.009, 0.115, 0.124], front, 0.021, bone)
  if (fine) rub(b, [-0.021, 0.096, 0.124], 0.061, 80, 0.003)
}

/** Pleated toolcloth purse backed by a metal ledger clip. Tags tuck
 * under a stiff hinged lip. Spare pay washers remain on a tied thong. */
export function purse(b: Bench) {
  const { g, n, fine } = b
  const backing = metal.cord(0x5c4635)
  g.box(ink, [0.011, 0.012, 0.013], [0.327, 0.024, 0.19], 0.008)
  const fabric = stuffed(b, backing, {
    center: [0.004, 0.069, -0.019],
    size: [0.37, 0.109, 0.227],
    quality: [41, 32],
    round: 3.23,
    height(u, v, h) {
      return (0.014 * Math.sin(7 * u + v) + 0.003 * Math.cos(36 * u)) * Math.max(h, 0)
    },
    dye(u, v, h) {
      return 1 - 0.12 * Math.sin(8 * u + 3 * v) - Math.abs(h) * 0.09
    },
  })
  for (const s of sides) fabric.welt((fabric.n * s) / 4, ash, 0.003)
  for (let j = 0; j < 4; j++) {
    const x = j * 0.035 - 0.071
    const q: V = [x, 0.104 + j * 0.011, 0.008 + j * 0.005]
    g.box(j === 2 ? paper : metal.grit(0x918069), q, [0.171, 0.009, 0.167], 0.002, roll(0.24))
    for (const s of sides) {
      const p = add(q, [s * 0.055, 0.0196, -0.063])
      g.box(ink, p, [0.019, 0.003, 0.021], 0.001, roll(0.24))
    }
  }
  const top: V = [0.034, 0.1414, 0.024]
  const ax = roll(0.24)
  stencil(b, '48', top, [ax[1], X, mul(ax[2], -1)], 0.037, ink)
  for (let i = 0; i < 5; i++) {
    const d = i * 0.008 - 0.028
    g.box(
      shade(ink, 0.8 + 0.126 * i),
      add(top, [0.051, -0.2377 * d + 0.0004, 0.97134 * d]),
      [0.033 - i * 0.003, 0.001, 0.003],
      0,
      ax,
    )
  }
  g.box(hide, [0.026, 0.162, -0.098], [0.226, 0.116, 0.031], 0.009, roll(-0.278))
  web(b, gun, 0.041, 0.064, 0.008, [
    [0.067, -0.091],
    [0.182, -0.109],
    [0.222, -0.141],
    [0.238, -0.137],
    [0.241, -0.114],
    [0.196, -0.083],
  ])
  g.band(copper, [0.044, 0.186, -0.096], -0.08, 0.074, 0.016, 0, 0.003, n, lateral)
  g.box(ink, [0.003, 0.104, 0.091], [0.136, 0.073, 0.026], 0.006)
  flap(b, iron, [0.004, 0.106, 0.099], 0.112, 0.054, 0.019, 0.008)
  g.band(black, [0.003, 0.103, 0.118], -0.006, 0.007, 0.017, 0, 0.002, n, front)
  screw(b, [0.003, 0.103, 0.125], Z, 0.009)
  for (const s of sides) screw(b, [0.004 + 0.038 * s, 0.104, 0.118], Z, 0.005)
  web(b, hide, 0.15, 0.026, 0.006, [
    [0.043, -0.104],
    [0.111, -0.081],
    [0.113, 0.056],
    [0.056, 0.091],
    [0.014, 0.062],
  ])
  const c: V = [-0.128, 0.113, 0.047]
  g.pipe(iron, add(c, [0, -0.037, 0]), add(c, [0, 0.088, 0]), 0.008, n)
  tokens(b, c, 0.044, 0.013, 5, true)
  const lace = bezier(
    add(c, [0, 0.078, 0]),
    [-0.217, 0.251, 0.15],
    [-0.211, 0.021, 0.185],
    [-0.135, 0.034, 0.006],
    fine ? 26 : 11,
  )
  strand(g, hide, lace, 0.006, 7)
  if (fine) weep(g, [0.043, 0.125, 0.118], [0.003, -0.026, 0], Z, 0.005)
}
const black = metal.elastic(0x25211e)
