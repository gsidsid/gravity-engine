import { formedTube, strand } from './street.ts'
import { scuff, weep } from '../wear.ts'
import { add, X, Z, type Axes, type Shell, type V } from '../../../vessel/geometry'
import { bezier, forge, front, shade, sides, skin, vertical } from '../form.ts'
import {
  ash,
  bead,
  black,
  bronze,
  broadside,
  chrome,
  fasten,
  iron,
  lead,
  loom,
  marker,
  panel,
  print,
  projector,
  signal,
  soot,
  stern,
  tread,
  type Fleet,
} from './coachwork.ts'
import { axle, cluster, grip, mirror, receiver, saddle } from './plover.ts'
import { fender, roadwheel, strut } from './running.ts'

/** Rain courier. A cast step-through spine supports the under-seat
 * cartridge. Front parallelograms give each upright its own travel. */
export function courier(g: Shell, p: Fleet) {
  const n = p.fine ? 44 : 16
  roadwheel(g, p, 0, -0.709, 0.253, 0.15)
  fender(g, p, 0, -0.709, 0.253, 0.094, 1.397, 0.975)
  axle(g, p, 0, 0.253, -0.709, 0.13, 0.031)
  for (const s of sides) {
    const x = 0.332 * s
    roadwheel(g, p, x, 0.712, 0.229, 0.111)
    fender(g, p, x, 0.712, 0.229, 0.079, 1.29, 1.093)
    g.pipe(iron, [s * 0.192, 0.229, 0.712], [s * 0.327, 0.229, 0.712], 0.034, p.round)
    g.beam(p.cast, [s * 0.224, 0.215, 0.703], [s * 0.235, 0.462, 0.654], 0.044, 0.037, 0.008)
    g.pipe(lead, [s * 0.228, 0.47, 0.651], [s * 0.287, 0.47, 0.651], 0.026, p.nut)
    for (const sign of sides) {
      for (const y of [0.185, 0.294]) {
        const hub: V = [s * 0.225, y, 0.707]
        g.beam(
          y < 0.2 ? lead : iron,
          [s * 0.093, y + 0.021, 0.627 + sign * 0.124],
          hub,
          0.035,
          0.036,
          0.008,
        )
        if (sign === 1) g.band(chrome, hub, -0.031, 0.032, 0.024, 0, 0.004, p.nut, vertical)
      }
    }
    strut(g, p, [s * 0.222, 0.299, 0.708], [s * 0.109, 0.511, 0.59], 0.021)
    strand(
      g,
      loom,
      bezier(
        [s * 0.206, 0.23, 0.683],
        [s * 0.139, 0.301, 0.84],
        [s * 0.219, 0.42, 0.758],
        [s * 0.104, 0.491, 0.619],
        p.fine ? 21 : 8,
      ),
      0.005,
      0.5 * p.nut + 4,
    )
    // Rear fork and damped saddle carrier.
    const hub: V = [s * 0.122, 0.253, -0.709]
    g.beam(lead, hub, [s * 0.134, 0.264, -0.31], 0.065, 0.04, 0.012)
    g.beam(iron, add(hub, [0, 0.023, 0.014]), [s * 0.134, 0.364, -0.327], 0.024, 0.033, 0.007)
    g.beam(p.cast, hub, [s * 0.115, 0.637, -0.86], 0.035, 0.029, 0.006)
    g.beam(lead, [s * 0.12, 0.535, -0.393], [s * 0.126, 0.632, -0.607], 0.033, 0.066, 0.009)
    g.beam(p.cast, [s * 0.13, 0.532, -0.418], [s * 0.087, 0.531, -0.603], 0.025, 0.026, 0.004)
    strut(g, p, [s * 0.127, 0.285, -0.622], [s * 0.127, 0.603, -0.446], 0.0195)
    fasten(g, p, [s * 0.142, 0.615, -0.837], broadside(s), 0.008)
    if (p.fine) {
      strand(
        g,
        loom,
        bezier(
          [s * 0.109, 0.322, -0.295],
          [s * 0.168, 0.197, -0.457],
          [s * 0.178, 0.202, -0.621],
          hub,
          16,
        ),
        0.006,
        8,
      )
      marker(g, p, [s * 0.414, 0.436, 0.842], broadside(s), 0.078, 0.019, signal)
    }
  }
  receiver(g, p)
  forge(
    g,
    lead,
    [0, 0, 0],
    front,
    [
      [-0.387, 0.122, 0.037, 0, 0.23],
      [-0.329, 0.165, 0.058, 0, 0.215],
      [-0.106, 0.188, 0.053, 0, 0.196],
      [0.064, 0.205, 0.052, 0, 0.19],
      [0.289, 0.209, 0.054, 0, 0.197],
      [0.464, 0.155, 0.075, 0, 0.22],
      [0.607, 0.127, 0.084, 0, 0.235],
      [0.747, 0.112, 0.043, 0, 0.245],
    ],
    n,
  )
  panel(g, p.flank, [0, 0.257, 0.127], vertical, 0.406, 0.543, 0.048, 0.063, p.detail, 0.009)
  for (const s of sides) {
    panel(g, tread, [s * 0.122, 0.265, 0.13], vertical, 0.142, 0.478, 0.014, 0.039, p.detail)
    for (let j = 0; j < (p.fine ? 17 : 6); j++) {
      const z = -0.063 + (p.fine ? 0.024 : 0.078) * j
      panel(
        g,
        j % 4 === 2 ? iron : black,
        [s * 0.122, 0.27, z],
        vertical,
        0.114,
        0.011,
        0.008,
        0.004,
        2,
      )
    }
    formedTube(
      g,
      p.trim,
      [
        [0.154 * s, 0.219, -0.168],
        [s * 0.211, 0.235, -0.077],
        [s * 0.213, 0.233, 0.312],
        [s * 0.173, 0.24, 0.407],
      ],
      0.012,
      0.042,
      p.nut,
    )
  }
  // Two nested mouldings terminate at the seat seam. The exposed side of
  // the pack carries the latch, ceramic description plate and charge jack.
  forge(
    g,
    soot,
    [0, 0, -0.254],
    vertical,
    [
      [0.197, 0.146, 0.143],
      [0.229, 0.181, 0.184],
      [0.302, 0.199, 0.184],
      [0.527, 0.194, 0.199],
      [0.622, 0.183, 0.192],
      [0.688, 0.166, 0.154],
    ],
    n,
  )
  forge(
    g,
    p.shell,
    [0, 0, -0.254],
    vertical,
    [
      [0.292, 0.17, 0.178],
      [0.317, 0.201, 0.2],
      [0.371, 0.211, 0.208],
      [0.515, 0.211, 0.213],
      [0.614, 0.199, 0.214],
      [0.674, 0.19, 0.195],
      [0.692, 0.156, 0.181],
    ],
    n,
    (j, k) =>
      shade(
        p.shell,
        0.884 + 0.121 * Math.sin(((j + 0.35) * Math.PI) / 7) + 0.023 * Math.cos(k * 2.436),
      ),
  )
  forge(
    g,
    p.crown,
    [0, 0, -0.254],
    vertical,
    [
      [0.59, 0.185, 0.205],
      [0.614, 0.208, 0.215],
      [0.642, 0.205, 0.214],
      [0.68, 0.194, 0.21],
      [0.7, 0.163, 0.17],
    ],
    n,
  )
  for (const s of sides) {
    const f = broadside(s)
    panel(g, black, [0.213 * s, 0.463, -0.26], f, 0.252, 0.202, 0.041, 0.046, p.detail)
    panel(g, p.flank, [0.219 * s, 0.463, -0.26], f, 0.237, 0.187, 0.017, 0.043, p.detail)
    bead(g, p.cast, [0.224 * s, 0.463, -0.26], f, 0.204, 0.153, 0.008, 0.034, 0.005, p.detail)
    panel(g, lead, [0.225 * s, 0.503, -0.26], f, 0.171, 0.045, 0.017, 0.017, p.detail)
    panel(g, bronze, [0.232 * s, 0.502, -0.26], f, 0.124, 0.027, 0.015, 0.01, p.detail)
    print(g, ash, [0.219 * s, 0.433, -0.25], f, 'C22', 0.042)
    if (p.fine) {
      for (const e of sides) fasten(g, p, [s * 0.219, 0.39, -0.26 + e * 0.092], f, 0.0067, iron)
      const at: V = [s * 0.225, 0.445, -0.342]
      g.band(iron, at, -0.014, 0.007, 0.017, 0, 0.002, 16, f)
      g.band(black, at, 0.004, 0.009, 0.012, 0, 0.001, 12, f)
      g.band(p.signal, at, 0.007, 0.011, 0.0061, 0, 0.0008, 12, f)
      for (let k = 0; k < 4; k++)
        panel(g, iron, [s * 0.222, 0.395, -0.296 + 0.021 * k], f, 0.014, 0.005, 0.007, 0.002, 2)
    }
  }
  saddle(g, p, 0.755, -0.284, 0.193, 0.251)
  // The front leg shield sweeps down to the steering rack. Each station
  // places the spine independently of the leading edge.
  forge(
    g,
    p.flank,
    [0, 0, 0],
    vertical,
    [
      [0.183, 0.103, 0.162, 0, -0.56],
      [0.24, 0.147, 0.196, 0, -0.558],
      [0.385, 0.191, 0.15, 0, -0.487],
      [0.603, 0.167, 0.124, 0, -0.421],
      [0.82, 0.129, 0.099, 0, -0.36],
      [1.071, 0.095, 0.068, 0, -0.288],
    ],
    n,
  )
  forge(
    g,
    p.shell,
    [0, 0, 0],
    vertical,
    [
      [0.238, 0.087, 0.095, 0, -0.716],
      [0.272, 0.126, 0.118, 0, -0.702],
      [0.347, 0.158, 0.125, 0, -0.663],
      [0.423, 0.191, 0.118, 0, -0.603],
      [0.57, 0.188, 0.106, 0, -0.529],
      [0.721, 0.176, 0.09, 0, -0.456],
      [0.824, 0.146, 0.079, 0, -0.403],
      [0.946, 0.101, 0.056, 0, -0.372],
      [0.989, 0.086, 0.044, 0, -0.366],
    ],
    n,
  )
  forge(
    g,
    p.crown,
    [0, 0, 0],
    vertical,
    [
      [0.317, 0.023, 0.056, 0, -0.722],
      [0.383, 0.04, 0.071, 0, -0.706],
      [0.435, 0.049, 0.064, 0, -0.666],
      [0.584, 0.064, 0.065, 0, -0.571],
      [0.727, 0.067, 0.061, 0, -0.49],
      [0.836, 0.055, 0.049, 0, -0.437],
      [0.958, 0.044, 0.038, 0, -0.392],
    ],
    p.round,
  )
  for (const s of sides) {
    const edge = bezier(
      [s * 0.13, 0.316, 0.652],
      [s * 0.246, 0.542, 0.507],
      [s * 0.157, 0.762, 0.435],
      [s * 0.099, 0.924, 0.358],
      p.fine ? 28 : 9,
    )
    strand(g, p.trim, edge, 0.006, p.nut)
    strand(
      g,
      loom,
      bezier(
        [s * 0.158, 0.666, 0.368],
        [s * 0.204, 0.812, 0.257],
        [s * 0.099, 0.919, 0.17],
        [s * 0.263, 1.101, 0.193],
        p.fine ? 25 : 10,
      ),
      0.006,
      8,
    )
    // Recessed intake cassettes sit on the rake of the shield.
    const grille: Axes = [[0, 0.513, 0.85838977], X, [0, 0.85838977, -0.513]]
    const v: V = [s * 0.115, 0.511, 0.669]
    panel(g, black, v, grille, 0.09, 0.199, 0.051, 0.033, p.detail)
    bead(g, p.cast, add(v, [0, 0.003078, 0.00515]), grille, 0.083, 0.193, 0.01, 0.031, 0.005, p.detail)
    for (let k = 0; k < 7; k++) {
      const u = (k - 3) * 0.021
      panel(
        g,
        k === 5 ? p.blade : iron,
        add(v, [0, 0.85839 * u + 0.006, 0.008 - 0.513 * u]),
        grille,
        0.064 - 0.0016 * (k - 3) ** 2,
        0.009,
        0.015,
        0.0037,
        2,
      )
    }
    if (p.fine)
      for (const e of sides) {
        fasten(g, p, add(v, [0, 0.85839 * 0.081 * e, -0.513 * 0.081 * e]), grille, 0.0038)
      }
  }
  const rake: Axes = [[0, 0.513, 0.85838977], X, [0, 0.85838977, -0.513]]
  const badge: V = [0, 0.744, 0.544]
  g.band(bronze, badge, -0.027, 0.003, 0.037, 0, 0.003, p.round, rake)
  g.band(p.flank, badge, 0.001, 0.005, 0.031, 0, 0.001, p.round, rake)
  print(g, ash, add(badge, [0, 0.002565, 0.00429194885]), rake, 'C', 0.034)
  // A sprung lid on the inside carries the charging release and keyway.
  panel(g, black, [0, 0.635, 0.265], stern, 0.229, 0.226, 0.089, 0.052, p.detail)
  panel(g, p.shell, [0, 0.635, 0.257], stern, 0.217, 0.214, 0.035, 0.046, p.detail)
  bead(g, p.flank, [0, 0.635, 0.252], stern, 0.187, 0.184, 0.011, 0.036, 0.007, p.detail)
  panel(g, iron, [0, 0.7, 0.252], stern, 0.12, 0.033, 0.012, 0.009, p.detail)
  panel(g, p.trim, [0, 0.697, 0.244], stern, 0.078, 0.019, 0.013, 0.007, p.detail)
  g.band(p.cast, [0, 0.602, 0.258], -0.006, 0.009, 0.024, 0, 0.003, p.round, stern)
  g.band(soot, [0, 0.602, 0.258], 0.005, 0.011, 0.016, 0, 0.001, p.nut, stern)
  panel(g, bronze, [0, 0.602, 0.244], stern, 0.005, 0.023, 0.007, 0.002, 2)
  for (const s of sides) {
    fasten(g, p, [s * 0.081, 0.555, 0.256], stern, 0.005)
    g.band(black, [s * 0.079, 0.791, 0.27], -0.039, 0.014, 0.023, 0, 0.004, p.nut, stern)
    g.band(chrome, [s * 0.079, 0.791, 0.27], 0.01, 0.019, 0.019, 0, 0.003, p.nut, stern)
    g.band(
      s > 0 ? p.blade : lead,
      [s * 0.079, 0.791, 0.27],
      0.016,
      0.021,
      0.013,
      0,
      0.002,
      p.nut,
      stern,
    )
  }
  // Pressed deflector and two replaceable galvanized corner plates.
  // The upper seam collects rust streaks below the rivets.
  panel(g, lead, [0, 0.31, 0.831], rake, 0.262, 0.104, 0.074, 0.017, p.detail, 0.008)
  panel(g, iron, [0, 0.315, 0.843], rake, 0.231, 0.061, 0.048, 0.011, p.detail)
  for (const s of sides) {
    fasten(g, p, [s * 0.091, 0.315, 0.843], rake, 0.009, lead)
    const f = broadside(s)
    if (p.fine) {
      scuff(g, [s * 0.219, 0.465, -0.331], [s * 0.219, 0.473, -0.281], f[0], 0.0062, 41 + s, iron)
      weep(g, [s * 0.219, 0.4, -0.337], [0, -0.019, 0.001], f[0], 0.0064, 11 + s)
      scuff(g, [s * 0.232, 0.504, -0.289], [s * 0.232, 0.509, -0.246], f[0], 0.0047, 9 + s, lead)
    }
  }
  if (p.fine) scuff(g, [-0.059, 0.315, 0.843], [0.065, 0.318, 0.841207], rake[0], 0.008, 62, lead)
  // Headlight nacelle. The main optic has a smaller offset auxiliary.
  forge(
    g,
    p.crown,
    [0, 0.979, 0],
    front,
    [
      [0.247, 0.101, 0.068],
      [0.289, 0.152, 0.106],
      [0.365, 0.198, 0.127],
      [0.412, 0.204, 0.121],
      [0.496, 0.187, 0.101],
      [0.53, 0.166, 0.087],
      [0.542, 0.139, 0.074],
    ],
    n,
  )
  panel(g, p.flank, [0, 0.98, 0.548], front, 0.316, 0.148, 0.042, 0.064, p.detail, 0.007)
  projector(g, p, [-0.049, 0.98, 0.556], front, 0.062)
  panel(g, soot, [0.067, 0.986, 0.553], front, 0.096, 0.085, 0.034, 0.012, p.detail)
  marker(g, p, [0.067, 1.004, 0.556], front, 0.087, 0.023, p.signal, 5)
  for (const y of [0.966, 0.981]) panel(g, iron, [0.067, y, 0.56], front, 0.077, 0.009, 0.021, 0.003, 2)
  panel(g, lead, [0, 1.062, 0.555], front, 0.331, 0.026, 0.074, 0.011, p.detail)
  panel(g, p.cast, [0, 1.065, 0.561], front, 0.187, 0.011, 0.037, 0.004, p.detail)
  if (p.fine) scuff(g, [-0.086, 1.065, 0.561], [0.027, 1.066, 0.561], Z, 0.0043, 17, lead)
  if (p.fine) for (const s of sides) fasten(g, p, [s * 0.135, 0.983, 0.548], front, 0.0065)
  g.pipe(lead, [-0.132, 1.091, 0.286], [0.132, 1.091, 0.286], 0.028, p.round)
  for (const s of sides) {
    formedTube(
      g,
      p.cast,
      [
        [s * 0.095, 1.091, 0.286],
        [s * 0.172, 1.099, 0.277],
        [s * 0.265, 1.118, 0.193],
        [s * 0.34, 1.118, 0.193],
      ],
      0.021,
      0.051,
      p.nut,
    )
    grip(g, p, s, 1.118, 0.193, 0.448)
    mirror(g, p, s, [s * 0.276, 1.121, 0.201], [s * 0.354, 1.236, 0.221])
  }
  cluster(g, p, 1.12, 0.216, 0.169)
  // Double-curved rain shield. Deliberately smoked in the equipment pass.
  const row = (t: number, offset: number) =>
    Array.from({ length: n + 1 }, (_, j): V => {
      const u = (2 * j) / n - 1
      return [
        u * (0.189 - 0.04 * t),
        1.043 + 0.233 * t - 0.032 * u * u * t,
        0.48 - 0.149 * t - 0.056 * u * u + 0.022 * t * (1 - t) + offset,
      ]
    })
  const screen = Array.from({ length: 9 }, (_, k) => row(k / 8, 0))
  const inner = Array.from({ length: 9 }, (_, k) => row(k / 8, -0.006))
  skin(g, screen, (i) => shade(p.glass, 0.76 + i * 0.049))
  skin(g, inner, p.glass, false, true)
  strand(g, iron, screen[8], 0.006, p.nut)
  for (const s of sides) {
    const line = screen.map((a) => a[s > 0 ? n : 0])
    strand(g, chrome, line, 0.006, p.nut)
    g.beam(lead, [s * 0.17, 1.026, 0.415], line[3], 0.017, 0.012, 0.003)
  }
}
