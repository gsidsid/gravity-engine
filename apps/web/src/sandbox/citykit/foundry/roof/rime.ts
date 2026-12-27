// Heated roof vent for permafrost blocks. The rectangular core is lined
// continuously up to the splitter. A staggered pair of throats spits the
// exhaust downwind over the crest of the snow dam.
import {
  add,
  cross,
  mul,
  sub,
  unit,
  X,
  Y,
  Z,
  type Axes,
  type Coating,
  type V,
} from '../../../vessel/geometry.ts'
import { formedTube, metal, milled } from '../../../port/metalwork.ts'
import { lateral, shade, sides, socketHead, vertical } from '../form.ts'
import { cast, marl, basalt, slag } from '../mineral.ts'
import { scuff, weep, weld } from '../wear.ts'
import { dial, fitting, hatch, ink, stencil, strip, tag, zinc } from './hardware.ts'
import {
  aft,
  brass,
  circle,
  coal,
  conduit,
  emergency,
  facing,
  iron,
  live,
  ox,
  pale,
  trace,
  vent,
} from './field.ts'
import { black, bright, front, rubber, steel, up, type Plant } from './stock.ts'
import { serviceLadder } from './access.ts'

const dark = metal.satin(0x42494f)
const ceramic = metal.ceramic(0x878e91)
const shell = metal.enamel(0x384551)
const frost = metal.grit(0x8b8984)
const gasket = metal.elastic(0x202125)

type Level = [y: number, x: number, z: number, chamfer: number, offset?: number, finish?: Coating]
// Concentric octagons, including the inside of the flue. Hard normals on
// every fold, with separate crease colours under the insulated shell.
function course(p: Plant, stock: Coating, levels: Level[]) {
  const { g } = p
  const rings = levels.map(([y, x, z, r, d = 0]): V[] => [
    [x - r, y, z + d],
    [x, y, z - r + d],
    [x, y, -z + r + d],
    [x - r, y, -z + d],
    [-x + r, y, -z + d],
    [-x, y, -z + r + d],
    [-x, y, z - r + d],
    [-x + r, y, z + d],
  ])
  for (let j = 1; j < rings.length; j++)
    for (let i = 0; i < 8; i++) {
      const prev = rings[j - 1],
        row = rings[j],
        k = (i + 1) % 8
      const normal = unit(cross(sub(prev[k], prev[i]), sub(row[i], prev[i])))
      const coat = levels[j][5] ?? stock
      g.face([prev[i], prev[k], row[k], row[i]], i % 2 ? coat : shade(coat, 0.89), normal)
    }
}
function boxThroat(p: Plant) {
  // A recessed liner keeps all surfaces out of the Ø1.10 m gauge.
  course(p, black, [
    [0, 0.74, 0.694, 0.141],
    [0, 1.032, 0.971, 0.231],
    [0.104, 1.032, 0.971, 0.231],
    [0.134, 0.95, 0.892, 0.17, 0, iron],
    [0.343, 0.857, 0.843, 0.134],
    [0.747, 0.736, 0.721, 0.119],
    [2.897, 0.739, 0.742, 0.088],
    [3.305, 0.794, 0.788, 0.118],
    [3.919, 0.804, 0.803, 0.133],
    [3.944, 0.772, 0.793, 0.128, 0, iron],
    [3.944, 0.636, 0.618, 0.133, 0, steel],
    [3.89, 0.611, 0.601, 0.117, 0, coal],
    [3.323, 0.604, 0.592, 0.154, 0, coal],
    [0.362, 0.619, 0.604, 0.183, 0, coal],
    [0, 0.74, 0.694, 0.141],
  ])
  course(p, dark, [
    [0.19, 0.781, 0.746, 0.112],
    [0.212, 0.989, 0.902, 0.097],
    [0.239, 1.012, 0.931, 0.142],
    [0.309, 1.012, 0.931, 0.142],
    [0.361, 0.93, 0.824, 0.139],
    [0.433, 0.819, 0.782, 0.123],
    [0.438, 0.774, 0.707, 0.152],
  ])
  course(p, gasket, [
    [2.851, 0.722, 0.709, 0.091],
    [2.878, 0.861, 0.846, 0.137],
    [3.031, 0.912, 0.894, 0.139],
    [3.233, 0.917, 0.898, 0.137],
    [3.279, 0.813, 0.799, 0.142],
    [3.283, 0.759, 0.762, 0.151],
  ])
  course(p, ceramic, [
    [3.251, 0.771, 0.766, 0.158],
    [3.268, 0.861, 0.852, 0.128],
    [3.306, 0.889, 0.894, 0.149],
    [3.793, 0.934, 0.943, 0.174],
    [3.811, 0.921, 0.942, 0.172],
    [3.835, 0.822, 0.818, 0.149],
    [3.841, 0.777, 0.762, 0.139],
  ])
  if (!p.fine) return
  for (let j = 0; j < 8; j++) {
    const x = -0.559 + 0.161 * j
    for (const s of sides) {
      socketHead(p.g, [x, 3.944, 0.712 * s], Y, 0.018)
      socketHead(p.g, [0.714 * s, 3.944, x], Y, 0.018)
    }
  }
  for (const h of [2.951, 3.034, 3.119, 3.196]) {
    course(p, h > 3.13 ? zinc : iron, [
      [h - 0.019, 0.858, 0.842, 0.136],
      [h - 0.017, 0.924, 0.914, 0.146],
      [h + 0.015, 0.924, 0.914, 0.146],
      [h + 0.019, 0.87, 0.857, 0.136],
    ])
  }
}

const west: Axes = [[-1, 0, 0], Z, Y]
const east: Axes = [X, [0, 0, -1], Y]

function buttresses(p: Plant) {
  const { g, fine, n } = p
  // Windward buttress is one continuous shuttered wall. The leeward
  // service chases are split above the inspection pocket.
  cast(g, slag, [-1.479, 1.575, -0.047], west, 2.121, 3.15, 0.403, fine, {
    batter: [0.157, 0.37],
    ties: [2, 2],
    lot: 143,
  })
  cast(g, basalt, [1.436, 0.488, 0.072], east, 1.949, 0.976, 0.372, fine, {
    batter: [0.181, 0.044],
    ties: [2, 1],
    lot: 291,
  })
  cast(g, marl, [1.274, 2.87, -0.367], east, 1.314, 2.477, 0.382, fine, {
    batter: [0.179, -0.064],
    ties: [1, 2],
    lot: 649,
  })
  // Tie the liner into the curb with recessed, welded clips. No rigid
  // connection crosses the two free saw cuts at the expansion band.
  for (const s of sides) {
    const ax = facing(s)
    const anchor: V = [1.011 * s, 0, -0.068]
    g.box(iron, add(anchor, [0, 0.246, 0]), [0.279, 0.192, 1.563], 0.021)
    for (const t of sides) {
      const cap: V = [s * 0.964, 0, 0.497 * t - 0.053]
      g.box(dark, add(cap, [0, 0.396, 0]), [0.415, 0.187, 0.231], 0.018)
      g.band(bright, cap, 0.467, 0.547, 0.074, 0, 0.011, n, up)
      g.band(black, cap, 0.527, 0.581, 0.058, 0, 0.006, 6, up)
      if (fine) socketHead(g, add(cap, [0, 0.581, 0]), Y, 0.024)
    }
    for (const y of [0.698, 1.92, 2.849]) {
      const c: V = [0.923 * s, y, -0.33]
      g.box(dark, c, [0.547, 0.192, 1.117], 0.013)
      g.band(steel, c, -0.082, 0.394, 0.084, 0, 0.011, n, ax)
      if (fine) {
        g.band(black, c, 0.374, 0.426, 0.065, 0, 0.004, 8, ax)
        socketHead(g, add(c, [0.426 * s, 0, 0]), ax[0], 0.027)
      }
    }
    // Sloped armoured flanks leave a narrow path for the ladder shoes.
    for (const t of sides) {
      const xx = s * 0.546
      g.loft(
        t > 0 ? shell : ceramic,
        [
          [0.363, 0.214, 0.113, 0.027, 0.051 * s],
          [0.71, 0.176, 0.11, 0.022, 0.034 * s],
          [2.812, 0.128, 0.097, 0.021, 0.041 * s],
          [2.939, 0.141, 0.092, 0.021, 0.042 * s],
        ],
        [xx, 0, 0.768 * t],
        vertical,
      )
      if (!fine) continue
      for (const y of [0.608, 1.652, 2.764]) {
        const a: V = [s * 0.593, y, 0.851 * t]
        g.box(iron, a, [0.234, 0.163, 0.068], 0.007)
        for (const k of sides) socketHead(g, add(a, [0.071 * k, 0, 0.034 * t]), [0, 0, t], 0.016)
      }
    }
  }
  const pier: V = [-1.141, 0, -0.211]
  g.loft(
    shell,
    [
      [2.993, 0.278, 0.763, 0.051],
      [3.202, 0.317, 0.797, 0.063, -0.012, -0.017],
      [3.641, 0.264, 0.703, 0.044, 0.054, 0.037],
      [4.617, 0.21, 0.631, 0.046, 0.108, 0.084],
    ],
    pier,
    vertical,
  )
  if (!fine) return
  for (const [y, z] of [
    [0.397, 0.129],
    [1.703, -0.629],
    [2.693, 0.386],
  ]) {
    const p: V = [-1.479, y, z]
    g.band(dark, p, -0.083, 0.018, 0.111, 0, 0.009, n, west)
    g.band(iron, p, 0.011, 0.035, 0.087, 0, 0.006, 8, west)
    socketHead(g, add(p, [-0.035, 0, 0]), west[0], 0.017)
  }
}

export function rime(p: Plant) {
  boxThroat(p)
  buttresses(p)
  serviceLadder(p, 0.742)
  dampers(p)
  tracing(p)
  controls(p)
  outlet(p)
}

// Axial dampers divert vapour away from the opening without a flat cap
// that could ice shut. All six cranks ride the same inclined tie bar.
function dampers(p: Plant) {
  const { g, fine, n } = p
  const angle = 1.106,
    c = Math.cos(angle),
    s = Math.sin(angle)
  const dx: V = [c, s, 0],
    perp: V = [s, -c, 0]
  const crossSection: Axes = [dx, Z, perp]
  const pin = (k: number): V => [-0.631 + 0.247 * k, 4.41 - 0.027 * k, 0.012]
  for (const t of sides) {
    const axle: V = [0, 4.382, 0.823 * t]
    g.loft(
      iron,
      [
        [-0.959, 0.146, 0.092, 0.027, 0.123],
        [-0.676, 0.174, 0.089, 0.037, 0.05],
        [0.689, 0.164, 0.089, 0.023, -0.096],
        [0.881, 0.107, 0.072, 0.026, -0.127],
      ],
      axle,
      lateral,
    )
    g.loft(
      shell,
      [
        [-1.031, 0.267, 0.037, 0.021, 0.223],
        [-0.583, 0.307, 0.041, 0.023, 0.119],
        [0.625, 0.207, 0.038, 0.021, -0.004],
        [0.943, 0.163, 0.039, 0.011, -0.049],
      ],
      add(axle, [0, 0.089, -0.084 * t]),
      lateral,
    )
    g.loft(
      black,
      [
        [-0.927, 0.083, 0.077, 0.019, 0.073],
        [-0.633, 0.065, 0.064, 0.019, 0.042],
        [0.677, 0.073, 0.067, 0.012, -0.123],
        [0.894, 0.101, 0.074, 0.016, -0.124],
      ],
      [0, 4.083, 0.806 * t],
      lateral,
    )
    for (const k of [-1, 1]) {
      const upright: V = [0.809 * k, 3.811, 0.834 * t]
      g.beam(
        dark,
        upright,
        add(upright, [-0.079 * k, k < 0 ? 0.733 : 0.547, -0.024 * t]),
        0.09,
        0.113,
        0.007,
      )
      g.box(dark, add(upright, [-0.084 * k, 0.007, 0]), [0.331, 0.151, 0.238], 0.011)
      if (fine) {
        const sign = t > 0 ? front : aft
        g.band(zinc, upright, -0.081, 0.152, 0.051, 0, 0.004, n, sign)
        socketHead(g, add(upright, [0, 0, 0.152 * t]), sign[0], 0.023)
      }
    }
  }
  for (let j = 0; j < 6; j++) {
    const o = pin(j)
    g.loft(
      j === 0 ? dark : j === 5 ? shell : ceramic,
      [
        [-0.237, 0.711, 0.009, 0.003, 0, -0.009],
        [-0.184, 0.74, 0.019, 0.008, 0, -0.017],
        [-0.076, 0.752, 0.035, 0.013, 0, -0.008],
        [0.058, 0.748, 0.041, 0.009],
        [0.228, 0.756, 0.023, 0.009, 0, 0.018],
        [0.297, 0.752, 0.011, 0.007, 0, 0.025],
      ],
      o,
      crossSection,
    )
    g.box(
      dark,
      add(add(o, mul(dx, 0.256)), mul(perp, 0.02)),
      [0.042, 1.522, 0.049],
      0.005,
      crossSection,
    )
    g.band(dark, o, -0.923, 0.968, 0.053, 0, 0.009, n, front)
    g.band(black, o, 0.906, 0.949, 0.081, 0, 0.007, n, front)
    g.band(steel, o, 0.939, 1.024, 0.047, 0, 0.007, n, front)
    const joint = add(o, [0.048, -0.164, 1.013])
    g.beam(j === 5 ? emergency : iron, add(o, [0, 0, 1.004]), joint, 0.046, 0.042, 0.004)
    g.band(ink, joint, -0.044, 0.046, 0.043, 0, 0.007, n, front)
    if (!fine) continue
    g.band(brass, o, -0.977, -0.897, 0.067, 0, 0.007, n, front)
    g.band(rubber, o, -0.878, -0.778, 0.077, 0, 0.008, n, front)
    socketHead(g, add(o, [0, 0, -0.977]), aft[0], 0.027)
    socketHead(g, add(joint, [0, 0, 0.046]), Z, 0.019)
    socketHead(g, add(o, [0, 0, 1.024]), Z, 0.023)
    for (let i = -1; i <= 1; i++) {
      const end = add(o, [0, 0, i * 0.519])
      g.beam(zinc, add(end, mul(dx, -0.197)), add(end, mul(dx, 0.235)), 0.026, 0.061, 0.004)
    }
  }
  g.beam(
    dark,
    add(pin(0), [-0.051, -0.153, 1.039]),
    add(pin(5), [0.264, -0.19, 1.039]),
    0.058,
    0.035,
    0.005,
  )
  // A narrow return throat over the frost trap keeps the high edge warm.
  const crest: V = [-1.036, 4.773, -0.227]
  g.loft(
    dark,
    [
      [4.51, 0.241, 0.688, 0.037],
      [4.642, 0.25, 0.765, 0.021],
      [4.861, 0.274, 0.858, 0.032, 0.044, -0.061],
      [4.983, 0.193, 0.883, 0.039, 0.084, -0.083],
    ],
    [-1.036, 0, -0.227],
    vertical,
  )
  g.loft(
    pale,
    [
      [-1.242, 0.076, 0.791, 0.017, -0.047],
      [-1.197, 0.082, 0.876, 0.026, -0.011],
      [-0.849, 0.084, 0.916, 0.027, 0.032, 0.031],
      [-0.561, 0.067, 0.893, 0.031, 0.023, 0.048],
    ],
    [0, 4.934, -0.16],
    lateral,
  )
  const baffle = add(crest, [-0.23, -0.246, 0.041])
  g.box(black, baffle, [0.083, 0.477, 1.126], 0.017)
  vent(p, add(baffle, [-0.047, -0.017, 0]), 0.924, 0.321, 8, iron, west)
  const drive: V = [0.989, 4.089, 0.838]
  g.band(black, drive, -0.491, 0.118, 0.195, 0, 0.026, n, front)
  g.band(steel, drive, 0.095, 0.165, 0.159, 0, 0.011, n, front)
  g.band(dark, drive, 0.146, 0.216, 0.11, 0, 0.013, n, front)
  g.box(shell, [1.007, 4.012, 0.375], [0.402, 0.409, 0.462], 0.021)
  if (!fine) return
  circle(p, drive, front, 0.165, 0.133, 8, 0.012)
  socketHead(g, add(drive, [0, 0, 0.216]), Z, 0.033)
  const cover: V = [-0.979, 4.864, 0.726]
  g.box(ink, cover, [0.394, 0.159, 0.103], 0.011)
  tag(p, add(cover, [0, 0, 0.055]), 0.312, 'H-8')
  for (const t of sides) {
    const lock = add(pin(0), [-0.22, 0.238, 0.815 * t])
    g.beam(soot, lock, add(lock, [-0.069, 0.188, -0.191 * t]), 0.074, 0.089, 0.007)
    g.band(iron, lock, -0.076, 0.069, 0.054, 0, 0.007, n, front)
    socketHead(g, add(lock, [0, 0, t > 0 ? 0.069 : -0.076]), [0, 0, t], 0.021)
  }
}

const soot = metal.grit(0x383d3b)

// A recessed heat-trace feed bridges the expansion joint. Its lower blind
// isolates the snowmelt loop. The packing is exposed for inspection.
function tracing(p: Plant) {
  const { g, fine, n } = p
  for (const t of sides) {
    const c: V = [1.131, 0, -0.423 + t * 0.416]
    g.band(black, c, 0.857, 1.057, 0.162, 0, 0.014, n, up)
    g.band(iron, c, 1.512, 1.767, 0.149, 0, 0.017, n, up)
    g.band(bright, c, 0.968, 1.591, 0.084, 0, 0.007, n, up)
    trace(p, c, up, 1.047, 0.493, 0.129, 6, 0.022, soot, 0.49)
    g.band(shell, c, 1.03, 1.124, 0.151, 0, 0.008, n, up)
    g.band(iron, c, 1.456, 1.574, 0.151, 0, 0.011, n, up)
    g.band(brass, c, 1.396, 1.458, 0.149, 0.078, 0.007, n, up)
    if (fine) {
      circle(p, c, up, 1.124, 0.116, 6, 0.011)
      g.band(rubber, c, 1.078, 1.096, 0.159, 0.126, 0.002, n, up)
      g.band(steel, c, 1.481, 1.507, 0.161, 0.124, 0.004, n, up)
    }
  }
  const service: V = [1.073, 0, 0.508]
  g.loft(
    soot,
    [
      [0.78, 0.203, 0.27, 0.026],
      [1.116, 0.229, 0.271, 0.037],
      [1.352, 0.169, 0.187, 0.026, -0.017],
      [2.631, 0.141, 0.178, 0.036, -0.044],
      [3.387, 0.159, 0.181, 0.023, -0.059],
      [3.854, 0.154, 0.157, 0.024, -0.063],
    ],
    service,
    vertical,
  )
  g.band(iron, service, 1.382, 2.829, 0.199, 0.129, 0.017, n, up)
  trace(p, service, up, 1.537, 1.114, 0.211, 12, 0.029, brass, 0.27)
  g.band(black, service, 1.411, 1.584, 0.241, 0.187, 0.012, n, up)
  g.band(black, service, 2.632, 2.753, 0.241, 0.187, 0.012, n, up)
  const feed: V = [1.18, 2.976, 0.461]
  g.band(iron, feed, -0.327, 0.195, 0.136, 0, 0.009, n, front)
  g.band(dark, feed, 0.159, 0.294, 0.115, 0, 0.008, n, front)
  formedTube(
    g,
    steel,
    [
      [1.175, 2.978, 0.711],
      [1.175, 3.026, 0.923],
      [1.179, 3.759, 0.923],
      [1.026, 3.762, 0.625],
    ],
    0.038,
    0.098,
    fine ? 17 : 7,
  )
  const base: V = [1.144, 1.129, 0.818]
  g.box(dark, base, [0.412, 0.427, 0.321], 0.024)
  g.band(ink, base, 0.119, 0.201, 0.18, 0, 0.018, n, front)
  g.band(iron, base, 0.188, 0.236, 0.166, 0.109, 0.012, n, front)
  g.band(black, base, 0.183, 0.223, 0.117, 0, 0.007, n, front)
  g.band(p.glass, base, 0.212, 0.229, 0.093, 0, 0.006, n, front)
  const drive: V = [0.989, 4.089, 0.838]
  g.beam(steel, add(drive, [0, 0, 0.189]), add(drive, [-0.139, 0, 0.219]), 0.061, 0.043, 0.006)
  g.band(black, add(drive, [-0.139, 0, 0.22]), -0.054, 0.042, 0.043, 0, 0.004, n, front)
  // Wet lines stay outside the aperture all the way to the curb.
  const points: V[] = [
    [1.062, 1.461, 0.635],
    [1.066, 1.463, 0.976],
    [0.841, 1.455, 1.038],
    [0.782, 1.408, 0.838],
    [0.782, 0.716, 0.846],
    [0.998, 0.446, 0.874],
  ]
  conduit(p, points, 0.035, 0.091)
  if (!fine) return
  circle(p, base, front, 0.236, 0.141, 8, 0.014, 0.11)
  for (let j = -2; j <= 2; j++) {
    const pos = add(base, [0.034 * j, 0, 0.232])
    const h = Math.sqrt(0.112 ** 2 - (0.034 * j) ** 2)
    g.pipe(steel, add(pos, [0, -h, 0]), add(pos, [0, h, 0]), 0.005, 8)
  }
  fitting(p, [1.176, 3.287, 0.923], Y, 0.038)
  fitting(p, [1.177, 3.567, 0.923], Y, 0.038)
  g.band(emergency, [1.177, 0, 0.923], 3.36, 3.464, 0.044, 0.033, 0.005, n, up)
  socketHead(g, add(drive, [-0.139, 0, 0.262]), Z, 0.019)
  // Slotted guard over the low circuit.
  const eye: V = [1.358, 1.299, -0.309]
  g.box(ink, eye, [0.096, 0.297, 0.347], 0.009)
  vent(p, add(eye, [0.053, 0, 0]), 0.239, 0.271, 8, iron, east)
  for (const t of sides) {
    const anchor: V = [1.129, 1.327, -0.293 + t * 0.243]
    g.beam(steel, anchor, add(eye, [0, 0, t * 0.088]), 0.049, 0.057, 0.006)
  }
  const arc: V = [1.363, 0.364, 0.728]
  g.box(iron, arc, [0.149, 0.16, 0.166], 0.012)
  conduit(
    p,
    [arc, [1.465, 0.387, 0.547], [1.449, 0.783, 0.491], [1.415, 1.185, 0.403], [1.211, 1.29, 0.419]],
    0.021,
    0.095,
  )
}

function controls(p: Plant) {
  const { g, n, fine } = p
  const stem: V = [-1.102, 0, 0.872]
  g.loft(
    dark,
    [
      [0.203, 0.173, 0.172, 0.024],
      [0.469, 0.157, 0.167, 0.017],
      [0.821, 0.132, 0.159, 0.019, 0.117],
      [1.862, 0.131, 0.152, 0.017, 0.239, 0.059],
      [2.113, 0.209, 0.194, 0.019, 0.24, 0.055],
    ],
    stem,
    vertical,
  )
  const panel: V = [-0.827, 1.345, 0.98]
  g.box(black, panel, [0.567, 0.679, 0.241], 0.029)
  g.box(shell, add(panel, [0, 0, 0.119]), [0.512, 0.637, 0.052], 0.014)
  if (fine) hatch(p, add(panel, [0, 0.076, 0.145]), 0.467, 0.392, ceramic)
  else g.box(iron, add(panel, [0, 0.076, 0.143]), [0.467, 0.392, 0.041], 0.009)
  const lens = add(panel, [0.007, 0.139, 0.171])
  milled(g, black, lens, 0.318, 0.124, 0.038, 0.017, 0.006, fine ? 3 : 1)
  g.box(p.glass, add(lens, [0, 0, 0.018]), [0.282, 0.097, 0.024], 0.006)
  if (fine) stencil(p, add(lens, [0, 0, 0.03]), 'F-12', 0.048, live)
  else g.box(live, add(lens, [0, 0, 0.03]), [0.113, 0.019, 0.007])
  for (let j = 0; j < 3; j++) {
    const at = add(panel, [-0.119 + j * 0.12, -0.026, 0.179])
    g.band(black, at, -0.027, 0.038, 0.044, 0, 0.009, n, front)
    g.band(j === 0 ? ox : steel, at, 0.019, 0.059, 0.039, 0, 0.005, n, front)
    if (fine) g.band(j === 1 ? live : soot, at, 0.048, 0.065, 0.018, 0, 0.003, 8, front)
  }
  g.box(dark, add(panel, [0, 0.35, 0.027]), [0.646, 0.115, 0.417], 0.014)
  const seat: V = [-0.928, 2.065, 0.861]
  g.band(black, seat, -0.164, 0.165, 0.183, 0, 0.022, n, front)
  if (fine) dial(p, add(seat, [0, 0, 0.191]), 0.158, 0.714)
  else {
    g.band(iron, seat, 0.148, 0.198, 0.159, 0, 0.009, n, front)
    g.band(pale, seat, 0.18, 0.211, 0.127, 0, 0.006, n, front)
  }
  formedTube(
    g,
    iron,
    [
      [0.615, 0.537, -0.609],
      [0.752, 0.537, -1.063],
      [-0.648, 0.537, -1.063],
      [-0.642, 0.537, -0.73],
    ],
    0.052,
    0.113,
    fine ? 14 : 7,
  )
  conduit(
    p,
    [
      [-0.881, 1.916, 0.914],
      [-0.825, 1.897, 1.074],
      [-1.082, 1.885, 1.123],
      [-1.089, 1.655, 1.08],
    ],
    0.026,
    0.074,
  )
  if (!fine) return
  tag(p, add(panel, [-0.044, -0.199, 0.15]), 0.284, 'H-10')
  scuff(g, add(panel, [-0.189, -0.266, 0.145]), add(panel, [0.132, -0.257, 0.145]), Z, 0.007, 34)
  for (const t of sides) {
    const key = add(panel, [0.202 * t, -0.182, 0.145])
    socketHead(g, key, Z, 0.016)
    weep(g, key, [0.003, -0.086, 0], Z, 0.014, 422 + t)
  }
  for (let i = 0; i < 6; i++) {
    const dish = add(panel, [0.181, 0.231 - i * 0.018, 0.17])
    strip(p, i === 0 ? live : ink, dish[0], dish[1], dish[2], 0.02, 0.006)
  }
  fitting(p, [-0.537, 0.537, -1.063], X, 0.052)
  fitting(p, [0.51, 0.537, -1.063], X, 0.052)
  conduit(
    p,
    [
      [-0.615, 1.116, 0.909],
      [-0.437, 0.933, 1.109],
      [-0.486, 0.415, 1.036],
      [-0.811, 0.297, 0.888],
    ],
    0.022,
    0.133,
  )
}

function outlet(p: Plant) {
  const { g, fine, n } = p
  // A lead-lined dosing door, in a deep recess on the west wall.
  const hatch: V = [-1.431, 1.661, -0.006]
  g.box(black, hatch, [0.092, 1.387, 0.91], 0.021)
  g.box(shell, add(hatch, [-0.042, 0, 0]), [0.059, 1.292, 0.843], 0.009)
  vent(p, add(hatch, [-0.052, 0.016, 0]), 0.676, 0.932, 17, ceramic, west)
  const arc: V = [-0.128, 1.833, -0.708]
  g.box(ink, arc, [0.659, 1.647, 0.289], 0.023)
  g.box(dark, add(arc, [0, 0, -0.121]), [0.584, 1.538, 0.09], 0.014)
  vent(p, add(arc, [0, 0.292, -0.168]), 0.479, 0.687, 11, iron, aft)
  const relief: V = [0.001, 1.307, -0.87]
  g.band(black, relief, -0.083, 0.092, 0.14, 0, 0.012, n, aft)
  g.band(brass, relief, 0.068, 0.143, 0.117, 0, 0.009, n, aft)
  g.band(iron, relief, 0.107, 0.181, 0.09, 0, 0.007, 6, aft)
  const tab: V = [-0.052, 3.566, 0.949]
  g.box(black, tab, [0.873, 0.303, 0.061], 0.009)
  g.box(dark, add(tab, [-0.08, 0.016, 0.031]), [0.593, 0.239, 0.047], 0.007)
  if (!fine) return
  stencil(p, add(tab, [-0.11, 0.025, 0.0545]), 'H-56', 0.136, frost)
  for (let j = 0; j < 5; j++) {
    const slot = add(tab, [0.241 + j * 0.031, 0.01, 0.033])
    g.box(j < 4 ? iron : emergency, slot, [0.014, 0.153, 0.008])
  }
  for (const t of sides) {
    const c = add(tab, [0.409 * t, 0.104, 0.0305])
    socketHead(g, c, Z, 0.014)
    weep(g, c, [0.004, -0.196, 0], Z, 0.018, 985 + t)
  }
  weld(g, [0.308, 3.449, 0.9795], [0.114, 3.449, 0.9795], Z, 0.004, 218)
  conduit(
    p,
    [
      [-0.352, 1.922, -0.839],
      [-0.612, 1.919, -1.102],
      [-0.668, 2.992, -1.126],
      [-0.631, 3.447, -1.12],
      [-0.632, 3.56, -0.887],
    ],
    0.034,
    0.109,
  )
  conduit(
    p,
    [
      [0.162, 1.122, -0.841],
      [0.291, 1.144, -1.076],
      [0.701, 1.321, -1.091],
      [1.104, 1.874, -0.991],
    ],
    0.029,
    0.091,
  )
  socketHead(g, add(relief, [0, 0, -0.181]), aft[0], 0.042)
}
