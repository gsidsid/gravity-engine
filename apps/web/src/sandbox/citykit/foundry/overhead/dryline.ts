// A dry grit circuit for districts where cooling water is unavailable.
// A centrifugal pre-separator takes clinker out of the flow before an
// offset battery of pleated cartridges. Both fines pots unbolt from below.
import { add, along, mul, sub, X, Y, Z, type V, type Shell } from '../../../vessel/geometry'
import { formedTube, metal, milled } from '../../../port/metalwork'
import { stamp } from '../../civic/joinery.ts'
import { front, lateral, shade, sides, socketHead, steel, tau, vertical } from '../form.ts'
import { scuff, weep, weld } from '../wear.ts'
import { ashEnd, ashSeat, inward, throat } from './breech.ts'
import {
  aft,
  boltRing,
  bronze,
  charcoal,
  dog,
  down,
  heat,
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
  tar,
  zinc,
} from './hardware.ts'

const funnel: V = [-1.39, 0, 0.292]
const chamber: V = [1.331, 0, -0.298]
const rust = metal.grit(0x75513b)
const gut = metal.grit(0x46453c)
const raw = metal.enamel(0x675144)
const clinker = metal.satin(0x514136)
const basalt = metal.grit(0x41403b)
const zincAsh = metal.satin(0x76776f)
const dirty = metal.ceramic(0x8e846f)
const ceramic = metal.ceramic(0xb2a595)
const contact = metal.optic(0xe59f69)

function feeding(g: Shell, fine: boolean) {
  const n = fine ? 40 : 12
  for (const s of sides) {
    const p = ashEnd(s),
      axis = inward(s)
    throat(g, s, fine)
    g.turn(
      zincAsh,
      p,
      [
        [0.41, 0.193],
        [0.403, 0.266],
        [0.424, 0.313],
        [0.536, 0.334],
        [0.739, 0.296],
        [0.814, 0.261],
        [1.68, 0.265],
        [1.807, 0.229],
        [1.809, 0.168],
        [0.405, 0.167],
      ],
      n,
      axis,
    )
    for (const x of [0.471, 0.815, 1.471]) {
      g.band(clinker, p, x, x + 0.057, x < 0.5 ? 0.376 : 0.304, 0.243, 0.011, n, axis)
      if (fine) boltRing(g, p, axis, x + 0.057, x < 0.5 ? 0.345 : 0.277, 8, 0.014, 0.43)
    }
    g.loft(
      raw,
      [
        [1.53, 0.234, 0.233, 0.082],
        [1.792, 0.254, 0.263, 0.048],
        [2.092, 0.238, 0.275, 0.033, 0.04, -0.028 * s],
        [2.335, 0.187, 0.267, 0.047, 0.044, -0.041 * s],
      ],
      p,
      axis,
    )
  }
  // Off-axis entry through the back of the cone. The widening chamber
  // encourages the grit to drop towards the ceramic throat liner.
  const origin: V = [funnel[0], 5.866, funnel[2]]
  g.loft(
    raw,
    [
      [-0.508, 0.142, 0.204, 0.018, -0.254, -0.141],
      [-0.222, 0.205, 0.207, 0.035, -0.114, -0.063],
      [0.012, 0.183, 0.204, 0.027],
    ],
    origin,
    lateral,
  )
  const pipe: V[] = [
    [-1.397, 6.043, 0.292],
    [-1.397, 6.522, 0.292],
    [-0.468, 6.54, 0.292],
    [0.179, 6.112, -0.213],
    [1.232, 6.112, -0.231],
  ]
  formedTube(g, clinker, pipe, 0.245, 0.329, fine ? 30 : 11)
  const a = pipe[2],
    b = pipe[3],
    axis = along(a, b)
  const l = Math.hypot(...sub(b, a))
  g.band(dirty, a, l * 0.16, l * 0.78, 0.291, 0.206, 0.032, n, axis)
  for (const r of [0.183, 0.699]) {
    g.band(gut, a, l * r, l * (r + 0.059), 0.332, 0.254, 0.012, n, axis)
    if (fine) boltRing(g, a, axis, l * (r + 0.059), 0.304, 8, 0.014)
  }
  g.band(steel, [-1.017, 6.525, 0.292], -0.051, 0.062, 0.289, 0.233, 0.017, n, lateral)
  g.band(steel, [0.612, 6.112, -0.225], -0.051, 0.062, 0.277, 0.226, 0.017, n, lateral)
}

function separator(g: Shell, fine: boolean) {
  const n = fine ? 60 : 16
  // Pyrolytic lining, ceramic cone and a rolling seam close around a
  // narrow, independently gated trap. Repair sheets follow the taper.
  g.turn(
    raw,
    funnel,
    [
      [4.178, 0],
      [4.178, 0.216],
      [4.261, 0.263],
      [4.453, 0.307],
      [5.101, 0.561],
      [5.263, 0.59],
      [5.968, 0.593],
      [6.031, 0.563],
      [6.119, 0.387],
      [6.15, 0.303],
      [6.152, 0],
    ],
    n,
    vertical,
  )
  g.band(charcoal, funnel, 4.157, 4.29, 0.276, 0, 0.016, n, vertical)
  g.band(heat, funnel, 4.251, 4.294, 0.296, 0.221, 0.009, n, vertical)
  const sections = fine ? 21 : 11
  for (let k = 0; k < sections; k++) {
    const a = (tau * (k + 0.127)) / sections
    const p = polar(funnel, vertical, 4.424, a, 0.302),
      q = polar(funnel, vertical, 5.116, a, 0.561)
    g.beam(k % 3 ? dirty : zincAsh, p, q, 0.026, 0.049, 0.004)
  }
  for (const [h, r] of [
    [4.441, 0.334],
    [5.125, 0.607],
    [5.637, 0.619],
    [5.96, 0.627],
  ]) {
    g.band(
      h === 5.637 ? clinker : basalt,
      funnel,
      h - 0.041,
      h + 0.042,
      r,
      r - 0.077,
      0.006,
      n,
      vertical,
    )
    g.band(zincAsh, funnel, h - 0.016, h + 0.018, r + 0.011, r - 0.016, 0.003, n, vertical)
    if (!fine) continue
    for (let j = 0; j < 13; j++) {
      const a = (tau * (j + 0.13)) / 13
      const p = polar(funnel, vertical, h, a, r + 0.009)
      socketHead(g, p, [Math.cos(a), 0, -Math.sin(a)], 0.014, dog)
    }
  }
  g.band(dog, funnel, 6.113, 6.237, 0.325, 0.219, 0.019, n, vertical)
  g.band(heat, funnel, 6.174, 6.223, 0.337, 0.303, 0.006, n, vertical)
  // Worn sliding gate with an offset cam. The cup slides axially down,
  // independent of the plate retained above it.
  const gate = add(funnel, [0, 4.166, 0])
  g.box(gut, gate, [0.787, 0.139, 0.563], 0.026)
  g.band(zincAsh, funnel, 3.978, 4.162, 0.173, 0, 0.018, n, vertical)
  g.band(iron, funnel, 3.983, 4.043, 0.201, 0, 0.008, n, vertical)
  g.band(rust, funnel, 3.821, 3.991, 0.278, 0, 0.013, n, vertical)
  g.band(dog, funnel, 3.805, 3.852, 0.258, 0.152, 0.008, n, vertical)
  const cam = add(gate, [-0.342, 0, 0.208])
  g.band(steel, cam, -0.047, 0.129, 0.094, 0, 0.006, n, front)
  kingpin(g, add(cam, [0, 0, 0.122]), front, 0.083, fine, primer)
  g.beam(primer, add(cam, [0, 0, 0.139]), add(cam, [-0.273, 0.292, 0.175]), 0.038, 0.061, 0.008)
  g.pipe(tar, add(cam, [-0.273, 0.292, 0.149]), add(cam, [-0.273, 0.292, 0.343]), 0.034, n)
  if (!fine) return
  boltRing(g, funnel, down, -3.805, 0.213, 9, 0.019, 0.17)
  for (const s of sides) {
    const x = funnel[0] + s * 0.318
    nut(g, [x, 4.0965, funnel[2] - 0.158], down, 0.025, true)
  }
  // Split arc service panel. The material behind the joint is still the
  // continuous cylinder. Water staining runs from the four fixings.
  const plate = add(funnel, [0.066, 5.384, 0.584])
  milled(g, charcoal, plate, 0.557, 0.343, 0.103, 0.017, 0.005, 4)
  g.box(oxide, add(plate, [0, 0, 0.056]), [0.501, 0.294, 0.017], 0.005)
  stamp(g, 'C31', add(plate, [0.008, 0.011, 0.0645]), 0.139, lettering, X, Y, 0.002)
  for (const s of sides) {
    const x = plate[0] + 0.21 * s
    weep(g, [x, 5.477, plate[2] + 0.0645], [-0.006, -0.17, 0], Z, 0.046, 123 + s)
    for (const t of sides) socketHead(g, [x, 5.384 + t * 0.109, plate[2] + 0.0645], Z, 0.018)
  }
  for (let j = 0; j < 12; j++) {
    const a = (tau * j) / 12
    const p = polar(funnel, vertical, 5.926, a, 0.606)
    const q = polar(funnel, vertical, 6.122, a, 0.316)
    g.beam(j === 2 ? primer : zincAsh, p, q, 0.056, 0.042, 0.004)
  }
}

const iron = metal.satin(0x4b4842)
function baghouse(g: Shell, fine: boolean) {
  const base: V = [chamber[0], 4.522, chamber[2]]
  g.loft(
    steel,
    [
      [4.083, 0.192, 0.241, 0.057],
      [4.142, 0.223, 0.248, 0.068],
      [4.461, 0.483, 0.419, 0.073],
      [4.551, 0.518, 0.457, 0.053],
      [4.632, 0.518, 0.456, 0.071],
    ],
    chamber,
    vertical,
  )
  g.box(basalt, base, [1.248, 0.192, 1.049], 0.037)
  g.box(dog, add(base, [0, 0.903, -0.18]), [1.091, 1.877, 0.718], 0.043)
  g.box(oxide, add(base, [0, 0.846, 0.046]), [1.239, 1.56, 0.489], 0.037)
  g.box(clinker, add(base, [0, 1.637, 0]), [1.369, 0.417, 1.105], 0.029)
  const n = fine ? 26 : 9
  for (let j = 0; j < 3; j++) {
    const c = add(base, [(j - 1) * 0.391, 0.142, 0.434])
    g.band(j === 2 ? zinc : dirty, c, 0.026, 1.281, 0.164, 0, 0.019, n, vertical)
    g.band(dog, c, -0.064, 0.117, 0.192, 0, 0.014, n, vertical)
    g.band(frameBrown, c, 1.161, 1.36, 0.191, 0, 0.018, n, vertical)
    for (const h of [0.388, 0.969]) g.band(clinker, c, h, h + 0.048, 0.181, 0.148, 0.007, n, vertical)
    const pleats = fine ? 19 : 7
    for (let i = 0; i < pleats; i++) {
      const a = (Math.PI * (i + 0.34)) / pleats
      const p = polar(c, vertical, 0.071, -a, 0.165)
      const q = polar(c, vertical, 1.195, -a, 0.165)
      g.beam(
        i === 2 ? oxide : shade(ceramic, 0.81 + 0.067 * Math.cos(4 * i + j)),
        p,
        q,
        0.019,
        0.012,
        0.002,
      )
    }
    // Each cartridge can be purged separately. Knurled handles are
    // visible from beneath the bank, and vent into the top chamber.
    g.band(heat, c, -0.114, -0.047, 0.087, 0, 0.009, n, vertical)
    nut(g, add(c, [0, -0.114, 0]), down, 0.053, fine)
  }
  const back = add(base, [0, 0.846, -0.536])
  g.box(charcoal, back, [0.823, 1.412, 0.083], 0.011)
  g.box(raw, add(back, [0, 0, -0.045]), [0.756, 1.331, 0.065], 0.024)
  const count = fine ? 18 : 9
  for (let i = 0; i < count; i++) {
    const y = back[1] - 0.561 + (1.107 * i) / (count - 1)
    g.loft(
      i === 6 ? iron : zinc,
      [
        [-0.306, 0.019, 0.023, 0.005],
        [-0.277, 0.03, 0.047, 0.009],
        [0.277, 0.03, 0.047, 0.009],
        [0.306, 0.019, 0.023, 0.005],
      ],
      [back[0], y, back[2] - 0.081],
      lateral,
    )
  }
  const lower = add(base, [0, -0.433, 0])
  g.box(charcoal, lower, [0.422, 0.126, 0.53], 0.019)
  g.band(steel, lower, 0.032, 0.141, 0.195, 0, 0.017, n, down)
  g.band(heat, lower, 0.129, 0.184, 0.166, 0, 0.009, n, down)
  if (!fine) return
  boltRing(g, lower, down, 0.184, 0.131, 6, 0.018, 0.143)
  for (const s of sides)
    for (const t of sides) socketHead(g, add(back, [s * 0.336, t * 0.619, -0.0775]), aft[0], 0.021)
  const bar = add(base, [0, 1.632, 0.565])
  milled(g, charcoal, bar, 1.062, 0.241, 0.061, 0.016, 0.004, 4)
  g.box(zinc, add(bar, [0.218, 0, 0.032]), [0.444, 0.131, 0.014], 0.004)
  stamp(g, 'F11', add(bar, [0.218, 0, 0.039]), 0.097, basalt, X, Y, 0.0016)
  for (let j = 0; j < 8; j++) {
    const x = bar[0] - 0.466 + 0.047 * j
    g.box(j === 4 ? contact : mill, [x, bar[1], bar[2] + 0.032], [0.021, 0.087, 0.012], 0.002)
  }
  for (const s of sides) {
    const p = add(base, [s * 0.579, 0.86, 0.387])
    formedTube(
      g,
      copperHandle,
      [
        add(p, [0, -0.526, -0.241]),
        add(p, [0, -0.526, 0.213]),
        add(p, [0, 0.46, 0.213]),
        add(p, [0, 0.46, -0.241]),
      ],
      0.022,
      0.079,
      11,
    )
  }
}
const frameBrown = metal.enamel(0x5a4537)
const copperHandle = metal.turned(0x8b7358)

export function dryAsh(g: Shell, fine: boolean) {
  feeding(g, fine)
  separator(g, fine)
  baghouse(g, fine)
  gallows(g, fine)
  purgeRack(g, fine)
}

function gallows(g: Shell, fine: boolean) {
  // Plate girder behind the hot flow, carrying the two independent
  // cyclone drains on triangular bearers. The broad front eyes of the
  // cradles are for removal of the shells without unloading the bridge.
  joist(g, steelBlue, [-2.876, 6.192, -0.983], [2.894, 6.192, -0.983], 0.196, 0.144, 0.024)
  for (const s of sides) {
    const p = ashSeat(s)
    g.box(gut, add(p, [0, -0.061, -0.121]), [0.692, 0.122, 1.464], 0.018)
    g.box(dog, add(p, [0, -0.401, -0.64]), [0.278, 0.661, 0.247], 0.026)
    g.beam(zinc, add(p, [0, -0.081, 0.42]), add(p, [0, -0.692, -0.493]), 0.119, 0.166, 0.011)
    g.beam(copperHandle, add(p, [0, -0.176, -0.458]), add(p, [0, -0.638, 0.293]), 0.091, 0.134, 0.012)
    g.beam(dark, add(p, [0, -0.692, -0.441]), [s * 2.78, 6.192, -1.022], 0.17, 0.21, 0.009)
    const shaft = inward(s),
      q = add(p, [0, -0.714, 0.02])
    g.band(frameBrown, q, -0.157, 0.146, 0.111, 0, 0.012, fine ? 21 : 7, shaft)
    kingpin(g, add(q, mul(shaft[0], 0.141)), shaft, 0.114, fine)
    g.beam(zinc, add(q, [0, 0, 0.214]), add(q, [0, 0, -0.469]), 0.175, 0.19, 0.014)
    g.beam(clinker, q, [s * 2.704, 5.727, -0.066], 0.211, 0.173, 0.017)
    const foot: V = [s === 1 ? 1.341 : -1.414, 5.141, s === 1 ? -0.77 : -0.293]
    const top: V = [2.748 * s, 6.212, -0.793]
    g.beam(dark, top, foot, 0.111, 0.124, 0.009)
    g.beam(frameBrown, foot, [foot[0], 6.247, -0.956], 0.138, 0.114, 0.007)
    g.beam(zinc, foot, add(foot, [0, 0, 0.376]), 0.174, 0.111, 0.011)
    if (!fine) continue
    for (const t of sides)
      for (const j of sides) nut(g, add(p, [t * 0.269, -0.122, -0.121 + j * 0.657]), down, 0.031, true)
    const stay: V = [s * 2.627, 6.288, 0.243]
    const tip: V = s > 0 ? [1.81, 5.811, 0.029] : [-1.768, 5.581, 0.722]
    g.beam(steel, stay, q, 0.069, 0.069, 0.007)
    ram(g, stay, tip, 0.044, zincAsh, true)
    g.band(clinker, tip, -0.061, 0.093, 0.087, 0, 0.009, 18, front)
    socketHead(g, add(tip, [0, 0, 0.093]), Z, 0.027)
  }
  // A folded ceramic sun screen protects the pneumatic cartridge bank.
  const lintel: V = [1.286, 6.569, -0.283]
  for (const s of sides) {
    const x = lintel[0] + s * 0.603
    g.beam(steelBlue, [x, 6.571, -0.953], [x, 6.587, 0.441], 0.075, 0.067, 0.005)
    g.beam(steel, [x, 6.557, 0.24], [x, 6.262, 0.114], 0.071, 0.051, 0.008)
  }
  const blades = fine ? 11 : 7
  for (let i = 0; i < blades; i++) {
    const z = -0.864 + (i * 1.263) / (blades - 1)
    const h = 6.628 - (i % 2) * 0.017
    const b = fine ? 0.066 : 0.106
    g.loft(
      i === 3 ? frameBrown : dirty,
      [
        [-0.842, 0.015, b * 0.793, 0.006, -0.071],
        [-0.715, 0.021, b, 0.004, -0.009],
        [0.617, 0.021, b, 0.004, 0],
        [0.859, 0.014, b * 0.91, 0.006, -0.063],
      ],
      [1.286, h, z],
      lateral,
    )
  }
  if (fine) {
    for (let k = 0; k < 9; k++) {
      const x = -2.587 + k * 0.647
      g.box(steel, [x, 6.191, -1.027], [0.036, 0.167, 0.081], 0.004)
      nut(g, [x, 6.191, -1.0675], aft, 0.017, true)
    }
  }
}

const steelBlue = metal.satin(0x455057)
const dark = metal.satin(0x414446)

function purgeRack(g: Shell, fine: boolean) {
  // A compressed-air backwash skid under the cross-over, away from
  // direct sun. Both pulse pipes can be isolated at the rear shock box.
  const c: V = [-0.218, 5.193, -0.649]
  const n = fine ? 26 : 8
  g.turn(
    steelBlue,
    c,
    [
      [-0.618, 0],
      [-0.583, 0.114],
      [-0.499, 0.184],
      [-0.424, 0.211],
      [0.608, 0.211],
      [0.712, 0.174],
      [0.791, 0.071],
      [0.796, 0],
    ],
    n,
    lateral,
  )
  for (const s of sides) {
    const p = add(c, [0.353 * s + 0.093, 0, 0])
    g.band(heat, p, -0.044, 0.048, 0.23, 0.176, 0.012, n, lateral)
    g.beam(zincAsh, add(p, [0, 0.181, 0]), [p[0], 6.176, -0.961], 0.057, 0.077, 0.008)
    if (fine) {
      g.box(dog, add(p, [0, 0.129, -0.179]), [0.108, 0.364, 0.057], 0.006)
      nut(g, add(p, [0, 0.019, -0.2075]), aft, 0.026, true)
    }
  }
  const pulser: V = [-0.158, 5.212, -0.938]
  g.box(iron, pulser, [0.381, 0.302, 0.341], 0.029)
  g.band(mill, pulser, 0.149, 0.239, 0.117, 0, 0.009, n, aft)
  g.band(oxide, pulser, 0.192, 0.256, 0.099, 0, 0.009, n, aft)
  kingpin(g, add(pulser, [0, 0, -0.256]), aft, 0.079, fine)
  formedTube(
    g,
    bronze,
    [
      [-0.741, 5.196, -0.633],
      [-1.155, 5.203, -0.702],
      [-1.237, 5.391, -0.106],
    ],
    0.047,
    0.167,
    fine ? 14 : 6,
  )
  formedTube(
    g,
    mill,
    [
      [0.473, 5.167, -0.632],
      [0.588, 4.985, -0.63],
      [0.651, 4.816, -0.291],
      [0.908, 4.786, -0.152],
    ],
    0.029,
    0.118,
    fine ? 13 : 6,
  )
  // Manual shutoff wire in its own running eyes.
  const pull: V[] = [
    [-1.693, 4.283, 0.474],
    [-1.61, 4.852, -0.783],
    [-0.707, 5.989, -1.101],
    [2.659, 6.288, -1.073],
  ]
  formedTube(g, loom, pull, 0.014, 0.149, fine ? 12 : 6)
  if (!fine) return
  const line: V[] = [
    [-1.696, 4.309, 0.461],
    [-1.72, 4.899, -0.812],
    [-0.761, 5.879, -1.158],
    [2.704, 6.256, -1.027],
  ]
  formedTube(g, metal.cord(0x674b37), line, 0.02, 0.155, 11)
  const label = add(c, [0.061, -0.07, 0.178])
  g.box(charcoal, label, [0.402, 0.123, 0.042], 0.009)
  stamp(g, '31L', add(label, [0, 0, 0.021]), 0.078, lettering, X, Y, 0.0014)
  for (const s of sides) socketHead(g, add(label, [0.177 * s, 0, 0.021]), Z, 0.013)
  weld(
    g,
    add(pulser, [-0.1905, -0.121, -0.126]),
    add(pulser, [-0.1905, 0.11, -0.126]),
    [-1, 0, 0],
    0.006,
  )
  scuff(g, add(pulser, [0.12, -0.119, -0.1705]), add(pulser, [0.143, -0.037, -0.1705]), aft[0], 0.004)
}
