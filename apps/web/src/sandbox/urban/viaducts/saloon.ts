import type { Works } from '../../port/kit'
import { metal, formedTube, milled, captive, press } from '../../port/metalwork'
import { label, legend } from '../../port/legends'
import { letters } from '../../frontage/sign'
import { seats } from './seating'
import { core } from '../../headhouses/section'
import { type V, X, Y, Z } from '../../vessel/geometry'
import { type Section, web, edge, rubber } from './sections'

const steel = metal.turned(0x9fa7ae),
  aluminium = metal.satin(0xb1a99a)
const suede = metal.elastic(0x505358),
  lamp = metal.optic(0xffdfb1)
const sides = [-1, 1]
const pane = metal.clear(0x6b8990)
// Both ends have an island platform, so only the inward side opens.
// Only two moving parts per cabin: each travels on the same straight rail.
export const closed = 0.36
export const travel = 0.74
const lite = (g: Works, x: number, a: number, b: number, side: number, top = -3.573) => {
  g.g.face(
    [
      [x, -5.263, a],
      [x, -5.263, b],
      [x, top, b],
      [x, top, a],
    ],
    pane,
    [side, 0, 0],
  )
}

export function leafGlass(g: Works) {
  lite(g, -1.334, -0.306, 0.306, -1, -3.656)
}

export function leaf(g: Works, s: Section) {
  const t = g.g
  // Outside-running leaves pass between the body posts and the raised
  // station edge, giving 1.40 m clear between stiles once fully open.
  g.heatedFloor(() => {
    t.box(s.skin, [-1.333, -5.635, 0], [0.064, 0.809, 0.678], 0.021)
    t.box(s.trim, [-1.367, -5.465, 0], [0.026, 0.103, 0.673])
    t.box(edge, [-1.337, -5.233, 0], [0.069, 0.104, 0.67], 0.011)
    t.box(web, [-1.334, -3.654, 0], [0.057, 0.076, 0.681])
    t.box(s.glow, [-1.37, -3.64, 0], [0.021, 0.026, 0.47])
    for (const k of sides) {
      t.box(s.frame, [-1.336, -4.832, k * 0.319], [0.068, 2.42, 0.052], 0.012)
      t.box(rubber, [-1.335, -4.836, k * 0.346], [0.056, 2.41, 0.013])
      t.box(s.glow, [-1.372, -4.398, k * 0.319], [0.025, 0.136, 0.029])
    }
    t.box(steel, [-1.368, -5.888, 0], [0.023, 0.113, 0.568])
    t.box(web, [-1.365, -5.673, 0], [0.028, 0.12, 0.424], 0.012)
    for (const k of sides) t.box(lamp, [-1.38, -5.678, k * 0.102], [0.017, 0.032, 0.131])
  })
}

// One optical batch per loaded train detail. The low sill gives seated
// passengers a view into the valley. The doors meet the island at z=0.
export function saloonGlass(g: Works) {
  for (const k of sides) {
    const front = (x: number, y: number): V => [x, y, k * 2.107]
    g.g.face([front(-0.937, -5.311), front(0.937, -5.311), front(0.937, -3.559), front(-0.937, -3.559)], pane, [
      0,
      0,
      k,
    ])
    for (const j of sides) {
      const side = (z: number, y: number, x: number): V => [x * k, y, z * j]
      if (k > 0) lite(g, 1.24, 0.033 * j, 0.707 * j, 1)
      const p = (z: number, y: number) => side(z, y, 1.208)
      g.g.face([p(0.795, -5.343), p(1.858, -5.343), p(1.858, -3.563), p(0.795, -3.563)], pane, [k, 0, 0])
    }
  }
}

function furnishings(g: Works, s: Section) {
  const t = g.g
  const rail = s.theme === 'ice' ? metal.amber(0xee9b36) : aluminium
  for (const k of sides) {
    seats(g, s, k)
    for (const j of sides) {
      const a = j * 0.96
      t.pipe(rail, [a, -6.072, k * 1.18], [a, -3.493, k * 1.18], 0.023, 10)
      for (const y of [-6.031, -3.648])
        t.pipe(web, [a, y - 0.049, k * 1.18], [a, y + 0.049, k * 1.18], 0.04, 10)
    }
    formedTube(
      t,
      rail,
      [
        [-1.187, -4.896, k * 1.774],
        [-1.083, -4.896, k * 1.966],
        [1.083, -4.896, k * 1.966],
        [1.187, -4.896, k * 1.774],
      ],
      0.024,
      0.073,
      10,
    )
    // Luminaires sit between the transverse straps and the low-velocity
    // air register. They are visible through the clear optical shell.
    t.box(web, [k * 0.693, -3.62, 0], [0.253, 0.087, 3.764], 0.031)
    t.box(lamp, [k * 0.693, -3.664, 0], [0.129, 0.038, 3.574], 0.015)
    t.pipe(rail, [k * 0.45, -3.813, -1.741], [k * 0.45, -3.813, 1.741], 0.023, 8)
    for (const z of [-1.657, 0, 1.657]) {
      t.box(steel, [k * 0.45, -3.677, z], [0.047, 0.327, 0.056])
      t.box(rubber, [k * 0.45, -3.813, z], [0.071, 0.061, 0.079], 0.012)
    }
    for (const z of [-0.733, 0.733]) {
      const x = k * 0.45
      t.box(s.trim, [x, -3.922, z], [0.03, 0.235, 0.044])
      t.pipe(suede, [x, -4.04, z - 0.11], [x, -4.04, z + 0.11], 0.028, 10)
    }
  }
  t.box(web, [0, -3.614, 0], [0.443, 0.058, 3.287])
  for (let j = -3; j <= 3; j++) t.box(aluminium, [j * 0.057, -3.646, 0], [0.023, 0.026, 3.146])
}

function shell(g: Works, s: Section, fine: boolean) {
  const t = g.g,
    { skin, frame, trim, glow } = s
  // Suspended low-floor tub. The passenger step is 136 mm above grade,
  // met by a raised boarding edge on the stationary platform.
  core(g, 0, 0, [
    [-6.127, 1.119, 1.964, 0.267, web],
    [-6.106, 1.299, 2.203, 0.354, frame],
    [-6.064, 1.262, 2.153, 0.34, rubber],
  ])
  core(g, 0, 0, [
    [-3.598, 1.217, 2.122, 0.276, web],
    [-3.466, 1.316, 2.207, 0.355, frame],
    [-3.225, 1.339, 2.255, 0.39, skin],
    [-2.955, 1.154, 1.969, 0.336, web],
  ])
  for (const k of sides) {
    // Closed spandrels stop at the opening of each set of sliding leaves.
    t.box(skin, [0, -5.65, k * 2.015], [1.959, 0.87, 0.264], 0.061)
    t.box(trim, [0, -5.471, k * 2.15], [1.94, 0.121, 0.07])
    t.box(frame, [0, -5.239, k * 2.093], [1.928, 0.104, 0.17], 0.019)
    t.box(web, [0, -5.94, k * 2.102], [1.964, 0.119, 0.159])
    if (k > 0) t.box(rubber, [k * 1.231, -4.767, 0], [0.043, 2.554, 0.066])
    else {
      t.box(steel, [-1.281, -6.079, 0], [0.201, 0.04, 2.933], 0.011)
      t.box(rubber, [-1.31, -6.057, 0], [0.021, 0.005, 2.888])
      t.box(frame, [-1.281, -3.499, 0], [0.195, 0.2, 3.08], 0.019)
      t.box(trim, [-1.368, -3.524, 0], [0.036, 0.106, 3.041])
    }
    for (const j of sides) {
      t.box(skin, [k * 1.113, -5.634, j * 1.321], [0.225, 0.875, 1.207], 0.049)
      t.box(trim, [k * 1.227, -5.467, j * 1.319], [0.075, 0.114, 1.208])
      t.box(frame, [k * 1.151, -5.232, j * 1.309], [0.183, 0.112, 1.204], 0.017)
      t.box(edge, [k * 1.227, -4.82, j * 0.758], [0.114, 2.494, 0.107], 0.019)
      if (k > 0) {
        t.box(skin, [1.226, -5.654, j * 0.372], [0.134, 0.838, 0.679], 0.028)
        t.box(frame, [1.257, -5.253, j * 0.373], [0.099, 0.108, 0.682])
        t.box(rubber, [1.251, -4.392, j * 0.05], [0.082, 1.746, 0.063])
      }
      // Structural diagonals replace the two opaque end-caps. Each column
      // joins the lower sill to the insulated roof at its bevel.
      const a: V = [k * 0.902, -4.795, j * 2.08],
        b: V = [k * 1.161, -4.795, j * 1.821]
      t.beam(frame, a, b, 2.558, 0.167, 0.033)
      t.beam(skin, [k * 0.939, -4.805, j * 2.133], [k * 1.228, -4.805, j * 1.844], 2.364, 0.092, 0.044)
      if (!fine) continue
      t.pipe(steel, [k * 1.208, -3.466, j * 1.839], [k * 1.208, -5.958, j * 1.839], 0.031, 10)
      if (k > 0) t.box(trim, [1.294, -5.925, j * 0.359], [0.025, 0.094, 0.574])
      t.box(steel, [k * 1.246, -5.19, j * 1.302], [0.081, 0.061, 0.207], 0.018)
      for (const y of [-4.124, -4.745]) t.box(glow, [k * 1.281, y, j * 0.774], [0.014, 0.142, 0.042])
    }
    // Track identifier behind a black ceramic reveal. The two lamps
    // flanking it remain visible from below as the car crests the skyline.
    t.box(web, [0, -3.322, k * 2.22], [1.957, 0.215, 0.115], 0.04)
    for (const j of sides) t.box(glow, [j * 0.707, -3.341, k * 2.282], [0.426, 0.075, 0.036])
    letters(
      g,
      s.theme === 'badlands' ? 'R3' : s.theme === 'alpine' ? 'R1' : 'R2',
      [0, -3.334, k * 2.292],
      [k, 0, 0],
      [0, -1, 0],
      0.144,
      glow[0],
      true,
      s.theme,
    )
    if (!fine) continue
    if (k === 1) {
      press(
        t,
        frame,
        [0, -4.406, 2.084],
        [
          [0, 1.923, 1.723, 0.173],
          [0.077, 1.894, 1.703, 0.157, steel],
          [0.083, 1.792, 1.607, 0.127],
          [0.023, 1.722, 1.544, 0.093, rubber],
        ],
        3,
      )
    }
    for (const j of sides) {
      const x = j * 0.726
      t.box(web, [x, -5.735, k * 2.137], [0.352, 0.225, 0.097], 0.032)
      for (const step of [-1, 0, 1]) t.box(steel, [x, -5.734 + step * 0.045, k * 2.184], [0.282, 0.019, 0.022])
      t.box(lamp, [x, -5.942, k * 2.184], [0.194, 0.048, 0.04])
    }
    t.box(web, [0, -5.723, k * 2.144], [1.067, 0.233, 0.065], 0.039)
    legend(t, label.identity, [0, -5.72, k * 2.186], 0.752, 0.188, 0.25, [k, 0, 0], Y)
    if (k < 0) continue
    const x = k * 1.333
    t.box(web, [k * 1.301, -5.42, 0.545], [0.087, 0.211, 0.119], 0.024)
    t.pipe(steel, [x, -5.416, 0.545], [x + k * 0.036, -5.416, 0.545], 0.044, 14)
    t.pipe(glow, [x + k * 0.034, -5.416, 0.545], [x + k * 0.049, -5.416, 0.545], 0.029, 14)
  }
  if (fine) furnishings(g, s)
  else for (const k of sides) t.box(suede, [0, -5.818, k * 1.598], [1.781, 0.504, 0.557])
}

// The running gear and the car have different axes. These short walking
// beams fit under the stationary idlers throughout the 0.73 tangent range.
function bogie(g: Works, s: Section, fine: boolean) {
  const t = g.g
  t.box(s.frame, [0, -0.138, 0], [0.86, 0.348, 0.439], 0.081)
  t.pipe(steel, [-0.38, -0.421, 0], [0.38, -0.421, 0], 0.16, fine ? 20 : 8)
  for (const k of sides) {
    t.beam(s.frame, [0, -0.402, k * 0.109], [0, -3.062, k * 1.448], 0.203, 0.207, 0.038)
    t.box(s.trim, [0, -2.957, k * 1.378], [0.533, 0.265, 0.494], 0.044)
    if (!fine) continue
    t.turn(
      steel,
      [k * 0.336, 0.043, 0],
      [
        [-0.088, 0.142],
        [-0.043, 0.156],
        [0.043, 0.156],
        [0.088, 0.142],
        [0.088, 0.049],
      ],
      18,
      [X, Y, Z],
    )
    t.turn(
      s.trim,
      [k * 0.317, -0.421, 0],
      [
        [-0.125, 0.177],
        [-0.053, 0.204],
        [0.056, 0.204],
        [0.063, 0.172],
        [0.106, 0.174],
        [0.106, 0.112],
      ],
      16,
      [X, Y, Z],
    )
    t.pipe(steel, [k * 0.426, -0.421, 0], [k * 0.448, -0.421, 0], 0.097, 12)
    t.beam(aluminium, [0.096, -0.542, k * 0.175], [0.096, -2.908, k * 1.342], 0.074, 0.036)
    t.pipe(steel, [-0.237, -2.896, k * 1.372], [0.237, -2.896, k * 1.372], 0.104, 10)
    t.box(web, [k * 0.612, -3.001, 0], [0.432, 0.233, 1.692], 0.045)
    for (let i = 0; i < 7; i++)
      t.box(steel, [k * 0.612, -2.893, -0.635 + i * 0.208], [0.346, 0.054, 0.051], 0.012)
    formedTube(
      t,
      metal.cord(),
      [
        [k * 0.427, -0.436, 0],
        [k * 0.494, -0.436, 0],
        [k * 0.494, -0.659, 0.22],
        [k * 0.221, -0.871, 0.292],
        [k * 0.108, -1.35, 0.591],
        [k * 0.108, -2.479, 1.11],
        [k * 0.188, -2.927, 1.369],
      ],
      0.016,
      0.043,
      8,
    )
  }
  if (fine) {
    milled(t, web, [0, -2.905, 1.616], 0.483, 0.196, 0.047, 0.051, 0.012)
    for (const x of [-0.158, 0.158]) captive(t, [x, -2.928, 1.651], 0.035, false)
  }
}

export function carbody(g: Works, s: Section, lod: number) {
  if (!lod) {
    g.g.box(s.skin, [0, -5.549, 0], [2.617, 0.997, 4.583])
    g.g.box(s.pane, [0, -4.137, 0], [2.533, 1.842, 4.411])
    g.g.box(s.frame, [0, -2.969, 0], [2.625, 0.491, 4.541])
    g.g.box(web, [0, -1.393, 0], [0.232, 2.8, 0.418])
    return
  }
  g.heatedFloor(() => {
    shell(g, s, lod > 1)
    bogie(g, s, lod > 1)
  })
}
