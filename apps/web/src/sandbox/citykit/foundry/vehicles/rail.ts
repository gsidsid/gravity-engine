import { formedTube, strand } from './street.ts'
import { add, mul, type Axes, type Shell, type V, X, Y, Z } from '../../../vessel/geometry'
import { bezier, coordinate, forge, front, sides, tau, vertical } from '../form.ts'
import {
  black,
  bronze,
  broadside,
  chrome,
  fasten,
  iron,
  lead,
  loom,
  panel,
  tread,
  type Fleet,
} from './coachwork.ts'
import { strut } from './running.ts'
import { threshold } from './saloon.ts'

// Matched to a 600 × 80 flange. An opposed pair of resilient rollers
// bears on the upper surface. The inner axle caps stop short of the web.
function roller(g: Shell, p: Fleet, s: number, z: number) {
  const x = 0.245 * s,
    f = broadside(s),
    shaft: Axes = [mul(X, s), Y, mul(Z, s)]
  const r = p.ice ? 0.142 : p.alpine ? 0.163 : 0.154
  const hub: V = [x, 3.22 + r, z],
    n = p.fine ? 40 : 12
  if (p.fine)
    g.turn(
      p.ice ? p.cast : tread,
      hub,
      [
        [-0.064, 0.111],
        [-0.064, r - 0.018],
        [-0.054, r - 0.004],
        [-0.04, r],
        [0.039, r],
        [0.057, r - 0.007],
        [0.064, r - 0.021],
        [0.064, 0.109],
      ],
      n,
      shaft,
    )
  else
    g.turn(
      p.ice ? p.cast : tread,
      hub,
      [
        [-0.064, 0.112],
        [-0.042, r],
        [0.042, r],
        [0.063, 0.11],
      ],
      n,
      shaft,
    )
  g.turn(
    lead,
    hub,
    [
      [-0.068, 0],
      [-0.068, 0.089],
      [-0.061, 0.121],
      [0.068, 0.12],
      [0.068, 0.08],
      [0.077, 0],
    ],
    n,
    shaft,
  )
  g.band(iron, hub, -0.082, -0.064, 0.093, 0, 0.005, p.round, shaft)
  g.band(chrome, hub, -0.087, -0.076, 0.069, 0, 0.004, p.round, shaft)
  g.band(p.cast, hub, 0.059, 0.232, 0.067, 0, 0.006, p.round, shaft)
  g.band(black, hub, 0.068, 0.099, 0.096, 0.059, 0.005, p.round, shaft)
  if (p.fine) {
    for (let j = 0; j < 6; j++) {
      const a = (j * tau) / 6
      fasten(
        g,
        p,
        coordinate(hub, shaft, -0.081, 0.076 * Math.cos(a), 0.076 * Math.sin(a)),
        broadside(-s),
        0.007,
        lead,
      )
    }
  }
  // The anti-lift and lateral guide bearings do not carry normal load.
  const guide: V = [s * 0.353, 3.182, z]
  g.band(iron, guide, -0.098, 0.084, 0.027, 0, 0.004, p.round, vertical)
  g.band(black, guide, -0.039, 0.037, 0.048, 0, 0.006, p.round, vertical)
  if (p.fine) g.band(chrome, guide, 0.024, 0.044, 0.041, 0, 0.005, p.nut, vertical)
  if (p.fine) g.band(lead, guide, -0.061, -0.03, 0.041, 0, 0.004, p.nut, vertical)
  const idler: V = [s * 0.262, 3.084, z]
  g.band(black, idler, -0.036, 0.041, 0.054, 0, 0.005, p.round, shaft)
  g.band(p.cast, idler, -0.039, 0.172, 0.026, 0, 0.003, p.nut, shaft)
  // Three different drive brackets share the rail standard.
  const a: V = [s * 0.429, 2.988, z],
    b: V = [s * 0.429, hub[1], z]
  if (p.ice) {
    panel(g, p.crown, [s * 0.481, 3.198, z], f, 0.518, 0.545, 0.135, 0.067, p.detail, 0.017)
    panel(g, lead, [s * 0.513, 3.175, z], f, 0.447, 0.481, 0.067, 0.05, p.detail)
    for (let i = 0; i < 3; i++)
      panel(
        g,
        i === 2 ? p.blade : iron,
        [s * 0.529, 3.004 + i * 0.051, z],
        f,
        0.357,
        0.022,
        0.038,
        0.009,
        p.detail,
      )
    g.beam(p.cast, [s * 0.382, 2.939, z + 0.103], [s * 0.381, 3.127, z + 0.219], 0.06, 0.074, 0.013)
  } else if (p.dust) {
    for (const d of sides) {
      g.beam(iron, add(a, [0, 0, d * 0.165]), b, 0.056, d > 0 ? 0.082 : 0.079, 0.011)
      g.beam(p.shell, add(a, [0, 0, d * 0.166]), add(b, [0, 0.083, d * 0.042]), 0.049, 0.046, 0.01)
    }
    g.beam(p.cast, [s * 0.356, 3.087, z], b, 0.069, 0.047, 0.011)
    g.beam(lead, a, guide, 0.031, 0.118, 0.009)
  } else {
    forge(
      g,
      p.flank,
      [s * 0.424, 0, z],
      vertical,
      [
        [2.908, 0.063, 0.132],
        [2.947, 0.076, 0.157],
        [3.036, 0.078, 0.148],
        [3.151, 0.061, 0.103],
        [3.243, 0.065, 0.105],
        [3.354, 0.078, 0.147],
        [3.41, 0.074, 0.139],
        [3.485, 0.051, 0.093],
        [3.498, 0.033, 0.072],
      ],
      p.round,
    )
    panel(g, iron, [s * 0.491, 3.11, z], f, 0.135, 0.204, 0.079, 0.037, p.detail)
    panel(g, p.blade, [s * 0.499, 3.094, z], f, 0.061, 0.092, 0.019, 0.023, p.detail)
    fasten(g, p, [s * 0.491, 3.158, z], f, 0.011, chrome)
  }
  // The oil seal extends under the casting. The castellated crown stays
  // exposed so it can be removed from a service platform.
  g.band(lead, b, 0.021, 0.083, 0.131, 0, 0.008, p.round, f)
  g.band(p.cast, b, 0.071, 0.118, 0.115, 0, 0.009, p.round, f)
  if (p.fine) g.band(black, b, 0.112, 0.129, 0.083, 0, 0.005, p.round, f)
  g.band(p.dust ? bronze : p.crown, b, p.fine ? 0.127 : 0.114, 0.156, 0.066, 0, 0.007, p.nut, f)
  g.band(chrome, b, 0.15, 0.163, 0.042, 0, 0.005, p.nut, f)
  fasten(g, p, add(b, [s * 0.163, 0, 0]), f, 0.021, lead)
  if (p.fine)
    for (let j = 0; j < 6; j++) {
      const a = (j * tau) / 6
      fasten(g, p, coordinate(b, f, 0.118, 0.097 * Math.cos(a), 0.097 * Math.sin(a)), f, 0.01, lead)
    }
}

function bridge(g: Shell, p: Fleet, z: number) {
  g.beam(lead, [-0.489, 2.969, z], [0.495, 2.969, z], 0.129, 0.347, 0.018)
  g.beam(iron, [-0.472, 2.902, z], [0.479, 2.902, z], 0.06, 0.281, 0.012)
  for (const s of sides) {
    roller(g, p, s, z)
    const f = broadside(s),
      x = s * 0.384
    g.beam(p.cast, [x, 2.963, z], [x, 3.108, z], 0.095, 0.158, 0.013)
    g.band(lead, [x, 2.904, z], -0.092, 0.139, 0.105, 0, 0.008, p.round, f)
    g.band(chrome, [x, 2.904, z], 0.122, 0.147, 0.079, 0, 0.007, p.round, f)
    fasten(g, p, [x + s * 0.147, 2.904, z], f, 0.033, lead)
    if (p.alpine) {
      g.beam(p.shell, [s * 0.262, 2.426, z], [x, 2.914, z], 0.106, 0.139, 0.024)
      strut(g, p, [s * 0.161, 2.438, z - 0.198], [s * 0.342, 2.899, z - 0.11], 0.041, 6)
      strut(g, p, [s * 0.16, 2.437, z + 0.194], [s * 0.343, 2.895, z + 0.109], 0.041, 6)
    } else if (p.ice) {
      panel(g, p.shell, [x + s * 0.043, 2.672, z], f, 0.452, 0.446, 0.184, 0.036, p.detail, 0.016)
      panel(g, p.flank, [x + s * 0.061, 2.681, z], f, 0.384, 0.344, 0.078, 0.047, p.detail, 0.012)
      panel(g, lead, [x + s * 0.079, 2.71, z], f, 0.307, 0.171, 0.099, 0.037, p.detail)
      for (let j = 0; j < 3; j++)
        panel(
          g,
          p.cast,
          [x + s * 0.091, 2.659 + j * 0.044, z],
          f,
          0.246,
          0.019,
          0.036,
          0.008,
          p.fine ? 3 : 1,
        )
      g.beam(iron, [s * 0.211, 2.413, z], [s * 0.193, 2.91, z], 0.137, 0.149, 0.014)
    } else {
      // Twin tension links and short, exposed trim springs allow the
      // hanging platform to lean through tight bends.
      for (const d of sides) {
        const bottom: V = [s * 0.622, 2.312, z + d * 0.234]
        const top: V = [s * 0.374, 2.908, z + d * 0.114]
        g.pipe(p.cast, bottom, top, 0.032, p.nut)
        g.band(lead, bottom, -0.041, 0.049, 0.061, 0, 0.008, p.round, f)
        fasten(g, p, add(bottom, [s * 0.049, 0, 0]), f, 0.021, chrome)
      }
      strut(g, p, [s * 0.461, 2.325, z], [s * 0.271, 2.916, z], 0.049, 8)
    }
    const root: V = p.dust ? [s * 0.209, 2.31, z] : [s * 0.191, 2.42, z - 0.16],
      mid: V = [s * 0.427, 2.915, z - 0.13]
    strand(
      g,
      loom,
      bezier(root, [s * 0.269, 2.531, z - 0.431], [s * 0.608, 2.62, z - 0.338], mid, p.fine ? 22 : 9),
      0.017,
      p.nut,
    )
    if (p.fine) {
      strand(
        g,
        black,
        bezier(
          add(root, [0, 0, 0.018]),
          [s * 0.273, 2.526, z - 0.384],
          [s * 0.6, 2.691, z - 0.296],
          add(mid, [0, 0.021, 0.008]),
          23,
        ),
        0.009,
        8,
      )
    }
  }
}

/** The same 1.364 m truck centres accept the three local drivetrains. */
export function overhead(g: Shell, p: Fleet) {
  for (const t of sides) bridge(g, p, 0.682 * t)
  if (p.ice) {
    panel(g, p.flank, [0, 2.869, 0], vertical, 0.59, 1.851, 0.197, 0.119, p.detail, 0.018)
    for (const s of sides) {
      g.beam(p.cast, [s * 0.418, 2.689, -0.51], [s * 0.418, 2.689, 0.501], 0.067, 0.081, 0.013)
      g.band(lead, [s * 0.419, 2.691, 0], -0.221, 0.224, 0.072, 0, 0.009, p.round, front)
      g.band(p.blade, [s * 0.419, 2.691, 0], -0.036, 0.039, 0.081, 0, 0.007, p.round, front)
    }
  } else if (p.dust) {
    for (const s of sides) {
      g.pipe(iron, [s * 0.413, 2.936, -0.657], [s * 0.413, 2.936, 0.657], 0.031, p.nut)
      formedTube(
        g,
        loom,
        [
          [s * 0.37, 2.898, -0.615],
          [s * 0.468, 2.82, -0.383],
          [s * 0.468, 2.82, 0.38],
          [s * 0.37, 2.898, 0.614],
        ],
        0.021,
        0.094,
        p.nut,
      )
    }
  } else {
    g.band(lead, [0, 2.864, 0], -0.816, 0.816, 0.067, 0, 0.011, p.round, front)
    g.band(p.cast, [0, 2.864, 0], -0.49, 0.49, 0.082, 0, 0.007, p.round, front)
  }
}

/** Sacrificial skids support an uncoupled car. The deck lips on all
 * variants mate to the same station coping at x=1.18, y=.302. */
export function transfer(g: Shell, p: Fleet) {
  threshold(g, p, 1.18, 0.302, 1.44)
  for (const s of sides) {
    const x = s * (p.dust ? 0.756 : p.ice ? 0.688 : 0.616)
    const z = p.alpine ? 0.975 : 1.143
    forge(
      g,
      black,
      [x, 0, 0],
      front,
      [
        [-z, 0.061, 0.021, 0, 0.113],
        [-z + 0.056, 0.083, 0.037, 0, 0.074],
        [-z + 0.15, 0.085, 0.051, 0, 0.051],
        [z - 0.15, 0.085, 0.051, 0, 0.051],
        [z - 0.056, 0.083, 0.037, 0, 0.074],
        [z, 0.061, 0.021, 0, 0.113],
      ],
      p.fine ? 24 : 12,
    )
    g.beam(iron, [x, 0.123, -z + 0.019], [x, 0.123, z - 0.021], 0.102, 0.132, 0.015)
    for (const d of sides) {
      g.band(lead, [x, 0.128, d * 0.646], -0.127, 0.129, 0.081, 0, 0.013, p.round, broadside(s))
      fasten(g, p, [x + s * 0.129, 0.128, d * 0.646], broadside(s), 0.022)
      g.beam(p.cast, [x, 0.121, d * 0.646], [s * 0.575, 0.257, d * 0.681], 0.107, 0.116, 0.017)
    }
  }
  for (const z of [-0.646, 0.646])
    g.beam(lead, [0.541, 0.209, z], [1.089, 0.233, z], 0.073, 0.094, 0.013)
}
