import { metal } from '../../../port/metalwork'
import { Y, Z, add, sub, mul, cross, unit, type Axes, type V } from '../../../vessel/geometry'
import type { Bench } from '../../market/craft.ts'
import { front, vertical, lateral, sides, tau, skin, shade, bezier, strand, forge } from '../form.ts'
import { scuff } from '../wear.ts'
import {
  ink,
  iron,
  bronze,
  oil,
  oxide,
  gun,
  tin,
  bone,
  copper,
  screw,
  hash,
  hide,
  legend,
} from './hardware.ts'
import { station, padlock, hasp, coil } from './isolation.ts'

const wax = metal.cord(0x545341)
const twill = metal.cord(0x77715b)
const reed = metal.cord(0x54402f)
const rubber = metal.elastic(0x243535)
const teal = metal.enamel(0x384c46)

// Hardened tools are laid out on rubberised canvas. The long edge is
// already rolled under; individual turns are visible from either end.
function apron(b: Bench) {
  const { g, fine } = b
  const n = fine ? 107 : 37,
    a = fine ? 36 : 14,
    m = fine ? 74 : 24
  const w = 0.332
  const face = (u: number, j: number, back = false): V => {
    const x = (u - 0.5) * w * 2
    const side = Math.abs(x) / w
    const grav = 0.0026 * Math.sin(16 * u + 1.6) + 0.0018 * Math.sin(51 * u + j * 0.13)
    const rag = 0.0018 * Math.sin(17 * u + j * 0.37) + 0.001 * Math.cos(27 * u + j * 0.54)
    const turn = x + 0.004 * Math.sin(j * 0.12 + 3 * u) * side ** 4
    if (j <= a) {
      const t = j / a
      const h =
        0.019 + 0.008 * (1 - t) ** 4 + grav * side ** 4 + rag * Math.min(1, side ** 6 + (1 - t) ** 5)
      return [
        turn,
        h - (back ? 0.005 : 0) + (0.015 + 0.008 * Math.sin(u * 9)) * side ** 10,
        -0.137 + 0.398 * (1 - t) + grav * (1 - t) ** 4,
      ]
    }
    const f = (j - a) / m,
      t = f * tau * 1.35
    const y = 0.1 + 0.006 * Math.sin(14 * u) * Math.sin(t / 2)
    const r =
      0.081 -
      0.031 * f +
      grav * Math.sin(t / 3) +
      0.0016 * Math.cos(17 * u + t) +
      rag * 0.27 +
      (back ? 0.005 : 0)
    return [turn, y - r * Math.cos(t), -0.137 - r * Math.sin(t)]
  }
  const color = (j: number, i: number) => {
    const indent = Math.min(i, n - i)
    const m = indent < 2 || j < 2 ? reed : indent === 4 || j === 4 ? twill : wax
    let d = 0.87 + 0.15 * hash(i, j, 62) + 0.068 * Math.sin(0.16 * i)
    if (j > 3 && j < a && hash(Math.floor(i / 5), Math.floor(j / 6), 857) > 0.79) d *= 0.78
    return shade(m, d + 0.123 * hash(i, 8))
  }
  const rows = Array.from({ length: a + m + 1 }, (_, j) =>
    Array.from({ length: n + 1 }, (_, k) => face(k / n, j)),
  )
  const underside = rows.map((r, j) => r.map((_, k) => face(k / n, j, true)))
  skin(g, rows, color)
  skin(g, underside, reed, false, true)
  for (const k of [0, n]) {
    // Folded binding protects the spiral and the frayed corners
    const edge = rows.map((r, i) => [r[k], underside[i][k]])
    skin(g, edge, reed, false, k === 0)
    strand(
      g,
      hide,
      rows.map((r) => r[k]),
      0.0044,
      6,
    )
    if (fine) {
      const seam = k ? n - 2 : 2
      for (let i = 1; i < a + m; i += 2) {
        g.pipe(twill, rows[i - 1][seam], rows[i][seam], 0.00083, 5)
      }
    }
  }
  for (const j of [0, a + m]) {
    skin(g, [rows[j], underside[j]], hide, false, j === 0)
    strand(g, reed, rows[j], 0.004, fine ? 8 : 5)
  }
  // The rubber facing rests flat. Corners and side returns lift free.
  forge(
    g,
    oil,
    [0, 0, 0.024],
    vertical,
    [
      [0, 0.273, 0.201, 0, 0, 8],
      [0.005, 0.285, 0.213, 0, 0, 8],
      [0.012, 0.286, 0.214, 0, 0, 8],
      [0.016, 0.278, 0.208, 0, 0, 8],
    ],
    fine ? 44 : 14,
  )
  for (const s of sides) {
    const c: V = [s * 0.253, 0.1, -0.137]
    g.turn(
      reed,
      c,
      [
        [-0.024, 0.059],
        [-0.024, 0.087],
        [-0.022, 0.09],
        [0.022, 0.09],
        [0.024, 0.087],
        [0.024, 0.05],
      ],
      fine ? 48 : 16,
      lateral,
    )
    g.box(hide, [s * 0.253, 0.048, -0.026], [0.05, 0.038, 0.104], 0.008)
    g.loft(
      twill,
      [
        [-0.027, 0.025, 0.016, 0.003, 0, 0.039],
        [0.016, 0.026, 0.018, 0.003, 0, 0.035],
        [0.059, 0.025, 0.009, 0.002, 0, 0.026],
        [0.103, 0.025, 0.007, 0.002, 0, 0.025],
      ],
      [s * 0.253, 0, 0],
      front,
    )
    g.box(hide, [s * 0.253, 0.027, 0.062], [0.043, 0.009, 0.119], 0.002)
    for (const z of [0.071, 0.096]) screw(b, [s * 0.253, 0.032, z], Y, 0.0041)
    for (const t of sides)
      g.box(tin, [s * 0.253 + t * 0.023, 0.062, 0.009], [0.009, 0.015, 0.059], 0.002)
    for (const z of [-0.018, 0.038])
      g.pipe(gun, [s * 0.253 - 0.025, 0.066, z], [s * 0.253 + 0.025, 0.066, z], 0.004, narrow(fine))
    if (fine) {
      for (let j = 0; j < 24; j++) {
        const a = (tau * j) / 24
        const p = add(c, [-0.017, 0.0897 * Math.cos(a), 0.0897 * Math.sin(a)])
        const q = add(c, [-0.017, 0.0897 * Math.cos(a + 0.164), 0.0897 * Math.sin(a + 0.164)])
        g.pipe(twill, p, q, 0.00084, 5)
      }
    }
  }
  // A discoloured core remains visible through the open end.
  g.turn(
    hide,
    [0, 0.1, -0.137],
    [
      [-0.331, 0.025],
      [-0.331, 0.05],
      [0.328, 0.05],
      [0.328, 0.025],
      [0.324, 0.021],
      [-0.331, 0.021],
      [-0.331, 0.025],
    ],
    fine ? 24 : 12,
    lateral,
  )
  station(b)
}
function narrow(fine: boolean) {
  return fine ? 10 : 6
}

export function roll(b: Bench) {
  apron(b)
  shears(b)
  tester(b)
  equipment(b)
  pockets(b)
  sling(b)
}

function shears(b: Bench) {
  const { g, fine, n } = b
  const hinge: V = [-0.045, 0.033, 0.032]
  for (const s of sides) {
    const y = 0.006 * s
    const p = (x: number, h: number, z: number) => add(hinge, [s * x, h, z])
    // Three offset forgings share the pivot. The opposed bevels stop
    // short of the throat, leaving a gap where the insulation is cut.
    g.band(iron, p(0, y, 0), -0.0056, 0.0057, 0.018, 0.006, 0.001, n, vertical)
    g.loft(
      gun,
      [
        [-0.046, 0.005, 0.004, 0.001, s * 0.008],
        [-0.033, 0.009, 0.006, 0.002, s * 0.013],
        [-0.019, 0.009, 0.006, 0.002, s * 0.011],
        [-0.01, 0.007, 0.006, 0.001, s * 0.005],
      ],
      add(hinge, [0, y, 0]),
      front,
    )
    g.beam(tin, p(0.004, y, -0.044), p(0.005, y, -0.033), 0.008, 0.005, 0.0009)
    g.loft(
      iron,
      [
        [0.006, 0.007, 0.005, 0.001, s * 0.007, y],
        [0.023, 0.009, 0.006, 0.002, s * 0.012, y * 0.78],
        [0.045, 0.006, 0.008, 0.001, s * 0.017],
        [0.132, 0.006, 0.007, 0.002, s * 0.021],
      ],
      hinge,
      front,
    )
    forge(
      g,
      rubber,
      hinge,
      front,
      [
        [0.04, 0.009, 0.011, s * 0.016],
        [0.045, 0.011, 0.015, s * 0.016],
        [0.056, 0.009, 0.012, s * 0.017],
        [0.091, 0.009, 0.014, s * 0.019],
        [0.134, 0.009, 0.014, s * 0.024],
        [0.147, 0.011, 0.014, s * 0.026],
        [0.152, 0.009, 0.011, s * 0.027],
      ],
      fine ? 18 : 8,
    )
    if (fine) {
      for (let j = 0; j < 8; j++) {
        const z = 0.074 + j * 0.007
        g.beam(
          oil,
          p(0.015 + 0.00055 * j, 0.01368, z),
          p(0.024 + 0.00055 * j, 0.01368, z + 0.002),
          0.003,
          0.002,
          0.0007,
        )
      }
      g.box(oxide, p(0.016, 0.014, 0.046), [0.014, 0.003, 0.006], 0.0006)
    }
  }
  g.band(bronze, hinge, -0.015, 0.016, 0.008, 0, 0.001, n, vertical)
  screw(b, add(hinge, [0, 0.016, 0]), Y, 0.0051)
  const spring = Array.from({ length: fine ? 91 : 19 }, (_, i) => {
    const a = i / (fine ? 90 : 18)
    const t = tau * (fine ? 7 : 4) * a
    return add(hinge, [0.028 * a - 0.014, 0.004 * Math.sin(t), 0.036 + 0.004 * Math.cos(t)])
  })
  strand(g, tin, spring, 0.00086, 5)
}

function tester(b: Bench) {
  const { g, n, fine } = b
  const center: V = [0.138, 0.042, 0.056]
  // The front stops before the empty hasp dock. A single brass screw
  // retains the smoked bezel over a bone-white moving-coil scale.
  forge(
    g,
    oil,
    center,
    vertical,
    [
      [-0.024, 0.054, 0.082, 0, 0, 7],
      [-0.02, 0.059, 0.087, 0, 0, 7],
      [0.014, 0.059, 0.087, 0, 0, 7],
      [0.018, 0.056, 0.084, 0, 0, 7],
    ],
    fine ? 34 : 12,
  )
  g.box(teal, [0.138, 0.063, 0.056], [0.111, 0.018, 0.164], 0.006)
  g.box(ink, [0.138, 0.074, 0.025], [0.098, 0.011, 0.087], 0.004)
  g.box(metal.glass(0x273834), [0.138, 0.08, 0.025], [0.083, 0.003, 0.069], 0.002)
  g.box(bone, [0.138, 0.081, 0.023], [0.077, 0.002, 0.054], 0.0006)
  const p = (r: number, t: number, y = 0.082): V => [
    0.138 + r * Math.sin(t),
    y,
    0.044 - r * Math.cos(t),
  ]
  const count = fine ? 24 : 8
  for (let j = 0; j <= count; j++) {
    const t = 1.38 * (j / count - 0.5)
    g.beam(
      j > count * 0.78 ? oxide : ink,
      p(j % 4 === 0 ? 0.034 : 0.039, t),
      p(0.044, t),
      0.0014,
      j % 4 === 0 ? 0.002 : 0.0009,
    )
  }
  g.beam(oxide, p(-0.002, -0.494, 0.083), p(0.038, -0.494, 0.083), 0.0018, 0.002)
  g.band(gun, p(0, 0), -0.001, 0.002, 0.004, 0, 0.0003, n, vertical)
  g.band(ink, [0.138, 0.072, 0.096], -0.004, 0.006, 0.021, 0, 0.001, n, vertical)
  g.band(bronze, [0.138, 0.074, 0.096], 0.002, 0.019, 0.017, 0, 0.002, 12, vertical)
  g.box(oil, [0.138, 0.094, 0.096], [0.011, 0.006, 0.031], 0.002)
  for (const s of sides) {
    const x = 0.138 + s * 0.036
    const c: V = [x, 0.072, 0.118]
    const j = s > 0 ? oxide : ink
    g.band(gun, c, -0.003, 0.006, 0.01, 0, 0.001, n, vertical)
    g.band(j, c, 0.004, 0.015, 0.0085, 0, 0.001, n, vertical)
    g.band(iron, c, 0.014, 0.017, 0.004, 0.003, 0.0003, 10, vertical)
    if (fine) {
      screw(b, [x, 0.072, 0.075], Y, 0.004)
      scuff(g, [x - 0.005, 0.072, 0.098], [x + 0.006, 0.072, 0.085], Y, 0.0019, 871)
    }
  }
  // The two hardened needles are separated by a divider
  for (const s of sides) {
    const x = 0.037 + 0.017 * s
    const m = s < 0 ? ink : oxide
    g.turn(
      m,
      [x, 0.031, 0.072],
      [
        [-0.078, 0],
        [-0.078, 0.005],
        [-0.066, 0.006],
        [-0.037, 0.008],
        [-0.035, 0.014],
        [-0.031, 0.014],
        [-0.028, 0.01],
        [0.056, 0.012],
        [0.066, 0.011],
        [0.077, 0.008],
        [0.077, 0],
      ],
      n,
      front,
    )
    g.pipe(tin, [x, 0.031, -0.005], [x, 0.031, -0.029], 0.002, 8, 0.0008)
    if (fine)
      for (let j = 0; j < 8; j++)
        g.band(oil, [x, 0.031, 0.067], j * 0.007, j * 0.007 + 0.0019, 0.0119, 0.009, 0.0004, 14, front)
    // Soft leads overlap the folio and run to the meter.
    const route = bezier(
      [x, 0.031, 0.144],
      [x, 0.044, 0.286],
      [0.111 + s * 0.018, 0.149, 0.174],
      [0.138 + s * 0.036, 0.081, 0.118],
      fine ? 36 : 11,
    )
    strand(g, m, route, 0.0031, 7)
  }
}

function equipment(b: Bench) {
  const { g, fine } = b
  const toward: Axes = [Y, [0, 0, -1], [-1, 0, 0]]
  for (const s of sides) {
    const x = -0.147 + s * 0.032
    hasp(b, [x, 0.018, 0.047], toward, s < 0 ? oxide : gun)
    const wire = bezier(
      [x + 0.016, 0.026, 0.095],
      [x + 0.017, 0.053, 0.114],
      [x - 0.008, 0.049, 0.119],
      [x, 0.026, 0.118],
      fine ? 16 : 5,
    )
    strand(g, bronze, wire, 0.0016, fine ? 7 : 5)
    g.pipe(bronze, [x - 0.011, 0.027, 0.118], [x + 0.011, 0.027, 0.118], 0.0019, 8)
    padlock(b, [-0.261 + s * 0.029, 0.018, 0.168], vertical, s < 0 ? 84 : 46)
    g.box(hide, [x, 0.021, 0.143], [0.051, 0.006, 0.071], 0.004)
    g.box(bone, [x, 0.025, 0.141], [0.046, 0.003, 0.062], 0.002)
    g.box(oxide, [x, 0.0268, 0.121], [0.044, 0.001, 0.012])
    g.band(bronze, [x, 0.027, 0.118], -0.002, 0.001, 0.004, 0.002, 0.0004, 9, vertical)
    if (fine)
      for (let j = 0; j < 5; j++) {
        g.box(
          j > 2 ? oxide : ink,
          [x - 0.002, 0.0265, 0.135 + 0.006 * j],
          [j === 2 ? 0.021 : 0.029, 0.00075, 0.0015],
        )
      }
  }
  coil(b, [0.29, 0.028, 0.171], vertical, 0.037, 5, copper, 0.0046)
  g.box(hide, [0.29, 0.023, 0.173], [0.059, 0.011, 0.099], 0.005)
  // Spare insulation stock in the rolled spine and one loose cable end.
  const sleeve = bezier(
    [0.306, 0.094, -0.137],
    [0.401, 0.094, -0.155],
    [0.338, 0.088, -0.041],
    [0.248, 0.067, -0.042],
    fine ? 29 : 13,
  )
  strand(g, rubber, sleeve, 0.009, fine ? 10 : 6)
  const c: V = [0, 0.124, -0.077]
  g.box(hide, c, [0.217, 0.076, 0.039], 0.011)
  g.box(ink, add(c, [0, 0, 0.023]), [0.198, 0.058, 0.009], 0.003)
  legend(b, 'ISOLATE  73', add(c, [0, 0.004, 0.0275]), 0.015, gun, bone)
  for (const s of sides) {
    screw(b, add(c, [s * 0.087, -0.018, 0.0275]), Z, 0.004)
    g.box(reed, [s * 0.102, 0.122, -0.073], [0.021, 0.091, 0.057], 0.003)
    if (fine)
      for (let j = 0; j < 6; j++)
        g.box(twill, [s * 0.102, 0.087 + j * 0.013, -0.0445], [0.0015, 0.009, 0.002])
  }
}

function pockets(b: Bench) {
  const { g, fine } = b
  // Unpressed canvas pleats follow the two ferrules. They settle at
  // the right selvage between insulated probes and the pliers.
  const m = fine ? 43 : 16,
    n = fine ? 12 : 5
  const bulge = (x: number, u: number) => {
    const v = (p: number, t: number, d: number) => d * Math.exp(-Math.pow((x - p) / t, 6))
    return 0.017 + v(-0.045, 0.048, 0.042) + 0.002 * Math.cos(x * 254 + u * 6)
  }
  const face = (u: number, v: number): V => {
    const x = -0.105 + 0.119 * u
    const lower = Math.max(0, (v - 0.803) / 0.197)
    const z = 0.112 + 0.102 * v + 0.003 * Math.sin(6 * u + 2 * v)
    const y = bulge(x, v) * (1 - lower) + 0.018 * lower + 0.001 * Math.sin(32 * u - 4 * v)
    return [x, y, z]
  }
  const cloth = Array.from({ length: n + 1 }, (_, j) =>
    Array.from({ length: m + 1 }, (_, k) => face(k / m, j / n)),
  )
  const back = cloth.map((row) => row.map((p) => add(p, [0, -0.002, 0])))
  const tint = (j: number, k: number) =>
    shade(j === 0 ? reed : wax, 0.79 + 0.18 * hash(j, k) + 0.17 * Math.sin(k * 0.42))
  skin(g, cloth, tint, false, true)
  skin(g, back, reed)
  for (const j of [0, n]) {
    skin(g, [cloth[j], back[j]], reed, false, j === 0)
    strand(g, reed, cloth[j], 0.0021, 6)
    if (fine) {
      const row = cloth[j === 0 ? 1 : n - 1]
      for (let i = 0; i < m; i += 2) g.pipe(twill, row[i], row[i + 1], 0.00065, 5)
    }
  }
  for (const s of [0, m]) {
    const edge = cloth.map((row, j) => [row[s], back[j][s]])
    skin(g, edge, reed, false, s !== 0)
    strand(
      g,
      hide,
      cloth.map((row) => row[s]),
      0.002,
      6,
    )
  }
  // A second loop holds the thin shanks against the work mat.
  for (const x of [-0.179, -0.115, 0.038]) {
    const c: V = [x, 0.036, x > 0 ? 0.082 : 0.052]
    const loop = Array.from({ length: 12 }, (_, k) => {
      const a = (Math.PI * k) / 11
      const p = add(c, [
        (x > 0 ? 0.039 : 0.027) * Math.cos(a),
        (x > 0 ? 0.033 : 0.023) * Math.sin(a) - 0.018,
        0,
      ])
      return [add(p, [0, 0, -0.01]), add(p, [0, 0, 0.01])]
    })
    skin(g, loop, hide, false, true)
    const liner = loop.map((row) => row.map((p) => add(p, [0, -0.002, 0])))
    skin(g, liner, reed)
    for (const i of [0, 1])
      strand(
        g,
        wax,
        loop.map((v) => v[i]),
        0.0017,
        6,
      )
    if (fine) for (let k = 1; k < 11; k += 2) g.pipe(twill, loop[k][1], loop[k + 1][1], 0.00076, 5)
  }
  for (const s of sides) {
    const x = 0.314 * s
    g.band(gun, [x, 0.041, 0.231], -0.023, 0.009, 0.013, 0.004, 0.001, 14, vertical)
    g.band(bronze, [x, 0.049, 0.231], -0.003, 0.004, 0.009, 0.005, 0.001, 12, vertical)
  }
  if (fine) {
    for (let k = 0; k < 4; k++) {
      const x = -0.083 + k * 0.026
      g.box(hide, [x, 0.021, 0.219], [0.023, 0.006, 0.016], 0.0016)
      g.band(iron, [x, 0.021, 0.219], 0.002, 0.005, 0.005, 0, 0.0006, 9, vertical)
    }
    const q: V = [0.112, 0.072, 0.115]
    scuff(g, q, add(q, [0.018, 0, 0.014]), Y, 0.0017, 935, iron)
    for (const s of sides)
      scuff(g, [s * 0.081, 0.111, -0.0495], [s * 0.054, 0.102, -0.0495], Z, 0.0023, 447, gun)
  }
}

function sling(b: Bench) {
  const { g, fine } = b
  const c: V = [0, 0.101, -0.137]
  // Tensioned carry web over the leather cylinder. Bound cheeks keep
  // the loose buckle from folding into the cable.
  const control: V[] = [
    [-0.264, 0.105, -0.068],
    [-0.229, 0.182, -0.127],
    [-0.191, 0.241, -0.136],
    [-0.143, 0.244, -0.093],
    [-0.078, 0.235, -0.071],
    [0.012, 0.232, -0.069],
    [0.071, 0.238, -0.091],
    [0.124, 0.24, -0.113],
    [0.171, 0.232, -0.146],
    [0.203, 0.191, -0.174],
    [0.231, 0.154, -0.176],
    [0.254, 0.116, -0.181],
  ]
  const path: V[] = []
  for (let i = 0; i < control.length - 1; i++) {
    const p = control[i],
      q = control[i + 1]
    const start = add(p, mul(sub(q, control[Math.max(i - 1, 0)]), 0.169))
    const end = add(q, mul(sub(p, control[Math.min(i + 2, control.length - 1)]), 0.169))
    const run = bezier(p, start, end, q, fine ? 6 : 2)
    path.push(...run.slice(i ? 1 : 0))
  }
  const field = path.map((p, j) => {
    const t = unit(sub(path[Math.min(j + 1, path.length - 1)], path[Math.max(0, j - 1)]))
    const v = unit(cross(t, Z))
    const u = unit(cross(v, t))
    return [
      add(p, add(mul(u, 0.022), mul(v, 0.003))),
      add(p, add(mul(u, -0.022), mul(v, 0.003))),
      add(p, add(mul(u, -0.022), mul(v, -0.003))),
      add(p, add(mul(u, 0.022), mul(v, -0.003))),
    ]
  })
  // Hard crease at the bound edges
  for (let i = 0; i < 4; i++) {
    const rows = field.map((row) => [row[i], row[(i + 1) % 4]])
    skin(g, rows, i % 2 ? hide : rubber)
    strand(
      g,
      reed,
      rows.map((r) => r[0]),
      0.0017,
      5,
    )
    if (fine && i % 2 === 0)
      for (let j = 0; j < rows.length - 1; j += 2) {
        const stitch = (k: number) => add(rows[k][0], mul(sub(rows[k][1], rows[k][0]), 0.144))
        g.pipe(twill, stitch(j), stitch(j + 1), 0.00076, 5)
      }
  }
  for (const s of sides) {
    const p = add(c, [s * 0.253, 0.082, 0.006])
    g.band(tin, p, -0.008, 0.006, 0.011, 0, 0.002, 10, vertical)
    screw(b, add(p, [0, 0.006, 0]), Y, 0.0042)
  }
}
