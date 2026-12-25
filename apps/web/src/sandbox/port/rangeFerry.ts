import { add, type V, tau } from '../vessel/geometry'
import {
  type Works,
  up,
  coat,
  steel,
  aluminium,
  blue,
  cream,
  carbon,
  night,
  oxide,
  tile,
  safety,
} from './kit'
import { arc, armour, dawn, zinc, course, strip } from './fabrication'

// The east pad services a winged crew ferry in the upper cradle. The
// ceramic underside faces the flight line. This shares the handling rig and
// swept-volume reservation with the separate cargo lifter on the west pad.
const centre: V = [0, 0, 0]
const pearl = 0xb5b4a5

// The heatshield is a clipped loft. Register each upper access panel to
// its yz-plane breaklines rather than floating a box across two stations.
function elevons(g: Works, s: number) {
  const stations = [
    [15, 1.196, 150.698, 195.564],
    [24, 2.897, 149.793, 187.453],
    [35, 4.754, 148.099, 163.937],
    [46, 5.671, 146.76, 153.7],
    [54, 3.206, 146.767, 151.967],
  ]
  const normal: V = [-1, 0, 0]
  for (let k = 1; k < stations.length; k++) {
    const [z, x, heel, tip] = stations[k - 1]
    const [zz, xx, base, top] = stations[k]
    const at = (span: number, u: number, d = 0.077): V => [
      x + (xx - x) * span - d,
      heel + (base - heel) * span + ((tip - heel) * (1 - span) + (top - base) * span) * u,
      (z + (zz - z) * span) * s,
    ]
    const field = (id: number, left: number, right: number, a: number, b: number, colour: number) => {
      g.sheet(id, colour, [at(left, b), at(right, b), at(right, a), at(left, a)], normal)
    }
    const tongue = k === 1 ? 0.13 : k === 2 ? 0.224 : k === 3 ? 0.352 : 0.393
    const next = k === 1 ? 0.224 : k === 2 ? 0.352 : 0.393
    g.sheet(
      tile.armour,
      k === 2 ? 0x96999a : 0xc8c8c1,
      [at(0.008, tongue), at(0.99, next), at(0.99, 0.015), at(0.008, 0.015)],
      normal,
    )
    g.beam(carbon, at(0, tongue), at(1, next), 0.174, 0.221)
    g.beam(steel, at(0.012, tongue, -0.014), at(0.012, 0.962, -0.014), 0.187, 0.213)
    g.beam(zinc, at(0.98, 0.958), at(0.02, 0.958), 0.21, 0.373)
    // Reinforced strips on the leading edge and a staggered hinge drive
    // over the flaperon, whose axis follows the swept trailing seam.
    field(0, 0.013, 0.988, 0.886, 0.955, k === 3 ? oxide : k === 1 ? pearl : 0x8e9089)
    if (k <= 3) {
      const span = k === 1 ? 0.697 : 0.331
      const hinge = tongue + (next - tongue) * span
      const near = at(span, hinge - 0.084, 0.19),
        far = at(span, hinge + (k === 3 ? 0.29 : 0.114), 0.19)
      g.pipe(steel, near, far, 0.368, 10)
      g.pipe(aluminium, far, at(span, hinge + (k === 3 ? 0.358 : 0.181), 0.19), 0.199, 8)
      g.beam(armour, at(span - 0.061, hinge, 0.232), at(span + 0.075, hinge, 0.232), 0.627, 0.924)
      for (let m = 0; m < 2; m++)
        g.pipe(
          carbon,
          at(span - 0.074 + m * 0.143, hinge, 0.241),
          at(span - 0.074 + m * 0.143, hinge + 0.156, 0.241),
          0.093,
          6,
        )
      field(
        k === 1 ? tile.cladding : tile.metal,
        0.117,
        0.916,
        0.461,
        0.827,
        k === 1 ? 0xb2b0a5 : 0xded8ce,
      )
      if (k === 2 && s === 1)
        g.sheet(
          tile.number,
          0xd3d0c5,
          [
            at(0.31, 0.798, 0.121),
            at(0.741, 0.798, 0.121),
            at(0.741, 0.533, 0.121),
            at(0.31, 0.533, 0.121),
          ],
          normal,
        )
    }
  }
}

// Separate pressure panes in a tapered thermal collar. The armoured
// shutters slide on rails outside the cabin, forward of the hatch loop.
function cabin(g: Works, s: number) {
  const face = (y: number, z: number, d = 0.083): V => [
    (y < 210
      ? -12.349 + ((y - 198) * 0.788) / 12
      : y < 217
        ? -11.561 + ((y - 210) * 2.011) / 7
        : -9.55 + ((y - 217) * 1.94) / 4) - d,
    y,
    z * s,
  ]
  const pane = (corners: V[], pat: number, col: number) => {
    g.sheet(pat, col, corners, [-1, 0, 0])
    corners.forEach((pt, j) =>
      g.beam(j === 0 ? aluminium : steel, pt, corners[(j + 1) % 4], 0.167, 0.213),
    )
  }
  pane(
    [face(216.65, 0.476), face(215, 5.411), face(210.73, 5.694), face(210.52, 0.59)],
    tile.glazing,
    0xb2c8cc,
  )
  pane(
    [face(209.698, 0.62), face(209.439, 5.781), face(204.01, 5.858), face(203.633, 0.781)],
    tile.windows,
    0xdbe0dc,
  )
  pane(
    [face(202.3, 0.614), face(202.387, 5.878), face(199.384, 6.047), face(199.134, 0.697)],
    tile.armour,
    0x919997,
  )
  for (const z of [0.353, 6.212]) {
    g.beam(armour, face(198.374, z), face(210, z - 0.101), 0.244, 0.301)
    g.beam(cream, face(210, z - 0.101), face(217, z * 0.87), 0.244, 0.31)
  }
  g.beam(zinc, face(217, 0.339), face(220.536, 0.31), 0.228, 0.291)
  g.beam(zinc, face(217, 5.261), face(220.536, 3.39), 0.253, 0.202)
  g.beam(steel, face(210.128, 0.467), face(210.132, 6.15), 0.367, 0.312)
  g.beam(cream, face(203.11, 1.032), face(203.23, 5.134), 0.211, 0.213)
  for (let j = 0; j < 3; j++) {
    const y = 217.741 + j * 0.893
    g.pipe(carbon, face(y, 2.141, 0.02), face(y, 2.141, 0.282), 0.328, 10)
    g.pipe(armour, face(y, 2.141, 0.284), face(y, 2.141, 0.318), 0.215, 10)
  }
}

function ferry(g: Works) {
  course(
    g,
    pearl,
    centre,
    [142, 12.417, 15.723, 4, -1],
    [149, 13.1, 16.52, 5.8, -0.44],
    [163, 12.614, 16.371, 4.316, -0.44],
    [196, 11.231, 12.47, 4.631, 1.1],
    [212, 10.832, 11.402, 4.937, 1.71],
    [224, 7.561, 8.153, 3.876, 3.241],
    [235, 3.616, 4.613, 2.012, 5.031],
    [239, 1.73, 2.764, 1.346, 5.06],
    [240.14, 0.946, 0.83, 0.53, 5.349],
  )
  course(
    g,
    steel,
    centre,
    [143, 1.864, 12.412, 1.462, 11.524],
    [163, 1.864, 13.272, 1.431, 11.33],
    [198, 1.391, 10.913, 1.138, 11.67],
    [214, 1.251, 9.317, 1.083, 11.34],
    [231, 0.923, 5.441, 0.761, 9.13],
    [239, 0.624, 2.741, 0.473, 6.643],
    [241, 0.91, 1.166, 0.473, 5.342],
  )
  // A swept visor recessed between two independent head fairings.
  course(
    g,
    night,
    centre,
    [198, 2.631, 8.113, 1.641, -9.718],
    [210, 2.381, 8.112, 1.974, -9.18],
    [217, 1.417, 6.931, 1.115, -8.133],
    [221, 0.837, 4.116, 0.713, -6.773],
  )
  for (const s of [-1, 1]) {
    const v: V = [0, 0, 15 * s]
    const wing = (paint: number, d: number) => {
      g.g.loft(
        coat(paint),
        [
          [0, 2.917, 25.114, 2.681, d, 22.131],
          [9, 2.126, 20.712, 1.882, d + 0.91, 17.623],
          [20, 1.474, 9.343, 1.424, d + 2.115, 5.018],
          [31, 0.853, 4.281, 0.811, d + 2.411, -0.77],
          [39, 0.789, 3.286, 0.686, d - 0.118, -1.633],
        ],
        [v[0], 151, v[2]],
        [
          [0, 0, s],
          [1, 0, 0],
          [0, 1, 0],
        ],
      )
    }
    wing(carbon, 4.87)
    wing(pearl, 4.113)
    g.beam(steel, [1.811, 147.74, 53.12 * s], [-6.734, 158.93, 61.761 * s], 1.638, 3.11)
    g.beam(oxide, [2.147, 150.13, 53.72 * s], [-5.233, 157.913, 61.76 * s], 0.719, 1.662)
    g.lamp([-6.34, 158.411, s * 61.319], s === 1 ? dawn : arc, 3.216, 1)
    elevons(g, s)
    cabin(g, s)
    g.beam(steel, [12.738, 211, 7.916 * s], [12.827, 148, 10.621 * s], 0.713, 1.18)
    g.beam(oxide, [12.917, 191, 7.917 * s], [12.952, 163, 9.323 * s], 0.268, 0.524)
    for (let j = 0; j < 6; j++) {
      const y = 153 + 8 * j
      g.box(armour, [13.331 - 0.039 * j, y, 7.331 * s], [0.394, 0.217, 6.981])
      const x = y < 163 ? -13.054 + (y - 163) * 0.035 : -13.054 + (y - 163) * 0.0885
      const p = (z: number, t: number): V => [
        x + (t - y) * (y < 163 ? 0.035 : 0.0885) - 0.171,
        t,
        z * s,
      ]
      g.sheet(
        j === 4 ? tile.equipment : j % 2 ? tile.armour : tile.cladding,
        j === 1 || j === 4 ? 0xaaa79e : 0xd8d9d2,
        [p(4.886, y + 3.431), p(7.741, y + 3.431), p(7.741, y - 3.424), p(4.886, y - 3.424)],
        [-1, 0, 0],
      )
      if (j < 5)
        g.beam(j === 3 && s > 0 ? oxide : zinc, p(4.327, y - 3.966), p(4.327, y + 3.912), 0.36, 0.263)
      if (j === 1 || j === 3) {
        g.pipe(steel, p(4.364, y), p(5.019, y), 0.37, 10)
        g.pipe(zinc, p(5.023, y), p(5.241, y), 0.19, 8)
      }
    }
    const spindle: V = [-7.61, 141, 11.381 * s]
    g.g.turn(
      coat(blue),
      spindle,
      [
        [-1, 3.41],
        [2.43, 3.713],
        [14, 3.148],
        [17, 2.981],
        [36, 1.161],
        [39, 0],
      ],
      24,
      up,
    )
    g.g.band(coat(armour), spindle, 4.71, 6.53, 3.761, 3.116, 0.113, 24, up)
    g.g.band(coat(oxide), spindle, 15.818, 17.071, 3.259, 2.975, 0.051, 24, up)
  }
  // Split tail around a shallow service dorsal and a pressurised hatch.
  course(
    g,
    blue,
    centre,
    [143, 9.443, 2.331, 0.971, -19],
    [157, 7.338, 1.971, 0.89, -17.311],
    [181, 1.557, 0.931, 0.67, -12.051],
  )
  g.beam(oxide, [-26.841, 143.917, 0], [-23.37, 159.188, 0], 1.779, 3.241)
  g.beam(steel, [-23.517, 159.12, 0], [-12.673, 180.116, 0], 1.217, 2.381)
  g.face(tile.company, -13.142, 188.841, 0, 8.817, 4.771, -1)
  g.box(blue, [-11.747, 188.743, 0], [2.682, 5.452, 9.23], 0.312)
  // Circular port for the transfer sleeve just above the aft cargo doors.
  g.g.band(coat(steel), [0, 194.53, 0], -13.54, -10.17, 3.262, 2.892, 0.132, 32)
  g.g.band(coat(aluminium), [0, 194.53, 0], -13.68, -13.46, 3.171, 2.844, 0.094, 32)
  g.g.band(coat(blue), [0, 194.53, 0], -13.02, -12.817, 2.951, 0, 0.021, 32)
  g.face(tile.door, -13.143, 194.53, 0, 3.126, 4.126, -1)
  for (let j = 0; j < 12; j++) {
    const a = (j * tau) / 12
    g.box(
      j === 6 || j === 0 ? safety : armour,
      [-13.73, 194.53 + 3.038 * Math.cos(a), 3.038 * Math.sin(a)],
      [0.517, 0.308, 0.332],
    )
  }
  g.g.band(coat(armour), [0, 193.118, 0], 12.5, 13.74, 4.221, 3.718, 0.221, 28)
  g.g.band(coat(blue), [0, 193.118, 0], 12.47, 13.471, 3.738, 0, 0.291, 28)
}

export function passengerStack(g: Works) {
  g.g.turn(
    coat(steel),
    centre,
    [
      [6, 0],
      [6, 22.457],
      [12, 22.439],
      [29, 20.314],
      [59, 19.734],
      [114, 19.731],
      [125, 18.414],
      [139, 18.414],
      [143, 17.25],
      [143, 0],
    ],
    40,
    up,
  )
  g.g.turn(
    coat(0x967356),
    centre,
    [
      [33, 20.337],
      [58, 19.92],
      [112, 19.928],
    ],
    40,
    up,
  )
  g.g.turn(
    coat(carbon),
    centre,
    [
      [85, 20.183],
      [95, 20.141],
    ],
    40,
    up,
  )
  const at = (i: number, r: number, y: number): V => [
    Math.cos((i * tau) / 24) * r,
    y,
    Math.sin((i * tau) / 24) * r,
  ]
  for (let i = 0; i < 24; i++) {
    const r = i % 4 === 1 ? 1.239 : 0.367
    g.beam(i % 4 === 1 ? aluminium : armour, at(i, 22.73, 9), at(i, 20.341, 34), 0.441, 2.531)
    g.beam(i % 4 === 1 ? zinc : steel, at(i, 20.227, 34), at(i, 20.118, 113), r, 0.488)
    if (i % 2 === 1) {
      const p = at(i, 16.422, 0)
      g.g.turn(
        coat(carbon),
        p,
        [
          [6.041, 1.279],
          [2.337, 2.772],
          [0, 3.373],
          [0, 3.737],
          [2.613, 3.182],
          [7.234, 1.637],
        ],
        17,
        up,
      )
      g.g.band(coat(zinc), p, 0.21, 0.81, 3.761, 3.219, 0, 17, up)
    }
    if (i % 3 === 0) {
      g.beam(blue, at(i, 20.192, 117), at(i, 18.52, 137), 1.177, 3.641)
      for (let j = 0; j < 3; j++) {
        const p = at(i, 20.247, 36 + j * 33.1)
        g.g.turn(
          coat(steel),
          p,
          [
            [-0.591, 0.933],
            [0.727, 0.933],
          ],
          10,
          up,
        )
        g.pipe(steel, p, add(p, [0, 32.94, 0]), 0.493, 7)
      }
    }
    strip(
      g,
      i % 3 === 0 ? tile.checker : tile.equipment,
      at(i, 20.39, 90),
      at(i + 1, 20.39, 90),
      7.841,
      at(i + 0.5, 1, 0),
    )
  }
  for (const y of [7, 14, 30, 34, 62, 84, 96, 108, 115, 124, 138, 141]) {
    const r = y <= 14 ? 22.73 : y > 120 ? 18.73 : 20.611
    g.g.band(
      coat(y === 108 ? oxide : y === 62 ? safety : zinc),
      centre,
      y,
      y + (y === 108 ? 3.361 : 0.737),
      r,
      r - 1.327,
      0.096,
      40,
      up,
    )
  }
  for (const s of [-1, 1]) {
    const a: V = [0, 0, 31.417 * s]
    for (const t of [-1, 1]) {
      g.beam(steel, [t * 4.77, 25, 18 * s], [t * 3.361, 18, 32 * s], 2.471, 2.391)
      g.beam(zinc, [t * 3.471, 79, 19 * s], [t * 2.31, 74, 32 * s], 1.611, 2.313)
    }
    // Short external return packs. Their shields and segmented thermal
    // sleeves remain dark even under the surrounding white flood lamps.
    g.g.turn(
      coat(blue),
      a,
      [
        [0, 5.162],
        [4, 4.14],
        [9, 8.743],
        [17, 8.771],
        [56, 7.471],
        [79, 7.363],
        [86, 6.331],
        [92, 4.137],
        [97, 0],
      ],
      28,
      up,
    )
    g.g.turn(
      coat(zinc),
      a,
      [
        [32, 8.47],
        [54, 7.73],
      ],
      28,
      up,
    )
    for (const y of [12, 21, 32, 55, 69, 78]) {
      const r = y === 12 ? 9.1 : y < 35 ? 8.92 : 7.914
      g.g.band(coat(y === 21 ? oxide : steel), a, y, y + 0.963, r, r - 1.211, 0, 28, up)
    }
    g.box(steel, [0, 13, 40.517 * s], [2.93, 12.641, 9.524])
    g.box(oxide, [0, 15.411, 44.63 * s], [2.986, 5.238, 1.251])
    g.lamp([0, 20, 41.192 * s], dawn, 2.881)
    g.face(tile.number, 20.511 * s, 71.727, 0, 6.21, 6.32, s)
  }
  ferry(g)
}
