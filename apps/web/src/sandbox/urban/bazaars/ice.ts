// A heated glasshouse gives each polar address a sheltered pedestrian
// street. Apartments close its windward side, keeping snow off the doors.
import { core, limbs, web, windows, zinc, seam } from '../../headhouses/section'
import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { V } from '../../vessel/geometry'
import { sweep, spire } from '../terminal/profiles'
import { apartments, bed, hood, veranda, type Block } from './section'

const bronze = metal.glass(0x563c2b)
const prismatic = metal.glass(0x31505a)
const heat = metal.amber(0xd88441)

// Follow the mullions up the roof until they meet its ridge. Both the
// curved section and the near gasket use the same surveyed vertices.
function conservatory(
  b: Block,
  x: number,
  a: number,
  c: number,
  r: number,
  ground: number,
  top: number,
) {
  const { g, detail, wall, beam, frame, glass, day, reveal, accent } = b
  const t = g.g,
    h = top - ground - 1.392
  const ring = (z: number): V[] => [
    [x - r, ground, z],
    [x - r * 0.972, ground + h * 0.394, z],
    [x - r * 0.819, ground + h * 0.699, z],
    [x - r * 0.521, ground + h * 0.902, z],
    [x - r * 0.219, ground + h, z],
    [x + r * 0.219, ground + h, z],
    [x + r * 0.521, ground + h * 0.902, z],
    [x + r * 0.819, ground + h * 0.699, z],
    [x + r * 0.972, ground + h * 0.394, z],
    [x + r, ground, z],
  ]
  if (!detail) {
    sweep(
      g,
      [ring(a), ring(c)],
      [beam, glass, prismatic, glass, prismatic, glass, prismatic, glass, beam, frame],
      bronze,
    )
    t.box(frame, [x, top - 1.157, (a + c) / 2], [r * 0.49, 1.461, c - a + 2.196])
    t.box(wall, [x, top - 0.387, (a + c) / 2], [r * 0.401, 0.774, c - a + 2.358])
    for (const [j, z] of [a, (a + c) * 0.5, c].entries()) {
      const q = ring(z)
      for (let i = 1; i < 10; i++) {
        t.beam(
          j === 1 ? reveal : wall,
          q[i - 1],
          q[i],
          i % 2 === 0 ? 1.021 : 0.923,
          j === 1 ? (i % 2 ? 0.98 : 1.073) : i % 2 === 0 ? 1.402 : 1.548,
        )
      }
    }
    const outside = ring(c + 0.268)
    for (const i of [1, 3, 6, 8]) t.beam(accent, ring(a - 0.268)[i], outside[i], 1.059, 0.847)
    for (const i of [2, 4, 5, 7]) {
      const [p, y] = outside[i]
      t.beam(reveal, [p, y, c + 0.093], [p, ground, c + 0.084], 0.711, 0.863)
    }
    for (const k of limbs) {
      const y = ground + h * 0.327
      t.box(beam, [x, y, k > 0 ? c : a], [1.934 * r, 1.219, 1.413])
      t.box(day, [x, y, k > 0 ? c + 0.719 : a - 0.719], [1.684 * r, 0.414, 0.343])
    }
    return
  }
  for (const f of [0.191, 0.373, 0.621, 0.816]) {
    const q = ring(a + (c - a) * f)
    for (let j = 1; j < 10; j++)
      t.beam(j === 1 || j === 9 ? frame : zinc, q[j - 1], q[j], 0.493, j % 2 === 1 ? 0.489 : 0.55)
  }
  for (const k of limbs) {
    const z = k > 0 ? c : a
    const q = ring(z)
    for (let j = 1; j < 9; j++) {
      const [p, y] = q[j]
      t.beam(frame, [p, y, z + 0.127 * k], [p, ground, z + 0.185 * k], 0.293, 0.251)
      if (j === 4 || j === 5)
        t.pipe(heat, [p, y - 2, z + 0.297 * k], [p, ground, z + 0.331 * k], 0.234, 6)
    }
    for (let i = 0; i < 4; i++) {
      const f = (i + 1) / 5
      const span = f > 0.699 ? 0.655 : f > 0.393 ? 0.803 : 0.92
      t.beam(beam, [x - r * span, ground + h * f, z], [x + r * span, ground + h * f, z], 0.411, 0.558)
    }
    t.pipe(
      accent,
      [x + k * r * 0.963, ground + 0.581, a - 0.248],
      [x + k * r * 0.963, ground + 0.581, c + 0.248],
      0.532,
      8,
    )
    t.pipe(
      beam,
      [x + k * r * 0.998, ground + 1.612, a - 0.141],
      [x + k * r * 0.998, ground + 1.612, c + 0.141],
      0.412,
      8,
    )
  }
}

// The balustrade runs behind an inclined outer screen. Tubes along the
// drip line intercept ice, leaving the passage and the market floor clear.
function shelter(b: Block, x: number, w: number, y: number, z: number) {
  const { g, detail, reveal, wall, day, accent, frame } = b
  const t = g.g
  if (!detail) {
    web(g, wall, x, w, [
      [y, z - 6.87],
      [y - 0.41, z + 4.264],
      [y + 0.257, z + 5.4],
      [y + 1.58, z - 1.794],
      [y + 1.562, z - 6],
    ])
    t.box(accent, [x, y - 0.394, z + 4.131], [w - 0.12, 0.47, 0.827])
    t.box(day, [x, y - 0.648, z + 3.893], [w - 1.957, 0.272, 0.286])
    for (const s of limbs) {
      const q = x + s * (w / 2 - 2)
      t.beam(frame, [q, y - 5.33, z - 3.15], [q, y, z + 2.459], 0.897, 1.061)
    }
  } else {
    t.pipe(
      seam,
      [x - w / 2 + 0.173, y + 0.139, z + 5.146],
      [x + w / 2 - 0.173, y + 0.139, z + 5.146],
      0.356,
      7,
    )
    const n = Math.floor(w / 3.94)
    for (let j = 0; j < n; j++) {
      const q = x + w * ((j + 0.5) / n - 0.5)
      t.beam(reveal, [q, y + 0.061, z + 4.871], [q, y + 1.465, z - 1.811], 0.461, 0.312)
    }
  }
}

function garden(b: Block) {
  const { g, detail, frame, day, wall, stone, accent } = b
  const t = g.g
  conservatory(b, -4, -18, 22, 24.192, 17.771, b.height)
  apartments(
    b,
    17.963,
    [
      [28.64, 28, -4, 14.369, 16.716, 4.331],
      [34.16, 30, -6, 10.027, 13.792, 3.479],
    ],
    2,
  )
  if (!detail) {
    web(g, stone, -30, 20.479, [
      [11, -18],
      [15, 18],
      [24, 20],
      [34, -19],
      [31, -26],
    ])
    web(g, wall, -31, 20.687, [
      [25, 19],
      [26, 22],
      [36, -19],
      [34, -25],
      [32, -18],
    ])
    for (const s of limbs) {
      const q = -4 + s * 22.48
      t.beam(wall, [q, 9.97, 18.64], [q, 22.49, 24.116], 1.221, 2.617)
      t.beam(accent, [q, 22.211, 24.231], [q - s * 4.259, 33.628, 22.68], 1.343, 1.908)
      t.box(day, [q, 19.866, 23.787], [1.138, 4.361, 0.953])
    }
  } else {
    for (let i = 0; i < 7; i++) {
      const y = 26.414 + i * 1.371,
        z = 18.766 - i * 5.327
      t.beam(frame, [-40, y, z], [-22, y, z], 0.698, 1.63)
    }
  }
  shelter(b, -4, 42, 17.963, 23.137)
  veranda(b, 30, 28.718, 12.716, 18.174, 2.147, 2)
  hood(b, 31, -6, 11.66, 9.522, 38.317, 4.439)
}

// Axial portal above two enclosed inclines. From the boulevard the
// open space under its transfer hall frames the hillside beyond.
function atrium(b: Block) {
  const { g, detail, wall, stone, reveal, accent, glass, frame, day } = b
  const t = g.g
  for (const s of limbs) {
    if (!detail) {
      spire(
        g,
        [
          [9, 32 * s, -3, 13, 19],
          [24, 31 * s, -2, 12, 19.681],
          [45, 23 * s, -5, 10.326, 16.624],
          [58, 19 * s, -10, 8.462, 13.257],
          [s < 0 ? 64 : 67, 17 * s, -13, 6.374, 9.526],
        ],
        stone,
        wall,
        accent,
        glass,
      )
      t.beam(reveal, [39 * s, 12, 15], [26 * s, 43, 14], 2.13, 3.52)
      t.beam(wall, [26 * s, 42.84, 14.19], [18 * s, 58, 3], 3.435, 3.64)
      t.beam(day, [31.81 * s, 17, 18.146], [23.763 * s, 43, 12.988], 0.817, 1.662)
      t.beam(frame, [28 * s, 26, -7], [12 * s, 43, -5], 4.776, 4.149)
    } else {
      for (let j = 0; j < 8; j++) {
        const x = s * (34.3 - j * 1.428),
          y = 19 + j * 3.68
        t.beam(
          frame,
          [x - s * 1.617, y, 21.637 - j * 1.13],
          [x + s * 4.47, y + 1.215, 8.226 - j * 0.356],
          0.521,
          1.388,
        )
        t.beam(accent, [x - s * 1.316, y, -13.491], [x + s * 5.57, y + 1.386, -23.659], 0.922, 2.113)
      }
    }
  }
  if (!detail) {
    core(g, 0, -1, [
      [38, 30, 13, 5, frame],
      [42, 37, 16, 6, reveal],
      [44, 38, 16.843, 6.89, wall],
      [51, 38, 16.843, 6.89, windows(tile.offices, tile.windows, tile.glazing, frame)],
      [52.653, 38.81, 17.381, 7.241, accent],
      [55.4, 32, 13, 5.631, wall],
    ])
    for (const s of limbs) {
      t.beam(glass, [-18, 16, 5.311 * s], [15, 41, 5.311 * s], 6.682, 6.327)
      t.beam(wall, [-18, 19, 5.367 * s], [15, 44, 5.367 * s], 1.391, 6.994)
      t.beam(accent, [-18, 14, 8.488 * s], [15, 39, 8.488 * s], 1.131, 1.297)
    }
  } else {
    for (const s of limbs)
      for (let j = 0; j < 10; j++) {
        const x = -17 + j * 3.169,
          y = 16 + j * 2.437
        t.beam(zinc, [x, y - 2, 8.511 * s], [x - 2, y + 2, 8.517 * s], 0.283, 0.446)
      }
  }
  conservatory(b, -2, -20, 16, 14, 16.35, 26.37)
  shelter(b, 0, 39, 50.98, 15.468)
}

function hotel(b: Block) {
  const { g, detail, wall, frame, accent, day, reveal, glass } = b
  const t = g.g
  apartments(
    b,
    17.78,
    [
      [37.726, -11, 1, 30, 17.557, 6.522],
      [56.317, -15, -3, 24, 16.968, 6.417],
      [73.661, -18, -7, 18.762, 14.189, 5.689],
    ],
    2,
  )
  apartments(
    b,
    17.913,
    [
      [34.414, 27, -4, 14.83, 14.97, 4.352],
      [45.027, 26, -7, 12.937, 13.918, 4.793],
    ],
    1,
  )
  conservatory(b, -16, -18, 4.77, 13.311, 72.566, b.height)
  veranda(b, -16, 37.811, 18.552, 38, 3.726, 3)
  veranda(b, -17, 56.317, 13.97, 32, 3.664, 2)
  if (!detail) {
    spire(
      g,
      [
        [12, 12, -8, 10, 15],
        [47, 14, -6, 10, 14],
        [64, 5, -8, 7, 11],
        [79, -1, -12, 4.003, 8.321],
      ],
      reveal,
      wall,
      glass,
      frame,
    )
    spire(
      g,
      [
        [14, -36, 12, 5.111, 9.071],
        [34, -34, 16, 4, 7],
        [53, -31, 11, 3.434, 7],
        [76, -26, 3, 2, 5],
      ],
      wall,
      reveal,
      accent,
    )
    t.beam(wall, [2, 57, 10], [35, 38, 6], 4.921, 9.171)
    t.beam(day, [-37, 18, 20.173], [-35, 33, 22.553], 1.11, 1.211)
  } else {
    for (let i = 0; i < 8; i++) {
      t.beam(
        frame,
        [-35, 26 + i * 5.432, -17 - i * 0.156],
        [-23, 27 + i * 5.432, -19 - i * 0.257],
        1.776,
        2.514,
      )
    }
  }
  shelter(b, -11, 42, 35.98, 19.3)
  hood(b, 24, -9, 12.273, 10.477, 51.204, 6.42)
}

function exchange(b: Block) {
  const { g, detail, stone, wall, frame, accent } = b
  const t = g.g
  conservatory(b, -13, -18, 19.67, 19.467, 17.674, b.height)
  conservatory(b, 23, -8, 23.44, 14.06, 16.85, 37.154)
  apartments(
    b,
    16.923,
    [
      [31.26, 22, -12.83, 19.452, 10.274, 4.132],
      [42.612, 18, -14.527, 15.139, 8.416, 3.56],
    ],
    4,
  )
  if (!detail) {
    for (const s of limbs) {
      const x = s * 38
      web(g, stone, x, 10.132, [
        [11, -17],
        [12, 19.5],
        [22, 22.9],
        [29, -12],
        [29, -17],
      ])
      t.beam(wall, [x, 18, 22], [x, 30, -16], 3.718, 11.243)
      t.beam(accent, [x, 19, 22.143], [x, 30, -15.326], 1.031, 8.974)
    }
    spire(
      g,
      [
        [10, 6, 17, 4, 5],
        [30, 6.064, 18.416, 3.547, 5],
        [37, 4, 14, 2.681, 4],
      ],
      wall,
      frame,
      accent,
    )
  } else {
    for (const s of limbs)
      for (let i = 0; i < 5; i++) {
        t.pipe(
          frame,
          [s * (34.718 + i * 1.536), 20.348, 20.742],
          [s * (34.718 + i * 1.536), 31.106, -15.117],
          0.431,
          8,
        )
      }
  }
  shelter(b, -13, 33.626, 21.713, 20.107)
  shelter(b, 23, 26.223, 16.383, 23.149)
  hood(b, 21, -15, 13.882, 8.493, 48.715, 6.881)
}

// Grow lamps and heated troughs sit inside a shallow double glazing
// rebate. The planted ledge marks the occupied floor of the glasshouse.
function nursery(b: Block, x: number, y: number, z: number, w: number) {
  const { g, detail, stone, wall, frame, day, accent } = b
  const t = g.g
  if (!detail) {
    t.box(stone, [x, y - 0.374, z - 1.479], [w + 0.879, 0.858, 5.316])
    t.box(frame, [x, y + 0.211, z + 1.117], [w + 0.571, 0.764, 0.263])
    t.box(day, [x, y + 0.526, z + 1.181], [w * 0.873, 0.127, 0.251])
    for (const s of limbs) {
      t.beam(
        wall,
        [x + s * w * 0.41, y - 0.593, z + 0.687],
        [x + s * w * 0.41, y - 1.932, z - 3.028],
        0.596,
        0.421,
      )
    }
  } else {
    t.pipe(heat, [x - w * 0.49, y + 0.239, z + 0.527], [x + w * 0.49, y + 0.239, z + 0.527], 0.253, 8)
    for (const s of limbs) {
      const p = x + s * w * 0.487
      t.box(wall, [p, y + 1.121, z], [0.265, 2.473, 2.348])
      t.box(accent, [p, y + 2.322, z], [0.458, 0.238, 2.553])
      t.beam(frame, [p, y + 2.218, z + 0.786], [p, y + 2.437, z - 3.316], 0.271, 0.438)
    }
    t.box(b.reveal, [x, y + 2.239, z + 0.717], [w, 0.353, 0.533])
    t.box(day, [x, y + 2.042, z + 0.664], [w - 0.473, 0.124, 0.431])
  }
  bed(b, x, y + 0.051, z, w * 0.924, b.role + 1)
}

export function ice(b: Block) {
  if (b.role === 0) garden(b)
  else if (b.role === 1) atrium(b)
  else if (b.role === 2) hotel(b)
  else exchange(b)
  const row = [
    [
      [-13, 19.26, 24.61, 12.411],
      [8, 19.26, 24.61, 11.743],
    ],
    [
      [-16, 43.172, 17.223, 19.731],
      [16, 43.172, 17.223, 19.731],
    ],
    [
      [-19, 38.32, 22.68, 12.714],
      [1, 38.32, 22.68, 10.418],
    ],
    [
      [-13, 22.954, 22.417, 16.224],
      [23, 18.582, 25.273, 16.413],
    ],
  ][b.role]
  for (const [x, y, z, w] of row) nursery(b, x, y, z, w)
}
