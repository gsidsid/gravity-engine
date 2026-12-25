import { tile } from '../port/kit'
import { type V, add } from '../vessel/geometry'
import {
  Rig,
  signs,
  steel,
  iron,
  graphite,
  rubber,
  gasket,
  chrome,
  alloy,
  ivory,
  amber,
  brass,
  fore,
  up,
  blend,
} from './shop'

import { flange } from './equipment'
import { tag } from './cab'
import { metal, carbon, signal, diode } from './shop'

export function crane(r: Rig) {
  const x = 0.667,
    rear = -2.418
  // Four retracted stabilizers. Hydraulic sleeves are mounted on transverse
  // box beams tied to the rails rather than floating on the body paint.
  for (const z of [-4.159, 0.827]) {
    r.box(iron, 0, 1.281, z, 2.993, 0.357, 0.394)
    for (const s of signs) {
      const p: V = [s * 1.487, 1.543, z]
      r.pipe(steel, p, [p[0], 0.688, z], 0.136, 10)
      r.pipe(iron, [p[0], 0.548, z], [p[0], 0.658, z], 0.172, 12)
      r.side(tile.checker, ivory, s * 1.628, 1.187, z, 0.199, 0.327, s)
      if (!r.near) continue
      r.pipe(chrome, [p[0], 0.548, z], [p[0], 0.905, z], 0.087)
      r.pipe(amber, p, add(p, [0, 0.039, 0]), 0.146)
      r.hose(
        rubber,
        [
          [s * 0.87, 1.456, z],
          [s * 1.069, 1.766, z],
          [s * 1.264, 1.699, z],
          [s * 1.42, 1.392, z],
        ],
        0.029,
      )
    }
  }
  r.disc(
    iron,
    [0, 1.396, rear],
    up,
    [
      [0, 1.133],
      [0.457, 1.133],
      [0.457, 0],
    ],
    24,
  )

  r.pod(
    r.dark,
    [
      [-4.488, 0, 1.893, 0.866, 0.312],
      [-3.927, 0, 1.949, 1.279, 0.429],
      [-2.63, 0, 1.914, 1.214, 0.423],
      [-1.007, 0, 1.811, 0.974, 0.266],
    ],
    0.519,
  )
  r.end(tile.checker, ivory, 0, 1.909, -4.509, 1.554, 0.199, -1)
  r.cover(
    iron,
    1.521,
    [
      [-1.381, -0.79],
      [1.33, -0.779],
      [1.337, 3.281],
      [0.802, 4.296],
      [-0.871, 4.38],
      [-1.363, 3.665],
    ],
    0.238,
    0.041,
  )
  r.g.roof(tile.grating, 0, 1.528, 1.938, 2.459, 3.988, chrome)
  r.pod(
    r.paint,
    [
      [-0.326, -0.799, 1.735, 0.408, 0.175],
      [0.361, -0.799, 1.744, 0.515, 0.313],
      [1.993, -0.853, 1.711, 0.433, 0.334],
      [3.732, -0.896, 1.683, 0.374, 0.13],
    ],
    0.493,
  )
  r.side(tile.vent, alloy, -1.31, 1.806, 1.218, 1.619, 0.331, -1)
  // The lifting cylinders terminate in a common clevis. A second fork
  // supports the extended section at rest, seated against the cradle.
  r.box(r.trim, x, 3.051, 3.422, 0.91, 0.309, 0.47, 0.055)
  r.box(steel, x, 2.932, 2.114, 0.814, 0.201, 0.368, 0.038)
  r.pipe(iron, [x - 0.442, 2.857, 2.132], [x + 0.442, 2.857, 2.132], 0.102, 17)
  r.pipe(r.trim, [x - 0.504, 2.964, 3.422], [x + 0.504, 2.964, 3.422], 0.117, 18)
  for (const s of signs) {
    const n: V = [s, 0, 0]
    r.pipe(chrome, [x + s * 0.264, 2.543, 1.671], [x + s * 0.279, 2.857, 2.133], 0.089, 14)
    if (r.near) {
      r.socket(alloy, [x + s * 0.504, 2.964, 3.422], n, 0.111)
      r.socket(r.paint, [x + s * 0.443, 2.857, 2.132], n, 0.104)
      r.box(r.trim, x + s * 0.34, 1.624, 2.891, 0.213, 0.237, 0.356, 0.037)
      r.socket(steel, [x + s * 0.444, 1.631, 2.891], n, 0.078)
      r.pipe(r.paint, [x + s * 0.25, 2.368, 1.391], [x + s * 0.269, 2.526, 1.639], 0.148, 16)
      r.hose(
        iron,
        [
          [x + s * 0.346, 1.688, 0.279],
          [x + s * 0.463, 1.766, 0.581],
          [x + s * 0.463, 2.207, 1.211],
          [x + s * 0.393, 2.396, 1.492],
        ],
        0.039,
      )
      r.pipe(steel, [x + s * 0.44, 3.33, 4.203], [x + s * 0.48, 3.33, 4.203], 0.217, 19)
      r.socket(r.trim, [x + s * 0.482, 3.33, 4.203], n, 0.126)
    }
    r.beam(iron, [0.667 + s * 0.341, 1.416, 2.838], [0.667 + s * 0.353, 2.919, 3.422], 0.143)
    r.pipe(r.trim, [0.667 + s * 0.248, 1.529, 0.062], [0.667 + s * 0.27, 2.643, 1.819], 0.119)
  }
  if (r.near) {
    flange(r, [-0.791, 2.064, 0.938], up, 0.401, r.trim)
    for (let j = 0; j < 5; j++) {
      const z = 1.521 + 0.244 * j
      r.beam(steel, [-1.201, 2.009, z], [-0.543, 2.066, z + 0.103], 0.07, 0.11)
    }
    for (const s of signs) {
      r.hose(
        r.accent,
        [
          [1.036 * s, 1.574, 3.974],
          [1.18 * s, 1.694, 3.728],
          [1.236 * s, 1.613, 1.448],
          [1.213 * s, 1.635, 0.617],
          [1.071 * s, 1.721, 0.247],
        ],
        0.046,
      )
    }
  }
  const a: V = [x, 3.054, -2.841],
    b: V = [x, 3.299, 2.983]
  r.box(r.trim, x, 2.763, -2.713, 1.139, 0.964, 1.242, 0.048)
  r.beam(iron, a, b, 0.519, 0.496)
  for (const s of signs) {
    const lo = x + s * 0.381
    r.beam(r.paint, [lo, 2.741, -2.737], [lo, 2.996, 3.061], 0.106, 0.086)
    r.beam(r.paint, [lo, 3.349, -2.738], [lo, 3.601, 3.041], 0.097, 0.099)
    for (let i = 0; i < 7; i++) {
      const z = -2.376 + i * 0.704
      const y = 2.744 + (z + 2.737) * 0.043
      r.beam(
        i === 0 || i === 6 ? r.accent : r.paint,
        [lo, y, z],
        [lo, y + 0.594, z + 0.352],
        0.069,
        0.112,
      )
      r.beam(steel, [lo, y + 0.594, z + 0.352], [lo, y + 0.031, z + 0.703], 0.076, 0.083)
      if (r.near) {
        r.socket(steel, [lo + s * 0.038, y + 0.539, z + 0.321], [s, 0, 0], 0.076)
        r.screw([lo + s * 0.053, y + 0.067, z + 0.059], [s, 0, 0], 0.024)
      }
    }
  }
  r.beam(steel, [x, 3.293, 2.678], [x, 3.354, 4.311], 0.524, 0.625)
  r.box(iron, x, 3.224, 4.231, 0.689, 0.716, 0.454, 0.067)
  r.pipe(chrome, [x, 2.612, -1.882], [x, 2.835, 2.127], 0.131, 12)

  for (const s of signs) {
    r.beam(iron, [x + s * 0.361, 3.236, 4.19], [x + s * 0.33, 3.286, 4.39], 0.084)
    tag(r, s, x + s * 0.446, 3.159, 0.285, 1.507)
  }
  if (!r.near) {
    for (const s of signs) {
      const u = x + s * 0.204
      r.hose(
        graphite,
        [
          [u, 3.257, -3.917],
          [u, 3.462, -2.895],
          [u, 3.749, 2.659],
          [u, 3.662, 4.231],
          [u, 3.52, 4.524],
          [u, 2.49, 4.524],
        ],
        0.025,
        4,
      )
    }
    r.box(amber, x, 2.551, 4.536, 0.536, 0.373, 0.191)
    return
  }
  for (const z of [-4.241, -3.979, -3.711]) r.box(alloy, 0, 2.559, z, 2.179, 0.079, 0.068)
  r.box(iron, 0.712, 2.778, -3.889, 0.947, 0.456, 0.568)
  r.pipe(steel, [0.304, 3.024, -3.882], [1.222, 3.024, -3.882], 0.219, 16)
  for (let j = 0; j < 12; j++) {
    const x = 0.337 + j * 0.072
    r.pipe(graphite, [x, 3.024, -3.882], [x + 0.053, 3.024, -3.882], 0.268, 12)
  }
  r.disc(
    steel,
    [0, 1.622, rear],
    up,
    [
      [0, 1.171],
      [0.076, 1.171],
    ],
    24,
  )
  for (let j = 0; j < 16; j++) {
    const t = (j * Math.PI) / 8
    r.box(alloy, Math.sin(t) * 1.149, 1.719, rear + 1.143 * Math.cos(t), 0.074, 0.078, 0.071)
  }
  // The reeving path runs over the telescopic boom and around its head
  // sheaves, terminating on a pinned block just above the front trough.
  for (const s of signs) {
    const q = s * 0.204
    r.hose(
      graphite,
      [
        [x + q, 3.257, -3.917],
        [x + q, 3.462, -2.895],
        [x + q, 3.749, 2.659],
        [x + q, 3.662, 4.231],
        [x + q, 3.52, 4.524],
        [x + q, 2.49, 4.524],
      ],
      0.025,
    )
    r.pipe(steel, [x + s * 0.293, 3.326, 4.238], [x + s * 0.403, 3.326, 4.238], 0.269, 14)
    r.pipe(alloy, [x + s * 0.332, 3.036, 4.202], [x + s * 0.449, 3.036, 4.202], 0.061)
    r.pipe(alloy, [x + s * 0.379, 3.048, -2.781], [x + s * 0.619, 3.048, -2.781], 0.266, 14)
    r.pipe(iron, [x + s * 0.591, 3.048, -2.781], [x + s * 0.666, 3.048, -2.781], 0.155, 12)
    r.beam(iron, [x + s * 0.413, 3.33, -2.378], [x + s * 0.413, 3.549, 2.855], 0.073)
    r.beam(r.trim, [x + s * 0.396, 2.727, -2.379], [x + s * 0.396, 2.951, 2.842], 0.06)
    for (const z of [2.581, 2.791, 2.988]) {
      r.box(steel, x + s * 0.426, 3.273, z, 0.059, 0.793, 0.12)
      if (s === 1) r.box(steel, x, 3.674, z, 0.91, 0.069, 0.118)
    }
  }
  r.box(amber, x, 2.551, 4.536, 0.536, 0.373, 0.191, 0.063)
  r.end(tile.checker, ivory, x, 2.545, 4.644, 0.463, 0.242)
  r.pipe(iron, [x, 2.405, 4.533], [x, 2.281, 4.533], 0.064)
  r.hose(
    brass,
    [
      [x, 2.316, 4.526],
      [x - 0.096, 2.212, 4.526],
      [x - 0.109, 2.092, 4.526],
      [x - 0.031, 2.014, 4.526],
      [x + 0.069, 2.043, 4.526],
      [x + 0.123, 2.157, 4.526],
    ],
    0.041,
  )
  for (let j = 0; j < 4; j++)
    r.hose(
      j % 2 ? graphite : steel,
      [
        [1.109, 2.765 + j * 0.067, -2.463],
        [1.27, 2.781 + j * 0.067, -2.219],
        [1.213, 2.758 + j * 0.067, -1.736],
        [1.159, 2.904 + j * 0.07, -1.283],
        [1.102, 2.901 + j * 0.073, -0.234],
      ],
      0.024,
    )
}

// Octagonal avionics clean-room cases on shock-isolated feet. The frame
// can be broken into two or three independents for precision deliveries.
function module(r: Rig, z: number, d: number, w: number, h: number, m: number) {
  const y = 1.432 + h * 0.5,
    b = h * 0.5
  r.pod(
    m,
    [
      [z - d * 0.485, 0, y, w * 0.828, b * 0.722],
      [z - d * 0.422, 0, y, w, b],
      [z + d * 0.421, 0, y, w, b],
      [z + d * 0.48, 0, y, w * 0.892, b * 0.791],
    ],
    0.328,
  )
  for (const s of signs) {
    const x = w * s
    r.pipe(
      iron,
      [x * 0.788, y + b - 0.052, z - d * 0.453],
      [x * 0.788, y + b - 0.052, z + d * 0.453],
      0.063,
    )
    tag(r, s, x + s * 0.052, y + 0.042, z, Math.min(d * 0.519, 1.736))
    const edge = z + s * d * 0.49
    r.end(tile.armour, alloy, 0, y, edge, 1.395 * w, b * 1.15, s)
    r.box(r.dark, 0, y, edge + s * 0.014, 1.269 * w, 0.186, 0.066, 0.027)
    r.strip(
      [-0.513 * w, y, edge + s * 0.051],
      [0.373 * w, y, edge + s * 0.051],
      [0, 0, s],
      0.035,
      signal,
    )
    for (const t of signs) {
      const at = z + t * d * 0.383
      r.beam(iron, [x * 0.896, 1.399, at + t * 0.119], [x * 1.033, y + 0.079, at], 0.092, 0.141)
      r.beam(steel, [x * 1.033, y + 0.079, at], [x * 0.837, y + b, at - t * 0.113], 0.084, 0.128)
      if (!r.near) {
        r.box(iron, x * 0.827, y + b + 0.046, at, 0.218, 0.219, 0.251)
        continue
      }
      r.socket(r.trim, [x * 1.031, y + 0.044, at], [s, 0, 0], 0.112)
      r.box(iron, x * 0.827, y + b + 0.042, at, 0.218, 0.197, 0.251, 0.031)
      r.screw([x * 0.827, y + b + 0.145, at], up, 0.051)
      r.beam(
        r.accent,
        [x * 0.821, 1.407, z + t * d * 0.428],
        [x * 0.883, y + b - 0.032, z + t * d * 0.356],
        0.083,
        0.111,
      )
    }
    if (r.near) {
      for (let i = 0; i < 3; i++) {
        const dy = b * (0.43 + i * 0.128)
        r.beam(
          blend(m, chrome, 0.437),
          [x * 0.982, y + dy, z - d * 0.326],
          [x * 0.982, y + dy, z + d * 0.326],
          0.027,
          0.033,
        )
      }
      r.side(tile.vent, alloy, s * (w + 0.013), y - b * 0.462, z, d * 0.538, b * 0.229, s)
      for (const t of signs) {
        const a = z + t * d * 0.311
        r.hose(
          steel,
          [
            [0, y + b + 0.013, a],
            [s * w * 0.689, y + b + 0.02, a],
            [s * w * 0.917, y + b * 0.917, a],
            [s * w * 1.016, y + b * 0.622, a],
            [s * w * 1.028, y - b * 0.313, a],
            [s * w * 0.948, 1.624, a],
          ],
          0.033,
        )
      }
    }
  }
  r.g.roof(tile.grating, 0, y + b + 0.009, z, 1.332 * w, 0.617 * d, alloy)
}

// One orbital upper-stage drive in a transfer cradle. The nozzle is open,
// with a dark inner contour, oxidized expansion ribs and a coolant return.
function engine(r: Rig, x: number, z: number, d: number, b: number) {
  const y = 1.467 + b,
    at: V = [x, y, z]
  const nozzle: V = [x, y, z - d * 0.497]
  r.disc(
    steel,
    at,
    fore,
    [
      [-0.499 * d, b],
      [-0.427 * d, b * 0.791],
      [-0.263 * d, b * 0.456],
      [-0.176 * d, b * 0.341],
      [-0.069 * d, b * 0.392],
      [0, b * 0.597],
      [0.231 * d, b * 0.581],
      [0.234 * d, b * 0.367],
      [0.397 * d, b * 0.368],
      [0.428 * d, 0],
    ],
    32,
  )
  r.disc(
    gasket,
    at,
    fore,
    [
      [-0.096 * d, 0],
      [-0.148 * d, b * 0.244],
      [-0.266 * d, b * 0.403],
      [-0.434 * d, b * 0.727],
      [-0.498 * d, b * 0.918],
      [-0.501 * d, b],
      [-0.49 * d, b],
    ],
    32,
  )
  for (const q of [-0.067, 0.132, 0.296]) {
    const w = b * (q > 0.25 ? 0.531 : 0.716),
      Z = z + q * d
    r.pipe(r.paint, [x, y, Z - 0.106], [x, y, Z + 0.106], w, 20)
  }
  for (const s of signs) {
    const u = x + s * b * 0.853
    r.beam(steel, [u, 1.451, z - d * 0.259], [x + s * 0.382 * b, y - 0.16, z - d * 0.166], 0.15, 0.139)
    r.beam(iron, [u, 1.447, z + d * 0.274], [x + s * b * 0.459, y - 0.11, z + d * 0.281], 0.154, 0.166)
  }
  // Split bearing rings captured by lateral transfer feet. The aft
  // support grips the nozzle bell, the forward one the turbopump rack.
  const rc = b < 0.8 ? 0.72 : 1
  for (const [f, t] of [
    [-0.377, 0.745],
    [0.078, 0.88],
    [0.352, 0.58],
  ]) {
    const q = z + d * f,
      R = b * t,
      A: V = [x, y, q]
    r.disc(
      r.accent,
      A,
      fore,
      [
        [-0.104 * rc, R - 0.086],
        [-0.113 * rc, R + 0.035],
        [0.113 * rc, R + 0.035],
        [0.104 * rc, R - 0.086],
      ],
      r.near ? 28 : 10,
    )
    if (r.near)
      r.disc(
        alloy,
        A,
        fore,
        [
          [-0.039 * rc, R + 0.041],
          [0.037 * rc, R + 0.041],
        ],
        30,
      )
    r.box(steel, x, 1.529, q, b * 2.019, 0.178, 0.541 * rc, 0.043)
    for (const s of signs) {
      const u = x + s * (R + 0.059),
        n: V = [s, 0, 0]
      const foot = x + s * b * 0.929
      r.beam(r.paint, [foot, 1.543, q], [u, y, q], 0.213 * rc, 0.248 * rc)
      r.box(r.trim, foot, 1.638, q, 0.247 * rc, 0.198 * rc, 0.462 * rc, 0.037)
      r.box(iron, u, y, q, 0.205 * rc, 0.348 * rc, 0.177 * rc, 0.024)
      if (r.near) {
        r.socket(alloy, [u + s * 0.098 * rc, y, q], n, 0.11 * rc)
        r.socket(steel, [foot + s * 0.119 * rc, 1.629, q], n, 0.078 * rc)
        r.beam(steel, [foot, 1.557, q + 0.42 * rc], [u, y - 0.113, q], 0.095 * rc)
        r.beam(steel, [foot, 1.557, q - 0.42 * rc], [u, y - 0.113, q], 0.095 * rc)
        r.side(tile.checker, chrome, u + s * 0.118 * rc, y - 0.214, q, 0.215 * rc, 0.063 * rc, s)
      }
    }
  }
  if (!r.near) return
  for (let i = 0; i < 16; i++) {
    const a = i / 16,
      p = -0.496 + 0.319 * a
    const radius = b * (1 - 0.694 * a + 0.027 * Math.sin(a * 6.284)) + 0.017
    r.disc(
      i % 4 ? alloy : brass,
      [x, y, z + d * p],
      fore,
      [
        [-0.023, radius],
        [0.021, radius],
      ],
      28,
    )
  }
  flange(r, [x, y, z + d * 0.412], fore, b * 0.43, alloy)
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    const P = (q: number, dz: number): V => [
      x + b * q * Math.cos(a),
      y + b * q * Math.sin(a),
      z + dz * d,
    ]
    r.hose(
      i % 3 ? r.dark : brass,
      [
        P(0.344, 0.414),
        P(0.729, 0.319),
        P(0.782, 0.117),
        P(0.811, -0.055),
        P(0.496, -0.169),
        P(0.59, -0.248),
      ],
      0.032,
    )
    if (i % 2 === 0) {
      r.pipe(iron, P(0.688, 0.321), P(0.817, 0.023), b * 0.123)
      r.pipe(chrome, P(0.809, 0.036), P(0.831, -0.018), b * 0.131)
    }
    r.screw(add(nozzle, [0.964 * b * Math.cos(a), 0.964 * b * Math.sin(a), -0.027]), [0, 0, -1], 0.019)
  }
}

// Short standardized pressure bottles fit the remaining half-pallet
// ahead of a single dry case. Recess the valves behind the keeper bars.
function transferRack(r: Rig, z: number) {
  for (const s of signs) {
    const x = s * 0.494
    const y = 1.995
    r.pod(
      r.ivory,
      [
        [z - 0.797, x, y, 0.16, 0.156],
        [z - 0.682, x, y, 0.363, 0.364],
        [z - 0.46, x, y, 0.43, 0.429],
        [z + 0.39, x, y, 0.43, 0.429],
        [z + 0.597, x, y, 0.361, 0.364],
        [z + 0.716, x, y, 0.174, 0.172],
      ],
      0.932,
      metal,
      0,
      2 * Math.PI,
      24,
    )
    for (const e of signs) {
      const u = z + e * 0.398
      r.pipe(e > 0 ? r.trim : r.paint, [x, y, u - 0.049], [x, y, u + 0.051], 0.454, 23)
      r.beam(steel, [s * 1.047, 1.452, u], [s * 0.899, y + 0.105, u], 0.091, 0.143)
      r.beam(iron, [x, 1.441, u], [x, 1.611, u], 0.237, 0.178)
      if (!r.near) continue
      r.pipe(steel, [x, y, u - 0.018], [x, y, u + 0.019], 0.461, 26)
      r.socket(r.dark, [s * 0.958, y, u], [s, 0, 0], 0.081)
    }
    r.beam(r.dark, [s * 1.03, 1.442, z - 0.594], [s * 1.038, 1.464, z + 0.55], 0.107, 0.111)
    flange(r, [x, y, z + 0.708], fore, 0.141, brass)
    if (!r.near) continue
    r.hose(
      steel,
      [
        [x + 0.22, 1.543, z + 0.569],
        [x + 0.211, y - 0.118, z + 0.763],
        [x + 0.173, y + 0.132, z + 0.816],
        [x + 0.087, y + 0.189, z + 0.811],
        [x - 0.11, y + 0.183, z + 0.793],
        [x - 0.194, y + 0.112, z + 0.774],
        [x - 0.212, 1.539, z + 0.564],
      ],
      0.026,
    )
  }
}

export function freight(r: Rig) {
  const carrier = r.role === 'carrier'
  const w = carrier ? 1.739 : 1.249,
    d = carrier ? 10.399 : 5.623,
    z = carrier ? -0.079 : -1.58
  const a = z - d / 2,
    h = z + d / 2
  r.cover(
    r.dark,
    1.435,
    [
      [-w + 0.17, a],
      [w - 0.17, a],
      [w, a + 0.371],
      [w, h - 0.38],
      [w - 0.28, h],
      [-w + 0.28, h],
      [-w, h - 0.35],
      [-w, a + 0.31],
    ],
    0.264,
    0.048,
    carbon,
    0.067,
  )
  r.g.roof(tile.grating, 0, 1.448, z, 2 * w - 0.26, d - 0.19, chrome)
  for (const s of signs) {
    const x = s * w
    r.beam(r.paint, [x, 1.344, a + 0.127], [x, 1.344, h - 0.131], 0.19, 0.157)
    for (let i = 0; i < (carrier ? 8 : 4); i++) {
      const q = a + 0.458 + i * 1.302
      r.box(steel, x, 1.408, q, 0.214, 0.296, 0.274, 0.047)
      if (r.near) {
        r.socket(r.accent, [x + s * 0.109, 1.417, q], [s, 0, 0], 0.074)
        r.screw([x, 1.563, q], up, 0.031)
      }
    }
    if (carrier) {
      const m = s * 1.154
      r.pod(
        r.paint,
        [
          [4.898, m, 1.31, 0.238, 0.154],
          [5.113, m, 1.492, 0.513, 0.39],
          [5.632, m, 1.389, 0.454, 0.337],
          [6.097, m, 1.162, 0.177, 0.127],
        ],
        0.541,
        metal,
      )
      r.strip([m - 0.154, 1.273, 5.994], [m + 0.113, 1.415, 5.989], fore, 0.034, diode)
    }
  }
  const variant = r.id % 3
  if (variant === 0) {
    const b = carrier ? 1.214 : 1.025
    engine(r, 0, z, d - 0.196, b)
    for (const s of signs) {
      r.beam(steel, [s * b, 1.615, a + 0.421], [s * b, 1.641, h - 0.415], 0.171, 0.181)
      tag(r, s, s * (b + 0.119), 1.676, z, 1.463)
    }
  } else if (variant === 1) {
    module(r, z - 0.187 * d, d * 0.613, w * 0.888, carrier ? 2.489 : 1.722, r.paint)
    if (carrier) module(r, z + 0.324 * d, d * 0.324, w * 0.833, 1.613, r.ivory)
    else transferRack(r, z + 0.324 * d)
  } else {
    for (const s of signs) engine(r, s * w * 0.487, z, d - 0.349, w * 0.437)
    r.cover(
      steel,
      1.447,
      [
        [-0.276, a],
        [0.267, a],
        [0.282, h],
        [-0.284, h],
      ],
      0.324,
    )
  }
}
