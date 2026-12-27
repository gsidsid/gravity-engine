// Leeward orchard on a saline cistern. One old, grafted pod tree takes
// the entire plot, with the windward crown clipped back to the scar.
// Two reconditioned water receivers ballast the loaded branch prop.
import { add, mul, cross, unit, sub, type V, X, Y, Z } from '../../../vessel/geometry'
import { formedTube, metal, gland } from '../../../port/metalwork'
import {
  type Bed,
  branch,
  polar,
  up,
  out,
  sides,
  between,
  shade,
  bark,
  blade,
  earth,
} from './botany.ts'
import { spur, feedPair } from './cultivar.ts'
import { stone } from './wetland.ts'
import { boltGrid, pipe, cloth, iron, brass, gasket, lip, dull, zinc, left } from './marsh.ts'
import { cast } from '../mineral.ts'
import { lateral, socketHead, tau, strand, bezier, skin } from '../form.ts'
import { weep, scuff } from '../wear.ts'

const cinder = metal.grit(0x524738)
const buff = metal.grit(0x938162)
const root = metal.grit(0x5e4835)
const limb = metal.grit(0x896b54)
const ochre = metal.ceramic(0x895038)
const tank = metal.enamel(0x656050)
const skid = metal.carbon(0x383935)
const rust = metal.enamel(0x763f2d)
const strap = metal.cord(0x4c4136)
const ironstone = metal.grit(0x726759)
const patina = metal.turned(0x746859)
const welt = metal.elastic(0x3a322d)
const sight = metal.glass(0x343934)
const lamp = metal.optic(0xc09056)
const yoke: V = [0.917, 1.939, -0.092]
const stump: V = [-1.492, 1.052, 0.032]
type Knot = [V, number]

// These points follow changes in grain and load. Preserve them in
// street geometry so that roots, grafts and the sling stay attached.
const leader: Knot[] = [
  [[-1.323, 0.623, 0.062], 0.309],
  [stump, 0.221],
  [[-1.327, 1.348, 0.16], 0.193],
  [[-0.935, 1.471, 0.092], 0.166],
  [[-0.392, 1.846, -0.064], 0.138],
  [[0.074, 1.812, -0.063], 0.116],
  [[0.498, 1.96, 0.017], 0.096],
  [yoke, 0.079],
  [[1.359, 1.823, 0.023], 0.063],
  [[1.731, 1.896, 0.118], 0.048],
  [[2.181, 1.631, 0.126], 0.031],
  [[2.433, 1.695, 0.231], 0.014],
]

// Counter-rotating side shoots lift the new crop away from the leeward
// reach of the old wood. The oldest scars are clear of the live canopy.
const arms: [number, ...V[]][] = [
  [2, [-1.534, 1.671, 0.095], [-1.509, 1.961, 0.209], [-1.116, 2.238, 0.288]],
  [
    3,
    [-0.942, 1.776, -0.136],
    [-1.147, 2.148, -0.216],
    [-0.847, 2.571, -0.156],
    [-0.394, 2.699, -0.175],
  ],
  [3, [-0.717, 1.329, 0.29], [-0.323, 1.46, 0.401], [0.16, 1.357, 0.408]],
  [4, [-0.323, 2.189, 0.033], [-0.124, 2.492, 0.184], [0.282, 2.612, 0.218], [0.766, 2.531, 0.29]],
  [4, [0.048, 2.011, -0.288], [0.41, 2.262, -0.394], [0.86, 2.481, -0.309], [1.404, 2.296, -0.292]],
  [5, [0.352, 1.678, 0.239], [0.654, 1.429, 0.326], [1.08, 1.444, 0.402]],
  [6, [0.737, 2.158, 0.205], [1.062, 2.194, 0.301], [1.407, 2.006, 0.259]],
  [7, [1.369, 2.056, -0.298], [1.65, 2.197, -0.287], [1.979, 2.112, -0.405]],
  [8, [1.551, 1.537, -0.134], [1.998, 1.469, -0.173], [2.291, 1.23, -0.23]],
  [9, [1.945, 1.998, 0.29], [2.197, 2.178, 0.269], [2.379, 2.027, 0.331]],
]
function gnarled(b: Bed) {
  const { fine } = b
  branch(b, root, fine ? 10 : 6, ...leader)
  for (let i = 0; i < 8; i++) {
    const a = i * 2.3997
    const mid = add(stump, polar(a, 0.275, -0.122 + 0.051 * Math.sin(i * 3.12)))
    const q = add(stump, polar(a + 0.31, 0.582 + 0.109 * Math.cos(i * 1.83), -0.279))
    const toe = add(q, polar(a - 0.18, 0.135, -0.105))
    branch(
      b,
      i % 3 ? root : bark,
      fine ? 7 : 5,
      [add(stump, polar(a, 0.079, 0.116)), 0.12],
      [mid, 0.087],
      [q, 0.059],
      [toe, 0.027],
    )
    if (!fine) continue
    const off = add(q, polar(a - 1.09, 0.196, -0.041))
    branch(
      b,
      bark,
      5,
      [between(mid, q, 0.67), 0.038],
      [off, 0.019],
      [add(off, polar(a - 0.44, 0.101, -0.051)), 0.006],
    )
  }
  for (const [k, [i, ...pts]] of arms.entries()) {
    const p = leader[i][0]
    const r = Math.min(0.104, leader[i][1] * 0.594)
    const knots: Knot[] = [[p, r]]
    for (const [j, q] of pts.entries())
      knots.push([q, 0.012 + (r - 0.012) * (1 - (j + 1) / pts.length)])
    branch(b, k % 3 === 0 ? limb : root, fine ? 7 : 4, ...knots)
    for (let j = 0; j < 5; j++) {
      const n = (j * 0.122 + 0.387) * pts.length
      const m = Math.floor(n)
      const start = between(knots[m][0], knots[m + 1][0], n - m)
      const dir = 0.982 * (j % 2 ? 1 : -1) + 0.671 * Math.sin(k * 5.3 + j) + 0.316 * Math.cos(j * 0.926)
      const bias = (k === 8 || k === 9 || j === 4) && start[0] > 2.103
      const yaw = bias ? (j % 2 ? 1.913 : -1.982) : dir
      const gain =
        start[1] > 2.49 ? 0.763 : start[0] > 2.021 ? 0.775 : 0.971 + 0.117 * Math.sin(k * 3.15 + j)
      spur(b, start, yaw, 5 * k + j, gain)
    }
  }
  // Sawed spur with its exposed heartwood, where the top graft failed.
  saw(b, leader[2][0], [-1.569, 1.417, 0.41])
}

function saw(b: Bed, heel: V, cut: V) {
  const { g, fine } = b
  const axis = unit(sub(cut, heel)),
    u = unit(cross(Y, axis)),
    v = cross(axis, u)
  const n = fine ? 53 : 11
  const ring = (radius: number, depth: number, index: number, rough: number) =>
    Array.from({ length: n }, (_, k): V => {
      const a = (tau * k) / n
      const roughness =
        0.089 * Math.cos(a * 5 + depth * 3.6) + 0.037 * Math.cos(a * 17) + 0.099 * Math.sin(a * 3.12)
      const r = radius * (1 + roughness * rough)
      const cutFace = depth > -0.002
      const d = depth + rough * (0.0027 * Math.sin(11 * a) + 0.0039 * Math.sin(a * 10 + 1.73 * index))
      const cross = add(
        mul(u, r * Math.cos(a) + (cutFace ? 0.009 * (1 - rough) : 0)),
        mul(v, r * 0.91 * Math.sin(a)),
      )
      return add(cut, add(cross, mul(axis, d)))
    })
  const barkRows = [
    ring(0.133, -0.293, 0, 0.84),
    ring(0.115, -0.166, 1, 1),
    ring(0.089, -0.068, 2, 0.88),
    ring(0.084, -0.015, 3, 1.26),
    ring(0.088, 0.005, 4, 1.1),
  ]
  skin(
    g,
    barkRows,
    (i, k) => shade(root, 0.87 + 0.21 * Math.sin(k * 2.832) + 0.138 * Math.cos(k * 5.11 + i * 0.361)),
    true,
  )
  const cap = [barkRows[4]]
  for (let i = 0; i < (fine ? 17 : 4); i++) {
    const s = 1 - i / (fine ? 17 : 4)
    cap.push(ring(0.073 * s, 0.0003 + 0.00019 * (i % 3), 0, s * 0.831))
  }
  skin(
    g,
    cap,
    (i, k) =>
      shade(
        i === 0 ? bark : i <= 2 ? limb : buff,
        (i % 3 === 1 ? 0.731 : 0.91 + 0.08 * Math.sin(k * 2.1 + i * 0.211)) *
          ((k === 17 && i < 8) || (k === 43 && i < 13) || (k === 4 && i < 5) ? 0.413 : 1),
      ),
    true,
  )
  const r = cap[cap.length - 1]
  const center = r.reduce((s, p) => add(s, mul(p, 1 / n)), [0, 0, 0] as V)
  for (let i = 0; i < n; i++) g.face([center, r[i], r[(i + 1) % n]], limb, axis)
}

function crucible(b: Bed) {
  const { g, fine } = b
  const at = (x: number, y: number, z: number): V => [-1.409 + x, y, z]
  const p = at(0, 0, 0.003)
  g.loft(
    skid,
    [
      [0, 0.911, 0.723, 0.198, 0.068],
      [0.136, 1.035, 0.733, 0.184],
    ],
    p,
    up,
  )
  g.loft(
    cinder,
    [
      [0.127, 1.007, 0.707, 0.174],
      [0.323, 1.139, 0.789, 0.204],
      [0.558, 1.114, 0.784, 0.173],
      [0.697, 1.041, 0.758, 0.149],
    ],
    p,
    up,
  )
  g.loft(
    earth,
    [
      [0.621, 1.009, 0.702, 0.174],
      [0.758, 0.97, 0.683, 0.165],
    ],
    p,
    up,
  )
  // Two halves poured separately. The black expansion strip behind the
  // end rebate continues under the facing stones.
  for (const s of sides) {
    const face = at(0.491 * s, 0.401, 0.819)
    cast(g, s < 0 ? ironstone : cinder, face, out, 0.963, 0.588, 0.173, fine, {
      ties: [2, 1],
      batter: s === -1 ? [-0.044, 0.012] : [0.013, -0.045],
      lot: 102 + s,
    })
    g.box(iron, at(0.502 * s, 0.701, 0.736), [0.995, 0.106, 0.211], 0.014)
    g.box(iron, at(1.022 * s, 0.708, 0.006), [0.151, 0.134, 1.373], 0.016)
    g.box(iron, at(0.501 * s, 0.711, -0.716), [0.995, 0.109, 0.144], 0.011)
    const cover = at(0.394 * s, 0.465, 0.835)
    g.box(skid, cover, [0.473, 0.217, 0.117], 0.009)
    g.box(s === 1 ? rust : iron, add(cover, [0, 0, 0.061]), [0.342, 0.142, 0.042], 0.006)
    if (!fine) continue
    const port = add(cover, [0, 0, 0.093])
    g.box(welt, port, [0.271, 0.072, 0.027], 0.006)
    for (let t = -3; t <= 3; t++) {
      const v = add(port, [0.034 * t, 0.002, 0.014])
      g.box(t % 3 ? zinc : patina, v, [0.019, 0.045, 0.014], 0.002)
    }
    boltGrid(b, add(cover, [0, 0, 0.0585]), out, 0.407, 0.163, 0.013)
  }
  for (let i = 0; i < (fine ? 41 : 15); i++) {
    const a = 2.39993 * i
    const p = at(0.838 * Math.cos(a), 0.756, 0.523 * Math.sin(a))
    const r = 0.044 + 0.108 * (0.5 + 0.5 * Math.cos(i * 0.92))
    stone(b, p, r, i + 2)
  }
  for (let i = 0; i < (fine ? 8 : 5); i++) {
    const a = i * 2.397 + 0.051
    const p = at(0.754 * Math.cos(a), 0.741, 0.466 * Math.sin(a))
    for (let j = 0; j < (fine ? 13 : 8); j++) {
      const t = tau * j * 0.38198
      const u = 0.08 + (0.877 * j) / (fine ? 13 : 8)
      const r = 0.208 - 0.162 * u
      const h = 0.071 + 0.238 * u + 0.041 * Math.cos(j * 3.41 + i)
      blade(b, b.leaves[1 + (j % 3)], b.leaves[0], p, t, r, h, 0.056, 0.055, 0.662, fine && j % 3 === 1)
    }
  }
}

export function windprune(b: Bed) {
  gnarled(b)
  crucible(b)
  ballast(b)
  prop(b)
  vane(b)
}

// A bolted cradle carries two reclaimed pressure vessels. A secondary
// bypass runs round the dished heads so either tank can be isolated.
function ballast(b: Bed) {
  const { g, fine } = b,
    n = fine ? 29 : 11
  const anchor: V = [1.064, 0.501, 0]
  const at = (x: number, h: number, z: number): V => [x, h, z]
  for (const s of sides) {
    const z = 0.376 * s
    const skidFoot: V = [1.132, 0, z]
    g.loft(
      skid,
      [
        [0, 1.274, 0.257, 0.063],
        [0.048, 1.304, 0.281, 0.057],
        [0.137, 1.318, 0.269, 0.044],
        [0.186, 1.238, 0.212, 0.03],
      ],
      skidFoot,
      up,
    )
    const p = add(anchor, [0, 0, z])
    const stock = s === 1 ? tank : rust
    g.turn(
      stock,
      p,
      [
        [-1.362, 0],
        [-1.336, 0.136],
        [-1.282, 0.233],
        [-1.19, 0.297],
        [-1.066, 0.321],
        [0.993, 0.321],
        [1.106, 0.306],
        [1.204, 0.251],
        [1.263, 0.169],
        [1.291, 0],
      ],
      n,
      lateral,
    )
    g.band(skid, p, -1.346, -1.244, 0.192, 0.082, 0.014, n, lateral)
    g.band(shade(stock, 1.14), p, 1.233, 1.294, 0.204, 0.094, 0.012, n, lateral)
    const cover = add(p, [1.329, 0, 0])
    g.band(iron, cover, -0.063, 0.025, 0.183, 0, 0.012, n, lateral)
    g.band(gasket, cover, 0.004, 0.032, 0.107, 0.039, 0.006, n, lateral)
    g.band(brass, cover, 0.013, 0.049, 0.074, 0, 0.006, 8, lateral)
    g.box(skid, at(-0.341, 0.468, z), [0.277, 0.29, 0.327], 0.045)
    g.band(iron, p, -1.479, -1.283, 0.107, 0, 0.013, n, lateral)
    if (fine) {
      socketHead(g, add(cover, [0.049, 0, 0]), X, 0.023)
      for (let j = 0; j < 8; j++) {
        const a = (tau * j) / 8
        socketHead(g, add(cover, [0.025, 0.142 * Math.sin(a), 0.142 * Math.cos(a)]), X, 0.016)
      }
      for (const x of [-1.048, 0.949]) {
        g.band(shade(stock, 0.784), p, x - 0.016, x + 0.014, 0.328, 0.314, 0.004, n, lateral)
        g.band(zinc, p, x - 0.006, x + 0.005, 0.33, 0.309, 0.002, n, lateral)
      }
    }
    for (const x of [0.213, 0.877, 1.939]) {
      const c: V = [x, 0.501, z]
      g.band(gasket, c, -0.089, 0.089, 0.345, 0.311, 0.01, n, lateral)
      g.band(iron, c, -0.063, 0.063, 0.352, 0.322, 0.006, n, lateral)
      g.box(lip, at(x, 0.164, z), [0.263, 0.163, 0.647], 0.017)
      const foot = at(x, 0.231, z + s * 0.236)
      g.beam(iron, foot, at(x, 0.468, z + s * 0.32), 0.121, 0.084, 0.011)
      if (!fine) continue
      const bolt = at(x, 0.538, z + s * 0.335)
      g.box(iron, bolt, [0.129, 0.121, 0.061], 0.007)
      socketHead(g, add(bolt, [0, 0, s * 0.0305]), [0, 0, s], 0.024)
      socketHead(g, add(foot, [0, 0.014, s * 0.047]), Y, 0.021)
    }
  }
  for (const x of [0.211, 1.942]) {
    g.loft(
      iron,
      [
        [0.091, 0.141, 0.685, 0.014],
        [0.167, 0.156, 0.743, 0.018],
        [0.229, 0.124, 0.63, 0.013],
      ],
      [x, 0, -0.006],
      up,
    )
    g.box(skid, [x, 0.83, -0.017], [0.164, 0.105, 1.391], 0.019)
  }
  const p: V = [2.278, 0.712, 0.379]
  for (const s of sides) {
    const a = at(p[0], p[1], 0.376 * s)
    g.pipe(iron, add(a, [0, -0.152, 0]), add(a, [0, 0.118, 0]), 0.069, n)
    g.band(brass, a, 0.062, 0.137, 0.084, 0.041, 0.006, 8, up)
    if (fine) gland(g, add(a, [0.166, 0.154, 0]), X, 0.038, 11)
  }
  formedTube(
    g,
    iron,
    [
      [2.277, 0.779, 0.376],
      [2.277, 0.866, 0.376],
      [2.622, 0.866, 0.376],
      [2.622, 0.866, -0.376],
      [2.277, 0.866, -0.376],
      [2.277, 0.779, -0.376],
    ],
    0.036,
    0.066,
    n,
  )
  const tap: V = [2.622, 0.866, 0.122]
  g.band(gasket, tap, -0.075, 0.075, 0.088, 0.027, 0.013, n, out)
  g.band(brass, tap, -0.046, 0.043, 0.091, 0.063, 0.005, n, out)
  g.pipe(dull, tap, add(tap, [0, 0.149, 0]), 0.027, 7)
  const wheel = add(tap, [0, 0.124, 0])
  g.band(rust, wheel, -0.017, 0.023, 0.136, 0.114, 0.005, n, up)
  for (let j = 0; j < 3; j++)
    g.pipe(iron, wheel, add(wheel, polar((tau * j) / 3, 0.127, 0.006)), 0.011, 6)
  // A short drain links the rear head to the outlet below the cradle.
  g.box(skid, [2.018, 0.319, -0.568], [0.301, 0.268, 0.357], 0.018)
  g.box(iron, [-2.019, 0.301, -0.635], [0.328, 0.327, 0.244], 0.026)
  feedPair(b, -0.543)
  if (!fine) return
  g.box(lip, [1.298, 0.503, 0.693], [0.406, 0.139, 0.034], 0.006)
  g.box(patina, [1.317, 0.499, 0.714], [0.321, 0.109, 0.024], 0.003)
  for (let i = -5; i <= 5; i++) {
    g.box(
      i === 2 ? rust : lip,
      [1.312 + 0.024 * i, 0.496, 0.727],
      [0.008 + (i % 3 === 0 ? 0.007 : 0), 0.04 + 0.014 * (i % 2), 0.005],
    )
  }
  scuff(g, [1.205, 0.462, 0.726], [1.298, 0.464, 0.726], Z, 0.008, 152)
}

// A jack under the horizontal leader supports the crop. The ball clevis
// allows the branch to lift without levering the root out of the pot.
function prop(b: Bed) {
  const { fine, g } = b,
    n = fine ? 19 : 8
  const p: V = [0.917, 0.796, -0.092]
  g.loft(
    iron,
    [
      [0, 0.236, 0.673, 0.038],
      [0.074, 0.194, 0.684, 0.029],
      [0.109, 0.137, 0.591, 0.031],
    ],
    p,
    up,
  )
  g.band(gasket, p, 0.086, 0.182, 0.162, 0, 0.012, n, up)
  g.band(pipe, p, 0.114, 0.653, 0.107, 0, 0.014, n, up)
  g.band(rust, p, 0.327, 0.485, 0.12, 0.098, 0.009, n, up)
  g.band(brass, p, 0.583, 0.682, 0.134, 0.069, 0.012, 8, up)
  g.band(dull, p, 0.64, 0.951, 0.057, 0, 0.011, n, up)
  g.box(iron, add(yoke, [0, -0.217, 0]), [0.178, 0.172, 0.179], 0.024)
  g.band(skid, yoke, -0.151, 0.146, 0.143, 0.086, 0.008, n, lateral)
  g.band(strap, yoke, -0.173, 0.172, 0.111, 0.069, 0.009, n, lateral)
  g.band(patina, add(yoke, [0, -0.177, 0]), -0.153, 0.152, 0.048, 0, 0.009, n, out)
  for (const s of sides) {
    const foot = add(p, [0, 0.08, s * 0.524])
    g.beam(lip, foot, add(p, [0, 0.438, s * 0.084]), 0.102, 0.086, 0.012)
    const end = add(yoke, [0, -0.079, s * 0.118])
    g.beam(iron, end, add(yoke, [0, -0.182, s * 0.122]), 0.063, 0.038, 0.008)
    if (!fine) continue
    const collar = add(yoke, [s * 0.124, 0, 0])
    g.band(dull, collar, -0.013, 0.017, 0.148, 0.132, 0.003, n, lateral)
    socketHead(g, add(yoke, [0, -0.177, s * (s > 0 ? 0.152 : 0.153)]), [0, 0, s], 0.021)
  }
  const valve = add(p, [0, 0.476, 0.141])
  g.band(patina, valve, -0.056, 0.071, 0.046, 0, 0.006, 9, out)
  g.pipe(skid, add(valve, [-0.168, 0, 0.048]), add(valve, [0.164, 0, 0.048]), 0.018, 9)
  if (!fine) return
  for (let i = 0; i < 8; i++) {
    const h = 0.683 + 0.023 * i
    g.band(patina, p, h, h + 0.014, 0.067, 0.051, 0.003, 13, up)
  }
  for (let i = 0; i < 4; i++) socketHead(g, add(p, polar((tau * i) / 4 + 0.61, 0.132, 0.182)), Y, 0.017)
}

// A compact windbreak shelters only the trunk and young shoots. Sand
// drops out behind the overlapping baffles into a pull-out catch box.
function vane(b: Bed) {
  const { fine, g } = b
  cast(g, ironstone, [-2.633, 0.793, 0.036], left, 1.613, 1.586, 0.343, fine, {
    batter: [0.176, 0.107],
    ties: [2, 2],
    lot: 207,
  })
  const sill: V = [-2.495, 1.547, 0.014]
  g.box(skid, sill, [0.423, 0.177, 1.392], 0.016)
  g.box(iron, [-2.62, 1.448, 0.06], [0.193, 0.162, 1.268], 0.013)
  g.box(lip, [-2.711, 1.445, 0.049], [0.067, 0.103, 0.753], 0.009)
  const heel: V = [-2.599, 1.491, -0.036]
  const top: V = [-2.101, 3.257, -0.077]
  for (const s of sides) {
    const start = add(heel, [0.104, 0, 0.546 * s])
    const end = add(top, [0.073, 0, 0.486 * s])
    g.beam(iron, start, end, 0.173, 0.113, 0.011)
    g.beam(rust, add(start, [-0.072, 0.031, 0]), add(end, [-0.076, 0.012, 0]), 0.072, 0.127, 0.007)
    const shoe = add(start, [0.059, 0.197, 0])
    g.box(skid, shoe, [0.256, 0.221, 0.24], 0.013)
    boltGrid(
      b,
      add(shoe, [0, 0, 0.12 * s]),
      s < 0 ? [[0, 0, -1], [-1, 0, 0], Y] : out,
      0.172,
      0.149,
      0.015,
    )
  }
  for (let j = 0; j < 8; j++) {
    const v = (0.71 + j) / 8.55
    const pos = between(heel, top, v)
    const r = 0.617 - 0.067 * v
    const stock = j === 1 || j === 6 ? ochre : j % 3 ? iron : pipe
    g.loft(
      stock,
      [
        [-0.082, 0.036, r, 0.006, 0.098],
        [0.026, 0.049, r, 0.009, 0.016],
        [0.13, 0.042, r, 0.009, -0.024],
      ],
      pos,
      up,
    )
    g.box(skid, add(pos, [-0.009, 0.113, 0.003]), [0.121, 0.057, 2 * r + 0.016], 0.007)
    if (!fine) continue
    for (const s of sides) {
      const stud = add(pos, [0.021, 0.113, s * (r + 0.008) + 0.003])
      socketHead(g, stud, [0, 0, s], 0.013)
    }
  }
  // The crown of the deflector folds into a short sun baffle. Its
  // underside remains above the protected buds all along the span.
  const tip: V = [-1.747, 3.248, -0.061]
  g.loft(
    skid,
    [
      [-0.529, 0.038, 0.562, 0.011],
      [-0.347, 0.063, 0.589, 0.019],
      [0.251, 0.069, 0.53, 0.024],
      [0.636, 0.037, 0.479, 0.017, 0.023],
    ],
    tip,
    lateral,
  )
  g.box(iron, [-1.636, 3.313, -0.067], [1.01, 0.072, 0.653], 0.009)
  for (let j = 0; j < 4; j++) {
    const p: V = [-1.928 + 0.212 * j, 3.348, -0.067]
    g.box(patina, p, [0.063, 0.041, 0.752], 0.006)
    if (fine) socketHead(g, add(p, [0, 0.0205, 0.267]), Y, 0.012)
  }

  const sensor: V = [-2.603, 0.871, 0.097]
  g.box(skid, sensor, [0.194, 0.659, 0.738], 0.024)
  const front = add(sensor, [-0.113, 0.02, 0])
  g.box(iron, front, [0.061, 0.569, 0.626], 0.012)
  g.box(sight, add(front, [-0.036, 0.059, 0.038]), [0.021, 0.201, 0.389], 0.006)
  for (let j = 0; j < 6; j++) {
    const p = add(front, [-0.042, 0.037, 0.168 - 0.052 * j])
    g.box(j < 2 ? lamp : patina, p, [0.018, 0.071 - 0.007 * j, 0.024], 0.003)
  }
  const dim = add(front, [-0.033, -0.154, -0.014])
  g.box(skid, dim, [0.016, 0.076, 0.389], 0.002)
  const strainer: V = [-2.148, 0.867, 0.531]
  g.band(skid, strainer, -0.251, 0.287, 0.129, 0, 0.017, fine ? 23 : 8, up)
  g.band(ochre, strainer, -0.057, 0.222, 0.148, 0.089, 0.012, fine ? 21 : 8, up)
  g.band(patina, strainer, 0.181, 0.239, 0.158, 0.116, 0.009, fine ? 19 : 8, up)
  g.band(brass, strainer, 0.252, 0.316, 0.091, 0, 0.007, 8, up)
  const line = add(strainer, [0, 0.281, 0])
  strand(
    g,
    welt,
    bezier(line, [-1.844, 1.299, 0.727], [-1.612, 0.806, 0.799], [-0.819, 0.783, 0.571], fine ? 21 : 8),
    0.024,
    fine ? 11 : 6,
  )
  g.pipe(lip, [-0.819, 0.674, 0.571], [-0.819, 0.835, 0.571], 0.061, 8)
  formedTube(
    g,
    cloth,
    [line, [-2.148, 1.31, 0.531], [-2.148, 1.31, -0.214], [-2.41, 1.31, -0.214]],
    0.036,
    0.081,
    fine ? 13 : 6,
  )
  if (!fine) return
  boltGrid(b, add(front, [-0.0305, 0, 0]), left, 0.547, 0.476, 0.018)
  scuff(
    g,
    add(front, [-0.0305, 0.23, 0.211]),
    add(front, [-0.0305, 0.212, 0.098]),
    [-1, 0, 0],
    0.009,
    198,
  )
  for (const side of sides) {
    const p = add(front, [-0.0305, 0.21, 0.2735 * side])
    weep(g, p, [0, -0.284, 0.004], [-1, 0, 0], 0.021, 193 + side)
    const q = add(dim, [-0.008, 0, 0.119 * side])
    g.pipe(patina, q, add(q, [-0.019, 0, 0]), 0.023, 8)
  }
  for (let i = 0; i < 5; i++) {
    const at = add(strainer, [0, i * 0.031, 0])
    g.band(rust, at, -0.009, 0.009, 0.155, 0.141, 0.003, 17, up)
  }
}
