// Plateau reclamation trough. The grit screen opens from the service
// landing. A retractable canvas shade keeps wind off the reed crowns.
import { add, along, mul, X, Y, Z, type V } from '../../../vessel/geometry'
import { metal, formedTube } from '../../../port/metalwork'
import { type Bed, sides, out, up, shade, polar, blade, between } from './botany.ts'
import { cast, basalt } from '../mineral.ts'
import { skin, socketHead, tau, lateral, strand } from '../form.ts'
import { scuff, weep, weld } from '../wear.ts'
import {
  amber,
  brass,
  boltGrid,
  clay,
  cloth,
  dull,
  facingBack,
  gasket,
  iron,
  inlets,
  jet,
  left,
  lip,
  mirror,
  pipe,
  tussock,
  zinc,
} from './marsh.ts'
import { stone } from './wetland.ts'

const charcoal = metal.satin(0x333333)
const red = metal.enamel(0x70402b)
const grating = metal.grit(0x4b4540)
const natural = metal.ceramic(0x9a7156)
const black = metal.elastic(0x252322)
const hemp = metal.cord(0x675948)
const oxide = metal.grit(0x775236)
const alloy = metal.turned(0x7d7263)
const lipseal = metal.satin(0x594b43)
const signal = metal.optic(0xb7834c)
const span = 1.408,
  run = 1.729
const origin: V = [-0.369, 0, -0.031]
const c = (x: number, y: number, z: number) => add(origin, [x, y, z])

function channel(b: Bed) {
  const { g, fine } = b
  // Lower V of the trough bears on two independent drainage skids.
  for (const s of sides) {
    const skid = c(s * 1.04, 0, 0)
    g.loft(
      iron,
      [
        [0, 0.154, 1.811, 0.051],
        [0.069, 0.161, 1.824, 0.063],
        [0.164, 0.118, 1.686, 0.033],
      ],
      skid,
      up,
    )
    const beam = c(s * 1.171, 0.149, 0)
    g.box(grating, beam, [0.478, 0.132, 3.496], 0.019)
  }
  g.loft(
    lipseal,
    [
      [0.157, 1.196, 1.607, 0.088],
      [0.301, 1.371, 1.74, 0.111],
      [0.389, 1.475, 1.767, 0.06],
      [0.464, 1.383, 1.728, 0.039],
    ],
    origin,
    up,
  )
  mirror(b, c(0, 0.508, 0), 2 * span + 0.036, 2 * run + 0.026, [0.787, -0.974])
  for (const s of sides) {
    const z = s * (run + 0.079)
    g.loft(
      s < 0 ? iron : lip,
      [
        [-1.526, 0.127, 0.11, 0.008],
        [1.572, 0.127, 0.11, 0.009],
      ],
      c(0, 0.491, z),
      lateral,
    )
    g.box(dull, c(0, 0.603, z), [3.072, 0.052, 0.146], 0.006)
    const post = c(s * (span + 0.089), 0.482, 0)
    g.box(iron, post, [0.234, 0.266, run * 2 + 0.221], 0.027)
    g.box(zinc, add(post, [0, 0.123, 0]), [0.172, 0.06, run * 2 + 0.21], 0.011)
    if (!fine) continue
    for (let j = -3; j <= 3; j++) {
      const heel = add(post, [0, 0.148, 0.496 * j])
      g.box(graphite, heel, [0.217, 0.048, 0.107], 0.006)
      socketHead(g, add(heel, [0, 0.024, 0]), Y, 0.015)
    }
  }
  // The handrail stops short of the removable strainer. A pair of
  // asymmetrical poured returns protect the flanges from cart impacts.
  cast(g, basalt, c(-0.902, 0.385, 1.986), out, 1.357, 0.756, 0.329, fine, {
    ties: [2, 2],
    lot: 23,
    batter: [0.18, 0.017],
  })
  cast(g, clay, c(1.184, 0.348, 1.958), out, 0.924, 0.682, 0.34, fine, {
    ties: [2, 1],
    lot: 83,
    batter: [0.016, 0.039],
  })
  const outlet = c(0.245, 0.334, 1.913)
  const front = (x: number, y: number, z: number) => add(outlet, [x, y, z])
  g.loft(
    lipseal,
    [
      [-0.562, 0.228, 0.166, 0.023, 0.033],
      [0.43, 0.277, 0.153, 0.024],
      [0.516, 0.252, 0.128, 0.021],
    ],
    front(0, 0, -0.026),
    lateral,
  )
  g.box(black, front(0.018, 0.034, 0.126), [0.827, 0.379, 0.098], 0.026)
  const count = fine ? 14 : 9
  for (let j = 0; j < count; j++) {
    const x = -0.337 + (0.723 * j) / (count - 1)
    g.loft(
      j === 3 ? oxide : lead,
      [
        [-0.151, 0.011, 0.047, 0.003, -0.008],
        [0.151, 0.012, 0.038, 0.003, 0.008],
      ],
      front(x, 0.039, 0.172),
      up,
    )
  }
  g.box(charcoal, front(0.036, 0.203, 0.184), [0.888, 0.068, 0.104], 0.011)
  g.box(zinc, front(0.035, -0.146, 0.169), [0.806, 0.047, 0.079], 0.008)
  const catchUp = front(0.287, 0.213, 0.112)
  g.band(oxide, catchUp, -0.088, 0.146, 0.086, 0, 0.008, fine ? 19 : 8, out)
  g.band(iron, catchUp, 0.132, 0.166, 0.063, 0, 0.004, 6, out)
  const seat = c(-0.786, 0.737, 1.764)
  g.box(iron, seat, [1.105, 0.083, 0.397], 0.009)
  for (let j = 0; j < 5; j++) {
    const p = add(seat, [0, 0.049, (j - 2) * 0.068])
    g.box(j === 1 ? natural : grating, p, [0.986, 0.047, 0.058], 0.007)
  }
  if (!fine) return
  const clamp = c(-0.485, 0.38, 1.981)
  g.box(lead, clamp, [0.103, 0.53, 0.092], 0.011)
  for (const t of sides) {
    const a = add(clamp, [0, 0.19 * t, 0.046])
    socketHead(g, a, Z, 0.019)
    weep(g, a, [0.013, -0.16, 0], Z, 0.029, 9 + t)
  }
  socketHead(g, add(catchUp, [0, 0, 0.166]), Z, 0.021)
  for (let j = 0; j < 8; j++) {
    const p = front(-0.316 + 0.094 * j, -0.147, 0.209)
    socketHead(g, p, Z, 0.011)
  }
  weld(g, c(-0.381, 0.739, 1.9625), c(-0.711, 0.739, 1.9625), Z, 0.007)
}

const graphite = metal.carbon(0x393838)
function gallery(b: Bed) {
  const { g, fine } = b
  // Slatted landing, folded channels and a free outboard service strip.
  const spine: V = [1.557, 0, -0.142]
  const at = (x: number, y: number, z: number) => add(spine, [x, y, z])
  for (const t of sides) {
    const plate = at(0, 0, 1.341 * t)
    g.box(charcoal, add(plate, [0, 0.051, 0]), [0.915, 0.102, 0.294], 0.021)
    g.loft(
      iron,
      [
        [0.087, 0.382, 0.123, 0.02],
        [0.308, 0.317, 0.079, 0.012],
        [0.546, 0.394, 0.088, 0.012],
      ],
      plate,
      up,
    )
    if (fine)
      for (const s of sides) {
        const p = add(plate, [s * 0.411, 0.102, 0.041])
        g.band(lip, p, -0.007, 0.043, 0.036, 0, 0.004, 6, up)
        socketHead(g, add(p, [0, 0.043, 0]), Y, 0.017)
      }
  }
  for (const s of sides) {
    const side = at(s * 0.357, 0.572, 0)
    g.box(graphite, side, [0.094, 0.127, 3.501], 0.012)
    g.box(lead, add(side, [0, -0.042, 0]), [0.121, 0.037, 3.549], 0.007)
    g.box(iron, add(side, [0, 0.058, 0]), [0.118, 0.044, 3.517], 0.005)
  }
  const n = fine ? 51 : 27
  for (let i = 0; i < n; i++) {
    const z = -1.713 + (3.423 * i) / (n - 1)
    g.box(i % 7 === 0 ? lipseal : iron, at(0, 0.648, z), [0.798, 0.057, 2.719 / n], 0.004)
    if (fine)
      for (const t of sides) g.box(grating, at(0.167 * t, 0.679, z), [0.311, 0.011, 0.027], 0.002)
  }
  for (const t of sides) {
    const tread = at(0, 0.397, 1.822 * t)
    g.box(lip, tread, [0.771, 0.116, 0.292], 0.023)
    g.beam(iron, add(tread, [-0.231, -0.026, 0]), at(-0.268, 0.32, 1.319 * t), 0.069, 0.119)
    g.beam(iron, add(tread, [0.231, -0.026, 0]), at(0.268, 0.32, 1.319 * t), 0.069, 0.119)
    for (const x of [-0.218, 0, 0.218])
      g.box(x === 0 ? amber : grating, add(tread, [x, 0.059, 0.01 * t]), [0.156, 0.02, 0.176], 0.006)
  }
  const rail: V[] = [
    at(0.344, 0.597, -1.393),
    at(0.375, 1.63, -1.501),
    at(0.384, 1.631, 1.23),
    at(0.358, 0.571, 1.364),
  ]
  formedTube(g, pipe, rail, 0.042, 0.161, fine ? 16 : 7)
  const edge = at(0.371, 0.917, -0.233)
  g.pipe(iron, add(edge, [-0.023, -0.283, 0]), add(edge, [0.012, 0.716, 0]), 0.036, fine ? 17 : 7)
  g.pipe(iron, at(0.376, 1.12, -1.454), at(0.36, 1.125, 1.324), 0.024, fine ? 14 : 6)
  if (!fine) return
  for (const p of [rail[0], rail[3]]) {
    g.band(lead, p, -0.017, 0.151, 0.084, 0, 0.008, 16, up)
    g.band(amber, p, 0.111, 0.142, 0.095, 0.072, 0.004, 18, up)
  }
  for (let i = 0; i < 7; i++) {
    const p = at(0.38, 1.632, 0.391 + i * 0.083)
    g.band(i === 2 ? alloy : black, p, -0.037, 0.034, 0.053, 0.037, 0.004, 16, out)
  }
}
const lead = metal.satin(0x625c56)

function marsh(b: Bed) {
  tussock(b, [-1.267, 0.512, -0.994], 1.316, 3)
  tussock(b, [-0.866, 0.503, -1.322], 1.049, 7)
  tussock(b, [-0.298, 0.517, -1.041], 1.387, 4)
  tussock(b, [-1.371, 0.512, -0.207], 1.073, 2)
  tussock(b, [-0.554, 0.509, 0.271], 1.11, 24)
  tussock(b, [-0.047, 0.523, 0.601], 0.847, 17)
  tussock(b, [0.513, 0.512, 0.907], 0.991, 11)
  for (let i = 0; i < (b.fine ? 18 : 9); i++) {
    const j = 2.399 * i
    const q: V = [-1.365 + 0.29 * Math.cos(j), 0.508, 0.714 + 0.591 * Math.sin(j)]
    stone(b, q, 0.196 + 0.089 * Math.cos(j * 1.61), 58 + i)
    for (let k = 0; k < (b.fine ? 4 : 2); k++) {
      const a = k * 2.4 + j
      blade(
        b,
        b.leaves[(k + 1) % 3],
        b.leaves[0],
        add(q, polar(a, 0.031, -0.002)),
        a,
        0.133 + 0.084 * Math.cos(a),
        0.113 + 0.076 * Math.sin(a),
        0.086,
        0.029,
        0.62,
        false,
      )
    }
  }
}
export function cistern(b: Bed) {
  channel(b)
  inlets(b, -1.769)
  gallery(b)
  shelter(b)
  canvas(b)
  pump(b)
  winding(b)
  screen(b)
  jet(b, 1.379)
  marsh(b)
}

const roller: V = [-0.462, 2.614, -1.701]
const end: V = [-0.612, 2.075, 0.994]
const tipW = 1.022,
  headW = 1.195

// Counterbalanced sun brake. The free landing remains outside the
// drum, which can be lifted straight up off two bolted split bearings.
function shelter(b: Bed) {
  const { g, fine } = b,
    n = fine ? 21 : 8
  const foot: V = [-1.853, 0.508, -1.683]
  const boom: V = [-1.83, 2.662, -1.688]
  const low: V = [-1.831, 1.971, 1.051]
  const foot2: V = [0.981, 0.519, -1.832]
  g.loft(
    graphite,
    [
      [0.288, 0.139, 0.279, 0.041],
      [0.655, 0.123, 0.213, 0.019],
      [1.394, 0.091, 0.164, 0.017],
      [2.473, 0.108, 0.129, 0.021],
      [2.731, 0.117, 0.173, 0.02],
    ],
    [foot[0], 0, foot[2]],
    up,
  )
  g.loft(
    iron,
    [
      [0.378, 0.166, 0.187, 0.022],
      [0.768, 0.133, 0.142, 0.019],
      [1.581, 0.086, 0.116, 0.011, -0.048, 0.091],
      [2.557, 0.123, 0.126, 0.013, -0.071, 0.124],
      [2.714, 0.087, 0.102, 0.014, -0.057, 0.114],
    ],
    [foot2[0], 0, foot2[2]],
    up,
  )
  // An outboard knee takes the wind moment. The tip of the free end
  // is tied back to a cam cleat instead of a third obstructing post.
  const arm: V = [-1.867, 0.536, 0.172]
  g.beam(lip, arm, low, 0.153, 0.131, 0.014)
  g.beam(iron, boom, low, 0.144, 0.151, 0.018)
  g.beam(lead, arm, [-1.851, 2.583, -1.626], 0.117, 0.117, 0.009)
  g.beam(lead, [-1.857, 1.579, -1.637], [-1.874, 1.727, 0.726], 0.126, 0.099, 0.007)
  g.pipe(lead, add(end, [-1.256, 0, 0]), add(end, [1.097, 0, 0]), 0.044, n)
  g.pipe(iron, add(roller, [-1.534, 0, 0]), add(roller, [1.505, 0, 0]), 0.067, n)
  g.band(hemp, roller, -headW, headW, 0.166, 0.057, 0.013, n, lateral)
  for (const s of sides) {
    const p = add(roller, [s * 1.208, 0, 0])
    g.band(lipseal, p, -0.066, 0.065, 0.19, 0.051, 0.014, n, lateral)
    g.band(zinc, p, -0.031, 0.034, 0.199, 0.172, 0.009, n, lateral)
    g.band(lead, add(roller, [s * 1.351, 0, 0]), -0.063, 0.091, 0.123, 0, 0.013, n, lateral)
    const point = add(end, [tipW * s, 0, 0])
    g.band(zinc, point, -0.041, 0.053, 0.092, 0.034, 0.008, n, lateral)
    const h = add(roller, [s * 1.348, 0, 0])
    g.pipe(iron, h, point, 0.023, fine ? 13 : 6)
    if (!fine) continue
    const edge = add(roller, [s * 1.208, 0, 0])
    for (let j = 0; j < 8; j++) {
      const a = (j * tau) / 8
      socketHead(
        g,
        add(edge, [s * (s < 0 ? 0.066 : 0.065), 0.151 * Math.cos(a), 0.151 * Math.sin(a)]),
        [s, 0, 0],
        0.018,
      )
    }
  }
  const peg: V = [1.141, 0.683, 1.163]
  const clasp = add(end, [tipW, 0, 0])
  const cleat = between(peg, clasp, 0.24)
  g.box(iron, peg, [0.117, 0.151, 0.278], 0.013)
  const axis = along(peg, clasp)
  g.pipe(black, peg, clasp, 0.017, fine ? 12 : 7)
  g.band(zinc, cleat, -0.109, 0.051, 0.047, 0.012, 0.006, n, axis)
  g.band(red, cleat, 0.026, 0.133, 0.038, 0.01, 0.004, n, axis)
  const shoe = add(end, [-1.236, 0, 0])
  g.band(lipseal, shoe, -0.146, 0.12, 0.126, 0, 0.011, n, lateral)
  g.band(zinc, shoe, -0.191, -0.134, 0.072, 0, 0.009, 8, lateral)
  if (!fine) return
  socketHead(g, add(shoe, [-0.191, 0, 0]), left[0], 0.036)
  for (const p of [arm, boom, low, foot]) {
    g.band(iron, p, -0.128, 0.056, 0.116, 0, 0.011, n, lateral)
    socketHead(g, add(p, [-0.128, 0, 0]), left[0], 0.042)
  }
  // Bolt strip projects into the thorn side of the gusset.
  for (let j = 0; j < 6; j++) {
    const p = between(boom, low, 0.148 + 0.139 * j)
    const q = add(p, [-0.063, 0, 0])
    g.band(j === 2 ? red : iron, q, -0.032, 0.034, 0.046, 0, 0.006, 8, lateral)
    socketHead(g, add(q, [-0.032, 0, 0]), left[0], 0.022)
  }
}

function canvas(b: Bed) {
  const { g, fine } = b,
    n = fine ? 43 : 11,
    m = fine ? 12 : 4
  const fabric = metal.cord(0x635744)
  const shadeAt = (u: number, v: number, h = 0): V => {
    const bow = Math.sin(u * Math.PI)
    const wave = bow * (0.032 * Math.cos(v * 16.27 + u * 1.12) + 0.015 * Math.sin(v * 29 + u * 4.37))
    const run = between(roller, end, u)
    const x = v * (headW * (1 - u) + tipW * u) * 0.957
    const y = 0.149 * (1 - u) - 0.177 * bow + wave + h
    return add(run, [x, y, 0.037 * bow * v * v])
  }
  for (let j = 0; j < 4; j++) {
    const start = -1 + j * 0.5 + 0.008,
      stop = start + 0.484
    const at = (i: number, k: number, h = 0) => shadeAt(i / n, start + ((stop - start) * k) / m, h)
    const rows = Array.from({ length: n + 1 }, (_, i) =>
      Array.from({ length: m + 1 }, (_, k) => at(i, k)),
    )
    const dye = j === 1 ? hemp : j === 2 ? metal.cord(0x695a4c) : fabric
    const face = (i: number, k: number) =>
      shade(
        dye,
        0.998 +
          0.079 * Math.sin(i * 4.637 + j * 15.71) +
          0.058 * Math.cos(k * 4.381) -
          0.093 * Math.cos(k * 0.762 + j * 7.43) -
          0.051 * Math.sin(i * 0.203 + j * 6),
      )
    skin(g, rows, face, false, true)
    const underneath = rows.map((row) => row.map((q) => add(q, [0, -0.009, 0])))
    skin(g, underneath, (i, k) => shade(face(i, k), 0.724))
    for (const k of [0, m]) {
      for (let i = 0; i < n; i++) {
        g.face([rows[i][k], rows[i + 1][k], underneath[i + 1][k], underneath[i][k]], dye, [
          k === 0 ? -1 : 1,
          0,
          0,
        ])
      }
      strand(
        g,
        cloth,
        rows.map((row) => row[k]),
        0.012,
        fine ? 6 : 4,
      )
      const clamp = at(n, k)
      if (k === 0 || j === 3)
        g.band(k === 0 ? iron : alloy, clamp, -0.04, 0.025, 0.064, 0.009, 0.004, fine ? 13 : 6, lateral)
      if (!fine) continue
      // Sunk stitching and narrow reinforcement battens bridge each
      // selvedge, kept on the exact sampled surface at both ends.
      const inset = k === 0 ? 1 : m - 1
      for (let t = 0; t < n; t++) {
        if (t % 2 === 0) continue
        const q = at(t, inset, 0.001)
        const next = at(t + 1, inset, 0.001)
        g.pipe(alloy, q, between(q, next, 0.62), 0.0027, 5)
      }
      for (let t = 2; t < n; t += 8) {
        const pin = add(rows[t][k], [0, -0.004, 0])
        g.pipe(brass, add(pin, [0, -0.009, 0]), add(pin, [0, 0.018, 0]), 0.012, 7)
      }
    }
    if (!fine) continue
    for (let t = 7 + j; t < n - 3; t += 16) {
      const p = rows[t][0],
        q = rows[t][m]
      const wire = Array.from({ length: m + 1 }, (_, k) => add(rows[t][k], [0, 0.005, 0]))
      strand(g, j === 3 ? clay : gasket, wire, 0.009, 7)
      for (const point of [p, q]) socketHead(g, point, Y, 0.012)
    }
  }
}

// Eccentric hose pump. A removable axial cover leaves three brass
// roller bearings outside the grit stream, with a bypass elbow below it.
function pump(b: Bed) {
  const { g, fine } = b,
    n = fine ? 31 : 10
  const O: V = [0.787, 1.399, -1.644]
  const at = (x: number, y: number, z: number) => add(O, [x, y, z])
  g.loft(
    charcoal,
    [
      [-0.926, 0.284, 0.282, 0.027, -0.032],
      [-0.666, 0.217, 0.244, 0.022],
      [-0.414, 0.117, 0.197, 0.023, 0.028],
      [-0.01, 0.179, 0.189, 0.017],
    ],
    O,
    up,
  )
  g.band(gasket, O, -0.324, 0.219, 0.293, 0, 0.026, n, out)
  g.band(iron, O, -0.327, 0.153, 0.349, 0.271, 0.014, n, out)
  g.band(red, O, 0.131, 0.226, 0.369, 0.256, 0.009, n, out)
  g.band(zinc, O, 0.198, 0.256, 0.219, 0.108, 0.014, n, out)
  g.band(graphite, O, 0.218, 0.308, 0.144, 0, 0.011, n, out)
  g.band(dull, O, 0.279, 0.332, 0.073, 0, 0.011, 6, out)
  const drain: V = at(0, 0.49, 0.235)
  const tap: V = [0.787, 1.428, -0.974]
  const route: V[] = [
    at(0, 0.261, -0.084),
    at(0, 0.486, -0.084),
    drain,
    add(tap, [0, 0.355, -0.016]),
    tap,
  ]
  formedTube(g, lip, route, 0.091, 0.126, n)
  g.band(iron, tap, -0.039, 0.135, 0.162, 0, 0.014, n, up)
  g.band(brass, tap, -0.071, 0.052, 0.102, 0.036, 0.006, n, up)
  g.band(black, tap, 0.081, 0.156, 0.169, 0.118, 0.01, n, up)
  const bearing = at(-0.442, 0.046, -0.109)
  const stool = at(-0.43, -0.716, 0.029)
  g.box(charcoal, stool, [0.457, 0.19, 0.332], 0.022)
  g.pipe(zinc, stool, bearing, 0.097, n)
  g.pipe(iron, bearing, at(-0.185, 0.027, -0.053), 0.106, n)
  g.band(lead, bearing, -0.128, 0.197, 0.199, 0, 0.015, n, out)
  g.band(brass, bearing, 0.187, 0.236, 0.154, 0, 0.011, 8, out)
  // Paired louvers protect the motor windings from salt. A clear
  // extraction line goes toward the rear service zone.
  const back = at(-0.312, -0.139, -0.337)
  g.box(lead, back, [0.621, 0.42, 0.137], 0.022)
  const boss = add(back, [0, 0, -0.076])
  g.box(graphite, boss, [0.508, 0.311, 0.091], 0.014)
  for (let j = -2; j <= 2; j++)
    g.box(j === -1 ? amber : iron, add(boss, [0, 0.056 * j, -0.058]), [0.47, 0.023, 0.044], 0.004)
  const stem = at(0.343, 0.018, -0.071)
  g.band(lead, stem, -0.109, 0.066, 0.124, 0, 0.014, n, lateral)
  g.band(dull, stem, 0.018, 0.11, 0.071, 0, 0.009, 6, lateral)
  // The spill head is supplied from the outside of a removable elbow.
  const returnPath: V[] = [
    stool,
    at(-0.391, -0.393, 0.253),
    at(-0.189, -0.329, 0.369),
    at(0.243, -0.22, 0.076),
  ]
  formedTube(g, cloth, returnPath, 0.031, 0.084, fine ? 13 : 7)
  if (!fine) return
  socketHead(g, at(0, 0, 0.332), Z, 0.034)
  socketHead(g, add(bearing, [0, 0, 0.236]), Z, 0.051)
  boltGrid(b, add(back, [0, 0, -0.0685]), facingBack, 0.572, 0.37)
  for (let j = 0; j < 9; j++) {
    const a = (tau * j) / 9
    const u: V = [Math.cos(a), Math.sin(a), 0]
    socketHead(g, add(at(0, 0, 0.226), mul(u, 0.326)), Z, 0.014)
    if (j % 3 !== 0) continue
    const lug = add(at(0, 0, 0.246), mul(u, 0.174))
    g.band(lead, lug, -0.036, 0.051, 0.051, 0, 0.004, 6, out)
    socketHead(g, add(lug, [0, 0, 0.051]), Z, 0.021)
  }
  const valve = at(0.284, -0.681, 0.052)
  g.band(brass, valve, -0.176, 0.123, 0.064, 0, 0.006, n, out)
  const lever = add(valve, [0, 0, 0.13])
  g.beam(amber, add(lever, [-0.036, 0.035, 0]), add(lever, [0.16, -0.057, 0]), 0.032, 0.063, 0.008)
  socketHead(g, add(lever, [0, 0, 0.016]), Z, 0.013)
  // Backlight for the maintenance side behind a slotted visor.
  const lamp = at(0.147, 0.221, -0.372)
  g.box(iron, lamp, [0.267, 0.117, 0.141], 0.008)
  g.box(signal, add(lamp, [0, 0, -0.067]), [0.174, 0.037, 0.017], 0.004)
  for (const t of sides) socketHead(g, add(lamp, [t * 0.108, 0, -0.0705]), facingBack[0], 0.012)
}

// A return cord turns in two machined races. It hangs on the protected
// side of the truss, where the keeper can be pulled off without a ladder.
function winding(b: Bed) {
  const { g, fine } = b,
    n = fine ? 31 : 11
  const top = add(roller, [-1.549, 0, 0])
  const foot: V = [top[0], 0.921, -1.701]
  const r = 0.147
  g.pipe(lead, add(foot, [-0.054, 0, 0]), add(foot, [0.201, 0, 0]), 0.056, n)
  for (const p of [top, foot]) {
    g.turn(
      lead,
      p,
      [
        [-0.048, 0.021],
        [-0.048, 0.133],
        [-0.037, 0.171],
        [-0.019, 0.171],
        [-0.009, 0.137],
        [0.013, 0.137],
        [0.021, 0.171],
        [0.043, 0.171],
        [0.048, 0.128],
        [0.048, 0.021],
      ],
      n,
      lateral,
    )
    g.band(iron, p, -0.059, 0.024, 0.098, 0, 0.007, n, lateral)
    g.band(amber, p, -0.067, -0.049, 0.064, 0, 0.005, 6, lateral)
    if (fine) socketHead(g, add(p, [-0.067, 0, 0]), left[0], 0.032)
  }
  const pts: V[] = []
  for (const s of sides) {
    const p = s === 1 ? top : foot
    for (let j = 0; j <= n; j++) {
      const theta = (j * Math.PI) / n
      pts.push(add(p, [0, r * s * Math.sin(theta), r * s * Math.cos(theta)]))
    }
  }
  pts.push(pts[0])
  strand(g, black, pts, 0.015, fine ? 8 : 5)
  const loop = add(foot, [0, 0.47, r])
  g.band(red, loop, -0.091, 0.098, 0.028, 0, 0.003, n, up)
  if (!fine) return
  for (let j = 0; j < 13; j++) {
    const u = add(top, [0, -0.161 - j * 0.114, -r])
    g.band(lipseal, u, -0.021, 0.015, 0.024, 0.011, 0.003, 10, up)
  }
  const start = add(foot, [-0.059, 0, 0])
  const taper = add(start, [-0.012, 0.049, 0.119])
  g.beam(iron, start, taper, 0.032, 0.036, 0.004)
  const latch = add(taper, [0.095, 0.013, 0.011])
  g.pipe(lead, taper, latch, 0.014, 11)
  g.band(zinc, latch, -0.038, 0.009, 0.032, 0, 0.004, 8, lateral)
  socketHead(g, add(latch, [0.009, 0, 0]), X, 0.018)
}

function screen(b: Bed) {
  const { g, fine } = b
  const p = c(1.184, 0.362, 1.958)
  g.box(graphite, p, [0.584, 0.237, 0.109], 0.013)
  const at = (x: number, y: number, z: number) => add(p, [x, y, z])
  g.box(iron, at(0.079, 0.002, 0.061), [0.348, 0.189, 0.039], 0.006)
  g.box(metal.glass(0x413833), at(0.079, 0.002, 0.082), [0.309, 0.148, 0.028], 0.006)
  for (let j = 0; j < 7; j++) {
    const q = at(0.175 - 0.034 * j, 0.012, 0.097)
    g.box(j < 3 ? signal : pipe, q, [0.018, j === 4 ? 0.064 : 0.043, 0.007])
  }
  const rot = at(-0.179, 0.002, 0.046)
  g.band(black, rot, -0.024, 0.041, 0.087, 0, 0.01, fine ? 19 : 7, out)
  g.band(brass, rot, 0.023, 0.057, 0.066, 0, 0.007, 8, out)
  if (!fine) return
  g.beam(red, add(rot, [-0.029, 0.054, 0.059]), add(rot, [0.024, -0.041, 0.059]), 0.018, 0.032, 0.004)
  boltGrid(b, at(0.079, 0.002, 0.081), out, 0.319, 0.153, 0.009)
  const mark = at(0.246, -0.074, 0)
  weep(g, mark, [0.016, -0.193, 0], Z, 0.034, 23)
  scuff(g, at(-0.233, -0.083, 0.0545), at(0.028, -0.074, 0.0545), Z, 0.009, 9)
}
