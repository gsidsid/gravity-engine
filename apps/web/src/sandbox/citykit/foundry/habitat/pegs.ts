import { X, Y, Z, add, mul, tilt, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { front, shade, sides, skin, strand, tau, vertical } from '../form.ts'
import {
  bronze,
  gun,
  hash,
  hide,
  ink,
  iron,
  oil,
  oxide,
  screw,
  stencil,
  tin,
} from '../household/hardware.ts'
import { peg } from './cloth.ts'
import { ash, blue, flap, pine, rub, spruce, zinc, type Bench } from './trim.ts'

/** Split tray for ferrying clean spring pegs between landing and line. */
export function carrier(b: Bench) {
  const { g, n, tube } = b
  g.box(gun, [0, 0.012, 0], [0.378, 0.024, 0.248], 0.005)
  for (const s of sides) {
    g.box(shade(pine, 0.84), [s * 0.185, 0.077, 0], [0.021, 0.136, 0.252], 0.005)
    g.box(spruce, [s * 0.18, 0.09, 0.119], [0.047, 0.121, 0.064], 0.008)
    g.box(ink, [s * 0.185, 0.078, -0.114], [0.041, 0.12, 0.047], 0.005)
    for (const y of [0.037, 0.132]) screw(b, [s * 0.18, y, 0.151], Z, 0.008)
    for (const y of [0.045, 0.096])
      g.box(shade(pine, 0.82 + y), [0, y, 0.115 * s], [0.369, 0.039, 0.015], 0.003)
    const p: V = [s * 0.201, 0.118, 0.004]
    g.band(zinc, p, -0.015, 0.014, 0.018, 0, 0.002, n, [X, Y, Z])
    screw(b, add(p, [0.014 * s, 0, 0]), mul(X, s), 0.007)
    tube(
      iron,
      [
        [s * 0.201, 0.117, 0],
        [s * 0.191, 0.223, 0],
        [s * 0.086, 0.228, 0.005],
        [s * 0.048, 0.228, 0.005],
      ],
      0.009,
      0.032,
    )
    for (let j = -3; j <= 3; j++) {
      if (j === 3 && s < 0) continue
      const x = 0.046 * j
      g.box(ink, [x, 0.063, s * 0.061], [0.033, 0.081, 0.041], 0.004)
      peg(b, [x, 0.116, s * 0.062], j === 2 && s > 0 ? oxide : j < 0 ? ash : pine)
    }
  }
  g.pipe(hide, [-0.083, 0.228, 0.005], [0.083, 0.228, 0.005], 0.016, n)
  for (const s of sides)
    g.band(bronze, [s * 0.076, 0.228, 0.005], -0.004, 0.004, 0.017, 0.012, 0.001, n, [X, Y, Z])
  g.box(ink, [0, 0.083, 0.122], [0.124, 0.063, 0.014], 0.004)
  stencil(b, '13', [0, 0.083, 0.129], front, 0.035, tin)
  rub(b, [0.018, 0.038, 0.1225], 0.117, 258)
}

/** Thin magnetic transport strip. The long hooks slide down to stow
 * beside the release paddles. Ice cannot collect in the open channel. */
export function rail(b: Bench) {
  const { g, n, fine, tube } = b
  g.loft(
    blue,
    [
      [0, 0.201, 0.067, 0.028],
      [0.018, 0.217, 0.084, 0.035],
      [0.044, 0.211, 0.083, 0.031],
      [0.067, 0.169, 0.052, 0.022],
    ],
    [0, 0, 0],
    vertical,
  )
  g.box(oil, [0.001, 0.068, 0], [0.327, 0.031, 0.098], 0.009)
  g.box(gun, [0.021, 0.084, 0], [0.262, 0.019, 0.071], 0.004)
  for (let i = -2; i <= 2; i++) {
    const x = 0.025 + i * 0.051
    g.box(ink, [x, 0.124, 0.001], [0.036, 0.092, 0.037], 0.006)
    g.box(iron, [x, 0.141, 0.018], [0.029, 0.101, 0.018], 0.004)
    g.box(i === -1 ? oxide : blue, [x, 0.107, 0.031], [0.034, 0.048, 0.017], 0.005)
    g.band(gun, [x, 0.137, 0.027], -0.011, 0.012, 0.014, 0, 0.002, n, front)
    screw(b, [x, 0.137, 0.039], Z, 0.006)
    tube(
      zinc,
      [
        [x, 0.188, 0.016],
        [x, 0.222, 0.012],
        [x, 0.219, -0.065],
        [x, 0.142, -0.076],
        [x, 0.137, -0.041],
      ],
      0.007,
      0.022,
    )
    if (fine) for (const y of [0.163, 0.18]) g.box(tin, [x, y, 0.028], [0.024, 0.005, 0.004], 0.0006)
  }
  tube(
    ink,
    [
      [-0.179, 0.023, 0.027],
      [-0.182, 0.115, 0.044],
      [-0.128, 0.127, 0.044],
      [-0.128, 0.017, 0.026],
    ],
    0.009,
    0.019,
  )
  flap(b, gun, [0, 0.038, 0.073], 0.179, 0.036, 0.016, 0.007)
  stencil(b, '4 KG', [0, 0.038, 0.089], front, 0.019, zinc)
  for (const s of sides) screw(b, [s * 0.081, 0.039, 0.089], Z, 0.005)
  g.box(gun, [0.194, 0.041, 0.021], [0.024, 0.066, 0.071], 0.006)
}

/** Oval willow basket. Weft alternates in front and behind the
 * uprights. The short bobbin is loaded with spare wash line. */
export function willow(b: Bench) {
  const { g, n, fine } = b
  const wicker = metal.cord(0x805c3d)
  const p: V = [0, 0, 0]
  g.loft(
    hide,
    [
      [0, 0.141, 0.109, 0.064],
      [0.022, 0.152, 0.113, 0.068],
      [0.032, 0.15, 0.117, 0.065],
    ],
    p,
    vertical,
  )
  const count = fine ? 24 : 14
  const rail = (a: number, t: number, d: number): V => {
    const r = 0.022 * t + d
    return [(0.151 + r) * Math.sin(a), 0.021 + 0.103 * t, (0.112 + r) * Math.cos(a)]
  }
  for (let i = 0; i < count; i++) {
    const a = (i * tau) / count
    g.pipe(hide, rail(a, -0.093, 0), rail(a, 1.109, 0), 0.005, n)
  }
  for (let i = 0; i < 9; i++) {
    const seg = fine ? 7 : 5
    const pts = Array.from({ length: count * 3 + 1 }, (_, j) => {
      const a = (j * tau) / (count * 3)
      return Array.from({ length: seg }, (_, k) =>
        rail(
          a,
          i / 8 + 0.059 * Math.sin((k * tau) / seg),
          0.006 * Math.cos((j * Math.PI) / 3 + i * Math.PI) + 0.005 * Math.cos((k * tau) / seg),
        ),
      )
    })
    skin(g, pts, i === 7 ? ash : shade(wicker, 0.847 + 0.187 * hash(i, 3)), true, true)
  }
  g.box(ink, [-0.061, 0.085, 0.119], [0.093, 0.06, 0.019], 0.007)
  g.box(spruce, [-0.061, 0.085, 0.129], [0.081, 0.049, 0.012], 0.004)
  stencil(b, '8', [-0.061, 0.085, 0.135], front, 0.021, tin)
  for (const s of sides) screw(b, [-0.061 + s * 0.029, 0.085, 0.135], Z, 0.004)
  const c: V = [-0.073, 0.033, 0.011]
  g.band(ink, c, -0.014, 0.137, 0.057, 0, 0.003, n + 6, vertical)
  for (const y of [-0.003, 0.124]) g.band(pine, c, y, y + 0.017, 0.077, 0.021, 0.002, n + 4, vertical)
  const thread = Array.from({ length: fine ? 194 : 98 }, (_, j): V => {
    const t = j / (fine ? 193 : 97)
    return add(c, [0.061 * Math.sin(t * 8 * tau), 0.016 + 0.106 * t, 0.061 * Math.cos(t * 8 * tau)])
  })
  strand(g, ash, thread, 0.007, 6)
  for (let j = 0; j < 3; j++)
    for (const s of sides) {
      const x = 0.031 + j * 0.031,
        z = 0.046 * s
      const y = 0.156 + 0.048 * hash(j, s)
      g.box(j === 2 ? pine : hide, [x, y * 0.5 + 0.022, z], [0.021, y, 0.029], 0.004, tilt(0.056))
      for (const h of sides)
        g.box(pine, [x - 0.008, y + 0.026, z + 0.013 * h], [0.023, 0.033, 0.011], 0.002)
      g.band(
        j === 2 ? bronze : iron,
        [x - 0.002, y - 0.031, z],
        -0.009,
        0.009,
        0.021,
        0.012,
        0.002,
        n,
        vertical,
      )
    }
  const end: V[] = [
    [-0.066, 0.134, 0.071],
    [-0.026, 0.162, 0.108],
    [0.013, 0.16, 0.11],
    [0.033, 0.126, 0.142],
    [0.074, 0.079, 0.143],
    [0.163, 0.052, 0.067],
    [0.186, 0.026, -0.011],
  ]
  strand(g, ash, end, 0.007, 7)
}
