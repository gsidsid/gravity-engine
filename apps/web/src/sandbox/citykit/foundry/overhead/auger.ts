// Water-cooled ash screw. Shown out of service: one inspection wing is
// propped open, the split cover on the second bay is dogged back, and the
// downstream fire shutter is down. The suspended walk faces the opening.
import {
  add,
  along,
  cross,
  mul,
  sub,
  unit,
  X,
  Y,
  Z,
  type V,
  type Shell,
} from '../../../vessel/geometry'
import { formedTube, metal, milled } from '../../../port/metalwork'
import { stamp } from '../../civic/joinery.ts'
import {
  carbon,
  front,
  lateral,
  shade,
  skin,
  sides,
  socketHead,
  steel,
  strand,
  tau,
  vertical,
} from '../form.ts'
import { scuff, weep, weld } from '../wear.ts'
import { ashSeat, ceilingDog, throat } from './breech.ts'
import {
  aft,
  boltRing,
  bronze,
  charcoal,
  dog,
  down,
  enamel,
  heat,
  ivory,
  joist,
  kingpin,
  lettering,
  loom,
  mill,
  nut,
  oxide,
  polar,
  primer,
  ram,
  sector,
  tar,
  zinc,
} from './hardware.ts'

const spine: V = [0, 5.55, -0.066]
const runner = metal.satin(0x535956)
const iron = metal.satin(0x494342)
const pump = metal.enamel(0x384d4b)
const scale = metal.grit(0x443d36)
const fire = metal.enamel(0x793f31)

function flight(g: Shell, fine: boolean) {
  // Put six cut sections through the actual flight. The edge, toe, drive
  // side and return side all retain separate normals. No intersecting
  // sequence of angled flat discs in the far mesh.
  const turns = 8,
    n = turns * (fine ? 52 : 15)
  const pitch = 0.551
  const start = -2.914
  const p = (i: number, d: number, r: number) =>
    polar(spine, lateral, start + d + (i * turns * pitch) / n, (tau * turns * i) / n - 0.177, r)
  const ring = (i: number) => [
    p(i, -0.016, 0.096),
    p(i, 0.016, 0.096),
    p(i, 0.016, 0.26),
    p(i, 0.009, 0.307),
    p(i, -0.008, 0.307),
    p(i, -0.017, 0.262),
  ]
  let a = ring(0)
  g.face(a, iron, [0, -0.177, -1])
  for (let i = 1; i <= n; i++) {
    const b = ring(i)
    for (let j = 0; j < a.length; j++) {
      const k = (j + 1) % a.length
      const finish = j === 3 ? mill : j === 4 ? oxide : j === 2 ? heat : j === 0 ? scale : runner
      const m = shade(finish, 0.94 + 0.047 * Math.sin(0.36 * i + j) + 0.061 * Math.sin(0.061 * i))
      const around = sub(a[k], a[j]),
        rise = sub(b[j], a[j])
      const n0 = unit(cross(around, rise)),
        n1 = unit(cross(sub(b[k], b[j]), sub(b[k], a[k])))
      g.face([a[j], a[k], b[k], b[j]], m, n0, [n0, n1, n1, n0])
    }
    a = b
  }
  g.face(a, iron, [0, 0.177, 1])
  g.band(runner, spine, -3.207, 1.835, 0.113, 0, 0.012, fine ? 32 : 10, lateral)
  if (!fine) return
  for (let k = 0; k < turns; k++) {
    const t = k * 52 + 21
    const a = p(t, 0.004, 0.299),
      b = p(t + 2, 0.005, 0.299)
    g.pipe(mill, a, b, 0.012, 7)
    const m = p(t - 5, 0.035, 0.127)
    g.pipe(heat, m, p(t - 5, -0.041, 0.108), 0.016, 11)
  }
}

function trough(g: Shell, fine: boolean) {
  const n = fine ? 52 : 16
  for (const s of sides) {
    throat(g, s, fine)
    ceilingDog(g, s, fine)
  }
  // Expand into the trough through a ceramic wear collar. The bore and
  // both flange faces can be inspected from either end of the asset.
  g.turn(
    enamel,
    spine,
    [
      [-3.517, 0.177],
      [-3.511, 0.26],
      [-3.383, 0.287],
      [-3.243, 0.426],
      [-2.947, 0.444],
      [-2.837, 0.402],
      [-2.822, 0.339],
      [-3.271, 0.297],
      [-3.514, 0.179],
    ],
    n,
    lateral,
  )
  g.band(steel, spine, -3.395, -3.357, 0.328, 0.226, 0.007, n, lateral)
  g.band(runner, spine, 1.297, 1.917, 0.443, 0.314, 0.023, n, lateral)
  g.turn(
    dog,
    spine,
    [
      [2.454, 0.315],
      [2.456, 0.361],
      [2.553, 0.406],
      [3.08, 0.398],
      [3.337, 0.267],
      [3.495, 0.241],
      [3.504, 0.167],
      [3.212, 0.174],
      [2.551, 0.316],
      [2.454, 0.315],
    ],
    n,
    lateral,
  )
  for (const [a, b] of [
    [-2.87, -0.764],
    [-0.701, 1.341],
  ]) {
    sector(g, runner, spine, lateral, a, b, 0.366, 0.429, 2.482, 6.381, fine ? 33 : 11)
    sector(g, dog, spine, lateral, a + 0.03, b - 0.043, 0.344, 0.37, 2.546, 6.336, fine ? 26 : 9)
    // Rolled wear lip following the open seam. Ash and water collect
    // beneath it, outside the reach of the last turn.
    for (const h of [2.478, 6.356]) {
      const p = polar(spine, lateral, a + 0.012, h, 0.391),
        q = polar(spine, lateral, b - 0.012, h, 0.391)
      g.beam(enamel, p, q, 0.066, 0.121, 0.008)
    }
  }
  for (const [i, x] of [-2.831, -0.737, 1.329, 2.584, 3.043].entries()) {
    const r = i === 1 ? 0.458 : i >= 3 ? 0.428 : 0.476
    g.band(i === 2 ? primer : iron, spine, x - 0.063, x + 0.063, r, 0.341, 0.014, n, lateral)
    g.band(zinc, spine, x - 0.03, x + 0.031, r + 0.015, r - 0.016, 0.004, n, lateral)
    if (!fine) continue
    for (let j = 0; j < 8; j++) {
      const angle = (tau * (j + 0.021)) / 8
      const p = polar(spine, lateral, x, angle, r + 0.014)
      socketHead(g, p, [0, Math.cos(angle), Math.sin(angle)], 0.017, dog)
    }
  }
  // Outboard jacket ribs sit below the open arc, clear of the rotor.
  const ribs = fine ? 9 : 4
  for (let j = 0; j < ribs; j++) {
    const x = -2.589 + (3.74 * j) / (ribs - 1)
    sector(
      g,
      j === 1 ? scale : iron,
      spine,
      lateral,
      x - 0.019,
      x + 0.018,
      0.416,
      0.459,
      2.606,
      6.254,
      fine ? 18 : 7,
    )
  }
  // Twin clamshells rotate about their top hinges. The first forms a
  // drip canopy. The second folds behind the housing.
  const hinge: V = [0, 5.979, 0.017]
  g.pipe(dog, add(hinge, [-2.937, 0, 0]), add(hinge, [1.462, 0, 0]), 0.049, n)
  const endA: V = [0, 6.161, 0.823]
  for (const s of sides) {
    const x = s < 0 ? -1.779 : 0.286
    const start = add(hinge, [x, 0, 0])
    const stop = s < 0 ? add(endA, [x, 0, 0]) : ([x, 6.326, -0.716] as V)
    const span = Math.hypot(...sub(stop, start))
    const edge = unit(sub(stop, start))
    const top = unit(cross(edge, X))
    const d = mul(top, s < 0 ? 1 : -1)
    g.loft(
      s < 0 ? pump : zinc,
      [
        [0, 0.042, 0.993, 0.009],
        [0.074, 0.052, 0.999, 0.011],
        [span - 0.08, 0.039, 0.992, 0.013],
        [span, 0.027, 0.969, 0.011],
      ],
      start,
      [edge, d, mul(X, s < 0 ? -1 : 1)],
    )
    for (const t of sides) {
      const u = x + t * 0.846
      const p: V = [u, 5.374, -0.237]
      const q = add(stop, [t * 0.842, 0, 0])
      if (s < 0)
        g.pipe(steel, [u, 5.24, 0.211], add(start, [t * 0.842, 0.117, 0.492]), 0.019, fine ? 10 : 6)
      else ram(g, p, q, 0.037, zinc, fine)
    }
    if (!fine) continue
    for (let j = 0; j < 5; j++) {
      const p = add(start, [-0.837 + j * 0.418, 0, 0]),
        q = add(stop, [-0.837 + j * 0.418, 0, 0])
      g.beam(
        j % 2 ? steel : dog,
        add(add(p, mul(d, 0.049)), mul(edge, 0.013)),
        add(add(q, mul(d, 0.049)), mul(edge, -0.02)),
        0.023,
        0.039,
        0.004,
      )
      g.band(iron, p, -0.071, 0.074, 0.071, 0.046, 0.006, 20, lateral)
    }
  }
  if (fine) {
    for (const k of [-1.926, -1.483])
      formedTube(
        g,
        steel,
        [
          [k - 0.124, 6.164, 0.771],
          [k - 0.124, 6.153, 0.895],
          [k + 0.124, 6.153, 0.895],
          [k + 0.124, 6.164, 0.771],
        ],
        0.012,
        0.039,
        10,
      )
  }
}

export function rainAsh(g: Shell, fine: boolean) {
  flight(g, fine)
  trough(g, fine)
  hanger(g, fine)
  gallery(g, fine)
  firebreak(g, fine)
  reduction(g, fine)
  if (fine) residue(g)
}

function hanger(g: Shell, fine: boolean) {
  for (const s of sides) {
    const p = ashSeat(s)
    const k = add(p, [0, -0.329, 0])
    joist(g, runner, add(k, [0, 0, -0.906]), add(k, [0, 0, 1.071]), 0.147, 0.194, 0.022)
    for (const z of [-0.652, 0.462]) {
      const base: V = [s * 2.79, 5.257, z]
      g.beam(enamel, add(k, [0, 0, z]), base, 0.077, 0.087, 0.012)
      g.beam(dog, base, [s * 2.82, 5.188, -0.059], 0.113, 0.097, 0.011)
      g.box(zinc, add(base, [0, 0.057, 0]), [0.184, 0.203, 0.122], 0.009)
      nut(g, add(base, [0, 0.059, 0.061]), front, 0.037, fine)
      if (fine) {
        g.band(dog, add(k, [0, -0.095, z + 0.013]), -0.026, 0.031, 0.086, 0, 0.005, 20, vertical)
        for (const t of sides) socketHead(g, add(base, [t * 0.067, 0.137, 0.061]), Z, 0.013)
      }
    }
    const inward = add(k, [-s * 0.261, 0, -0.761])
    g.beam(zinc, add(k, [0, 0.002, -0.762]), inward, 0.148, 0.089, 0.006)
    g.beam(iron, inward, [s * 0.829, 5.381, -0.724], 0.071, 0.079, 0.006)
    g.beam(zinc, add(k, [0, 0, 0.344]), [s * 2.43, 5.781, 0.218], 0.048, 0.069, 0.004)
  }
  joist(g, dog, [-3.124, 5.328, -0.732], [3.153, 5.328, -0.732], 0.161, 0.106, 0.021)
  for (const x of [-2.563, -0.718, 1.269, 2.656]) {
    g.beam(steel, [x, 5.318, -0.74], [x, 5.191, -0.066], 0.082, 0.094, 0.008)
    if (fine) {
      g.box(runner, [x, 5.313, -0.652], [0.158, 0.173, 0.087], 0.011)
      nut(g, [x, 5.313, -0.609], front, 0.021, true)
    }
  }
  // Filtered water from the north return goes through a ribbed jacket.
  const c: V = [-0.266, 5.742, -0.826]
  const n = fine ? 28 : 8
  g.band(heat, c, -2.71, 2.416, 0.114, 0, 0.011, n, lateral)
  for (const x of [-2.453, -1.784, 0.381, 1.466]) {
    g.band(zinc, c, x - 0.054, x + 0.064, 0.138, 0.1, 0.012, n, lateral)
    g.beam(runner, add(c, [x, 0, 0]), add(c, [x, -0.407, 0.092]), 0.053, 0.071, 0.007)
  }
  formedTube(
    g,
    bronze,
    [
      [-2.896, 5.74, -0.826],
      [-3.185, 5.74, -0.826],
      [-3.185, 5.746, -0.346],
    ],
    0.054,
    0.121,
    fine ? 16 : 7,
  )
  formedTube(
    g,
    bronze,
    [
      [2.093, 5.74, -0.826],
      [2.689, 5.612, -0.826],
      [2.751, 5.457, -0.286],
    ],
    0.063,
    0.167,
    fine ? 16 : 7,
  )
  if (!fine) return
  const coil = Array.from({ length: 295 }, (_, i): V => {
    const t = i / 294,
      a = 14 * tau * t
    return [c[0] - 1.243 + 1.559 * t, c[1] + 0.119 * Math.sin(a), c[2] + 0.119 * Math.cos(a)]
  })
  strand(g, bronze, coil, 0.011, 8)
  // Independent cable reaches the fire damper when the auger is isolated.
  for (const s of sides) {
    const z = -1.0 + 0.018 * s
    formedTube(
      g,
      s === 1 ? loom : tar,
      [
        [-2.78, 6.708, -0.379],
        [-2.794, 6.473, z],
        [-2.786, 5.222, z],
        [1.973, 5.148, z],
        [2.067, 5.42, -0.437],
      ],
      0.021,
      0.149,
      10,
    )
  }
  for (let i = 0; i < 6; i++) {
    const x = -2.532 + 0.843 * i
    g.beam(steel, [x, 5.323, -0.757], [x, 5.185, -1.013], 0.056, 0.033, 0.006)
    g.box(charcoal, [x, 5.191, -1.004], [0.038, 0.117, 0.131], 0.011)
    socketHead(g, [x, 5.191, -1.0695], [0, 0, -1], 0.013)
  }
}

function gallery(g: Shell, fine: boolean) {
  const frontZ = 1.22,
    rearZ = 0.494
  for (const z of [rearZ, frontZ]) {
    joist(g, pump, [-3.84, 3.889, z], [1.558, 3.889, z], 0.174, 0.101, 0.019)
  }
  const count = fine ? 58 : 25
  for (let i = 0; i < count; i++) {
    const x = -3.736 + (5.195 * i) / (count - 1)
    g.box(i % 11 === 2 ? steel : zinc, [x, 3.981, 0.85], [fine ? 0.063 : 0.179, 0.043, 0.806], 0.004)
  }
  for (const x of [-3.711, -2.803, -1.568, -0.286, 0.796, 1.44]) {
    g.beam(iron, [x, 3.922, 0.44], [x, 3.923, 1.272], 0.074, 0.057, 0.007)
    g.box(enamel, [x, 3.972, 1.254], [0.143, 0.244, 0.097], 0.013)
    g.pipe(zinc, [x, 4.02, 1.279], [x, 5.081, 1.279], 0.026, fine ? 15 : 6)
    if (fine) {
      for (const y of [3.908, 4.034]) nut(g, [x, y, 1.3025], front, 0.019, true)
      g.band(dog, [x, 0, 1.279], 4.011, 4.138, 0.042, 0, 0.009, 18, vertical)
    }
  }
  for (const h of [4.573, 5.086]) {
    formedTube(
      g,
      h > 5 ? bronze : zinc,
      [
        [-3.818, h, 1.279],
        [1.46, h, 1.279],
        [1.46, h, 0.484],
      ],
      0.027,
      0.087,
      fine ? 16 : 6,
    )
  }
  g.box(runner, [-1.144, 4.047, 1.255], [5.356, 0.113, 0.032], 0.003)
  for (const x of [-2.875, 1.618]) {
    g.beam(steel, [x, 3.88, 0.499], [x, 5.283, 0.363], 0.074, 0.067, 0.008)
    if (x < 0) {
      // Keep the inner gallery clear. The left hanger stays outboard
      // of the rail until the entire walking height has passed.
      g.beam(steel, [x, 3.88, 1.225], [x, 6.499, 1.254], 0.064, 0.062, 0.006)
      g.beam(dog, [x, 6.508, 1.247], [-2.782, 6.552, 0.76], 0.081, 0.101, 0.008)
    } else g.beam(steel, [x, 3.88, 1.225], [x, 5.293, 0.474], 0.074, 0.067, 0.006)
    g.beam(dog, [x, 5.24, 0.507], [x, 5.191, -0.169], 0.097, 0.103, 0.009)
    g.box(steel, [x, 3.874, 1.204], [0.224, 0.111, 0.148], 0.009)
    g.box(pump, [x, 3.892, 0.49], [0.217, 0.122, 0.159], 0.009)
    if (fine) {
      nut(g, [x, 3.874, 1.278], front, 0.028, true)
      g.band(dog, [x, 5.284, 0.417], -0.091, 0.079, 0.104, 0, 0.011, 18, lateral)
    }
  }
  // Two clips and a captive tag keep the motor isolated during inspection.
  const plate: V = [-2.339, 4.878, 1.296]
  g.box(charcoal, plate, [0.512, 0.409, 0.047], 0.007)
  g.box(primer, add(plate, [0, 0.012, 0.024]), [0.459, 0.341, 0.023], 0.007)
  if (fine) {
    stamp(g, 'F1', add(plate, [0.023, 0.023, 0.0355]), 0.231, lettering, X, Y, 0.0016)
    for (const s of sides) {
      g.box(zinc, add(plate, [0.174 * s, 0.193, 0]), [0.062, 0.122, 0.055], 0.005)
      socketHead(g, add(plate, [0.174 * s, 0.214, 0.0275]), Z, 0.013)
      weep(g, add(plate, [0.199 * s, 0.129, 0.0355]), [0.001, -0.237, 0], Z, 0.022, 7 + s)
    }
    for (let i = 0; i < 7; i++) {
      const x = -1.859 + i * 0.226
      scuff(g, [x, 4.04, 1.271], [x + 0.157, 4.081, 1.271], Z, 0.004, 41 + i)
    }
  }
}

// A sprung drop shutter breaks the air path into the receiving stack.
// The unpowered blade sits at its hard stop. Three dog latches prevent
// opening the maintenance side while the auger is turning.
function firebreak(g: Shell, fine: boolean) {
  const p: V = [2.182, 5.55, -0.066],
    n = fine ? 36 : 10
  for (const s of sides) {
    const x = 2.182 + 0.261 * s
    g.band(dog, spine, x - 0.083, x + 0.086, 0.48, 0.287, 0.027, n, lateral)
    g.band(steel, spine, x - 0.051, x - 0.011, 0.513, 0.45, 0.008, n, lateral)
    g.box(fire, [x, 5.574, 0.375], [0.176, 1.094, 0.153], 0.016)
    if (!fine) continue
    for (let j = 0; j < 6; j++) {
      const y = 5.137 + j * 0.178
      nut(g, [x, y, 0.4515], front, 0.028, true)
      if (j % 3 === 1) weep(g, [x, y - 0.016, 0.4515], [0.007, -0.137, 0], Z, 0.037, 29 + j + s)
    }
  }
  g.loft(
    iron,
    [
      [-0.627, 0.193, 0.408, 0.037],
      [-0.544, 0.237, 0.504, 0.049],
      [0.871, 0.23, 0.505, 0.048],
      [0.913, 0.212, 0.463, 0.027],
    ],
    p,
    vertical,
  )
  g.box(oxide, [2.182, 6.434, -0.073], [0.516, 0.115, 1.048], 0.017)
  const stem: V = [2.182, 6.398, -0.058]
  g.band(zinc, stem, 0.011, 0.202, 0.082, 0, 0.012, n, vertical)
  g.band(tar, stem, 0.167, 0.231, 0.131, 0, 0.013, n, vertical)
  // The rim can be reached from the service catwalk with the shutter
  // closed. The witness flag is mounted on the keyed centre shaft.
  g.band(fire, stem, 0.202, 0.249, 0.27, 0.238, 0.009, n, vertical)
  for (let i = 0; i < 5; i++) {
    const a = (tau * i) / 5
    g.pipe(
      primer,
      polar(stem, vertical, 0.214, a, 0.06),
      polar(stem, vertical, 0.226, a, 0.258),
      0.016,
      fine ? 12 : 6,
    )
  }
  const box: V = [2.174, 5.566, 0.474]
  milled(g, charcoal, box, 0.449, 0.859, 0.174, 0.049, 0.014, fine ? 4 : 1)
  milled(g, fire, add(box, [0, 0.036, 0.086]), 0.405, 0.706, 0.089, 0.035, 0.009, fine ? 4 : 1)
  g.box(carbon, add(box, [0, 0.082, 0.132]), [0.279, 0.388, 0.031], 0.013)
  g.box(steel, add(box, [0.009, 0.075, 0.153]), [0.049, 0.334, 0.031], 0.008)
  g.box(ivory, add(box, [0.004, -0.045, 0.179]), [0.164, 0.046, 0.043], 0.009)
  if (!fine) return
  nut(g, add(stem, [0, 0.231, 0]), vertical, 0.046, true)
  for (const s of sides) {
    const x = box[0] + s * 0.164
    for (const t of sides) socketHead(g, [x, box[1] + 0.031 + t * 0.276, 0.6045], Z, 0.014)
    for (let i = 0; i < 9; i++) {
      const left = box[0] + s * 0.071
      g.box(steel, [left, box[1] - 0.086 + i * 0.041, 0.622], [i % 3 ? 0.039 : 0.072, 0.005, 0.004])
    }
    formedTube(
      g,
      steel,
      [
        [x, 5.196, 0.421],
        [x, 5.146, 0.69],
        [x, 5.83, 0.69],
        [x, 5.99, 0.444],
      ],
      0.019,
      0.077,
      12,
    )
  }
  stamp(g, 'F2', add(box, [-0.013, 0.325, 0.1305]), 0.076, lettering, X, Y, 0.0016)
  weld(g, [1.965, 6.478, 0.451], [2.339, 6.478, 0.451], Z, 0.0064, 21)
  const solenoid: V = [2.306, 5.519, -0.619]
  g.box(enamel, solenoid, [0.213, 0.672, 0.206], 0.024)
  for (let h = 0; h < 6; h++)
    g.box(steel, add(solenoid, [0, -0.197 + h * 0.062, -0.103]), [0.17, 0.018, 0.039], 0.005)
  formedTube(
    g,
    loom,
    [
      [2.31, 5.752, -0.613],
      [2.31, 6.05, -0.83],
      [2.274, 6.288, -0.427],
    ],
    0.027,
    0.109,
    11,
  )
}

// Transverse speed reducer. The reaction saddle braces directly into the
// right cheek of the fire gate, outside the sweep of the last flight.
function reduction(g: Shell, fine: boolean) {
  const n = fine ? 32 : 9
  const p: V = [1.764, 5.55, -0.066],
    q: V = [2.543, 4.623, 0.018]
  g.band(zinc, p, -0.091, 0.128, 0.314, 0.081, 0.016, n, lateral)
  g.band(heat, p, -0.104, -0.066, 0.153, 0.104, 0.011, n, lateral)
  g.band(steel, p, 0.086, 0.114, 0.275, 0.195, 0.006, n, lateral)
  const span = Math.hypot(...sub(q, p)),
    frame = along(p, q)
  g.loft(
    enamel,
    [
      [0, 0.182, 0.279, 0.048],
      [0.273, 0.207, 0.284, 0.034],
      [0.566, 0.134, 0.19, 0.021],
      [span - 0.236, 0.251, 0.296, 0.043],
      [span, 0.281, 0.303, 0.031],
    ],
    p,
    frame,
  )
  g.box(dog, q, [0.753, 0.443, 0.686], 0.039)
  g.band(iron, q, 0.285, 0.418, 0.219, 0, 0.023, n, front)
  kingpin(g, add(q, [0, 0, 0.405]), front, 0.193, fine, primer)
  const motor: V = add(q, [0.324, -0.024, -0.044])
  g.band(steel, motor, 0.006, 0.164, 0.207, 0, 0.009, n, lateral)
  g.band(tar, motor, 0.129, 0.644, 0.164, 0, 0.017, n, lateral)
  g.band(enamel, motor, 0.615, 0.733, 0.191, 0, 0.022, n, lateral)
  g.band(charcoal, motor, 0.695, 0.761, 0.157, 0, 0.018, n, lateral)
  const ribs = fine ? 24 : 9
  for (let j = 0; j < ribs; j++) {
    const a = (tau * j) / ribs
    g.beam(
      j % 7 ? zinc : oxide,
      polar(motor, lateral, 0.152, a, 0.174),
      polar(motor, lateral, 0.629, a, 0.174),
      0.032,
      0.029,
      0.004,
    )
  }
  g.beam(runner, [3.331, 4.691, -0.133], [3.111, 5.406, -0.195], 0.119, 0.086, 0.013)
  if (!fine) return
  // Cooling guard and high-torque return line, guarded on the rear side.
  boltRing(g, motor, lateral, 0.164, 0.193, 12, 0.011)
  for (let i = -6; i <= 6; i++) {
    const h = i * 0.019,
      z = Math.sqrt(0.134 ** 2 - h * h)
    g.pipe(steel, add(motor, [0.762, h, -z]), add(motor, [0.762, h, z]), 0.006, 7)
  }
  const label: V = [2.515, 4.551, -0.338]
  g.box(steel, label, [0.533, 0.206, 0.056], 0.012)
  stamp(g, '312', add(label, [0, 0.01, -0.028]), 0.113, lettering, aft[1], Y, 0.0018)
  for (const s of sides)
    for (const t of sides) socketHead(g, add(label, [0.224 * s, 0.066 * t, -0.028]), aft[0], 0.013)
  formedTube(
    g,
    loom,
    [
      [2.682, 4.589, -0.211],
      [2.668, 4.492, -0.472],
      [2.516, 5.38, -0.672],
      [2.332, 5.519, -0.642],
    ],
    0.029,
    0.089,
    13,
  )
  formedTube(
    g,
    heat,
    [
      [2.345, 4.721, 0.259],
      [2.18, 4.649, 0.443],
      [1.836, 5.17, 0.451],
      [1.922, 5.222, 0.219],
    ],
    0.031,
    0.103,
    12,
  )
  g.pipe(heat, add(q, [-0.176, -0.182, 0.036]), add(q, [-0.176, -0.336, 0.036]), 0.071, 24)
  nut(g, add(q, [-0.176, -0.336, 0.036]), down, 0.051, true)
}

// Trapped fines are deepest where the water jacket leaves the far side
// cold. Keep all buildup outside the 614 mm swept blade diameter. The
// inspection wings have mineral scale tracing their run-off channels.
function residue(g: Shell) {
  const ash = metal.grit(0x574f42)
  for (const [a, b] of [
    [-2.749, -0.816],
    [-0.661, 1.218],
  ]) {
    const film = Array.from({ length: 117 }, (_, i) => {
      const t = i / 116,
        x = a + t * (b - a)
      return Array.from({ length: 15 }, (_, j) => {
        const u = j / 14
        const edge = 0.046 * Math.sin(x * 5.387) + 0.017 * Math.cos(x * 53.227)
        const theta = 2.603 + 1.169 * u + edge
        const wave = Math.cos(i * 7.381 + j * 4.813) * 0.0024 + 0.0032 * Math.sin(17 * x + theta * 15)
        const border = 0.039 * Math.max(0, 1 - 8 * Math.min(t, 1 - t, u, 1 - u))
        const r = 0.326 + wave + border + 0.003 * Math.cos(11 * x)
        return polar(spine, lateral, x, theta, r)
      })
    })
    skin(
      g,
      film,
      (i, j) =>
        shade(ash, 0.83 + 0.14 * Math.sin(i * 3.757 + j * 93.44) - 0.119 * Math.cos(j * 9 + i * 0.781)),
      false,
      true,
    )
    const lip = polar(spine, lateral, 0, 2.478, 0.391)
    for (let i = 0; i < 9; i++) {
      const x = a + 0.062 + (i * (b - a - 0.17)) / 9
      weep(g, [x, lip[1] + 0.025, lip[2] + 0.0605], [0.009, -0.049, 0], Z, 0.036, i)
      scuff(
        g,
        [x + 0.024, lip[1] - 0.014, lip[2] + 0.0605],
        [x + 0.099, lip[1] - 0.006, lip[2] + 0.0605],
        Z,
        0.005,
        18 + i,
      )
    }
  }
  const pivot: V = [0, 5.979, 0.017]
  for (let i = 0; i < 17; i++) {
    const x = -2.6874 + i * 0.23
    g.band(i % 6 === 4 ? oxide : iron, pivot, x, x + 0.018, 0.055, 0.042, 0.002, 16, lateral)
  }
}
