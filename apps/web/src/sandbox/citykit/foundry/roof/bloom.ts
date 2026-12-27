import { wet } from './wet.ts'
import { salt } from './salt.ts'
import { thaw } from './thaw.ts'
import type { PortTheme } from '../../../berths/reserve'
import type { Works } from '../../../port/kit'
import { formedTube, metal, milled } from '../../../port/metalwork.ts'
import { X, Y, Z, type V } from '../../../vessel/geometry.ts'
import { forge, shade, socketHead, strand, bezier } from '../form.ts'
import { roll, skinPanel } from './sheet.ts'
import {
  bolt,
  ceramic,
  darkSteel,
  dial,
  edge,
  faded,
  fitting,
  paper,
  rub,
  stencil,
  strip,
  tag,
  wire,
  zinc,
} from './hardware.ts'
import {
  black,
  bone,
  breaker,
  bright,
  enamel,
  front,
  isolator,
  plant,
  port,
  rubber,
  sides,
  steel,
  up,
  type Plant,
} from './stock.ts'

const culture = metal.glass(0x426066)
const gauge = metal.glass(0x79ad72)
const x = -0.614
const tank: V = [x, 0, 0.036]

// Dished pressure ends, rolled rim, dark culture glass and a sealed
// gearmotor. The sight column sits between two branches into the tank.
function vessel(p: Plant) {
  const { g, frame, trim, panel, fine, n, signal } = p
  const k = fine ? 56 : 16
  g.turn(
    frame,
    tank,
    [
      [0.298, 0],
      [0.298, 0.473],
      [0.424, 0.554],
      [0.591, 0.756],
      [0.681, 0.785],
      [0.681, 0],
    ],
    k,
    up,
  )
  g.band(culture, tank, 0.658, 2.198, 0.749, 0, 0, k, up)
  if (fine) {
    roll(
      p,
      panel,
      tank,
      up,
      [
        [2.163, 0.723, 0.69],
        [2.169, 0.764, 0.73],
        [2.183, 0.772, 0.86],
        [2.204, 0.775, 1.01],
        [2.246, 0.774, 1.03],
        [2.284, 0.766, 0.93],
        [2.322, 0.749, 0.96],
        [2.355, 0.728, 1.01],
        [2.394, 0.692, 1.02],
        [2.448, 0.621, 0.98],
        [2.49, 0.545, 0.95],
        [2.529, 0.446, 1.02],
        [2.551, 0.336, 0.99],
        [2.558, 0.292, 0.78],
        [2.551, 0.226, 0.67],
      ],
      k,
    )
  } else
    g.turn(
      panel,
      tank,
      [
        [2.181, 0],
        [2.181, 0.774],
        [2.258, 0.771],
        [2.315, 0.754],
        [2.387, 0.701],
        [2.453, 0.612],
        [2.506, 0.503],
        [2.554, 0.38],
        [2.554, 0],
      ],
      k,
      up,
    )
  for (const y of [0.686, 2.112]) g.band(trim, tank, y, y + 0.078, 0.799, 0.716, 0, k, up)
  g.band(black, tank, 2.531, 2.663, 0.282, 0, fine ? 0.019 : 0, n, up)
  g.band(fine ? steel : trim, tank, 2.631, 3.055, 0.187, 0, 0, n, up)
  g.band(frame, tank, 3.028, fine ? 3.131 : 3.132, 0.214, 0, 0.017, n, up)
  g.box(panel, [x + 0.187, 2.821, 0.109], [0.143, 0.232, 0.176], fine ? 0.021 : 0)
  for (const y of [0.843, 1.98]) g.pipe(frame, [x, y, 0.696], [x, y, 0.955], 0.085, n)
  g.band(rubber, [x, 0, 0.888], 0.825, 1.992, 0.067, 0, 0, n, up)
  g.box(gauge, [x, 1.375, 0.938], [0.055, 0.921, 0.058])
  g.box(signal, [x, 1.185, 0.964], [0.041, 0.544, 0.017])
  {
    for (const s of sides)
      g.beam(trim, [x + s * 0.515, 0.715, 0.601], [x + s * 0.515, 2.147, 0.601], 0.053, 0.052)
    g.band(panel, tank, 1.43, 1.523, 0.774, 0.729, 0, k, up)
  }
  if (!fine) return
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4,
      c = Math.cos(a),
      s = Math.sin(a)
    g.pipe(
      steel,
      [x + c * 0.769, 2.17, 0.036 + s * 0.769],
      [x + c * 0.769, 2.222, 0.036 + s * 0.769],
      0.024,
      6,
      0.018,
    )
    g.pipe(
      bright,
      [x + c * 0.184, 2.673, 0.036 + s * 0.184],
      [x + c * 0.184, 3.047, 0.036 + s * 0.184],
      0.022,
      6,
    )
  }
  for (let i = 0; i < 9; i++)
    g.box(
      i === 6 ? p.accent : bone,
      [x, 0.975 + i * 0.103, 0.972],
      [i % 4 ? 0.04 : 0.068, 0.011, 0.015],
    )
  g.box(trim, [x, 2.915, -0.154], [0.097, 0.076, 0.092])
}

function filters(p: Plant) {
  const { g, panel, trim, frame, n, fine, accent, signal } = p
  for (const u of [0.638, 1.218]) {
    const at: V = [u, 0, -0.079]
    if (fine) {
      roll(
        p,
        steel,
        at,
        up,
        [
          [0.296, 0.14, 0.71],
          [0.338, 0.175, 0.87],
          [0.369, 0.201, 0.98],
          [0.411, 0.21, 1.06],
          [0.582, 0.21, 0.69],
          [0.746, 0.21, 0.94],
          [1.326, 0.21, 1.11],
          [1.566, 0.21, 0.81],
          [1.721, 0.209, 0.9],
          [1.798, 0.195, 1.03],
          [1.819, 0.19, 0.69],
        ],
        32,
      )
    } else
      g.turn(
        steel,
        at,
        [
          [0.296, 0],
          [0.296, 0.153],
          [0.412, 0.21],
          [1.716, 0.21],
          [1.82, 0.192],
          [1.82, 0],
        ],
        n,
        up,
      )
    for (const y of [0.527, 1.574]) g.band(frame, at, y, y + 0.103, 0.236, 0.201, 0, n, up)
    g.band(accent, at, 1.799, 1.884, 0.241, 0, fine ? 0.012 : 0, n, up)
    if (fine) {
      g.pipe(trim, [u, 1.823, 0.127], [u, 1.823, 0.197], 0.026, 6)
      g.box(bone, [u, 0.86, 0.121], [0.186, 0.26, 0.042], 0.017)
      tag(p, [u, 0.887, 0.146], 0.155, u < 1 ? 'F-1' : 'F-2')
    }
  }
  // Flow crosses over once, from the head of the reactor into the
  // membrane train. The parallel housings return through a low header.
  formedTube(
    g,
    trim,
    [
      [x + 0.437, 2.382, -0.079],
      [x + 0.437, 2.783, -0.079],
      [0.638, 2.783, -0.079],
      [0.638, 1.855, -0.079],
    ],
    0.064,
    0.167,
    fine ? 20 : 6,
  )
  formedTube(
    g,
    frame,
    [
      [0.638, 2.124, -0.079],
      [1.218, 2.124, -0.079],
      [1.218, 1.847, -0.079],
    ],
    0.076,
    0.107,
    fine ? 16 : 6,
  )
  g.pipe(trim, [0.607, 0.734, -0.079], [1.244, 0.734, -0.079], 0.077, n)
  {
    // Exposed plate heat exchanger, drained down from the two headers.
    g.box(frame, [0.934, 1.031, 0.105], [0.262, 0.721, 0.189])
    for (let i = 0; i < (fine ? 7 : 4); i++)
      g.box(trim, [0.934, 0.735 + i * (fine ? 0.094 : 0.18), 0.165], [0.346, 0.044, 0.115])
  }
  // Read the process and isolate the motor from the front without
  // stepping over either rear line.
  g.box(frame, [0.943, 0.652, 0.576], [0.244, 0.746, 0.229])
  if (fine) {
    forge(
      g,
      panel,
      [0.943, 0, 0.586],
      up,
      [
        [0.859, 0.098, 0.368, 0.006, 0, 6],
        [0.865, 0.124, 0.389, 0.006, 0, 6],
        [0.883, 0.145, 0.416, 0.004, 0, 7],
        [0.902, 0.145, 0.421, 0.003, 0, 8],
        [1.3, 0.147, 0.426, -0.043, 0, 8],
        [1.337, 0.14, 0.404, -0.052, 0, 7],
        [1.354, 0.129, 0.383, -0.056, 0, 7],
        [1.361, 0.112, 0.372, -0.056, 0, 6],
      ],
      40,
      (j, i) =>
        shade(panel, [0.71, 0.87, 1.07, 0.97, 0.98, 1.08, 1.04, 0.9][j] + 0.021 * Math.sin(0.47 * i)),
    )
  } else
    g.loft(
      panel,
      [
        [0.864, 0.147, 0.418, 0.047],
        [1.309, 0.14, 0.426, 0.048, -0.062],
        [1.362, 0.115, 0.37, 0.031, -0.081],
      ],
      [0.943, 0, 0.586],
      up,
    )
  if (fine) {
    milled(g, black, [0.852, 1.11, 0.693], 0.401, 0.224, 0.103, 0.026, 0.012, 3)
    milled(g, p.glass, [0.852, 1.141, 0.744], 0.361, 0.124, 0.019, 0.014, 0.005, 2)
    // pH is deliberately separate from the filter-load histogram.
    stencil(p, [0.717, 1.146, 0.7535], 'PH', 0.033, paper)
    stencil(p, [0.773, 1.145, 0.7535], '7', 0.072, signal)
    strip(p, signal, 0.802, 1.114, 0.7535, 0.009, 0.009)
    stencil(p, [0.831, 1.145, 0.7535], '4', 0.072, signal)
    strip(p, zinc, 0.868, 1.142, 0.7535, 0.004, 0.074)
    for (let i = 0; i < 8; i++)
      strip(p, i < 5 ? signal : frame, 0.89 + i * 0.015, 1.131, 0.7535, 0.01, 0.023 + i * 0.006)
    for (const u of [0.583, 1.317]) bolt(p, [u, 1.058, 0.702], Z, 0.018, false)
    g.box(ceramic, [0.851, 0.962, 0.722], [0.366, 0.048, 0.04], 0.004)
    for (let k = 0; k < 3; k++) {
      stencil(p, [0.749 + 0.089 * k, 0.962, 0.742], 'F' + (k + 1), 0.024, black)
    }
    rub(p, [0.837, 1.021, 0.7445], 0.289)
  } else {
    g.box(black, [0.852, 1.11, 0.693], [0.409, 0.221, 0.103])
    g.box(signal, [0.841, 1.149, 0.745], [0.258, 0.025, 0.013])
  }
  breaker(p, 1.211, 1.092, 0.709)
  if (fine) {
    for (let j = 0; j < 3; j++)
      g.box(j === 0 ? accent : bright, [0.749 + 0.089 * j, 1.063, 0.744], [0.052, 0.026, 0.026])
    formedTube(
      g,
      rubber,
      [
        [0.922, 0.577, 0.561],
        [0.922, 0.577, 0.241],
        [1.218, 0.577, 0.241],
        [1.218, 0.577, 0.106],
      ],
      0.025,
      0.077,
      6,
    )
  }
}

export function bloom(w: Works, theme: PortTheme, fine: boolean) {
  const p = plant(w, theme, fine),
    { g, frame, tread } = p
  if (theme === 'ice') return thaw(p)
  if (theme === 'badlands') return salt(p)
  for (const s of sides) for (const q of sides) isolator(p, s * 1.311, q * 0.647, 0.211)
  g.loft(
    frame,
    [
      [0.126, 0.799, 1.48, 0.136],
      [0.193, 0.906, 1.61, 0.168],
      [0.309, 0.893, 1.593, 0.161],
    ],
    [0, 0, 0],
    up,
  )
  g.box(tread, [0.974, 0.314, 0.532], [1.041, 0.035, 0.587])
  vessel(p)
  filters(p)
  port(p, x, 0.943, -1.128, -0.562, 0.121)
  port(p, 1.218, 0.734, -1.128, -0.238, 0.094)
  plumbing(p)
  wet(p)
  if (fine) {
    retention(p)
    frameDetails(p)
    jacket(p)
    returnPlant(p)
    stirrer(p)
  }
}

// The shell has separate retaining flanges, a weathered filler neck, and
// a field-removable sight unit. The marks follow the height of its float.
function retention(p: Plant) {
  const { g, trim, frame } = p
  for (const y of [0.722, 2.151]) {
    g.band(rubber, tank, y - 0.011, y + 0.009, 0.803, 0.773, 0, 36, up)
    g.band(zinc, tank, y + 0.016, y + 0.025, 0.802, 0.784, 0, 36, up)
    for (let i = 0; i < 12; i++) {
      const a = ((i + 0.32) * Math.PI) / 6,
        c = Math.cos(a),
        s = Math.sin(a)
      const u = x + c * 0.793,
        v = 0.036 + s * 0.793
      g.pipe(darkSteel, [u, y - 0.044, v], [u, y + 0.044, v], 0.017, 6)
    }
  }
  for (const h of [2.283, 2.488])
    g.band(
      steel,
      tank,
      h - 0.01,
      h + 0.006,
      h < 2.4 ? 0.781 : 0.559,
      h < 2.4 ? 0.733 : 0.457,
      0,
      36,
      up,
    )
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    bolt(p, [x + 0.241 * Math.sin(a), 2.663, 0.036 + 0.241 * Math.cos(a)], Y, 0.03)
  }
  g.band(steel, tank, 3.041, 3.057, 0.221, 0.203, 0, 24, up)
  g.band(zinc, tank, 2.703, 2.725, 0.198, 0.176, 0, 24, up)
  // Flush fan screen under the rain cap.
  for (let i = -5; i <= 5; i++) {
    const w = 2 * Math.sqrt(0.157 ** 2 - (i * 0.026) ** 2)
    g.box(rubber, [x, 3.129, 0.036 + i * 0.026], [w, 0.006, 0.014])
  }
  // Stiffened rail, sight glass guards and bleed plugs.
  for (const s of sides) g.box(steel, [x + s * 0.063, 1.411, 0.928], [0.014, 1.071, 0.036])
  for (const y of [0.843, 1.98]) {
    g.band(bright, [x, y, 0], 0.918, 0.951, 0.098, 0.079, 0.006, 16, front)
    for (const s of sides) g.pipe(steel, [x + s * 0.055, y, 0.947], [x + s * 0.055, y, 0.971], 0.011, 6)
    g.pipe(trim, [x, y, 0.948], [x, y, 0.98], 0.039, 8)
  }
  g.box(black, [x + 0.111, 1.398, 0.904], [0.104, 0.783, 0.044])
  for (let i = 0; i < 13; i++)
    strip(
      p,
      i === 9 ? enamel : paper,
      x + 0.102,
      1.073 + i * 0.053,
      0.926,
      i % 3 ? 0.028 : 0.061,
      0.008,
    )
  g.box(frame, [x + 0.267, 1.846, 0.759], [0.322, 0.146, 0.165], 0.019)
  tag(p, [x + 0.267, 1.846, 0.846], 0.301, 'P-18')
  // Locking dogs on both filter caps and replaceable fibre rings.
  for (const u of [0.638, 1.218]) {
    g.band(rubber, [u, 0, -0.079], 1.804, 1.841, 0.245, 0.211, 0, 24, up)
    g.band(zinc, [u, 0, -0.079], 1.88, 1.932, 0.128, 0.063, 0, 20, up)
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.29) * Math.PI) / 3
      const b = u + 0.198 * Math.cos(a),
        c = -0.079 + 0.198 * Math.sin(a)
      bolt(p, [b, 1.884, c], Y, 0.034, false)
    }
  }
}

function plumbing(p: Plant) {
  const { g, trim } = p
  // Pneumatic bypass across the membranes. Branch before each crimp.
  for (const u of [0.638, 1.218]) {
    formedTube(
      g,
      steel,
      [
        [u, 1.412, 0.068],
        [u, 1.412, 0.356],
        [u, 1.684, 0.356],
        [u, 1.684, 0.459],
      ],
      0.027,
      0.059,
      8,
    )
    fitting(p, [u, 1.412, 0.239], Z, 0.027)
    dial(p, [u, 1.684, 0.479], 0.119, u < 1 ? 0.41 : 0.646)
    g.box(black, [u, 1.34, 0.138], [0.138, 0.158, 0.095])
  }
  // HV lead runs from the stirrer to a gland on the instrument pedestal.
  formedTube(
    g,
    wire,
    [
      [x + 0.186, 2.828, 0.161],
      [x + 0.186, 2.828, 0.384],
      [0.342, 2.374, 0.39],
      [0.343, 1.089, 0.394],
      [0.521, 0.538, 0.432],
      [0.923, 0.538, 0.526],
    ],
    0.024,
    0.103,
    8,
  )
  fitting(p, [x + 0.186, 2.828, 0.237], Z, 0.024)
  fitting(p, [0.342, 1.983, 0.392], Y, 0.024)
  for (const h of [1.192, 2.075]) {
    g.beam(steel, [0.341, h, 0.388], [0.623, h, 0.094], 0.033, 0.058)
    g.band(rubber, [0.343, 0, 0.392], h - 0.022, h + 0.024, 0.037, 0, 0, 8, up)
  }
  // Sanitary flange positions leave the elbow tangencies uninterrupted.
  const r = 0.064
  fitting(p, [0.139, 2.783, -0.079], X, r)
  fitting(p, [0.638, 2.397, -0.079], Y, r)
  fitting(p, [0.93, 2.124, -0.079], X, 0.076)
  // Low sample cock, guard and flexible rinse return.
  const check: V = [-1.125, 0.854, 0]
  g.pipe(steel, [-1.125, 0.854, 0.481], [-1.125, 0.854, 0.813], 0.062, 12)
  fitting(p, [-1.125, 0.854, 0.668], Z, 0.062)
  g.band(enamel, check, 0.809, 0.844, 0.133, 0.107, 0.006, 20, front)
  g.band(bright, check, 0.793, 0.855, 0.041, 0, 0.006, 12, front)
  for (let i = 0; i < 3; i++) {
    const a = 0.632 + (i * 2 * Math.PI) / 3,
      c = Math.cos(a),
      s = Math.sin(a)
    g.beam(
      enamel,
      [check[0] + 0.022 * c, check[1] + 0.022 * s, 0.823],
      [check[0] + 0.118 * c, check[1] + 0.118 * s, 0.823],
      0.023,
      0.026,
    )
  }
  formedTube(
    g,
    wire,
    [
      [-1.125, 0.834, 0.717],
      [-1.125, 0.447, 0.717],
      [-1.469, 0.423, 0.52],
      [-1.461, 0.429, -0.593],
      [-0.606, 0.446, -0.91],
      [-0.606, 0.948, -0.916],
    ],
    0.034,
    0.143,
    8,
  )
  fitting(p, [-1.125, 0.699, 0.717], Y, 0.034)
  g.pipe(trim, [-1.416, 0.303, 0.109], [-1.416, 0.432, 0.109], 0.036, 8)
  g.box(black, [-1.423, 0.435, 0.11], [0.19, 0.057, 0.081], 0.011)
}

function frameDetails(p: Plant) {
  const { g, frame, trim } = p
  for (const s of sides) {
    g.box(darkSteel, [0.004, 0.237, s * 0.899], [2.828, 0.095, 0.032])
    g.box(faded, [0, 0.281, s * 0.915], [2.773, 0.011, 0.009])
    g.box(black, [s * 1.59, 0.226, 0], [0.031, 0.13, 1.361])
    g.box(zinc, [s * 1.604, 0.262, 0], [0.012, 0.027, 1.263])
    for (const q of sides) {
      bolt(p, [s * 1.368, 0.309, q * 0.66], Y, 0.041)
      g.box(trim, [s * 1.438, 0.316, q * 0.574], [0.122, 0.034, 0.136], 0.011)
      g.pipe(black, [s * 1.437, 0.32, q * 0.574], [s * 1.437, 0.349, q * 0.574], 0.033, 6)
    }
  }
  for (let i = 0; i < 12; i++) {
    const u = -1.255 + i * 0.23
    g.box(black, [u, 0.23, 0.915], [0.131, 0.031, 0.021], 0.005)
  }
  tag(p, [-0.492, 0.235, 0.927], 0.237, 'C-04')
  rub(p, [0.66, 0.263, 0.915], 1.236)
  for (let i = 0; i < 16; i++) {
    const u = 0.496 + i * 0.064
    g.box(i % 4 ? edge : steel, [u, 0.329, 0.559], [0.034, 0.021, 0.479])
  }
  g.box(frame, [-0.625, 0.309, 0.728], [1.46, 0.037, 0.197])
  for (let i = 0; i < 22; i++)
    g.box(i % 3 ? steel : edge, [-1.291 + i * 0.064, 0.332, 0.728], [0.041, 0.024, 0.166])
  g.box(zinc, [0.955, 0.421, 0.691], [0.239, 0.029, 0.061])
  // Tethered isolation station: connector, pull leads and switch index.
  g.box(black, [1.111, 0.631, 0.549], [0.127, 0.429, 0.174], 0.026)
  g.pipe(steel, [1.11, 0.82, 0.554], [1.11, 0.938, 0.554], 0.047, 10)
  formedTube(
    g,
    wire,
    [
      [1.109, 0.647, 0.521],
      [1.33, 0.647, 0.499],
      [1.325, 0.383, 0.415],
      [1.025, 0.383, 0.427],
      [1.025, 0.383, 0.276],
    ],
    0.021,
    0.055,
    8,
  )
  fitting(p, [1.327, 0.517, 0.457], Y, 0.022)
}

/** Removable insulation sections leave the gauge and lower service
 * valve exposed. Each panel steps over the split-line and clamping
 * ring. */
function jacket(p: Plant) {
  const { g, panel, frame } = p
  const start = 0.829,
    count = 5,
    width = (Math.PI * 2 - start * 2) / count
  {
    for (let j = 0; j < count; j++) {
      const a = start + j * width,
        b = a + width
      const r = 0.773
      for (const [lo, hi] of [
        [0.754, 1.444],
        [1.51, 2.128],
      ]) {
        const m = shade(j === count - 2 ? steel : panel, 0.915 + 0.084 * Math.sin(j * 3.41 + hi))
        skinPanel(p, m, tank, up, a + 0.008, b - 0.008, lo, hi, r, r, r - 0.728, 13)
        for (const angle of [a + 0.081, b - 0.081]) {
          const c = Math.cos(angle),
            s = Math.sin(angle)
          for (const h of [lo + 0.051, hi - 0.058])
            bolt(p, [x + s * (r - 0.003), h, 0.036 + c * (r - 0.003)], [s, 0, c], 0.022, false)
        }
      }
    }
  }
  // Pressure equalisation valve and lifting lugs on the dished head.
  for (const s of sides) {
    const u = x + 0.362 * s
    g.band(steel, [u, 0, 0.328], 2.468, 2.561, 0.087, 0, 0.012, 16, up)
    g.band(frame, [u, 2.589, 0.328], -0.035, 0.035, 0.081, 0.051, 0.007, 20, front)
    g.band(bright, [u, 2.589, 0.328], 0.033, 0.042, 0.065, 0.045, 0.003, 20, front)
  }
  const stem: V = [x - 0.391, 0, -0.224]
  g.band(zinc, stem, 2.419, 2.647, 0.079, 0, 0.016, 16, up)
  g.band(darkSteel, stem, 2.598, 2.713, 0.111, 0, 0.008, 16, up)
  g.band(bright, stem, 2.666, 2.828, 0.068, 0, 0.011, 12, up)
  g.band(p.accent, stem, 2.799, 2.859, 0.091, 0, 0.009, 20, up)
  g.pipe(black, [stem[0] - 0.038, 2.646, stem[2]], [stem[0] - 0.244, 2.646, stem[2]], 0.045, 12)
  g.band(steel, [stem[0] - 0.244, 2.646, stem[2]], -0.009, 0.03, 0.055, 0.031, 0.004, 12)
  // Handrail follows the rim clear of the casing.
  for (const y of [1.294, 1.886]) {
    const r = 0.859
    const arc = Array.from({ length: 24 }, (_, i): V => {
      const a = -0.809 - (i * 1.708) / 23
      return [x + Math.sin(a) * r, y, 0.036 + Math.cos(a) * r]
    })
    strand(g, steel, arc, 0.022, 10)
    for (const end of [arc[0], arc.at(-1)!]) {
      const u = x + (end[0] - x) * 0.732,
        v = 0.036 + (end[2] - 0.036) * 0.732
      g.pipe(black, [u, y, v], end, 0.028, 12)
    }
  }
  // Vibration sensor wired separately from the motor lead.
  const a: V = [x + 0.11, 2.788, -0.112],
    b: V = [0.112, 2.115, -0.364]
  strand(g, wire, bezier(a, [x + 0.381, 2.843, -0.695], [0.298, 2.712, -0.391], b, 24), 0.014, 10)
  g.beam(steel, b, [x + 0.391, 2.116, -0.38], 0.036)
}

// The transfer pump and its non-return pipe occupy the otherwise
// inaccessible rear of the skid. The black bleed hose shares the return.
function returnPlant(p: Plant) {
  const { g, frame, panel } = p
  const c: V = [0.594, 0.613, -0.587]
  for (const s of sides) {
    g.box(frame, [c[0] + s * 0.193, 0.396, c[2]], [0.129, 0.208, 0.314], 0.019)
    g.box(steel, [c[0] + s * 0.193, 0.336, c[2]], [0.246, 0.075, 0.446], 0.014)
    bolt(p, [c[0] + s * 0.193, 0.371, c[2] - 0.181], Y, 0.029)
    bolt(p, [c[0] + s * 0.193, 0.371, c[2] + 0.181], Y, 0.029)
  }
  g.turn(
    panel,
    c,
    [
      [-0.346, 0],
      [-0.346, 0.166],
      [-0.296, 0.209],
      [0.204, 0.209],
      [0.293, 0.155],
      [0.293, 0],
    ],
    24,
  )
  g.band(darkSteel, c, -0.276, -0.194, 0.274, 0, 0.019, 24)
  g.band(zinc, c, -0.252, -0.238, 0.282, 0.243, 0, 24)
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    const y = c[1] + 0.212 * Math.cos(a),
      z = c[2] + 0.212 * Math.sin(a)
    g.beam(steel, [0.439, y, z], [0.785, y, z], 0.026, 0.031)
  }
  formedTube(
    g,
    zinc,
    [
      [0.261, 0.613, -0.587],
      [0.066, 0.613, -0.587],
      [0.066, 0.943, -0.818],
      [-0.605, 0.943, -0.818],
    ],
    0.056,
    0.126,
    14,
  )
  g.band(darkSteel, [0, 0.943, -0.818], -0.322, -0.197, 0.069, 0, 0.007, 16)
  fitting(p, [-0.256, 0.943, -0.818], X, 0.061)
  formedTube(
    g,
    steel,
    [
      [0.82, 0.613, -0.587],
      [1.007, 0.613, -0.587],
      [1.069, 0.79, -0.587],
      [1.219, 0.79, -0.587],
    ],
    0.061,
    0.084,
    12,
  )
  g.pipe(frame, [1.218, 0.681, -0.587], [1.218, 0.834, -0.587], 0.09, 16)
  // Paired accumulator and capillary clips across the back of both tubes.
  g.pipe(frame, [0.285, 0.913, -0.379], [0.282, 1.641, -0.379], 0.103, 20)
  g.pipe(p.accent, [0.282, 1.607, -0.379], [0.282, 1.721, -0.379], 0.112, 16, 0.043)
  formedTube(
    g,
    steel,
    [
      [0.343, 0.66, -0.532],
      [0.282, 0.824, -0.379],
      [0.282, 0.961, -0.379],
    ],
    0.047,
    0.069,
    10,
  )
  for (const h of [1.05, 1.479]) {
    g.beam(steel, [0.282, h, -0.371], [0.637, h, -0.182], 0.041, 0.046)
    g.band(darkSteel, [0.282, 0, -0.379], h - 0.026, h + 0.032, 0.122, 0.098, 0, 16, up)
  }
  for (const u of [0.639, 1.217]) {
    g.pipe(zinc, [u, 1.255, -0.25], [u, 1.255, -0.419], 0.054, 16)
    formedTube(
      g,
      wire,
      [
        [u, 1.255, -0.396],
        [u, 1.255, -0.559],
        [u, 1.402, -0.622],
        [u, 1.756, -0.613],
        [u, 1.835, -0.418],
        [u, 1.835, -0.222],
      ],
      0.018,
      0.068,
      8,
    )
    fitting(p, [u, 1.255, -0.481], Z, 0.018)
    g.pipe(rubber, [u, 1.724, -0.638], [u, 1.724, -0.243], 0.028, 8)
  }
  for (const s of sides) {
    const u = s * 0.941
    g.box(zinc, [u, 0.276, -0.848], [0.318, 0.104, 0.091])
    g.band(frame, [u, 0.374, -0.849], -0.035, 0.035, 0.101, 0.065, 0.007, 24, front)
  }
}

function stirrer(p: Plant) {
  const { g, trim } = p
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI * (i + 0.5)) / 8
    const u = x + 0.197 * Math.sin(a),
      v = 0.036 + 0.197 * Math.cos(a)
    g.beam(darkSteel, [u, 2.731, v], [u, 3.039, v], 0.023, 0.022)
  }
  g.box(rubber, [x + 0.184, 2.811, 0.193], [0.126, 0.193, 0.034], 0.013)
  for (const s of sides)
    for (const q of sides)
      socketHead(g, [x + 0.186 + s * 0.043, 2.817 + q * 0.075, 0.209], Z, 0.011, trim)
  // The lead is retained by a bent saddle at the control cabinet.
  formedTube(
    g,
    zinc,
    [
      [0.795, 0.718, 0.612],
      [0.795, 0.718, 0.783],
      [1.107, 0.718, 0.783],
      [1.107, 0.718, 0.588],
    ],
    0.021,
    0.053,
    10,
  )
  g.box(steel, [0.943, 0.63, 0.683], [0.286, 0.309, 0.065], 0.013)
  tag(p, [0.944, 0.561, 0.719], 0.219, 'A-43')
}
