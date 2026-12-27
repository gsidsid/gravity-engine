import { formedTube, metal, milled } from '../../../port/metalwork.ts'
import { Y, Z, X, type V } from '../../../vessel/geometry.ts'
import { bezier, shade, socketHead, strand, tau } from '../form.ts'
import { roll, skinPanel } from './sheet.ts'
import {
  bolt,
  darkSteel,
  dial,
  edge,
  fitting,
  hatch,
  ink,
  paper,
  rub,
  stencil,
  strip,
  tag,
  wire,
  zinc,
} from './hardware.ts'
import { black, bright, caution, enamel, front, rubber, sides, steel, up, type Plant } from './stock.ts'

const origin: V = [0, 0, 0]
const soot = metal.grit(0x383a36)
const radial = (r: number, a: number, h: number): V => [r * Math.sin(a), h, r * Math.cos(a)]

/** Hemmed diffuser and graphite insulation. The exterior has separate
 * spring catches. A continuous refractory lining protects the inside. */
export function stack(p: Plant) {
  const { g, frame, trim } = p
  roll(
    p,
    black,
    origin,
    up,
    [
      [3.121, 0.69, 0.4],
      [3.123, 0.753, 0.63],
      [3.145, 0.762, 0.81],
      [3.28, 0.782, 0.89],
      [3.32, 0.793, 0.92],
      [3.352, 0.809, 0.98],
      [3.538, 0.949, 1.13],
      [3.592, 0.992, 1.19],
      [3.628, 0.996, 0.95],
      [3.648, 0.979, 0.72],
      [3.656, 0.946, 0.71],
      [3.608, 0.909, 0.58],
      [3.369, 0.727, 0.49],
      [3.3, 0.689, 0.35],
      [3.178, 0.633, 0.31],
    ],
    64,
  )
  // Dark liner stops just below the bell. The warm-gas lip has a
  // separately rolled outer curl and a soot streak below each catch.
  roll(
    p,
    soot,
    origin,
    up,
    [
      [3.287, 0.704, 0.71],
      [3.072, 0.605, 0.49],
      [2.817, 0.577, 0.38],
      [2.711, 0.578, 0.43],
      [2.832, 0.609, 0.69],
      [3.095, 0.643, 0.78],
    ],
    48,
  )
  for (let k = 0; k < 12; k++) {
    const a = (k * tau) / 12 + 0.097
    const v: V = [Math.sin(a), 0, Math.cos(a)]
    g.beam(
      k % 3 === 0 ? trim : steel,
      radial(0.787, a, 3.281),
      radial(1.0, a, 3.598),
      0.039,
      0.062,
      0.009,
    )
    const clasp = radial(1.019, a, 3.622)
    g.pipe(darkSteel, radial(0.97, a, 3.622), radial(1.063, a, 3.622), 0.044, 12)
    bolt(p, radial(1.062, a, 3.622), v, 0.039)
    g.beam(black, clasp, radial(0.941, a, 3.536), 0.057, 0.052, 0.011)
  }
  for (const h of [3.136, 3.212])
    g.band(steel, origin, h - 0.024, h + 0.027, h < 3.2 ? 0.802 : 0.799, 0.741, 0.011, 40, up)
  // Drain or heater manifold and an accessible bypass beside the ladder.
  const line = trim
  strand(
    g,
    line,
    Array.from({ length: 49 }, (_, k): V => radial(0.88, 0.382 + ((tau - 0.764) * k) / 48, 2.925)),
    0.035,
    10,
  )
  for (const s of sides) {
    const at = radial(0.88, s * 0.382, 2.925)
    formedTube(
      g,
      line,
      [
        at,
        [s * 0.34, 2.925, 0.919],
        [s * 0.441, 2.826, 0.919],
        [s * 0.441, 2.603, 0.919],
        [s * 0.441, 2.603, 0.436],
      ],
      0.031,
      0.059,
      8,
    )
    fitting(p, [s * 0.441, 2.702, 0.919], Y, 0.031)
    g.pipe(frame, [s * 0.441, 2.603, 0.466], [s * 0.441, 2.603, 0.771], 0.065, 14)
  }
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.5) * tau) / 10
    g.beam(steel, radial(0.745, a, 2.796), radial(0.879, a, 2.925), 0.037, 0.056)
    g.pipe(darkSteel, radial(0.847, a, 2.925), radial(0.921, a, 2.925), 0.054, 10)
  }
}

export function cladding(p: Plant) {
  const { g, panel, trim, frame } = p
  const count = 8
  for (let k = 0; k < count; k++) {
    const sweep = tau / count,
      a = k * sweep - 0.5 * sweep,
      b = a + sweep
    const p1 = shade(
      k === count - 1 ? p.inlay : panel,
      0.987 + 0.074 * Math.sin(k * 2.893),
      (k % 3) - 1,
    )
    const outer = 0.757,
      top = 0.694
    {
      skinPanel(
        p,
        shade(p1, 0.86),
        origin,
        up,
        a + 0.009,
        b - 0.009,
        0.847,
        1.132,
        0.835,
        outer,
        0.072,
        10,
      )
      skinPanel(p, p1, origin, up, a + 0.009, b - 0.009, 1.146, 2.759, outer, top, 0.074, 10)
    }
    // A quarter-turn fastener at each end of the standing seam.
    for (const h of [1.203, 2.685]) {
      const t = (h - 1.146) / (2.759 - 1.146),
        radius = outer * (1 - t) + top * t
      const angle = b - 0.071
      const outward: V = [Math.sin(angle), 0, Math.cos(angle)]
      bolt(p, radial(radius - 0.003, angle, h), outward, 0.026, true)
    }
    const v = radial(0.84, a, 0.879)
    g.pipe(frame, radial(0.764, a, 0.783), v, 0.039, 8)
  }
  // Split compression ring. Bands lock the rolled skin to the inner duct.
  const radius = 0.77
  for (const h of [1.113, 1.165])
    g.band(h < 1.12 ? trim : rubber, origin, h - 0.016, h + 0.013, radius, 0.708, 0.005, 48, up)
  g.band(steel, origin, 0.752, 0.768, 0.863, 0.842, 0, 48, up)
  g.band(rubber, origin, 2.76, 2.795, 0.797, 0.731, 0.009, 48, up)
  // Crimped boot and anchor studs follow the pitch circle on the curb.
  g.band(zinc, origin, 0.055, 0.086, 1.159, 1.115, 0.005, 48, up)
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.295) * Math.PI) / 8
    const c = radial(1.126, a, 0.119)
    bolt(p, c, Y, 0.037)
    g.beam(steel, radial(1.069, a, 0.214), radial(0.846, a, 0.388), 0.032, 0.067, 0.009)
  }
}

function ladder(p: Plant) {
  const { g, frame, trim } = p
  for (const s of sides) {
    const x = s * 0.272
    // Welded tabs take the rung loads. A separate fall arrest guide
    // leaves the rungs unobstructed and runs to a captive top eye.
    for (let i = 0; i < 11; i++) {
      const y = 0.293 + i * 0.275
      g.box(darkSteel, [x, y, 1.082], [0.086, 0.069, 0.079], 0.008)
      bolt(p, [x, y, 1.121], Z, 0.023, false)
    }
    for (const y of [0.763, 2.831]) {
      g.box(frame, [x, y, 0.829], [0.143, 0.151, 0.057], 0.014)
      g.box(steel, [x, y, 1.106], [0.097, 0.117, 0.028], 0.009)
      socketHead(g, [x, y, 1.119], Z, 0.016, bright)
    }
    formedTube(
      g,
      steel,
      [
        [x, 3.144, 1.081],
        [x, 3.519, 1.081],
        [x, 3.519, 0.893],
      ],
      0.028,
      0.111,
      10,
    )
    g.pipe(rubber, [x, 3.478, 1.012], [x, 3.478, 0.884], 0.036, 10)
  }
  for (let i = 0; i < 11; i++) {
    const y = 0.293 + i * 0.275
    for (const q of [-1, 1])
      g.box(q < 0 ? edge : steel, [0, y + 0.019, 1.081 + q * 0.011], [0.427, 0.007, 0.008])
  }
  g.pipe(zinc, [0, 0.297, 1.048], [0, 3.176, 1.048], 0.009, 8)
  for (const y of [0.293, 3.043]) {
    g.box(trim, [0, y, 1.055], [0.043, 0.095, 0.057], 0.01)
    g.pipe(steel, [0, y + 0.014, 1.047], [0, y + 0.121, 1.047], 0.019, 8)
  }
  g.band(frame, [0, 3.188, 1.048], -0.021, 0.022, 0.047, 0.023, 0.006, 16, front)
}

export function accessPlant(p: Plant) {
  const { g, panel, frame } = p
  ladder(p)
  // Swivelling maintenance door on the negative-X return duct. Two
  // draw clamps, a captive wheel and a grease-resistant inspection tag.
  const inlet: V = [-0.785, 1.783, 0]
  g.turn(
    frame,
    inlet,
    [
      [0.417, 0],
      [0.417, 0.356],
      [0.461, 0.339],
      [0.57, 0.31],
      [0.653, 0.296],
      [0.653, 0],
    ],
    36,
    front,
  )
  g.band(rubber, inlet, 0.615, 0.684, 0.317, 0.256, 0.008, 32, front)
  g.band(steel, inlet, 0.649, 0.702, 0.34, 0.266, 0.007, 32, front)
  g.band(panel, inlet, 0.634, 0.703, 0.265, 0, 0.015, 32, front)
  g.band(black, inlet, 0.698, 0.724, 0.213, 0, 0.006, 32, front)
  g.band(p.glass, inlet, 0.719, 0.729, 0.182, 0, 0.005, 28, front)
  for (let i = 0; i < 8; i++) {
    const angle = (tau * (i + 0.5)) / 8
    const x = inlet[0] + 0.301 * Math.cos(angle),
      y = inlet[1] + 0.301 * Math.sin(angle)
    bolt(p, [x, y, 0.702], Z, 0.044)
  }
  for (const s of sides) {
    const x = inlet[0] + s * 0.294
    g.box(frame, [x, 1.795, 0.637], [0.124, 0.238, 0.118], 0.026)
    g.pipe(steel, [x, 1.641, 0.635], [x, 1.949, 0.635], 0.041, 12)
    g.pipe(enamel, [x, 1.913, 0.635], [x, 2.024, 0.635], 0.047, 12)
    g.band(black, [x, 0, 0.635], 1.773, 1.818, 0.056, 0.027, 0.009, 12, up)
  }
  // Narrow half guard retained by the clean-out hinge, clear of the
  // ladder. Seal pressure and aperture are read at waist height.
  formedTube(
    g,
    zinc,
    [
      [-1.08, 1.771, 0.663],
      [-1.08, 1.771, 0.856],
      [-0.447, 1.771, 0.856],
      [-0.447, 1.771, 0.612],
    ],
    0.023,
    0.061,
    8,
  )
  g.box(frame, [-0.781, 1.357, 0.426], [0.456, 0.191, 0.264], 0.024)
  tag(p, [-0.781, 1.358, 0.563], 0.349, 'H-61')
  g.beam(frame, [-0.531, 1.334, 0.401], [-0.829, 1.335, 0.393], 0.122, 0.11)
  const control: V = [0.907, 1.153, 0.982]
  hatch(p, control, 0.381, 0.528, panel)
  g.box(rubber, [0.902, 1.487, 0.856], [0.243, 0.257, 0.127], 0.039)
  dial(p, [0.903, 1.552, 0.959], 0.14, 0.58)
  tag(p, [0.905, 0.981, 1.015], 0.237, 'F-22')
  rub(p, [0.901, 0.914, 1.007], 0.254)
  for (const s of sides) {
    const u = 0.904 + s * 0.148
    g.pipe(darkSteel, [u, 1.086, 0.769], [u, 1.156, 0.769], 0.046, 12)
    g.pipe(bright, [u, 0.802, 0.88], [u, 0.921, 0.88], 0.033, 10)
    const path = bezier(
      [u, 0.83, 0.88],
      [u - 0.052, 0.302, 0.95],
      [0.419, 0.612, 0.571],
      [0.499, 0.823, 0.557],
      18,
    )
    strand(g, s === 1 ? wire : trimCable, path, 0.022, 8)
  }
  const h = 0.815
  milled(g, black, [0.916, h, 0.499], 0.357, 0.216, 0.439, 0.043, 0.012, 3)
  strip(p, caution, 0.909, h, 0.7185, 0.273, 0.133)
  stencil(p, [0.919, h, 0.71936], '24', 0.101, ink)
  g.beam(frame, [0.808, 0.86, 0.561], [0.563, 0.654, 0.294], 0.131, 0.112)
  // The front lamp is docked inside a guard on the control support.
  g.box(frame, [1.119, 1.24, 0.854], [0.096, 0.203, 0.144], 0.017)
  g.pipe(black, [1.143, 1.316, 0.842], [1.143, 1.432, 0.842], 0.048, 12)
  g.pipe(p.signal, [1.143, 1.422, 0.842], [1.143, 1.543, 0.842], 0.046, 16, 0.034)
  g.pipe(steel, [1.143, 1.536, 0.842], [1.143, 1.561, 0.842], 0.042, 12)
}
const trimCable = metal.cord(0x62594c)

export function cylinder(p: Plant, s: number) {
  const { g, frame, panel, trim } = p
  const x = s * 1.196
  // Dust wiper and a secondary polished sleeve terminate inside the clevis.
  const here: V = [x, 0, 0.026]
  for (const h of [2.315, 3.115, 3.264]) {
    g.band(
      h === 3.264 ? rubber : steel,
      here,
      h - 0.029,
      h + 0.029,
      h > 3.2 ? 0.153 : 0.142,
      0.107,
      0.009,
      24,
      up,
    )
  }
  g.band(trim, here, 3.275, 3.333, 0.098, 0.072, 0.009, 20, up)
  g.band(frame, here, 4.033, 4.13, 0.115, 0.065, 0.014, 20, up)
  for (const side of sides) {
    const pin: V = [x + side * 0.109, 4.196, 0.026]
    g.box(frame, [pin[0], 4.172, 0.026], [0.078, 0.192, 0.269], 0.027)
    g.pipe(zinc, [pin[0], 4.183, 0.026], [pin[0] + side * 0.068, 4.183, 0.026], 0.074, 12)
    socketHead(g, [pin[0] + side * 0.068, 4.183, 0.026], [side, 0, 0], 0.04, steel)
  }
  g.band(steel, [0, 1.932, 0.026], x - 0.171, x + 0.176, 0.182, 0.155, 0.006, 32)
  for (let i = 0; i < 6; i++) {
    const a = (tau * i) / 6
    bolt(p, [x + s * 0.192, 1.932 + Math.sin(a) * 0.131, 0.026 + Math.cos(a) * 0.131], [s, 0, 0], 0.028)
  }
  for (const h of [2.463, 3.003]) {
    const end = x + s * 0.196
    g.pipe(frame, [x, h, 0.054], [end, h, 0.054], 0.049, 14)
    fitting(p, [x + s * 0.159, h, 0.054], X, 0.049)
    g.band(zinc, [end, 0, 0.054], h - 0.034, h + 0.041, 0.059, 0, 0.007, 12, up)
  }
  // The travelling line has slack for extension. The return follows
  // the fixed strut, retained at its own pair of brackets.
  const a: V = [x + s * 0.196, 3.014, 0.054],
    b: V = [x + s * 0.196, 2.442, 0.054]
  strand(
    g,
    wire,
    bezier(a, [x + s * 0.277, 3.392, 0.46], [x + s * 0.346, 2.518, 0.559], b, 26),
    0.026,
    10,
  )
  formedTube(
    g,
    steel,
    [
      b,
      [x + s * 0.196, 2.172, 0.054],
      [x + s * 0.092, 1.752, -0.218],
      [s * 1.054, 0.449, -0.218],
      [s * 0.954, 0.179, -0.244],
    ],
    0.028,
    0.11,
    8,
  )
  for (const h of [0.693, 1.465]) {
    const u = s * (0.948 + h * 0.132)
    g.beam(steel, [u, h, 0.04], [u + s * 0.071, h, -0.232], 0.044, 0.052)
    g.box(rubber, [u + s * 0.061, h, -0.213], [0.089, 0.084, 0.079], 0.011)
  }
  // Embossed load rating, clamp ears and hinge dust seal.
  const at: V = [x, 2.761, 0.154]
  g.box(darkSteel, at, [0.19, 0.264, 0.039], 0.015)
  tag(p, [x, 2.799, 0.176], 0.164, s < 0 ? 'A-1' : 'A-2')
  strip(p, paper, x, 2.689, 0.1735, 0.112, 0.056)
  stencil(p, [x, 2.688, 0.17436], '16', 0.046, ink)
  for (const h of [2.567, 2.942]) g.band(panel, here, h - 0.017, h + 0.021, 0.139, 0.113, 0.006, 20, up)
}
