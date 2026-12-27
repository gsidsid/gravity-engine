// Sheltered hillside arcades, white fluted roofs and planted verandas.
// The open lantern at the ridge lights the public rooms from above.
import { limbs, core, windows, zinc } from '../../headhouses/section'
import { tile } from '../../port/kit'
import { type V, type Coating } from '../../vessel/geometry'
import { foil, spire, surface, type Chord } from '../terminal/profiles'
import { type Block, apartments, bed, hood, veranda } from './section'

// Long glass ridges change their width and the height of the sill with
// every roof station. The split fascia projects beyond the pressure wall.
function lantern(b: Block, stations: Chord[], ground: number, finish: Coating) {
  const { g, detail, wall, reveal, accent, frame, glass, day } = b
  const t = g.g
  if (!detail) {
    const canopy = stations.map(([x, ...profile], i): Chord => [
      x + (i === 0 ? -0.891 : i === stations.length - 1 ? 0.891 : 0),
      ...profile,
    ])
    foil(g, canopy, finish, accent, reveal)
  }
  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1],
      c = stations[i]
    const edge = ([x, y, z0, z1, h, r = 0]: Chord, s: number, f: number): V => {
      const z = s > 0 ? z1 - 3.361 : z0 + 2.983
      return [x, ground + (y - 0.139 * h + s * r * 0.345 - ground) * f, z * (0.918 + 0.082 * f)]
    }
    for (const k of limbs) {
      const point = (n: number, f: number, off = 0): V => {
        const p = edge(a, k, f),
          q = edge(c, k, f)
        return [p[0] + (q[0] - p[0]) * n, p[1] + (q[1] - p[1]) * n, p[2] + (q[2] - p[2]) * n + k * off]
      }
      if (!detail) {
        surface(g, glass, point(0, 0), point(1, 0), point(1, 1), point(0, 1), [0, 0, k])
        t.beam(wall, point(0, 0), point(0, 1), 0.961, 1.159)
        t.beam(accent, point(0, 0.46), point(1, 0.46), 0.708, 0.492)
        t.beam(frame, point(0, 0.96), point(1, 0.96), 0.788, 0.679)
        if (i === stations.length - 1) t.beam(wall, point(1, 0), point(1, 1), 0.893, 1.421)
      } else {
        for (const m of [0.231, 0.52, 0.803])
          t.beam(zinc, point(m, 0, 0.069), point(m, 1, 0.069), 0.217, 0.289)
        for (const n of [0.247, 0.664, 0.779])
          t.beam(frame, point(0, n, 0.053), point(1, n, 0.053), 0.194, 0.238)
        t.beam(day, point(0, 0.494, 0.083), point(1, 0.494, 0.083), 0.159, 0.376)
        const v = point(0.194, 0.657)
        t.beam(reveal, v, point(0.521, 0.96, 0.087), 0.317, 0.326)
      }
    }
    if (!detail)
      for (const k of limbs) {
        const station = k < 0 ? a : c
        if ((k < 0 && i > 1) || (k > 0 && i < stations.length - 1)) continue
        surface(
          g,
          frame,
          edge(station, 1, 0),
          edge(station, 1, 1),
          edge(station, -1, 1),
          edge(station, -1, 0),
          [k, 0, 0],
        )
      }
  }
}

function garden(b: Block) {
  const { g, detail, wall, accent, frame, beam, wood, glass } = b
  const t = g.g
  // The high eave is a folded leaf. A lower counter-roof crosses under
  // it and extends towards the afternoon terrace.
  lantern(
    b,
    [
      [-43, 22, -17, 16, 1.88, 1],
      [-27, 31, -24, 22, 3.73, 1.2],
      [-11, 36, -28, 25, 4.31, 1.8],
      [4, 35, -27, 20, 3.22, -1],
      [24, 26, -19, 9, 2.38, -2],
      [39, 22, -15, 6, 1.5, -1],
    ],
    17.27,
    wall,
  )
  if (!detail) {
    foil(
      g,
      [
        [-32, 20, -6, 22, 1.678],
        [-13, 21, -5, 27, 2.189],
        [11, 26, 1, 29, 3.246],
        [27, 30, -3, 28, 2.639],
        [41, 30, 1, 19, 1.433],
      ],
      wall,
      accent,
      wood,
    )
    spire(
      g,
      [
        [16, -14, -8, 9, 7],
        [33, -11, -11, 7, 6],
        [42, -5, -16, 3.84, 4],
      ],
      glass,
      beam,
      wall,
    )
    t.beam(frame, [38, 17.38, 11], [31, 29.221, 14], 1.679, 1.871)
    t.beam(wood, [21, 17.8, 11], [26, 29.01, 22], 1.435, 1.55)
    t.beam(beam, [6, 18, 17], [13, 25.37, 25], 1.361, 1.314)
    t.beam(frame, [-28, 17.374, 17], [-16, 34.89, 21], 1.463, 1.664)
    g.lamp([21, 25.11, 22.2], 0xffdca3, 2.193, -1)
  } else {
    for (let j = 0; j < 5; j++) {
      t.beam(
        wood,
        [3 + j * 6.449, 22.936 + j * 0.754, 25.766],
        [6 + j * 6.231, 25.421 + j * 1.267, 21.477],
        0.361,
        0.614,
      )
    }
    for (let j = 0; j < 4; j++) {
      t.beam(wood, [-13 + j * 2.3, 35, -13], [-8 + j * 1.736, 41.578, -15.11], 0.351, 0.596)
    }
  }
  veranda(b, -13, 18.282, 18.342, 41, 6.541, 1, true)
  veranda(b, 22, 18.301, 18.251, 27, 4.979, 2, true)
  bed(b, 23, 18.221, 14.77, 14.764, 4)
  bed(b, 8, 18.221, 11.234, 7.624, 5)
}

function station(b: Block) {
  const { g, detail, frame, glass, reveal, beam, accent, wall, day } = b
  const t = g.g
  apartments(
    b,
    17.9,
    [
      [31.6, 22, -4, 18, 14, 4.365],
      [41.74, 23, -8, 14, 11.4, 4.251],
    ],
    2,
  )
  if (!detail) {
    spire(
      g,
      [
        [9, -29, -6, 11, 15],
        [32, -26, -2, 13, 20],
        [52, -19, -2, 8, 14],
        [61, -15, -5, 5, 11],
        [67, -10, -9, 3.42, 6],
      ],
      wall,
      accent,
      glass,
    )
    spire(
      g,
      [
        [14, 2, -6, 13, 12],
        [31, 4, -5, 8, 9],
        [46, -3, -4, 4, 8],
      ],
      reveal,
      wall,
      accent,
    )
    core(g, -7, 0, [
      [28, 22, 10, 5.89, frame],
      [32, 27, 14, 7.1, beam],
      [33, 28, 16, 6.79, wall],
      [39, 28, 16, 6.79, windows(tile.ribbon, tile.glazing, tile.offices, frame)],
      [41, 26, 14, 5.42, accent],
    ])
    // High rail platform under a folded snow canopy. The positive and
    // negative slopes meet at different heights over the lift hall.
    foil(
      g,
      [
        [-47, 45, -18, 16, 1.12],
        [-30, 55, -22, 22, 3.27],
        [-19, 56, -24, 25, 4.271],
        [-6, 51, -23, 21, 3.09],
        [13, 43, -12, 11, 1.364],
      ],
      wall,
      accent,
      beam,
    )
    t.beam(beam, [-37, 19, -14], [-31, 53, -17], 2.817, 2.376)
    t.beam(day, [-31, 32.792, 15.826], [13, 32.792, 15.826], 0.47, 0.556)
    for (const k of limbs) {
      // Transfer between the two platforms, with a strip skylight over
      // each stair and a covered disembarkation at concourse level.
      t.beam(frame, [-11, 18.126, k * 13.526], [11, 33.167, k * 13.526], 2.091, 5.23)
      t.beam(accent, [-11, 20.428, k * 16.124], [11, 35.443, k * 16.124], 3.923, 0.831)
      t.beam(wall, [-11, 22.347, k * 13.537], [11, 37.377, k * 13.537], 0.687, 6.274)
    }
    core(g, -28, 0, [
      [39, 5.781, 12, 3, frame],
      [42, 8.571, 13, 3.43, wall],
      [47, 8.571, 13, 3.43, windows()],
      [48, 8.8, 13.3, 3.25, accent],
    ])
    for (const s of limbs) t.beam(wall, [12, 36, 11 * s], [-11, 51, 17 * s], 2.41, 2.36)
  } else {
    for (const s of limbs)
      for (let i = 0; i < 4; i++) {
        t.beam(
          frame,
          [-32 + 4.619 * i, 33, 15.841 * s],
          [-27 + 4.617 * i, 53.642, 16.279 * s],
          0.694,
          0.813,
        )
      }
    for (const z of [-11, -6, -1, 4, 9]) {
      t.beam(reveal, [-38, 18.24, z], [-23, 49.241, z - 3.558], 0.641, 0.592)
    }
    for (const k of limbs)
      for (let i = 0; i < 10; i++) {
        const x = -10 + i * 2.168,
          y = 18.745 + i * 1.493
        t.beam(reveal, [x, y, k * 15.924], [x + 1.657, y + 4.464, k * 16.126], 0.292, 0.261)
      }
    for (const x of [5, 14, 23])
      t.beam(accent, [x, 13.157, 18.415], [x + 6, 28.121, 8.699], 1.003, 1.133)
  }
  bed(b, 26, 41.752, 1.044, 12.473, 4)
  hood(b, 24, -10, 13.611, 8.84, 46.321, 5.524)
  veranda(b, 21, 31.626, 10.172, 25, 3.74, 3, true)
  veranda(b, -4, 32.991, 15.613, 27, 4.057, 2, true)
}

function hotel(b: Block) {
  const { g, detail, wall, frame, beam, accent, reveal, day } = b
  const t = g.g
  apartments(
    b,
    17.991,
    [
      [39.168, -20, -1, 21.21, 19.1, 6.47],
      [55.366, -22, -5, 17.1, 15.91, 5.882],
    ],
    1,
  )
  apartments(
    b,
    17.728,
    [
      [36.84, 20, -4, 19.53, 19.146, 5.68],
      [58.142, 24, -5, 17.244, 17.154, 5.963],
      [72.41, 22, -8, 15.34, 14.773, 5.314],
      [82.46, 18, -10, 11.063, 11.067, 4.671],
    ],
    4,
  )
  for (const [x, y, z, w, n] of [
    [-20, 27.4, 18.101, 29, 4],
    [-23, 39.171, 18.1, 31, 3],
    [-22, 47.256, 10.91, 27, 6],
    [20, 29.53, 15.146, 29, 1],
    [24, 36.864, 15.146, 25, 2],
    [24, 49.4, 12.154, 26.4, 7],
    [21, 58.17, 12.154, 25, 4],
    [22, 72.45, 6.77, 20, 5],
  ]) {
    veranda(b, x, y, z, w, 3.826, n, n % 2 === 1)
  }
  if (!detail) {
    spire(
      g,
      [
        [16, 1, -12, 7.447, 14],
        [55, 3, -10, 7.82, 11.18],
        [79, 6, -10, 4.985, 8.259],
        [86, 10, -11, 3.866, 5.879],
      ],
      beam,
      accent,
      wall,
      frame,
    )
    foil(
      g,
      [
        [-5, 79, -14, -5, 1.18],
        [7, 84, -24, 3, 2.489],
        [22, 83, -25, 8, 2.274],
        [37, 77, -17, 4, 1.072],
      ],
      wall,
      accent,
      frame,
    )
    t.beam(day, [5.684, 24.27, 1.146], [7, 69.39, -1.846], 0.638, 1.014)
    core(g, 0, 8, [
      [48, 16, 5, 2, frame],
      [50, 19, 7, 3, wall],
      [55, 19, 7, 3, windows()],
      [56, 20, 7.138, 2.71, wall],
    ])
  } else {
    for (let i = 0; i < 6; i++) {
      const y = 19 + i * 6.1
      t.beam(reveal, [-0.6, y, 2.417], [7.21, y + 3.4564, 2.831], 0.62, 0.81)
      t.beam(frame, [5.688, y, 2.812], [-1.172, y + 3.199, 2.764], 0.29, 0.781)
    }
  }
  hood(b, 16, -11, 12.717, 11.781, 89, 7.617)
  hood(b, -22, -8, 14.735, 12.739, 61.772, 7.886)
  bed(b, -24, 55.381, 4.2, 17.93, 5)
}

function arcade(b: Block) {
  const { g, detail, wall, reveal, wood, accent, frame, glass } = b
  const t = g.g
  apartments(
    b,
    17.641,
    [
      [30.926, -7, -12, 32, 11, 4.607],
      [42.749, -19, -13, 18, 9.22, 3.926],
    ],
    3,
  )
  hood(b, -20, -13, 15.147, 11.974, 51, 8.716)
  const peaks = [
    [-30, 34],
    [-2, 30],
    [26, 37],
  ]
  for (const [x, h] of peaks) {
    if (!detail) {
      foil(
        g,
        [
          [x - 13.9, 19, -12, 19, 1.33],
          [x - 5.1, h, -16, 24, 2.168],
          [x + 2, h - 1, -11, 26, 2.103],
          [x + 14.9, 23, -4, 26, 1.381],
        ],
        wall,
        accent,
        wood,
      )
      spire(
        g,
        [
          [13, x + 3, 8, 5, 7],
          [h - 1, x - 1, 5, 3, 4],
        ],
        frame,
        reveal,
        glass,
      )
      t.beam(wood, [x - 7, 13, 18], [x - 4, h - 0.81, 21], 1.173, 1.376)
      t.beam(wood, [x + 10, 13, 17], [x + 1, h - 1.7, 22], 1.182, 1.343)
      t.beam(wood, [x - 5, h - 1.74, 21], [x + 6, h - 5, 21], 0.986, 1.05)
    } else {
      for (let j = 0; j < 6; j++) {
        const a = (j + 0.19) / 6
        t.beam(
          wood,
          [x - 6 + 11 * a, 18.188, 20.014],
          [x - 6 + 11 * a, h - 2.22 - a * 2, 21.611],
          0.32,
          0.421,
        )
      }
    }
    bed(b, x, 18.217, 15.344, 12.62, 2)
  }
  veranda(b, 0, 18.332, 18.271, 71.31, 4.363, 3, true)
}

export function alpine(b: Block) {
  if (b.role === 0) garden(b)
  else if (b.role === 1) station(b)
  else if (b.role === 2) hotel(b)
  else arcade(b)
}
