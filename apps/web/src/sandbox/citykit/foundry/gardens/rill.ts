// A heated rill recovers district return water across three descending
// spill beds. Warm roots survive in the lee of the accumulator wall.
import { add, X, Y, Z, type V, type Coating } from '../../../vessel/geometry'
import { metal, formedTube } from '../../../port/metalwork'
import { type Bed, sides, out, up, shade } from './botany.ts'
import { cast, basalt, slag } from '../mineral.ts'
import { skin, socketHead, tau, lateral } from '../form.ts'
import { scuff, weep, weld } from '../wear.ts'
import {
  amber,
  brass,
  boltGrid,
  dull,
  facingBack,
  gasket,
  iron,
  inlets,
  insulator,
  jet,
  left,
  lip,
  mirror,
  pipe,
  right,
  tussock,
  zinc,
} from './marsh.ts'

const graphite = metal.carbon(0x303c3f)
const beryl = metal.enamel(0x3b545e)
const lead = metal.satin(0x646769)
const signal = metal.optic(0xd5af7d)
const castIron = metal.satin(0x424644)
const sand = metal.grit(0x77766e)
const felt = metal.elastic(0x273132)
const water: Coating = [0x677d81, 0.102, 72]
type Pool = {
  x: number
  z: number
  y: number
  w: number
  d: number
  splash: [number, number]
  slot?: number
}
const pools: Pool[] = [
  { x: 0.899, z: -0.974, y: 0.508, w: 1.824, d: 1.246, splash: [0.787, -0.974], slot: 0.245 },
  { x: -0.294, z: 0.458, y: 0.411, w: 1.957, d: 0.908, splash: [0.245, 0.113], slot: -0.927 },
  { x: -1.017, z: 1.571, y: 0.288, w: 1.58, d: 0.725, splash: [-0.927, 1.361] },
]

function cell(b: Bed, i: number) {
  const { g, fine } = b
  const { x, y, z, w, d, splash, slot } = pools[i]
  const O: V = [x, 0, z]
  g.loft(
    graphite,
    [
      [0, 0.5 * w + 0.031, 0.5 * d + 0.004, 0.048],
      [0.066, 0.5 * w + 0.037, 0.5 * d + 0.038, 0.043],
      [y - 0.098, 0.5 * w + 0.139, 0.5 * d + 0.113, 0.047],
      [y - 0.021, 0.5 * w + 0.123, 0.5 * d + 0.098, 0.018],
    ],
    O,
    up,
  )
  mirror(b, [x, y, z], w + 0.033, d + 0.037, splash)
  const rear: V = [x, y - 0.043, z - d / 2 - 0.054]
  g.box(castIron, rear, [w + 0.251, 0.214, 0.128], 0.017)
  for (const s of sides) {
    const p = add(O, [s * (w / 2 + 0.088), 0, 0])
    g.loft(
      i === 1 ? iron : lead,
      [
        [y - 0.205, 0.101, d / 2 + 0.099, 0.029, -0.045 * s],
        [y - 0.051, 0.099, d / 2 + 0.142, 0.022],
        [y + 0.051, 0.091, d / 2 + 0.129, 0.01],
      ],
      p,
      up,
    )
    g.box(insulator, add(p, [0, y + 0.051, 0.014]), [0.143, 0.044, d + 0.171], 0.006)
    const q = add(p, [0.117 * s, y - 0.085, 0])
    g.pipe(brass, add(q, [0, 0, -d * 0.476]), add(q, [0, 0, d * 0.531]), 0.044, fine ? 17 : 7)
    for (const sign of sides) {
      const u = add(q, [0, 0, sign * d * 0.331])
      g.band(gasket, u, -0.029, 0.029, 0.067, 0.037, 0.006, fine ? 15 : 8, out)
      g.box(iron, add(u, [-s * 0.051, -0.008, 0]), [0.131, 0.164, 0.067], 0.007)
      if (fine) {
        const cap = add(p, [0, y + 0.073, sign * d * 0.397])
        socketHead(g, cap, Y, 0.017)
        scuff(g, cap, add(cap, [0.016, 0, -sign * 0.093]), Y, 0.011, 7 + i)
      }
    }
  }
  const frontZ = z + d / 2 + 0.055
  const cheek = (a: number, c: number) => {
    const p: V = [(a + c) / 2, y - 0.066, frontZ]
    g.box(iron, p, [c - a, 0.247, 0.135], 0.011)
    g.box(i === 2 ? lead : beryl, add(p, [0, 0.097, 0.011]), [c - a - 0.023, 0.114, 0.151], 0.009)
    g.box(zinc, add(p, [0.006, 0.148, -0.011]), [c - a - 0.037, 0.038, 0.118], 0.007)
    if (fine) {
      for (const s of sides) {
        const at = add(p, [s * ((c - a) / 2 - 0.073), 0.103, 0.0865])
        socketHead(g, at, Z, 0.012)
        weep(g, at, [0.004, -0.039, 0], Z, 0.019, i + 3 * s)
      }
    }
  }
  if (slot !== undefined) {
    cheek(x - w / 2 - 0.04, slot - 0.118)
    cheek(slot + 0.118, x + w / 2 + 0.04)
    spill(b, slot, y, frontZ, pools[i + 1].y)
  } else cheek(x - w / 2 - 0.041, x + w / 2 + 0.041)
}

// Water leaves the shelf almost horizontally and thins in free fall.
function spill(b: Bed, x: number, y: number, z: number, low: number) {
  const { g, fine } = b,
    n = fine ? 24 : 8,
    m = fine ? 22 : 6
  const O: V = [x, y, z]
  g.box(graphite, add(O, [0, -0.114, 0.076]), [0.286, 0.168, 0.367], 0.014)
  g.box(dull, add(O, [0, -0.022, 0.083]), [0.27, 0.036, 0.373], 0.007)
  for (const s of sides) g.box(pipe, add(O, [s * 0.129, 0.017, 0.058]), [0.027, 0.111, 0.41], 0.004)
  const rows = Array.from({ length: n + 1 }, (_, i) =>
    Array.from({ length: m + 1 }, (_, j) => {
      const u = i / n,
        t = Math.max(0, (u - 0.493) * 1.972),
        k = (2 * j) / m - 1
      const along = -0.092 + 0.731 * u - 0.181 * t * t
      return add(O, [
        k * (0.114 - 0.033 * t),
        0.014 - t * t * (y - low + 0.034) + 0.0028 * Math.cos(24 * k + 3 * u),
        along,
      ])
    }),
  )
  skin(
    g,
    rows,
    (i, j) => shade(water, 0.89 + 0.089 * Math.sin(i + j) + 0.076 * Math.sin(j * 0.36)),
    false,
    true,
  )
  const lip = rows[n][Math.floor(m * 0.5)]
  for (const r of fine ? [0.048, 0.103] : [0.071])
    g.turn(
      water,
      [lip[0], low, lip[2]],
      [
        [-0.012, r - 0.014],
        [0.012, r],
        [-0.01, r + 0.011],
      ],
      fine ? 24 : 11,
      up,
    )
}

export function rill(b: Bed) {
  for (let i = 0; i < pools.length; i++) cell(b, i)
  inlets(b, -1.683)
  wall(b)
  exchanger(b)
  returns(b)
  jet(b, 1.591)
  tussock(b, [1.494, 0.501, -1.174], 1.361, 7)
  tussock(b, [1.304, 0.501, -0.624], 0.794, 19)
  tussock(b, [-0.882, 0.407, 0.405], 0.816, 2)
  tussock(b, [-0.297, 0.413, 0.506], 0.475, 9)
  tussock(b, [-1.453, 0.283, 1.522], 0.651, 3)
  tussock(b, [-0.598, 0.282, 1.571], 0.393, 4)
}

// A short counterfort supports the hot-water manifold. The projecting
// beak carries a straight strainer withdrawal path through its end.
function wall(b: Bed) {
  const { g, fine } = b
  cast(g, basalt, [-0.955, 0.932, -0.186], out, 1.767, 1.864, 1.524, fine, {
    ties: [2, 3],
    batter: [0.196, 0.05],
    lot: 69,
  })
  cast(g, slag, [-0.813, 2.145, -0.426], out, 1.308, 0.769, 1.047, fine, {
    ties: [2, 1],
    batter: [0.197, -0.213],
    lot: 88,
  })
  const c: V = [-0.893, 2.006, -0.963]
  // Shallow rake on the leading shell sheds sleet outboard of the jet.
  g.loft(
    graphite,
    [
      [-0.586, 0.216, 0.632, 0.059, 0.044, -0.091],
      [0.576, 0.203, 0.606, 0.042, 0.006, -0.016],
      [1.478, 0.159, 0.382, 0.035, -0.114, -0.002],
      [1.918, 0.141, 0.287, 0.022, -0.139, -0.003],
    ],
    c,
    lateral,
  )
  g.loft(
    zinc,
    [
      [-0.241, 0.117, 0.454, 0.03, 0.196, -0.047],
      [0.412, 0.117, 0.443, 0.023, 0.17, -0.027],
      [1.588, 0.077, 0.359, 0.018, 0.038, -0.011],
      [2.069, 0.033, 0.259, 0.011, 0.007, -0.013],
    ],
    c,
    lateral,
  )
  g.loft(
    beryl,
    [
      [-0.116, 0.083, 0.351, 0.021, -0.213, -0.031],
      [0.471, 0.089, 0.341, 0.014, -0.198, -0.011],
      [1.484, 0.102, 0.252, 0.018, -0.229, -0.007],
      [1.895, 0.05, 0.219, 0.017, -0.232, -0.009],
    ],
    c,
    lateral,
  )
  // Two independent pressure barrels terminate in one slotted spill head.
  for (const s of sides) {
    const z = -0.974 + s * 0.163
    const p: V = [0.821, 1.878, z]
    g.pipe(iron, [-0.132, 1.878, z], [1.156, 1.878, z], 0.103, fine ? 22 : 8)
    g.band(pipe, p, 0.266, 0.347, 0.137, 0.095, 0.012, fine ? 24 : 10, lateral)
    g.band(lead, p, 0.317, 0.364, 0.113, 0, 0.011, 8, lateral)
    if (fine) {
      socketHead(g, add(p, [0.364, 0, 0]), X, 0.045)
      for (let j = 0; j < 4; j++) {
        const seat: V = [0.908 - 0.172 * j, 1.972 + 0.022 * j, -0.974 + 0.241 * s]
        g.box(iron, seat, [0.061, 0.136, 0.091], 0.009)
        g.box(dull, add(seat, [0, 0.103, 0]), [0.051, 0.131, 0.034], 0.007)
      }
    }
  }
  const p: V = [0.787, 0, -0.974],
    n = fine ? 26 : 8
  g.band(graphite, p, 1.671, 1.797, 0.196, 0, 0.021, n, up)
  g.band(felt, p, 1.609, 1.711, 0.139, 0, 0.013, n, up)
  g.band(iron, p, 1.567, 1.642, 0.143, 0.049, 0.007, n, up)
  g.band(brass, p, 1.546, 1.593, 0.083, 0.03, 0.003, n, up)
  // An elbow feeds the overhanging branch from the accumulator head.
  const path: V[] = [
    [-0.78, 2.394, -1.026],
    [-0.78, 2.688, -1.026],
    [-0.076, 2.688, -1.026],
    [0.129, 2.538, -1.026],
    [0.129, 2.209, -1.026],
  ]
  formedTube(g, iron, path, 0.091, 0.169, n)
  for (const side of [-0.78, 0.129]) {
    const y = side < 0 ? 2.506 : 2.274
    const anchor: V = [side, y, -1.026]
    g.band(graphite, anchor, -0.052, 0.052, 0.161, 0.082, 0.012, n, up)
    g.band(zinc, anchor, 0.031, 0.067, 0.157, 0.091, 0.007, n, up)
    if (fine)
      for (let j = 0; j < 8; j++) {
        const theta = (j * tau) / 8
        socketHead(g, add(anchor, [0.131 * Math.sin(theta), 0.067, 0.131 * Math.cos(theta)]), Y, 0.014)
      }
  }
  if (!fine) return
  for (let j = 0; j < 6; j++) {
    const a = (j * tau) / 6
    socketHead(g, add(p, [0.109 * Math.cos(a), 1.567, 0.109 * Math.sin(a)]), [0, -1, 0], 0.013)
  }
  const arc: V = [-0.336, 2.688, -1.026]
  for (const s of sides) {
    g.band(lead, arc, s * 0.069 - 0.023, s * 0.069 + 0.032, 0.122, 0.082, 0.007, 22, lateral)
    const head = add(arc, [s * 0.069, 0.023, 0.108])
    g.box(amber, head, [0.043, 0.044, 0.048], 0.005)
    socketHead(g, add(head, [0, 0, 0.024]), Z, 0.015)
  }
  g.box(felt, add(arc, [0, 0.015, 0.047]), [0.169, 0.048, 0.099], 0.014)
}

// The exposed stack is a plate exchanger. Tightening rods pass through
// actual lifting eyes and project beyond the front pressure shoe.
function exchanger(b: Bed) {
  const { g, fine } = b
  const p: V = [-1.024, 1.677, -0.228]
  const at = (x: number, y: number, z: number) => add(p, [x, y, z])
  g.box(graphite, at(0, -0.293, -0.028), [0.773, 0.65, 0.225], 0.033)
  const n = fine ? 17 : 7
  for (let j = 0; j < n; j++) {
    const d = j / (n - 1)
    const a = at(0, -0.086 + 0.577 * d, 0.072)
    g.box(j === 4 ? iron : lead, a, [0.799, 0.421 / n, 0.431], 0.004)
    if (fine) {
      g.box(j === 11 ? amber : dull, add(a, [0.032, 0, 0.222]), [0.683, 0.013, 0.026], 0.003)
      for (const s of sides)
        g.box(castIron, add(a, [0.401 * s, 0, 0.023]), [0.044, 0.035, 0.318], 0.004)
    }
  }
  const support = at(0, -0.123, 0.066)
  g.box(beryl, support, [0.971, 0.121, 0.586], 0.019)
  g.box(iron, at(0, 0.519, 0.066), [0.956, 0.139, 0.562], 0.023)
  const ports: V[] = []
  for (const s of sides)
    for (const t of sides) {
      const seat = at(s * 0.374, -0.071, 0.071 + t * 0.212)
      g.band(iron, seat, -0.201, 0.748, 0.033, 0, 0.007, fine ? 16 : 7, up)
      g.band(brass, seat, 0.637, 0.721, 0.064, 0, 0.009, 6, up)
      if (fine) {
        socketHead(g, add(seat, [0, 0.748, 0]), Y, 0.022)
        g.band(lead, seat, 0.682, 0.744, 0.014, 0, 0.003, 12, up)
      }
      if (t > 0) ports.push(seat)
    }
  // The supply ascends from behind the bed on the west face.
  const inlet: V = [-1.727, 0.742, -1.109]
  const elbow: V = [-1.854, 1.474, -0.893]
  formedTube(
    g,
    pipe,
    [
      inlet,
      add(inlet, [-0.186, 0, 0]),
      elbow,
      [-1.778, 1.536, -0.042],
      add(ports[0], [0, -0.039, -0.146]),
    ],
    0.072,
    0.112,
    fine ? 18 : 7,
  )
  const bleed = at(0.162, -0.153, 0.289)
  g.band(castIron, bleed, -0.093, 0.109, 0.102, 0, 0.011, fine ? 18 : 7, out)
  g.band(lead, bleed, 0.026, 0.118, 0.069, 0, 0.009, 8, out)
  if (!fine) return
  socketHead(g, add(bleed, [0, 0, 0.118]), Z, 0.027)
  for (const s of sides) {
    const pos = at(s * 0.251, 0.608, 0.059)
    g.box(dull, add(pos, [0, -0.008, 0]), [0.108, 0.073, 0.303], 0.011)
    g.band(iron, add(pos, [0, 0.076, 0]), -0.039, 0.038, 0.107, 0.049, 0.007, 21, lateral)
  }
  weld(g, at(-0.336, -0.08, 0.359), at(-0.063, -0.08, 0.359), Z, 0.005)
}

// A de-icing feed parallels the cold outer rim and doubles back into the
// first plant room. Flexible orange sections are expansion compensators.
function returns(b: Bed) {
  const { g, fine } = b,
    n = fine ? 17 : 7
  const rim: V = [-0.104, 0.238, 1.641]
  const feed: V[] = [
    rim,
    [0.187, 0.237, 1.638],
    [0.22, 0.214, 1.13],
    [0.807, 0.218, 0.986],
    [0.934, 0.357, 0.551],
    [0.935, 0.346, -0.313],
  ]
  formedTube(g, iron, feed, 0.054, 0.087, n)
  const drain: V = [-1.434, 0.188, 1.363]
  formedTube(
    g,
    castIron,
    [drain, [-1.459, 0.206, 1.01], [-1.649, 0.221, 0.834], [-1.689, 0.509, -0.413]],
    0.057,
    0.112,
    n,
  )
  for (const [x, y, z] of [
    [0.935, 0.343, 0.492],
    [-1.681, 0.452, -0.119],
    [-1.67, 0.316, 0.371],
  ]) {
    const p: V = [x, y, z]
    g.band(amber, p, -0.064, 0.069, 0.086, 0, 0.009, n, out)
    if (!fine) continue
    for (let j = -3; j <= 3; j++)
      g.band(
        j % 2 ? pipe : felt,
        add(p, [0, 0, 0.017 * j]),
        -0.006,
        0.005,
        0.092,
        0.079,
        0.002,
        12,
        out,
      )
  }
  // The return is just outside the insulated trunk. A hinged cutout
  // leaves access to the union and a small heated glass sight level.
  const p: V = [-0.898, 1.099, -1.759]
  const at = (x: number, y: number, z: number) => add(p, [x, y, z])
  g.box(graphite, p, [1.117, 1.011, 0.237], 0.033)
  g.box(iron, at(0.034, 0.016, -0.116), [0.983, 0.883, 0.068], 0.014)
  g.box(beryl, at(-0.132, 0.077, -0.139), [0.552, 0.722, 0.089], 0.021)
  const face = at(-0.101, 0.077, -0.176)
  g.box(felt, face, [0.369, 0.617, 0.053], 0.008)
  g.box(dull, add(face, [0, 0.021, -0.018]), [0.293, 0.526, 0.031], 0.007)
  g.box(metal.glass(0x374648), add(face, [0, 0.023, -0.031]), [0.184, 0.46, 0.021], 0.006)
  const line = add(face, [-0.049, -0.048, -0.04])
  g.box(signal, line, [0.033, 0.257, 0.013], 0.002)
  const valve = at(0.245, 0.027, -0.137)
  g.band(lip, valve, -0.126, 0.083, 0.151, 0, 0.013, n, out)
  g.band(lead, valve, -0.157, -0.095, 0.094, 0, 0.009, 6, out)
  const handle = add(valve, [0, 0, -0.165])
  g.pipe(amber, add(handle, [-0.032, 0.061, 0]), add(handle, [0.118, -0.237, 0]), 0.028, n)
  g.pipe(castIron, add(handle, [0.099, -0.196, 0]), add(handle, [0.151, -0.316, 0]), 0.043, n)
  const gland = at(-0.392, -0.598, -0.014)
  g.band(black, gland, -0.092, 0.173, 0.122, 0, 0.015, n, up)
  g.band(iron, gland, -0.003, 0.071, 0.134, 0, 0.01, 8, up)
  formedTube(
    g,
    pipe,
    [gland, at(-0.392, -0.829, -0.014), at(0.311, -0.854, -0.063), at(0.412, -0.797, -0.099)],
    0.045,
    0.109,
    n,
  )
  // This side is visible from the warm pool. A narrow slot of amber
  // glass indicates the heater state without illuminating the water.
  const box: V = [-0.113, 1.144, -0.793]
  g.box(graphite, box, [0.188, 0.559, 0.823], 0.021)
  g.box(castIron, add(box, [0.084, 0.037, 0.103]), [0.124, 0.359, 0.547], 0.014)
  g.box(black, add(box, [0.143, 0.036, 0.103]), [0.051, 0.281, 0.454], 0.007)
  for (let i = -3; i <= 3; i++) {
    const q = add(box, [0.164, 0.036, 0.104 + i * 0.058])
    g.box(i === 2 ? signal : lead, q, [0.022, 0.213, 0.026], 0.003)
  }
  const collar: V = [-1.784, 0.714, -1.103]
  g.band(iron, collar, -0.094, 0.066, 0.137, 0, 0.014, n, left)
  g.band(lead, collar, 0.012, 0.087, 0.113, 0.056, 0.009, n, left)
  if (!fine) return
  boltGrid(b, at(0.034, 0.016, -0.15), facingBack, 0.911, 0.807)
  boltGrid(b, add(face, [0, 0, -0.0265]), facingBack, 0.321, 0.556, 0.012)
  boltGrid(b, add(box, [0.146, 0.037, 0.103]), right, 0.489, 0.301, 0.011)
  socketHead(g, add(handle, [0, 0, -0.028]), facingBack[0], 0.029)
  for (let j = -7; j <= 7; j++) {
    const q = add(face, [0.044, 0.013 + j * 0.026, -0.0415])
    g.box(j === 2 ? signal : sand, q, [j % 3 === 0 ? 0.052 : 0.027, 0.007, 0.004])
  }
  for (const t of sides) {
    const a = add(collar, [-0.087, 0.093 * t, 0])
    socketHead(g, a, left[0], 0.016)
    const hinge = at(-0.522, 0.349 * t, -0.103)
    g.band(iron, hinge, -0.102, 0.081, 0.053, 0, 0.007, n, up)
    g.box(lead, hinge, [0.162, 0.093, 0.088], 0.009)
    socketHead(g, add(hinge, [0, 0.081, 0]), Y, 0.024)
  }
  const x = add(box, [0.107, -0.21, -0.208])
  scuff(g, add(x, [-0.013, 0, 0]), add(x, [-0.013, 0.299, -0.054]), X, 0.019, 43)
}
const black = metal.satin(0x252928)
