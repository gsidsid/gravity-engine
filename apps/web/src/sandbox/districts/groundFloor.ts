import { seating } from './furniture'
// Occupied street frontages share the service bay's clearance and curb.
// Everything here is drawn to human dimensions. A change in lot width
// changes the number of occupied bays, never the height of a doorway.
import { X, Y, Z, type Coating, type Shell, type V } from '../vessel/geometry'
import { brass, white, lantern, sides, up, steel, insulated, patina, type Region } from './engineering'

const moduleSize: V = [14.52, 5.438, 8.36]
const stainless: Coating = [0xb6bcb9, 0.297, 21],
  rim: Coating = [0x454f54, 0.414, 21],
  rubber: Coating = [0x1d2426, 0.74, 22],
  stone: Coating = [0x969185, 0.681, 14],
  concrete: Coating = [0x72716c, 0.744, 14],
  enamel: Coating = [0x525e65, 0.417, 15],
  glass: Coating = [0x233b42, 0.142, 13],
  ticket: Coating = [0x405758, 0.347, 23],
  cyan: Coating = [0x45bdbf, 0.317, 7],
  green: Coating = [0x5faa72, 0.388, 7],
  caution: Coating = [0xdb872d, 0.482, 21],
  lining: Coating = [0x8b6442, 0.633, 14]
const normal: V = [0, 0, -1]

function placard(g: Shell, x: number, y: number, z: number, w: number, h: number, row: number) {
  const a = w * 0.5,
    b = h * 0.5
  g.face(
    [
      [x - a, y - b, z],
      [x + a, y - b, z],
      [x + a, y + b, z],
      [x - a, y + b, z],
    ],
    ticket,
    normal,
    undefined,
    row,
  )
}

// A cantilevered marquee over a recessed, pressure-sealed vestibule.
// A double rake keeps snow away from the queue on polar platforms.
// The warm-climate roof drains into an exposed perimeter gutter.
function frontage(g: Shell, style: Region, publicStop: boolean) {
  const ice = style === 'ice',
    desert = style === 'badlands'
  const trim = ice ? white : desert ? brass : stainless
  const casing = publicStop ? enamel : desert ? lining : concrete
  g.loft(
    concrete,
    [
      [0, 7.255, 4.178, 0.173],
      [0.134, 7.255, 4.178, 0.173],
      [0.171, 7.213, 4.141, 0.176],
    ],
    [0, 0, 0],
    up,
  )
  g.box(rubber, [0, 0.173, 0.296], [3.317, 0.036, 1.684])
  g.box(casing, [0, 2.226, 3.185], [14.327, 4.146, 1.939])
  g.box(rim, [0, 2.127, 1.978], [4.371, 3.992, 1.733])
  // The laminated shop windows sit inside the reveals so reflected
  // signs, mullions and the overhead lights can actually occlude them.
  for (const s of sides) {
    const x = 4.621 * s
    g.box(glass, [x, 1.911, 2.206], [4.871, 3.341, 0.192])
    g.box(casing, [x, 3.857, 2.168], [4.979, 0.59, 0.613])
    g.box(stainless, [x, 0.281, 2.061], [4.97, 0.193, 0.424])
    for (const t of sides) g.box(trim, [x + t * 2.406, 1.987, 1.993], [0.176, 3.717, 0.519])
    g.box(rim, [x, 2.876, 2.036], [4.87, 0.132, 0.181])
    for (const t of sides) g.box(stainless, [x + t * 0.811, 1.966, 2.034], [0.082, 3.257, 0.187])
    g.loft(
      casing,
      [
        [-0.49, 0.151, 1.926, 0, 0, 2.15],
        [0.211, 0.381, 1.926, 0, 0, 2.15],
      ],
      [s * 1.898, 0, 1.037],
      [Z, X, Y],
    )
    g.box(trim, [s * 1.934, 2.063, 0.863], [0.513, 3.778, 0.522])
    g.box(steel, [s * 1.711, 2.077, 0.912], [0.177, 3.709, 0.68])
    g.box(glass, [s * 0.795, 1.604, 1.158], [1.571, 2.719, 0.156])
    g.box(steel, [s * 0.028, 1.608, 1.039], [0.049, 2.737, 0.164])
    g.box(stainless, [s * 0.819, 0.318, 1.029], [1.534, 0.154, 0.122])
    g.box(stainless, [s * 0.813, 2.883, 1.04], [1.583, 0.188, 0.116])
    g.box(rim, [s * 0.818, 1.162, 1.031], [1.527, 0.092, 0.127])
    // Service chases at the ends brace each display bay. The boarding
    // station opens at both ends. The residence has a sheltered corner.
    g.box(enamel, [s * 7.072, 2.112, 1.286], [0.317, 3.961, 1.48])
    if (!publicStop) {
      g.box(trim, [s * 7.013, 2.24, 0.118], [0.41, 4.193, 1.823])
      g.box(rim, [s * 6.989, 1.579, -1.134], [0.246, 2.783, 0.696])
    }
  }
  g.box(enamel, [0, 3.547, 0.798], [4.47, 1.139, 0.743])
  g.box(rubber, [0, 3.555, 0.42], [4.289, 0.672, 0.124])
  placard(g, 0, 3.54, 0.349, 4.16, 0.56, 0)
  g.box(rim, [0, 2.991, 0.847], [3.278, 0.244, 0.521])
  g.box(stainless, [0, 0.199, 0.971], [3.278, 0.091, 0.341])
  g.loft(
    rim,
    [
      [4.173, 6.881, 3.734, 0.613],
      [4.421, 7.185, 4.092, 0.833],
    ],
    [0, 0, 0.032],
    up,
  )
  g.loft(
    trim,
    [
      [4.409, 7.217, 4.11, 0.859],
      [4.513, 7.217, 4.11, 0.859],
      [ice ? 4.962 : 4.683, 7.111, 4.024, 0.834],
    ],
    [0, 0, 0.024],
    up,
  )
  if (ice)
    g.loft(
      white,
      [
        [4.852, 7.074, 3.976, 0.741],
        [5.411, 6.983, 1.413, 0.496],
      ],
      [0, 0, 0.188],
      up,
    )
  else {
    g.box(enamel, [0, 4.764, 0.546], [13.386, 0.231, 5.492])
    g.box(rim, [0, 4.862, -1.927], [13.486, 0.197, 0.576])
  }
  for (const x of [-4.53, 0, 4.53]) {
    g.box(rubber, [x, 4.169, -1.231], [3.161, 0.142, 0.417])
    g.box(lantern, [x, 4.108, -1.231], [2.914, 0.063, 0.213])
  }
  for (const s of sides) {
    const x = 6.363 * s
    const shift = publicStop ? 0.559 : 0.119
    g.loft(
      trim,
      [
        [0.17, 0.234, 0.294, 0.057],
        [0.617, 0.17, 0.23, 0.041],
        [3.367, 0.162, 0.223, 0.044, shift * s],
        [4.314, 0.252, 0.461, 0.114, shift * s],
      ],
      [x, 0, -2.718],
      up,
    )
    g.box(rim, [x, 0.271, -2.718], [0.517, 0.251, 0.658])
    g.beam(rim, [x + shift * s, 3.215, -2.741], [x + shift * s, 4.219, -1.221], 0.19, 0.282)
    g.beam(trim, [x + shift * s, 3.471, -2.798], [x + shift * s, 4.279, -3.544], 0.169, 0.282)
    g.box(lantern, [x, 0.358, -3.013], [0.297, 0.053, 0.124])
  }
}

// Climatic protection belongs to the approach itself. The clear path
// through the middle and all access controls stay common to every port.
function shelter(g: Shell, style: Region) {
  if (style === 'ice') {
    // Windward returns to catch spindrift outside the heated mat. The
    // inward fold on each edge houses the radiant heating pipe.
    for (const s of sides) {
      const x = s * 6.977
      g.loft(
        insulated,
        [
          [0.174, 0.232, 1.784, 0.133],
          [0.651, 0.207, 1.893, 0.156],
          [3.137, 0.149, 1.819, 0.134],
          [4.304, 0.237, 2.041, 0.191],
        ],
        [x, 0, -1.128],
        up,
      )
      g.box(rim, [s * 6.781, 2.169, -1.139], [0.231, 2.903, 3.402])
      g.box(enamel, [s * 6.674, 2.198, -1.18], [0.142, 2.546, 3.014])
      g.loft(
        white,
        [
          [0.176, 0.659, 0.318, 0.124],
          [0.561, 0.71, 0.255, 0.11],
          [2.618, 0.448, 0.186, 0.092],
          [3.311, 0.468, 0.234, 0.088],
          [4.319, 1.19, 0.343, 0.146, -0.476 * s],
        ],
        [6.519 * s, 0, -2.844],
        up,
      )
      g.box(rim, [s * 6.28, 2.001, -3.058], [0.419, 2.68, 0.189])
      g.box(lantern, [s * 6.28, 2.003, -3.161], [0.093, 2.343, 0.043])
      g.box(caution, [s * 6.28, 0.821, -3.151], [0.387, 0.18, 0.067])
      g.box(rim, [s * 4.207, 4.097, -3.667], [3.718, 0.361, 0.43])
      g.box(white, [s * 4.13, 4.309, -3.941], [4.109, 0.376, 0.374])
      g.box(rim, [s * 3.22, 0.187, -2.819], [2.271, 0.041, 0.531])
      for (let i = 0; i < 12; i++)
        g.box(stainless, [s * (2.189 + i * 0.192), 0.216, -2.819], [0.071, 0.035, 0.523])
      for (const z of [-2.406, -1.21, -0.014])
        g.box(stainless, [s * 6.612, 2.197, z], [0.129, 2.781, 0.127])
      g.pipe(caution, [s * 6.591, 0.754, -2.707], [s * 6.591, 0.754, 0.426], 0.064, 9)
    }
    g.loft(
      insulated,
      [
        [4.333, 2.168, 0.401, 0.19],
        [4.786, 2.979, 0.402, 0.157],
      ],
      [0, 0, -3.762],
      up,
    )
    g.box(rim, [0, 4.387, -4.121], [3.126, 0.112, 0.063])
    g.box(caution, [0, 4.442, -4.163], [2.683, 0.033, 0.031])
    return
  }
  if (style === 'badlands') {
    // An air-permeable wind screen and a folded copper canopy shade
    // both benches without closing the view of the dispatch counter.
    for (const s of sides) {
      g.box(rim, [s * 6.691, 2.189, -1.274], [0.159, 3.987, 2.841])
      g.box(lining, [s * 6.564, 0.491, -1.391], [0.353, 0.572, 2.673])
      for (let j = 0; j < 8; j++) {
        const z = -2.48 + j * 0.316
        g.loft(
          brass,
          [
            [0.747, 0.138, 0.047, 0.021],
            [3.992, 0.138, 0.047, 0.021],
          ],
          [s * 6.553, 0, z],
          [Y, [0.866, 0, s * 0.5], [0.5 * s, 0, -0.866]],
        )
      }
      g.box(patina, [s * 6.643, 4.02, -1.381], [0.637, 0.279, 3.471])
      // The shade is deep enough to read its open slots from below.
      for (let j = 0; j < 4; j++) {
        const y = 3.814 + 0.173 * j
        g.loft(
          j % 2 ? brass : patina,
          [
            [-1.691, 0.045, 0.102, 0.021],
            [1.691, 0.045, 0.102, 0.021],
          ],
          [s * 4.492, y, -3.417 - 0.181 * j],
          [X, [0, 0.821, 0.571], [0, -0.571, 0.821]],
        )
      }
      for (const a of [2.931, 4.561, 6.07]) {
        g.beam(rim, [s * a, 3.735, -3.381], [s * a, 4.498, -4.033], 0.084, 0.104)
        g.beam(brass, [s * a, 3.737, -3.364], [s * a, 4.184, -2.571], 0.073, 0.094)
      }
      g.box(brass, [s * 6.317, 1.504, -2.898], [0.257, 2.167, 0.124])
      g.box(patina, [s * 6.316, 2.648, -2.891], [0.418, 0.191, 0.392])
    }
    return
  }
  // Range terminals use a cable-supported aluminium visor above the
  // unimpeded approach, leaving the dispatch side open to its neighbour.
  for (const s of sides) {
    g.beam(steel, [s * 6.214, 4.521, 1.937], [s * 5.546, 5.334, -1.241], 0.119, 0.131)
    g.beam(rim, [s * 5.546, 5.334, -1.241], [s * 4.622, 4.621, -3.981], 0.119, 0.114)
    g.box(stainless, [s * 5.546, 5.079, -1.241], [0.164, 0.589, 0.227])
    g.box(enamel, [s * 5.269, 4.472, -3.957], [2.147, 0.39, 0.347])
    g.box(cyan, [s * 5.255, 4.527, -4.139], [1.874, 0.049, 0.022])
    g.box(rim, [s * 6.341, 0.209, -1.287], [0.356, 0.151, 2.684])
    for (let i = 0; i < 3; i++)
      g.box(steel, [s * 6.347, 0.683, -2.348 + 0.918 * i], [0.064, 0.978, 0.074])
    g.pipe(stainless, [s * 6.342, 1.166, -2.611], [s * 6.342, 1.166, -0.479], 0.052, 9)
  }
}

// Slotted sill, door drive, card readers, brushes and pull handles.
function airlock(g: Shell) {
  g.box(rubber, [0, 2.969, 0.563], [3.123, 0.187, 0.167])
  g.box(stainless, [0, 2.962, 0.491], [2.991, 0.104, 0.057])
  g.box(enamel, [0, 2.913, 0.447], [0.424, 0.174, 0.14], 0.012)
  g.box(rubber, [0, 2.91, 0.367], [0.319, 0.094, 0.042])
  g.box(green, [0.079, 2.907, 0.341], [0.076, 0.029, 0.022])
  for (const s of sides) {
    const x = s * 1.868
    g.box(rim, [x, 1.335, 0.573], [0.368, 0.642, 0.175], 0.032)
    g.box(stainless, [x, 1.344, 0.466], [0.307, 0.548, 0.075], 0.014)
    g.box(rubber, [x, 1.332, 0.423], [0.267, 0.492, 0.039])
    g.box(rim, [x, 1.443, 0.397], [0.212, 0.139, 0.021])
    placard(g, x, 1.443, 0.38, 0.188, 0.104, 2)
    g.box(rim, [x, 1.271, 0.397], [0.184, 0.148, 0.031])
    g.box(green, [x, 1.165, 0.395], [0.061, 0.017, 0.024])
    for (const dy of [-0.219, 0.219])
      for (const a of sides) {
        g.turn(
          stainless,
          [x + 0.113 * a, 1.349 + dy, 0.407],
          [
            [-0.013, 0],
            [-0.013, 0.006],
            [-0.011, 0.011],
            [0, 0.011],
          ],
          6,
          [Z, X, Y],
        )
      }
    const dx = s * 0.236
    for (const y of [0.777, 1.41]) {
      g.turn(
        stainless,
        [dx, y, 1.073],
        [
          [-0.167, 0.037],
          [-0.052, 0.038],
          [-0.033, 0.064],
          [-0.008, 0.064],
        ],
        12,
        [Z, X, Y],
      )
    }
    g.turn(
      stainless,
      [dx, 0, 0.932],
      [
        [0.69, 0],
        [0.692, 0.023],
        [0.712, 0.031],
        [1.482, 0.031],
        [1.512, 0.026],
        [1.516, 0],
      ],
      11,
      up,
    )
    g.box(rubber, [s * 1.571, 1.571, 1.011], [0.061, 2.493, 0.111])
    g.box(stainless, [s * 1.613, 1.571, 0.931], [0.064, 2.492, 0.21])
    for (let i = 0; i < 9; i++) {
      const x = s * (0.129 + i * 0.161)
      g.box(s === -1 ? white : caution, [x, 1.449, 1.07], [0.066, 0.076, 0.021])
    }
    for (const dz of [-0.087, 0.087])
      g.box(rubber, [s * 0.762, 0.244, 0.95 + dz], [1.482, 0.012, 0.019])
  }
  for (let j = -8; j <= 8; j++) g.box(rim, [0, 0.194, 0.175 + j * 0.071], [2.906, 0.014, 0.023])
  for (const s of sides) g.box(stainless, [1.469 * s, 0.197, 0.181], [0.043, 0.014, 1.276])
}

function soffit(g: Shell, style: Region) {
  const skin = style === 'badlands' ? brass : style === 'ice' ? white : stainless
  for (let i = -5; i <= 5; i++) {
    const x = 1.127 * i
    g.box(rim, [x, 4.452, -4.103], [0.094, 0.14, 0.131])
    g.box(steel, [x, 4.131, 1.648], [0.049, 0.123, 4.172])
    g.box(enamel, [x, 4.119, -2.506], [0.082, 0.112, 1.83])
  }
  g.box(rubber, [0, 4.513, -4.079], [12.697, 0.079, 0.106])
  g.box(skin, [0, 4.568, -4.107], [12.68, 0.047, 0.073])
  g.box(rim, [0, 4.166, -3.611], [12.756, 0.246, 0.156])
  for (const x of [-4.53, 0, 4.53]) {
    for (const t of sides) {
      g.box(stainless, [x + 1.479 * t, 4.096, -1.231], [0.077, 0.177, 0.361])
      g.box(stainless, [x, 4.097, -1.231 + t * 0.138], [2.924, 0.095, 0.043])
    }
    for (let j = -4; j <= 4; j++) g.box(rim, [x + 0.311 * j, 4.073, -1.231], [0.023, 0.041, 0.259])
  }
  for (const s of sides) {
    const x = s * 6.327
    for (const t of sides) {
      g.turn(
        stainless,
        [x + 0.112 * t, 0.389, -2.967],
        [
          [0, 0.028],
          [0.039, 0.028],
          [0.039, 0],
        ],
        6,
        up,
      )
    }
    g.box(rim, [s * 1.476, 3.963, 0.46], [0.209, 0.237, 0.144])
    g.turn(
      steel,
      [s * 7.046, 0, 0.177],
      [
        [0.198, 0.071],
        [4.306, 0.071],
      ],
      10,
      up,
    )
    for (let i = 0; i < 4; i++)
      g.turn(
        stainless,
        [s * 7.046, 0.43 + 0.971 * i, 0.177],
        [
          [0, 0.084],
          [0.037, 0.084],
        ],
        8,
        up,
      )
  }
}

function paving(g: Shell, boarding: boolean) {
  // Drop the inner millimetres into the substrate so there are no
  // separate overlapping floor plates beneath these surface treatments.
  const color = boarding ? caution : stainless
  for (const s of sides) {
    g.box(rim, [s * 4.749, 0.171, -3.412], [4.549, 0.026, 0.154])
    for (let i = -15; i <= 15; i++)
      g.box(stainless, [s * 4.748 + 0.143 * i, 0.184, -3.412], [0.067, 0.015, 0.139])
    if (boarding) g.box(color, [s * 4.753, 0.18, -3.641], [4.584, 0.031, 0.153])
    for (let j = 0; j < 5; j++) {
      const x = s * (2.858 + 0.846 * j)
      g.box(rim, [x, 0.163, -1.702], [0.017, 0.027, 2.908])
    }
  }
  for (let i = -10; i <= 10; i++) {
    for (const z of [-3.021, -3.149])
      g.turn(
        color,
        [0.13 * i, 0.17, z],
        [
          [0, 0.039],
          [0.014, 0.037],
          [0.017, 0.028],
          [0.017, 0],
        ],
        7,
        up,
      )
  }
  for (const s of sides) {
    g.box(caution, [s * 1.48, 0.171, -1.883], [0.081, 0.019, 2.319])
    g.box(rim, [s * 1.561, 0.174, -1.883], [0.027, 0.017, 2.319])
  }
}

function kiosks(g: Shell) {
  for (const x of [-0.137, 1.05]) {
    const dx = 4.063 + x
    // Boarding pass dispenser with recessed card tray and rain hood.
    g.loft(
      enamel,
      [
        [0.174, 0.436, 0.369, 0.091],
        [0.371, 0.376, 0.299, 0.041],
        [1.782, 0.374, 0.274, 0.074],
      ],
      [dx, 0, -0.63],
      up,
    )
    g.box(rim, [dx, 1.537, -0.928], [0.614, 0.429, 0.078])
    g.box(stainless, [dx, 1.561, -0.97], [0.47, 0.256, 0.032])
    placard(g, dx, 1.561, -0.99, 0.414, 0.205, 1)
    g.box(stone, [dx, 0.235, -0.63], [0.903, 0.171, 0.784], 0.039)
    for (const s of sides) {
      g.box(stainless, [dx + s * 0.261, 1.537, -0.969], [0.033, 0.283, 0.034])
      for (let j = 0; j < 4; j++)
        g.turn(
          j === 0 ? green : rim,
          [dx + s * 0.271, 1.458 + 0.063 * j, -0.989],
          [
            [-0.012, 0],
            [-0.012, 0.018],
            [-0.008, 0.021],
            [0.006, 0.021],
          ],
          8,
          [Z, X, Y],
        )
    }
    g.box(rubber, [dx, 1.034, -0.917], [0.409, 0.194, 0.092])
    for (let i = -2; i <= 2; i++)
      for (let j = 0; j < 2; j++)
        g.box(stainless, [dx + 0.072 * i, 0.993 + 0.081 * j, -0.977], [0.057, 0.052, 0.038])
    for (let i = 0; i < 5; i++) g.box(rim, [dx, 0.672 + 0.043 * i, -0.956], [0.481, 0.019, 0.062])
    g.box(caution, [dx - 0.13, 0.493, -0.932], [0.28, 0.071, 0.053])
    g.box(rubber, [dx, 1.232, -0.934], [0.493, 0.118, 0.092])
    g.box(stainless, [dx, 1.161, -0.952], [0.423, 0.073, 0.186])
    g.box(caution, [dx, 1.221, -0.989], [0.319, 0.019, 0.032])
    g.box(steel, [dx, 0.776, -0.917], [0.581, 0.288, 0.079])
    g.box(stainless, [dx, 1.809, -0.796], [0.828, 0.061, 0.615])
    for (const s of sides) g.box(rim, [dx + s * 0.341, 1.564, -0.941], [0.064, 0.481, 0.28])
  }
  for (const x of [-2.271, 2.271]) {
    g.turn(
      stainless,
      [x, 0, -2.294],
      [
        [0.161, 0.161],
        [0.191, 0.136],
        [0.262, 0.089],
        [1.157, 0.063],
        [1.184, 0.037],
        [1.191, 0],
      ],
      10,
      up,
    )
    g.turn(
      caution,
      [x, 0, -2.294],
      [
        [0.969, 0.073],
        [1.081, 0.073],
      ],
      10,
      up,
    )
  }
}

function correspondence(g: Shell) {
  // Parcel lockers. A single broad hatch sits below the individual
  // letter boxes, with concealed hinges and a common electronic latch.
  g.loft(
    enamel,
    [
      [0.174, 1.619, 0.431, 0.033],
      [0.367, 1.589, 0.373, 0.041],
      [2.113, 1.592, 0.374, 0.081],
    ],
    [4.81, 0, 1.261],
    up,
  )
  g.box(stainless, [4.81, 2.116, 1.246], [3.276, 0.091, 0.872])
  g.box(rubber, [4.81, 1.177, 0.903], [3.006, 1.693, 0.091])
  for (let j = 0; j < 6; j++) {
    const x = 3.561 + j * 0.499
    g.box(rim, [x, 0.671, 0.849], [0.471, 0.667, 0.079])
    g.box(stainless, [x, 0.873, 0.798], [0.221, 0.038, 0.028])
    for (let k = 0; k < 3; k++) {
      const y = 1.209 + k * 0.314
      g.box(j % 3 ? steel : enamel, [x, y, 0.842], [0.471, 0.293, 0.069])
      g.box(rubber, [x, y + 0.059, 0.802], [0.334, 0.043, 0.061])
      g.box(stainless, [x, y + 0.09, 0.803], [0.372, 0.031, 0.061])
      g.box(white, [x - 0.078, y - 0.041, 0.801], [0.14, 0.052, 0.024])
      g.box(j === 2 && k === 1 ? cyan : rim, [x + 0.139, y - 0.051, 0.795], [0.052, 0.052, 0.046])
    }
  }
}

function publicBay(stop: boolean, detail: boolean) {
  return {
    size: moduleSize,
    name: stop
      ? detail
        ? 'Kiosks and boarding rail'
        : 'Passenger interchange'
      : detail
        ? 'Letter boxes and call station'
        : 'Residential lobby',
    draw(g: Shell, style: Region) {
      if (!detail) {
        frontage(g, style, stop)
        shelter(g, style)
        return
      }
      airlock(g)
      soffit(g, style)
      paving(g, stop)
      seating(g, -4.663, 1.016, stop)
      if (stop) kiosks(g)
      else correspondence(g)
    },
  }
}
export const lobby = publicBay(false, false),
  concierge = publicBay(false, true)
export const platform = publicBay(true, false),
  dispatch = publicBay(true, true)
