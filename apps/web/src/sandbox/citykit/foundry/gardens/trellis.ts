// Hydrostatic orchard for exposed Alpine walks. Three training wires
// terminate on the fixed strut. The taller west end carries individual
// take-up drums, with a spring-loaded arm under the upper bearing.
import { add, type V, X, Y, Z } from '../../../vessel/geometry'
import { metal, formedTube, gland } from '../../../port/metalwork'
import { type Bed, up, out, sides, earth } from './botany.ts'
import { feedPair } from './cultivar.ts'
import { boltGrid, pipe, cloth, iron, brass, gasket, lip, dull, zinc, left, right } from './marsh.ts'
import { cast, basalt, slag } from '../mineral.ts'
import { lateral, socketHead, tau } from '../form.ts'
import { scuff, weep } from '../wear.ts'
const gall = metal.enamel(0x3d4e46)
const slate = metal.grit(0x41443e)
const flange = metal.satin(0x353b39)
const trestle = metal.carbon(0x343b39)
const drum = metal.turned(0x695a46)
const lug = metal.enamel(0x985638)
const bakelite = metal.elastic(0x36302b)
const glass = metal.glass(0x264041)
const spark = metal.optic(0xc1996a)

export function wire(tier: number) {
  return 1.318 + tier * 0.676
}

function media(b: Bed) {
  const { g, fine } = b
  for (const s of sides) {
    const p: V = [s * 1.747, 0, -0.013]
    g.loft(
      gasket,
      [
        [0, 0.667, 0.651, 0.104],
        [0.062, 0.719, 0.657, 0.089],
      ],
      p,
      up,
    )
    g.loft(
      basalt,
      [
        [0.052, 0.717, 0.657, 0.086],
        [0.212, 0.779, 0.773, 0.094],
        [0.344, 0.738, 0.721, 0.072],
      ],
      p,
      up,
    )
    cast(g, s === 1 ? slag : slate, [s * 1.777, 0.319, 0.78], out, 1.38, 0.512, 0.292, fine, {
      batter: [s * 0.063, -s * 0.086],
      ties: [2, 1],
      lot: s + 57,
    })
    g.loft(
      gall,
      [
        [0.246, 1.083, 0.566, 0.226],
        [0.347, 1.139, 0.642, 0.169],
        [0.526, 1.237, 0.699, 0.126],
        [0.591, 1.241, 0.705, 0.114],
      ],
      [s * 1.259, 0, 0.007],
      up,
    )
    // Folded stainless liner and black root barrier. The central joint
    // contains a bridged drain so rainwater cannot linger between bins.
    g.loft(
      flange,
      [
        [0.526, 1.238, 0.703, 0.116],
        [0.554, 1.259, 0.73, 0.112],
        [0.617, 1.251, 0.725, 0.109],
      ],
      [s * 1.269, 0, 0.007],
      up,
    )
    for (const t of sides) {
      const p: V = [s * 1.227, 0.612, t * 0.684]
      g.box(iron, p, [2.416, 0.086, 0.139], 0.012)
      g.box(trestle, [s * 1.239, 0.558, t * 0.674], [2.447, 0.171, 0.076], 0.009)
    }
    const bolster: V = [s * 2.451, 0.581, 0.062]
    g.box(lip, bolster, [0.199, 0.199, 1.489], 0.017)
    g.box(trestle, [s * 2.019, 0.299, -0.568], [0.453, 0.319, 0.433], 0.021)
    const tag: V = [s * 1.992, 0.29, 0.784]
    g.box(trestle, tag, [0.614, 0.271, 0.132], 0.019)
    g.box(gall, add(tag, [0, 0, 0.071]), [0.554, 0.202, 0.046], 0.016)
    const trim = add(tag, [0, 0, 0.089])
    g.box(gasket, trim, [0.38, 0.136, 0.025], 0.007)
    if (s === -1) {
      for (let i = 0; i < 8; i++)
        g.box(
          i % 2 ? pipe : iron,
          add(trim, [-0.146 + 0.041 * i, 0, 0.013]),
          [0.026, 0.112, 0.027],
          0.004,
        )
    } else {
      g.box(glass, add(trim, [-0.026, 0.014, 0.013]), [0.262, 0.064, 0.014], 0.004)
      for (let i = 0; i < 3; i++)
        g.box(
          i === 2 ? spark : brass,
          add(trim, [-0.112 + 0.046 * i, 0.011, 0.021]),
          [0.021, 0.034, 0.009],
        )
      const cap = add(trim, [0.147, 0.004, 0.017])
      g.band(brass, cap, -0.019, 0.03, 0.035, 0, 0.004, 8, out)
      if (fine) g.box(pipe, add(cap, [0, 0, 0.031]), [0.008, 0.029, 0.006])
    }
    if (!fine) continue
    boltGrid(b, add(tag, [0, 0, 0.094]), out, 0.459, 0.128, 0.015)
    const front = add(tag, [s * 0.219, -0.088, 0.094])
    scuff(g, front, add(front, [-s * 0.117, 0.005, 0]), Z, 0.006, 914 + s)
    const plate: V = [s * 2.468, 0.274, 0.329]
    const face = s === 1 ? right : left
    g.box(iron, plate, [0.154, 0.241, 0.478], 0.01)
    const edge = add(plate, [s * 0.077, 0, 0])
    boltGrid(b, edge, face, 0.379, 0.159, 0.016)
    g.box(flange, edge, [0.051, 0.086, 0.292], 0.007)
    for (const j of sides) {
      const corner: V = [s * 2.451, 0.68, 0.062 + j * 0.63]
      socketHead(g, corner, Y, 0.021)
    }
  }
  g.box(trestle, [0, 0.364, -0.037], [2.812, 0.167, 1.1], 0.016)
  g.box(pipe, [0.014, 0.511, 0.019], [0.161, 0.189, 1.321], 0.018)
  g.loft(
    earth,
    [
      [0.573, 2.391, 0.643, 0.117],
      [0.638, 2.366, 0.619, 0.104],
    ],
    [0, 0, 0.008],
    up,
  )
  feedPair(b, -0.497)
}

function drawbar(b: Bed) {
  const { g, fine } = b,
    n = fine ? 17 : 8
  // The buried left service feeds the cleanout strainer. A full bypass
  // descends beneath the picking side and returns on separate hangers.
  const p: V = [-2.394, 0.677, 0.366]
  g.band(flange, p, -0.134, 0.517, 0.128, 0, 0.009, n, up)
  g.band(gall, p, 0.093, 0.341, 0.149, 0.103, 0.012, n, up)
  g.band(brass, p, 0.317, 0.405, 0.173, 0.109, 0.009, n, up)
  g.band(slate, p, 0.46, 0.546, 0.101, 0, 0.008, 9, up)
  for (const [i, z] of [0.113, 0.318].entries()) {
    const h = 0.153 + 0.046 * i
    const stock = i ? cloth : pipe
    formedTube(
      g,
      stock,
      [
        [-1.419, 0.352, z],
        [-1.419, h, z],
        [1.474, h, z],
        [1.474, 0.343, z],
      ],
      0.048,
      0.122,
      n,
    )
    for (const s of sides) {
      const x = s * 0.707
      g.box(iron, [x, 0.238, z], [0.076, 0.232, 0.145], 0.011)
      g.band(brass, [x, h, z], -0.061, 0.064, 0.081, 0.038, 0.009, n, lateral)
      if (fine) gland(g, [x - s * 0.144, h, z], X, 0.048, 13)
    }
  }
  // Hydroponic drip hose and embedded emitters, routed below the low
  // fruiting limbs. The valve stems enter the substrate at every joint.
  formedTube(
    g,
    bakelite,
    [
      [-2.394, 0.897, 0.366],
      [-2.394, 0.898, 0.638],
      [-2.063, 0.898, 0.638],
      [-2.063, 0.699, 0.638],
      [2.104, 0.699, 0.638],
      [2.104, 0.474, 0.638],
    ],
    0.028,
    0.077,
    n,
  )
  for (let k = -4; k <= 4; k++) {
    const x = k * 0.417
    const q: V = [x, 0.699, 0.638]
    g.band(k % 3 === 1 ? drum : iron, q, -0.037, 0.031, 0.041, 0.023, 0.004, 8, lateral)
    g.pipe(flange, add(q, [0, -0.018, -0.008]), add(q, [0, -0.089, -0.079]), 0.016, 6)
  }
  if (!fine) return
  for (let i = 0; i < 10; i++) {
    const a = (tau * i) / 10
    socketHead(g, add(p, [0.149 * Math.cos(a), 0.405, 0.149 * Math.sin(a)]), Y, 0.012)
  }
  const ring = add(p, [0, 0.421, 0.117])
  g.band(gasket, ring, -0.067, 0.054, 0.073, 0, 0.009, 15, out)
  g.band(drum, ring, 0.047, 0.076, 0.057, 0, 0.006, 13, out)
  g.band(glass, ring, 0.069, 0.081, 0.041, 0, 0.004, 16, out)
  g.pipe(lug, add(ring, [0, 0, 0.081]), add(ring, [0.027, 0.016, 0.081]), 0.005, 6)
}

function framework(b: Bed) {
  const { g, fine } = b
  const heel: V = [-2.447, 0.43, -0.485]
  const upright: V = [-2.417, 2.949, -0.612]
  g.beam(flange, heel, upright, 0.211, 0.229, 0.016)
  g.beam(gall, [-2.513, 0.528, 0.373], [-2.414, 2.917, -0.624], 0.191, 0.194, 0.014)
  g.beam(lip, [-2.457, 0.679, -0.571], [-2.513, 1.316, 0.119], 0.16, 0.171, 0.008)
  const head = add(upright, [-0.013, 0.012, 0.032])
  g.loft(
    trestle,
    [
      [-0.173, 0.147, 0.19, 0.026],
      [0.068, 0.189, 0.223, 0.019],
      [0.183, 0.167, 0.188, 0.016],
    ],
    head,
    up,
  )
  g.box(iron, add(head, [0, 0.17, 0.044]), [0.348, 0.067, 0.491], 0.012)
  const pad: V = [2.416, 0.6, -0.348]
  const piercing: V = [2.451, 1.467, -0.705]
  cast(g, slate, piercing, [[0, 0, -1], [-1, 0, 0], Y], 0.51, 1.912, 0.322, fine, {
    batter: [0.037, 0.146],
    ties: [1, 2],
    lot: 147,
  })
  g.loft(
    flange,
    [
      [0, 0.16, 0.256, 0.027],
      [0.716, 0.147, 0.156, 0.019, 0.024, 0.131],
      [1.672, 0.137, 0.154, 0.013, 0.041, 0.113],
      [2.193, 0.083, 0.164, 0.011, 0.058, 0.124],
    ],
    pad,
    up,
  )
  g.box(gall, [2.473, 2.339, -0.483], [0.431, 0.336, 0.439], 0.022)
  g.beam(iron, [2.557, 0.592, 0.39], [2.52, 1.508, -0.468], 0.124, 0.126, 0.011)
  if (!fine) return
  boltGrid(b, add(head, [0, 0.2035, 0.044]), up, 0.23, 0.387, 0.016)
  const panel: V = [2.692, 2.339, -0.483]
  g.box(iron, panel, [0.036, 0.263, 0.354], 0.007)
  boltGrid(b, add(panel, [0.018, 0, 0]), right, 0.271, 0.182, 0.013)
  weep(g, add(panel, [0.018, 0.091, 0.135]), [0, -0.097, -0.003], X, 0.033, 549)
  for (const x of [-2.433, 2.465]) {
    const p: V = [x, 0.742, -0.428]
    g.box(flange, p, [0.395, 0.29, 0.419], 0.013)
    g.box(gall, add(p, [0, -0.112, 0]), [0.441, 0.098, 0.497], 0.011)
    for (const s of sides) socketHead(g, add(p, [s * 0.166, 0, 0.2095]), Z, 0.014)
  }
}

function twine(b: Bed, tier: number) {
  const { g, fine } = b,
    n = fine ? 15 : 7
  const h = wire(tier)
  const at = (x: number): V => [x, h, -0.438]
  g.pipe(zinc, at(-2.393), at(2.452), 0.013, 6)
  // Right-hand screw terminals. The bronze jam nut backs against the
  // face of the cast shoulder. Per-tier offsets clear the upper cap.
  const pin = at(2.37)
  g.band(pipe, pin, -0.144, 0.181, 0.064, 0, 0.006, n, lateral)
  g.band(drum, pin, -0.264, -0.088, 0.042, 0, 0.006, 8, lateral)
  g.band(brass, pin, -0.14, -0.095, 0.067, 0.038, 0.006, 6, lateral)
  g.band(gasket, pin, -0.298, -0.238, 0.054, 0.03, 0.006, 8, lateral)
  const seat = at(2.459)
  g.box(lip, seat, [0.344, 0.149, 0.198], 0.013)
  // Left-hand ratchet, shaft, cable flanges and inspection hub.
  const center: V = [-2.405, h - 0.106, -0.438]
  g.box(flange, add(center, [0, 0, -0.121]), [0.31, 0.33, 0.258], 0.023)
  g.band(iron, center, -0.231, 0.106, 0.102, 0, 0.009, n, out)
  g.band(drum, center, -0.089, 0.091, 0.116, 0.091, 0.006, n, out)
  for (const s of sides) {
    const at = add(center, [0, 0, 0.093 * s])
    g.band(gall, at, -0.031, 0.031, 0.176, 0.061, 0.009, n, out)
  }
  g.band(trestle, center, 0.104, 0.156, 0.094, 0, 0.011, n, out)
  g.band(brass, center, 0.141, 0.179, 0.058, 0, 0.006, 8, out)
  const stop = add(center, [-0.159, 0.066, 0.094])
  g.beam(iron, stop, add(stop, [-0.042, -0.206, -0.026]), 0.052, 0.068, 0.007)
  if (!fine) return
  socketHead(g, add(center, [0, 0, 0.179]), Z, 0.023)
  for (let k = 0; k < 5; k++) {
    const a = (tau * k) / 5 + 0.71
    socketHead(g, add(center, [Math.cos(a) * 0.139, Math.sin(a) * 0.139, 0.124]), Z, 0.013)
    g.band(zinc, pin, -0.224 + 0.017 * k, -0.217 + 0.017 * k, 0.045, 0.038, 0.002, 10, lateral)
  }
  for (let i = -2; i <= 2; i++)
    g.band(dull, center, i * 0.023 - 0.01, i * 0.023 + 0.01, 0.119, 0.097, 0.003, 17, out)
  const face = add(seat, [0, 0, 0.099])
  for (const s of sides) socketHead(g, add(face, [s * 0.118, 0.014, 0]), Z, 0.014)
}

export function trellis(b: Bed) {
  media(b)
  drawbar(b)
  framework(b)
  for (let tier = 0; tier < 3; tier++) twine(b, tier)
}
