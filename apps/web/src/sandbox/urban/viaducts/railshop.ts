import type { Works } from '../../port/kit'
import { metal, formedTube, milled, captive, press } from '../../port/metalwork'
import { label, legend } from '../../port/legends'
import { letters } from '../../frontage/sign'
import { type V, X, Y, Z } from '../../vessel/geometry'
import { type Section, web, edge, rubber } from './sections'
import { lane } from './cableway'
const sides = [-1, 1]
const stainless = metal.turned(0xc0b9b2),
  panel = metal.enamel(0x8d908b),
  amber = metal.optic(0xffb858)
const warm = metal.optic(0xffe6c7),
  padded = metal.elastic(0x282c30),
  down: V = [0, -1, 0]
const brass = metal.satin(0xb48a58)

// A single laminated sheet between each pair of posts. Shared optical
// geometry has its own instance batch for all neighbouring stations.
export function windscreens(g: Works) {
  const clear = metal.clear(0x527e85)
  for (const k of sides)
    for (const [a, b] of [
      [-3.776, 0.51],
      [0.62, 4.962],
    ]) {
      const p = (y: number, z: number, x = 4.094): V => [k * x, y, z]
      g.g.face([p(-4.79, a), p(-4.79, b), p(-0.89, b), p(-0.89, a)], clear, [k, 0, 0])
      g.g.face([p(-4.79, a, 4.072), p(-4.79, b, 4.072), p(-0.89, b, 4.072), p(-0.89, a, 4.072)], clear, [
        -k,
        0,
        0,
      ])
    }
}

function transfer(g: Works, s: Section, fine: boolean) {
  const { skin, trim, frame, glow, pane } = s,
    t = g.g
  // The backs of the cars clear a continuous 1.38 m transfer corridor.
  t.box(skin, [0, -2.209, -4.791], [8.32, 8.17, 1.714], 0.134)
  t.box(frame, [0, -1.706, -3.883], [8.52, 1.52, 0.548], 0.079)
  t.box(web, [0, -2.94, -3.79], [7.914, 0.31, 0.341], 0.047)
  for (const k of sides) {
    const h = k * 1.561
    t.box(steelPlate, [h, -4.77, -3.912], [2.456, 2.921, 0.153], 0.042)
    t.box(warm, [h, -3.115, -3.779], [2.352, 0.074, 0.19])
    for (const j of sides) {
      const x = h + j * 0.55
      t.box(frame, [x, -4.802, -3.827], [1.081, 2.744, 0.106])
      t.box(pane, [x, -4.567, -3.772], [0.886, 1.586, 0.073], fine ? 0.031 : 0)
      t.box(trim, [x, -5.565, -3.758], [1.044, 0.11, 0.053])
      if (!fine) continue
      press(
        t,
        edge,
        [x, -4.567, -3.78],
        [
          [0, 0.999, 1.68, 0.097],
          [0.066, 0.989, 1.672, 0.091],
          [0.066, 0.86, 1.541, 0.076, stainless],
          [0.034, 0.825, 1.51, 0.063, padded],
        ],
        3,
      )
      t.box(web, [x, -5.978, -3.768], [0.987, 0.212, 0.049])
      t.box(glow, [x, -5.579, -3.722], [0.85, 0.016, 0.033])
      t.box(rubber, [x - j * 0.527, -4.822, -3.748], [0.023, 2.669, 0.074])
    }
    t.box(web, [h, -1.719, -3.586], [2.984, 0.897, 0.107], 0.042)
    t.box(trim, [h - k * 1.384, -1.727, -3.523], [0.123, 0.783, 0.046])
    letters(g, k < 0 ? 'A' : 'B', [h - k * 0.79, -1.728, -3.514], X, down, 0.627, glow[0], true, s.theme)
    legend(t, k < 0 ? label.wayOut : label.transit, [h + k * 0.414, -1.731, -3.518], 1.656, 0.414, 0.54)
    if (!fine) continue
    for (const x of [h - 1.172, h + 1.172]) {
      t.box(skin, [x, -4.721, -3.746], [0.167, 2.923, 0.293], 0.036)
      t.box(glow, [x, -4.48, -3.596], [0.034, 0.657, 0.047])
    }
    for (let i = 0; i < 3; i++)
      t.box(i === 1 ? rubber : edge, [h, -6.19, -3.617 + i * 0.154], [2.173, 0.043, 0.071])
    const x = k * 3.375
    milled(t, frame, [x, -4.681, -3.867], 0.738, 2.641, 0.174, 0.09, 0.027)
    milled(t, web, [x, -4.339, -3.735], 0.591, 1.254, 0.141, 0.092, 0.031)
    t.box(pane, [x, -4.351, -3.657], [0.546, 1.181, 0.061], 0.026)
    // Route strip and three station ticks sit beneath the wall display.
    const dx = x - 0.146
    t.box(glow, [dx, -4.357, -3.621], [0.012, 0.773, 0.018])
    for (let j = 0; j < 3; j++) {
      const y = -4.708 + j * 0.349
      t.pipe(j === 1 ? warm : glow, [dx, y, -3.625], [dx, y, -3.599], 0.042, 10)
      t.box(j === 1 ? warm : panel, [x + 0.072, y, -3.627], [0.219, 0.041, 0.019])
      t.box(steelPlate, [x + 0.031, y - 0.066, -3.626], [0.138, 0.022, 0.017])
    }
    legend(t, label.release, [x, -5.15, -3.766], 0.566, 0.141)
    for (let i = 0; i < 6; i++) t.box(web, [x, -5.394 - 0.057 * i, -3.77], [0.438, 0.028, 0.031])
  }
  if (!fine) return
  t.box(web, [0, -4.716, -3.842], [0.365, 2.966, 0.314], 0.045)
  legend(t, label.warning, [0, -4.312, -3.677], 0.325, 0.081)
  milled(t, steelPlate, [0, -4.925, -3.659], 0.226, 0.545, 0.081, 0.053, 0.016)
  for (const y of [-4.82, -5.047]) {
    t.pipe(rubber, [0, y, -3.625], [0, y, -3.567], 0.086, 12)
    t.pipe(y === -4.82 ? glow : amber, [0, y, -3.583], [0, y, -3.552], 0.061, 12)
  }
}

const steelPlate = metal.satin(0x687581)
function boarding(g: Works, s: Section, fine: boolean) {
  const { frame, trim, glow } = s,
    t = g.g
  // The island occupies only the 1.40 m space between the two cars.
  // Its aluminium edge reaches 26 mm below the saloon deck.
  t.box(frame, [0, -6.152, 0.94], [1.346, 0.117, 8.873], 0.031)
  t.box(steelPlate, [0, -6.103, 0.933], [1.318, 0.045, 8.844], 0.016)
  for (const k of sides) {
    t.box(trim, [k * 0.616, -6.077, 0.93], [0.091, 0.029, 8.758])
    for (const z of [-1.927, 1.927, 4.217]) {
      t.box(web, [k * 0.477, -6.073, z], [0.124, 0.034, 0.709])
      t.box(glow, [k * 0.477, -6.056, z], [0.061, 0.015, 0.573])
    }
    // A tactile bar interrupts the clear floor only behind the doorway.
    if (fine)
      for (let j = 0; j < 15; j++) t.box(brass, [k * 0.526, -6.056, (j - 7) * 0.084], [0.168, 0.013, 0.037])
    // The grated stopway beside each car is inaccessible from the
    // passenger island. Its high points stay below the vehicle floor.
    t.box(web, [lane * k, -6.192, 0.898], [2.649, 0.027, 8.607])
    for (const j of sides) {
      const x = lane * k + j * 1.144
      t.box(edge, [x, -6.177, 0.91], [0.124, 0.033, 8.564])
      if (fine)
        for (let i = 0; i < 13; i++) t.box(rubber, [x, -6.159, 1.153 + (i - 6) * 0.617], [0.099, 0.014, 0.154])
    }
    if (fine)
      for (let j = 0; j < 27; j++)
        t.box(panel, [lane * k, -6.173, 3.639 + (j - 13) * 0.094], [1.947, 0.022, 0.039])
    t.box(trim, [lane * k, -6.175, 5.077], [2.002, 0.018, 0.13])
    if (fine) {
      for (let j = -5; j <= 5; j++) {
        const x = lane * k + j * 0.169
        t.face(
          [
            [x - 0.013, -6.157, 5.134],
            [x + 0.052, -6.157, 5.134],
            [x + 0.118, -6.157, 5.022],
            [x + 0.053, -6.157, 5.022],
          ],
          panel,
          Y,
        )
      }
      // Validation pedestal with a recessed contactless reader, indicator
      // and reader target. These stand beyond the car door swing.
      const x = k * 0.493
      t.box(web, [x, -6.024, 1.392], [0.241, 0.182, 0.261], 0.029)
      t.box(frame, [x, -5.57, 1.392], [0.164, 0.946, 0.199], 0.055)
      milled(t, trim, [x, -5.096, 1.407], 0.233, 0.358, 0.247, 0.051, 0.019)
      milled(t, rubber, [x, -5.105, 1.546], 0.188, 0.277, 0.053, 0.032, 0.014)
      t.box(glow, [x, -5.017, 1.576], [0.132, 0.027, 0.017])
      t.pipe(stainless, [x, -5.149, 1.569], [x, -5.149, 1.59], 0.066, 16)
      t.pipe(paneBlack, [x, -5.149, 1.583], [x, -5.149, 1.594], 0.052, 16)
      t.box(glow, [x, -5.052, 1.283], [0.119, 0.037, 0.027])
    }
  }
  // Formed return rail and anti-climb infill facing the open valley.
  t.box(web, [0, -5.587, 5.166], [1.139, 0.933, 0.101], 0.044)
  t.box(frame, [0, -5.564, 5.229], [0.971, 0.758, 0.067], 0.029)
  t.box(trim, [0, -5.345, 5.263], [0.884, 0.246, 0.045])
  for (const k of sides) t.box(edge, [k * 0.483, -5.593, 5.159], [0.071, 1.023, 0.172])
  legend(t, label.warning, [0, -5.353, 5.294], 0.795, 0.199)
  if (fine) {
    formedTube(
      t,
      stainless,
      [
        [-0.567, -6.094, 5.16],
        [-0.567, -4.95, 5.16],
        [0.567, -4.95, 5.16],
        [0.567, -6.094, 5.16],
      ],
      0.041,
      0.13,
      12,
    )
    for (let j = -3; j <= 3; j++) t.box(web, [j * 0.101, -5.765, 5.268], [0.034, 0.266, 0.03])
    for (const x of [-0.485, 0.485]) captive(t, [x, -5.657, 5.302], 0.039, false)
  }
}
const paneBlack = metal.glass(0x1f292e)

// The paired traction ropes run into a service drum behind the lifts.
// A hollow arm shelters the maintenance cable and fixed idlers above each yoke.
function machinery(g: Works, s: Section, fine: boolean) {
  const t = g.g,
    { skin, frame, glow, trim } = s
  t.box(web, [0, -0.136, -3.873], [8.038, 1.712, 1.073], 0.112)
  t.box(edge, [0, -0.931, -3.406], [7.94, 0.149, 0.348])
  for (const k of sides) {
    const x = lane * k
    t.box(frame, [x, 0.038, -3.424], [1.739, 1.464, 0.681], 0.083)
    t.box(trim, [x, 0.568, -3.046], [1.522, 0.112, 0.108])
    for (const j of sides) {
      const bearing = x + 0.327 * j
      t.pipe(rubber, [bearing, 0, -3.294], [bearing, 0, -2.893], 0.229, fine ? 16 : 8)
      t.pipe(stainless, [bearing, 0, -3.011], [bearing, 0, -2.851], 0.153, fine ? 16 : 8)
    }
    // Headworks: flanged pulleys, cheek plates and cable shoes.
    t.box(skin, [x, 1.203, 9.736], [1.319, 0.701, 0.419], 0.076)
    t.box(web, [x, 1.201, 9.917], [1.119, 0.417, 0.122], 0.036)
    t.box(glow, [x, 1.194, 9.977], [0.524, 0.059, 0.037])
    t.box(frame, [k * 4.093, -0.161, 0.488], [0.435, 1.547, 9.673], 0.046)
    t.box(trim, [k * 4.301, 0.263, 0.432], [0.144, 0.232, 9.629])
    t.box(skin, [k * 4.132, -0.878, 0.578], [0.575, 0.311, 9.342], 0.054)
    t.box(frame, [k * 4.125, -3.156, 0.546], [0.108, 0.071, 8.827])
    t.box(edge, [k * 3.982, -4.628, 0.574], [0.271, 0.159, 9.022], 0.048)
    t.box(warm, [k * 3.815, -0.954, 1.005], [0.128, 0.078, 7.732])
    t.box(web, [k * 3.823, -0.874, 0.991], [0.238, 0.157, 7.836])
    if (!fine) continue
    for (const z of [2.43, 8.639]) {
      const y = 0.622
      t.pipe(edge, [x - 0.757, y, z], [x + 0.757, y, z], 0.074, 12)
      for (const j of sides) {
        const a = x + j * 0.534
        t.turn(
          stainless,
          [a, y, z],
          [
            [-0.086, 0.183],
            [-0.04, 0.173],
            [-0.021, 0.138],
            [0.036, 0.138],
            [0.049, 0.173],
            [0.081, 0.184],
            [0.081, 0.061],
          ],
          12,
          [X, Y, Z],
        )
        t.box(frame, [x + j * 0.712, 0.873, z], [0.125, 0.724, 0.371], 0.028)
        t.pipe(trim, [x + j * 0.738, y, z], [x + j * 0.801, y, z], 0.117, 12)
      }
    }
    const dx = k * 3.595
    for (const z of [-1.718, 2.375]) {
      t.box(web, [k * 4.326, -0.201, z], [0.089, 0.656, 2.584])
      for (let j = 0; j < 12; j++)
        t.box(steelPlate, [k * 4.378, -0.193, z - 1.138 + 0.203 * j], [0.062, 0.568, 0.09])
    }
    t.pipe(steelPlate, [dx, 0.47, -3.3], [dx, 0.47, 5.317], 0.14, 12)
    t.pipe(edge, [dx, 0.004, -3.23], [dx, 0.004, 5.325], 0.101, 10)
    for (const z of [-2.64, -1.067, 0.781, 2.713, 4.48]) {
      t.box(frame, [dx, 0.276, z], [0.297, 1.306, 0.219], 0.049)
      t.box(trim, [dx, -0.328, z], [0.36, 0.136, 0.298], 0.021)
      t.pipe(stainless, [dx, 0.47, z - 0.159], [dx, 0.47, z + 0.159], 0.153, 12)
    }
    t.box(frame, [k * 3.882, 0.097, 5.188], [0.994, 1.591, 0.387], 0.126)
    t.box(web, [k * 3.878, 0.144, 5.413], [0.79, 1.318, 0.131], 0.052)
    for (let j = 0; j < 7; j++) t.box(stainless, [k * 3.878, -0.318 + j * 0.149, 5.487], [0.578, 0.074, 0.112])
    g.lamp([k * 3.684, -1.172, 2.396], warm[0], 1.85, -1)
  }
  t.box(frame, [0, 0.57, 0.817], [1.354, 0.852, 8.883], 0.097)
  t.box(skin, [0, -0.064, 0.965], [1.031, 0.602, 8.521], 0.057)
  t.box(web, [0, -0.401, 1.261], [0.726, 0.108, 7.806])
  for (const k of sides) t.box(warm, [k * 0.224, -0.442, 1.213], [0.092, 0.086, 7.542])
  if (fine) {
    t.box(frame, [0, -0.143, 5.017], [1.416, 1.059, 0.681], 0.087)
    milled(t, web, [0, -0.126, 5.379], 1.193, 0.913, 0.118, 0.109, 0.042)
    letters(g, 'RAIL', [0, -0.003, 5.458], X, down, 0.24, glow[0], true, s.theme)
    for (let j = 0; j < 4; j++) t.box(steelPlate, [0, -0.291 - 0.049 * j, 5.449], [0.854, 0.017, 0.034])
    g.lamp([0, -0.582, -1.697], glow[0], 1.684, -1)
  }
}

export function platformFit(g: Works, s: Section, fine: boolean) {
  transfer(g, s, fine)
  boarding(g, s, fine)
  machinery(g, s, fine)
}
