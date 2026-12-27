import { formedTube, strand } from './street.ts'
import { metal } from '../../../port/metalwork'
import { add, type Axes, type Shell, type V, X, Z } from '../../../vessel/geometry'
import { bezier, coordinate, forge, front, shade, sides, skin, vertical } from '../form.ts'
import { scuff, weep } from '../wear.ts'
import {
  ash,
  bead,
  black,
  bronze,
  broadside,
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
  stop,
  type Fleet,
} from './coachwork.ts'
import { fender, roadwheel, strut } from './running.ts'
import { boarding, folding, pole, seat, slat, validator } from './saloon.ts'

const canvas = metal.grit(0x645642),
  dark = metal.cord(0x3b342c)
const splice = metal.grit(0x70412c)

// Waxed twin-ply tarpaulin. The four bows pull against the longitudinal
// straps, while the hem sags between them. Bottom normals face the saloon.
function awning(g: Shell, p: Fleet) {
  const n = p.fine ? 54 : 18,
    k = p.fine ? 48 : 20
  const cloth = (u: number, t: number, offset = 0): V => {
    const span = Math.abs(Math.cos(3 * Math.PI * (t + 1) * 0.5))
    const fold = 0.008 * Math.sin(37 * u + 3.54 * t) + 0.0041 * Math.sin(81 * u + 5.3 * t)
    const wave = 0.022 * Math.cos(t * 7.1 + u * 1.1)
    return [
      u * (0.903 - 0.031 * (1 - span)),
      2.284 + 0.176 * (1 - u * u) - 0.058 * (1 - span) + fold + wave + offset,
      -t * 1.71,
    ]
  }
  const sheet = (d: number) =>
    Array.from({ length: k + 1 }, (_, i) =>
      Array.from({ length: n + 1 }, (_, j) => cloth((2 * j) / n - 1, (i * 2) / k - 1, d)),
    )
  const top = sheet(0),
    back = sheet(-0.013)
  skin(g, top, (i, j) =>
    shade(
      j > n * 0.75 && j < n * 0.897 ? splice : canvas,
      0.83 + 0.109 * Math.sin(j * 2.739 + i * 0.195) + 0.083 * Math.cos(i * 0.715 - j * 0.119),
      6 * Math.sin(i * 1.841),
    ),
  )
  skin(g, back, dark, false, true)
  for (const s of sides) {
    const a = s === 1 ? n : 0,
      b = s === 1 ? k : 0
    skin(g, [top[b], back[b]], dark, false, s === 1)
    skin(g, [top.map((x) => x[a]), back.map((x) => x[a])], dark, false, s === 1)
    strand(g, dark, top[b], 0.015, p.nut)
    strand(
      g,
      p.cast,
      back.map((x) => x[a]),
      0.017,
      p.nut,
    )
    const hem = top.map((r) => r[a]),
      bottom = hem.map(([x, y, z], i): V => [x + 0.019 * s, y - 0.072 - 0.016 * Math.sin(i * 1.113), z])
    const inner = bottom.map((v) => add(v, [-0.011 * s, 0, 0]))
    skin(
      g,
      [hem, bottom],
      (i, j) => shade(j % 9 === 3 ? splice : canvas, i === 0 ? 0.681 : 0.834),
      false,
      s > 0,
    )
    skin(g, [hem, inner], dark, false, s < 0)
    strand(g, loom, bottom, 0.008, p.nut)
    formedTube(
      g,
      iron,
      [
        [s * 0.793, 1.951, -1.434],
        [s * 0.828, 2.163, -1.426],
        [s * 0.828, 2.163, 1.346],
        [s * 0.726, 1.971, 1.465],
      ],
      0.038,
      0.121,
      p.nut,
    )
    for (const t of [-1, -0.333, 0.333, 1]) {
      const at = cloth(s * 0.919, t, -0.025)
      g.beam(iron, at, [s * 0.802, 2.207, -t * 1.415], 0.051, 0.06, 0.009)
      if (p.fine) {
        const lash = bezier(
          cloth(s * 0.964, t, -0.018),
          add(at, [s * 0.045, -0.083, 0]),
          add(at, [s * 0.021, -0.187, 0.027]),
          [s * 0.827, 2.161, -t * 1.368],
          16,
        )
        strand(g, loom, lash, 0.009, 8)
      }
    }
  }
  for (const i of [0, Math.round(k / 3), Math.round((k * 2) / 3), k]) {
    strand(
      g,
      iron,
      back[i].map((v) => add(v, [0, -0.02, 0])),
      0.027,
      p.nut,
    )
  }
  // Salvage webbing over the old split, matched to the actual mesh rows.
  for (const j of [Math.round(0.23 * n), Math.round(0.72 * n)]) {
    const line = top.map((row) => row[j])
    const rows = line.map((point) => [
      add(point, [-0.018, -0.014, 0]),
      add(point, [-0.015, 0.009, 0]),
      add(point, [0.017, 0.01, 0]),
      add(point, [0.019, -0.014, 0]),
    ])
    skin(g, rows, dark)
  }
}

function runningGear(g: Shell, p: Fleet, t: number) {
  const z = t * 1.338
  g.band(iron, [0, 0.309, z], -0.754, 0.754, 0.089, 0, 0.012, p.round)
  forge(
    g,
    lead,
    [0, 0, z],
    front,
    [
      [-0.407, 0.483, 0.086, 0, 0.459],
      [-0.318, 0.554, 0.127, 0, 0.413],
      [-0.202, 0.571, 0.165, 0, 0.39],
      [0.186, 0.567, 0.157, 0, 0.398],
      [0.327, 0.55, 0.138, 0, 0.441],
      [0.419, 0.391, 0.097, 0, 0.487],
    ],
    p.round,
  )
  panel(g, p.flank, [0, 0.704, z], vertical, 1.515, 0.906, 0.162, 0.117, p.detail, 0.014)
  panel(g, p.cast, [0, 0.73, z], vertical, 1.574, 0.914, 0.071, 0.114, p.detail, 0.012)
  const f = t === 1 ? stern : front
  panel(g, lead, [0, 0.46, t * 0.873], f, 1.522, 0.458, 0.182, 0.074, p.detail)
  for (const s of sides) {
    const x = s * 0.729
    roadwheel(g, p, x, z, 0.309, 0.221)
    fender(g, p, x, z, 0.309, 0.132, 1.143, 0.968)
    strut(g, p, [s * 0.563, 0.293, z - 0.115], [s * 0.488, 0.647, z + 0.053], 0.036)
    g.beam(lead, [s * 0.584, 0.313, z], [s * 0.612, 0.683, z], 0.069, 0.073, 0.009)
    g.beam(iron, [s * 0.631, 0.612, z + 0.152], [s * 0.74, 0.701, z + 0.124], 0.071, 0.064, 0.009)
    g.beam(p.cast, [s * 0.44, 0.271, t * 0.781], [s * 0.504, 0.376, t * 1.356], 0.093, 0.115, 0.017)
    const side = broadside(s)
    panel(g, black, [s * 0.831, 0.752, z], side, 0.921, 0.145, 0.167, 0.027, p.detail)
    panel(g, p.shell, [s * 0.844, 0.748, z], side, 0.852, 0.109, 0.031, 0.024, p.detail)
    for (const d of sides) {
      fasten(g, p, [s * 0.844, 0.761, z + d * 0.342], side, 0.015, iron)
      if (p.fine)
        weep(g, [s * 0.844, 0.75, z + d * 0.342], [0, -0.045, 0.004], side[0], 0.014, 57 + t + s)
    }
    if (p.fine)
      scuff(
        g,
        [s * 0.844, 0.727, z - 0.277],
        [s * 0.844, 0.713, z + 0.247],
        side[0],
        0.021,
        8 + t,
        iron,
      )
    // A pressed interior panel covers the hydraulic service hatch.
    panel(g, p.cast, [s * 0.365, 0.486, t * 0.855], f, 0.661, 0.369, 0.072, 0.054, p.detail)
    panel(g, black, [s * 0.365, 0.508, t * 0.843], f, 0.57, 0.216, 0.03, 0.026, p.detail)
    for (let j = 0; j < 4; j++) {
      panel(
        g,
        j === 0 ? p.blade : lead,
        [s * 0.365, 0.44 + j * 0.049, t * 0.826],
        f,
        0.511,
        0.023,
        0.028,
        0.01,
        p.detail,
      )
    }
  }
}

function bulkhead(g: Shell, p: Fleet) {
  const face: Axes = [[0, 0.39, 0.9208145], X, [0, 0.9208145, -0.39]]
  const at: V = [0, 1.49, 1.537]
  for (const s of sides) {
    const q = (d: number, x: number, h: number) => coordinate(at, face, d, x * s, h)
    panel(g, p.flank, q(0, 0.376, 0), face, 0.751, 1.237, 0.079, 0.061, p.detail, 0.013)
    panel(g, p.glass, q(0.017, 0.377, 0.014), face, 0.661, 1.056, 0.044, 0.043, p.detail)
    bead(g, black, q(0.031, 0.377, 0.014), face, 0.677, 1.073, 0.033, 0.054, 0.023, p.detail)
    // Abrasive winds require sacrificial ribs across the upper third.
    for (let j = 0; j < 4; j++) {
      panel(
        g,
        j === 2 ? p.cast : lead,
        q(0.055, 0.378, 0.201 + j * 0.084),
        face,
        0.737,
        0.041,
        0.083,
        0.011,
        p.detail,
      )
    }
    g.beam(iron, q(0.058, 0.742, -0.559), q(0.058, 0.742, 0.585), 0.056, 0.042, 0.007)
    g.beam(lead, q(0.053, 0.055, -0.558), q(0.053, 0.055, 0.585), 0.047, 0.037, 0.005)
    g.beam(p.cast, [s * 0.715, 0.718, 1.603], [s * 0.727, 2.218, 1.341], 0.091, 0.078, 0.012)
    g.beam(lead, [s * 0.713, 0.819, 1.659], [s * 0.803, 2.19, 0.824], 0.079, 0.069, 0.011)
    g.beam(iron, [s * 0.799, 0.786, 1.061], [s * 0.751, 1.788, 1.364], 0.056, 0.052, 0.008)
    for (const y of [0.864, 1.111, 1.954]) {
      g.band(
        iron,
        [s * 0.739, y, 1.83 - 0.207 * y],
        -0.039,
        0.052,
        0.062,
        0,
        0.006,
        p.nut,
        broadside(s),
      )
    }
    seat(g, p, s * 0.286, 1.278, 0.791, 1, 0.516)
  }
  panel(g, lead, coordinate(at, face, 0.041, 0, 0.014), face, 0.056, 1.228, 0.082, 0.019, p.detail)
  for (const h of [-0.41, -0.22, 0.021, 0.259, 0.472])
    fasten(g, p, coordinate(at, face, 0.041, 0, h), face, 0.011)
  panel(g, p.shell, [0, 0.879, 1.799], front, 1.521, 0.311, 0.239, 0.062, p.detail, 0.014)
  panel(g, p.flank, [0, 0.859, 1.822], front, 0.702, 0.224, 0.113, 0.031, p.detail)
  for (let i = 0; i < 11; i++) {
    panel(
      g,
      i % 5 === 0 ? iron : lead,
      [(i - 5) * 0.057, 0.864, 1.851],
      front,
      0.027,
      0.181,
      0.042,
      0.008,
      p.detail,
    )
  }
  panel(g, lead, [0, 1.028, 1.816], front, 1.411, 0.082, 0.149, 0.019, p.detail)
  for (const s of sides) {
    const x = s * 0.521
    panel(g, lead, [x, 0.854, 1.821], front, 0.316, 0.247, 0.134, 0.049, p.detail)
    projector(g, p, [x, 0.869, 1.834], front, 0.092)
    marker(g, p, [x, 0.761, 1.829], front, 0.209, 0.027, signal, 8)
    formedTube(
      g,
      iron,
      [
        [x - 0.139, 0.684, 1.682],
        [x - 0.139, 0.694, 1.874],
        [x + 0.128, 0.694, 1.874],
        [x + 0.128, 0.68, 1.683],
      ],
      0.019,
      0.041,
      p.nut,
    )
    for (const d of sides)
      g.beam(lead, [x + d * 0.131, 0.706, 1.868], [x + d * 0.131, 1.019, 1.801], 0.019, 0.023, 0.004)
    g.beam(p.cast, [x - 0.139, 0.861, 1.882], [x + 0.139, 0.861, 1.882], 0.014, 0.016, 0.003)
    g.beam(p.cast, [x - 0.135, 0.856, 1.881], [x - 0.135, 0.745, 1.861], 0.017, 0.019, 0.003)
    if (p.fine) scuff(g, [s * 0.044, 1.017, 1.816], [s * 0.679, 1.029, 1.816], Z, 0.016, 29 + s, iron)
  }
  panel(g, black, [0, 0.434, 1.762], front, 1.167, 0.222, 0.191, 0.037, p.detail)
  panel(g, p.cast, [0, 0.435, 1.786], front, 1.044, 0.179, 0.073, 0.023, p.detail)
  panel(g, lead, [0, 0.429, 1.811], front, 0.443, 0.122, 0.046, 0.016, p.detail)
  print(g, ash, [0, 0.429, 1.811], front, 'A223', 0.084)
  if (p.fine) {
    scuff(g, [-0.411, 0.387, 1.786], [-0.243, 0.391, 1.786], Z, 0.015, 78, lead)
    scuff(g, [0.28, 0.423, 1.786], [0.477, 0.403, 1.786], Z, 0.014, 97, lead)
  }
}

function supplies(g: Shell, p: Fleet) {
  // Sealed resupply drums on a cantilever service platform. Flanges are
  // secured by two doubled webbing bands. Pipe outlets feed the cooler.
  for (const s of sides) {
    const x = s * 0.426
    const c: V = [x, 1.281, -1.407]
    g.turn(
      s > 0 ? p.shell : p.cast,
      c,
      [
        [-0.561, 0],
        [-0.561, 0.206],
        [-0.544, 0.263],
        [-0.507, 0.287],
        [0.422, 0.287],
        [0.498, 0.261],
        [0.527, 0.203],
        [0.53, 0],
      ],
      p.round,
      vertical,
    )
    for (const y of [-0.487, -0.245, 0.208, 0.446]) {
      g.band(lead, c, y - 0.033, y + 0.033, 0.301, 0.267, 0.009, p.round, vertical)
      g.band(
        y === 0.208 ? p.blade : bronze,
        c,
        y - 0.009,
        y + 0.009,
        0.306,
        0.293,
        0.003,
        p.round,
        vertical,
      )
    }
    g.band(black, c, 0.502, 0.56, 0.139, 0, 0.008, p.round, vertical)
    g.band(p.cast, c, 0.552, 0.593, 0.124, 0, 0.006, p.round, vertical)
    g.band(lead, c, 0.58, 0.613, 0.078, 0, 0.004, p.nut, vertical)
    g.band(iron, c, 0.601, 0.666, 0.039, 0, 0.008, p.nut, vertical)
    const outlet = add(c, [0, 0.647, 0])
    strand(
      g,
      loom,
      bezier(
        outlet,
        [x, 2.181, -1.38],
        [s * 0.162, 2.146, -1.124],
        [s * 0.157, 1.711, -1.103],
        p.fine ? 25 : 10,
      ),
      0.027,
      p.nut,
    )
    panel(g, lead, [x, 1.265, -1.718], stern, 0.343, 0.237, 0.114, 0.029, p.detail)
    panel(g, ash, [x, 1.265, -1.726], stern, 0.313, 0.179, 0.023, 0.017, p.detail)
    print(g, soot, [x, 1.265, -1.726], stern, s === 1 ? 'F2' : 'F1', 0.111)
    if (p.fine) {
      scuff(g, [x - 0.117, 1.202, -1.726], [x + 0.011, 1.194, -1.726], stern[0], 0.0123, 5 + s, iron)
      weep(g, [x - 0.129, 1.341, -1.726], [0.006, -0.089, 0], stern[0], 0.016, 42 + s)
    }
    formedTube(
      g,
      p.cast,
      [
        [s * 0.714, 0.687, -1.172],
        [s * 0.731, 0.869, -1.781],
        [s * 0.728, 1.583, -1.784],
        [s * 0.698, 1.953, -1.287],
      ],
      0.037,
      0.129,
      p.nut,
    )
    marker(g, p, [x, 0.777, -1.812], stern, 0.322, 0.073, stop, 12)
    g.beam(lead, [x, 0.78, -1.662], [x, 0.78, -1.807], 0.098, 0.197, 0.017)
    g.beam(lead, [s * 0.718, 0.736, -1.603], [s * 0.799, 2.217, -1.286], 0.078, 0.087, 0.013)
    g.beam(iron, [s * 0.719, 1.695, -1.571], [s * 0.794, 1.424, -0.816], 0.044, 0.046, 0.008)
    g.beam(lead, [s * 0.778, 0.749, -0.818], [s * 0.72, 1.62, -1.572], 0.057, 0.049, 0.009)
  }
  panel(g, p.flank, [0, 1.221, -0.976], front, 1.491, 1.151, 0.176, 0.086, p.detail)
  panel(g, iron, [0, 1.611, -0.961], front, 0.421, 0.294, 0.091, 0.042, p.detail)
  panel(g, p.glass, [0, 1.635, -0.947], front, 0.361, 0.139, 0.04, 0.023, p.detail)
  print(g, p.signal, [0, 1.635, -0.947], front, 'A3', 0.086)
  for (const y of [0.958, 1.589]) g.pipe(lead, [-0.737, y, -1.783], [0.731, y, -1.783], 0.032, p.nut)
  // A ribbed, folding bench below the heat exchanger.
  for (let i = 0; i < 8; i++) slat(g, p, [(i - 3.5) * 0.156, 1.132, -0.959], front, 0.145, 0.651, i)
  g.beam(iron, [-0.662, 1.399, -0.931], [0.66, 1.399, -0.931], 0.041, 0.068, 0.006)
}

function rack(g: Shell, p: Fleet) {
  const far = broadside(-1)
  panel(g, p.flank, [-0.781, 0.703, 0], far, 1.811, 0.979, 0.159, 0.043, p.detail)
  panel(g, p.cast, [-0.811, 0.606, 0], far, 1.659, 0.627, 0.087, 0.054, p.detail)
  panel(g, lead, [-0.826, 0.598, 0], far, 1.537, 0.546, 0.04, 0.039, p.detail)
  for (let i = 0; i < 14; i++)
    panel(
      g,
      i === 0 ? p.blade : p.cast,
      [-0.853, 0.604, (i - 6.5) * 0.107],
      far,
      0.046,
      0.424,
      0.057,
      0.013,
      p.detail,
    )
  for (const s of sides) {
    const z = 0.79 * s
    folding(g, p, s, 0.414 * s)
    g.beam(iron, [-0.843, 0.294, z], [-0.805, 2.222, z], 0.064, 0.076, 0.011)
    formedTube(
      g,
      lead,
      [
        [-0.792, 1.105, z],
        [-0.896, 1.191, z],
        [-0.892, 1.698, z],
        [-0.793, 1.782, z],
      ],
      0.019,
      0.066,
      p.nut,
    )
    g.beam(iron, [-0.778, 1.051, z], [-0.769, 2.205, -z], 0.055, 0.038, 0.006)
    g.beam(p.cast, [0.756, 0.218, z], [0.805, 2.224, z], 0.071, 0.061, 0.008)
    pole(g, p, 0.647, z, 0.222, 2.226)
    for (const y of [0.571, 1.711]) g.beam(p.cast, [0.636, y, z], [0.828, y, z], 0.041, 0.039, 0.005)
    panel(g, lead, [0.827, 1.37, z], broadside(1), 0.081, 0.973, 0.106, 0.018, p.detail)
    panel(g, p.blade, [0.836, 1.353, z], broadside(1), 0.036, 0.616, 0.033, 0.014, p.detail)
  }
  for (const y of [1.173, 1.519, 1.884])
    g.pipe(p.cast, [-0.785, y, -0.944], [-0.785, y, 0.937], 0.021, p.nut)
  panel(g, lead, [-0.838, 1.697, 0], far, 0.793, 0.28, 0.101, 0.036, p.detail)
  print(g, ash, [-0.838, 1.697, 0], far, 'A3', 0.164)
  validator(g, p, [0.739, 1.129, 0.794], broadside(1))
}

export function jitney(g: Shell, p: Fleet) {
  boarding(g, p)
  for (const t of sides) runningGear(g, p, t)
  bulkhead(g, p)
  supplies(g, p)
  rack(g, p)
  awning(g, p)
}
