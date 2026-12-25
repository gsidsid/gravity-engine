import { type V, along, add, mul } from '../vessel/geometry'
import {
  type Works,
  coat,
  steel,
  aluminium,
  concrete,
  cream,
  oxide,
  safety,
  carbon,
  blue,
  tile,
  tau,
  up,
} from './kit'

export function offices(g: Works, x: number, z: number, w: number, d: number, h: number, s: number) {
  g.box(concrete, [x, h * 0.48, z], [d, h, w], 0.37)
  const f = x + s * d * 0.5
  g.face(tile.metal, f + 0.012 * s, h * 0.513, z, w - 0.3, h * 0.87, s, cream)
  const rows = Math.max(1, Math.floor(h / 4.21))
  const dispatch = w >= 65
  const service = w < 42
  const flank = z < 0 ? 1 : -1
  for (let j = 0; j < rows; j++) {
    const y = 2.4 + j * 4.03
    g.box(carbon, [f + s * 0.223, y, z], [0.413, 2.62, w + 0.41])
    for (let i = 0; i < 6; i++) {
      const mid = z + ((i - 2.5) * w) / 6
      g.face((j + i) % 3 ? tile.glazing : tile.windows, f + s * 0.46, y, mid, w * 0.156, 2.12, s)
      if (dispatch) g.box(concrete, [f + 0.647 * s, y + 0.29, mid + w / 12], [1.016, 3.914, 0.828])
      if (service && i === 1) g.face(tile.vent, f + 0.617 * s, y, mid, w * 0.144, 2.09, s)
    }
    g.box(cream, [f + s * 0.62, y + 1.227, z], [1.76, 0.243, w + 0.593])
    for (const t of [-1, 1]) {
      const b = z + t * (w * 0.5 + 0.033)
      g.sheet(
        tile.windows,
        0xdbdbcc,
        [
          [x - d * 0.297, y + 1, b],
          [x + d * 0.297, y + 1, b],
          [x + d * 0.297, y - 1, b],
          [x - d * 0.297, y - 1, b],
        ],
        [0, 0, t],
      )
    }
  }
  for (const t of [-1, 1]) {
    g.box(blue, [x, h - 0.373, z + t * w * 0.5], [d + 0.639, 1.037, 0.806])
    g.box(
      dispatch ? steel : aluminium,
      [f + s * 0.46, h * 0.5, z + t * w * 0.389],
      [1.871, h + 0.349, 1.047],
    )
    g.pipe(
      steel,
      [f + 1.517 * s, 0, z + t * w * 0.394],
      [f + 1.517 * s, h + 0.16, z + t * w * 0.394],
      0.144,
    )
    g.box(concrete, [x, 0.49, z + t * w * 0.5], [d + 0.33, 1.037, 0.648])
  }
  g.box(cream, [x, h + 0.111, z], [d + 1.322, 0.319, w + 1.322])
  g.roof(tile.roof, x, h + 0.283, z, d, w, aluminium)
  // Raised plant rooms, plenum runs and weather hoods. A maintenance
  // garage replaces part of the frontage at the smaller service blocks.
  const plant = x - d * 0.26 * s
  const wing = z + w * 0.244 * flank
  g.box(steel, [plant, h + 1.718, wing], [d * 0.229, 2.957, w * 0.293], 0.339)
  g.box(aluminium, [plant, h + 3.269, wing], [d * 0.246, 0.387, w * 0.315])
  g.face(tile.vent, plant + s * d * 0.116, h + 1.62, wing, w * 0.227, 1.53, s)
  g.pipe(steel, [plant, h + 1.041, wing], [plant, h + 1.041, z - w * flank * 0.343], 0.423)
  for (let i = 0; i < (service ? 2 : 4); i++) {
    const u = plant + d * 0.17 * s,
      b = z - w * flank * (i * 0.093 + 0.012)
    g.box(steel, [u, h + 0.879, b], [4.462, 1.236, 2.33])
    g.roof(tile.vent, u, h + 1.513, b, 4.126, 2.056)
    g.box(aluminium, [plant + d * 0.083 * s, h + 1.061, b], [d * 0.182, 0.826, 1.37])
  }
  if (dispatch) {
    const b = z - flank * w * 0.254
    g.box(steel, [f + s * 0.932, h * 0.479, b], [5.47, h + 0.223, 7.681])
    g.face(tile.metal, f + s * 3.72, h * 0.5, b, 7.502, h * 0.927, s, cream)
    g.face(tile.workshop, f + s * 3.781, h * 0.729, b, 6.67, 1.57, s, 0xffffff, z < -90 ? 1 : 0)
    g.face(tile.shutter, f + s * 3.781, 2.314, b, 4.273, 4.482, s)
    g.box(oxide, [f + s * 1.519, h, b], [5.552, 0.419, 7.933])
  }
  if (service) {
    for (const t of [-1, 1]) {
      const b = z + t * w * 0.211
      g.box(steel, [f + 1.61 * s, 3.341, b], [3.041, 6.674, w * 0.337])
      g.face(tile.shutter, f + 3.162 * s, 2.771, b, w * 0.321, 5.36, s)
      g.face(tile.checker, f + 3.168 * s, 5.933, b, w * 0.32, 0.453, s)
    }
    g.box(aluminium, [f + 1.932 * s, 6.948, z], [6.39, 0.883, w * 0.838])
    g.box(oxide, [f + 4.754 * s, 6.852, z], [0.924, 0.611, w * 0.841])
    g.box(blue, [f + 1.47 * s, h - 0.98, z], [0.331, 1.854, 8.093])
    g.face(tile.workshop, f + 1.645 * s, h - 0.98, z, 7.711, 1.643, s, 0xffffff, z < -90 ? 3 : 2)
    return
  }
  for (let i = 0; i < (dispatch ? 8 : 5); i++) {
    const u = x + s * (d * 0.212),
      b = z + (i - (dispatch ? 3.5 : 2)) * w * 0.108
    const len = d * 0.146,
      span = w * 0.051
    g.box(steel, [u, h + 0.771, b], [2 * len, 0.49, span * 2])
    g.sheet(
      tile.glazing,
      blue,
      [
        [u - len, h + 1.51, b - span],
        [u + len, h + 1.51, b - span],
        [u + len, h + 1.058, b + span],
        [u - len, h + 1.058, b + span],
      ],
      [0, 1, 0],
    )
    g.beam(cream, [u - len, h + 1.51, b - span], [u + len, h + 1.51, b - span], 0.116)
  }
  // Human-scale entry, rain awning and access bollards.
  g.box(blue, [f + s * 1.477, 3.1, z], [3.73, 0.351, 9.647])
  g.lamp([f + 3.166 * s, 2.981, z], 0xffca83, 2.11)
  g.face(tile.windows, f + s * 0.55, 1.472, z, 5.83, 2.827, s)
  for (const t of [-1, 1]) {
    g.pipe(aluminium, [f + 2.706 * s, 0, z + t * 4.27], [f + 2.706 * s, 3.18, z + t * 4.27], 0.128)
    g.pipe(safety, [f + 4.98 * s, 0, z + t * 2.18], [f + 4.98 * s, 1.23, z + t * 2.18], 0.136)
  }
}

function receiver(g: Works, p: V, axis: V, r: number) {
  const m = along([0, 0, 0], axis)
  g.g.turn(
    coat(cream),
    p,
    [
      [-r * 0.34, 0.12],
      [-r * 0.31, r * 0.426],
      [-r * 0.14, r * 0.766],
      [r * 0.087, r],
      [r * 0.148, r],
      [r * 0.081, r * 0.864],
      [-0.128 * r, 0.554 * r],
      [-r * 0.18, 0],
    ],
    22,
    m,
  )
  const feed = add(p, mul(m[0], r * 0.64))
  for (let j = 0; j < 3; j++) {
    const angle = (tau * j) / 3
    const at = add(
      add(add(p, mul(m[0], 0.14 * r)), mul(m[1], Math.cos(angle) * r)),
      mul(m[2], Math.sin(angle) * r),
    )
    g.pipe(steel, at, feed, 0.071, 6)
  }
  g.pipe(oxide, feed, add(feed, mul(m[0], r * 0.147)), 0.63, 11)
}

export function tower(g: Works, x: number, z: number) {
  const a: V = [x, 0, z]

  const at = (y: number, t: number, r: number): V => [x + Math.cos(t) * r, y, z + Math.sin(t) * r]
  // Splayed concrete footing with a drained perimeter walkway.
  g.g.loft(
    coat(concrete),
    [
      [-0.08, 13.65, 12.66, 3.29],
      [0.67, 13.4, 12.39, 3.17],
      [1.01, 12.9, 12.14, 3.016],
    ],
    a,
    up,
  )
  g.g.loft(
    coat(steel),
    [
      [0.97, 11.73, 10.44, 2.37],
      [1.68, 11.59, 10.14, 2.37],
      [4.9, 8.83, 7.85, 1.76],
    ],
    a,
    up,
  )
  g.g.loft(
    coat(concrete),
    [
      [1.56, 11.62, 10.33, 2.37],
      [4.63, 9.351, 8.176, 1.774],
    ],
    a,
    up,
  )
  for (let j = 0; j < 6; j++) {
    g.box(concrete, [x - 11.416 + j * 0.325, 0.111 + j * 0.169, z], [3.47 - j * 0.326, 0.247, 5.22])
  }
  // A real-scale service vestibule and two grated intakes.
  g.box(steel, [x - 9.291, 2.901, z], [2.497, 3.878, 6.78])
  g.face(tile.windows, x - 10.584, 2.387, z, 4.772, 2.731, -1)
  g.box(aluminium, [x - 10.038, 4.309, z], [4.729, 0.279, 6.768])
  g.lamp([x - 11.576, 3.973, z], 0xffcc87, 2.683)
  for (const t of [-1, 1]) {
    g.face(tile.vent, x - 10.031, 2.26, z + t * 5.27, 3.768, 1.482, -1)
    for (let i = 0; i < 5; i++) {
      const a: V = [x - 12.027, 1.05, z + t * (3.627 + i * 1.18)]
      g.beam(steel, a, add(a, [0, 1.13, 0]), 0.091)
      if (i < 4) g.beam(safety, add(a, [0, 1.13, 0]), add(a, [0, 1.13, t * 1.18]), 0.086)
    }
  }
  // Faceted elevator core. Recessed glazing, ribs and service access
  // windows follow the taper of the core up to the radial gallery.
  g.g.turn(
    coat(concrete),
    a,
    [
      [3.26, 7.18],
      [7.21, 6.684],
      [29.32, 5.007],
      [34.76, 5.19],
      [38.66, 9.91],
    ],
    12,
    up,
  )
  const skin = (y: number) => 6.821 - (Math.min(y, 29.32) - 7.21) * 0.0716
  for (let i = 0; i < 12; i++) {
    const b = (tau * i) / 12,
      c = (tau * (i + 1)) / 12
    const out: V = [Math.cos((b + c) / 2), 0, Math.sin((b + c) / 2)]
    for (const [lo, hi] of [
      [4.78, 13.69],
      [13.73, 23.694],
      [23.74, 29.32],
      [29.39, 33.93],
    ]) {
      const bay = i === 3 || i === 8 || i === 11
      g.sheet(
        bay ? tile.glazing : tile.metal,
        bay ? cream : i % 5 ? cream : aluminium,
        [at(hi, b, skin(hi)), at(hi, c, skin(hi)), at(lo, c, skin(lo)), at(lo, b, skin(lo))],
        out,
      )
    }
    g.beam(i % 3 ? aluminium : steel, at(4.82, b, skin(4.82)), at(29.41, b, skin(29.41)), 0.266, 0.276)
    g.beam(steel, at(29.27, b, skin(29.27)), at(34.63, b, 5.266), 0.247)
    g.beam(steel, at(31.78, b, 4.962), at(39.73, b, 11.393), 0.71, 0.481)
    g.beam(aluminium, at(34.277, b, 5.772), at(39.831, c, 10.749), 0.173)
  }
  // External escape stair along the north generator riser.
  const stair = (i: number): V => [x + (i % 2 ? 3.334 : -3.334), 4.83 + i * 3.197, z - 8.281]
  for (let i = 0; i < 10; i++) {
    const b = stair(i)
    g.box(steel, b, [2.46, 0.21, 2.937])
    g.beam(blue, [b[0], 4.291, b[2] - 1.2], [b[0], 33.871, b[2] - 1.2], 0.219)
    g.beam(steel, b, [b[0], b[1], z - 4.001], 0.328)
    if (i === 9) break
    const c = stair(i + 1)
    g.beam(steel, b, c, 0.294, 1.953)
    for (let k = 0; k < 12; k++) {
      const f = k / 12
      g.box(aluminium, [b[0] + (c[0] - b[0]) * f, b[1] + 3.197 * f + 0.13, b[2]], [0.544, 0.157, 1.872])
    }
    for (const t of [-1, 1]) {
      g.beam(safety, add(b, [0, 1.211, t * 0.946]), add(c, [0, 1.211, t * 0.946]), 0.085)
      g.beam(steel, add(b, [0, 0, t * 0.946]), add(b, [0, 1.22, t * 0.946]), 0.105)
    }
  }
  for (const [h, r, m] of [
    [5.088, 7.577, carbon],
    [13.66, 6.494, aluminium],
    [23.67, 5.768, aluminium],
    [33.84, 5.709, oxide],
    [38.66, 10.453, blue],
    [39.83, 12.038, aluminium],
    [45.19, 13.384, carbon],
    [45.91, 13.219, cream],
    [46.45, 12.871, steel],
  ]) {
    g.g.band(coat(m), a, h, h + 0.43, r, 0, 0.061, 16, up)
  }
  for (let j = 0; j < 16; j++) {
    const b = (j * tau) / 16,
      c = ((j + 1) * tau) / 16
    const glass = [
      at(45.373, b, 12.54),
      at(45.373, c, 12.54),
      at(40.144, c, 10.029),
      at(40.144, b, 10.029),
    ]
    g.sheet(j % 4 ? tile.windows : tile.glazing, 0xfeecd2, glass, [Math.cos(b), 0, Math.sin(b)])
    g.beam(steel, glass[0], glass[3], 0.389, 0.452)
    for (const y of [40.828, 41.414]) g.pipe(steel, at(y, b, 12.066), at(y, c, 12.066), 0.058, 5)
    g.pipe(steel, at(40.09, b, 12.066), at(41.427, b, 12.066), 0.07, 6)
    if (j % 4 === 1) g.lamp(at(41.5, b, 12.06), 0xffc687, 3.55)
  }
  g.box(blue, [x, 47.881, z], [11.1, 2.455, 13.17], 0.648)
  g.face(tile.vent, x - 5.613, 47.942, z, 10.94, 1.47, -1)
  for (let j = 0; j < 16; j++) {
    const b = (tau * j) / 16,
      c = (tau * (j + 1)) / 16
    g.beam(aluminium, at(46.977, b, 12.791), at(46.977, c, 12.791), 0.208)
    g.beam(steel, at(46.98, b, 12.698), at(46.992, b, 7.961), 0.144)
    g.beam(oxide, at(45.871, b, 13.225), at(45.871, c, 13.225), 0.263)
    if (j % 4 === 3) g.box(aluminium, at(47.343, b, 9.741), [1.841, 0.974, 1.986])
  }
  g.box(aluminium, [x, 49.23, z], [11.962, 0.427, 13.805])
  g.pipe(steel, [x, 49, z], [x, 53.41, z], 1.08)
  receiver(g, [x, 54.92, z], [-0.32, 0.512, 0.86], 5.69)
  for (const [u, v, m] of [
    [3, -4, 66],
    [-4, 4, 59],
    [-2, -4, 55],
  ]) {
    g.pipe(carbon, [x + u, 49, z + v], [x + u, m, z + v], 0.209, 7, 0.097)
    g.pipe(cream, [x + u, m - 3, z + v], [x + u, m - 1, z + v], 0.143, 7)
    g.lamp([x + u, m + 0.174, z + v], 0xff3921, 6, 1)
  }
  g.face(tile.number, x - 6.665, 20.318, z, 5.473, 5.276, -1)
  g.box(steel, [x - 6.146, 20.318, z], [0.967, 5.662, 5.664])
  g.box(cream, [x - 6.732, 23.198, z], [1.383, 0.18, 5.919])
}
