// Storm runoff reaches the Alpine vessel through replaceable screens.
// The slip cover stands off the wet wall so the water glass remains visible
// and the cartridge tops can be lifted straight up on the service side.
import { add, mul, Y, Z, type Axes, type V } from '../../../vessel/geometry.ts'
import { formedTube, metal } from '../../../port/metalwork.ts'
import { bezier, lateral, socketHead, strand, tau } from '../form.ts'
import { cast, basalt } from '../mineral.ts'
import { scuff, weep, weld } from '../wear.ts'
import { edge, ink, paper, tag, wire, zinc } from './hardware.ts'
import { circle, conduit, emergency, facing, iron, ox, vent } from './field.ts'
import { black, bright, sides, steel, up, front, type Plant } from './stock.ts'

const green = metal.enamel(0x38413e)
const bronze = metal.turned(0x72614f)
const glass = metal.glass(0x41514b)
const pot: V = [-0.614, 0, 0.036]

function shield(p: Plant) {
  const { g, fine } = p
  // Scalloped splash shields rise out of two sloping buttresses rather
  // than forming a second vessel. One guard has been replaced in zinc.
  for (const s of sides) {
    const x = -0.614 + 0.332 * s
    const c: V = [x, 0.599, 0.881]
    cast(g, basalt, c, front, 0.412, 0.567, 0.267, fine, {
      ties: [1, 2],
      batter: s < 0 ? [0.111, 0.066] : [0.066, 0.031],
      lot: 19 + s,
    })
    const toe = add(c, [0, 0.094, -0.013])
    g.box(iron, toe, [0.224, 0.135, 0.069], 0.01)
    g.loft(
      black,
      [
        [0.681, 0.074, 0.055, 0.011],
        [0.894, 0.056, 0.038, 0.009, 0.012 * s],
        [1.965, 0.044, 0.039, 0.007, 0.113 * s, -0.096],
        [2.142, 0.063, 0.055, 0.008, 0.134 * s, -0.131],
      ],
      [x, 0, 0.834],
      [Y, [1, 0, 0], [0, 0, -1]],
    )
    const work: V = [x + 0.128 * s, 2.066, 0.951]
    g.beam(iron, work, add(work, [0, 0.043, -0.357]), 0.119, 0.061, 0.007)
    g.band(iron, work, -0.081, 0.064, 0.066, 0, 0.008, fine ? 20 : 8, front)
    g.band(black, work, 0.048, 0.093, 0.044, 0, 0.006, 6, front)
    const cheek: V = [x + 0.077 * s, 1.473, 0.895]
    const frame: Axes = [Y, [1, 0, 0], [0, 0, -1]]
    g.loft(
      s < 0 ? green : iron,
      [
        [-0.537, 0.082, 0.069, 0.021, -0.047 * s, 0.021],
        [-0.225, 0.086, 0.07, 0.014, -0.031 * s],
        [0.395, 0.062, 0.057, 0.014, 0.037 * s, -0.041],
        [0.476, 0.053, 0.064, 0.012, 0.047 * s, -0.063],
      ],
      cheek,
      frame,
    )
    if (!fine) continue
    socketHead(g, add(work, [0, 0, 0.093]), Z, 0.026)
    for (const t of sides) {
      const bolt = add(toe, [0.078 * t, 0, 0.0345])
      socketHead(g, bolt, Z, 0.017)
      weep(g, bolt, [0.007, -0.055, 0], Z, 0.013, 91 + t)
    }
    const a = add(cheek, [0.037 * s, 0.366, 0.098])
    const b = add(cheek, [-0.026 * s, -0.156, 0.075])
    g.beam(black, a, b, 0.081, 0.036, 0.005)
    g.pipe(s < 0 ? bronze : steel, add(a, [0, 0, 0.016]), add(b, [0, 0, 0.016]), 0.022, 11)
    for (const cap of [a, b]) {
      g.band(black, cap, -0.036, 0.026, 0.073, 0, 0.007, 11, front)
      socketHead(g, add(cap, [0, 0, 0.026]), Z, 0.022)
    }
  }
  const c: V = [-0.637, 2.093, 0.943]
  g.loft(
    green,
    [
      [-0.524, 0.038, 0.102, 0.012, 0.032, -0.037],
      [-0.113, 0.082, 0.09, 0.012],
      [0.157, 0.068, 0.087, 0.011, 0.016],
      [0.539, 0.033, 0.104, 0.009, 0.027, -0.027],
    ],
    c,
    lateral,
  )
  g.box(iron, add(c, [0, 0.042, 0.073]), [0.61, 0.053, 0.023], 0.006)
  g.box(black, add(c, [0, -0.013, 0.084]), [0.351, 0.113, 0.024], 0.009)
  if (fine) tag(p, add(c, [0, -0.014, 0.101]), 0.276, 'F-1')
  // Retaining saddle for the blowdown hose, closed on its dry side.
  const yoke: V = [-0.786, 0.493, 0.921]
  g.beam(black, add(yoke, [-0.091, 0, -0.108]), add(yoke, [0.122, 0, -0.008]), 0.067, 0.048, 0.005)
  g.pipe(
    steel,
    add(yoke, [0.094, -0.026, -0.121]),
    add(yoke, [0.094, 0.057, 0.003]),
    0.027,
    fine ? 14 : 8,
  )
  if (!fine) return
  const loop = bezier(
    [-0.665, 0.534, 0.923],
    [-0.454, 0.467, 1.086],
    [-0.432, 0.671, 0.944],
    [-0.281, 0.673, 0.895],
    24,
  )
  strand(g, wire, loop, 0.013, 9)
  const flange: V = [-0.674, 0.543, 0.926]
  g.band(iron, flange, -0.029, 0.031, 0.029, 0, 0.004, 10, front)
  for (const s of sides) {
    const a = add(c, [s * 0.245, 0.042, 0.0845])
    socketHead(g, a, Z, 0.01)
    scuff(g, add(c, [s * 0.129, 0.033, 0.0845]), add(c, [s * 0.203, 0.034, 0.0845]), Z, 0.006, s + 75)
  }
}

function rinse(p: Plant) {
  const { g, fine, n } = p
  const hood: V = [0.969, 1.378, 0.541]
  g.loft(
    black,
    [
      [-0.493, 0.041, 0.216, 0.013, 0.012],
      [-0.142, 0.06, 0.268, 0.007, 0.025],
      [0.361, 0.052, 0.279, 0.014, 0.049],
      [0.503, 0.043, 0.269, 0.011, 0.05],
    ],
    hood,
    lateral,
  )
  g.loft(
    green,
    [
      [-0.286, 0.499, 0.025, 0.008, 0.019, 0.064],
      [0.286, 0.536, 0.045, 0.009, 0.038, 0.097],
    ],
    hood,
    front,
  )
  for (const s of sides) {
    const end = add(hood, [0.461 * s, -0.113, -0.116])
    g.beam(iron, end, add(end, [-0.161 * s, -0.109, 0.105]), 0.068, 0.09, 0.005)
    g.beam(iron, end, add(end, [0, 0.184, 0.019]), 0.081, 0.09, 0.008)
    if (fine) socketHead(g, add(hood, [0.442 * s, 0.109, 0.286]), Z, 0.014)
  }
  // Lockout from the dry side and a live sample circuit on the outside.
  const c: V = [1.378, 0.806, 0.075]
  g.box(black, c, [0.309, 0.654, 0.573], 0.013)
  g.box(iron, add(c, [0.138, 0, 0]), [0.095, 0.609, 0.534], 0.009)
  const side = facing(1)
  vent(p, add(c, [0.179, 0, 0]), 0.419, 0.418, 12, green, side)
  g.box(soot, add(c, [0, 0.018, 0.295]), [0.282, 0.536, 0.087], 0.013)
  const base = add(c, [0, 0.101, 0.35])
  g.band(black, base, -0.039, 0.032, 0.084, 0, 0.006, n, front)
  g.band(ox, base, 0.016, 0.075, 0.062, 0, 0.008, 8, front)
  g.box(ink, add(base, [0.016, 0, 0.079]), [0.029, 0.078, 0.032], 0.004)
  const valve: V = [1.432, 1.674, 0.053]
  g.pipe(iron, [1.409, 0.946, 0.05], valve, 0.062, n)
  g.band(iron, valve, -0.111, 0.052, 0.083, 0, 0.009, n, up)
  g.band(bronze, valve, 0.044, 0.134, 0.058, 0, 0.012, n, up)
  g.band(black, valve, 0.111, 0.145, 0.064, 0, 0.005, n, up)
  g.pipe(p.trim, [1.298, 1.642, -0.037], add(valve, [0, -0.044, 0]), 0.041, n)
  g.pipe(steel, [1.358, 1.338, 0.036], [1.503, 1.338, 0.077], 0.086, n)
  const glassAt: V = [1.436, 1.338, 0.116]
  g.band(black, glassAt, -0.094, 0.064, 0.121, 0, 0.009, n, front)
  g.band(zinc, glassAt, 0.042, 0.092, 0.106, 0.074, 0.007, n, front)
  g.band(glass, glassAt, 0.045, 0.088, 0.08, 0, 0.005, n, front)
  conduit(
    p,
    [
      [1.485, 1.64, 0.072],
      [1.529, 1.518, 0.244],
      [1.519, 1.195, 0.253],
      [1.491, 1.044, 0.214],
    ],
    0.019,
    0.081,
  )
  if (!fine) return
  circle(p, glassAt, front, 0.092, 0.09, 7, 0.009)
  tag(p, add(c, [0, -0.121, 0.341]), 0.188, 'F-2')
  for (const s of sides) {
    const pt = add(c, [s * 0.101, -0.17, 0.3385])
    socketHead(g, pt, Z, 0.011)
    weep(g, pt, [0.003, -0.048, 0], Z, 0.01, 85 + s)
  }
  // A roughened, cranked step and locking stops under the instruments.
  g.beam(ink, [0.668, 0.428, 0.692], [1.146, 0.428, 0.693], 0.039, 0.066, 0.004)
  weld(g, [0.862, 0.602, 0.7155], [0.972, 0.602, 0.7155], Z, 0.0033, 62)
  for (let j = 0; j < 6; j++) {
    const top = add(hood, [-0.267 + j * 0.116, 0.107, 0.282])
    g.box(j === 3 ? emergency : edge, top, [0.075, 0.028, 0.024], 0.004)
  }
}

const soot = metal.satin(0x464746)
function shear(p: Plant) {
  const { g, fine, n } = p
  // Pressure transducer below the vent. The armored octagonal motor
  // cap separates vertically through the inspection bands.
  g.band(black, pot, 2.758, 2.989, 0.207, 0.155, 0.011, n, up)
  for (let j = 0; j < 8; j++) {
    const t = (tau * (j + 0.5)) / 8
    const radial: V = [Math.sin(t), 0, Math.cos(t)]
    const at = add(pot, mul(radial, 0.203))
    g.pipe(iron, add(at, [0, 2.716, 0]), add(at, [0, 3.034, 0]), 0.019, 7)
  }
  const side: V = [-1.123, 2.584, 0.082]
  g.beam(soot, add(side, [0, -0.223, 0]), add(side, [0, 0.031, 0]), 0.126, 0.144, 0.008)
  g.band(iron, side, -0.091, 0.121, 0.109, 0, 0.014, n, front)
  g.band(black, side, 0.088, 0.173, 0.097, 0.058, 0.012, n, front)
  g.band(ox, side, 0.099, 0.164, 0.071, 0, 0.008, n, front)
  g.band(bright, side, 0.149, 0.191, 0.041, 0, 0.007, 6, front)
  conduit(
    p,
    [
      [-1.124, 2.598, 0.054],
      [-1.369, 2.588, 0.036],
      [-1.426, 2.422, -0.138],
      [-1.206, 2.024, -0.532],
    ],
    0.021,
    0.067,
  )
  if (!fine) {
    // Preserve the bypass, bleed valve, motor lead and roof return when
    // the seams, stamps and face labels are culled.
    g.band(iron, pot, 2.291, 2.319, 0.761, 0.611, 0.007, 17, up)
    g.band(black, pot, 0.708, 0.751, 0.803, 0.726, 0, 16, up)
    g.box(soot, [-0.477, 1.399, 0.836], [0.104, 0.787, 0.187], 0.011)
    for (let j = 0; j < 6; j++) {
      g.box(paper, [-0.478, 1.111 + j * 0.117, 0.929], [0.048, 0.018, 0.009])
    }
    g.box(soot, [0.617, 0.473, -0.509], [0.962, 0.324, 0.489], 0.023)
    formedTube(
      g,
      steel,
      [
        [-0.609, 0.948, -0.83],
        [0.247, 0.948, -0.829],
        [0.25, 0.659, -0.598],
        [0.982, 0.555, -0.552],
        [1.21, 0.727, -0.552],
      ],
      0.052,
      0.099,
      7,
    )
    for (let j = 0; j < 12; j++) {
      g.box(iron, [-1.304 + j * 0.128, 0.314, 0.733], [0.076, 0.034, 0.169])
    }
    return
  }
  socketHead(g, add(side, [0, 0, 0.191]), Z, 0.022)
  circle(p, side, front, 0.173, 0.078, 5, 0.009)
  const harness: V = [-0.729, 2.654, 0.272]
  g.box(black, harness, [0.172, 0.163, 0.105], 0.014)
  g.box(iron, add(harness, [0, 0.003, 0.056]), [0.141, 0.139, 0.028], 0.008)
  for (const s of sides) socketHead(g, add(harness, [s * 0.049, -0.028, 0.07]), Z, 0.009)
  const base: V = [-0.648, 2.642, 0.326]
  strand(
    g,
    wire,
    bezier(base, [-0.362, 2.643, 0.479], [-0.241, 2.458, 0.622], [-0.192, 2.134, 0.826], 24),
    0.016,
    10,
  )
}

export function wet(p: Plant) {
  shield(p)
  rinse(p)
  shear(p)
}
