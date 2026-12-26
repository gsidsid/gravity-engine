import type { Works } from '../port/kit'
import { X, Y, Z, tau, add, mul, type V, type Shell } from '../vessel/geometry'
import { formedTube, gland, milled } from '../port/metalwork'
import { label, legend } from '../port/legends'
import {
  joint,
  dark,
  frame,
  trim,
  zinc,
  steel,
  gold,
  amber,
  white,
  lamp,
  duct,
  vertical,
  both,
  cover,
  ink,
  serial,
  stud,
  face,
  type Paint,
} from './shop'
import { coupling, regulator, shutoff } from './valves'

const reel: V = [0.881, 0.938, 0.19]
export const diameter = 0.077
export const rollerRadius = 0.052
export const rollers = [
  [0.731, 0.863],
  [0.469, 0.716],
]

// A single hose comes off the 12-turn spool at a tangent. The free
// length lies on the concrete and rises back to the latched dry break.
// Parallel transport through the transition keeps the braid untwisted.
function winding(g: Shell) {
  const samples = 24,
    turns = 12
  const path: { p: V; n: V }[] = []
  const r = 0.443
  for (let i = 0; i <= turns * samples; i++) {
    const a = (i * tau) / samples + 0.5 * Math.PI
    path.push({
      p: add(reel, [0.493 - (i * 0.082) / samples, Math.cos(a) * r, Math.sin(a) * r]),
      n: [0, Math.cos(a), Math.sin(a)],
    })
  }
  const { p: start } = path.at(-1)!
  const tail = returnHose(start)
  const floor = diameter / 2,
    sides = 8
  for (let j = 0; j < path.length; j++) {
    const { p, n } = path[j]
    const b = g.pos.length / 3
    for (let i = 0; i < sides; i++) {
      const a = (tau * i) / sides,
        v = add(mul(X, Math.cos(a)), mul(n, Math.sin(a)))
      g.vertex(add(p, mul(v, floor)), v, duct)
      const k = b + i,
        l = b + ((i + 1) % sides)
      if (j) g.idx.push(k - sides, k, l, k - sides, l, l - sides)
    }
  }
  // Fillet the last few straight spans. Small angular increments keep
  // curvature continuous down to the hang-off gland.
  formedTube(g, duct, tail, floor, 0.063, 12)
  gland(g, [-0.817, 0.758, 0.951], Z, 0.05, 14)
}

function hoseReel(g: Shell, p: Paint, fine: boolean) {
  g.turn(
    frame,
    reel,
    [
      [-0.879, 0],
      [-0.878, 0.111],
      [0.878, 0.111],
      [0.879, 0],
    ],
    fine ? 20 : 8,
  )
  if (fine) {
    g.turn(
      joint,
      reel,
      [
        [-0.534, 0.408],
        [0.533, 0.408],
      ],
      28,
    )
    winding(g)
  } else {
    g.turn(
      duct,
      reel,
      [
        [-0.534, 0.469],
        [0.533, 0.469],
      ],
      12,
    )
    formedTube(
      g,
      duct,
      [
        [0.391, 0.944, 0.634],
        [0.391, 0.425, 0.674],
        [0.063, 0.082, 1.478],
        [-1.13, 0.082, 1.412],
        [-1.194, 0.506, 1.387],
        [-0.817, 0.758, 1.243],
        [-0.817, 0.758, 0.732],
      ],
      0.041,
      0.133,
      6,
    )
  }
  for (const s of both) {
    const x = 0.881 + s * 0.673
    g.loft(
      frame,
      [
        [0.237, 0.458, 0.071, 0.049],
        [0.353, 0.477, 0.071, 0.055],
        [0.985, 0.134, 0.076, 0.041],
        [1.069, 0.077, 0.072, 0.037],
      ],
      [x, 0, 0.19],
      vertical,
    )
    const c = 0.546 * s
    if (!fine) {
      g.turn(
        p.body,
        reel,
        [
          [c - 0.024, 0],
          [c - 0.024, 0.531],
          [c + 0.024, 0.531],
          [c + 0.024, 0],
        ],
        12,
      )
      continue
    }
    g.turn(
      p.body,
      reel,
      [
        [c - 0.03, 0.094],
        [c - 0.03, 0.51],
        [c - 0.016, 0.538],
        [c + 0.016, 0.538],
        [c + 0.03, 0.51],
        [c + 0.03, 0.094],
      ],
      36,
    )
    g.turn(
      steel,
      reel,
      [
        [c - 0.013, 0.539],
        [c + 0.013, 0.539],
      ],
      36,
    )
    for (const k of both)
      g.turn(
        trim,
        [x + k * 0.079, 0.938, 0.19],
        [
          [-0.021, 0.058],
          [-0.021, 0.113],
          [0.021, 0.113],
          [0.021, 0.058],
        ],
        16,
      )
    for (let j = 0; j < 6; j++) {
      const a = (tau * j) / 6
      g.beam(
        p.body,
        [x - 0.081 * s, 0.938 + Math.cos(a) * 0.122, 0.19 + Math.sin(a) * 0.122],
        [x - 0.099 * s, 0.938 + Math.cos(a) * 0.472, 0.19 + Math.sin(a) * 0.472],
        0.034,
        0.055,
        0.009,
      )
    }
    for (const k of both) g.box(zinc, [x, 0.261, 0.19 + 0.362 * k], [0.222, 0.062, 0.293], 0.012)
  }
  if (!fine) return
  const hub: V = [1.704, 0.938, 0.19]
  g.turn(
    zinc,
    hub,
    [
      [-0.064, 0.086],
      [0.056, 0.086],
      [0.077, 0.071],
      [0.077, 0],
    ],
    18,
  )
  g.beam(trim, [1.805, 0.934, 0.191], [1.805, 1.111, 0.021], 0.048, 0.086, 0.018)
  g.turn(
    dark,
    [1.805, 1.111, 0.021],
    [
      [0, 0.042],
      [0.026, 0.042],
      [0.039, 0.033],
      [0.171, 0.038],
      [0.192, 0.033],
      [0.197, 0],
    ],
    16,
  )
  // Paired fairleads sit either side of the departing line.
  for (const x of [0.173, 1.57]) {
    g.beam(zinc, [x, 0.419, 0.398], [x, 0.731, 0.863], 0.036, 0.086, 0.011)
    g.beam(trim, [x, 0.416, 0.367], [x, 0.469, 0.716], 0.036, 0.086, 0.011)
    g.beam(zinc, [x, 0.469, 0.716], [x, 0.731, 0.863], 0.036, 0.086, 0.011)
  }
  for (const [y, z] of rollers) {
    g.pipe(trim, [0.122, y, z], [1.624, y, z], 0.043, 16)
    g.pipe(gold, [0.197, y, z], [1.541, y, z], rollerRadius, 16)
  }
}

function bottles(g: Shell, p: Paint, fine: boolean) {
  // Three upright buffer vessels, common charging header, individual
  // valve necks. A 1.9 m high crash hoop protects the regulator ends.
  for (const [i, x] of [0.064, 0.819, 1.574].entries()) {
    const v: V = [x, 0, -0.527]
    g.turn(
      p.housing,
      v,
      fine
        ? [
            [0.242, 0],
            [0.242, 0.234],
            [0.259, 0.283],
            [0.302, 0.31],
            [0.367, 0.322],
            [1.687, 0.322],
            [1.761, 0.311],
            [1.842, 0.272],
            [1.916, 0.197],
            [1.972, 0.106],
            [1.976, 0],
          ]
        : [
            [0.246, 0],
            [0.246, 0.312],
            [1.755, 0.312],
            [1.955, 0.096],
            [1.98, 0],
          ],
      fine ? 24 : 10,
      vertical,
    )
    g.turn(
      p.band,
      v,
      [
        [1.489, 0.325],
        [1.683, 0.325],
      ],
      fine ? 24 : 10,
      vertical,
    )
    g.turn(
      trim,
      v,
      [
        [1.948, 0.097],
        [2.099, 0.09],
        [2.099, 0],
      ],
      fine ? 16 : 7,
      vertical,
    )
    if (!fine) continue
    for (const y of [0.409, 1.449]) g.band(zinc, v, y, y + 0.041, 0.339, 0.32, 0.007, 20, vertical)
    g.band(gold, v, 1.985, 2.057, 0.139, 0, 0.009, 16, vertical)
    g.pipe(zinc, [x, 2.031, -0.547], [x, 2.031, -0.146], 0.043, 12)
    gland(g, [x, 2.031, -0.316], Z, 0.045, 10)
    if (i === 1) shutoff(g, x, 2.031, -0.142)
    else
      g.turn(
        steel,
        [x, 2.031, -0.146],
        [
          [0, 0.071],
          [0.075, 0.071],
          [0.086, 0],
        ],
        12,
        [Z, X, Y],
      )
    face(g, 2, () => {
      cover(g, p.band, [-x, 1.053, 0.845], 0.336, 0.499, 0.043, 0.029)
      serial(g, white, '0' + (i + 1), [-x, 1.071, 0.868], 0.158)
      ink(g, white, -x, 0.923, 0.869, 0.245, 0.019)
    })
  }
  g.pipe(trim, [-1.165, 2.031, -0.148], [1.982, 2.031, -0.148], 0.063, fine ? 16 : 6)
  g.pipe(steel, [-1.144, 1.58, -0.148], [-1.144, 2.043, -0.148], 0.079, fine ? 16 : 6)
  if (!fine) return
  formedTube(
    g,
    p.body,
    [
      [-0.353, 0.173, -0.916],
      [-0.353, 2.268, -0.916],
      [1.982, 2.268, -0.916],
      [1.982, 0.173, -0.916],
    ],
    0.058,
    0.163,
    12,
  )
  for (const y of [0.442, 1.43]) {
    g.beam(trim, [-0.334, y, -0.899], [1.995, y, -0.899], 0.118, 0.071, 0.016)
    for (const x of [0.064, 0.819, 1.574]) g.box(frame, [x, y, -0.864], [0.14, 0.15, 0.071], 0.013)
  }
  for (const x of [-0.353, 1.982]) {
    g.beam(frame, [x, 2.095, -0.92], [x, 0.238, 0.615], 0.073, 0.068, 0.014)
    g.pipe(steel, [x, 2.03, -0.921], [x, 2.03, -0.146], 0.037)
  }
}

export function skid(w: Works, p: Paint, fine: boolean) {
  const g = w.g
  g.loft(
    frame,
    [
      [0.091, 0.856, 2.038, 0.116],
      [0.197, 0.942, 2.101, 0.155],
      [0.253, 0.942, 2.101, 0.155],
    ],
    [0, 0, -0.069],
    vertical,
  )
  for (const s of both)
    for (const t of both) {
      const at: V = [1.798 * s, 0, 0.667 * t - 0.064]
      g.turn(
        joint,
        at,
        [
          [0, 0],
          [0, 0.139],
          [0.067, 0.139],
          [0.067, 0],
        ],
        fine ? 16 : 6,
        vertical,
      )
      g.turn(
        zinc,
        at,
        [
          [0.065, 0.166],
          [0.101, 0.166],
          [0.124, 0.149],
          [0.124, 0],
        ],
        fine ? 16 : 6,
        vertical,
      )
    }
  bottles(g, p, fine)
  hoseReel(g, p, fine)
  if (fine) {
    w.relief = { width: 4.47, height: 2.457, bottom: -1.126, top: 1.761 }
    milled(g, p.band, [-1.167, 1.012, -0.119], 1.481, 1.527, 1.506, 0.127, 0.046, 4)
    milled(g, trim, [-1.161, 1.025, 0.636], 1.372, 1.408, 0.072, 0.093, 0.025, 3)
    cover(g, dark, [-1.162, 1.025, 0.679], 1.303, 1.337, 0.073, 0.084)
    regulator(g, -1.173, 1.328, 0.733)
    for (const x of [-1.529, -0.817]) {
      coupling(g, x, 0.758, 0.715, x < -1)
      for (const t of both) stud(g, [x + t * 0.155, 0.646, 0.716], 0.018)
    }
    legend(g, label.isolation, [-1.175, 0.486, 0.718], 0.815, 0.185, 0.087)
    cover(g, p.body, [-1.167, 1.821, -0.082], 1.604, 0.131, 1.572, 0.057, 3)
    for (const x of [-1.761, -0.583]) {
      g.turn(
        trim,
        [x, 1.843, -0.664],
        [
          [0, 0.052],
          [0.071, 0.052],
          [0.075, 0],
        ],
        12,
        vertical,
      )
      formedTube(
        g,
        zinc,
        [
          [x, 1.878, -0.677],
          [x, 2.047, -0.677],
          [x, 2.047, -0.352],
          [x, 1.859, -0.352],
        ],
        0.019,
        0.056,
        8,
      )
    }
    face(g, -1, () => {
      cover(g, frame, [-0.089, 0.983, 1.927], 1.219, 1.118, 0.091, 0.068)
      for (let j = 0; j < 14; j++)
        g.box(trim, [-0.089, 0.618 + j * 0.057, 1.986], [1.071, 0.021, 0.036])
      legend(g, label.identity, [-0.089, 1.457, 1.975], 0.611, 0.142)
    })
    face(g, 2, () => {
      cover(g, frame, [1.166, 1.03, 0.873], 1.282, 1.307, 0.044, 0.062)
      cover(g, p.housing, [1.166, 1.03, 0.902], 1.216, 1.253, 0.039, 0.048)
      legend(g, label.interlock, [1.166, 1.276, 0.924], 0.78, 0.204)
      for (const t of both) {
        for (const y of [0.593, 1.458]) stud(g, [1.166 + t * 0.516, y, 0.924], 0.027)
        formedTube(
          g,
          trim,
          [
            [1.166 + t * 0.32, 0.862, 0.919],
            [1.166 + t * 0.32, 0.862, 1.014],
            [1.166 + t * 0.32, 0.582, 1.014],
            [1.166 + t * 0.32, 0.582, 0.919],
          ],
          0.022,
          0.043,
          8,
        )
      }
    })
    for (const s of both) {
      formedTube(
        g,
        gold,
        [
          [s * 1.994, 0.224, 0.774],
          [s * 1.994, 0.848, 0.774],
          [s * 1.994, 0.848, -0.627],
          [s * 1.994, 0.238, -0.627],
        ],
        0.038,
        0.115,
        12,
      )
      g.pipe(trim, [s * 1.994, 0.249, 0.092], [s * 1.994, 0.847, 0.092], 0.022, 8)
      g.turn(
        trim,
        [1.982 * s, 0.238, 0.763],
        [
          [0, 0.091],
          [0.036, 0.091],
          [0.059, 0.053],
        ],
        16,
        vertical,
      )
      cover(g, amber, [1.872 * s, 0.188, 0.874], 0.181, 0.056, 0.036, 0.022)
    }
    cover(g, frame, [0.828, 2.206, -0.916], 1.431, 0.166, 0.272, 0.044)
    cover(g, lamp, [0.828, 2.147, -0.781], 1.244, 0.057, 0.087, 0.023)
  } else {
    g.box(p.band, [-1.167, 1.012, -0.119], [1.481, 1.527, 1.506])
    g.box(p.body, [-1.167, 1.821, -0.082], [1.604, 0.131, 1.572])
    ink(g, dark, -1.166, 1.015, 0.644, 1.32, 1.31)
    ink(g, trim, -1.173, 1.328, 0.659, 0.94, 0.691)
    ink(g, white, -1.173, 0.536, 0.659, 0.692, 0.161)
    ink(g, lamp, -1.173, 1.672, 0.661, 0.753, 0.048)
    g.box(p.body, [0.83, 2.26, -0.917], [2.327, 0.108, 0.121])
    for (const x of [-0.353, 1.982]) g.box(p.body, [x, 1.231, -0.916], [0.106, 2.09, 0.108])
  }
  w.lamp([-1.173, 1.651, 1.039], 0xffeac7, 1.111, -1.716)
  w.lamp([0.828, 2.076, -0.653], 0xbde5fd, 1.211, -1.333)
}

export function returnHose(start: V) {
  const tail: V[] = [start]
  const curve = (a: V, b: V, c: V) => {
    const p = tail.at(-1)!
    for (let i = 1; i <= 12; i++) {
      const t = i / 12,
        s = 1 - t
      tail.push(
        add(
          add(mul(p, s * s * s), mul(a, 3 * s * s * t)),
          add(mul(b, 3 * t * t * s), mul(c, t * t * t)),
        ),
      )
    }
  }
  const floor = diameter / 2
  curve([0.379, 0.491, 0.636], [0.534, 0.321, 1.294], [0.175, 0.153, 1.457])
  curve([-0.026, 0.052, 1.601], [-0.246, floor, 1.615], [-0.461, floor, 1.599])
  curve([-0.948, floor, 1.563], [-1.248, floor, 1.321], [-1.202, 0.333, 1.314])
  curve([-1.159, 0.619, 1.309], [-0.817, 0.758, 1.274], [-0.817, 0.758, 0.854])
  return tail
}
