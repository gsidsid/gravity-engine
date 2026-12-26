// Art-directed four-wheel electric flight-line tender. X across the cab,
// Y up from the tyre contact plane, Z aft. Sections are measured in metres.
import { X, Y, Z, tau, unit, type Shell, type Axes, type Coating, type V } from '../vessel/geometry'
import { sides } from './engineering'

const rubber: Coating = [0x201f20, 0.78, 22],
  tread: Coating = [0x333132, 0.89, 22],
  basalt: Coating = [0x24292c, 0.43, 21],
  shell: Coating = [0xd8732c, 0.264, 24],
  ivory: Coating = [0xf1e8d4, 0.278, 24],
  steel: Coating = [0x646a6c, 0.334, 21],
  alloy: Coating = [0xb2b6b5, 0.274, 21],
  glass: Coating = [0x25323c, 0.078, 25],
  black: Coating = [0x090e0e, 0.29, 22],
  plate: Coating = [0xf4e8cc, 0.51, 23],
  led: Coating = [0xd7f4ff, 0.23, 7],
  amber: Coating = [0xfda331, 0.23, 7],
  ruby: Coating = [0xe32a13, 0.27, 6]
const right: Axes = [X, Y, Z],
  left: Axes = [[-1, 0, 0], Y, [0, 0, -1]]
const forward: Axes = [[0, 0, -1], Y, X]
const vertical: Axes = [Y, X, [0, 0, -1]]
const nose: V = [0, 0, -1]
const wheelbase = [-1.633, 1.666]
const height = 0.4555

// A filleted plan section is [level, half beam, forward, aft, corner].
// The changing rake of the windshield and shoulders is part of the
// section. Interpolate tangents on the round, break at a stamped seam.
type Station = [number, number, number, number, number]
function press(g: Shell, paint: Coating, rows: Station[], detail: boolean, cap = true) {
  const count = detail ? 8 : 2
  const rays: { x: number; z: number; s: number; t: number }[] = []
  for (let k = 0; k < 4; k++)
    for (let i = 0; i <= count; i++) {
      const phi = (k - 1 + i / count) * 0.25 * tau
      rays.push({
        x: Math.cos(phi),
        z: Math.sin(phi),
        s: k < 2 ? 1 : -1,
        t: k === 0 || k === 3 ? -1 : 1,
      })
    }
  const rings = rows.map(([y, w, fore, aft, c]) =>
    rays.map(({ x, z, s, t }): V => [s * (w - c) + c * x, y, (t < 0 ? fore + c : aft - c) + c * z]),
  )
  if (cap) {
    g.face(rings[0], paint, [0, -1, 0])
    g.face(rings[rings.length - 1], paint, Y)
  }
  for (let j = 1; j < rows.length; j++) {
    const lo = rings[j - 1],
      hi = rings[j]
    const normals = rays.map(({ x, z }, i): V => {
      const a = lo[i],
        b = hi[i]
      return unit([x * (b[1] - a[1]), x * (a[0] - b[0]) + z * (a[2] - b[2]), z * (b[1] - a[1])])
    })
    for (let i = 0; i < rays.length; i++) {
      const k = (i + 1) % rays.length
      g.face([lo[i], lo[k], hi[k], hi[i]], paint, normals[i], [
        normals[i],
        normals[k],
        normals[k],
        normals[i],
      ])
    }
  }
}

function runningGear(g: Shell, detail: boolean) {
  // The suspension and axle sit inboard of the arch. The arch lip and
  // mud shield follow the same hub centre as the wheel, with 63 mm travel.
  g.box(basalt, [0, 0.552, 0.06], [1.49, 0.36, 4.89], 0.075)
  for (const z of wheelbase) {
    if (detail) {
      g.pipe(steel, [-0.82, height, z], [0.82, height, z], 0.128, 12)
      g.box(rubber, [0, 0.337, z], [0.44, 0.29, 0.47], 0.067)
    }
    for (const s of sides) {
      const axle = s > 0 ? right : left
      const pivot: V = [s * 0.939, height, z]
      g.turn(
        rubber,
        pivot,
        detail
          ? [
              [-0.186, 0.213],
              [-0.19, 0.354],
              [-0.149, 0.423],
              [-0.131, 0.443],
              [0.131, 0.443],
              [0.16, 0.422],
              [0.195, 0.348],
              [0.194, 0.291],
              [0.179, 0.257],
              [0.147, 0.232],
              [0.147, 0.204],
            ]
          : [
              [-0.173, 0.201],
              [-0.169, 0.451],
              [0.156, 0.451],
              [0.19, 0.353],
              [0.167, 0.207],
            ],
        detail ? 48 : 16,
        axle,
      )
      g.turn(
        steel,
        pivot,
        [
          [0.144, 0.19],
          [0.158, 0.264],
          [0.181, 0.251],
          [0.191, 0.222],
          [0.114, 0.19],
          [0.127, 0],
        ],
        detail ? 32 : 12,
        axle,
      )
      g.turn(
        basalt,
        pivot,
        [
          [0.123, 0.17],
          [0.19, 0.146],
          [0.203, 0.115],
          [0.203, 0],
        ],
        detail ? 32 : 8,
        axle,
      )
      g.turn(
        basalt,
        pivot,
        [
          [-0.247, 0.514],
          [-0.213, 0.586],
          [0.174, 0.556],
          [0.236, 0.53],
          [0.241, 0.504],
          [0.191, 0.491],
          [-0.245, 0.493],
        ],
        detail ? 28 : 9,
        axle,
        -1.596,
        1.596,
      )
      if (detail) {
        // The shoulder lugs wrap round to the moulded sidewall. The
        // central tread is wider and crosses the left and right channels.
        for (let i = 0; i < 34; i++) {
          const a = ((i + 0.5) * tau) / 34,
            c = Math.cos(a),
            d = Math.sin(a)
          const axes: Axes = [X, [0, c, d], [0, -d, c]]
          g.box(tread, [s * 0.903, height + c * 0.446, z + d * 0.446], [0.166, 0.018, 0.05], 0, axes)
          const r = a + 0.045,
            cy = Math.cos(r),
            cz = Math.sin(r)
          g.box(tread, [s * 1.031, height + cy * 0.443, z + cz * 0.443], [0.073, 0.021, 0.042], 0, [
            X,
            [0, cy, cz],
            [0, -cz, cy],
          ])
        }
        g.turn(
          tread,
          pivot,
          [
            [0.186, 0.38],
            [0.19, 0.378],
            [0.192, 0.364],
          ],
          40,
          axle,
        )
        g.turn(
          rubber,
          pivot,
          [
            [0.192, 0.301],
            [0.197, 0.295],
            [0.192, 0.291],
          ],
          40,
          axle,
        )
        g.turn(
          tread,
          pivot,
          [
            [0.195, 0.349],
            [0.201, 0.342],
            [0.201, 0.333],
            [0.194, 0.328],
          ],
          32,
          axle,
        )
        g.turn(
          alloy,
          pivot,
          [
            [0.188, 0.241],
            [0.197, 0.232],
            [0.19, 0.218],
          ],
          24,
          axle,
        )
        g.turn(
          alloy,
          pivot,
          [
            [0.2, 0.085],
            [0.219, 0.072],
            [0.219, 0],
          ],
          12,
          axle,
        )
        g.turn(
          shell,
          pivot,
          [
            [0.224, 0.543],
            [0.244, 0.524],
            [0.245, 0.512],
            [0.222, 0.507],
          ],
          22,
          axle,
          -1.402,
          1.402,
        )
        for (let i = 0; i < 8; i++) {
          const a = (i * tau) / 8
          g.turn(
            alloy,
            [s * 0.939, height + Math.cos(a) * 0.119, z + Math.sin(a) * 0.119],
            [
              [0.18, 0.016],
              [0.21, 0.016],
              [0.214, 0.012],
              [0.214, 0],
            ],
            6,
            axle,
            0,
            tau,
            true,
          )
          const t = a + 0.33
          g.turn(
            black,
            [s * 0.939, height + Math.cos(t) * 0.18, z + Math.sin(t) * 0.18],
            [
              [0.154, 0.024],
              [0.162, 0],
            ],
            8,
            axle,
          )
        }
        // Rearward splash shield fastened to the lower arch terminal.
        g.box(rubber, [s * 0.965, 0.336, z + 0.545], [0.365, 0.404, 0.044])
        g.box(slate, [s * 0.97, 0.461, z + 0.571], [0.341, 0.057, 0.022])
        for (const edge of sides)
          g.pipe(
            alloy,
            [s * 0.97 + 0.129 * edge, 0.46, z + 0.582],
            [s * 0.97 + 0.129 * edge, 0.46, z + 0.59],
            0.015,
            6,
          )
        for (let k = -3; k <= 3; k++) {
          const angle = k * 0.428
          g.turn(
            steel,
            [s * 1.178, height + Math.cos(angle) * 0.522, z + Math.sin(angle) * 0.522],
            [
              [0.003, 0.011],
              [0.015, 0.011],
              [0.015, 0],
            ],
            6,
            axle,
          )
        }
        for (const dir of sides)
          g.beam(steel, [s * 0.687, 0.295, z + dir * 0.24], [s * 0.878, 0.447, z], 0.061)
      }
    }
  }
}

// Cab and visor are continuous, with a separate polymer reveal against
// each pane and metal pillars over the seals. The roof tapers aft.
function cab(g: Shell, detail: boolean) {
  press(
    g,
    shell,
    [
      [0.883, 0.935, -2.452, 0.438, 0.151],
      [1.054, 1.084, -2.574, 0.442, 0.213],
      [1.223, 1.079, -2.517, 0.439, 0.197],
      [1.328, 1.041, -2.379, 0.401, 0.216],
    ],
    detail,
  )
  press(
    g,
    black,
    [
      [1.307, 1.049, -2.429, 0.387, 0.218],
      [1.368, 1.033, -2.38, 0.39, 0.209],
    ],
    detail,
    false,
  )
  press(
    g,
    glass,
    [
      [1.354, 1.031, -2.39, 0.364, 0.198],
      [1.997, 0.97, -1.803, 0.326, 0.175],
      [2.09, 0.936, -1.695, 0.316, 0.182],
    ],
    detail,
  )
  press(
    g,
    rubber,
    [
      [2.046, 0.972, -1.778, 0.342, 0.189],
      [2.13, 0.947, -1.757, 0.352, 0.18],
    ],
    detail,
    false,
  )
  press(
    g,
    ivory,
    [
      [2.093, 1.002, -1.906, 0.386, 0.235],
      [2.146, 1.02, -1.932, 0.394, 0.209],
      [2.197, 0.971, -1.851, 0.366, 0.225],
      [2.232, 0.86, -1.664, 0.281, 0.183],
    ],
    detail,
  )
  g.box(basalt, [0, 2.253, -0.514], [1.449, 0.067, 0.248], 0.024)
  g.box(amber, [0, 2.332, -0.514], [1.19, 0.114, 0.174], 0.037)
  g.box(slate, [0, 2.393, -0.514], [1.224, 0.026, 0.203])
  for (const s of sides) {
    const x = s * 1.033
    // Framed doors extend over each sill step. Bead line follows the waist.
    g.box(black, [x, 0.849, -0.294], [0.085, 0.867, 1.324], 0.04)
    g.box(shell, [s * 1.07, 0.917, -0.288], [0.084, 0.754, 1.244], 0.026)
    g.box(ivory, [s * 1.111, 0.853, -0.28], [0.022, 0.094, 1.212])
    g.box(basalt, [s * 0.911, 0.477, -0.258], [0.462, 0.132, 1.378], 0.042)
    for (const z of [-1.791, -0.989, 0.259]) {
      const a: V = [s * 1.017, 1.316, z],
        b: V = [s * 0.956, 2.139, z + 0.036]
      g.beam(rubber, a, b, 0.093, 0.127)
      if (detail)
        g.beam(slate, [a[0] + s * 0.035, a[1], a[2]], [b[0] + s * 0.035, b[1], b[2]], 0.058, 0.061)
    }
    g.beam(steel, [s * 0.984, 1.329, -2.319], [s * 0.919, 2.13, -1.628], 0.075, 0.088)
    g.beam(basalt, [s * 1.041, 1.51, -1.603], [s * 1.227, 1.61, -1.896], 0.051, 0.047)
    g.box(slate, [s * 1.221, 1.698, -1.94], [0.181, 0.29, 0.136], 0.041)
    if (!detail) continue
    g.box(glass, [s * 1.222, 1.703, -1.869], [0.132, 0.228, 0.024], 0.009)
    g.box(amber, [s * 1.222, 1.651, -2.011], [0.139, 0.037, 0.023])
    g.box(steel, [s * 1.121, 0.457, -0.277], [0.174, 0.058, 1.27], 0.014)
    for (let i = 0; i < 9; i++)
      g.box(rubber, [s * 1.145, 0.49, -0.837 + i * 0.142], [0.118, 0.022, 0.096])
    g.box(black, [s * 1.137, 1.151, 0.086], [0.041, 0.137, 0.33], 0.008)
    g.box(alloy, [s * 1.175, 1.177, 0.086], [0.045, 0.041, 0.241], 0.013)
    for (const y of [1.162, 0.683]) g.box(steel, [s * 1.11, y, -0.865], [0.061, 0.116, 0.058], 0.013)
    // Pressed door skin with recessed sill, trailing rain rail, bright
    // waist crease and separate kick guard. Width is independent of arch.
    g.loft(
      shell,
      [
        [-0.853, 0.11, 0.02, 0.009, 1.013],
        [-0.692, 0.143, 0.031, 0.013, 1.037],
        [0.054, 0.143, 0.031, 0.013, 1.037],
        [0.274, 0.121, 0.021, 0.011, 1.038],
      ],
      [s * 1.095, 0, 0],
      [Z, Y, [-1, 0, 0]],
    )
    g.box(basalt, [s * 1.109, 0.593, -0.297], [0.042, 0.064, 1.154], 0.016)
    g.box(slate, [s * 1.113, 0.619, 0.074], [0.034, 0.182, 0.428], 0.014)
    for (let i = 0; i < 6; i++)
      g.box(steel, [s * 1.137, 0.646, 0.241 - i * 0.064], [0.029, 0.096, 0.026], 0.009)
    g.box(amber, [s * 1.109, 0.681, 0.39], [0.024, 0.047, 0.096])
    g.box(steel, [s * 1.039, 1.306, -0.791], [0.107, 0.081, 2.217], 0.013)
    g.box(alloy, [s * 1.099, 1.328, -0.793], [0.024, 0.028, 2.136], 0.007)
    g.beam(basalt, [s * 0.909, 2.064, -1.833], [s * 0.862, 2.09, 0.262], 0.046, 0.069)
    g.beam(slate, [s * 1.036, 1.318, -1.711], [s * 0.982, 2.093, -1.361], 0.052, 0.059)
    g.pipe(steel, [s * 1.028, 1.427, 0.368], [s * 1.054, 1.862, 0.368], 0.025, 8)
    g.pipe(steel, [s * 1.054, 1.862, 0.368], [s * 0.942, 1.918, 0.368], 0.025, 8)
    g.pipe(steel, [s * 1.028, 1.427, 0.368], [s * 0.924, 1.374, 0.368], 0.025, 8)
    for (let i = 0; i < 4; i++)
      g.box(steel, [s * 1.122, 0.676, -0.78 + i * 0.096], [0.028, 0.129, 0.048])
    g.pipe(basalt, [s * 0.77, 2.213, -0.07], [s * 0.772, 2.462, -0.034], 0.017, 7, 0.008)
    g.box(basalt, [s * 0.622, 2.342, -0.513], [0.089, 0.136, 0.209], 0.016)
    for (const x of [0.089, 0.287, 0.484]) g.box(steel, [x * s, 2.342, -0.513], [0.016, 0.147, 0.217])
    // Wiper motors are on the belt line. The blades rest on the glass.
    g.box(black, [s * 0.68, 1.38, -2.384], [0.146, 0.063, 0.071], 0.013)
    g.beam(basalt, [s * 0.686, 1.38, -2.415], [s * 0.401, 1.572, -2.221], 0.029)
    g.beam(rubber, [s * 0.095, 1.429, -2.354], [s * 0.717, 1.558, -2.23], 0.031, 0.04)
  }
  if (detail) {
    g.box(basalt, [0, 2.177, -1.864], [0.648, 0.119, 0.173], 0.03)
    for (let i = -3; i <= 3; i++) g.box(led, [i * 0.082, 2.175, -1.955], [0.061, 0.043, 0.012])
    g.turn(
      slate,
      [0.527, 2.222, -1.014],
      [
        [0, 0.102],
        [0.057, 0.09],
        [0.067, 0],
      ],
      12,
      vertical,
    )
  }
}
const slate: Coating = [0x394046, 0.338, 21]

// The LED projector masks sit behind a protective guard. The tow eye
// is outboard of the recessed radiator and behind the bumper's end.
function face(g: Shell, detail: boolean) {
  press(
    g,
    basalt,
    [
      [0.367, 0.846, -2.578, -2.211, 0.105],
      [0.492, 1.083, -2.686, -2.194, 0.221],
      [0.753, 1.09, -2.661, -2.177, 0.224],
      [0.951, 1.026, -2.569, -2.157, 0.196],
    ],
    detail,
  )
  g.box(black, [0, 0.998, -2.56], [1.058, 0.391, 0.123], 0.041)
  g.box(steel, [0, 0.403, -2.632], [1.41, 0.093, 0.173], 0.019)
  for (const s of sides) {
    const x = 0.737 * s
    g.box(basalt, [x, 1.121, -2.505], [0.514, 0.249, 0.178], 0.035)
    g.box(alloy, [x, 1.138, -2.581], [0.457, 0.164, 0.052], 0.018)
    g.box(black, [x, 1.132, -2.608], [0.431, 0.124, 0.027])
    g.box(led, [x, 1.168, -2.621], [0.388, 0.032, 0.012])
    g.box(basalt, [s * 0.908, 0.682, -2.591], [0.29, 0.223, 0.14], 0.022)
    g.box(black, [s * 0.908, 0.681, -2.657], [0.248, 0.14, 0.101], 0.031)
    g.box(amber, [s * 0.908, 0.684, -2.715], [0.163, 0.059, 0.018], 0.006)
    if (!detail) continue
    for (const j of sides) g.box(alloy, [s * 0.908 + j * 0.077, 0.687, -2.713], [0.014, 0.081, 0.025])
    for (let i = -1; i <= 1; i++) {
      g.turn(
        steel,
        [x + i * 0.106, 1.102, -2.605],
        [
          [0, 0.052],
          [0.034, 0.044],
          [0.034, 0],
        ],
        12,
        forward,
      )
      g.turn(
        led,
        [x + i * 0.106, 1.102, -2.639],
        [
          [0, 0.029],
          [0.011, 0.02],
          [0.011, 0],
        ],
        12,
        forward,
      )
    }
    g.beam(rubber, [s * 0.517, 1.017, -2.643], [s * 0.931, 1.017, -2.643], 0.036)
    g.box(amber, [s * 1.073, 1.153, -2.31], [0.029, 0.04, 0.146])
    g.box(black, [s * 0.655, 0.558, -2.694], [0.279, 0.177, 0.038], 0.009)
    g.turn(
      shell,
      [s * 0.659, 0.548, -2.702],
      [
        [0, 0.078],
        [0.018, 0.076],
        [0.021, 0.043],
        [0, 0.043],
      ],
      14,
      forward,
    )
    g.pipe(alloy, [s * 0.661, 0.571, -2.721], [s * 0.661, 0.524, -2.721], 0.008, 6)
    g.box(alloy, [s * 0.383, 0.551, -2.694], [0.023, 0.257, 0.043])
    for (const y of [0.492, 0.641])
      g.turn(
        steel,
        [s * 0.838, y, -2.687],
        [
          [0, 0.024],
          [0.013, 0.021],
          [0.014, 0],
        ],
        6,
        forward,
      )
  }
  if (!detail) return
  for (let i = 0; i < 6; i++) g.box(slate, [0, 0.861 + i * 0.051, -2.623], [1.028, 0.023, 0.033])
  g.box(basalt, [0, 1.055, -2.642], [0.197, 0.131, 0.055], 0.018)
  g.turn(
    alloy,
    [0, 1.056, -2.668],
    [
      [0, 0.049],
      [0.014, 0.035],
      [0.014, 0],
    ],
    11,
    forward,
  )
  g.box(black, [0, 0.616, -2.681], [0.587, 0.267, 0.032], 0.012)
  g.face(
    [
      [-0.26, 0.507, -2.724],
      [0.26, 0.507, -2.724],
      [0.26, 0.725, -2.724],
      [-0.26, 0.725, -2.724],
    ],
    plate,
    nose,
    undefined,
    0,
  )
}

function bed(g: Shell, detail: boolean) {
  // An open load bed with removable side lockers and a hose drum.
  press(
    g,
    shell,
    [
      [0.81, 0.973, 0.467, 2.496, 0.138],
      [0.967, 1.071, 0.47, 2.577, 0.136],
      [1.058, 1.068, 0.47, 2.594, 0.134],
    ],
    detail,
  )
  g.box(slate, [0, 1.083, 1.525], [1.769, 0.091, 2.016])
  g.box(basalt, [0, 0.606, 2.489], [2.043, 0.31, 0.408], 0.073)
  g.box(shell, [0, 1.22, 2.491], [1.796, 0.372, 0.176], 0.041)
  g.box(steel, [0, 1.423, 2.491], [1.831, 0.072, 0.163], 0.019)
  for (const s of sides) {
    g.box(ivory, [s * 0.912, 1.297, 1.521], [0.361, 0.498, 1.996], 0.051)
    g.box(slate, [s * 0.903, 1.558, 1.521], [0.407, 0.122, 2.021], 0.036)
    g.box(ruby, [s * 0.953, 1.18, 2.539], [0.201, 0.287, 0.067], 0.024)
    g.beam(basalt, [s * 0.883, 1.618, 1.092], [s * 0.888, 2.134, 0.565], 0.097, 0.096)
    g.box(steel, [s * 0.889, 1.862, 0.546], [0.104, 0.624, 0.143], 0.024)
    if (!detail) continue
    for (let i = 0; i < 6; i++)
      g.box(rubber, [s * 0.622, 1.132, 1.748 + i * 0.119], [0.136, 0.031, 0.061])
    for (let i = 0; i < 2; i++) {
      const z = 0.989 + i * 0.957
      g.box(basalt, [s * 1.093, 1.283, z], [0.024, 0.346, 0.892])
      g.box(steel, [s * 1.118, 1.283, z], [0.032, 0.308, 0.838], 0.01)
      g.box(black, [s * 1.137, 1.36, z], [0.034, 0.076, 0.158])
      g.box(alloy, [s * 1.158, 1.373, z], [0.024, 0.039, 0.132])
      for (const t of sides) g.box(black, [s * 1.135, 1.104, z + t * 0.278], [0.037, 0.049, 0.138])
    }
    for (const x of [0.747, 0.916]) g.pipe(steel, [s * x, 1.03, 2.571], [s * x, 1.03, 2.606], 0.021, 6)
    for (const y of [1.121, 1.198]) g.box(led, [s * 0.954, y, 2.571], [0.154, 0.029, 0.011])
    g.box(slate, [s * 0.664, 1.034, 2.588], [0.173, 0.091, 0.047])
    g.box(amber, [s * 0.901, 0.652, 2.694], [0.136, 0.071, 0.022])
  }
  g.box(steel, [0, 2.114, 0.541], [1.887, 0.113, 0.151], 0.036)
  g.box(ruby, [0, 2.113, 0.628], [0.447, 0.045, 0.022])
  g.box(basalt, [0, 1.221, 0.951], [1.17, 0.176, 0.789])
  g.turn(
    rubber,
    [0, 1.572, 0.965],
    [
      [-0.419, 0],
      [-0.419, 0.311],
      [0.414, 0.311],
      [0.414, 0],
    ],
    detail ? 24 : 10,
  )
  if (!detail) return
  for (const s of sides) {
    g.turn(
      shell,
      [s * 0.432, 1.572, 0.965],
      [
        [-0.029, 0],
        [-0.029, 0.378],
        [0.03, 0.378],
        [0.03, 0],
      ],
      20,
    )
    g.box(steel, [s * 0.493, 1.414, 0.965], [0.047, 0.446, 0.173], 0.02)
  }
  for (let i = -5; i <= 5; i++)
    g.turn(
      basalt,
      [i * 0.072, 1.572, 0.965],
      [
        [-0.035, 0.304],
        [-0.028, 0.33],
        [0.026, 0.33],
        [0.035, 0.304],
      ],
      20,
    )
  g.box(shell, [0, 1.33, 1.992], [0.925, 0.377, 0.61], 0.033)
  g.box(basalt, [0, 1.512, 1.992], [0.952, 0.067, 0.637], 0.023)
  for (const x of [-0.312, 0.312]) g.box(steel, [x, 1.49, 2.314], [0.083, 0.122, 0.048])
  // Rear cable coupling and tie-down loops, left clear of the hitch.
  for (const s of sides) {
    g.pipe(steel, [s * 0.531, 1.132, 2.582], [s * 0.531, 1.195, 2.628], 0.021, 8)
    g.pipe(alloy, [s * 0.531, 1.195, 2.628], [s * 0.376, 1.195, 2.628], 0.021, 8)
    g.pipe(steel, [s * 0.376, 1.195, 2.628], [s * 0.376, 1.132, 2.582], 0.021, 8)
    g.box(steel, [s * 0.451, 0.783, 2.474], [0.242, 0.126, 0.344], 0.014)
  }
  g.box(slate, [0, 1.356, 0.648], [0.877, 0.271, 0.301], 0.039)
  g.box(black, [0, 1.315, 2.586], [0.246, 0.112, 0.064])
  g.box(ivory, [0, 1.332, 2.617], [0.187, 0.036, 0.018])
  g.face(
    [
      [0.26, 0.487, 2.728],
      [-0.26, 0.487, 2.728],
      [-0.26, 0.705, 2.728],
      [0.26, 0.705, 2.728],
    ],
    plate,
    Z,
    undefined,
    0,
  )
}

export const van = {
  name: 'Flight-line electric tender',
  size: [2.64, 2.49, 5.46] as V,
  draw(g: Shell) {
    runningGear(g, true)
    cab(g, true)
    face(g, true)
    bed(g, true)
  },
}

// Keep the cab, shoulder, windscreen, lamp and wheel sections at range.
// Only the close model carries the mechanisms, tread blocks and trim.
export const distantVan = {
  name: 'Flight-line tender bodywork',
  size: van.size,
  draw(g: Shell) {
    runningGear(g, false)
    cab(g, false)
    face(g, false)
    bed(g, false)
  },
}
