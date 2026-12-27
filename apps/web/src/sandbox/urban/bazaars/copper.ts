// Salvaged ironwork and freestanding sun screens. The service lifts sit
// outside the inhabited volume, so their landings can double as balconies.
import { core, limbs, windows, zinc, seam } from '../../headhouses/section'
import { tile } from '../../port/kit'
import { type V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { foil, spire, sweep } from '../terminal/profiles'
import { type Block, apartments, bed, hood, veranda } from './section'

const violet = metal.optic(0xb28aff)
const apricot = metal.optic(0xffab68)
const oxblood = metal.enamel(0x772e23)

// Continuous Warren truss, fitted with a lighting channel on its lower
// chord. Each hollow bay has a secondary tension member in the close pass.
function truss(b: Block, x: number, y: number, z: number, w: number, h: number, n: number, tilt = 0) {
  const { g, detail, frame, beam, accent, evening, day } = b
  const t = g.g
  const point = (f: number, k: number, d = 0): V => [x + (f - 0.5) * w, y + f * tilt + k * h, z + d]
  if (!detail) {
    t.beam(frame, point(0, 0), point(1, 0), 0.797, 1.39)
    t.beam(beam, point(0, 1), point(1, 1), 1.029, 1.617)
    t.beam(n % 2 ? evening : day, point(0.061, 0, 0.713), point(0.949, 0, 0.713), 0.283, 0.161)
    for (let j = 0; j < n; j++) {
      t.beam(
        j % 2 ? beam : accent,
        point(j / n, j % 2),
        point((j + 1) / n, 1 - (j % 2)),
        0.532,
        j % 2 ? 0.623 : 0.811,
      )
    }
  } else {
    for (let j = 0; j < n; j++) {
      const f = j / n
      t.beam(zinc, point(f, 0.02, -0.463), point(f, 0.94, -0.463), 0.311, 0.314)
      t.beam(
        frame,
        point(f, 1 - (j % 2), -0.421),
        point(f + 1 / n, j % 2, -0.421),
        0.212,
        j % 2 ? 0.282 : 0.329,
      )
      for (const k of limbs) t.box(beam, point(f, k === 1 ? 0.94 : 0.069, 0.462), [0.811, 0.82, 0.429])
    }
  }
}

// A long pictorial lamp box outside the lift. A single painted motif
// runs up a group of floors, breaking the scale of the apartment bays.
function marquee(b: Block, x: number, y: number, z: number, h: number, w: number, id: number) {
  const { g, detail, frame, beam, day, evening } = b
  const t = g.g
  const point = (u: number, v: number): V => [x + w * u, y + h * v, z + 0.76]
  const color = [evening, day, violet, apricot][id % 4]
  if (!detail) {
    t.box(frame, [x, y, z], [w, h, 1.391])
    for (const s of limbs) t.box(beam, [x + s * w * 0.451, y, z], [w * 0.138, h + 0.586, 1.517])
    t.box(color, point(0.238, 0.263), [w * 0.151, h * 0.338, 0.326])
    t.box(color, point(-0.222, -0.287), [w * 0.184, h * 0.338, 0.341])
    t.beam(color, point(0.238, 0.163), point(-0.216, -0.106), w * 0.188, 0.392)
    t.box(day, point(-0.216, 0.184), [w * 0.099, h * 0.261, 0.329])
    t.box(evening, point(0.231, -0.304), [w * 0.113, h * 0.187, 0.331])
  } else {
    for (const s of limbs) {
      t.box(zinc, point(s * 0.398, 0), [0.107, h * 0.928, 0.316])
      for (let i = 0; i < 4; i++) {
        t.box(beam, [x + s * w * 0.383, y + h * (0.437 - 0.278 * i), z - 1.084], [0.614, 0.601, 3.291])
        t.box(color, point(s * 0.367, 0.429 - 0.279 * i), [0.149, 0.635, 0.212])
      }
    }
  }
}

function mill(b: Block, x: number, z: number, y: number, h: number, w: number) {
  const { g, detail, frame, wall, beam, glass, accent, day } = b
  const t = g.g
  if (!detail) {
    core(g, x, z, [
      [y, w, 5.211, 1.747, frame],
      [y + h * 0.795, w, 5.211, 1.747, glass],
      [y + h * 0.837, w + 0.429, 5.819, 1.899, accent],
      [y + h - 1.882, w + 0.429, 5.819, 1.899, windows(tile.vent, tile.grid, tile.vent)],
      [y + h - 1.221, w + 0.711, 6.132, 1.997, frame],
      [y + h, w + 0.547, 5.93, 1.843, wall],
    ])
    for (const s of limbs) {
      t.box(beam, [x + s * (w - 1), y + h * 0.5, z + 4.836], [1.147, h - 0.187, 1.961])
      t.box(day, [x + s * (w - 1), y + h * 0.439, z + 5.869], [0.267, h * 0.684, 0.191])
    }
  } else {
    const n = Math.ceil(h / 4.5)
    for (let i = 0; i < n; i++) {
      const f = (h * i) / n
      t.box(frame, [x, y + f + 0.397, z + 4.867], [w * 2, 0.293, 1.254])
      t.beam(
        beam,
        [x - w + 1, y + f, z - 5.37],
        [x + w - 1, y + f + h / n - 0.591, z - 5.37],
        0.737,
        0.719,
      )
    }
    for (const s of limbs)
      t.pipe(zinc, [x + s * w, y + 0.245, z - 2.807], [x + s * w, y + h - 1.911, z - 2.807], 0.366, 7)
  }
}

function garden(b: Block) {
  const { g, detail, frame, accent, wall, beam, day, evening } = b
  const t = g.g
  // A lifted terrace shelters the procession of stalls below. Narrow
  // ceramic and canvas strips leave a real light well over the planting.
  apartments(
    b,
    17.822,
    [
      [29.143, 5, -11.032, 32, 10.679, 4.149],
      [35.134, 15, -13, 18.23, 7.19, 3.473],
    ],
    2,
  )
  mill(b, -29, -4, 9.418, 32.582, 6.271)
  truss(b, 0, 26.243, 21.226, 78.6, 5.341, 11, 4.718)
  if (!detail) {
    foil(
      g,
      [
        [-41, 31.573, -23, 22, 1.061],
        [-22, 33.012, -25, 25, 1.889],
        [-5, 34.181, -17, 24, 1.498],
      ],
      oxblood,
      accent,
      frame,
    )
    foil(
      g,
      [
        [7, 34.82, -13, 24, 1.219],
        [26, 36.191, -22, 26, 2.016],
        [42, 37.01, -13, 22, 1.133],
      ],
      wall,
      beam,
      frame,
    )
    for (const s of limbs) {
      const x = s * 35
      t.beam(beam, [x, 9.541, 15], [x + s * 2, 34.146 + 2.51 * s, 21.341], 2.051, 2.237)
      t.beam(frame, [x, 13.178, -12], [x + s * 4, 34.13 + 2.49 * s, -8], 2.28, 2.476)
      t.beam(accent, [x, 18.133, 8], [x - s * 11, 27.51 + 2.524 * s, 20], 1.198, 1.298)
    }
  } else {
    for (let j = 0; j < 7; j++) {
      const x = -25 + j * 7.731,
        y = 32.977 + 0.051 * x
      t.beam(frame, [x, y - 1.154, -9], [x, y + 0.371, 21.282], 0.735, 0.481)
      t.pipe(seam, [x, y, 17.634], [x, 23.74, 17.634], 0.087, 6)
      t.box(j % 2 ? day : evening, [x, 23.67, 17.63], [0.813, 1.297, 0.741])
    }
  }
  for (const s of limbs) {
    bed(b, s * 22, 18.228, 10.335, 18.496, s + 3)
    bed(b, s * 11, 18.248, 3.522, 13.17, s + 6)
  }
  veranda(b, 0, 18.421, 18.047, 73, 5.011, 1, true)
  marquee(b, -29, 29.916, 2.246, 14, 6.233, 0)
}

function commuter(b: Block) {
  const { g, detail, wall, frame, beam, day, accent, glass } = b
  const t = g.g
  mill(b, 30, 4, 10, 57, 8.042)
  mill(b, -33, -7, 8, 42, 7.193)
  if (!detail) {
    // Two tracks hold an inhabited signal gallery clear of the atrium.
    core(g, 0, -0.548, [
      [29, 41, 12, 5.7, frame],
      [31.6, 45, 13, 6.31, beam],
      [33.62, 47, 15, 7.431, accent],
      [41.6, 47, 15, 7.431, windows(tile.ribbon, tile.glazing, tile.offices, frame)],
      [43.739, 47.815, 15.533, 7.677, wall],
    ])
    spire(
      g,
      [
        [31, 30, 1, 11, 10],
        [37, 27, 2, 7, 9],
        [56, 23, -6, 5, 6],
        [61, 19, -9, 3.248, 4.117],
      ],
      oxblood,
      accent,
      glass,
    )
    for (const s of limbs) {
      t.beam(frame, [-23, 18, s * 6], [6, 34, s * 6], 4.492, 5.34)
      t.beam(day, [-22.81, 18.11, s * 8.631], [5.852, 33.919, s * 8.631], 0.471, 0.675)
      t.beam(beam, [34, 17, s * 10], [20, 35, s * 10], 3.169, 3.033)
      t.pipe(frame, [-23, 44, s * 9], [28, 60, 4 + s * 4], 0.487, 6)
    }
  } else {
    for (const s of limbs)
      for (let i = 0; i < 8; i++) {
        const x = -22 + 3.329 * i,
          y = 19 + 1.818 * i
        t.beam(beam, [x, y - 2.434, s * 8.617], [x + 2, y + 2, s * 8.67], 0.351, 0.265)
        const f = (x + 23) / 51
        t.pipe(zinc, [x, 43.53, s * 9], [x, 44 + f * 16, s * 9 + f * (4 - 5 * s)], 0.181, 6)
      }
  }
  truss(b, 0, 29, 15.171, 83.2, 4.431, 12)
  truss(b, 0, 43.948, -14.362, 79.776, 4.479, 9)
  veranda(b, 0, 42.916, 14.186, 50.11, 3.661, 1)
  marquee(b, 30, 46.1, 10.681, 29.184, 8.974, 1)
  marquee(b, -33, 29.76, -0.716, 18.661, 6.197, 3)
  hood(b, -7, -2, 23.917, 13.671, 49.143, 5.777)
}

function district(b: Block) {
  const { g, detail, frame, accent, wall, beam, day } = b
  const t = g.g
  apartments(
    b,
    17.611,
    [
      [39.557, -19, 1, 20.329, 17.893, 5.431],
      [55.419, -18, -1, 22.154, 16.232, 5.226],
      [73.733, -11, -5, 19.486, 14.173, 4.117],
    ],
    1,
  )
  apartments(
    b,
    17.851,
    [
      [33.383, 23, -1, 17.192, 17.22, 4.349],
      [48.456, 19, -3, 15.987, 16.122, 3.916],
      [62.343, 22, -6, 14.387, 11.175, 3.919],
    ],
    3,
  )
  mill(b, -11, -7, 63, 26, 7.433)
  mill(b, 1, 11, 10, 57, 5.816)
  marquee(b, 1, 48.086, 17.631, 27.326, 6.619, 0)
  marquee(b, -34, 34.714, 16.563, 25.21, 5.592, 1)
  for (const [x, y, z, w, n] of [
    [16, 24.13, 16.22, 19, 2],
    [-15, 32.415, 18.9, 20, 1],
    [22, 39.231, 13.12, 25, 5],
    [-17, 47.565, 15.233, 29, 8],
    [18, 53.75, 5.174, 19, 4],
    [-11, 62.538, 9.17, 26, 7],
  ]) {
    veranda(b, x, y, z, w, 3.343, n, n % 2 === 1)
  }
  truss(b, 14, 53.55, 7.12, 36.662, 6.67, 7)
  if (!detail) {
    for (const s of limbs) {
      t.beam(beam, [-15 + s * 9, 73, -8], [-13 + s * 6, 85, -8], 1.943, 2.343)
      t.beam(accent, [-11 + s * 6, 72.984, -4.851], [-11 + s * 6, 84.54, -4.851], 2.413, 2.786)
      t.beam(frame, [29 + s * 1.044, 33, 13], [31 + s * 2.163, 57, 4], 1.984, 1.856)
    }
    t.box(wall, [20, 63.087, -6], [19.742, 2.166, 12])
    t.box(day, [20, 63.42, 0.164], [18.517, 0.516, 0.412])
  } else {
    for (let j = 0; j < 7; j++) t.pipe(zinc, [14 + j * 2, 63, -9], [14 + j * 2, 65, -9], 0.544, 8)
  }
}

function market(b: Block) {
  const { g, detail, frame, accent, wall, day, evening } = b
  const t = g.g
  mill(b, -23, -6, 15, 36, 5.438)
  mill(b, 19, -11, 15, 30, 5.946)
  truss(b, -2, 26.754, 21.347, 77.738, 3.923, 9, -5.947)
  truss(b, 3, 28.036, -17.526, 78, 4.637, 8, 4.473)
  // Off-centre ridges let heat escape through high continuous slots.
  for (const [x, w, y, i] of [
    [-32, 13, 34, 1],
    [-7, 12, 32, 2],
    [13, 8, 30, 3],
    [31, 10, 29, 4],
  ]) {
    const section = (z: number, h: number): V[] => [
      [x - w, h - 4.2, z],
      [x + w * 0.33, h + 4.224, z],
      [x + w, h - 2.623, z],
      [x + w, h - 3.422, z],
      [x + w * 0.331, h + 2.361, z],
      [x - w, h - 5.433, z],
    ]
    if (!detail) {
      const m = i % 2 ? oxblood : wall
      const rib = (z: number, h: number) => {
        const q = section(z, h)
        // Split at the ridge to keep the exposed end caps convex.
        return [
          [q[0], q[1], q[4], q[5]],
          [q[1], q[2], q[3], q[4]],
        ]
      }
      const f = rib(25, y),
        r = rib(-21, y + 5)
      for (let j = 0; j < 2; j++) sweep(g, [f[j], r[j]], [m, frame, accent, frame], m)
      t.beam(frame, [x, 14.541, 17.549], [x + w * 0.33, y + 3.373, 18.647], 1.329, 1.283)
      t.beam(frame, [x, 11.279, -13], [x + w * 0.33, y + 7.218, -17.482], 1.464, 1.543)
      t.beam(
        i % 2 ? day : evening,
        [x - w, y - 4.198, 25.091],
        [x + w * 0.33, y + 4.224, 25.091],
        0.369,
        0.437,
      )
    } else {
      for (const z of [-14, -8, 1, 9, 17]) {
        const q = section(z, y + ((25 - z) * 5) / 46)
        t.beam(frame, q[5], q[4], 0.681, 0.777)
        t.beam(frame, q[4], q[3], 0.688, 0.626)
      }
    }
  }
  veranda(b, 1, 18.316, 18.144, 67, 5.146, 3, true)
  marquee(b, -23, 39.48, 0.573, 14.91, 8.654, 2)
  marquee(b, 19, 33.691, -4.604, 14.622, 7.547, 1)
  apartments(b, 17.883, [[27.441, 5, -3, 34.217, 13.421, 5.78]], 3)
}

export function copper(b: Block) {
  if (b.role === 0) garden(b)
  else if (b.role === 1) commuter(b)
  else if (b.role === 2) district(b)
  else market(b)
}
