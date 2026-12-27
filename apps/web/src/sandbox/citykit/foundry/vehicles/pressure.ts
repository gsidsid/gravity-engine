import { formedTube } from './street.ts'
import { add, type Shell, type V, X } from '../../../vessel/geometry'
import { coordinate, front, sides, tau, vertical } from '../form.ts'
import { scuff, weep } from '../wear.ts'
import {
  bead,
  black,
  broadside,
  fasten,
  iron,
  lamp,
  lead,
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

function compressor(g: Shell, p: Fleet) {
  const f = broadside(-1)
  panel(g, p.flank, [-0.967, 1.276, 0], f, 1.959, 1.748, 0.185, 0.118, p.detail, 0.023)
  panel(g, lead, [-0.981, 1.285, 0], f, 1.828, 1.636, 0.076, 0.069, p.detail)
  const zValues = [-0.641, 0, 0.641]
  for (const [i, z] of zValues.entries()) {
    panel(g, p.crown, [-1.003, 1.031, z], f, 0.587, 1.008, 0.118, 0.057, p.detail, 0.014)
    panel(g, black, [-1.026, 1.025, z], f, 0.524, 0.853, 0.081, 0.034, p.detail)
    for (let j = 0; j < 13; j++) {
      const y = 0.674 + 0.058 * j
      g.beam(
        j === 1 && i === 1 ? p.blade : iron,
        [-1.054, y, z - 0.213],
        [-1.042, y + 0.019, z + 0.21],
        0.042,
        0.079,
        0.006,
      )
    }
    const c: V = [-1.035, 1.774, z]
    g.band(iron, c, -0.083, 0.032, 0.243, 0, 0.016, p.round, f)
    g.band(black, c, 0.023, 0.044, 0.206, 0, 0.011, p.round, f)
    g.band(lead, c, 0.037, 0.05, 0.191, 0, 0.009, p.round, f)
    for (let j = 0; j < 9; j++) {
      const a = (j * tau) / 9
      const root = coordinate(c, f, 0.069, 0.052 * Math.sin(a), 0.052 * Math.cos(a))
      const end = coordinate(c, f, 0.059, 0.166 * Math.sin(a + 0.43), 0.166 * Math.cos(a + 0.43))
      g.beam(p.cast, root, end, 0.032, 0.049, 0.005)
    }
    g.band(lead, c, 0.043, 0.084, 0.076, 0, 0.013, p.round, f)
    fasten(g, p, add(c, [-0.084, 0, 0]), f, 0.028)
    for (const d of sides) {
      g.beam(
        iron,
        [-1.118 + d * 0.006, 1.774 + d * 0.145, z - 0.146],
        [-1.118 + d * 0.006, 1.774 - d * 0.145, z + 0.146],
        0.019,
        0.02,
        0.003,
      )
      g.beam(
        iron,
        [-1.118, 1.774 + d * 0.145, z - 0.146],
        [-1.067, 1.774 + d * 0.145, z - 0.146],
        0.025,
        0.028,
        0.004,
      )
      g.beam(
        iron,
        [-1.118, 1.774 - d * 0.145, z + 0.146],
        [-1.067, 1.774 - d * 0.145, z + 0.146],
        0.026,
        0.028,
        0.004,
      )
    }
  }
  for (const t of sides) {
    formedTube(
      g,
      p.cast,
      [
        [-0.919, 0.414, t * 0.85],
        [-1.13, 0.571, t * 0.794],
        [-1.127, 1.277, t * 0.811],
        [-0.948, 1.49, t * 0.869],
      ],
      0.034,
      0.121,
      p.nut,
    )
    g.beam(p.shell, [-1.103, 0.549, t * 0.748], [-1.112, 1.466, t * 0.742], 0.047, 0.054, 0.008)
    g.beam(p.cast, [-1.089, 1.442, t * 0.805], [-1.093, 1.444, t * 0.203], 0.054, 0.037, 0.006)
  }
  // Heavy handhold and a remote terminal at the service-side drain.
  panel(g, iron, [-1.119, 0.606, 0], f, 1.399, 0.119, 0.064, 0.027, p.detail)
  panel(g, p.flank, [-1.134, 0.617, 0.038], f, 0.432, 0.126, 0.031, 0.027, p.detail)
  print(g, p.shell, [-1.134, 0.617, 0.038], f, 'B31', 0.076)
  if (p.fine) scuff(g, [-1.119, 0.632, -0.61], [-1.119, 0.612, -0.223], f[0], 0.014, 15, lead)
}

function endshield(g: Shell, p: Fleet, t: number) {
  const f = t > 0 ? front : stern
  const at: V = [0, 1.411, t * 1.236]
  panel(g, p.flank, at, f, 1.47, 1.526, 0.242, 0.142, p.detail, 0.027)
  panel(g, p.shell, [0, 1.425, 1.273 * t], f, 1.389, 1.377, 0.101, 0.111, p.detail, 0.019)
  // Narrow storm shutter with a removable inner heating element and
  // external piano hinges. The rear end has no forward sight ports.
  if (t > 0) {
    panel(g, lead, [0, 1.719, 1.307], f, 1.305, 0.534, 0.092, 0.052, p.detail)
    panel(g, p.glass, [0, 1.719, 1.322], f, 1.159, 0.411, 0.069, 0.031, p.detail)
    bead(g, black, [0, 1.719, 1.333], f, 1.211, 0.462, 0.059, 0.047, 0.028, p.detail)
    for (const d of sides) {
      panel(g, p.cast, [0, 1.719 + d * 0.148, 1.345], f, 1.193, 0.026, 0.056, 0.011, p.detail)
      g.beam(lead, [d * 0.253, 1.483, 1.348], [d * 0.376, 1.93, 1.348], 0.041, 0.036, 0.006)
    }
    panel(g, p.crown, [0, 1.973, 1.398], f, 1.391, 0.082, 0.188, 0.023, p.detail)
    marker(g, p, [0.112, 1.906, 1.397], f, 0.476, 0.034, lamp, 9)
    panel(g, iron, [0.112, 1.922, 1.384], f, 0.602, 0.091, 0.116, 0.027, p.detail)
    // A thick horizontal bumper takes impact before the recirculator.
    panel(g, lead, [0, 1.222, 1.323], f, 1.163, 0.187, 0.121, 0.026, p.detail, 0.008)
    for (let j = 0; j < 8; j++)
      panel(
        g,
        j === 0 ? p.blade : iron,
        [-0.465 + j * 0.071, 1.225, 1.352],
        f,
        0.031,
        0.124,
        0.052,
        0.009,
        p.detail,
      )
    print(g, p.signal, [0.323, 1.223, 1.323], f, 'B3', 0.112)
  } else {
    panel(g, p.crown, [0, 1.567, -1.297], f, 1.17, 0.991, 0.134, 0.119, p.detail)
    panel(g, lead, [0, 1.576, -1.328], f, 1.084, 0.871, 0.091, 0.094, p.detail)
    for (let j = 0; j < 9; j++) {
      const y = 1.294 + j * 0.072
      g.beam(j === 1 ? p.blade : p.cast, [-0.44, y, -1.362], [0.44, y, -1.362], 0.035, 0.071, 0.007)
    }
    formedTube(
      g,
      iron,
      [
        [-0.463, 1.039, -1.188],
        [-0.464, 1.174, -1.397],
        [0.466, 1.177, -1.397],
        [0.471, 1.041, -1.239],
      ],
      0.029,
      0.084,
      p.nut,
    )
  }
  for (const s of sides) {
    g.beam(p.crown, [s * 0.633, 0.436, t * 1.137], [s * 0.771, 0.969, t * 1.198], 0.139, 0.106, 0.021)
    g.beam(lead, [s * 0.771, 0.916, t * 1.187], [s * 0.763, 1.892, t * 1.198], 0.105, 0.127, 0.021)
    g.beam(p.cast, [s * 0.751, 1.862, t * 1.201], [s * 0.566, 2.281, t * 0.982], 0.116, 0.098, 0.013)
    g.beam(iron, [s * 0.679, 0.799, t * 1.178], [s * 0.677, 1.994, t * 1.285], 0.081, 0.065, 0.012)
    for (const y of [1.002, 1.891]) {
      const q: V = [s * 0.746, y, t * 1.24]
      g.band(lead, q, -0.089, 0.054, 0.073, 0, 0.012, p.round, f)
      fasten(g, p, add(q, [0, 0, t * 0.054]), f, 0.031)
    }
    const x = s * 0.45
    panel(g, lead, [x, 0.883, 1.322 * t], f, 0.357, 0.219, 0.143, 0.048, p.detail)
    if (t > 0) {
      projector(g, p, [x, 0.897, 1.331], f, 0.084)
      marker(g, p, [x + s * 0.127, 0.867, 1.335], f, 0.071, 0.041, signal, 3)
    } else {
      marker(g, p, [x, 0.908, -1.34], f, 0.287, 0.069, stop, 9)
      marker(g, p, [x, 0.843, -1.337], f, 0.237, 0.036, signal, 7)
    }
    // Energy absorber mounted through a pair of skid tie points.
    const at: V = [s * 0.426, 0.46, t * 1.277]
    g.band(iron, at, -0.312, 0.027, 0.133, 0, 0.016, p.round, f)
    g.band(black, at, 0.02, 0.077, 0.117, 0, 0.016, p.round, f)
    g.band(p.cast, at, 0.069, 0.094, 0.09, 0.057, 0.011, p.round, f)
    g.band(lead, at, 0.067, 0.084, 0.059, 0, 0.007, p.nut, f)
    fasten(g, p, add(at, [0, 0, t * 0.084]), f, 0.029)
  }
  panel(g, p.flank, [0, 0.87, t * 1.328], f, 0.432, 0.199, 0.137, 0.044, p.detail)
  panel(g, p.cast, [0, 0.883, t * 1.344], f, 0.376, 0.147, 0.039, 0.023, p.detail)
  print(g, soot, [0, 0.884, t * 1.344], f, 'B331', 0.08)
  if (p.fine) {
    scuff(g, [-0.155, 0.838, t * 1.344], [0.033, 0.852, t * 1.344], f[0], 0.013, 74 + t, lead)
    weep(g, [0.126, 0.935, t * 1.344], [0.006, -0.106, 0], f[0], 0.019, 19 + t)
  }
}

function pressureDoor(g: Shell, p: Fleet) {
  const f = broadside(1)
  // A single insulated leaf translates vertically. Upper rams and two
  // dogged rails pull it inwards against the deep continuous seal.
  panel(g, p.flank, [0.974, 1.31, 0], f, 1.812, 2.072, 0.212, 0.098, p.detail, 0.027)
  panel(g, lead, [0.993, 1.314, 0], f, 1.673, 2.008, 0.083, 0.088, p.detail)
  bead(g, black, [1.03, 1.303, 0], f, 1.557, 1.945, 0.073, 0.063, 0.046, p.detail)
  panel(g, p.crown, [1.013, 1.304, 0], f, 1.462, 1.859, 0.078, 0.043, p.detail)
  panel(g, p.shell, [1.031, 1.33, 0], f, 1.319, 1.749, 0.068, 0.071, p.detail, 0.011)
  const eye: V = [1.033, 1.678, 0.028]
  const n = p.fine ? 48 : 20
  g.band(lead, eye, -0.071, 0.043, 0.393, 0, 0.019, n, f)
  g.band(black, eye, 0.034, 0.062, 0.361, 0, 0.014, n, f)
  g.band(p.glass, eye, 0.053, 0.071, 0.308, 0, 0.011, n, f)
  g.band(iron, eye, 0.056, 0.091, 0.354, 0.293, 0.008, n, f)
  g.band(p.cast, eye, 0.084, 0.095, 0.336, 0.308, 0.004, n, f)
  for (let j = 0; j < 16; j++) {
    const a = (j * tau) / 16
    fasten(g, p, coordinate(eye, f, 0.095, 0.32 * Math.sin(a), 0.32 * Math.cos(a)), f, 0.011, lead)
  }
  for (const t of sides) {
    g.beam(
      lead,
      [1.107, 1.473, 0.028 + t * 0.237],
      [1.107, 1.889, 0.028 + t * 0.237],
      0.031,
      0.039,
      0.007,
    )
    panel(g, p.flank, [1.069, 1.327, t * 0.608], f, 0.107, 1.656, 0.11, 0.027, p.detail)
    panel(g, iron, [1.079, 1.381, t * 0.608], f, 0.064, 1.39, 0.034, 0.013, p.detail)
    for (const y of [0.601, 1.131, 1.926]) {
      const lock: V = [1.082, y, t * 0.681]
      panel(g, lead, lock, f, 0.293, 0.147, 0.101, 0.031, p.detail)
      const hub: V = [1.087, y, t * 0.753]
      g.band(p.cast, hub, -0.083, 0.032, 0.066, 0, 0.011, p.round, f)
      fasten(g, p, add(hub, [0.031, 0, 0]), f, 0.026, lead)
      panel(g, p.blade, [1.118, y, t * 0.629], f, 0.112, 0.069, 0.071, 0.017, p.detail)
      if (p.fine)
        scuff(g, [1.118, y - 0.018, t * 0.664], [1.118, y + 0.006, t * 0.584], X, 0.013, 51 + t, iron)
    }
    g.band(iron, [1.043, 1.23, t * 0.843], -0.798, 0.914, 0.033, 0, 0.007, p.round, vertical)
    g.band(p.crown, [1.043, 1.23, t * 0.843], 0.07, 0.89, 0.057, 0, 0.008, p.round, vertical)
    for (const y of [0.48, 0.982, 1.343, 2.073]) {
      g.band(p.cast, [1.043, y, t * 0.843], -0.038, 0.038, 0.073, 0, 0.006, p.round, vertical)
      g.band(lead, [1.043, y, t * 0.843], -0.016, 0.016, 0.076, 0, 0.006, p.nut, vertical)
      g.beam(p.cast, [0.958, y, t * 0.809], [1.059, y, t * 0.844], 0.066, 0.068, 0.007)
    }
  }
  // Manual release sits behind a sacrificial push bar.
  panel(g, lead, [1.057, 0.931, 0.038], f, 0.965, 0.439, 0.116, 0.072, p.detail)
  panel(g, p.crown, [1.071, 0.942, 0.238], f, 0.421, 0.329, 0.033, 0.043, p.detail)
  print(g, p.shell, [1.071, 0.961, 0.247], f, 'B31', 0.124)
  panel(g, p.blade, [1.084, 0.846, 0.243], f, 0.287, 0.037, 0.061, 0.01, p.detail)
  g.band(iron, [1.06, 0.928, -0.194], -0.044, 0.053, 0.162, 0, 0.01, p.round, f)
  g.band(soot, [1.06, 0.928, -0.194], 0.046, 0.067, 0.134, 0, 0.013, p.round, f)
  g.beam(p.blade, [1.143, 0.882, -0.293], [1.143, 0.982, -0.091], 0.041, 0.037, 0.008)
  fasten(g, p, [1.163, 0.932, -0.191], f, 0.018)
  panel(g, iron, [1.048, 0.563, 0.002], f, 0.932, 0.118, 0.063, 0.023, p.detail)
  panel(g, black, [1.062, 0.559, 0.002], f, 0.855, 0.047, 0.042, 0.012, p.detail)
  scuff(g, [1.062, 0.547, -0.342], [1.062, 0.564, -0.108], X, 0.014, 77, p.cast)
  if (p.fine) scuff(g, [1.062, 0.558, 0.118], [1.062, 0.565, 0.398], X, 0.008, 82, p.cast)
  panel(g, lead, [1.091, 2.268, 0], f, 1.853, 0.184, 0.178, 0.049, p.detail)
  panel(g, p.signal, [1.107, 2.263, 0], f, 0.887, 0.036, 0.048, 0.014, p.detail)
  for (const t of sides) {
    fasten(g, p, [1.091, 2.258, 0.714 * t], f, 0.024)
    if (p.fine) weep(g, [1.091, 2.234, 0.714 * t], [0, -0.038, 0.006 * t], X, 0.016, 71 + t)
  }
}

export function pressure(g: Shell, p: Fleet) {
  // Cold-service bulb: all seams terminate on an exposed structural ring.
  g.loft(
    lead,
    [
      [0.132, 0.568, 0.694, 0.157],
      [0.172, 0.712, 0.944, 0.158],
      [0.29, 0.804, 1.092, 0.176],
      [0.501, 0.856, 1.184, 0.216],
      [0.667, 0.894, 1.21, 0.263],
    ],
    [0, 0, 0],
    vertical,
  )
  g.loft(
    p.crown,
    [
      [0.505, 0.812, 1.099, 0.194],
      [0.591, 0.857, 1.17, 0.182],
      [0.883, 0.913, 1.202, 0.217],
      [1.844, 0.911, 1.21, 0.194],
      [2.164, 0.818, 1.101, 0.211],
      [2.258, 0.689, 0.942, 0.171],
    ],
    [0, 0, 0],
    vertical,
  )
  for (const t of sides) {
    endshield(g, p, t)
    for (const s of sides) {
      const f = broadside(s)
      g.beam(iron, [s * 0.837, 0.37, t * 0.914], [s * 0.869, 1.944, t * 1.003], 0.127, 0.129, 0.018)
      panel(g, lead, [s * 0.94, 1.366, t * 1.019], f, 0.147, 1.211, 0.174, 0.04, p.detail)
      panel(g, p.cast, [s * 0.961, 1.407, t * 1.019], f, 0.073, 0.983, 0.054, 0.018, p.detail)
      for (const y of [1.029, 1.793]) fasten(g, p, [s * 0.962, y, t * 1.019], f, 0.019)
    }
  }
  compressor(g, p)
  pressureDoor(g, p)
  panel(g, lead, [0, 2.357, 0], vertical, 1.792, 2.188, 0.219, 0.177, p.detail, 0.037)
  panel(g, p.cast, [0, 2.411, 0], vertical, 1.704, 2.087, 0.134, 0.172, p.detail, 0.022)
  for (const s of sides) {
    const x = 0.611 * s
    panel(g, p.shell, [x, 2.547, 0], vertical, 0.439, 1.981, 0.196, 0.107, p.detail, 0.027)
    for (let j = 0; j < 10; j++) {
      const z = (j - 4.5) * 0.168
      panel(g, j === 4 ? iron : lead, [x, 2.582, z], vertical, 0.358, 0.061, 0.144, 0.021, p.detail)
    }
    for (const t of sides) {
      g.beam(p.flank, [s * 0.284, 2.31, t * 0.68], [s * 0.27, 2.568, t * 0.68], 0.322, 0.286, 0.042)
      g.band(
        p.cast,
        [s * 0.498, 2.465, t * 0.682],
        -0.175,
        0.031,
        0.127,
        0,
        0.014,
        p.round,
        broadside(s),
      )
    }
    formedTube(
      g,
      p.cast,
      [
        [s * 0.145, 2.39, -0.938],
        [s * 0.146, 2.579, -0.762],
        [s * 0.146, 2.579, 0.761],
        [s * 0.146, 2.39, 0.934],
      ],
      0.029,
      0.114,
      p.nut,
    )
  }
}
