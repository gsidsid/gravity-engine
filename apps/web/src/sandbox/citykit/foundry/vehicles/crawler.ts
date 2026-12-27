import { formedTube, strand } from './street.ts'
import { scuff, weep } from '../wear.ts'
import { add, mul, type Axes, type Shell, type V, X, Y, Z } from '../../../vessel/geometry'
import { bezier, coordinate, front, sides, tau, vertical } from '../form.ts'
import {
  bead,
  black,
  broadside,
  chrome,
  fasten,
  iron,
  lamp,
  lead,
  loom,
  marker,
  panel,
  print,
  projector,
  signal,
  soot,
  stern,
  stop,
  type Fleet,
} from './coachwork.ts'
import { caterpillar } from './caterpillar.ts'
import { boarding, folding, pole, seat, validator } from './saloon.ts'

/** Insulated end cap above a split crawler. The angled corner ribs also
 * carry the lower defrost plenum and the visor actuator. */
function enclosure(g: Shell, p: Fleet, t: number) {
  const f = t === 1 ? front : stern
  const z = t * 1.298
  const inwards = t > 0 ? stern : front
  for (const s of sides) caterpillar(g, p, s, z)
  panel(g, lead, [0, 0.542, z], vertical, 1.287, 0.952, 0.341, 0.11, p.detail, 0.031)
  panel(g, p.flank, [0, 0.671, z], vertical, 1.731, 0.904, 0.237, 0.121, p.detail, 0.022)
  g.loft(
    p.shell,
    [
      [-0.403, 0.711, 0.103, 0.086, 0, 0.595],
      [-0.272, 0.795, 0.164, 0.09, 0, 0.663],
      [0.137, 0.802, 0.208, 0.093, 0, 0.704],
      [0.341, 0.793, 0.237, 0.126, 0, 0.787],
      [0.441, 0.694, 0.186, 0.111, 0, 0.788],
    ],
    [0, 0, z],
    f,
  )
  panel(g, p.flank, [0, 0.553, t * 0.855], inwards, 1.542, 0.642, 0.171, 0.049, p.detail)
  panel(g, lead, [-0.073, 0.438, t * 0.841], inwards, 1.07, 0.25, 0.079, 0.039, p.detail)
  for (let j = 0; j < 12; j++)
    panel(
      g,
      j % 5 === 0 ? p.blade : p.cast,
      [-0.49 + 0.076 * j, 0.438, t * 0.828],
      inwards,
      0.023,
      0.173,
      0.037,
      0.01,
      2,
    )
  for (const s of sides) {
    const side = broadside(s)
    // Deep insulation behind the emergency shutter. Two short window
    // lights leave the curved corner posts visually solid.
    g.loft(
      p.shell,
      [
        [0.915, 0.079, 0.253, 0.041, 0, 1.151],
        [1.014, 0.083, 0.297, 0.043, 0, 1.123],
        [1.471, 0.084, 0.364, 0.046, 0, 1.144],
        [1.808, 0.074, 0.374, 0.043, 0, 1.161],
        [2.13, 0.101, 0.38, 0.046, 0, 1.118],
        [2.231, 0.101, 0.318, 0.043, 0, 1.061],
      ],
      [s * 0.716, 0, t * 2.444],
      [Y, mul(X, t), mul(Z, -t)],
    )
    panel(g, p.flank, [s * 0.821, 1.461, z], side, 0.788, 1.436, 0.143, 0.107, p.detail, 0.016)
    panel(g, p.shell, [s * 0.83, 1.446, z], side, 0.746, 1.331, 0.039, 0.084, p.detail, 0.009)
    panel(g, p.glass, [s * 0.84, 1.62, z], side, 0.613, 0.693, 0.064, 0.107, p.detail)
    bead(g, black, [s * 0.855, 1.62, z], side, 0.63, 0.701, 0.048, 0.113, 0.037, p.detail)
    bead(g, p.cast, [s * 0.859, 1.62, z], side, 0.558, 0.628, 0.036, 0.093, 0.019, p.detail)
    for (let j = 0; j < 3; j++) {
      panel(
        g,
        j === 1 ? p.blade : lead,
        [s * 0.843, 0.965 + j * 0.071, z],
        side,
        0.613,
        0.033,
        0.062,
        0.013,
        p.detail,
      )
    }
    panel(g, p.flank, [s * 0.848, 0.691, z], side, 0.789, 0.228, 0.159, 0.047, p.detail)
    panel(g, p.crown, [s * 0.862, 0.693, z], side, 0.704, 0.181, 0.033, 0.031, p.detail)
    print(g, p.shell, [s * 0.862, 0.699, z - 0.069 * t], side, t === 1 ? 'B11' : 'B12', 0.104)
    for (const d of sides) fasten(g, p, [s * 0.862, 0.693, z + d * 0.303], side, 0.013)
    g.beam(lead, [s * 0.708, 0.916, t * 1.596], [s * 0.735, 1.922, t * 1.745], 0.152, 0.127, 0.024)
    g.beam(p.cast, [s * 0.731, 1.933, t * 1.746], [s * 0.685, 2.233, t * 1.579], 0.139, 0.131, 0.019)
    g.beam(p.crown, [s * 0.734, 0.974, t * 1.62], [s * 0.776, 1.716, t * 1.743], 0.062, 0.093, 0.009)
    g.beam(lead, [s * 0.743, 1.019, t * 1.665], [s * 0.752, 1.915, t * 1.799], 0.092, 0.066, 0.009)
    for (const h of [1.146, 1.758]) {
      const q: V = [s * 0.747, h, t * (1.697 + (h - 1.02) * 0.15)]
      g.band(iron, q, -0.053, 0.037, 0.041, 0, 0.006, p.nut, f)
      fasten(g, p, add(q, [0, 0, t * 0.037]), f, 0.021, lead)
    }
    if (p.fine) {
      scuff(g, [s * 0.83, 1.169, z - 0.316], [s * 0.83, 1.184, z - 0.012], side[0], 0.013, 11 + s)
      weep(g, [s * 0.862, 0.681, z + 0.303], [0, -0.037, -0.004], side[0], 0.015, 26 + t)
    }
    strand(
      g,
      loom,
      bezier(
        [s * 0.753, 1.238, t * 1.611],
        [s * 0.849, 1.056, t * 1.712],
        [s * 0.826, 0.814, t * 1.717],
        [s * 0.769, 0.615, t * 1.553],
        p.fine ? 19 : 8,
      ),
      0.016,
      p.nut,
    )
  }
  // Kevlar corner seals are locked into a horizontal compression plate.
  panel(g, lead, [0, 0.804, t * 1.758], f, 1.438, 0.359, 0.201, 0.071, p.detail, 0.009)
  panel(g, p.shell, [0, 0.806, t * 1.778], f, 1.387, 0.303, 0.047, 0.057, p.detail, 0.011)
  panel(g, lead, [0, 0.816, t * 1.804], f, 0.511, 0.16, 0.065, 0.034, p.detail)
  print(g, p.signal, [0, 0.816, t * 1.804], f, 'B12', 0.115)
  for (const s of sides) {
    const x = 0.48 * s
    panel(g, black, [x, 0.818, t * 1.804], f, 0.34, 0.234, 0.093, 0.052, p.detail)
    if (t > 0) {
      projector(g, p, [x, 0.852, 1.815], front, 0.069)
      for (const d of sides) projector(g, p, [x + d * 0.115, 0.85, 1.811], front, 0.036)
      marker(g, p, [x, 0.742, 1.815], front, 0.237, 0.039, signal)
    } else {
      for (const d of sides)
        marker(g, p, [x, 0.817 + d * 0.052, -1.815], stern, 0.256, 0.062, d === 1 ? stop : signal)
    }
    const q: V = [s * 0.586, 0.512, t * 1.772]
    g.band(lead, q, -0.193, 0.009, 0.095, 0, 0.007, p.round, f)
    g.band(chrome, q, -0.011, 0.023, 0.066, 0.037, 0.006, p.round, f)
    g.band(black, q, 0.004, 0.026, 0.041, 0, 0.004, p.round, f)
    formedTube(
      g,
      p.blade,
      [
        add(q, [0.042, 0, 0]),
        add(q, [0.042, -0.018, t * 0.11]),
        add(q, [-0.042, -0.018, t * 0.11]),
        add(q, [-0.042, 0, 0]),
      ],
      0.013,
      0.029,
      p.nut,
    )
  }
  // Bolted skirting below the lamps. The runner shoes can be exposed
  // without unbolting the three sacrificial lower plates.
  for (const j of [-1, 0, 1]) {
    const x = 0.341 * j
    panel(g, black, [x, 0.453, t * 1.764], f, 0.339, 0.238, 0.106, 0.021, p.detail)
    panel(
      g,
      j === 1 ? iron : lead,
      [x, 0.457, t * 1.79],
      f,
      0.326,
      0.201,
      0.082,
      0.019,
      p.detail,
      0.006,
    )
    panel(g, p.cast, [x, 0.398, t * 1.808], f, 0.301, 0.041, 0.042, 0.012, p.detail)
    for (const d of sides) {
      fasten(g, p, [x + 0.118 * d, 0.502, t * 1.79], f, 0.016, chrome)
      if (p.fine)
        weep(g, [x + 0.118 * d, 0.488, t * 1.79], [0.003 * d, -0.057, 0], f[0], 0.014, 71 + j + d)
    }
    if (p.fine)
      scuff(g, [x - 0.112, 0.398, t * 1.808], [x + 0.126, 0.403, t * 1.808], f[0], 0.016, 41 + j, lead)
  }
  // The forward armoured brow rakes outwards to shed ice. Both halves of
  // the tilted laminated screen end in independent compression frames.
  if (t > 0) {
    const face: Axes = [[0, -0.1593182, 0.9872273], X, [0, 0.9872273, 0.1593182]]
    for (const s of sides) {
      const c: V = [s * 0.348, 1.512, 1.707]
      panel(g, lead, c, face, 0.695, 1.125, 0.113, 0.084, p.detail, 0.018)
      panel(g, p.glass, coordinate(c, face, 0.016, 0, 0), face, 0.629, 0.986, 0.064, 0.071, p.detail)
      bead(
        g,
        black,
        coordinate(c, face, 0.032, 0, 0),
        face,
        0.644,
        1.018,
        0.039,
        0.084,
        0.029,
        p.detail,
      )
      bead(
        g,
        p.cast,
        coordinate(c, face, 0.043, 0, 0),
        face,
        0.627,
        0.999,
        0.041,
        0.073,
        0.009,
        p.detail,
      )
      if (p.fine)
        for (const d of sides)
          for (const z of [-0.472, -0.223, 0, 0.223, 0.472]) {
            fasten(g, p, coordinate(c, face, 0, 0.331 * d, z), face, 0.009)
          }
      // Linked sweeping arm with a replaceable rubber insert.
      const pivot = coordinate(c, face, 0.035, -s * 0.135, -0.511)
      g.band(iron, pivot, -0.056, 0.019, 0.043, 0, 0.005, p.round, face)
      fasten(g, p, add(pivot, mul(face[0], 0.019)), face, 0.018)
      g.beam(lead, pivot, coordinate(c, face, 0.039, s * 0.174, -0.036), 0.022, 0.021, 0.004)
      g.beam(
        black,
        coordinate(c, face, 0.038, s * 0.212, -0.39),
        coordinate(c, face, 0.038, s * 0.142, 0.318),
        0.033,
        0.026,
        0.006,
      )
    }
    panel(g, p.flank, [0, 1.977, 1.825], front, 1.433, 0.187, 0.189, 0.037, p.detail)
    panel(g, p.crown, [0, 2.015, 1.848], front, 1.516, 0.103, 0.172, 0.031, p.detail)
    marker(g, p, [0, 1.947, 1.835], front, 0.882, 0.047, lamp, 22)
  } else {
    panel(g, p.crown, [0, 1.46, -1.726], stern, 1.432, 1.213, 0.203, 0.121, p.detail, 0.016)
    for (const s of sides) {
      const c: V = [s * 0.339, 1.582, -1.73]
      g.band(black, c, -0.042, 0.043, 0.283, 0, 0.014, p.round, stern)
      g.band(p.glass, c, 0.034, 0.061, 0.249, 0, 0.012, p.round, stern)
      g.band(p.cast, c, 0.041, 0.071, 0.273, 0.232, 0.006, p.round, stern)
      for (let j = 0; j < 12; j++) {
        const a = (j * tau) / 12
        fasten(
          g,
          p,
          coordinate(c, stern, 0.071, 0.253 * Math.cos(a), 0.253 * Math.sin(a)),
          stern,
          0.009,
          lead,
        )
      }
      formedTube(
        g,
        p.cast,
        [
          [0.654 * s, 1.009, -1.688],
          [0.654 * s, 1.174, -1.867],
          [0.654 * s, 1.928, -1.867],
          [0.654 * s, 2.084, -1.666],
        ],
        0.023,
        0.066,
        p.nut,
      )
    }
    panel(g, black, [0, 1.135, -1.742], stern, 1.038, 0.19, 0.049, 0.039, p.detail)
    for (let j = 0; j < 3; j++)
      panel(g, p.cast, [0, 1.084 + j * 0.053, -1.762], stern, 0.971, 0.028, 0.031, 0.011, p.detail)
  }
  // Raised battery deck and inward-facing heated seat.
  panel(g, p.crown, [0, 0.872, z], vertical, 1.351, 0.635, 0.248, 0.137, p.detail, 0.012)
  seat(g, p, -0.365, z, 0.953, t, 0.489)
  seat(g, p, 0.188, z, 0.953, t, 0.489)
}

function tulip(g: Shell, p: Fleet, s: number) {
  const f = broadside(1),
    z = 0.869 * s
  // Insulated accordion shutter parked in three knuckles, rather than a
  // full-thickness door moving outside the crawler's track.
  const latches = [0.391, 1.029, 1.913]
  for (let j = 0; j < 3; j++) {
    const x = 0.572 + 0.104 * j
    const v: V = [x, 1.194, z - s * 0.047]
    panel(g, j === 0 ? p.crown : p.flank, v, f, 0.219, 1.884, 0.089, 0.036, p.detail)
    panel(g, black, [x + 0.016, 1.193, z - s * 0.111], f, 0.051, 1.821, 0.064, 0.019, p.detail)
    for (const y of latches) {
      const at: V = [x - 0.038, y, z + (j % 2 === 0 ? 0.069 : -0.15) * s]
      g.band(iron, at, -0.094, 0.094, 0.067, 0, 0.012, p.round, vertical)
      g.band(p.blade, at, -0.019, 0.019, 0.071, 0.056, 0.006, p.nut, vertical)
    }
  }
  panel(g, p.shell, [0.827, 1.206, z], f, 0.17, 1.892, 0.132, 0.034, p.detail)
  panel(g, lead, [0.842, 1.199, z], f, 0.089, 1.576, 0.034, 0.029, p.detail)
  panel(g, p.blade, [0.848, 1.413, z], f, 0.036, 0.679, 0.021, 0.016, p.detail)
  for (const y of latches) fasten(g, p, [y < 0.5 ? 0.827 : 0.842, y, z], f, 0.012)
  g.beam(iron, [0.825, 0.281, z], [0.875, 0.498, z + 0.114 * s], 0.048, 0.035, 0.005)
  pole(g, p, 0.697, 0.679 * s, 0.214, 2.173)
}

function exchanger(g: Shell, p: Fleet) {
  const n = p.fine ? 40 : 16
  const roof: V = [0, 2.205, 0]
  g.loft(
    p.flank,
    [
      [-1.813, 0.649, 0.061, 0.031],
      [-1.737, 0.733, 0.124, 0.041],
      [-1.537, 0.835, 0.134, 0.053],
      [-1.384, 0.856, 0.141, 0.061],
      [1.365, 0.862, 0.133, 0.051],
      [1.612, 0.792, 0.112, 0.053],
      [1.768, 0.664, 0.044, 0.021],
    ],
    roof,
    front,
  )
  for (const s of sides) {
    const x = s * 0.542
    panel(g, p.shell, [x, 2.403, -0.22], vertical, 0.523, 2.654, 0.173, 0.104, p.detail, 0.021)
    panel(g, lead, [x, 2.416, -0.227], vertical, 0.453, 2.466, 0.066, 0.077, p.detail)
    for (let i = 0; i < 17; i++) {
      const z = -1.323 + 0.137 * i
      g.beam(
        i % 8 === 0 ? p.blade : p.cast,
        [x - 0.18, 2.421, z - 0.043],
        [x + 0.18, 2.459, z + 0.034],
        0.042,
        0.084,
        0.009,
      )
    }
    panel(g, p.crown, [s * 0.867, 2.211, -0.173], broadside(s), 2.922, 0.187, 0.179, 0.064, p.detail)
    for (const z of [-1.219, -0.905, 0.784, 1.051]) {
      panel(g, lead, [s * 0.884, 2.218, z], broadside(s), 0.156, 0.211, 0.055, 0.027, p.detail)
      for (const d of sides)
        fasten(g, p, [s * 0.884, 2.218 + d * 0.069, z], broadside(s), 0.013, chrome)
    }
    for (const y of [2.102, 2.14]) {
      panel(
        g,
        s === 1 ? p.signal : lamp,
        [s * 0.871, y, 0.011],
        broadside(s),
        1.32,
        0.017,
        0.052,
        0.006,
        p.detail,
      )
    }
    g.beam(lead, [s * 0.435, 2.227, 1.148], [s * 0.405, 2.471, 1.301], 0.106, 0.066, 0.011)
    formedTube(
      g,
      iron,
      [
        [s * 0.174, 2.279, -1.537],
        [s * 0.174, 2.414, -1.284],
        [s * 0.174, 2.414, 0.776],
        [s * 0.169, 2.342, 1.257],
      ],
      0.036,
      0.079,
      p.nut,
    )
  }
  panel(g, p.shell, [0, 2.467, 1.338], vertical, 1.256, 0.34, 0.122, 0.119, p.detail, 0.018)
  panel(g, p.glass, [0, 2.452, 1.494], front, 1.103, 0.119, 0.164, 0.042, p.detail)
  for (const x of [-0.407, 0, 0.407]) {
    const c: V = [x, 2.451, 1.495]
    g.band(iron, c, -0.012, 0.017, 0.053, 0, 0.009, p.round, front)
    g.band(p.glass, c, 0.005, 0.026, 0.041, 0, 0.005, p.round, front)
    g.band(p.signal, c, 0.019, 0.031, 0.022, 0.015, 0.001, p.nut, front)
  }
  for (const s of sides)
    g.band(lead, [s * 0.178, 2.463, 0.399], -0.257, 0.258, 0.034, 0, 0.007, p.nut, front)
  g.band(iron, [0, 2.318, -0.591], -0.119, 0.082, 0.232, 0, 0.013, n, vertical)
  g.band(lead, [0, 2.318, -0.591], 0.067, 0.129, 0.214, 0, 0.011, n, vertical)
  for (let j = 0; j < 7; j++)
    panel(
      g,
      p.cast,
      [0, 2.46, -0.591 + (j - 3) * 0.049],
      vertical,
      0.364 - 0.014 * (j - 3) ** 2,
      0.029,
      0.031,
      0.011,
      p.detail,
    )
}

export function crawler(g: Shell, p: Fleet) {
  boarding(g, p)
  for (const t of sides) {
    enclosure(g, p, t)
    tulip(g, p, t)
    folding(g, p, t, 0.39 * t)
  }
  exchanger(g, p)
  const f = broadside(-1)
  panel(g, p.shell, [-0.826, 1.217, 0], f, 1.96, 1.934, 0.157, 0.102, p.detail)
  panel(g, p.flank, [-0.855, 1.77, 0], f, 1.726, 0.662, 0.077, 0.109, p.detail)
  panel(g, p.glass, [-0.875, 1.774, 0], f, 1.622, 0.557, 0.033, 0.091, p.detail)
  bead(g, p.cast, [-0.888, 1.773, 0], f, 1.634, 0.59, 0.037, 0.102, 0.026, p.detail)
  for (const t of sides) {
    const z = 0.429 * t
    panel(g, p.crown, [-0.86, 0.861, z], f, 0.797, 1.056, 0.078, 0.072, p.detail)
    panel(g, p.shell, [-0.881, 0.99, z], f, 0.653, 0.659, 0.027, 0.051, p.detail)
    for (let i = 0; i < 6; i++)
      panel(
        g,
        i === 3 ? p.blade : iron,
        [-0.896, 0.764 + 0.067 * i, z],
        f,
        0.516,
        0.028,
        0.051,
        0.012,
        p.detail,
      )
    print(g, p.flank, [-0.881, 1.217, z], f, t > 0 ? 'BR1' : 'BR2', 0.102)
    for (const y of [0.571, 1.231]) {
      g.beam(iron, [-0.825, y, 0.836 * t], [-0.901, y, 0.787 * t], 0.043, 0.047, 0.007)
      g.beam(iron, [-0.829, y, 0.086 * t], [-0.901, y, 0.119 * t], 0.043, 0.047, 0.007)
    }
    formedTube(
      g,
      lead,
      [
        [-0.897, 1.258, 0.786 * t],
        [-0.897, 0.504, 0.787 * t],
        [-0.897, 0.505, 0.115 * t],
        [-0.897, 1.251, 0.116 * t],
      ],
      0.024,
      0.083,
      p.nut,
    )
  }
  panel(g, soot, [-0.649, 1.727, 0], broadside(1), 1.466, 0.681, 0.054, 0.091, p.detail)
  panel(g, p.glass, [-0.641, 1.745, 0], broadside(1), 1.265, 0.506, 0.031, 0.074, p.detail)
  bead(g, p.cast, [-0.628, 1.747, 0], broadside(1), 1.28, 0.522, 0.021, 0.093, 0.028, p.detail)
  formedTube(
    g,
    iron,
    [
      [-0.7, 1.348, -0.621],
      [-0.562, 1.348, -0.619],
      [-0.562, 1.348, 0.618],
      [-0.699, 1.348, 0.612],
    ],
    0.025,
    0.068,
    p.nut,
  )
  validator(g, p, [0.766, 1.216, 0.721], broadside(1))
}
