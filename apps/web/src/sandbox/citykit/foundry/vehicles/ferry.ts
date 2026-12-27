import { formedTube, strand } from './street.ts'
import { metal } from '../../../port/metalwork'
import { add, type Axes, type V, type Shell, X, Y } from '../../../vessel/geometry'
import { bezier, front, shade, sides, skin, vertical } from '../form.ts'
import { scuff, weep } from '../wear.ts'
import {
  ash,
  black,
  bronze,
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
  stern,
  stop,
  tread,
  type Fleet,
} from './coachwork.ts'
import { pole, slat, validator } from './saloon.ts'

// A tensioned sling hangs in a cut-down steel tube frame. The wide seat
// slings compress under each spreader. Webbing strips have folded edges
// and a second surface on the underside, visible through the open frame.
function sling(g: Shell, p: Fleet, z: number) {
  const path = [
    [-0.867, 1.59],
    [-0.841, 1.539],
    [-0.797, 1.361],
    [-0.736, 1.122],
    [-0.698, 0.921],
    [-0.664, 0.778],
    [-0.627, 0.747],
    [-0.57, 0.733],
    [-0.471, 0.743],
    [-0.339, 0.774],
    [-0.279, 0.792],
    [-0.263, 0.806],
    [-0.26, 0.831],
    [-0.276, 0.854],
  ]
  const canvas = metal.cord(0x624734),
    edge = metal.grit(0x826048)
  for (let j = 0; j < 7; j++) {
    const material = j === 6 || j === 0 ? edge : shade(canvas, 0.89 + 0.131 * Math.sin(j * 2.678))
    const center = z + (j - 3) * 0.083
    const row = (d: number) =>
      path.map(([x, y], k) => {
        const a = path[Math.max(k - 1, 0)],
          b = path[Math.min(k + 1, path.length - 1)]
        const p = b[0] - a[0],
          q = b[1] - a[1],
          m = Math.hypot(p, q)
        const shift = (k < 10 ? 0.0017 * Math.cos(j * 1.97 + k * 0.443) : 0) + d
        const point = (u: number, v: number): V => [
          x - (q * (v + shift)) / m,
          y + (p * (v + shift)) / m,
          center + u,
        ]
        return [point(-0.039, 0), point(-0.036, 0.003), point(0.036, 0.003), point(0.039, 0)]
      })
    const above = row(0),
      below = row(-0.009)
    skin(g, above, (i, k) =>
      shade(material, k === 0 || k === 3 ? 0.722 : 1 + 0.041 * Math.cos(i * 3.86)),
    )
    skin(g, below, loom, false, true)
    for (const q of [0, 3])
      skin(g, [above.map((r) => r[q]), below.map((r) => r[q])], edge, false, q === 3)
    if (p.fine)
      for (const s of sides)
        strand(
          g,
          edge,
          above.map((r) => r[s > 0 ? 2 : 1]),
          0.0025,
          6,
        )
  }
  for (const s of sides) {
    const v = z + 0.309 * s
    formedTube(
      g,
      p.cast,
      [
        [-0.886, 1.577, v],
        [-0.729, 0.996, v],
        [-0.648, 0.713, v],
        [-0.525, 0.676, v],
        [-0.298, 0.773, v],
        [-0.272, 0.826, v],
      ],
      0.021,
      0.069,
      p.nut,
    )
    g.beam(iron, [-0.739, 0.312, v], [-0.636, 0.719, v], 0.063, 0.044, 0.009)
    g.beam(lead, [-0.643, 0.368, v], [-0.356, 0.751, v], 0.055, 0.048, 0.007)
    g.band(lead, [-0.568, 0.689, v], -0.039, 0.033, 0.055, 0, 0.01, p.round, front)
    fasten(g, p, [-0.568, 0.689, v + 0.033], front, 0.019)
    if (p.fine) {
      const f = broadside(1)
      panel(g, black, [-0.337, 0.816, z + s * 0.238], f, 0.078, 0.132, 0.111, 0.019, p.detail)
      panel(g, p.blade, [-0.327, 0.852, z + s * 0.238], f, 0.056, 0.041, 0.023, 0.013, p.detail)
    }
  }
  g.pipe(iron, [-0.86, 1.586, z - 0.331], [-0.86, 1.586, z + 0.331], 0.031, p.nut)
  g.pipe(iron, [-0.288, 0.818, z - 0.333], [-0.288, 0.818, z + 0.333], 0.031, p.nut)
  panel(g, lead, [-0.392, 0.443, z], broadside(1), 0.54, 0.29, 0.346, 0.036, p.detail, 0.011)
  panel(g, p.shell, [-0.376, 0.443, z], broadside(1), 0.437, 0.188, 0.068, 0.043, p.detail)
  print(g, p.crown, [-0.376, 0.437, z], broadside(1), z > 0 ? '02' : '01', 0.064)
}

function trusses(g: Shell, p: Fleet) {
  for (const s of sides) {
    const side = broadside(s)
    const x = 0.895 * s
    for (const t of sides) {
      const a: V = [x, 0.246, t * 1.123],
        b: V = [s * 0.709, 2.266, t * 0.929]
      // Compression member and a separate tension strap. Tie plates wrap
      // around each bend and pick up the diagonal brace on the other face.
      g.beam(lead, a, b, 0.096, 0.111, 0.011)
      g.beam(
        p.shell,
        [x + s * 0.05, 0.294, t * 1.071],
        [s * 0.759, 2.278, t * 0.887],
        0.052,
        0.053,
        0.007,
      )
      g.beam(p.cast, [x, 0.294, t * 0.738], [s * 0.783, 1.842, t * 1.012], 0.046, 0.071, 0.01)
      g.beam(iron, [s * 0.85, 0.682, t * 1.099], [s * 0.731, 2.199, t * 0.588], 0.05, 0.047, 0.007)
      g.beam(lead, [s * 0.597, 2.28, t * 0.896], [s * 0.885, 2.188, t * 0.735], 0.109, 0.082, 0.013)
      g.beam(iron, [s * 0.623, 2.316, t * 0.449], [s * 0.893, 2.179, t * 0.721], 0.094, 0.071, 0.008)
      for (const [u, v, d] of [
        [0.29, 0.893, 1.083],
        [1.762, 0.754, 0.979],
        [2.164, 0.73, 0.947],
      ]) {
        const plate: V = [s * (v + 0.083), u, t * d]
        g.band(p.cast, plate, -0.163, 0.016, 0.087, 0, 0.007, p.round, side)
        g.band(lead, plate, 0.011, 0.031, 0.06, 0, 0.007, p.nut, side)
        fasten(g, p, add(plate, [s * 0.031, 0, 0]), side, 0.026, chrome)
      }
    }
    g.beam(iron, [s * 0.633, 2.306, -1.168], [s * 0.633, 2.306, 1.158], 0.118, 0.126, 0.015)
    g.beam(lead, [s * 0.825, 2.128, -1.303], [s * 0.825, 2.128, 1.304], 0.106, 0.121, 0.013)
    g.beam(p.shell, [s * 0.94, 0.23, -1.1], [s * 0.94, 0.23, 1.1], 0.119, 0.116, 0.015)
    for (const t of sides) {
      const root: V = [s * 0.25, 2.341, t * 0.596]
      g.beam(iron, [s * 0.601, 2.301, t * 0.718], root, 0.073, 0.062, 0.013)
      g.beam(lead, root, [s * 0.122, 2.414, t * 0.889], 0.076, 0.061, 0.012)
    }
  }
  for (const t of sides) {
    g.beam(lead, [-0.686, 2.31, t * 0.687], [0.686, 2.31, t * 0.687], 0.133, 0.146, 0.016)
    g.beam(iron, [-0.833, 2.14, t * 1.137], [0.83, 2.14, t * 1.137], 0.094, 0.101, 0.013)
    g.beam(p.cast, [-0.948, 0.202, t * 0.717], [0.949, 0.202, t * 0.717], 0.142, 0.157, 0.017)
    g.beam(lead, [-0.951, 0.211, t * 1.099], [0.953, 0.211, t * 1.099], 0.136, 0.134, 0.019)
    g.beam(p.shell, [-0.729, 2.182, 0.886 * t], [0.73, 2.197, -0.791 * t], 0.064, 0.049, 0.007)
  }
  // Adjustable bronze solar baffles, with the sunward faces dust dulled.
  for (let i = 0; i < 12; i++) {
    const z = (i - 5.5) * 0.187
    const f: Axes = [[0, 0.877583, 0.479426], X, [0, 0.479426, -0.877583]]
    panel(
      g,
      i === 4 || i === 9 ? p.shell : shade(p.cast, 0.755 + 0.129 * Math.sin(1.252 * i)),
      [0, 2.196, z],
      f,
      i === 11 ? 1.611 : 1.728,
      0.203,
      0.028,
      0.011,
      p.detail,
      0.005,
    )
    for (const s of sides) {
      const c: V = [s * 0.838, 2.158, z]
      g.band(iron, c, -0.113, 0.074, 0.036, 0, 0.005, p.nut, broadside(s))
      if (i % 3 === 1) fasten(g, p, add(c, [s * 0.074, 0, 0]), broadside(s), 0.017, lead)
    }
  }
  for (const t of sides) {
    const at: V = [0, 2.346, t * 0.574]
    g.beam(lead, [0, 2.285, t * 0.345], at, 0.116, 0.134, 0.018)
    g.band(iron, at, -0.121, 0.063, 0.127, 0, 0.011, p.round, vertical)
    g.band(p.cast, at, 0.053, 0.083, 0.094, 0, 0.009, p.round, vertical)
    fasten(g, p, add(at, [0, 0.083, 0]), vertical, 0.037, lead)
  }
}

function end(g: Shell, p: Fleet, t: number) {
  const f = t > 0 ? front : stern
  panel(g, p.flank, [0, 0.561, t * 1.228], f, 1.776, 0.646, 0.227, 0.061, p.detail, 0.023)
  panel(g, lead, [0, 0.641, t * 1.271], f, 1.704, 0.501, 0.099, 0.049, p.detail, 0.011)
  panel(g, p.shell, [0, 0.641, t * 1.295], f, 1.519, 0.433, 0.041, 0.026, p.detail)
  panel(g, black, [0, 0.639, t * 1.316], f, 0.714, 0.291, 0.085, 0.021, p.detail)
  panel(g, iron, [0, 0.699, t * 1.326], f, 0.604, 0.126, 0.044, 0.019, p.detail)
  print(g, ash, [0, 0.698, t * 1.326], f, 'F223', 0.087)
  for (let j = 0; j < 8; j++)
    panel(
      g,
      j === 7 ? p.blade : lead,
      [(j - 3.5) * 0.073, 0.559, t * 1.329],
      f,
      0.038,
      0.081,
      0.028,
      0.011,
      p.detail,
    )
  for (const s of sides) {
    const x = 0.578 * s
    const q: V = [x, 0.622, t * 1.337]
    panel(g, lead, q, f, 0.307, 0.278, 0.125, 0.044, p.detail)
    if (t > 0) projector(g, p, add(q, [0, 0.039, 0.011]), f, 0.086)
    else marker(g, p, add(q, [0, 0.049, -0.011]), f, 0.251, 0.078, stop)
    marker(g, p, add(q, [0, -0.078, t * 0.011]), f, 0.222, 0.037, signal)
    for (const d of sides) fasten(g, p, [s * 0.39, 0.647 + d * 0.163, t * 1.296], f, 0.014)
    if (p.fine) {
      weep(g, [s * 0.39, 0.796, t * 1.295], [0.009, -0.131, 0], f[0], 0.023, 22 + t + s)
      scuff(
        g,
        [s * 0.358, 0.446, t * 1.295],
        [s * 0.684, 0.453, t * 1.295],
        f[0],
        0.018,
        71 + t + s,
        lead,
      )
    }
    const boss: V = [s * 0.696, 0.294, t * 1.255]
    g.band(iron, boss, -0.238, 0.044, 0.103, 0, 0.008, p.round, f)
    g.band(black, boss, 0.034, 0.117, 0.093, 0, 0.011, p.round, f)
    g.band(chrome, boss, 0.106, 0.133, 0.068, 0.031, 0.005, p.round, f)
    // External mesh guard around the service deck. Each diagonal is
    // swaged into one of the two cross bars.
    g.beam(p.cast, [s * 0.731, 0.724, t * 1.134], [s * 0.726, 1.791, t * 1.068], 0.047, 0.077, 0.009)
    g.beam(lead, [s * 0.872, 0.597, t * 1.142], [s * 0.664, 1.073, t * 1.168], 0.056, 0.061, 0.007)
    const end: V = [s * 0.684, 1.707, t * 1.094]
    g.band(iron, end, -0.057, 0.131, 0.059, 0, 0.006, p.round, f)
    fasten(g, p, add(end, [0, 0, t * 0.131]), f, 0.021, chrome)
  }
  const bar = (y: number, z: number) =>
    g.pipe(iron, [-0.801, y, t * z], [0.801, y, t * z], 0.029, p.nut)
  bar(0.923, 1.174)
  bar(1.697, 1.17)
  g.pipe(lead, [-0.8, 1.005, t * 1.104], [0.803, 1.005, t * 1.104], 0.034, p.nut)
  for (const s of sides) {
    formedTube(
      g,
      lead,
      [
        [s * 0.745, 0.826, t * 1.178],
        [s * 0.785, 1.052, t * 1.18],
        [s * 0.781, 1.689, t * 1.166],
        [s * 0.769, 1.981, t * 0.93],
      ],
      0.021,
      0.078,
      p.nut,
    )
  }
  const count = p.fine ? 16 : 8
  for (let j = 0; j < count; j++) {
    const x = -0.737 + (1.474 * (j + 0.5)) / count
    const shift = j % 2 === 1 ? 0.031 : -0.031
    for (const s of sides) {
      const start: V = [x + shift, 0.924, t * (1.174 + s * 0.008)]
      const finish: V = [x - shift, 1.694, t * (1.17 + s * 0.008)]
      strand(
        g,
        j % 3 === 1 ? p.cast : loom,
        bezier(
          start,
          [x - s * 0.08, 1.122, t * (1.209 + s * 0.008)],
          [x + s * 0.077, 1.439, t * (1.207 + s * 0.008)],
          finish,
          p.fine ? 10 : 5,
        ),
        0.005,
        p.fine ? 7 : 5,
      )
    }
  }
  panel(g, lead, [0, 2.142, t * 1.211], f, 1.361, 0.209, 0.129, 0.024, p.detail, 0.006)
  panel(g, p.flank, [0, 2.145, t * 1.226], f, 1.272, 0.148, 0.049, 0.022, p.detail)
  print(g, p.signal, [0.132, 2.149, t * 1.226], f, 'F2', 0.112)
  marker(g, p, [-0.246, 2.144, t * 1.235], f, 0.347, 0.039, t > 0 ? lamp : stop)
}

function cylinders(g: Shell, p: Fleet) {
  // Heat-flushed bottles face the rear hatch. Two bands capture the
  // bottle shoulders against the backboard. Valves are above the grip.
  for (const s of sides) {
    const x = 0.234 * s
    const c: V = [x, 0.497, -0.879]
    g.band(lead, c, -0.177, -0.094, 0.188, 0, 0.011, p.round, vertical)
    g.turn(
      p.cast,
      c,
      [
        [-0.121, 0],
        [-0.121, 0.118],
        [-0.089, 0.163],
        [-0.042, 0.177],
        [0.653, 0.177],
        [0.721, 0.167],
        [0.776, 0.131],
        [0.813, 0.079],
        [0.821, 0.053],
        [0.821, 0],
      ],
      p.round,
      vertical,
    )
    for (const h of [0.012, 0.372, 0.656]) {
      g.band(lead, c, h - 0.038, h + 0.038, 0.196, 0.156, 0.007, p.round, vertical)
      g.band(
        h === 0.372 ? p.blade : iron,
        c,
        h - 0.011,
        h + 0.011,
        0.201,
        0.184,
        0.003,
        p.round,
        vertical,
      )
    }
    g.band(bronze, c, 0.802, 0.891, 0.061, 0, 0.007, p.nut, vertical)
    g.band(lead, c, 0.872, 0.914, 0.091, 0.046, 0.008, p.round, vertical)
    fasten(g, p, add(c, [0, 0.895, 0]), vertical, 0.024)
    const outlet = add(c, [0, 0.857, 0])
    strand(
      g,
      loom,
      bezier(
        outlet,
        [s * 0.039, 1.693, -0.743],
        [s * 0.045, 1.044, -0.606],
        [s * 0.628, 0.561, -1.041],
        p.fine ? 27 : 12,
      ),
      0.017,
      p.nut,
    )
    panel(g, p.flank, [x, 0.725, -0.695], front, 0.217, 0.196, 0.089, 0.026, p.detail)
    print(g, p.crown, [x, 0.727, -0.695], front, s === 1 ? 'R1' : 'R2', 0.083)
  }
}

export function ferry(g: Shell, p: Fleet) {
  trusses(g, p)
  panel(g, lead, [0, 0.296, 0], vertical, 1.968, 2.337, 0.117, 0.111, p.detail, 0.017)
  for (let j = 0; j < 15; j++) {
    const z = (j - 7) * 0.147
    panel(
      g,
      j === 1 || j === 12 ? p.shell : shade(tread, 0.873 + 0.13 * Math.sin(1.726 * j)),
      [0, 0.311, z],
      vertical,
      1.811,
      0.14,
      0.034,
      0.029,
      p.detail,
    )
    for (const s of sides) {
      fasten(g, p, [s * 0.786, 0.311, z], vertical, 0.012)
      if (p.fine && s === 1)
        scuff(g, [0.19, 0.311, z - 0.039], [0.572, 0.311, z - 0.015], Y, 0.019, 11 + j, iron)
    }
  }
  for (const t of sides) {
    end(g, p, t)
    sling(g, p, t * 0.369)
    g.beam(lead, [-0.871, 0.266, t * 0.755], [-0.858, 2.119, t * 0.743], 0.089, 0.08, 0.011)
    g.beam(lead, [-0.882, 0.882, t * 0.787], [-0.864, 2.136, -t * 0.762], 0.042, 0.063, 0.006)
    pole(g, p, 0.867, t * 0.782, 0.303, 2.148)
    panel(g, lead, [0.961, 0.82, t * 0.784], broadside(1), 0.206, 0.981, 0.148, 0.037, p.detail)
    panel(g, p.shell, [0.981, 0.833, t * 0.784], broadside(1), 0.157, 0.878, 0.041, 0.031, p.detail)
    panel(g, p.blade, [0.997, 0.798, t * 0.784], broadside(1), 0.082, 0.417, 0.053, 0.014, p.detail)
    for (const y of [0.465, 1.147]) fasten(g, p, [0.981, y, t * 0.782], broadside(1), 0.017)
    // Telescoping chain gates are parked against the side rails.
    formedTube(
      g,
      p.cast,
      [
        [0.84, 1.058, t * 0.781],
        [0.642, 1.059, t * 0.791],
        [0.646, 1.051, t * 0.927],
        [0.672, 0.716, t * 1.08],
      ],
      0.022,
      0.051,
      p.nut,
    )
    g.beam(lead, [0.758, 1.046, t * 0.793], [0.777, 0.611, t * 0.988], 0.053, 0.054, 0.008)
  }
  cylinders(g, p)
  panel(g, p.flank, [-0.921, 0.921, 0], broadside(-1), 1.698, 1.306, 0.143, 0.083, p.detail)
  for (let j = 0; j < 14; j++)
    slat(g, p, [-0.944, 0.943, (j - 6.5) * 0.11], broadside(-1), 0.103, 1.066, j + 1)
  for (const y of [0.515, 1.338]) {
    panel(g, lead, [-0.974, y, 0], broadside(-1), 1.808, 0.104, 0.067, 0.028, p.detail)
    for (const s of sides) fasten(g, p, [-0.974, y, s * 0.762], broadside(-1), 0.021)
  }
  for (const t of sides) {
    const z = 0.734 * t
    formedTube(
      g,
      p.cast,
      [
        [-0.881, 0.476, z],
        [-1.087, 0.566, z],
        [-1.084, 1.472, z],
        [-0.875, 1.574, z],
      ],
      0.031,
      0.093,
      p.nut,
    )
    panel(g, iron, [-1.131, 0.963, z], broadside(-1), 0.114, 0.49, 0.096, 0.028, p.detail)
  }
  g.beam(lead, [-1.087, 0.787, -0.769], [-1.087, 0.787, 0.763], 0.054, 0.078, 0.009)
  g.beam(iron, [-1.076, 1.221, -0.767], [-1.076, 1.221, 0.765], 0.049, 0.054, 0.008)
  validator(g, p, [1.077, 1.164, 0.764], broadside(1))
}
