// Freight-bay power interface. The centre reference pilot and two
// annular power tracks are concentric, so the vehicle can dock nose-in
// or tail-in. The outer guard and earth brush contact first.
import { Z, add, type Shell, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { seal, steel, carbon, socketHead, tau, vertical, sides, front } from '../form.ts'
import { scuff, weep } from '../wear.ts'
import {
  boltRing,
  bronze,
  charcoal,
  cold,
  dog,
  down,
  heat,
  ivory,
  mill,
  nut,
  polar,
  primer,
  tar,
  zinc,
} from './hardware.ts'

export const shoe: V = [0.758, 2.78, 0.176]
export const chargeSeat = (s: number): V => [s * 1.52, 5.88, -0.078]

export function contact(g: Shell, fine: boolean) {
  const n = fine ? 44 : 12
  g.turn(
    steel,
    shoe,
    [
      [0.016, 0.133],
      [0.009, 0.14],
      [0.009, 0.161],
      [0.017, 0.17],
      [0.041, 0.176],
      [0.066, 0.17],
      [0.066, 0.137],
      [0.053, 0.12],
      [0.019, 0.12],
      [0.012, 0.133],
    ],
    n,
    vertical,
  )
  g.turn(
    seal,
    shoe,
    [
      [0.002, 0],
      [0.002, 0.025],
      [0.008, 0.029],
      [0.008, 0.129],
      [0.036, 0.137],
      [0.071, 0.148],
      [0.074, 0.128],
      [0.088, 0.074],
      [0.088, 0],
    ],
    n,
    vertical,
  )
  g.band(mill, shoe, 0, 0.018, 0.014, 0, 0.0018, fine ? 20 : 8, vertical)
  for (const r of [0.068, 0.109]) {
    g.turn(
      heat,
      shoe,
      [
        [0.0087, r - 0.013],
        [0.004, r - 0.011],
        [0.003, r - 0.009],
        [0.003, r + 0.009],
        [0.006, r + 0.011],
        [0.019, r + 0.011],
      ],
      n,
      vertical,
    )
  }
  g.band(dog, shoe, 0.061, 0.114, 0.148, 0, 0.006, n, vertical)
  g.band(cold, shoe, 0.083, 0.1, 0.149, 0.138, 0.002, n, vertical)
  if (!fine) return
  boltRing(g, shoe, down, -0.009, 0.151, 9, 0.007, 0.17)
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.21) * tau) / 8
    const p = polar(shoe, vertical, 0.037, a, 0.168)
    const out: V = [Math.cos(a), 0, -Math.sin(a)]
    g.pipe(carbon, p, add(p, [0.013 * out[0], 0, 0.013 * out[2]]), 0.008, 10)
    socketHead(g, add(p, [0.013 * out[0], 0, 0.013 * out[2]]), out, 0.0048)
  }
}

export function isolator(g: Shell, s: number, fine: boolean) {
  const p = chargeSeat(s),
    n = fine ? 36 : 10
  g.turn(
    zinc,
    p,
    [
      [0, 0],
      [0, 0.244],
      [0.012, 0.251],
      [0.034, 0.251],
      [0.053, 0.225],
      [0.055, 0.17],
      [0.083, 0.147],
      [0.084, 0],
    ],
    n,
    down,
  )
  g.band(tar, p, 0.065, 0.174, 0.142, 0, 0.018, n, down)
  g.turn(
    dog,
    p,
    [
      [0.151, 0],
      [0.151, 0.121],
      [0.163, 0.158],
      [0.196, 0.156],
      [0.244, 0.115],
      [0.267, 0.086],
      [0.267, 0],
    ],
    n,
    down,
  )
  if (fine) {
    for (const h of [0.088, 0.109, 0.13]) g.band(carbon, p, h, h + 0.011, 0.153, 0.121, 0.003, 24, down)
    boltRing(g, p, down, 0.054, 0.194, 8, 0.021, 0.33)
  }
}

export function wetHead(g: Shell, fine: boolean) {
  const n = fine ? 40 : 12
  g.turn(
    metal.enamel(0x394742),
    shoe,
    [
      [0.106, 0],
      [0.106, 0.127],
      [0.122, 0.164],
      [0.156, 0.158],
      [0.178, 0.128],
      [0.198, 0.12],
      [0.274, 0.108],
      [0.302, 0.078],
      [0.319, 0.067],
      [0.325, 0],
    ],
    n,
    vertical,
  )
  g.band(heat, shoe, 0.283, 0.317, 0.092, 0.046, 0.006, n, vertical)
  g.band(charcoal, shoe, 0.298, 0.417, 0.063, 0, 0.009, n, vertical)
  for (const s of sides) {
    const p: V = add(shoe, [s * 0.136, 0.129, 0.019])
    g.loft(
      dog,
      [
        [-0.081, 0.041, 0.051, 0.007, 0.008, 0],
        [-0.049, 0.064, 0.058, 0.011, 0, 0],
        [0.096, 0.043, 0.047, 0.008, -s * 0.023, 0],
        [0.17, 0.028, 0.023, 0.005, -s * 0.057, 0],
      ],
      p,
      vertical,
    )
    g.band(tar, p, 0.036, 0.073, 0.043, 0, 0.005, n, front)
    nut(g, add(p, [0, 0, 0.073]), front, 0.022, fine)
  }
  if (!fine) return
  for (let i = 0; i < 5; i++) {
    const h = 0.319 + i * 0.018
    g.band(seal, shoe, h, h + 0.014, 0.082 - i * 0.003, 0.055, 0.004, 28, vertical)
  }
  for (let j = 0; j < 26; j++) {
    const angle = (tau * j) / 26
    g.pipe(
      j % 6 ? zinc : bronze,
      polar(shoe, vertical, 0.2, angle, 0.118),
      polar(shoe, vertical, 0.262, angle, 0.11),
      0.0067,
      7,
    )
  }
}

export function coldHead(g: Shell, fine: boolean) {
  const p = add(shoe, [0, 0.208, 0])
  g.loft(
    ivory,
    [
      [-0.11, 0.176, 0.19, 0.048],
      [-0.081, 0.229, 0.196, 0.041],
      [0.027, 0.226, 0.196, 0.032],
      [0.08, 0.178, 0.156, 0.022],
      [0.105, 0.138, 0.149, 0.02],
    ],
    p,
    vertical,
  )
  g.box(charcoal, add(p, [0, 0.037, 0]), [0.449, 0.045, 0.397], 0.009)
  for (const s of sides) {
    const u = add(p, [s * 0.219, 0.004, 0.022])
    g.beam(primer, add(u, [s * 0.044, 0.046, 0]), add(u, [s * 0.003, -0.09, 0]), 0.084, 0.139, 0.005)
    g.pipe(steel, add(u, [0, 0.031, -0.124]), add(u, [0, 0.031, 0.101]), 0.028, fine ? 20 : 8)
    if (fine) socketHead(g, add(u, [0, 0.031, 0.101]), Z, 0.016)
  }
  if (!fine) return
  for (let j = 0; j < 7; j++)
    g.box(dog, add(p, [-0.129 + j * 0.043, -0.031, 0.197]), [0.022, 0.052, 0.012], 0.003)
  for (const s of sides)
    scuff(g, add(p, [s * 0.156, -0.066, 0.196]), add(p, [s * 0.178, -0.009, 0.196]), Z, 0.007, s)
}

export function dustHead(g: Shell, fine: boolean) {
  const n = fine ? 28 : 10
  g.band(charcoal, shoe, 0.101, 0.25, 0.124, 0, 0.014, n, vertical)
  g.band(steel, shoe, 0.142, 0.259, 0.109, 0, 0.006, n, vertical)
  g.band(primer, shoe, 0.116, 0.154, 0.148, 0.09, 0.008, n, vertical)
  const p = add(shoe, [0, 0.246, 0])
  g.box(dog, p, [0.396, 0.134, 0.209], 0.018)
  for (const s of sides) {
    const cap = add(p, [s * 0.133, 0, 0.103])
    g.band(heat, cap, -0.032, 0.023, 0.052, 0, 0.006, n, front)
    nut(g, add(cap, [0, 0, 0.023]), front, 0.027, fine)
  }
  if (!fine) return
  for (let j = 0; j < 20; j++) {
    const a = (j * tau) / 20
    g.pipe(
      j % 2 ? zinc : bronze,
      polar(shoe, vertical, 0.152, a, 0.127),
      polar(shoe, vertical, 0.211, a, 0.119),
      0.007,
      7,
    )
  }
  g.box(tar, add(p, [0, -0.016, 0.104]), [0.121, 0.045, 0.012], 0.004)
  for (let i = 0; i < 4; i++)
    g.box(i === 2 ? bronze : mill, add(p, [0.032 - i * 0.022, -0.016, 0.11]), [0.01, 0.025, 0.003])
  weep(g, add(p, [-0.078, 0.049, 0.1045]), [0.006, -0.074, 0], Z, 0.026, 38)
}
