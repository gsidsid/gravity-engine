import { metal } from '../../../port/metalwork'
import { Y, Z, add, mul, unit, sub, cross, along, type V, type Axes } from '../../../vessel/geometry'
import type { Bench } from '../../market/craft.ts'
import { front, lateral, vertical, sides, skin, shade, strand, bezier, forge, tau } from '../form.ts'
import { cast } from '../mineral.ts'
import { scuff, weep, weld } from '../wear.ts'
import {
  bronze,
  bone,
  copper,
  gun,
  ink,
  tin,
  hide,
  oil,
  oxide,
  rust,
  screw,
  hash,
  iron,
  legend,
  union,
  stencil,
} from './hardware.ts'
import { outlet, stuffed } from './fabrics.ts'

const salt = metal.grit(0x796c5f)
const soot = metal.carbon(0x423a33)
const dust = metal.cord(0x78624e)
const hessian = metal.cord(0x71634e)
const bark = metal.enamel(0x674639)
const gum = metal.cord(0x564839)
const seal = metal.elastic(0x292627)
const head: V = [-1.116, 1.772, -0.471]
const tow: V = [1.022, 1.433, -0.466]
const hook: V = [-0.922, 1.514, 0.422]
const tack: V = [0.608, 1.49, 0.226]

function pivots(b: Bench) {
  const { g, fine, n } = b
  for (const s of sides) {
    const x = s * 0.856
    for (const t of sides) {
      const z = 0.306 * t
      cast(g, salt, [x, 0.043, z + 0.073], front, 0.209, 0.086, 0.146, fine, {
        ties: [1, 1],
        batter: [0.022, 0.018],
        lot: 446,
      })
      g.box(soot, [x, 0.102, z], [0.142, 0.06, 0.102], 0.009)
      g.box(iron, [x + t * 0.034, 0.117, z], [0.05, 0.061, 0.092], 0.008)
      const a: V = [x + 0.031 * t, 0.11, z],
        q: V = [x + 0.031 * t, 0.54, -0.429 * t]
      g.beam(t < 0 ? soot : gun, a, q, 0.056, 0.042, 0.005)
      for (const pivot of [a, q]) {
        g.band(ink, pivot, -0.047, 0.047, 0.028, 0, 0.003, n, lateral)
        g.band(tin, pivot, -0.055, 0.055, 0.019, 0, 0.002, n, lateral)
        screw(b, add(pivot, [0.055 * s, 0, 0]), [s, 0, 0], 0.008)
      }
      g.box(gun, [x, 0.519, -0.427 * t], [0.194, 0.091, 0.067], 0.007)
      g.band(ink, [x, 0.553, -0.424 * t], -0.095, 0.095, 0.04, 0, 0.003, n, lateral)
      if (fine) {
        const p = add(a, mul(sub(q, a), 0.216))
        const r = add(a, mul(sub(q, a), 0.78))
        const normal: V = [1, 0, 0]
        scuff(g, add(p, [0.021, 0, 0]), add(r, [0.021, 0.002, 0]), normal, 0.0029, 981)
      }
    }
    // Sliding steel washer locks the angle and holds the centre brace.
    const pivot: V = [x, 0.291, 0.003]
    g.band(ink, pivot, -0.087, 0.087, 0.049, 0, 0.006, n, lateral)
    for (const t of sides) {
      g.band(iron, add(pivot, [t * 0.084, 0, 0]), -0.018, 0.018, 0.04, 0, 0.005, n, lateral)
      g.band(bronze, add(pivot, [t * 0.109, 0, 0]), -0.011, 0.011, 0.029, 0, 0.003, 6, lateral)
    }
    const y = 0.364
    g.box(ink, [x, y, -0.451], [0.09, 0.392, 0.074], 0.008)
    g.beam(gun, [x, y, -0.442], pivot, 0.05, 0.038, 0.005)
    g.beam(gun, [x, 0.523, -0.425], [x, 0.523, 0.433], 0.043, 0.063, 0.006)
    if (fine) weld(g, [x - 0.024, 0.544, 0.192], [x + 0.024, 0.544, 0.192], Y, 0.003, 27)
  }
  g.pipe(steelPost, [-0.82, 0.291, 0.003], [0.818, 0.291, 0.003], 0.022, n)
  g.band(soot, [0, 0.291, 0.003], -0.124, 0.121, 0.034, 0.016, 0.004, n, lateral)
  for (const s of sides) {
    const c: V = [0, 0.554, 0.424 * s]
    g.pipe(bark, add(c, [-1.107, 0, 0]), add(c, [1.108, 0, 0]), 0.028, n)
    g.band(ink, add(c, [s * 0.96, 0, 0]), -0.044, 0.044, 0.034, 0.026, 0.004, n, lateral)
    g.band(tin, add(c, [s * 1.102, 0, 0]), -0.019, 0.019, 0.034, 0, 0.002, n, lateral)
    g.box(soot, [s * 1.01, 0.552, 0], [0.064, 0.058, 0.868], 0.009)
    g.box(oil, [s * 1.01, 0.585, 0], [0.055, 0.021, 0.817], 0.004)
  }
}
const steelPost = metal.satin(0x625950)

function berth(b: Bench) {
  const { g, fine } = b
  // A canvas sling is laced through reinforced eyes along the tube.
  const cot = stuffed(b, hessian, {
    center: [0, 0.562, 0],
    size: [1.965, 0.106, 0.747],
    quality: [89, 48],
    round: 3.93,
    seed: 712,
    height(u, v, h) {
      const sag = -0.029 * (1 - u * u) * (1 - v * v)
      const tuck = (0.012 * Math.sin(10 * u + 7 * v) + 0.004 * Math.sin(50 * u - 7 * v)) * (1 - v * v)
      return sag + tuck + 0.004 * h * Math.sin(49 * v - 13 * u)
    },
    dye(u, v) {
      const web = Math.abs(u * 5 - Math.round(u * 5)) < 0.11
      return web ? 0.751 : 0.954 - 0.081 * Math.cos(66 * u + 4 * v)
    },
  })
  for (const s of sides) {
    cot.welt((s * cot.n) / 4, gum, 0.005)
    const n = fine ? 16 : 9
    for (let i = 0; i < n; i++) {
      const x = 0.688 * ((i * 2) / (n - 1) - 1)
      const p: V = [x, 0.573, s * 0.347]
      g.band(iron, p, -0.011, 0.013, 0.013, 0.006, 0.001, fine ? 10 : 6, vertical)
      const q: V = [x - 0.028, 0.55, 0.425 * s]
      const turn = Array.from({ length: fine ? 13 : 6 }, (_, k): V => {
        const t = tau * ((k / (fine ? 12 : 5)) * 0.781 - 0.147)
        return add(q, [(0.025 * k) / (fine ? 12 : 5), 0.033 * Math.cos(t), 0.033 * Math.sin(t) * s])
      })
      strand(g, hide, [p, ...turn, add(p, [0.033, -0.031, 0])], 0.0046, fine ? 7 : 5)
      if (fine)
        g.pipe(tin, add(p, [-0.003, -0.018, 0.006 * s]), add(p, [0.002, 0.012, 0.006 * s]), 0.004, 7)
    }
  }
  // A tightly packed head roll and a folded dust blanket. Both are
  // buckled to the cot, away from the open centre.
  const headRoll = stuffed(b, dust, {
    center: [-0.785, 0.651, 0.009],
    size: [0.353, 0.144, 0.607],
    quality: [41, 43],
    round: 2.36,
    height(u, v, h) {
      return -0.01 * v * v + 0.007 * Math.sin(10 * v + 4 * u) + 0.005 * h * Math.sin(22 * v - 8 * u)
    },
    dye(u, v) {
      return 0.84 + 0.16 * Math.sin(11 * v - u) + 0.082 * u
    },
  })
  for (const s of sides) headRoll.welt((s * headRoll.n) / 4, seal, 0.0032)
  // A detachable outboard shelf keeps the roll clear of the sleeping span.
  const c: V = [1.142, 0.64, -0.027]
  g.box(soot, [1.136, 0.508, -0.026], [0.282, 0.042, 0.715], 0.009)
  for (const s of sides) {
    const z = c[2] + 0.187 * s
    g.beam(
      steelPost,
      [0.856 - 0.031 * s, 0.11 + ((0.306 + s * z) * 0.43) / 0.735, z],
      [1.207, 0.509, z],
      0.029,
      0.038,
      0.004,
    )
    g.box(gun, [1.224, 0.519, z], [0.132, 0.076, 0.062], 0.007)
    screw(b, [1.29, 0.514, z], [1, 0, 0], 0.007)
    g.box(oil, [1.142, 0.537, z], [0.216, 0.023, 0.049], 0.005)
  }
  const blanket = metal.cord(0x665445)
  forge(
    g,
    blanket,
    c,
    front,
    [
      [-0.336, 0.122, 0.097, -0.008],
      [-0.309, 0.148, 0.124],
      [-0.249, 0.151, 0.115],
      [-0.191, 0.138, 0.108],
      [-0.134, 0.146, 0.117],
      [-0.024, 0.146, 0.112],
      [0.118, 0.151, 0.125],
      [0.186, 0.133, 0.114],
      [0.277, 0.147, 0.119],
      [0.308, 0.146, 0.116],
      [0.326, 0.125, 0.096],
    ],
    fine ? 39 : 14,
    (i, k) => shade(blanket, 0.86 + 0.226 * hash(i, k, 47)),
  )
  for (const s of sides) {
    const d = 0.187 * s
    const n = fine ? 39 : 14
    const section = (dx: number, rx: number, ry: number) =>
      Array.from({ length: n }, (_, i) => {
        const a = (i * tau) / n,
          u = Math.cos(a),
          v = Math.sin(a)
        const r = (Math.abs(u) ** 3.5 + Math.abs(v) ** 3.5) ** (-1 / 3.5)
        return add(c, [rx * r * u, ry * r * v, d + dx])
      })
    const belt = [
      section(-0.031, 0.127, 0.102),
      section(-0.029, 0.146, 0.122),
      section(0.031, 0.146, 0.122),
      section(0.032, 0.127, 0.102),
    ]
    for (let i = 1; i < belt.length; i++) skin(g, [belt[i - 1], belt[i]], seal, true)
    g.box(hide, add(c, [0.005, 0.123, d]), [0.139, 0.018, 0.07], 0.005)
    g.box(iron, add(c, [-0.01, 0.134, d]), [0.069, 0.019, 0.066], 0.007)
    g.box(ink, add(c, [-0.011, 0.144, d]), [0.04, 0.009, 0.041], 0.002)
    screw(b, add(c, [-0.011, 0.1485, d]), Y, 0.0045)
  }
  const count = fine ? 98 : 31
  const spiral = Array.from({ length: count + 1 }, (_, i): V => {
    const a = (tau * 3.21 * i) / count,
      r = 0.028 + (0.079 * i) / count
    return add(c, [(r + 0.002 * Math.cos(3 * a)) * Math.cos(a), 0.835 * r * Math.sin(a), 0.326])
  })
  strand(g, hide, spiral, 0.0038, fine ? 8 : 5)
}

export function awning(b: Bench) {
  pivots(b)
  berth(b)
  stand(b)
  screen(b)
  condenser(b)
  shield(b)
}

function stand(b: Bench) {
  const { g, fine, n } = b
  const supports: [V, V][] = [
    [[-1.043, 0.516, -0.422], head],
    [[1.018, 0.52, -0.442], tow],
    [[-1.113, 0.529, 0.328], hook],
    [[1.023, 0.547, 0.359], tack],
  ]
  for (const [i, [a, c]] of supports.entries()) {
    const r = unit(sub(c, a))
    const axis = along(a, c),
      l = Math.hypot(...sub(c, a))
    g.band(soot, a, 0, l, 0.024, 0, 0.003, n, axis)
    g.band(i % 2 ? bark : steelPost, a, 0.127, 0.591 * l, 0.033, 0.021, 0.003, n, axis)
    union(b, add(a, mul(r, l * 0.595)), r, 0.029)
    g.box(gun, a, [0.117, 0.114, 0.119], 0.007)
    g.band(ink, c, -0.048, 0.048, 0.044, 0, 0.005, n, front)
    g.band(iron, c, 0.044, 0.062, 0.03, 0, 0.003, 8, front)
    screw(b, add(c, [0, 0, 0.062]), Z, 0.013)
    if (fine)
      for (let k = 0; k < 4; k++) {
        const d = l * 0.454 + k * 0.022
        g.band(ink, a, d, d + 0.008, 0.034, 0.031, 0.001, 14, axis)
      }
  }
  for (const p of [
    [head, tow],
    [hook, head],
    [tow, tack],
  ]) {
    g.pipe(gun, p[0], p[1], 0.019, n)
  }
  for (const s of sides) {
    const x = s * 0.856
    g.beam(iron, [x, 0.119, -0.306], [x, 0.212, -0.455], 0.047, 0.039, 0.004)
    g.beam(soot, [x, 0.299, -0.459], [x + 0.164 * s, 0.68, -0.444], 0.036, 0.042, 0.003)
    g.box(gun, [x, 0.192, -0.455], [0.124, 0.054, 0.064], 0.005)
    screw(b, [x, 0.193, -0.487], [0, 0, -1], 0.009)
    g.box(ink, [x + s * 0.164, 0.68, -0.445], [0.092, 0.029, 0.081], 0.004)
  }
  // A single ratcheted tension diagonal leaves the back open to air.
  const wire: V = [-0.848, 0.639, -0.466]
  const e: V = [1.017, 1.384, -0.469]
  g.box(ink, wire, [0.062, 0.184, 0.095], 0.008)
  g.pipe(tin, wire, e, 0.005, 8)
  const a = along(wire, e)
  const eye = add(wire, mul(a[0], 0.372))
  g.band(copper, eye, -0.026, 0.132, 0.014, 0, 0.002, n, a)
  for (const p of [eye, add(eye, mul(a[0], 0.126))]) union(b, p, a[0], 0.013)
  g.box(oil, [-1.099, 0.733, 0.339], [0.193, 0.329, 0.146], 0.017)
  g.box(bark, [-1.096, 0.758, 0.398], [0.172, 0.272, 0.068], 0.008)
  outlet(b)
  g.box(ink, [-1.093, 0.847, 0.432], [0.117, 0.043, 0.012], 0.003)
  legend(b, '24V', [-1.093, 0.847, 0.438], 0.022, ink, bone)
  for (const s of sides) {
    screw(b, [-1.093 + s * 0.063, 0.641, 0.432], Z, 0.0074)
    if (fine) weep(g, [-1.093 + s * 0.063, 0.647, 0.432], [0.002, -0.018, 0], Z, 0.0091, 67 + s)
  }
}

function screen(b: Bench) {
  const { g, fine } = b
  const blend = (a: V, c: V, t: number) => add(a, mul(sub(c, a), t))
  const m = fine ? 82 : 29,
    n = fine ? 37 : 13
  const tarp = metal.cord(0x423d38)
  const edge = metal.cord(0x352e29)
  function surface(u: number, v: number): V {
    const p = blend(blend(hook, tack, u), blend(head, tow, u), v)
    const slack = Math.sin(Math.PI * u)
    const h = 0.098 * Math.sin(Math.PI * v) * slack + 0.087 * (1 - v) * slack
    const striation = 0.008 * Math.sin(11 * tau * u + 6 * v) + 0.005 * Math.sin(7 * v + 23 * u)
    const fold = 0.029 * Math.sin(17 * u - 7 * v) * slack
    return add(p, [
      0.005 * Math.cos(12 * v) * slack,
      -h + striation + fold,
      0.028 * slack * (1 - v) ** 2,
    ])
  }
  const rows = Array.from({ length: n + 1 }, (_, j) =>
    Array.from({ length: m + 1 }, (_, k) => surface(k / m, j / n)),
  )
  const liner = rows.map((row) => row.map((p) => add(p, [0, -0.009, 0])))
  const dye = (j: number, k: number) => {
    const selvage = j < 2 || j > n - 2 || k < 2 || k > m - 2
    const width = k / m
    const seam = Math.abs(width - 0.245) < 0.017 || Math.abs(width - 0.738) < 0.017
    const m1 = selvage ? edge : seam ? gum : tarp
    const streak = Math.max(0, Math.sin(2.87 * width + (6.3 * j) / n)) ** 6
    return shade(m1, 1.047 - 0.138 * streak + 0.114 * hash(k, j) + 0.11 * hash(k, 13))
  }
  skin(g, rows, dye)
  skin(g, liner, (j, k) => shade(dye(j, k), 0.84, 5), false, true)
  for (const j of [0, n]) {
    skin(g, [rows[j], liner[j]], edge, false, !j)
    strand(g, hide, rows[j], 0.0098, fine ? 9 : 5)
  }
  for (const k of [0, m]) {
    const border = rows.map((r, j) => [r[k], liner[j][k]])
    skin(g, border, edge, false, !k)
    strand(
      g,
      seal,
      rows.map((r) => r[k]),
      0.0077,
      fine ? 8 : 5,
    )
  }
  for (const u of [0.083, 0.246, 0.358, 0.559, 0.742, 0.886]) {
    const k = Math.round(u * m)
    const web = rows.map((row) => [row[k - 1], row[k], row[k + 1]].map((p) => add(p, [0, 0.005, 0])))
    skin(g, web, k % 2 ? hide : ink)
    for (const side of [0, 2]) {
      const fold = web.map((r, j) => [r[side], rows[j][k + side - 1]])
      skin(g, fold, hide, false, side === 0)
    }
    const p = web[0][1]
    g.box(iron, p, [0.039, 0.026, 0.037], 0.003)
    screw(b, add(p, [0, 0, 0.0185]), Z, 0.0065)
    if (fine) for (let i = 0; i < n; i += 2) g.pipe(dust, web[i][0], web[i + 1][0], 0.0014, 5)
  }
  // A short weighted valance flaps below the forward edge.
  const drop = rows[0].map((v, i) =>
    add(v, [0.007, -0.073 - 0.029 * Math.sin((i / m) * 5.37), 0.017 + 0.013 * Math.cos((i / m) * 56)]),
  )
  skin(g, [rows[0], drop], bark, false, true)
  const inside = drop.map((p) => add(p, [0, 0.001, -0.005]))
  skin(g, [liner[0], inside], ink)
  skin(g, [inside, drop], edge, false, true)
  strand(g, hide, drop, 0.0043, 6)
  // Repair strip over a worn patch follows exact cloth grid lines.
  const x0 = Math.floor(m * 0.384),
    z0 = Math.floor(n * 0.13)
  const patch = rows
    .slice(z0, z0 + Math.max(3, Math.floor(n * 0.34)))
    .map((row) =>
      row.slice(x0, x0 + Math.max(3, Math.floor(m * 0.139))).map((p) => add(p, [0, 0.002, 0])),
    )
  skin(g, patch, gum)
  for (const i of [0, patch.length - 1]) {
    skin(g, [patch[i], patch[i].map((p) => add(p, [0, -0.003, 0]))], dust, false, !i)
    strand(g, hide, patch[i], 0.0026, 6)
  }
  for (const k of [0, patch[0].length - 1])
    strand(
      g,
      hide,
      patch.map((r) => r[k]),
      0.0026,
      6,
    )
}

/** Condenser box. Reclaimed heat exchanger below the head rail, with
 * enough projection to keep the louvres clear of the hanging panel. */
function condenser(b: Bench) {
  const { g, n, fine, tube } = b
  const left: Axes = [[-1, 0, 0], Z, Y]
  g.loft(
    oil,
    [
      [0, 0.101, 0.301, 0.039],
      [0.014, 0.112, 0.317, 0.04],
      [0.062, 0.106, 0.329, 0.035],
    ],
    [-1.137, 0, 0.022],
    vertical,
  )
  g.loft(
    soot,
    [
      [0.048, 0.102, 0.342, 0.043],
      [0.11, 0.121, 0.376, 0.046],
      [0.478, 0.121, 0.376, 0.045],
      [0.537, 0.102, 0.339, 0.039],
    ],
    [-1.136, 0, 0.018],
    vertical,
  )
  for (const y of [0.154, 0.463]) {
    g.box(gun, [-1.145, y, 0.018], [0.244, 0.048, 0.759], 0.007)
    g.box(ink, [-1.153, y, 0.394], [0.199, 0.031, 0.021], 0.004)
    for (const s of sides) screw(b, [-1.158 + s * 0.067, y, 0.4045], Z, 0.007)
  }
  const p: V = [-1.257, 0.305, 0.014]
  g.box(oil, p, [0.012, 0.237, 0.636], 0.005)
  g.box(gun, add(p, [-0.008, 0, 0]), [0.013, 0.212, 0.611], 0.005)
  for (let k = 0; k < 13; k++) {
    const z = -0.242 + k * 0.042
    g.box(ink, [-1.269, 0.301, z], [0.014, 0.18, 0.031], 0.003)
    g.box(bark, [-1.275, 0.307, z], [0.012, 0.17, 0.023], 0.002)
    if (fine) g.box(rust, [-1.281, 0.312, z - 0.007], [0.006, 0.12, 0.004], 0.001)
  }
  for (const s of sides) {
    const z = s * 0.257
    g.box(iron, [-1.269, 0.458, z], [0.023, 0.067, 0.083], 0.005)
    screw(b, [-1.2805, 0.452, z], [-1, 0, 0], 0.008)
  }
  g.box(bark, [-1.138, 0.319, 0.396], [0.188, 0.214, 0.042], 0.009)
  g.band(oil, [-1.143, 0.345, 0.407], -0.007, 0.021, 0.067, 0, 0.004, 2 * n, front)
  g.band(iron, [-1.143, 0.345, 0.426], -0.006, 0.013, 0.053, 0, 0.003, n, front)
  g.band(ink, [-1.143, 0.345, 0.438], -0.01, 0.025, 0.043, 0, 0.004, 8, front)
  g.box(oxide, [-1.143, 0.345, 0.462], [0.074, 0.032, 0.026], 0.006)
  legend(b, 'VAPOR', [-1.139, 0.244, 0.417], 0.021, ink, bone)
  g.box(ink, [-1.117, 0.579, -0.022], [0.233, 0.127, 0.711], 0.011)
  g.box(gun, [-1.113, 0.643, -0.064], [0.214, 0.026, 0.592], 0.006)
  g.box(seal, [-1.128, 0.687, -0.139], [0.173, 0.099, 0.417], 0.007)
  g.box(hide, [-1.163, 0.74, -0.149], [0.193, 0.051, 0.405], 0.008)
  stencil(b, 'T 668', [-1.2595, 0.742, -0.159], left, 0.029, bone)
  // Footwell return. A cradle supports the filter cartridge at its neck.
  g.box(gun, [-1.122, 0.797, -0.111], [0.177, 0.113, 0.147], 0.009)
  const filter: V = [-1.109, 0.831, -0.134]
  g.turn(
    tin,
    filter,
    [
      [0, 0],
      [0, 0.049],
      [0.017, 0.061],
      [0.162, 0.061],
      [0.184, 0.057],
      [0.205, 0.032],
      [0.209, 0],
    ],
    n * 2,
    vertical,
  )
  g.band(hide, filter, 0.061, 0.139, 0.063, 0.056, 0.002, n * 2, vertical)
  g.band(oil, filter, 0.195, 0.234, 0.041, 0, 0.004, n, vertical)
  tube(
    iron,
    [
      [-1.105, 1.034, -0.134],
      [-1.105, 1.113, -0.134],
      [-1.105, 1.113, -0.413],
    ],
    0.009,
    0.046,
  )
  union(b, [-1.105, 1.113, -0.34], Z, 0.009)
  const feed = bezier(
    [-1.143, 0.653, 0.104],
    [-1.212, 0.767, 0.172],
    [-1.21, 0.365, 0.536],
    [-1.12, 0.678, 0.356],
    fine ? 41 : 15,
  )
  strand(g, seal, feed, 0.011, fine ? 9 : 6)
  if (fine) {
    for (const z of [-0.272, 0.018]) screw(b, [-1.154, 0.7655, z], Y, 0.0084)
    weep(g, [-1.181, 0.354, 0.417], [0.004, -0.093, 0], Z, 0.0083, 719)
    scuff(g, [-1.217, 0.28, 0.417], [-1.191, 0.253, 0.417], Z, 0.0041, 52, tin)
    for (let i = 0; i < 4; i++) {
      const y = 1.043 + i * 0.017
      g.band(ink, [-1.109, y, -0.134], -0.004, 0.004, 0.037, 0.006, 0.001, n, vertical)
    }
    for (const s of sides) {
      const d = 0.34 * s
      const a: V = [-0.992, 0.517, d],
        c: V = [-0.872, 0.283, d * 0.55]
      g.beam(steelPost, a, c, 0.034, 0.031, 0.005)
    }
  }
}

function shield(b: Bench) {
  const { g, n, fine } = b
  const base: V = [-1.073, 0.984, 0.228]
  const lean = unit(sub(hook, base)),
    plane: Axes = [lean, Z, unit(cross(lean, Z))]
  // Light housing and shield tilt together with the windward stay.
  g.loft(
    bark,
    [
      [0, 0.048, 0.043, 0.006],
      [0.03, 0.069, 0.055, 0.009],
      [0.291, 0.069, 0.047, 0.011],
      [0.356, 0.044, 0.032, 0.006],
    ],
    base,
    plane,
  )
  g.box(oil, add(base, mul(lean, 0.146)), [0.282, 0.073, 0.118], 0.008, plane)
  g.box(
    tin,
    add(base, add(mul(lean, 0.165), mul(plane[2], 0.051))),
    [0.214, 0.063, 0.035],
    0.007,
    plane,
  )
  g.box(
    metal.optic(0xd7a36d),
    add(base, add(mul(lean, 0.166), mul(plane[2], 0.069))),
    [0.194, 0.038, 0.009],
    0.004,
    plane,
  )
  for (let k = 0; k < 4; k++) {
    const p = add(base, add(mul(lean, 0.091 + 0.047 * k), mul(plane[2], 0.07)))
    g.box(gun, p, [0.009, 0.06, 0.022], 0.002, plane)
  }
  g.beam(gun, [-1.098, 0.871, 0.352], base, 0.027, 0.031, 0.004)
  g.beam(iron, add(base, mul(lean, 0.312)), [-0.996, 1.256, 0.391], 0.023, 0.021, 0.003)
  // Abrasion screen. Heavy vertical folds gather against the inlet.
  const a = fine ? 52 : 23,
    m = fine ? 26 : 10
  const rows = Array.from({ length: m + 1 }, (_, j) =>
    Array.from({ length: a + 1 }, (_, k): V => {
      const u = k / a,
        v = j / m
      const d = 0.019 * Math.sin(17 * Math.PI * u + v * 0.31) + 0.006 * Math.sin(47 * u + 4 * v)
      const x = -1.115 + u * 0.147 + 0.039 * v + d
      const fold = 0.309 * Math.sin(Math.PI * u) ** 0.55
      const y = 0.957 + 0.063 * u + 0.551 * v + fold * (1 - v) + 0.012 * Math.cos(19 * u) * (1 - v)
      const z = -0.469 + 0.632 * u
      return [x, y, z]
    }),
  )
  const back = rows.map((row) => row.map((p) => add(p, [0.005, 0, 0])))
  skin(g, rows, (j, k) => shade(gum, 0.75 + 0.23 * hash(k, j)))
  skin(g, back, hide, false, true)
  for (const j of [0, m]) {
    strand(g, ink, rows[j], 0.0056, 6)
    skin(g, [rows[j], back[j]], gum, false, j === 0)
  }
  for (const k of [0, a]) {
    const edge = rows.map((r, j) => [r[k], back[j][k]])
    skin(g, edge, hide, false, k === 0)
  }
  for (const u of [0, 0.26, 0.49, 0.73, 1]) {
    const v = rows[m][Math.round(a * u)]
    const p = add(head, mul(sub(hook, head), 0.714 * u))
    g.beam(seal, v, p, 0.017, 0.027, 0.003)
    g.band(tin, p, -0.019, 0.019, 0.023, 0.012, 0.002, n, along(head, hook))
    if (fine) {
      const pts = rows.map((row) => row[Math.round(u * a)])
      strand(g, dust, pts, 0.0033, 6)
    }
  }
}
