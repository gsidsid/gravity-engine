import { letters } from '../frontage/sign'
import { cut } from './bores'
import { threshold } from './platforms'
import { type Works, tile } from '../port/kit'
import { legend, label } from '../port/legends'
import type { V } from '../vessel/geometry'
import {
  Rig,
  type XY,
  signs,
  steel,
  iron,
  graphite,
  gasket,
  alloy,
  brass,
  chrome,
  carbon,
  metal,
  glass,
  saloonGlass,
  diode,
  brake,
  scan,
  ivory,
  up,
} from '../motorpool/shop'

type Body = 'cab' | 'saloon' | 'tail' | 'reverse'
const fore: V = [0, 0, 1]
const polar = { cream: 0xc4d1d2, paint: 0x364e66, line: 0xe16a31, glass: 0x203e4f }
const range = { cream: 0xc2b89e, paint: 0x405657, line: 0xc78c37, glass: 0x253e42 }
type Livery = typeof range

/** Paired induction shoes sit on the actual tracks, offset to the
 * two terminal gauges. The lower recess stays visible behind the skirt. */
function drive(r: Rig, s: number, z: number) {
  const a = s * (r.frost ? 1.68 : 1.859)
  r.box(graphite, a, 0.435, z, 0.872, 0.858, 5.024, 0.126)
  r.cheek(
    steel,
    s,
    2.365 * s,
    [
      [z - 2.348, 0.34],
      [z - 2.149, 0.712],
      [z + 2.172, 0.712],
      [z + 2.36, 0.342],
      [z + 2.171, 0.164],
      [z - 2.174, 0.164],
    ],
    0.433,
    0.034,
    metal,
    0.069,
  )
  if (!r.near) return
  for (const t of signs) {
    const v = z + t * 1.759
    r.socket(iron, [2.362 * s, 0.434, v], [s, 0, 0], 0.219, 0.058)
    r.pipe(alloy, [1.917 * s, 0.657, v], [1.917 * s, 1.081, v], 0.153, 12)
    for (let k = 0; k < 4; k++)
      r.pipe(graphite, [1.917 * s, 0.72 + k * 0.086, v], [1.917 * s, 0.763 + k * 0.086, v], 0.227, 16)
  }
  for (const h of [0.251, 0.392, 0.533]) {
    r.pipe(alloy, [s * 2.371, h, z - 1.344], [s * 2.371, h, z + 1.344], 0.043, 9)
    for (let j = -2; j <= 2; j++)
      r.pipe(
        iron,
        [s * 2.371, h, z + j * 0.586 - 0.034],
        [s * 2.371, h, z + j * 0.586 + 0.034],
        0.052,
        8,
      )
  }
}

function leaf(r: Rig, s: number, z: number, hand: number, l: Livery) {
  const v = z + hand * 0.612
  r.cheek(
    l.paint,
    s,
    s * 2.489,
    [
      [v - 0.604, 1.27],
      [v - 0.604, 3.706],
      [v - 0.454, 3.842],
      [v + 0.468, 3.842],
      [v + 0.604, 3.715],
      [v + 0.604, 1.27],
    ],
    0.058,
    0.014,
    metal,
    0.049,
  )
  // The drive roller remains engaged with the headstock even when
  // the leaf has traversed to the outer edge of its guide.
  r.box(iron, s * 2.432, 3.866, v + 0.154 * hand, 0.098, 0.187, 0.311, 0.021)
  const pane: XY[] = [
    [v - 0.411, 2.312],
    [v - 0.411, 3.528],
    [v + 0.405, 3.528],
    [v + 0.405, 2.193],
    [v - 0.271, 2.193],
  ]
  r.cheek(l.glass, s, s * 2.506, pane, 0.023, 0.004, glass, 0.087)
  if (!r.near) return
  const rim = [...pane, pane[0]].map(([u, y]): V => [s * 2.515, y, u])
  r.hose(gasket, rim, 0.038, 11)
  r.pipe(alloy, [s * 2.547, 1.974, v - 0.323], [s * 2.547, 1.974, v + 0.323], 0.023, 11)
  for (const t of signs) {
    r.screw([2.491 * s, 1.434, v + t * 0.428], [s, 0, 0], 0.022)
    r.pipe(iron, [s * 2.481, 1.974, v + t * 0.288], [s * 2.551, 1.974, v + t * 0.288], 0.037, 11)
  }
  r.box(iron, s * 2.507, 2.436, v + hand * 0.551, 0.061, 2.191, 0.077, 0.021)
  r.strip([s * 2.546, 2.032, v + hand * 0.553], [s * 2.546, 2.457, v + hand * 0.553], [s, 0, 0], 0.032)
  if (hand === s) legend(r.g.g, label.warning, [s * 2.535, 1.714, v], 0.808, 0.202, 0, [0, 0, -s])
  else {
    r.box(iron, 2.494 * s, 1.691, v, 0.044, 0.263, 0.639, 0.041)
    for (let j = -2; j <= 2; j++)
      r.box(steel, 2.522 * s, 1.688 + j * 0.041, v, 0.029, 0.018, 0.538, 0.006)
  }
}

/** Both sliding leaves on one hand share an actuator and a transform.
 * The hardware is handed in world space by the pose, even on the tail. */
export function doors(g: Works, ice: boolean, hand: number, near: boolean) {
  const l = ice ? polar : range
  const r = new Rig(g, 'carrier', {
    site: ice ? 'frost' : 'range',
    detail: near ? 'near' : 'road',
    paint: l.cream,
  })
  for (const t of signs) leaf(r, 1, threshold * t, hand, l)
}

function passage(r: Rig, s: number, z: number, l: Livery) {
  // Trim all overlapping shells, including the cab shoulder. The opposite
  // doors stay locked. The full-width vehicle floor is above the bogies.
  const a = s > 0 ? -1.976 : -2.801,
    b = s > 0 ? 2.801 : 1.976
  cut(r.g, [a, 1.146, z - 1.146], [b, 3.887, z + 1.146])
  r.box(steel, s * 0.216, 1.174, z, 4.592, 0.154, 2.356, 0.018)
  r.box(graphite, s * 0.219, 3.875, z, 4.631, 0.154, 2.387, 0.018)
  r.box(iron, -1.936 * s, 2.51, z, 0.188, 2.746, 2.399, 0.067)
  for (const t of signs) {
    const v = z + 1.153 * t
    r.box(iron, s * 0.237, 2.508, v, 4.57, 2.797, 0.138, 0.033)
    r.box(gasket, 2.393 * s, 2.533, v, 0.114, 2.762, 0.203, 0.042)
    if (!r.near) continue
    r.box(l.paint, s * 0.11, 2.518, z + t * 1.018, 3.712, 2.413, 0.167, 0.073)
    r.box(steel, s * 0.206, 1.491, z + t * 0.919, 3.544, 0.183, 0.111, 0.024)
    r.box(l.line, s * 0.105, 2.254, z + t * 0.906, 3.651, 0.128, 0.108, 0.021)
    r.hose(
      alloy,
      [
        [s * 1.718, 1.252, z + t * 0.787],
        [s * 1.718, 2.763, z + t * 0.787],
        [s * 1.689, 2.859, z + t * 0.787],
        [s * 1.596, 2.907, z + t * 0.787],
        [-1.341 * s, 2.907, z + t * 0.787],
        [-1.503 * s, 2.941, z + t * 0.787],
        [-1.548 * s, 3.087, z + t * 0.787],
        [-1.548 * s, 3.864, z + t * 0.787],
      ],
      0.041,
      13,
    )
    r.pipe(brass, [1.718 * s, 1.271, z + t * 0.787], [1.718 * s, 1.446, z + t * 0.787], 0.07, 16)
    for (const k of [-1, 1]) {
      const x = s * (0.144 + 1.055 * k)
      r.box(iron, x, 2.61, z + t * 0.911, 0.972, 1.92, 0.099, 0.036)
      r.box(l.cream, x, 2.714, z + t * 0.862, 0.91, 1.661, 0.078, 0.029)
    }
    r.strip([-1.614 * s, 3.777, z + 0.47 * t], [2.256 * s, 3.777, z + 0.47 * t], [0, -1, 0], 0.129)
    r.strip([-1.336 * s, 1.267, z + 0.832 * t], [2.341 * s, 1.267, z + 0.832 * t], up, 0.067, scan)
  }
  if (!r.near) return
  for (const t of signs) {
    const v = z + t * 0.452
    r.box(l.paint, -1.786 * s, 2.471, v, 0.149, 2.509, 0.876, 0.079)
    r.box(gasket, -1.689 * s, 2.633, v, 0.092, 1.337, 0.641, 0.088)
    r.cheek(
      l.glass,
      s,
      -1.631 * s,
      [
        [v - 0.263, 2.043],
        [v - 0.263, 3.22],
        [v + 0.261, 3.22],
        [v + 0.261, 2.043],
      ],
      0.043,
      0.013,
      glass,
      0.084,
    )
    r.pipe(alloy, [-1.577 * s, 1.934, v - 0.248], [-1.577 * s, 1.934, v + 0.248], 0.03, 10)
    for (const k of signs)
      r.pipe(iron, [-1.728 * s, 1.934, v + k * 0.216], [-1.566 * s, 1.934, v + k * 0.216], 0.041, 10)
  }
  r.box(iron, -1.627 * s, 3.515, z, 0.218, 0.419, 1.528, 0.056)
  legend(r.g.g, label.warning, [-1.468 * s, 3.516, z], 1.257, 0.296, 0.32, [0, 0, -s])
  r.g.roof(tile.grating, 0.749 * s, 1.259, z, 1.85, 1.335, 0x929b9d)
  r.g.lamp([0.839 * s, 3.447, z], 0xffedc3, 3.791, -0.77)
}

function vestibule(r: Rig, s: number, z: number, l: Livery, board: boolean) {
  if (board) passage(r, s, z, l)
  else {
    r.box(gasket, s * 2.364, 2.57, z, 0.121, 2.858, 2.523, 0.091)
    for (const h of signs) leaf(r, s, z, h, l)
  }
  r.box(alloy, s * 2.517, 1.188, z, 0.43, 0.132, 2.585, 0.038)
  r.box(l.line, s * 2.524, 3.943, z, 0.276, 0.121, 2.287, 0.024)
  if (board) {
    r.box(iron, s * 2.472, 4.039, z, 0.307, 0.114, 4.613, 0.022)
    r.box(alloy, s * 2.628, 4.027, z, 0.073, 0.081, 4.439, 0.014)
    for (const t of signs) {
      r.box(steel, s * 2.394, 3.981, z + t * 2.24, 0.461, 0.248, 0.134, 0.023)
      if (r.near) r.screw([s * 2.639, 3.973, z + t * 2.24], [s, 0, 0], 0.029)
    }
  }
  if (!r.near) return
  for (const t of signs) {
    r.pipe(chrome, [s * 2.422, 1.069, z + 1.138 * t], [s * 2.697, 1.069, z + 1.138 * t], 0.032, 9)
    r.box(iron, s * 2.659, 1.041, z + 0.565 * t, 0.121, 0.092, 1.173, 0.022)
  }
}

/** Split reflective glazing under a continuous eave. Exposed gasket,
 * structural mullion, sill and anti-drip rail stay on separate planes. */
function saloon(r: Rig, s: number, l: Livery) {
  const panel = (x: number, y: number, z: number, w: number, h: number, d: number, m: number) => {
    r.box(m, x * s, y, z, w, h, d, 0.03)
  }
  panel(2.379, 2.93, 0, 0.102, 1.988, 11.749, gasket)
  panel(2.457, 1.889, 0, 0.203, 0.173, 11.794, l.line)
  panel(2.439, 3.941, 0, 0.211, 0.127, 11.842, iron)
  for (let i = -3; i <= 3; i++) {
    const z = i * 1.649
    const pane: XY[] = [
      [z - 0.779, 2.294],
      [z - 0.779, 3.549],
      [z - 0.647, 3.759],
      [z + 0.728, 3.759],
      [z + 0.771, 3.626],
      [z + 0.771, 2.179],
      [z - 0.601, 2.179],
    ]
    if (r.near) r.cheek(l.glass, s, s * 2.474, pane, 0.076, 0.019, saloonGlass, 0.085)
    else
      r.skin(
        l.glass,
        pane.map(([u, y]): V => [2.474 * s, y, u]),
        [s, 0, 0],
        saloonGlass,
      )
    if (!r.near) continue
    panel(2.467, 2.877, z - 0.837, 0.184, 1.92, 0.086, steel)
    panel(2.526, 3.747, z, 0.123, 0.048, 1.589, alloy)
    panel(2.553, 2.035, z, 0.279, 0.061, 1.619, iron)
    if (i === 1 || i === -2)
      r.strip([2.573 * s, 3.863, z - 0.627], [2.573 * s, 3.863, z + 0.647], [s, 0, 0], 0.024, scan)
    const y0 = r.frost ? 1.102 : 0.923
    r.cheek(
      i === 0 ? l.line : l.paint,
      s,
      2.505 * s,
      [
        [z - 0.798, 1.742],
        [z - 0.798, y0 + 0.111],
        [z - 0.712, y0],
        [z + 0.78, y0],
        [z + 0.78, 1.57],
        [z + 0.548, 1.742],
      ],
      0.153,
      0.026,
      metal,
      0.058,
    )
    for (const t of signs) r.screw([s * 2.508, 1.305, z + 0.611 * t], [s, 0, 0], 0.026)
    if (i % 3 === 0)
      for (let k = 0; k < 6; k++) panel(2.524, 1.177 + k * 0.077, z, 0.059, 0.03, 0.741, graphite)
  }
}

function cockpit(r: Rig, l: Livery, tail: boolean) {
  const rise = r.frost ? 1.85 : 1.47
  r.pod(
    l.paint,
    [
      [7.52, 0, 2.25, 2.243, 1.481],
      [8.561, 0, 2.34, 2.387, 1.717],
      [9.292, 0, 2.243, 2.323, 1.619],
      [10.892, 0, 1.912, 2.138, 1.163],
      [11.497, 0, 1.643, 1.963, 0.823],
      [11.618, 0, 1.624, 1.648, 0.636],
    ],
    0.48,
    metal,
  )
  // Bonded windscreen runs into a deep sill. Recess under the upper
  // hood is deliberately wider than the nose on both flanks.
  r.pod(
    l.glass,
    [
      [8.364, 0, 3.414, 2.324, 1.014],
      [8.891, 0, 3.338, 2.419, 1.021],
      [9.69, 0, 3.253, 2.348, 0.911],
      [10.709, 0, 2.927, 2.207, 0.671],
      [11.39, 0, 2.574, 1.994, 0.379],
      [11.493, 0, 2.387, 1.838, 0.222],
    ],
    0.563,
    glass,
  )
  r.pod(
    l.cream,
    [
      [7.653, 0, 4.011, 2.222, 0.573],
      [8.476, 0, 4.137, 2.353, 0.463],
      [9.391, 0, 4.202, 2.245, 0.21],
      [9.71, 0, 4.154, 2.068, 0.063],
    ],
    0.449,
  )
  r.pod(
    iron,
    [
      [10.883, 0, 1.309, 2.234, 0.634],
      [11.372, 0, 1.216, 2.123, 0.571],
      [11.662, 0, 1.022, 1.872, 0.432],
    ],
    0.36,
    carbon,
  )
  r.shield(
    l.line,
    1,
    11.683,
    [
      [-1.374, 1.811],
      [-1.191, 1.502],
      [1.163, 1.502],
      [1.374, 1.811],
    ],
    0.163,
    0.028,
    metal,
    0.058,
  )
  for (const s of signs) {
    r.cheek(
      l.cream,
      s,
      s * 2.479,
      [
        [8.549, 1.896],
        [8.549, 3.909],
        [8.983, 3.67],
        [9.527, 2.476],
        [10.585, 2.037],
        [10.727, 1.52],
        [9.321, 1.512],
      ],
      0.421,
      0.039,
      metal,
      0.142,
    )
    r.cheek(
      l.line,
      s,
      s * 2.491,
      [
        [8.42, 0.783],
        [8.526, 1.003],
        [10.289, 1.105],
        [10.792, 1.049],
        [10.396, 0.903],
        [9.311, 0.752],
      ],
      0.387,
      0.014,
      metal,
    )
    const x = s * 1.413
    r.box(gasket, x, rise, 11.493, 0.897, 0.326, 0.367, 0.087)
    r.strip(
      [x - 0.34, rise + 0.037, 11.694],
      [x + 0.34, rise + 0.037, 11.694],
      fore,
      0.091,
      tail ? brake : diode,
    )
    r.g.lamp([x, rise + 0.039, 11.739], tail ? 0xea4f32 : 0xdceefd, tail ? 0.89 : 1.18)
    r.g.lamp([s * 2.54, 3.929, 7.299], l.line, 0.714)
    if (!r.near) continue
    r.strip(
      [x - 0.15, rise - 0.089, 11.694],
      [x + 0.15, rise - 0.089, 11.694],
      fore,
      0.042,
      tail ? brake : diode,
    )
    r.socket(steel, [s * 1.09, 0.868, 11.647], fore, 0.204, 0.069)
    // Paired wipers park low, following the two facets of the windscreen.
    const pivot: V = [s * 0.394, 2.377, 11.577]
    const hinge: V = [s * 1.019, 2.991, 11.427]
    r.socket(iron, [s * 0.394, 2.377, 11.457], fore, 0.098, 0.117)
    r.beam(steel, pivot, hinge, 0.048, 0.062)
    r.beam(gasket, [s * 0.563, 2.995, 11.432], [s * 1.459, 2.938, 11.432], 0.056, 0.046)
    r.socket(l.paint, [s * 2.467, 2.095, 8.989], [s, 0, 0], 0.187, 0.026)
    r.box(l.paint, s * 2.407, 1.148, 9.64, 0.283, 0.677, 1.694, 0.051)
    for (let i = 0; i < 6; i++)
      r.box(iron, s * 2.563, 1.073 + 0.059 * i, 9.64, 0.049, 0.028, 1.093, 0.014)
  }
  r.hose(
    iron,
    [
      [0, 2.274, 11.528],
      [0, 2.619, 11.528],
      [0, 2.982, 11.408],
      [0, 3.626, 10.721],
      [0, 4.177, 9.697],
    ],
    0.063,
    r.near ? 13 : 6,
  )
  if (r.near) {
    const code = r.frost ? 'F2' : 'R1'
    r.box(graphite, 0, 1.671, 11.713, 0.894, 0.279, 0.091, 0.043)
    letters(r.g, code, [0, 1.666, 11.789], [1, 0, 0], [0, -1, 0], 0.171, ivory)
    for (const s of signs) {
      r.screw([s * 0.354, 1.673, 11.768], fore, 0.022)
      r.pipe(alloy, [s * 0.661, 1.671, 11.703], [s * 0.97, 1.671, 11.703], 0.034, 10)
    }
    for (let i = -3; i <= 3; i++) r.box(steel, i * 0.176, 1.021, 11.657, 0.064, 0.596, 0.11, 0.013)
  }
}

function roof(r: Rig, l: Livery) {
  // Removable roof cassette, louvers, paired crossover conduits and
  // recessed service blocks between the two HVAC housings.
  for (const s of signs) {
    const z = 5.189 * s
    r.pod(
      l.cream,
      [
        [z - 2.326, 0, 4.225, 1.467, 0.292],
        [z - 1.917, 0, 4.347, 1.722, 0.381],
        [z + 1.913, 0, 4.347, 1.722, 0.381],
        [z + 2.31, 0, 4.22, 1.486, 0.288],
      ],
      0.37,
      metal,
    )
    r.box(iron, 0, 4.706, z, 2.996, 0.114, 3.737, 0.051)
    if (!r.near) {
      r.g.roof(tile.vent, 0, 4.772, z, 2.721, 3.49, 0xa1aeaa)
      continue
    }
    for (let i = -10; i <= 10; i++) r.box(steel, 0, 4.801, z + i * 0.162, 2.862, 0.084, 0.079, 0.02)
    for (const t of signs) {
      const x = t * 1.586
      r.pipe(alloy, [x, 4.113, z - 1.913], [x, 4.113, z + 1.913], 0.073, 12)
      r.hose(
        iron,
        [
          [x, 4.205, s * 3.652],
          [x, 4.393, s * 2.839],
          [x, 4.61, s * 2.477],
          [x, 4.641, s * 2.122],
          [x, 4.641, 0],
        ],
        0.103,
        13,
      )
      r.pipe(brass, [x, 4.64, s * 1.647], [x, 4.64, s * 1.718], 0.142, 12)
    }
    r.cover(
      l.paint,
      4.548,
      [
        [-0.943, z * 0.432],
        [0.943, z * 0.432],
        [1.297, z * 0.364],
        [1.297, z * 0.017],
        [-1.297, z * 0.017],
        [-1.297, z * 0.367],
      ],
      0.339,
      0.039,
      metal,
      0.193,
    )
    for (const t of signs) r.screw([t * 1.057, 4.551, s * 0.412], up, 0.048)
  }
}

export function carriage(g: Works, ice: boolean, type: Body, near: boolean) {
  const cab = type !== 'saloon',
    l = ice ? polar : range
  const r = new Rig(g, 'carrier', {
    site: ice ? 'frost' : 'range',
    detail: near ? 'near' : 'road',
    paint: l.cream,
  })
  const front = cab ? 8.372 : 11.214
  r.pod(
    l.cream,
    [
      [-11.314, 0, 2.635, 2.138, 1.517],
      [-11.017, 0, 2.623, 2.381, 1.791],
      [front - 0.597, 0, 2.623, 2.381, 1.791],
      [front, 0, 2.653, 2.225, 1.68],
    ],
    ice ? 0.425 : 0.283,
  )
  r.box(iron, 0, 0.937, 0, 4.761, 0.372, 18.73, 0.121)
  for (const s of signs) {
    drive(r, s, 6.051)
    drive(r, s, -6.051)
    saloon(r, s, l)
    r.box(l.paint, 2.342 * s, 1.315, -9.701, 0.277, 0.687, 2.512, 0.067)
    if (!cab) r.box(l.paint, 2.342 * s, 1.315, 9.701, 0.277, 0.687, 2.512, 0.067)
    r.box(l.paint, s * 2.09, 4.189, cab ? -1.319 : 0, 0.582, 0.389, cab ? 18.941 : 21.943, 0.079)
    if (!near) continue
    for (const q of cab ? [-1] : signs) {
      const v = 9.712 * q
      r.cheek(
        l.paint,
        s,
        2.429 * s,
        [
          [v - 1.096, 1.739],
          [v - 1.096, 3.633],
          [v + 0.877, 3.633],
          [v + 1.096, 3.39],
          [v + 1.096, 1.739],
        ],
        0.177,
        0.024,
        metal,
        0.076,
      )
      legend(g.g, label.transit, [2.46 * s, 2.664, v], 1.637, 0.391, 0.23, [0, 0, -s])
      r.strip([2.436 * s, 3.521, v - 0.838], [2.436 * s, 3.521, v + 0.838], [s, 0, 0], 0.041)
    }
  }
  for (const q of cab ? [-1] : signs) {
    r.box(iron, 0, 2.488, 11.352 * q, 3.202, 3.349, 0.247, 0.161)
    r.box(graphite, 0, 2.469, 11.597 * q, 2.376, 3.137, 0.282, 0.107)
    r.pipe(steel, [0, 0.537, q * 9.243], [0, 0.537, q * 11.798], 0.256, 14)
    if (near)
      for (let j = 0; j < 4; j++)
        r.box(steel, 0, 2.451, (11.462 + j * 0.083) * q, 2.667, 3.174, 0.042, 0.018)
  }
  roof(r, l)
  if (cab) cockpit(r, l, type === 'tail')
  const side = type === 'tail' || type === 'reverse' ? -1 : 1
  for (const z of [-threshold, threshold]) {
    vestibule(r, -side, z, l, false)
    vestibule(r, side, z, l, true)
  }
}
