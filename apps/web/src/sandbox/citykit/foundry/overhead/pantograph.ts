// Permafrost feeder. A sealed DC link runs within paired rigid collector
// arms. The elbows scissor above the loading lane. A left-hand service
// drawer scavenges bus heat and blows dry air into the return bellows.
import { add, along, mul, sub, X, Y, Z, type Axes, type V, type Shell } from '../../../vessel/geometry'
import { metal, formedTube, milled } from '../../../port/metalwork'
import { stamp } from '../../civic/joinery.ts'
import {
  bezier,
  carbon,
  front,
  lateral,
  mercury,
  seal,
  sides,
  socketHead,
  steel,
  strand,
  tau,
  vertical,
} from '../form.ts'
import { scuff, weep, weld } from '../wear.ts'
import { chargeSeat, coldHead, contact, shoe } from './contact.ts'
import {
  aft,
  boltRing,
  charcoal,
  dog,
  down,
  heat,
  ivory,
  kingpin,
  lettering,
  loom,
  mill,
  nut,
  primer,
  red,
  tar,
  warm,
  zinc,
} from './hardware.ts'

const frame = metal.satin(0x40494d)
const glacier = metal.ceramic(0x929b9d)
const carbonite = metal.enamel(0x344654)
const nose = metal.grit(0x777e7e)
const lower: V = add(shoe, [0, 0.379, 0])
const upper: V = [lower[0], 5.067, lower[2]]
const middle = (upper[1] + lower[1]) * 0.5
const knee = (s: number): V => [lower[0] + 0.901 * s, middle, lower[2]]
const forward: Axes = [Z, X, Y]
const sideAxes = (s: number): Axes => (s === 1 ? forward : aft)

function anchor(g: Shell, fine: boolean) {
  for (const s of sides) {
    const p = chargeSeat(s)
    // Tapered pad transfers the load through two opposed dovetails.
    g.box(steel, add(p, [0, -0.027, 0]), [0.493, 0.054, 0.968], 0.009)
    g.loft(
      frame,
      [
        [-0.237, 0.118, 0.279, 0.026, -0.061 * s],
        [-0.096, 0.181, 0.376, 0.017],
        [-0.051, 0.182, 0.404, 0.022],
      ],
      p,
      vertical,
    )
    for (const t of sides) {
      const z = p[2] + 0.31 * t
      g.box(tar, [p[0] - 0.027 * s, 5.739, z], [0.361, 0.081, 0.127], 0.009)
      g.pipe(zinc, [p[0] - 0.21, 5.741, z], [p[0] + 0.216, 5.741, z], 0.03, fine ? 16 : 8)
    }
    if (fine) {
      for (const t of sides)
        for (const k of sides) {
          nut(g, add(p, [t * 0.208, -0.054, 0.431 * k]), down, 0.024, true)
          scuff(
            g,
            add(p, [0.196 * t, -0.054, 0.37 * k]),
            add(p, [0.225 * t, -0.054, 0.277 * k]),
            down[0],
            0.008,
            t + k * 6,
          )
        }
    }
  }
  const hub: V = [0, 5.496, -0.065]
  // Three black steps around the upper rebate. The outer shell leaves a
  // hood below the right cantilever, above the scissor cylinder.
  g.loft(
    frame,
    [
      [-1.773, 0.113, 0.406, 0.061, -0.022],
      [-1.622, 0.197, 0.628, 0.086],
      [-1.146, 0.219, 0.648, 0.071],
      [0.585, 0.207, 0.604, 0.063],
      [1.537, 0.207, 0.609, 0.072],
      [1.776, 0.104, 0.445, 0.055, 0.027],
    ],
    hub,
    lateral,
  )
  g.loft(
    carbonite,
    [
      [-1.694, 0.127, 0.514, 0.049, -0.124],
      [-1.41, 0.196, 0.636, 0.063, -0.169],
      [-0.843, 0.258, 0.644, 0.064, -0.237],
      [-0.27, 0.238, 0.604, 0.052, -0.214],
      [0.251, 0.213, 0.58, 0.047, -0.133],
      [1.127, 0.171, 0.566, 0.054, -0.143],
      [1.636, 0.09, 0.478, 0.04, -0.127],
    ],
    hub,
    lateral,
  )
  g.loft(
    charcoal,
    [
      [-1.649, 0.054, 0.569, 0.022, 0.079],
      [-1.51, 0.083, 0.677, 0.041, 0.082],
      [1.55, 0.073, 0.649, 0.032, 0.078],
      [1.704, 0.036, 0.533, 0.019, 0.071],
    ],
    hub,
    lateral,
  )
  // The ram mounts to an internal beam. Its projecting edges are visible
  // on the underside through the ice guards.
  g.box(zinc, [0.762, 5.184, 0.154], [1.148, 0.179, 0.83], 0.031)
  g.box(charcoal, [0.754, 5.129, 0.155], [0.658, 0.119, 0.717], 0.016)
  for (const s of sides) {
    const x = 0.747 + s * 0.297
    g.box(red, [x, 5.159, 0.165], [0.061, 0.231, 0.854], 0.009)
    if (!fine) continue
    for (const t of sides) nut(g, [x, 5.0435, 0.165 + t * 0.321], down, 0.021, true)
  }
}

function heatSink(g: Shell, fine: boolean) {
  const p: V = [-0.858, 4.982, -0.144]
  g.loft(
    frame,
    [
      [-0.629, 0.074, 0.445, 0.033, 0.148],
      [-0.488, 0.191, 0.528, 0.037, 0.051],
      [0.36, 0.173, 0.509, 0.026, 0.011],
      [0.562, 0.076, 0.447, 0.036, 0.082],
    ],
    p,
    lateral,
  )
  g.box(charcoal, add(p, [-0.073, -0.139, 0]), [0.731, 0.079, 0.941], 0.023)
  // Forced-air exchanger faces down. Open slots pass the service wand.
  const count = fine ? 17 : 8
  for (let j = 0; j < count; j++) {
    const t = (j - (count - 1) / 2) / (count - 1)
    const x = p[0] - 0.077 + 0.62 * t
    g.loft(
      j % 4 ? zinc : heat,
      [
        [-0.442, 0.008, 0.016, 0.004, 0.011, 0.065],
        [-0.36, 0.012, 0.046, 0.004, 0, 0.007],
        [0.333, 0.011, 0.048, 0.004, -0.002],
        [0.432, 0.009, 0.027, 0.003, -0.014, 0.024],
      ],
      [x, 4.789, p[2]],
      front,
    )
  }
  for (const s of sides) g.box(dog, add(p, [-0.072, -0.19, s * 0.34]), [0.788, 0.049, 0.052], 0.009)
  const c: V = [-1.23, 5.233, 0.551]
  g.loft(
    glacier,
    [
      [-0.512, 0.153, 0.074, 0.017, 0.059],
      [-0.337, 0.306, 0.143, 0.024],
      [0.092, 0.303, 0.121, 0.013],
      [0.503, 0.211, 0.117, 0.021, 0.089],
    ],
    c,
    lateral,
  )
  // Shadow slot beneath a long cantilevered brow. The light spills from
  // behind vanes rather than a luminous face across the full machine.
  const slot: V = [-0.344, 5.418, 0.572]
  g.box(charcoal, slot, [2.403, 0.233, 0.202], 0.018)
  g.box(steel, add(slot, [0, 0.091, 0.089]), [2.367, 0.065, 0.126], 0.009)
  g.box(mercury, add(slot, [0.037, -0.022, 0.103]), [2.137, 0.093, 0.014], 0.003)
  const cells = fine ? 23 : 11
  for (let i = 0; i < cells; i++) {
    const x = slot[0] + 0.037 + 1.998 * (i / (cells - 1) - 0.5)
    const live = Math.abs(x + 0.46) < 0.262 || x > 0.37
    g.box(live ? warm : zinc, [x, slot[1] - 0.021, slot[2] + 0.111], [0.055, 0.022, 0.009], 0.003)
    if (fine) {
      g.beam(
        i % 3 === 0 ? carbon : dog,
        [x + 0.03, slot[1] - 0.071, 0.687],
        [x + 0.043, slot[1] + 0.032, 0.72],
        0.009,
        0.027,
      )
    }
  }
  const latch: V = [-1.269, 5.105, 0.681]
  g.box(dog, latch, [0.465, 0.209, 0.061], 0.013)
  milled(
    g,
    metal.enamel(0x293237),
    add(latch, [0, 0, 0.036]),
    0.421,
    0.165,
    0.024,
    0.014,
    0.003,
    fine ? 4 : 1,
  )
  if (!fine) return
  stamp(g, 'B12', add(latch, [0.032, 0, 0.048]), 0.101, lettering, X, Y, 0.0018)
  for (const s of sides) {
    const x = latch[0] + s * 0.189
    socketHead(g, [x, latch[1], 0.729], Z, 0.013)
    weep(g, [x, latch[1] - 0.011, 0.729], [0.001, -0.051, 0], Z, 0.021, 89 + s)
  }
  for (let k = 0; k < 5; k++)
    scuff(g, [-1.398 + 0.091 * k, 5.488, 0.724], [-1.371 + 0.097 * k, 5.516, 0.724], Z, 0.0031, 71 + k)
  // Two copper return bends double as retainers for the sacrificial
  // exchanger pack. Their plugs can be pulled from the service side.
  for (const s of sides) {
    const x = -0.936 + 0.209 * s
    formedTube(
      g,
      heat,
      [
        [x, 4.83, 0.117],
        [x, 4.638, 0.119],
        [x, 4.651, 0.482],
        [x, 5.221, 0.484],
      ],
      0.023,
      0.067,
      12,
    )
    g.band(zinc, [x, 4.79, 0.484], -0.041, 0.042, 0.039, 0, 0.004, 16, vertical)
    g.band(dog, [x, 4.701, 0.121], -0.012, 0.016, 0.03, 0, 0.004, 16, vertical)
  }
  g.box(nose, [-0.936, 4.861, 0.489], [0.502, 0.048, 0.09], 0.007)
  for (const s of sides) socketHead(g, [-0.936 + 0.186 * s, 4.861, 0.534], Z, 0.012)
}

function collector(g: Shell, fine: boolean) {
  // Twin rocker plates flanking a clear central airway. Each branch
  // occupies a separate leaf on the common top and bottom pins.
  const n = fine ? 32 : 10
  for (const p of [upper, lower]) {
    const m = p === upper ? frame : carbonite
    g.box(m, p, [0.317, 0.187, 0.443], 0.031)
    g.band(zinc, p, -0.382, 0.386, 0.071, 0, 0.011, n, front)
    for (const s of sides) {
      g.band(tar, p, 0.201, 0.348, 0.117, 0.046, 0.008, n, sideAxes(s))
      kingpin(g, add(p, [0, 0, s * 0.364]), sideAxes(s), 0.098, fine)
    }
  }
  for (const s of sides) {
    const p = knee(s)
    g.band(dog, p, -0.36, 0.359, 0.103, 0, 0.013, n, front)
    g.band(charcoal, p, -0.174, 0.166, 0.124, 0.093, 0.013, n, front)
    for (const f of sides) {
      const face = sideAxes(f)
      const q = add(p, [0, 0, f * 0.356])
      kingpin(g, q, face, 0.136, fine, red)
      if (f > 0) g.band(mill, p, 0.086, 0.185, 0.089, 0, 0.007, fine ? 24 : 8, along(p, lower))
      for (const end of [upper, lower]) {
        const outboard = (end === upper ? 1 : -1) * s * f
        const d = outboard > 0 ? 0.253 : 0.324
        const a = add(end, [0, 0, f * d]),
          b = add(p, [0, 0, f * d])
        const arm: Axes = along(a, b)
        const span = Math.hypot(...sub(b, a))
        g.loft(
          end === upper ? glacier : carbonite,
          [
            [0, 0.066, 0.028, 0.006],
            [0.084, 0.089, 0.036, 0.009],
            [span * 0.244, 0.082, 0.032, 0.005],
            [span * 0.78, 0.051, 0.031, 0.006],
            [span - 0.076, 0.083, 0.033, 0.007],
            [span, 0.072, 0.03, 0.006],
          ],
          a,
          arm,
        )
        const edge = mul(arm[1], end === upper ? 0.068 : -0.064)
        const link = (t: number) => add(add(a, mul(sub(b, a), t)), edge)
        g.beam(end === upper ? ivory : zinc, link(0.13), link(0.928), 0.019, 0.042, 0.006)
        if (!fine) continue
        const base = add(a, mul(arm[0], 0.263))
        const line = mul(arm[2], 0.033)
        g.box(seal, add(base, line), [0.159, 0.069, 0.013], 0.003, arm)
        for (let j = 0; j < 6; j++) {
          const y = add(add(base, mul(line, 1.193)), mul(arm[0], (j - 2.5) * 0.021))
          g.box(j % 2 ? zinc : primer, y, [0.007, 0.051, 0.004], 0, arm)
        }
        for (const k of [0.129, 0.842]) {
          const m = add(a, mul(arm[0], span * k))
          g.box(dog, m, [0.042, 0.179, 0.079], 0.007, arm)
          nut(g, add(m, [0, 0, f * 0.0395]), face, 0.013, true)
        }
      }
    }
    // Hydraulic lead screw behind each knee. The exposed chrome length
    // is the full remaining stroke at the docking position.
    const axis = along(upper, p)
    const mid = add(upper, mul(sub(p, upper), 0.11))
    const span = Math.hypot(...sub(p, mid))
    g.band(frame, mid, 0, 0.592 * span, 0.069, 0, 0.011, n, axis)
    g.band(mill, mid, 0.563 * span, span, 0.039, 0, 0.009, n, axis)
    for (const u of [0.091, 0.53])
      g.band(red, mid, span * u, span * (u + 0.056), 0.082, 0.064, 0.004, n, axis)
    if (fine) {
      const coax = add(mid, mul(axis[1], 0.058 * s))
      formedTube(
        g,
        heat,
        [add(coax, mul(axis[0], 0.178)), add(coax, mul(axis[0], 0.408)), add(coax, mul(axis[0], 0.56))],
        0.011,
        0.044,
        8,
      )
    }
    // Separate bus on the lower run. Uninsulated strips only appear
    // through the two sealed couplers. Copper jacket is bonded to steel.
    const path = along(p, lower),
      l = Math.hypot(...sub(lower, p))
    g.band(heat, p, l * 0.097, l * 0.94, 0.034, 0, 0.007, n, path)
    g.band(tar, p, l * 0.194, l * 0.82, 0.053, 0.03, 0.006, n, path)
    if (fine) {
      for (let i = 0; i < 14; i++) {
        const d = l * (0.244 + i * 0.038)
        g.band(dog, p, d, d + 0.012, 0.062, 0.047, 0.002, 14, path)
      }
    }
  }
}

export function polarFeed(g: Shell, fine: boolean) {
  contact(g, fine)
  coldHead(g, fine)
  anchor(g, fine)
  heatSink(g, fine)
  collector(g, fine)
  impeller(g, fine)
  service(g, fine)
  traces(g, fine)
}

// A single centrifugal blower scavenges air from the underside of the
// hood. Individual pitched vanes, the unobstructed inlet, and the open
// finger guard remain visible over the lane.
function impeller(g: Shell, fine: boolean) {
  const c: V = [-0.126, 4.955, 0.062],
    n = fine ? 38 : 12
  const pos = (y: number, a: number, r: number): V => add(c, [r * Math.cos(a), y, r * Math.sin(a)])
  g.band(frame, c, -0.221, 0.028, 0.276, 0, 0.016, n, down)
  g.turn(
    zinc,
    c,
    [
      [0.009, 0.24],
      [0.01, 0.278],
      [0.032, 0.282],
      [0.054, 0.276],
      [0.069, 0.27],
      [0.117, 0.268],
      [0.153, 0.25],
      [0.162, 0.241],
      [0.162, 0.216],
      [0.153, 0.21],
      [0.141, 0.213],
      [0.121, 0.236],
      [0.032, 0.241],
      [0.009, 0.24],
    ],
    n,
    down,
  )
  g.band(tar, c, 0.024, 0.038, 0.246, 0, 0.004, n, down)
  g.band(dog, c, 0.031, 0.157, 0.079, 0, 0.012, n, down)
  kingpin(g, add(c, [0, -0.153, 0]), down, 0.062, fine, heat)
  for (let j = 0; j < 7; j++) {
    const a = (tau * j) / 7
    const p = pos(-0.084, a, 0.057),
      b = pos(-0.106, a - 0.38, 0.211)
    const span = Math.hypot(...sub(b, p))
    g.loft(
      j === 2 ? bronzeA : mill,
      [
        [0, 0.016, 0.014, 0.003],
        [0.31 * span, 0.022, 0.026, 0.004, -0.006, 0.009],
        [0.78 * span, 0.016, 0.037, 0.002, 0.003, -0.003],
        [span, 0.009, 0.024, 0.002, 0.011, -0.022],
      ],
      p,
      along(p, b),
    )
  }
  const bars = fine ? 13 : 5
  for (let j = 0; j < bars; j++) {
    const a = (tau * j) / bars
    g.beam(charcoal, pos(-0.139, a, 0.067), pos(-0.157, a, 0.239), 0.007, 0.014, 0.0015)
  }
  g.band(dog, c, 0.143, 0.159, 0.171, 0.164, 0.001, n, down)
  if (!fine) return
  boltRing(g, c, down, 0.162, 0.229, 10, 0.009, 0.157)
  for (const r of [0.091, 0.135, 0.194]) {
    g.band(zinc, c, r < 0.118 ? 0.137 : 0.149, r < 0.118 ? 0.147 : 0.159, r, r - 0.004, 0.001, n, down)
  }
  g.band(red, c, 0.075, 0.092, 0.271, 0.249, 0.002, n, down)
  for (const s of sides) {
    const p = pos(-0.051, s * 0.694, 0.248)
    formedTube(
      g,
      zinc,
      [p, add(p, [0.041, 0, 0.017 * s]), add(p, [0.104, 0.225, 0.044 * s])],
      0.014,
      0.024,
      8,
    )
  }
}
const bronzeA = metal.turned(0x826a53)

function service(g: Shell, fine: boolean) {
  // Feed tray, independent of the public indicators. Narrow slots in
  // the dark plenum are protected by louvres. Two separate doors serve
  // the dry section and the high voltage section.
  const p: V = [-0.167, 5.34, -0.697]
  g.box(dog, p, [2.415, 0.423, 0.106], 0.016)
  const drawer: V = [-0.849, 5.339, -0.755]
  g.box(charcoal, drawer, [0.931, 0.359, 0.047], 0.009)
  g.box(carbonite, add(drawer, [0, 0, -0.026]), [0.889, 0.309, 0.019], 0.005)
  const bank: V = [0.321, 5.354, -0.763]
  g.box(nose, bank, [1.313, 0.352, 0.094], 0.026)
  g.box(seal, add(bank, [0.046, 0.009, -0.043]), [1.04, 0.246, 0.036], 0.013)
  for (let i = 0; i < (fine ? 13 : 5); i++) {
    const x = 0.363 + 0.891 * (i / (fine ? 12 : 4) - 0.5)
    g.beam(
      i === 3 ? heat : zinc,
      [x - 0.026, 5.268, -0.829],
      [x + 0.021, 5.462, -0.845],
      0.014,
      0.038,
      0.004,
    )
  }
  // Down-facing field panel and recessed access dogleg.
  const cover: V = [0.949, 5.288, 0.564]
  g.loft(
    charcoal,
    [
      [-0.346, 0.139, 0.097, 0.032],
      [-0.301, 0.159, 0.114, 0.025],
      [0.367, 0.166, 0.099, 0.019],
      [0.552, 0.108, 0.069, 0.022, 0.043],
    ],
    cover,
    lateral,
  )
  const jaw: V = add(cover, [0.218, 0, 0.093])
  milled(g, glacier, jaw, 0.418, 0.253, 0.051, 0.022, 0.008, fine ? 5 : 1)
  g.box(tar, add(jaw, [0.022, 0.008, 0.026]), [0.224, 0.087, 0.017], 0.006)
  formedTube(
    g,
    mill,
    [
      add(jaw, [-0.049, 0.008, 0]),
      add(jaw, [-0.049, 0.008, 0.083]),
      add(jaw, [0.093, 0.008, 0.083]),
      add(jaw, [0.093, 0.008, 0]),
    ],
    0.017,
    0.032,
    fine ? 14 : 6,
  )
  const flank: V = [-1.649, 5.368, -0.118]
  g.loft(
    frame,
    [
      [-0.153, 0.119, 0.298, 0.028],
      [-0.119, 0.174, 0.341, 0.035],
      [0.149, 0.232, 0.382, 0.048],
    ],
    flank,
    lateral,
  )
  g.box(red, add(flank, [-0.155, 0, 0.059]), [0.024, 0.165, 0.336], 0.004)
  if (!fine) return
  for (const s of sides) {
    for (const t of sides) {
      socketHead(g, add(jaw, [s * 0.177, t * 0.096, 0.0255]), Z, 0.013)
      nut(g, add(drawer, [s * 0.404, t * 0.121, -0.0355]), aft, 0.016, true)
      socketHead(g, add(bank, [s * 0.574, t * 0.088, -0.047]), aft[0], 0.019)
    }
    const x = drawer[0] + s * 0.293
    g.box(zinc, [x, 5.342, -0.794], [0.053, 0.214, 0.041], 0.004)
    g.pipe(steel, [x, 5.259, -0.82], [x, 5.414, -0.82], 0.018, 14)
    g.pipe(heat, [x, 5.306, -0.82], [x, 5.37, -0.82], 0.022, 14)
    weep(g, [x + 0.011, 5.232, -0.7905], [0.002, -0.036, 0], aft[0], 0.046, 42 + s)
    const z = flank[2] + 0.041 + s * 0.101
    scuff(g, [-1.816, 5.297, z + 0.052], [-1.816, 5.346, z + 0.012], [-1, 0, 0], 0.008)
  }
  const label = add(drawer, [0.063, 0.017, -0.0355])
  stamp(g, 'R11', label, 0.127, lettering, aft[1], Y, 0.0016)
  for (let i = 0; i < 6; i++) {
    const x = drawer[0] - 0.034 * i
    g.box(i === 4 ? warm : tar, [x, 5.254, -0.791], [0.019, 0.019, 0.006], 0.0017)
  }
  g.box(steel, [-1.809, 5.36, 0.059], [0.021, 0.156, 0.263], 0.005)
  for (let i = 0; i < 8; i++) {
    const z = -0.043 + i * 0.029
    g.beam(charcoal, [-1.821, 5.304, z], [-1.824, 5.422, z + 0.016], 0.008, 0.014, 0.002)
  }
  for (const s of sides) {
    const x = 1.167 - 0.117 * s
    weep(g, [x, 5.364, 0.6825], [s * 0.004, -0.157, 0], Z, 0.017, 17 + s)
    scuff(g, [x, 5.198, 0.6825], [x - 0.051, 5.187, 0.6825], Z, 0.004, 20 + s)
  }
  weld(g, [-0.711, 5.451, -0.7905], [-0.681, 5.373, -0.7905], [0, 0, -1], 0.0031)
}

// Two flexible return leads connect the fixed regeneration drawer to
// the swinging collector. The minimum bend radius is independent of the
// much heavier busbar. The loops stay above the docking shoe.
function traces(g: Shell, fine: boolean) {
  for (const s of sides) {
    const p: V = [-0.384, 5.078, 0.232 + 0.112 * s]
    const q = add(knee(-1), [0.03, 0.061, s * 0.097])
    const a = add(p, [-0.231, -0.287, 0.092 * s])
    const b = add(q, [-0.43, -0.112, 0.091 * s])
    const curve = bezier(p, a, b, q, fine ? 35 : 11)
    strand(g, s > 0 ? loom : heat, curve, s > 0 ? 0.024 : 0.018, fine ? 11 : 6)
    g.pipe(steel, add(p, [0, 0.047, 0]), add(p, [-0.063, -0.084, 0]), 0.037, fine ? 16 : 7)
    if (fine) {
      for (let j = 0; j < 8; j++) {
        const axis = along(curve[j + 1], curve[j + 3])
        g.band(tar, curve[j + 2], -0.011, 0.012, 0.033, 0.016, 0.002, 12, axis)
      }
      const r = curve[28]
      const axis = along(curve[27], curve[29])
      g.band(zinc, r, -0.031, 0.031, 0.041, 0.015, 0.004, 16, axis)
    }
  }
  // Overlap protection where the lead brushes the insulated cover.
  g.box(dog, [-0.381, 5.091, 0.233], [0.201, 0.163, 0.481], 0.014)
  const conduit: V[] = [
    [0.724, 5.08, -0.041],
    [0.859, 4.973, -0.062],
    [1.159, 4.725, -0.069],
    [1.701, 4.208, -0.194],
    [1.666, 4.113, 0.058],
  ]
  formedTube(g, loom, conduit, 0.021, 0.072, fine ? 11 : 6)
}
