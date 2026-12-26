import { type Shell, type V, Z } from '../vessel/geometry'
import { metal, milled, formedTube, gland } from '../port/metalwork'
import type { Works } from '../port/kit'
import { label, legend } from '../port/legends'
import {
  joint,
  dark,
  trim,
  frame,
  steel,
  zinc,
  red,
  gold,
  lamp,
  amber,
  blue,
  duct,
  vertical,
  front,
  both,
  wheel,
  face,
  ink,
  cover,
  stud,
  type Paint,
} from './shop'
import { hydrogen, ladder, regulator, coupling, shutoff } from './valves'
import { cab } from './cab'

export const axle = [-2.805, -1.561, 2.686]
const drum: V = [-1.445, 2.245, 0]

function chassis(g: Shell, p: Paint, fine: boolean) {
  // Two load beams inset between the drive axles and outriggers. The
  // batteries are dropped through the side skirt between the wheel sets.
  g.loft(
    dark,
    [
      [0.391, 0.671, 3.846, 0.159],
      [0.754, 0.793, 3.869, 0.212],
      [1.094, 0.781, 3.873, 0.256],
    ],
    [0, 0, 0],
    vertical,
  )
  g.box(frame, [-1.261, 1.116, 0], [5.813, 0.143, 2.483], fine ? 0.056 : 0)
  for (const s of both)
    face(g, s > 0 ? 0 : 2, () => {
      for (const x of axle) {
        wheel(g, s * x, 1.048, 0.496, fine)
        if (!fine) continue
        const hub: V = [s * x, 0.496, 1.048]
        g.turn(
          frame,
          hub,
          [
            [-0.221, 0.524],
            [-0.221, 0.566],
            [0.226, 0.566],
            [0.25, 0.542],
            [0.241, 0.524],
          ],
          20,
          front,
          -0.053,
          Math.PI + 0.053,
        )
        g.turn(
          zinc,
          hub,
          [
            [0.226, 0.566],
            [0.244, 0.557],
            [0.244, 0.535],
          ],
          20,
          front,
          -0.053,
          Math.PI + 0.053,
        )
        g.pipe(dark, [s * x, 0.496, 0.476], [s * x, 0.496, 0.961], 0.161, 10)
      }
      if (!fine) {
        for (const x of [-0.353, 0.724]) {
          g.box(p.body, [x * s, 0.723, 1.013], [1.032, 0.606, 0.444])
          ink(g, dark, x * s, 0.69, 1.236, 0.731, 0.281)
        }
        g.box(trim, [0.146 * s, 0.303, 1.131], [2.112, 0.119, 0.169])
        for (const j of [-1, 0, 1]) ink(g, zinc, (-2.749 + j * 0.67) * s, 1.111, 1.243, 0.455, 0.043)
        return
      }
      for (const x of [-0.353, 0.724]) {
        milled(g, frame, [x * s, 0.714, 0.971], 1.053, 0.683, 0.551, 0.089, 0.034, 2)
        cover(g, p.body, [x * s, 0.718, 1.26], 0.985, 0.616, 0.086, 0.066)
        for (const u of both) {
          stud(g, [x * s + u * 0.407, 0.956, 1.304], 0.026)
          stud(g, [x * s + u * 0.407, 0.479, 1.304], 0.026)
        }
        cover(g, dark, [x * s, 0.69, 1.309], 0.704, 0.282, 0.023, 0.031)
        for (let j = -2; j <= 2; j++)
          g.beam(
            trim,
            [x * s - 0.323, 0.69 + 0.051 * j, 1.327],
            [x * s + 0.323, 0.69 + 0.051 * j, 1.327],
            0.017,
            0.036,
          )
      }
      for (const x of [-3.455, -0.918, 2.022]) {
        g.box(joint, [x * s, 0.439, 1.024], [0.058, 0.52, 0.414], 0.018)
      }
      g.beam(trim, [-0.93 * s, 0.302, 1.198], [1.228 * s, 0.302, 1.198], 0.105, 0.157, 0.032)
      for (const j of both) g.beam(trim, [j * 0.801, 0.533, 0.916], [j * 0.801, 0.315, 1.187], 0.079)
      for (let j = 0; j < 5; j++) {
        const x = -3.693 + j * 1.177
        ink(g, j % 2 ? zinc : red, x * s, 1.109, 1.243, 0.878, 0.041)
        cover(g, amber, [x * s - 0.416, 1.11, 1.248], 0.11, 0.053, 0.023, 0.02)
      }
    })
}

// Vacuum jacket with shallow spun heads and a rolled seam at each saddle.
// The colour break is laid around the drum, including the far side. A
// fill neck with a captive lid stands between the two walkway handrails.
function reservoir(g: Shell, p: Paint, fine: boolean) {
  g.turn(
    p.housing,
    drum,
    fine
      ? [
          [-2.273, 0],
          [-2.271, 0.19],
          [-2.223, 0.495],
          [-2.136, 0.733],
          [-2.021, 0.91],
          [-1.912, 0.986],
          [-1.811, 1.009],
          [1.811, 1.009],
          [1.912, 0.986],
          [2.021, 0.91],
          [2.136, 0.733],
          [2.223, 0.495],
          [2.271, 0.19],
          [2.273, 0],
        ]
      : [
          [-2.27, 0],
          [-2.083, 0.831],
          [-1.815, 1.009],
          [1.815, 1.009],
          [2.083, 0.831],
          [2.27, 0],
        ],
    fine ? 40 : 16,
  )
  for (const s of both) {
    const x = s * 1.364
    g.turn(
      p.band,
      drum,
      [
        [x - 0.158, 1.014],
        [x + 0.158, 1.014],
      ],
      fine ? 40 : 16,
    )
    g.loft(
      frame,
      [
        [1.119, 0.854, 0.148, 0.092],
        [1.255, 0.874, 0.14, 0.091],
        [1.54, 0.833, 0.103, 0.057],
      ],
      [drum[0] + x, 0, 0],
      vertical,
    )
    if (!fine) continue
    for (const j of both) {
      const a = x + j * 0.188
      g.turn(
        steel,
        drum,
        [
          [a - 0.023, 1.006],
          [a - 0.018, 1.023],
          [a + 0.018, 1.023],
          [a + 0.023, 1.006],
        ],
        40,
      )
    }
    const rim = s * 1.817
    g.turn(
      trim,
      drum,
      [
        [rim - 0.017, 1.004],
        [rim - 0.011, 1.016],
        [rim + 0.011, 1.016],
        [rim + 0.017, 1.004],
      ],
      40,
    )
    const n: V = [s < 0 ? -2.577 : -0.305, 0, 0]
    g.turn(
      zinc,
      n,
      [
        [3.207, 0.284],
        [3.363, 0.258],
        [3.371, 0.241],
        [3.371, 0],
      ],
      18,
      vertical,
    )
    g.band(frame, n, 3.338, 3.407, 0.296, 0, 0.014, 24, vertical)
    g.band(p.body, n, 3.405, 3.438, 0.265, 0, 0.008, 24, vertical)
    for (const i of both) g.box(steel, [n[0] + i * 0.246, 3.397, 0], [0.071, 0.096, 0.113], 0.019)
    for (const t of both) {
      const z = t * 0.897,
        v = drum[0] + x
      g.beam(trim, [v, 1.161, z], [v, 1.641, t * 0.8], 0.163, 0.092, 0.019)
      g.beam(zinc, [v + 0.183, 1.163, z], [v + 0.183, 1.363, t * 0.817], 0.051)
    }
  }
  if (!fine) {
    for (const s of both)
      face(g, s === 1 ? 0 : 2, () => {
        g.box(trim, [-1.447 * s, 3.226, 0.543], [3.541, 0.121, 0.364])
        g.box(trim, [-1.447 * s, 3.544, 0.543], [3.441, 0.069, 0.058])
        for (const x of [-3.124, 0.226]) g.box(trim, [x * s, 3.368, 0.543], [0.068, 0.351, 0.068])
        ink(g, dark, drum[0] * s, 2.262, 1.027, 1.407, 0.547)
        ink(g, p.housing, drum[0] * s, 2.262, 1.039, 1.361, 0.493)
        ink(g, red, drum[0] * s + 0.311, 2.262, 1.047, 0.238, 0.328, 0.065)
        for (const t of both) ink(g, dark, drum[0] * s - 0.39 + t * 0.127, 2.262, 1.051, 0.09, 0.343)
        g.box(zinc, [-1.52 * s, 1.49, 1.114], [3.938, 0.114, 0.113])
      })
    return
  }
  for (const s of both)
    face(g, s === 1 ? 0 : 2, () => {
      // Standoff brackets seat the flat warning panel against curved stock.
      for (const t of both)
        g.box(frame, [s * drum[0] + t * 0.521, 2.273, 0.995], [0.061, 0.288, 0.11], 0.011)
      hydrogen(g, s * drum[0], 2.273, 1.056)
      const a = -3.157 * s,
        b = 0.273 * s,
        z = 0.553
      formedTube(
        g,
        trim,
        [
          [a, 2.994, z],
          [a, 3.569, z],
          [b, 3.569, z],
          [b, 2.994, z],
        ],
        0.026,
        0.12,
        10,
      )
      for (const q of [-2.13, -0.762]) g.pipe(zinc, [q * s, 3.02, z], [q * s, 3.563, z], 0.018)
      g.pipe(zinc, [a, 3.351, z], [b, 3.351, z], 0.014)
      g.box(dark, [-1.448 * s, 3.184, z], [3.615, 0.068, 0.354], 0.021)
      for (let i = -2; i <= 2; i++)
        g.box(trim, [-1.448 * s, 3.218, z + 0.068 * i], [3.553, 0.019, 0.03])
      formedTube(
        g,
        zinc,
        [
          [0.533 * s, 2.242, 0.725],
          [0.533 * s, 1.497, 1.111],
          [-3.56 * s, 1.497, 1.111],
          [-3.56 * s, 1.497, 0.42],
        ],
        0.053,
        0.162,
        12,
      )
      for (const u of [-3.117, -0.982, 0.031]) {
        g.band(steel, [u * s, 1.497, 1.111], -0.043, 0.043, 0.073, 0.05, 0.009, 12)
        g.box(frame, [u * s, 1.324, 1.111], [0.074, 0.279, 0.072])
      }
      if (s === 1) {
        ladder(g, 0.373, 1.223, 0.973)
        g.box(trim, [0.349, 2.877, 0.883], [0.56, 0.129, 0.252])
        g.box(frame, [0.426, 1.987, 0.923], [0.616, 0.077, 0.226])
      } else {
        g.box(frame, [-0.321, 1.581, 0.93], [0.481, 0.733, 0.403], 0.051)
        g.box(steel, [-0.321, 1.573, 1.138], [0.434, 0.582, 0.074], 0.026)
        legend(g, label.isolation, [-0.322, 1.61, 1.176], 0.411, 0.11)
      }
    })
}

function manifold(g: Shell, p: Paint) {
  // Hose from the manifold to a guarded dry break. Both ends remain
  // latched during movement of the receiving table.
  face(g, -1, () => {
    milled(g, frame, [0, 1.664, 3.729], 1.989, 1.192, 0.264, 0.174, 0.05)
    cover(g, p.band, [0, 1.649, 3.871], 1.899, 1.122, 0.105, 0.146)
    regulator(g, -0.337, 1.733, 3.944)
    legend(g, label.isolation, [-0.353, 1.266, 3.932], 0.713, 0.177)
    for (const i of both) {
      const x = 0.546 + 0.173 * i
      coupling(g, x, 1.321, 3.922, i > 0)
      g.pipe(trim, [x, 1.58, 3.913], [x, 1.58, 4.04], 0.063)
    }
    shutoff(g, 0.553, 1.894, 3.907)
    formedTube(
      g,
      duct,
      [
        [0.374, 1.32, 4.021],
        [0.374, 1.32, 4.358],
        [0.247, 0.711, 4.358],
        [0.41, 0.546, 4.358],
        [0.806, 0.615, 4.358],
        [0.719, 1.321, 4.358],
        [0.719, 1.321, 4.021],
      ],
      0.047,
      0.123,
      12,
    )
    for (const x of [0.374, 0.719]) gland(g, [x, 1.32, 4.099], Z, 0.057, 12)
    for (const s of both) {
      milled(g, p.body, [s * 0.981, 0.693, 3.933], 0.529, 0.688, 0.371, 0.113, 0.041)
      cover(g, dark, [s * 0.981, 0.692, 4.131], 0.412, 0.493, 0.061, 0.059)
      for (let j = 0; j < 3; j++)
        cover(
          g,
          [metal.optic(0xe1321d), red, amber][j],
          [s * 0.981, 0.531 + j * 0.157, 4.166],
          0.341,
          0.081,
          0.039,
          0.03,
        )
      const a = 0.943 * s
      formedTube(
        g,
        gold,
        [
          [a, 1.122, 3.902],
          [a, 1.122, 4.188],
          [a, 2.241, 4.188],
          [a, 2.241, 3.74],
        ],
        0.033,
        0.118,
        8,
      )
    }
  })
}

export function tender(w: Works, p: Paint, fine: boolean) {
  const g = w.g
  chassis(g, p, fine)
  cab(w, p, fine)
  reservoir(g, p, fine)
  if (fine) {
    w.relief = { width: 9, height: 3.71, top: 1.65, bottom: -1.65 }
    manifold(g, p)
    // Cylinder isolation station behind the cab, under a task lamp.
    for (const s of both)
      face(g, s === 1 ? 0 : 2, () => {
        const x = 1.136 * s
        cover(g, frame, [x, 1.842, 0.946], 0.609, 1.286, 0.49, 0.092)
        cover(g, p.band, [x, 1.842, 1.197], 0.561, 1.209, 0.062, 0.068)
        cover(g, dark, [x, 1.857, 1.241], 0.462, 1.049, 0.038, 0.029)
        legend(g, label.regulator, [x, 2.267, 1.266], 0.411, 0.123, 0.496)
        coupling(g, x, 1.534, 1.266)
        for (let j = 0; j < 2; j++) {
          const y = 1.819 + 0.21 * j
          g.turn(
            zinc,
            [x - 0.109, y, 1.252],
            [
              [0, 0.064],
              [0.033, 0.061],
              [0.036, 0],
            ],
            14,
            front,
          )
          g.turn(
            j === 0 ? amber : lamp,
            [x - 0.109, y, 1.287],
            [
              [0, 0.041],
              [0.014, 0.041],
              [0.018, 0],
            ],
            14,
            front,
          )
          stud(g, [x + 0.104, y, 1.267], 0.034)
        }
        cover(g, dark, [x, 2.517, 1.201], 0.634, 0.111, 0.411, 0.035)
        cover(g, lamp, [x, 2.468, 1.354], 0.508, 0.056, 0.083, 0.021)
      })
  } else {
    g.box(p.band, [-3.773, 1.673, 0], [0.371, 1.11, 1.791])
    face(g, -1, () => {
      ink(g, trim, -0.337, 1.733, 3.961, 0.94, 0.691)
      ink(g, blue, -0.337, 1.866, 3.971, 0.51, 0.101)
      for (const s of both) {
        g.box(p.body, [s * 0.981, 0.693, 3.933], [0.529, 0.688, 0.371])
        ink(g, amber, s * 0.981, 0.778, 4.126, 0.362, 0.103)
      }
    })
    g.box(frame, [1.128, 1.832, 0], [0.61, 1.326, 2.36])
    for (const s of both)
      face(g, s > 0 ? 0 : 2, () => {
        ink(g, p.band, s * 1.128, 1.819, 1.186, 0.564, 1.117)
        ink(g, dark, s * 1.128, 1.819, 1.191, 0.42, 0.97)
        ink(g, amber, s * 1.128, 1.812, 1.194, 0.114, 0.113)
        g.box(lamp, [1.128 * s, 2.496, 1.219], [0.519, 0.057, 0.083])
      })
  }
  w.lamp([1.13, 2.412, 1.483], 0xffe1ad, 1.477, -1.077)
  w.lamp([-4.218, 0.667, 0], 0xff5831, 1.427, -1.553)
  w.lamp([-4.247, 2.045, -0.337], 0xffedcd, 1.703, -1.948)
}
