import { metal, milled, press } from '../../../port/metalwork'
import { X, Y, Z, add, mul, cross, unit, sub, type V, type Axes } from '../../../vessel/geometry'
import type { Bench } from '../../market/craft.ts'
import { letters } from '../../market/signs.ts'
import { front, vertical, lateral, sides, tau, bezier, strand, forge, skin, shade } from '../form.ts'
import { scuff, weep } from '../wear.ts'
import {
  oil,
  bronze,
  gun,
  ink,
  iron,
  bone,
  tin,
  screw,
  amber,
  legend,
  conduit,
  hash,
  stencil,
} from './hardware.ts'
import { padlock, station } from './isolation.ts'

const rubber = metal.elastic(0x1c2228)
const casing = metal.carbon(0x39454c)
const trim = metal.satin(0x747b7e)
const kiln = metal.ceramic(0xadb1ad)
const signal = metal.amber(0xb06a2c)
const annular = metal.enamel(0x535c60)
const screen = metal.glass(0x183543)
const diode = metal.optic(0x9fcac2)
const alarm = metal.optic(0xffb06b)
const cover: V = [0, 0.322, -0.219]

/** The open case has a continuous, raised sealing land. The bed
 * supports both the loose locks and the removable contact blocks. */
function casework(b: Bench) {
  const { g, fine, n, tube } = b
  g.loft(
    rubber,
    [
      [0, 0.293, 0.192, 0.017],
      [0.008, 0.305, 0.204, 0.022],
      [0.021, 0.308, 0.209, 0.022],
    ],
    [0, 0, 0.018],
    vertical,
  )
  g.loft(
    casing,
    [
      [0.012, 0.295, 0.206, 0.019],
      [0.019, 0.32, 0.223, 0.026],
      [0.032, 0.321, 0.224, 0.028],
    ],
    [0, 0, 0.018],
    vertical,
  )
  // The two halves are moulded on the same tool.
  const ring = (p: V, ax: Axes) => {
    const profile = [
      [0, 0.303, 0.212, 0.018],
      [0.015, 0.324, 0.231, 0.022],
      [0.058, 0.329, 0.235, 0.026],
      [0.063, 0.334, 0.239, 0.029],
      [0.077, 0.334, 0.239, 0.029],
      [0.084, 0.328, 0.233, 0.024],
      [0.085, 0.318, 0.223, 0.019],
      [0.08, 0.315, 0.221, 0.018],
      [0.071, 0.318, 0.224, 0.018],
      [0.021, 0.305, 0.213, 0.016],
      [0.012, 0.298, 0.206, 0.012],
    ]
    const stations = profile.map(([d, w, h, c]) => {
      const loop = [
        [w, h - c],
        [w - c, h],
        [-w + c, h],
        [-w, h - c],
        [-w, -h + c],
        [-w + c, -h],
        [w - c, -h],
        [w, -h + c],
      ]
      return loop.map(([x, y]) => add(add(p, mul(ax[0], d)), add(mul(ax[1], x), mul(ax[2], y))))
    })
    for (let i = 0; i < stations.length; i++) {
      const a = stations[i],
        z = stations[(i + 1) % stations.length]
      for (let j = 0; j < 8; j++) {
        const k = (j + 1) % 8
        const out = cross(sub(a[k], a[j]), sub(z[j], a[j]))
        const m = i === 5 ? iron : i === 6 ? oil : i > 6 ? rubber : i === 3 ? trim : casing
        g.face([a[j], a[k], z[k], z[j]], m, out)
      }
    }
  }
  ring([0, 0.014, 0.018], vertical)
  g.box(rubber, [0, 0.03, 0.025], [0.605, 0.016, 0.416], 0.005)
  g.loft(
    casing,
    [
      [-0.078, 0.288, 0.196, 0.024],
      [-0.066, 0.311, 0.213, 0.025],
      [-0.034, 0.315, 0.221, 0.028],
    ],
    cover,
    front,
  )
  ring(add(cover, [0, 0, -0.054]), front)
  g.box(oil, add(cover, [0, 0, -0.033]), [0.604, 0.427, 0.027], 0.006)
  // Hinge shoes and concentric pins
  for (const side of sides) {
    const x = side * 0.207
    g.box(ink, [x, 0.104, -0.219], [0.14, 0.077, 0.106], 0.009)
    g.box(annular, [x, 0.066, -0.188], [0.101, 0.072, 0.087], 0.011)
    const c: V = [x, 0.092, -0.23]
    g.band(iron, c, -0.092, 0.092, 0.021, 0, 0.003, n, lateral)
    for (const t of sides) {
      const p = add(c, [0.057 * t, 0, 0])
      g.band(casing, p, -0.025, 0.025, 0.035, 0.019, 0.004, n, lateral)
      g.band(tin, add(c, [0.094 * t, 0, 0]), -0.005, 0.005, 0.016, 0, 0.002, 8, lateral)
    }
    // Raised lower stops at either side prevent the lid crushing the loom.
    for (const z of [-0.131, 0.013, 0.147]) {
      const qs = 0.323 * side
      g.box(ink, [qs, 0.049, z], [0.029, 0.077, 0.052], 0.006)
      g.box(trim, [0.336 * side, 0.052, z], [0.011, 0.055, 0.034], 0.003)
      screw(b, [0.3415 * side, 0.05, z], [side, 0, 0], 0.0055)
    }
    for (const y of [0.212, 0.421, 0.487]) {
      g.box(gun, [0.32 * side, y, -0.23], [0.038, 0.047, 0.084], 0.007)
      g.box(trim, [0.336 * side, y, -0.23], [0.013, 0.032, 0.057], 0.004)
      screw(b, [0.3425 * side, y, -0.23], [side, 0, 0], 0.0059)
    }
    // Release lever and its bail fold forward.
    g.box(oil, [x, 0.068, 0.256], [0.096, 0.072, 0.022], 0.005)
    g.box(iron, [x, 0.057, 0.269], [0.072, 0.051, 0.018], 0.003)
    g.band(gun, [x, 0.079, 0.271], -0.042, 0.042, 0.01, 0, 0.001, n, lateral)
    g.loft(
      signal,
      [
        [0.022, 0.026, 0.008, 0.002, 0, -0.017],
        [0.028, 0.028, 0.008, 0.002, 0, -0.021],
        [0.078, 0.027, 0.007, 0.002, 0, -0.005],
        [0.086, 0.025, 0.006, 0.002, 0, -0.003],
      ],
      [x, 0, 0.27],
      vertical,
    )
    g.box(rubber, [x, 0.033, 0.301], [0.038, 0.011, 0.008], 0.002)
    tube(
      tin,
      [
        [x - 0.028, 0.068, 0.272],
        [x - 0.028, 0.114, 0.255],
        [x + 0.028, 0.114, 0.255],
        [x + 0.028, 0.068, 0.272],
      ],
      0.003,
      0.008,
    )
    for (const s of sides) screw(b, [x + 0.037 * s, 0.056, 0.267], Z, 0.0041)
    // Rebate on front of cover captures the bail when closed.
    g.box(oil, [x, 0.541, -0.207], [0.089, 0.048, 0.046], 0.006)
    g.box(iron, [x, 0.542, -0.183], [0.067, 0.029, 0.011], 0.003)
    g.box(ink, [x, 0.539, -0.177], [0.043, 0.014, 0.005], 0.001)
    if (fine) {
      scuff(g, [x - 0.013, 0.079, 0.281], [x + 0.014, 0.0788, 0.281], Z, 0.0034, 58)
      scuff(g, [x - 0.029, 0.551, -0.1775], [x - 0.008, 0.551, -0.1775], Z, 0.0014, 571)
    }
  }
  tube(
    ink,
    [
      [-0.107, 0.053, 0.246],
      [-0.107, 0.053, 0.289],
      [0.107, 0.053, 0.289],
      [0.107, 0.053, 0.246],
    ],
    0.011,
    0.026,
  )
  g.band(rubber, [0, 0.053, 0.289], -0.082, 0.082, 0.016, 0, 0.002, n, lateral)
  for (const s of sides) g.box(gun, [s * 0.105, 0.052, 0.254], [0.041, 0.053, 0.029], 0.004)
  for (let i = -3; i <= 3; i++)
    g.band(annular, [i * 0.021, 0.053, 0.289], -0.003, 0.003, 0.017, 0.015, 0.001, n, lateral)
  station(b)
}

function scope(b: Bench) {
  const { g, n, fine } = b
  const c: V = [-0.116, 0.341, -0.187]
  milled(g, annular, c, 0.326, 0.321, 0.126, 0.026, 0.009, fine ? 6 : 1)
  milled(g, oil, add(c, [0, 0.033, 0.063]), 0.281, 0.188, 0.023, 0.012, 0.004, fine ? 4 : 1)
  milled(g, screen, add(c, [0, 0.033, 0.077]), 0.262, 0.161, 0.011, 0.009, 0.002, fine ? 5 : 1)
  const p = (u: number, v: number, w: number): V => add(c, [u, v, 0.0825 + w])
  for (let j = -3; j <= 3; j++) {
    g.box(gun, p(j * 0.031, 0.033, 0), [0.00074, 0.138, 0.001])
    if (j % 2 === 0) g.box(gun, p(0, 0.033 + j * 0.018, 0.00018), [0.241, 0.00064, 0.00085])
  }
  // After the contact opens the shunt current falls to zero. The scale
  // and threshold line are part of the glass, not texture placeholders.
  const curve = [
    [-0.113, 0.064],
    [-0.094, 0.064],
    [-0.082, 0.072],
    [-0.057, 0.072],
    [-0.053, -0.01],
    [-0.043, 0.021],
    [-0.036, 0.009],
    [-0.029, 0.017],
    [-0.022, 0.013],
    [-0.014, 0.015],
    [0.11, 0.015],
  ]
  const line = curve.map(([x, y]) => p(x, y, 0.001))
  const edge = line.slice(1).map((v, j) => unit(cross(Z, sub(v, line[j]))))
  const rim = line.map((point, j) => {
    const a = edge[Math.max(0, j - 1)],
      c = edge[Math.min(edge.length - 1, j)]
    const v = mul(add(a, c), 0.001 / (1 + a[0] * c[0] + a[1] * c[1]))
    return [add(point, v), sub(point, v)]
  })
  for (let k = 1; k < rim.length; k++) {
    const a = rim[k - 1],
      d = rim[k]
    g.face([a[0], d[0], d[1], a[1]], diode, Z)
    for (const i of [0, 1]) {
      const n = mul(edge[k - 1], i === 0 ? 1 : -1)
      g.face([a[i], d[i], add(d[i], [0, 0, -0.0012]), add(a[i], [0, 0, -0.0012])], diode, n)
    }
  }
  g.box(alarm, p(-0.055, 0.039, 0.00123), [0.0011, 0.119, 0.0017])
  if (fine) {
    letters(b, '0V', p(0.078, 0.087, 0.0012), 0.024, diode)
    letters(b, 'TEST 3', p(0.046, -0.018, 0.0013), 0.012, bone)
    scuff(g, p(-0.124, -0.029, 0), p(-0.104, -0.002, 0), Z, 0.0017, 28, tin)
  }
  // Two hand-operated range selectors and a guarded isolation key
  for (const s of sides) {
    const v = add(c, [s * 0.1, -0.108, 0.063])
    g.band(ink, v, -0.002, 0.009, 0.029, 0, 0.002, n, front)
    g.band(tin, v, 0.008, 0.026, 0.023, 0, 0.002, n, front)
    g.band(rubber, v, 0.025, 0.032, 0.02, 0, 0.002, n, front)
    g.beam(kiln, add(v, [0.002, -0.015, 0.032]), add(v, [-0.002, 0.015, 0.032]), 0.006, 0.004, 0.001)
    if (fine)
      for (let j = -5; j <= 5; j++) {
        const point = (u: number) => add(v, [u * Math.sin(j * 0.385), u * Math.cos(j * 0.385), 0])
        g.beam(kiln, point(0.031), point(0.035), 0.0017, 0.0015)
      }
  }
  g.box(ink, add(c, [0, -0.108, 0.063]), [0.106, 0.059, 0.016], 0.005)
  g.box(signal, add(c, [0, -0.106, 0.072]), [0.079, 0.041, 0.011], 0.001)
  for (const s of sides) {
    g.box(iron, add(c, [s * 0.044, -0.108, 0.087]), [0.008, 0.053, 0.046], 0.002)
    screw(b, add(c, [s * 0.145, -0.133, 0.063]), Z, 0.005)
    screw(b, add(c, [s * 0.145, 0.132, 0.063]), Z, 0.005)
  }
  legend(b, 'ISOLATE', add(c, [0, -0.106, 0.0775]), 0.011, ink)
  g.box(kiln, add(c, [0, 0.142, 0.065]), [0.201, 0.019, 0.007], 0.002)
  if (fine) letters(b, 'ZEROCHECK   09', add(c, [0, 0.142, 0.069]), 0.013, ink)
}

export function arc(b: Bench) {
  casework(b)
  scope(b)
  probe(b)
  power(b)
  rack(b)
  stay(b)
  coldPlate(b)
}

function probe(b: Bench) {
  const { g, fine, n } = b
  const c: V = [0.175, 0.411, -0.137]
  milled(g, ink, [0.174, 0.342, -0.208], 0.203, 0.348, 0.119, 0.032, 0.009, fine ? 4 : 1)
  press(
    g,
    annular,
    [0.174, 0.342, -0.154],
    [
      [0, 0.213, 0.353, 0.032],
      [0.018, 0.212, 0.352, 0.033],
      [0.023, 0.203, 0.343, 0.029],
      [0.023, 0.185, 0.325, 0.021],
      [0.003, 0.18, 0.32, 0.019],
    ],
    fine ? 4 : 1,
  )
  // Two separately overmoulded halves meet at the top of the bore.
  for (const s of sides) {
    const start = s === 1 ? -0.5 * Math.PI + 0.026 : 0.5 * Math.PI + 0.026
    const p = (a: number, r: number, z: number): V => add(c, [r * Math.cos(a), r * Math.sin(a), z])
    const count = fine ? 26 : 10
    const mold = [
      [-0.017, 0.049],
      [-0.017, 0.066],
      [-0.012, 0.073],
      [0.019, 0.073],
      [0.028, 0.068],
      [0.028, 0.05],
      [0.023, 0.044],
      [-0.011, 0.044],
    ]
    const rows = mold.map(([z, r]) =>
      Array.from({ length: count + 1 }, (_, i) => p(start + (i * (Math.PI - 0.052)) / count, r, z)),
    )
    for (let i = 0; i < mold.length; i++)
      skin(
        g,
        [rows[i], rows[(i + 1) % mold.length]],
        i === 6 ? iron : i === 3 ? trim : s > 0 ? signal : kiln,
      )
    for (let k = 0; k <= count; k += count) {
      const t = start + ((Math.PI - 0.052) * k) / count
      g.face(
        rows.map((r) => r[k]),
        gun,
        mul([-Math.sin(t), Math.cos(t), 0], k ? 1 : -1),
      )
    }
    const v = add(c, [s * 0.025, -0.064, 0.011])
    g.band(casing, v, -0.011, 0.026, 0.022, 0, 0.002, n, front)
    g.band(tin, v, 0.024, 0.032, 0.011, 0, 0.001, n, front)
    screw(b, add(v, [0, 0, 0.032]), Z, 0.0045)
  }
  const shank: V = [0.176, 0.267, -0.129]
  forge(
    g,
    casing,
    shank,
    vertical,
    [
      [-0.081, 0.023, 0.019],
      [-0.073, 0.037, 0.026],
      [-0.041, 0.044, 0.032],
      [0.029, 0.037, 0.03],
      [0.058, 0.045, 0.029],
      [0.086, 0.029, 0.021],
    ],
    fine ? 30 : 12,
  )
  g.box(ink, [0.176, 0.25, -0.098], [0.066, 0.092, 0.011], 0.004)
  g.box(screen, [0.176, 0.27, -0.092], [0.058, 0.032, 0.006], 0.002)
  if (fine) letters(b, '02A', [0.176, 0.27, -0.0879], 0.018, diode)
  g.band(rubber, [0.176, 0.223, -0.094], 0, 0.018, 0.014, 0, 0.002, n, front)
  g.band(amber, [0.176, 0.223, -0.094], 0.016, 0.022, 0.011, 0, 0.001, n, front)
  g.beam(signal, [0.21, 0.31, -0.132], [0.226, 0.265, -0.126], 0.018, 0.017, 0.004)
  g.box(annular, [0.176, 0.195, -0.161], [0.107, 0.036, 0.078], 0.005)
  for (const s of sides) screw(b, [0.176 + s * 0.042, 0.195, -0.122], Z, 0.006)
  const cable = bezier(
    [0.176, 0.202, -0.118],
    [0.18, 0.141, -0.08],
    [0.295, 0.2, 0.077],
    [0.25, 0.082, 0.05],
    fine ? 38 : 11,
  )
  conduit(b, cable, 0.008, 0.009, rubber)
  for (const p of [
    [0.176, 0.195, -0.116],
    [0.25, 0.094, 0.05],
  ] as V[])
    g.band(gun, p, -0.014, 0.009, 0.014, 0, 0.002, n, vertical)
  if (fine) {
    for (let j = 0; j < 6; j++) {
      const a = 0.35 - 0.14 * j
      const v = add(c, [0.062 * Math.cos(a), 0.062 * Math.sin(a), 0.028])
      g.pipe(ink, add(v, [0, 0, -0.0008]), add(v, [0, 0, 0.0006]), 0.0016, 6)
    }
    scuff(g, add(c, [-0.06, 0.02, 0.028]), add(c, [-0.053, 0.031, 0.028]), Z, 0.0031, 72)
  }
}

function power(b: Bench) {
  const { g, n, fine, tube } = b
  const c: V = [-0.152, 0.073, 0.007]
  forge(
    g,
    casing,
    c,
    vertical,
    [
      [-0.041, 0.122, 0.139, 0, 0, 7],
      [-0.025, 0.132, 0.145, 0, 0, 8],
      [0.013, 0.132, 0.145, 0, 0, 8],
      [0.02, 0.117, 0.135, 0, 0, 6],
    ],
    fine ? 42 : 14,
  )
  g.box(annular, [-0.152, 0.095, 0.008], [0.242, 0.016, 0.244], 0.005)
  g.box(oil, [-0.152, 0.104, 0.018], [0.211, 0.012, 0.194], 0.003)
  for (const s of sides) {
    const x = -0.152 + s * 0.047
    g.box(gun, [x, 0.11, -0.016], [0.084, 0.012, 0.103], 0.003)
    const v: V = [x, 0.12, -0.016]
    g.band(ink, v, -0.012, 0.007, 0.038, 0, 0.003, n, vertical)
    g.band(trim, v, 0.005, 0.014, 0.032, 0.023, 0.002, n, vertical)
    g.band(s > 0 ? kiln : signal, v, 0.008, 0.02, 0.023, 0.018, 0.002, n, vertical)
    g.band(oil, v, 0.002, 0.013, 0.019, 0, 0.001, n, vertical)
    for (let i = 0; i < 5; i++) {
      const a = (i * tau) / 5
      g.band(
        bronze,
        add(v, [0.012 * Math.sin(a), 0, 0.012 * Math.cos(a)]),
        0.012,
        0.019,
        0.0032,
        0,
        0.0006,
        8,
        vertical,
      )
    }
    const screwAt = (z: number) => screw(b, [x + 0.063 * s, 0.103, z], Y, 0.0066)
    screwAt(0.113)
    screwAt(-0.104)
    stencil(b, s > 0 ? 'SEC' : 'PRI', [x, 0.116, 0.025], vertical, 0.011)
    // Vented cable entries and short insulated jumper
    g.band(gun, [x, 0.103, 0.087], -0.003, 0.028, 0.014, 0, 0.001, n, vertical)
    g.band(s > 0 ? ink : signal, [x, 0.103, 0.087], 0.021, 0.045, 0.011, 0, 0.002, n, vertical)
  }
  tube(
    rubber,
    [
      [-0.199, 0.143, 0.087],
      [-0.199, 0.19, 0.087],
      [-0.105, 0.19, 0.087],
      [-0.105, 0.143, 0.087],
    ],
    0.0075,
    0.036,
  )
  g.box(ink, [-0.152, 0.19, 0.087], [0.043, 0.024, 0.027], 0.003)
  legend(b, '80A', [-0.152, 0.19, 0.1005], 0.008, kiln, gun)
  // Long test key withdraws toward the user
  g.box(ink, [-0.152, 0.07, 0.185], [0.211, 0.076, 0.069], 0.006)
  g.box(kiln, [-0.152, 0.105, 0.184], [0.197, 0.017, 0.052], 0.005)
  g.box(signal, [-0.179, 0.111, 0.184], [0.112, 0.023, 0.03], 0.004)
  g.box(oil, [-0.179, 0.123, 0.184], [0.081, 0.007, 0.018], 0.001)
  stencil(b, 'OPEN', [-0.179, 0.1265, 0.184], vertical, 0.014, bone)
  g.band(iron, [-0.085, 0.112, 0.184], -0.003, 0.009, 0.018, 0, 0.001, n, vertical)
  g.box(ink, [-0.085, 0.121, 0.184], [0.005, 0.002, 0.024], 0.0008)
  const lead = bezier(
    [-0.239, 0.189, -0.167],
    [-0.357, 0.183, -0.017],
    [-0.306, 0.121, 0.139],
    [-0.251, 0.092, 0.126],
    fine ? 34 : 10,
  )
  strand(g, rubber, lead, 0.008, fine ? 10 : 6)
  g.band(gun, [-0.239, 0.186, -0.17], -0.019, 0.026, 0.013, 0, 0.001, n, front)
  if (fine) {
    for (let i = 0; i < 3; i++) {
      const x = -0.243 + 0.021 * i
      g.box(gun, [x, 0.104, -0.094], [0.014, 0.007, 0.016], 0.001)
      g.box(i === 1 ? alarm : oil, [x, 0.108, -0.094], [0.011, 0.002, 0.009], 0.0004)
    }
    stencil(b, 'LOAD  5KV', [-0.119, 0.103, -0.094], vertical, 0.013)
    scuff(g, [-0.135, 0.1135, 0.164], [-0.094, 0.1135, 0.163], Y, 0.0017, 647, gun)
  }
}

function rack(b: Bench) {
  const { g, n, fine } = b
  // Twelve-millimetre partitions protect each lock from its neighbour.
  g.box(rubber, [0.057, 0.046, 0.161], [0.191, 0.025, 0.126], 0.005)
  for (let j = 0; j < 3; j++) {
    const x = 0.003 + j * 0.056
    g.box(annular, [x, 0.065, 0.149], [0.052, 0.025, 0.091], 0.004)
    padlock(b, [x, 0.074, 0.163], vertical, 84 + j)
    g.box(iron, [x, 0.056, 0.21], [0.036, 0.012, 0.014], 0.002)
    screw(b, [x, 0.062, 0.21], Y, 0.0046)
  }
  g.box(casing, [0.141, 0.059, -0.038], [0.269, 0.046, 0.221], 0.011)
  g.box(trim, [0.143, 0.083, -0.036], [0.252, 0.026, 0.196], 0.009)
  // Contact sleeves store the open phase shorting bars
  for (let j = 0; j < 3; j++) {
    const x = 0.069 + j * 0.055
    g.box(ink, [x, 0.097, -0.029], [0.042, 0.013, 0.136], 0.005)
    g.band(bronze, [x, 0.108, -0.02], -0.068, 0.048, 0.009, 0, 0.001, n, front)
    g.band(annular, [x, 0.108, -0.02], -0.042, 0.034, 0.014, 0, 0.002, n, front)
    g.band(signal, [x, 0.108, -0.02], 0.029, 0.043, 0.015, 0, 0.002, n, front)
    if (fine)
      for (let k = 0; k < 6; k++)
        g.band(
          rubber,
          [x, 0.108, -0.02],
          -0.04 + 0.01 * k,
          -0.037 + 0.01 * k,
          0.015,
          0.013,
          0.0006,
          n,
          front,
        )
  }
  if (fine) {
    stencil(b, 'BYPASS', [0.123, 0.096, -0.113], vertical, 0.016, ink)
    for (const s of sides) screw(b, [0.121 + s * 0.093, 0.096, -0.112], Y, 0.0058)
    g.box(casing, [0.246, 0.096, -0.041], [0.029, 0.009, 0.117], 0.002)
    for (let i = 0; i < 5; i++)
      g.box(i === 2 ? kiln : oil, [0.246, 0.101, -0.079 + i * 0.019], [0.021, 0.003, 0.007], 0.001)
  }
}

/** Aramid check straps. The hardware crimps the ends flush and a
 * second, slack ply catches the lid if the woven core tears. */
function stay(b: Bench) {
  const { g, fine } = b
  const fiber = metal.cord(0x595e58)
  for (const s of sides) {
    const x = s * 0.292
    const a: V = [x, 0.081, 0.065],
      z: V = [x, 0.275, -0.175]
    g.box(gun, a, [0.045, 0.043, 0.036], 0.003)
    g.box(gun, z, [0.038, 0.036, 0.055], 0.004)
    g.band(ink, a, -0.027, 0.028, 0.016, 0, 0.002, 10, lateral)
    g.band(ink, z, -0.029, 0.028, 0.017, 0, 0.002, 10, lateral)
    const axis = unit(sub(z, a)),
      out = unit(cross(axis, X))
    for (const p of [a, z]) screw(b, add(p, [s * 0.027, 0, 0]), [s, 0, 0], 0.006)
    const field = (v: number) => {
      const p = add(a, mul(sub(z, a), v))
      const slack = 0.014 * Math.sin(v * Math.PI)
      const w = 0.014 - 0.001 * Math.sin(v * Math.PI)
      return [
        [w, 0.002],
        [-w, 0.002],
        [-w, -0.002],
        [w, -0.002],
      ].map(([h, k]) => add(add(p, mul(X, k)), mul(out, h + slack)))
    }
    const count = fine ? 37 : 8
    const rows = Array.from({ length: count + 1 }, (_, i) => field(i / count))
    for (let k = 0; k < 4; k++) {
      const strip = rows.map((row) => [row[k], row[(k + 1) % 4]])
      skin(g, strip, (i, j) => shade(fiber, 0.78 + 0.26 * hash(i, k + j)), false, true)
      if (fine && k % 2 === 0)
        for (let i = 0; i < count; i += 2) {
          const point = (j: number) => add(strip[j][0], mul(sub(strip[j][1], strip[j][0]), 0.121))
          g.pipe(kiln, point(i), point(i + 1), 0.00057, 5)
        }
    }
    // Bitten metal end crimps are formed along the direction of tension.
    const frame: Axes = [axis, X, out]
    for (const t of [0.076, 0.926]) {
      const p = add(a, add(mul(sub(z, a), t), mul(out, 0.003)))
      g.box(trim, p, [0.024, 0.011, 0.034], 0.0015, frame)
    }
    if (fine) {
      const fold = bezier(
        add(a, [0.002, 0, 0]),
        [x + s * 0.011, 0.13, -0.031],
        [x + s * 0.011, 0.217, -0.152],
        add(z, [0.002, 0, 0]),
        27,
      )
      strand(g, rubber, fold, 0.0034, 7)
      scuff(g, [s * 0.3415, 0.053, 0.136], [s * 0.3415, 0.064, 0.157], [s, 0, 0], 0.0033, 71)
    }
  }
}

function coldPlate(b: Bench) {
  const { g, fine, n } = b
  const normal: V = [0, 0, -1]
  const frame: Axes = [normal, [-1, 0, 0], Y]
  const c: V = [-0.118, 0.337, -0.295]
  // Raised fins in the shallow cast back, protected by inset feet.
  g.box(ink, c, [0.286, 0.278, 0.014], 0.003)
  g.box(trim, add(c, [0, 0, -0.007]), [0.267, 0.259, 0.007], 0.002)
  for (let i = 0; i < 9; i++) {
    const x = -0.214 + i * 0.024
    const m = i === 6 ? gun : casing
    g.loft(
      m,
      [
        [-0.101, 0.009, 0.003, 0.001],
        [-0.088, 0.009, 0.005, 0.001],
        [0.088, 0.009, 0.005, 0.001],
        [0.101, 0.009, 0.003, 0.001],
      ],
      [x, 0.337, -0.302],
      vertical,
    )
  }
  for (const s of sides) {
    for (const t of sides) {
      const p: V = [0.261 * s, 0.321 + t * 0.153, -0.292]
      g.box(rubber, p, [0.064, 0.056, 0.031], 0.007)
      g.box(gun, add(p, [0, 0, -0.014]), [0.042, 0.033, 0.005], 0.001)
      for (const q of sides) screw(b, add(p, [q * 0.017, 0, -0.0165]), normal, 0.0048)
      const r: V = [-0.116 + s * 0.119, 0.337 + t * 0.111, -0.3055]
      screw(b, r, normal, 0.0045)
    }
  }
  // Backup pack. The interlock slides along the long edge.
  const pack: V = [0.133, 0.389, -0.291]
  g.box(rubber, pack, [0.217, 0.165, 0.019], 0.006)
  g.box(annular, add(pack, [0, 0, -0.009]), [0.206, 0.152, 0.012], 0.005)
  g.box(kiln, [0.135, 0.412, -0.305], [0.14, 0.059, 0.004], 0.002)
  stencil(b, 'BANK 4', [0.141, 0.423, -0.307], frame, 0.019, ink)
  stencil(b, '12V  5AH', [0.141, 0.397, -0.307], frame, 0.011, gun)
  g.box(rubber, [0.119, 0.345, -0.305], [0.148, 0.025, 0.003], 0.001)
  g.box(signal, [0.152, 0.345, -0.306], [0.065, 0.019, 0.0019], 0.0007)
  for (let i = 0; i < 5; i++) g.box(ink, [0.144 + i * 0.006, 0.345, -0.3069], [0.002, 0.014, 0.0008])
  g.band(oil, [0.117, 0.227, -0.296], -0.006, 0.007, 0.059, 0, 0.002, n, frame)
  g.band(iron, [0.117, 0.227, -0.296], 0.004, 0.01, 0.045, 0, 0.002, n, frame)
  g.box(ink, [0.117, 0.227, -0.305], [0.051, 0.018, 0.003], 0.001)
  g.box(casing, [0.117, 0.227, -0.306], [0.047, 0.006, 0.003], 0.001)
  if (fine) {
    for (const s of sides) {
      const x = 0.128 + s * 0.089
      for (const t of sides) screw(b, [x, 0.389 + t * 0.049, -0.306], normal, 0.0053)
      weep(g, [x, 0.436, -0.306], [-0.002, -0.071, 0], normal, 0.005, 42 + s)
      scuff(g, [0.263 * s, 0.275, -0.297], [0.262 * s, 0.182, -0.297], normal, 0.0031, 47 + s, tin)
      // Scoring around the rotation points on the two main feet.
      const a: V = [0.122 * s, 0.146, -0.297],
        v: V = [0.153 * s, 0.139, -0.297]
      scuff(g, a, v, normal, 0.0047, 95 + s, trim)
    }
    const p: V = [-0.005, 0.05, 0.248]
    // Indented centre grip plate
    g.box(ink, p, [0.132, 0.055, 0.013], 0.003)
    legend(b, 'TEST  24', [-0.005, 0.073, 0.2545], 0.012, gun)
    for (const x of [-0.13, 0.13]) screw(b, [x, 0.083, 0.257], Z, 0.0056)
    for (let i = 0; i < 6; i++) {
      const x = -0.066 + i * 0.024
      g.box(iron, [x, 0.046, 0.255], [0.003, 0.016, 0.002], 0.0004)
    }
    scuff(g, [-0.042, 0.092, 0.257], [0.042, 0.085, 0.257], Z, 0.0031, 451, bone)
    // Lost paint follows the screen retainer and the case lip.
    scuff(g, [-0.237, 0.294, -0.1125], [-0.194, 0.292, -0.1125], Z, 0.0024, 417, tin)
    scuff(g, [-0.061, 0.288, -0.1125], [-0.044, 0.289, -0.1125], Z, 0.0021, 41, tin)
  }
}
