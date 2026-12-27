import { metal } from '../../../port/metalwork'
import { X, Y, Z, add, mul, sub, along, type V } from '../../../vessel/geometry'
import type { Bench } from '../../market/craft.ts'
import { front, vertical, lateral, sides, tau, skin, shade, bezier, strand } from '../form.ts'
import { cast } from '../mineral.ts'
import { scuff, weep, weld } from '../wear.ts'
import {
  bronze,
  copper,
  gun,
  hash,
  hide,
  ink,
  iron,
  legend,
  oil,
  oxide,
  rust,
  screw,
  tin,
  union,
  conduit,
} from './hardware.ts'
import { aerator, bowl, drainBase, grate, valve } from './sanitary.ts'

const raw = metal.carbon(0x423633)
const brick = metal.enamel(0x683c31)
const linen = metal.cord(0x716551)
const shale = metal.grit(0x776251)
const key = metal.enamel(0xa17238)

function frame(b: Bench) {
  const { g, fine, tube } = b
  for (const s of sides) {
    const x = 0.416 * s
    const foot: V = [x, 0.042, 0.264]
    const root: V = [x, 0.048, -0.234]
    const eye: V = [0.281 * s, 1.824, -0.194]
    const knee: V = [0.344 * s, 0.858, -0.104]
    g.loft(
      raw,
      [
        [-0.345, 0.069, 0.021, 0.009],
        [-0.292, 0.082, 0.034, 0.012],
        [0.276, 0.067, 0.034, 0.012],
        [0.369, 0.06, 0.018, 0.008],
      ],
      [x, 0.034, 0],
      front,
    )
    cast(g, shale, [x, 0.113, -0.037], front, 0.209, 0.131, 0.275, fine, { ties: [1, 1], lot: 83 })
    g.beam(raw, foot, knee, 0.055, 0.047, 0.004)
    g.beam(raw, root, eye, 0.064, 0.071, 0.006)
    g.beam(
      brick,
      add(root, [0.028 * s, 0, -0.017]),
      add(eye, [0.028 * s, 0, -0.017]),
      0.03,
      0.019,
      0.004,
    )
    g.beam(raw, knee, eye, 0.048, 0.043, 0.0045)
    for (let j = 0; j < 4; j++) {
      const y = 0.349 + j * 0.311
      const r = (y - 0.048) / 1.776
      const p = add(root, mul(sub(eye, root), r))
      const q =
        j === 0
          ? add(foot, mul(sub(knee, foot), (y - 0.042) / 0.816))
          : j === 1
            ? add(foot, mul(sub(knee, foot), (y - 0.042) / 0.816))
            : add(knee, mul(sub(eye, knee), (y - 0.858) / 0.966))
      g.beam(gun, p, q, 0.037, 0.072, 0.005)
    }
    g.box(ink, eye, [0.151, 0.143, 0.127], 0.016)
    g.band(copper, eye, -0.072, 0.083, 0.057, 0, 0.004, 12, front)
    g.band(iron, eye, 0.076, 0.096, 0.032, 0, 0.004, 6, front)
    g.box(brick, add(foot, [0, 0.036, -0.014]), [0.118, 0.087, 0.091], 0.007)
    for (const t of sides) {
      const h: V = [x + t * 0.044, 0.078, 0.2955]
      screw(b, h, Z, 0.009)
      if (fine) weep(g, h, [0, -0.031, 0], Z, 0.006, t * 27)
    }
    tube(
      tin,
      [
        [0.345 * s, 0.827, -0.12],
        [0.345 * s, 0.827, 0.231],
        [0.266 * s, 0.827, 0.231],
      ],
      0.014,
      0.041,
    )
    g.box(ink, [0.342 * s, 0.813, -0.008], [0.068, 0.066, 0.316], 0.009)
    if (fine) {
      weld(g, [0.326 * s, 0.846, -0.157], [0.326 * s, 0.846, -0.082], Y, 0.0027, 913)
      scuff(g, [0.338 * s, 0.846, -0.083], [0.343 * s, 0.846, 0.085], Y, 0.0041, s * 49)
    }
  }
  g.beam(iron, [-0.416, 0.238, -0.234], [0.416, 0.238, -0.234], 0.058, 0.081, 0.007)
  g.beam(ink, [-0.371, 0.829, -0.321], [0.371, 0.829, -0.321], 0.092, 0.112, 0.008)
  for (const s of sides) g.box(raw, [0.351 * s, 0.853, -0.244], [0.082, 0.059, 0.153], 0.007)
  g.beam(raw, [-0.338, 1.855, -0.182], [0.338, 1.855, -0.182], 0.104, 0.077, 0.009)
  for (const s of sides) {
    const p: V = [0.364 * s, 0.859, -0.245],
      q: V = [-0.29 * s, 1.748, -0.24]
    g.beam(tin, p, q, 0.018, 0.027, 0.003)
    if (fine) weld(g, add(p, [0, 0, 0.012]), add(p, [0, 0.036, 0.012]), Z, 0.0018, 49)
  }
}

function sump(b: Bench) {
  const { g, fine, tube, n } = b
  bowl(
    b,
    metal.turned(0x926648),
    [
      [0.66, 0.026, 0.026],
      [0.67, 0.114, 0.114],
      [0.695, 0.186, 0.186],
      [0.729, 0.23, 0.23],
      [0.765, 0.267, 0.267],
      [0.806, 0.29, 0.29],
      [0.839, 0.309, 0.309],
      [0.861, 0.31, 0.31],
      [0.865, 0.324, 0.324],
      [0.87, 0.329, 0.329],
      [0.879, 0.325, 0.325],
      [0.881, 0.318, 0.318],
      [0.879, 0.303, 0.303],
      [0.857, 0.297, 0.297],
      [0.833, 0.292, 0.292],
      [0.807, 0.28, 0.28],
      [0.778, 0.257, 0.257],
      [0.748, 0.228, 0.228],
      [0.724, 0.19, 0.19],
      [0.709, 0.143, 0.143],
      [0.697, 0.063, 0.063],
      [0.692, 0.025, 0.025],
    ],
    10,
    true,
  )
  const c = grate
  g.band(raw, c, 0.138, 0.167, 0.324, 0.305, 0.004, fine ? 68 : 24, vertical)
  g.band(iron, c, 0.132, 0.139, 0.315, 0.301, 0.002, fine ? 68 : 24, vertical)
  for (let i = 0; i < 16; i++) {
    const a = (tau * i) / 16
    const normal: V = [Math.sin(a), 0, Math.cos(a)]
    screw(b, add(c, add(mul(normal, 0.322), [0, 0.153, 0])), normal, 0.0057, bronze)
  }
  g.band(iron, c, -0.064, -0.022, 0.043, 0, 0.006, n, vertical)
  const jar: V = [-0.176, 0.064, -0.078]
  g.box(raw, [-0.185, 0.203, -0.165], [0.343, 0.056, 0.273], 0.007)
  g.turn(
    brick,
    jar,
    [
      [0.162, 0],
      [0.162, 0.107],
      [0.182, 0.134],
      [0.209, 0.143],
      [0.411, 0.143],
      [0.434, 0.136],
      [0.465, 0.109],
      [0.479, 0.068],
      [0.484, 0],
    ],
    n * 2,
    vertical,
  )
  for (const d of [0.223, 0.384]) {
    g.band(oil, jar, d - 0.021, d + 0.021, 0.148, 0.14, 0.002, n * 2, vertical)
    g.band(tin, jar, d - 0.013, d + 0.013, 0.151, 0.147, 0.001, n * 2, vertical)
    g.box(gun, add(jar, [0, d, 0.151]), [0.062, 0.037, 0.015], 0.003)
    for (const s of sides) screw(b, add(jar, [s * 0.021, d, 0.1585]), Z, 0.0058)
  }
  g.band(raw, jar, 0.47, 0.5, 0.073, 0, 0.005, n, vertical)
  tube(
    bronze,
    [
      [0, 0.635, 0.055],
      [0, 0.606, 0.055],
      [-0.176, 0.606, 0.055],
      [-0.176, 0.606, -0.078],
      [-0.176, 0.55, -0.078],
    ],
    0.023,
    0.027,
  )
  union(b, [-0.096, 0.606, 0.055], X, 0.023)
  g.box(raw, [-0.176, 0.369, 0.061], [0.179, 0.096, 0.021], 0.005)
  legend(b, 'CARBON', [-0.176, 0.368, 0.0715], 0.021)
  drainBase(b, 0.122)
  tube(
    gun,
    [
      [0, 0.106, -0.246],
      [0, 0.294, -0.246],
      [-0.176, 0.294, -0.246],
      [-0.176, 0.294, -0.184],
    ],
    0.024,
    0.04,
  )
  if (fine) {
    for (let j = 0; j < 6; j++) {
      const a = (tau * j) / 6
      screw(b, add(jar, [0.057 * Math.cos(a), 0.5, 0.057 * Math.sin(a)]), Y, 0.0047)
    }
    scuff(g, [-0.25, 0.334, 0.0715], [-0.203, 0.329, 0.0715], Z, 0.0033, 24, iron)
  }
}

export function rancor(b: Bench) {
  frame(b)
  sump(b)
  reservoir(b)
  feed(b)
  piston(b)
  dispenser(b)
}

// A pressurised textile gusset. The centre bulges below the suspension
// straps. Folds fan out from both yokes, with puckering at the hem.
function reservoir(b: Bench) {
  const { g, fine, tube } = b
  const n = fine ? 84 : 26,
    h = fine ? 49 : 14
  function cloth(u: number, t: number, off = 0): V {
    const angle = tau * u
    const a = Math.cos(angle),
      z = -Math.sin(angle)
    const factor = (Math.abs(a) ** 3.91 + Math.abs(z) ** 3.91) ** (-1 / 3.91)
    const rx = 0.211 - 0.109 * Math.exp(-22 * t) - 0.027 * t ** 3
    const rz = 0.111 - 0.092 * Math.exp(-11 * t) - 0.082 * t ** 3 + 0.016 * Math.sin(Math.PI * t)
    const v = a * factor
    const tuck = (1 - t) ** 3 * Math.sin(31 * v + 7 * Math.sin(8 * t + v * 4))
    const grain =
      0.0019 * Math.sin(31 * t - 13 * v) + 0.0031 * tuck + 0.0017 * Math.sin(18 * v + 17 * t)
    const pocket = 0.014 * Math.exp(-((t - 0.314) ** 2) / 0.018) * Math.cos(13 * v - 5 * t)
    const belt = Math.exp(-((t - 0.419) ** 2) / 0.002)
    const dent = -0.007 * belt - 0.0065 * Math.cos(23 * v - 6 * t) * t ** 3
    const x = (rx + off + grain + dent) * v
    const y =
      1.296 +
      0.457 * t +
      0.011 * t * t * Math.cos(10 * v + 4 * t) -
      0.016 * (1 - t) ** 5 * z +
      0.003 * tuck
    const w = -0.061 - 0.04 * t + z * factor * (rz + off + grain + pocket + dent)
    return [x, y, w]
  }
  const rows = Array.from({ length: h + 1 }, (_, j) =>
    Array.from({ length: n }, (_, k) => cloth(k / n, j / h)),
  )
  skin(
    g,
    rows,
    (j, k, p, n) => {
      const stain = 0.14 * Math.exp(-((p[1] - 1.394) ** 2) / 0.0025)
      const drips = 0.051 * (1 + Math.sin(70 * p[0] + 4 * p[1])) * Math.max(0, 1 - (p[1] - 1.296) * 4)
      return shade(linen, 0.933 + 0.11 * hash(k, j, 819) + 0.059 * n[1] - stain - drips)
    },
    true,
  )
  for (const j of [0, h]) {
    const pole: V = j ? [0, 1.749, -0.101] : [0, 1.277, -0.059]
    for (let i = 0; i < n; i++)
      g.face([rows[j][i], rows[j][(i + 1) % n], pole], hide, j ? Y : mul(Y, -1))
  }
  // Rolled cord along the welded sides of the water pocket
  for (const u of [0, 0.5]) {
    strand(
      g,
      hide,
      rows.map((row) => row[Math.floor(u * n)]),
      0.0044,
      fine ? 9 : 6,
    )
    if (fine) {
      for (let j = 2; j < h - 1; j += 2) {
        const p = rows[j][Math.floor(u * n)],
          q = rows[j + 1][Math.floor(u * n)]
        g.pipe(tin, add(p, [0, 0, 0.004]), add(q, [0, 0, 0.004]), 0.0009, 5)
      }
    }
  }
  // Clamping web follows the depression which the strap makes.
  const web = metal.cord(0x41392e)
  for (const mid of [0.421, 0.886]) {
    const count = fine ? 9 : 3
    const bands = Array.from({ length: count + 1 }, (_, j) => {
      const y = mid + (j / count - 0.5) * 0.073
      return Array.from({ length: n }, (_, k) => cloth(k / n, y, j && j < count ? 0.004 : -0.004))
    })
    skin(
      g,
      bands,
      (j, k) => shade(web, (j === 1 || j === count - 1 ? 1.42 : 0.96) + 0.102 * hash(k, j)),
      true,
    )
    if (fine) {
      for (let i = 0; i < n; i += 2) {
        const j = 2
        g.pipe(linen, bands[j][i], bands[j][(i + 1) % n], 0.00091, 5)
      }
    }
  }
  for (const s of sides) {
    const x = s * 0.131
    g.box(raw, [x, 1.751, -0.096], [0.089, 0.052, 0.067], 0.008)
    g.box(tin, [x, 1.752, -0.059], [0.079, 0.049, 0.012], 0.003)
    for (const t of sides) screw(b, [x + t * 0.026, 1.752, -0.053], Z, 0.0065)
    // Bare eye pinned into the upper beam. No decorative fake buckles.
    g.band(iron, [x, 1.809, -0.082], -0.015, 0.012, 0.032, 0.021, 0.003, 16, front)
    tube(
      bronze,
      [
        [x, 1.744, -0.087],
        [x, 1.785, -0.087],
        [x, 1.785, -0.055],
      ],
      0.007,
      0.009,
    )
    g.pipe(ink, [x, 1.83, -0.158], [x, 1.83, -0.053], 0.011, 12)
    g.band(iron, [x, 1.83, -0.056], -0.004, 0.017, 0.018, 0, 0.002, 6, front)
    if (fine) weep(g, [x + 0.026, 1.747, -0.053], [0, -0.013, 0], Z, 0.0054, 11)
  }
  // Service patch and bar-tacked hand repairs on the forward face.
  const p: V = [0.009, 1.52, 0.043]
  g.box(hide, p, [0.173, 0.098, 0.042], 0.008)
  g.box(raw, add(p, [0, 0, 0.022]), [0.161, 0.089, 0.007], 0.002)
  legend(b, 'WASH 8L', add(p, [0, 0.012, 0.0255]), 0.016, hide)
  for (const s of sides)
    for (const t of sides) screw(b, add(p, [s * 0.068, t * 0.034, 0.0255]), Z, 0.0042)
  if (fine)
    for (let i = 0; i < 18; i++) {
      const x = -0.048 + i * 0.0054
      g.box(i % 3 ? iron : linen, add(p, [x, -0.02, 0.0258]), [i % 4 ? 0.002 : 0.0034, 0.012, 0.0015])
    }
}

function feed(b: Bench) {
  const { g, n, fine, tube } = b
  // Replaceable ceramic charcoal filter in the short line to the cock.
  g.turn(
    bronze,
    [0, 1.254, -0.057],
    [
      [0, 0],
      [0, 0.031],
      [0.009, 0.037],
      [0.027, 0.037],
      [0.04, 0.061],
      [0.053, 0.063],
      [0.058, 0.055],
      [0.058, 0],
    ],
    n,
    vertical,
  )
  g.band(oil, [0, 1.281, -0.057], -0.009, 0.01, 0.046, 0.03, 0.003, n, vertical)
  tube(
    copper,
    [
      [0, 1.256, -0.057],
      [0, 1.192, -0.057],
      [0, 1.192, 0.055],
      [0, 1.146, 0.055],
    ],
    0.012,
    0.026,
  )
  union(b, [0, 1.231, -0.057], Y, 0.012)
  g.band(raw, [0, 1.192, 0.055], -0.058, 0.037, 0.032, 0, 0.006, n, front)
  g.band(bronze, [0, 1.192, 0.055], -0.042, -0.021, 0.036, 0.028, 0.003, n, front)
  g.band(copper, [0, 1.192, 0.055], 0.029, 0.047, 0.028, 0, 0.003, n, front)
  valve(b, [0, 1.192, 0.097], 0.061, key)
  aerator(b, bronze)
  if (fine)
    for (const t of sides)
      g.band(tin, [0, 1.192, 0.055], t * 0.003, t * 0.003 + 0.0015, 0.033, 0.03, 0.0004, n, front)
}

function piston(b: Bench) {
  const { g, fine, tube, n } = b
  const c: V = [0.441, 0, -0.058]
  g.turn(
    copper,
    c,
    [
      [0.177, 0],
      [0.177, 0.03],
      [0.221, 0.056],
      [0.252, 0.058],
      [0.597, 0.058],
      [0.627, 0.051],
      [0.651, 0.03],
      [0.651, 0],
    ],
    2 * n,
    vertical,
  )
  for (const y of [0.287, 0.55]) {
    // Hot band and frame clamp hold the ram off the channels.
    g.box(raw, add(c, [-0.036, y, -0.082]), [0.128, 0.061, 0.168], 0.006)
    g.band(oil, c, y - 0.029, y + 0.029, 0.062, 0.057, 0.002, n, vertical)
    g.band(ink, c, y - 0.021, y + 0.021, 0.069, 0.061, 0.003, n, vertical)
    g.box(tin, add(c, [0, y, 0.067]), [0.092, 0.048, 0.018], 0.004)
    for (const s of sides) screw(b, add(c, [s * 0.026, y, 0.076]), Z, 0.0079)
  }
  g.band(ink, c, 0.572, 0.631, 0.069, 0, 0.009, n, vertical)
  g.band(bronze, c, 0.626, 0.678, 0.042, 0, 0.005, 8, vertical)
  g.band(oil, c, 0.667, 0.683, 0.038, 0, 0.004, 16, vertical)
  g.band(iron, c, 0.665, 0.858, 0.022, 0, 0.003, n, vertical)
  g.band(gun, c, 0.828, 0.868, 0.031, 0, 0.003, n, vertical)
  g.box(raw, [0.415, 0.749, -0.161], [0.085, 0.247, 0.057], 0.005)
  g.box(ink, [0.423, 0.739, -0.211], [0.155, 0.072, 0.132], 0.007)
  g.box(brick, [0.427, 0.768, -0.022], [0.046, 0.038, 0.148], 0.006)
  g.box(oil, [0.427, 0.791, 0.029], [0.042, 0.017, 0.042], 0.004)
  screw(b, [0.45, 0.767, -0.018], X, 0.006)
  // Lever pivots. Broad free end is wound with salvaged twill.
  const a: V = [0.441, 0.804, -0.156],
    p: V = [0.441, 0.859, -0.053],
    q: V = [0.441, 1.015, 0.244]
  g.beam(gun, a, q, 0.042, 0.055, 0.005)
  for (const v of [a, p]) {
    g.band(ink, v, -0.064, 0.061, 0.041, 0, 0.004, n, lateral)
    g.band(tin, v, 0.056, 0.078, 0.032, 0, 0.003, n, lateral)
    g.band(iron, v, 0.074, 0.089, 0.019, 0, 0.003, 6, lateral)
    g.band(oxide, v, -0.067, -0.058, 0.032, 0, 0.001, 8, lateral)
  }
  const d: V = [0.441, 1.085, 0.377]
  const axis = along(q, d)
  g.band(ink, q, -0.044, 0.154, 0.032, 0, 0.005, n, axis)
  g.band(tin, q, -0.042, -0.023, 0.038, 0, 0.003, n, axis)
  g.band(tin, q, 0.137, 0.156, 0.034, 0, 0.003, n, axis)
  if (fine) {
    for (let j = 0; j < 11; j++) {
      const v = 0.014 * j - 0.02
      g.band(shade(hide, 0.86 + 0.24 * hash(j, 0)), q, v, v + 0.0136, 0.0348, 0.031, 0.0014, n, axis)
    }
    const sleeve = Array.from({ length: 116 }, (_, i) => {
      const t = tau * i * 0.04
      const p = add(q, mul(axis[0], -0.023 + 0.00142 * i))
      return add(p, add(mul(axis[1], 0.034 * Math.cos(t)), mul(axis[2], 0.034 * Math.sin(t))))
    })
    strand(g, raw, sleeve, 0.0021, 6)
    for (const y of [0.217, 0.256, 0.325, 0.507])
      g.band(tin, c, y, y + 0.004, 0.059, 0.041, 0.0008, 32, vertical)
  }
  tube(
    bronze,
    [
      [0.441, 0.228, -0.058],
      [0.441, 0.228, -0.329],
      [0.441, 1.733, -0.329],
      [0.092, 1.733, -0.329],
      [0.092, 1.733, -0.091],
    ],
    0.012,
    0.041,
  )
  for (const y of [0.373, 0.782, 1.185, 1.623]) {
    g.box(ink, [0.378, y, -0.276], [0.167, 0.024, 0.11], 0.004)
    g.band(tin, [0.441, y, -0.329], -0.018, 0.018, 0.024, 0.011, 0.002, n, vertical)
    screw(b, [0.42, y, -0.221], Z, 0.0062)
  }
  union(b, [0.242, 1.733, -0.329], X, 0.012)
  union(b, [0.092, 1.733, -0.219], Z, 0.012)
  g.band(raw, [0.092, 1.733, -0.12], -0.045, 0.028, 0.025, 0, 0.004, n, front)
  const suction = bezier(
    [-0.147, 0.487, -0.064],
    [-0.06, 0.411, 0.301],
    [0.34, 0.069, 0.374],
    [0.441, 0.204, -0.058],
    fine ? 28 : 11,
  )
  conduit(b, suction, 0.017, 0.017, oil)
  if (fine) {
    weld(g, [0.335, 0.8825, -0.189], [0.371, 0.8825, -0.189], Y, 0.0034, 307)
    for (const s of sides)
      scuff(g, [0.407, 0.552 + s * 0.004, 0.018], [0.438, 0.561 + s * 0.004, 0.018], Z, 0.0028, 651)
  }
}

function dispenser(b: Bench) {
  const { g, fine, n, tube } = b
  g.box(raw, [-0.431, 0.831, 0.016], [0.162, 0.038, 0.224], 0.005)
  g.beam(gun, [-0.49, 0.831, -0.011], [-0.347, 0.736, -0.105], 0.039, 0.036, 0.004)
  g.box(ink, [-0.45, 0.865, 0.023], [0.164, 0.037, 0.219], 0.006)
  g.box(tin, [-0.451, 0.874, 0.086], [0.129, 0.03, 0.079], 0.003)
  g.box(brick, [-0.45, 1.016, -0.053], [0.155, 0.309, 0.076], 0.014)
  g.box(raw, [-0.435, 1.079, -0.143], [0.191, 0.046, 0.185], 0.005)
  const c: V = [-0.453, 0.971, 0.035]
  g.turn(
    shale,
    c,
    [
      [0, 0],
      [0, 0.025],
      [0.021, 0.043],
      [0.039, 0.057],
      [0.168, 0.063],
      [0.193, 0.052],
      [0.204, 0.032],
      [0.212, 0.026],
      [0.212, 0],
    ],
    n * 2,
    vertical,
  )
  g.band(oil, c, 0.197, 0.227, 0.039, 0, 0.003, n, vertical)
  g.band(copper, c, 0.216, 0.232, 0.041, 0, 0.002, 8, vertical)
  g.band(gun, c, 0.109, 0.163, 0.069, 0, 0.002, n, vertical)
  g.band(raw, c, 0.008, 0.043, 0.059, 0, 0.004, n, vertical)
  g.band(iron, c, -0.011, 0.01, 0.029, 0, 0.002, n, vertical)
  g.box(gun, add(c, [0, 0.009, 0.044]), [0.048, 0.027, 0.059], 0.003)
  g.box(key, add(c, [0, 0.004, 0.085]), [0.075, 0.019, 0.046], 0.004)
  g.box(hide, add(c, [0, 0.126, 0.065]), [0.101, 0.07, 0.021], 0.003)
  legend(b, 'ASH', add(c, [0, 0.133, 0.0755]), 0.018)
  tube(
    gun,
    [
      [-0.524, 1.008, -0.056],
      [-0.53, 1.008, 0.109],
      [-0.53, 0.864, 0.109],
    ],
    0.008,
    0.025,
  )
  if (fine) {
    g.band(rust, c, 0.088, 0.099, 0.064, 0.059, 0.002, 24, vertical)
    for (let j = 0; j < 5; j++) {
      g.box(ink, add(c, [-0.034 + 0.017 * j, -0.082, 0.062]), [0.009, 0.004, 0.051], 0.001)
      const u = -0.031 + 0.016 * j
      g.box(raw, add(c, [u, 0.013, 0.086]), [0.004, 0.003, 0.031], 0.001)
    }
    scuff(g, [-0.499, 0.846, 0.128], [-0.462, 0.844, 0.128], Z, 0.0031, 39)
  }
}
