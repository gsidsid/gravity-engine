import { type V, type Coating, Y } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import {
  type House,
  install,
  signs,
  bronze,
  zinc,
  oak,
  bark,
  seal,
  milk,
  moss,
  warm,
  cool,
} from '../commons/district'
import { type Section, type Cut, channel, joints, section } from './sections'

// Roof schedule, role × 10 + wing. Runs are measured in the lot frame,
// quarter turns about its centre. The strip along each cabin stays clear
// for foot traffic and all four outside gutters remain accessible.
type Room = [use: keyof typeof rooms, edge: number, left: number, right: number, depth: number]
const sites: Partial<Record<number, Room[]>> = {
  // Willow Mews. Stepped allotments fed by the collector above the pantry.
  0: [
    ['rill', 2, -2, 14.2, 4],
    ['arbor', 3, -6.7, 7.9, 3.23],
  ],
  3: [
    ['sluice', 1, -4.54, 4.42, 7.4],
    ['rill', 3, -4.64, 4.44, 3.21],
  ],
  4: [['rill', 2, -5.46, 9.5, 2.65]],
  // Lantern Steps. Two folding lookouts and the late dining terrace.
  10: [
    ['bar', 0, -12, 6.4, 3.16],
    ['stands', 1, -9.6, 6.8, 3.9],
  ],
  11: [['saloon', 2, -15.2, 9.8, 5.06]],
  13: [
    ['saloon', 1, -8.24, 6.46, 7.7],
    ['bar', 0, -14, 10, 2.97],
    ['stands', 2, -4.3, 15, 3.01],
  ],
  15: [['bar', 2, -6.23, 10.5, 2.25]],
  16: [['rill', 1, -6.88, -1.92, 1.92]],
  // Rill House. Two high collectors drain towards the cider works.
  21: [
    ['sluice', 1, -5.93, 6.2, 5.3],
    ['rill', 2, -7.52, 8.75, 2.11],
  ],
  22: [['stands', 0, -6.51, 4, 2.51]],
  24: [['bar', 2, -12, 15.1, 2.23]],
  26: [
    ['sluice', 2, -11.47, 1.3, 5.31],
    ['bar', 0, -14, 6, 1.6],
  ],
  // Spinners. Full-width drying frames and a sheltered reading stair.
  30: [
    ['weave', 1, -4.5, 6.8, 6.1],
    ['weave', 2, 5.9, 21, 3.91],
    ['bar', 0, -19, 16.2, 2.2],
  ],
  31: [
    ['weave', 1, -1.75, 5.1, 4.53],
    ['stands', 3, -4.72, 7.2, 2.2],
  ],
  32: [
    ['arbor', 3, -8.57, 8.59, 3.29],
    ['rill', 2, -10.5, 5.2, 4],
  ],
  34: [['weave', 3, -5, 8.7, 8.1]],
  35: [['bar', 0, -6, 11.98, 2.47]],
  // Alder Terrace. Trellised coffee gardens and a shaded long table.
  40: [
    ['arbor', 1, -13.5, -0.7, 7],
    ['weave', 2, -9.5, 16.81, 4],
  ],
  42: [['arbor', 2, 3.3, 19.3, 4]],
  44: [
    ['arbor', 0, -18.6, 10.51, 7],
    ['saloon', 2, -5.4, 17.52, 7],
  ],
  46: [['bar', 2, -2.4, 7.6, 1.63]],
  // Hearthside. Hot and cold baths, rest galleries and the school steps.
  50: [
    ['soak', 0, -18.9, 14, 5.21],
    ['stands', 1, -10.98, -3, 4],
    ['soak', 2, -25.1, -4.7, 5.21],
  ],
  52: [
    ['sluice', 2, -24.45, -8.4, 4],
    ['bar', 1, 1.72, 6.97, 3.2],
  ],
  53: [
    ['arbor', 3, -11, 13.5, 8.1],
    ['soak', 2, -14.2, 5, 8.15],
    ['rill', 0, -15.62, 14, 4],
  ],
  54: [
    ['stands', 0, -18.8, 11, 4],
    ['arbor', 2, -18, -3.7, 5.3],
  ],
  55: [
    ['saloon', 0, -8, 6.2, 6.39],
    ['soak', 2, -6.3, 13.1, 6.1],
  ],
  // Watermill. Twin recovery wheels at the tank house and kitchen.
  60: [
    ['wheel', 2, -4.24, 20, 4],
    ['stands', 1, 1.8, 12, 3.92],
  ],
  63: [
    ['sluice', 2, -14.5, 2.4, 6.2],
    ['arbor', 0, -16, 9.9, 6],
  ],
  64: [
    ['wheel', 0, -36, -12.3, 8.1],
    ['rill', 0, -10.2, 23.6, 4],
    ['sluice', 2, -24.2, -3.3, 7],
  ],
  65: [
    ['bar', 0, -12.86, 7, 4],
    ['saloon', 3, -9.53, 8.14, 7.49],
  ],
  // Bell Foundry. Tuned instruments and a raked gallery above the music hall.
  70: [
    ['bells', 3, 3.5, 11.1, 8],
    ['stands', 0, -26.2, -7.7, 3.15],
    ['bar', 0, -5.7, 14, 3.15],
  ],
  72: [
    ['weave', 1, -11.6, 11.75, 8],
    ['bells', 2, -24.97, -3.61, 5.3],
    ['stands', 0, -27.75, -5, 3.15],
  ],
  73: [
    ['arbor', 0, -31.7, -9.7, 5.25],
    ['rill', 0, -7.7, 13.8, 4],
    ['arbor', 2, 1, 24.6, 6.13],
    ['bar', 2, -17.92, -1.1, 3.3],
  ],
  74: [
    ['bells', 2, -9, 8.5, 3.28],
    ['stands', 0, -12, 6.3, 3.18],
  ],
  76: [
    ['bells', 1, -5.8, 0.6, 2.66],
    ['bar', 2, -6.65, 7.21, 1.6],
  ],
}

const pool = metal.glass(0x307575),
  reed = metal.grit(0x89935a),
  turf = metal.grit(0x365941)
const canvas = metal.grit(0xe2ba81),
  madder = metal.grit(0x9d4535),
  indigo = metal.grit(0x38566e)
const treads = metal.grit(0x996440)
const floor = 0.107
// Seat solid bases slightly inside the timber deck to avoid shared faces.
const bed = floor - 0.012
const vertical: [V, V, V] = [Y, [0, 0, 1], [1, 0, 0]]

// Low thresholds with a sloping toe, timbers spanning the short dimension.
// Close timber changes happen under hardware instead of across the whole roof.
function sill(s: Section, a: number, d: number) {
  const {
    d: { shadow },
  } = s
  channel(
    s,
    -a,
    a,
    [
      [-d, 0],
      [-d + 0.173, floor],
      [d - 0.029, floor],
      [d, 0],
    ],
    [bronze, treads, bark],
    shadow,
  )
  if (!s.fine) return
  for (const z of [-d + 0.245, d - 0.154]) {
    s.pad(oak, 0, floor, z, a * 2 - 0.075, 0.019, 0.105)
    s.pad(seal, 0, floor, z + 0.062, a * 2 - 0.087, 0.014, 0.013)
  }
}

function post(s: Section, x: number, z: number, y: number, r = 0.15) {
  const {
    pad,
    d: { iron },
    fine,
  } = s
  pad(iron, x, (floor + y) / 2, z, r, y - floor + 0.03, r)
  if (!fine) return
  pad(s.lip, x, 0.212, z, r + 0.123, 0.223, r + 0.117)
  pad(iron, x, 0.13, z, r + 0.215, 0.081, r + 0.187)
  for (const side of signs) pad(zinc, x + side * (r * 0.5 + 0.081), 0.185, z, 0.035, 0.042, 0.077)
}

// A weir bends round the low end of each raised bed. The channel and
// its cheeks share exact breakpoints, even through the angled sections.
function rill(s: Section, a: number, d: number) {
  const {
    fine,
    ice,
    dry,
    point,
    pad,
    d: { t, accent, concrete, clay, iron },
  } = s
  const n = a > 7 ? 3 : 2
  const stride = (2 * a - 0.32) / n
  const path: [number, number][] = []
  const z0 = -d + 0.77
  const water = ice ? s.glass : pool
  for (let j = 0; j < n; j++) {
    const l = -a + 0.16 + stride * j,
      r = l + stride - 0.17
    const z = z0 + [0.06, 0.47, 0.18][j]
    path.push([l, z], [r - 0.45, z])
    const top = [0.77, 1.052, 0.623][j],
      start = z + 0.57,
      end = d - 0.154
    const crop = ice ? s.glass : [moss, reed, turf][j]

    // A projecting terracotta coping, dark irrigation collar and planting ridge.
    channel(
      s,
      l,
      r,
      [
        [start + 0.14, bed],
        [start, top],
        [end, top],
        [end - 0.07, bed],
      ],
      [clay, iron, clay],
      concrete,
    )
    const y = Math.min(s.h - (ice ? 0.09 : 0.27), top + (ice ? 0.58 : 0.31))
    const lip = start + 0.113,
      back = end - 0.11
    channel(
      s,
      l + 0.11,
      r - 0.11,
      [
        [lip, top],
        [lip + 0.08, y - 0.12],
        [(lip + back) * 0.5, y],
        [back - 0.08, y - 0.09],
        [back, top],
      ],
      [crop, crop, ice ? s.glass : dry ? reed : turf, crop],
      ice ? iron : turf,
    )
    if (!fine) continue
    pad(accent, (l + r) * 0.5, top - 0.092, start + 0.03, r - l - 0.02, 0.083, 0.131, 0.012)
    if (ice) {
      joints(l + 0.15, r - 0.15, 1.41, (x) => {
        for (const side of signs) {
          const u = side < 0 ? lip + 0.08 : back - 0.08,
            h = y - (side < 0 ? 0.12 : 0.09)
          s.beam(zinc, [x, y + 0.007, (lip + back) * 0.5], [x, h + 0.007, u], 0.044)
          s.beam(iron, [x, h, u], [x, top, side < 0 ? lip : back], 0.045)
        }
      })
    } else {
      // Sprays with bent leaves, following the ridge, not a tiled field.
      joints(l + 0.38, r - 0.38, 0.64, (x, i) => {
        const z = (lip + back) * 0.5 + 0.117 * Math.sin(i * 2.88 + j)
        for (let u = 0; u < 5; u++) {
          const phi = 2.4 * u + i,
            dx = 0.24 * Math.cos(phi),
            dz = 0.213 * Math.sin(phi)
          const blade: V[] = [
            point(x, y - 0.13, z),
            point(x + dx * 0.7 + dz * 0.414, y + 0.115, z + dz * 0.7 - dx * 0.414),
            point(x + dx, y + 0.173 + 0.078 * Math.sin(phi * 3), z + dz),
            point(x + dx * 0.7 - dz * 0.414, y + 0.091, z + dz * 0.7 + dx * 0.414),
          ]
          t.face(blade, u % 2 ? reed : turf, Y)
        }
      })
    }
    s.pipe(
      bronze,
      [
        [l + 0.38, 0.245, z],
        [l + 0.38, top - 0.164, z],
        [l + 0.38, top - 0.164, start + 0.136],
      ],
      0.08,
      0.106,
    )
  }
  path.push([a - 0.13, path[path.length - 1][1]])
  for (let i = 1; i < path.length; i++) {
    const [x, p] = path[i - 1],
      [u, q] = path[i]
    const band = (m: Coating, y: number, z: number, h: number, v: number) => {
      t.face(
        [point(x, y, p + z), point(x, h, p + v), point(u, h, q + v), point(u, y, q + z)],
        m,
        v === z ? [0, 0, Math.sign(v) * (Math.abs(v) > 0.3 ? 1 : -1)] : Y,
      )
    }
    band(water, 0.207, -0.236, 0.207, 0.236)
    for (const k of signs) {
      band(concrete, bed, k * 0.365, 0.304, k * 0.365)
      band(s.lip, 0.304, k * 0.365, 0.304, k * 0.236)
      band(iron, 0.207, k * 0.236, 0.304, k * 0.236)
    }
  }
  for (const i of [0, path.length - 1]) {
    const [x, z] = path[i]
    pad(clay, x, 0.209, z, 0.138, 0.223, 0.739, 0.011)
  }
  if (!fine) return
  for (let i = 0; i < n; i++) {
    const [x, z] = path[2 * i]
    // Oak service bridge on bronze stringers at the irrigation take-off.
    for (const k of signs) pad(bronze, x + 1.022 + k * 0.365, 0.32, z, 0.068, 0.09, 1.04)
    for (let j = 0; j < 6; j++) pad(oak, x + 0.61 + 0.166 * j, 0.383, z, 0.153, 0.068, 1.122)
  }
}

// A single drinks rail or the staffed counter beneath a hydraulic canopy.
// Stools socket into the deck, leaving an uninterrupted aisled edge.
function counter(s: Section, a: number, z: number, seats = 6) {
  const {
    pad,
    fine,
    point,
    d: { t, iron, accent, signal },
  } = s
  channel(
    s,
    -a,
    a,
    [
      [z - 0.32, bed],
      [z - 0.387, 1.053],
      [z + 0.28, 1.053],
      [z + 0.24, bed],
    ],
    [accent, iron, bark],
    iron,
  )
  pad(oak, 0, 1.106, z - 0.1, 2 * a + 0.18, 0.137, 1.012, fine ? 0.034 : 0)
  if (!fine) return
  pad(signal, 0, 0.99, z - 0.408, 2 * a - 0.13, 0.033, 0.065)
  for (const k of signs) pad(bronze, k * (a - 0.126), 0.567, z - 0.356, 0.12, 0.953, 0.125, 0.014)
  // Runner and foot rail, supported at each bracket.
  t.pipe(bronze, point(-a + 0.084, 0.42, z - 0.535), point(a - 0.084, 0.42, z - 0.535), 0.028, 8)
  joints(-a + 0.105, a - 0.105, 2.15, (x) => pad(iron, x, 0.416, z - 0.403, 0.075, 0.079, 0.305))
  const count = Math.min(seats, Math.max(2, Math.floor((a * 2 - 1) / 0.92)))
  for (let j = 0; j < count; j++) {
    const x = (j - (count - 1) * 0.5) * 0.915,
      p = z - 0.895
    const hub = point(x, 0, p)
    t.turn(
      iron,
      hub,
      [
        [0.103, 0.202],
        [0.197, 0.061],
        [0.805, 0.061],
      ],
      7,
      vertical,
    )
    t.turn(
      bark,
      hub,
      [
        [0.776, 0.057],
        [0.832, 0.213],
        [0.914, 0.22],
        [0.914, 0],
      ],
      9,
      vertical,
    )
  }
  const tap = -a + 0.52
  s.pipe(
    zinc,
    [
      [tap, 1.155, z + 0.128],
      [tap, 1.566, z + 0.128],
      [tap, 1.566, z - 0.09],
      [tap, 1.473, z - 0.09],
    ],
    0.054,
    0.066,
  )
  pad(seal, tap, 1.184, z - 0.181, 0.486, 0.034, 0.438)
  for (let i = 0; i < 3; i++) {
    const x = tap + 0.77 + i * 0.225
    t.pipe(milk, point(x, 1.172, z + 0.085), point(x, 1.325, z + 0.085), 0.067, 10, 0.086)
    t.pipe(iron, point(x, 1.319, z + 0.085), point(x, 1.328, z + 0.085), 0.077, 10)
  }
}
function bar(s: Section, a: number, d: number) {
  // Leave a central passage at large dining halls. Even the longest
  // terrace has a serving point within a few steps of each entrance.
  if (a < 7.2) counter(s, a - 0.21, d - 0.471)
  else {
    const span = Math.min(5.3, (a - 1.29) * 0.5)
    for (const side of signs)
      install(s.d, side * (a - 0.263 - span), 0, 1, 0, () => counter(s, span, d - 0.471, 4))
    if (a > 14.7) counter(s, 2.381, d - 0.471, 3)
  }
  if (!s.fine || d < 1.4) return
  for (const k of signs) {
    const x = k * (a - 0.87),
      v = -d + 0.49
    post(s, x, v, 1.754, 0.095)
    s.pad(s.d.iron, x, 1.751, v, 0.424, 0.099, 0.386, 0.024)
    s.pad(warm, x, 1.692, v, 0.343, 0.04, 0.313)
  }
}

function saloon(s: Section, a: number, d: number) {
  const {
    fine,
    dry,
    ice,
    point,
    pad,
    beam,
    d: { t, iron, accent, signal },
  } = s
  const top = Math.min(3.62, s.h - 0.147),
    y = top - (ice ? 0.69 : 0.477),
    pivot = d * 0.224
  // Asymmetric leaves on a continuous spine. The weather lip of the
  // projecting blade folds back towards the entrance.
  const main: Cut[] = [
    [-d + 0.097, top - 0.23],
    [-d + 0.422, top],
    [pivot - 0.075, y],
    [pivot - 0.046, y - 0.178],
    [-d + 0.553, top - 0.235],
  ]
  const fin: Cut[] = [
    [pivot + 0.087, y - 0.015],
    [d - 0.215, top - 0.119],
    [d - 0.092, top - 0.292],
    [pivot + 0.087, y - 0.182],
  ]
  channel(
    s,
    -a + 0.061,
    a - 0.061,
    main,
    [accent, ice ? s.cap : dry ? canvas : milk, iron, bark],
    s.lip,
  )
  channel(s, -a + 0.415, a - 0.188, fin, [s.cap, accent, iron], s.lip)

  // Spine on transverse knee braces with an open view past the counter.
  pad(iron, 0, y - 0.152, pivot, 2 * a - 0.044, 0.273, 0.338)
  const count = Math.max(2, Math.round((2 * a - 0.9) / 7) + 1)
  for (let i = 0; i < count; i++) {
    const x = (2 * (i / (count - 1)) - 1) * (a - 0.64)
    post(s, x, pivot, y - 0.2, 0.204)
    const v = -d + 0.473
    beam(s.lip, [x, y - 0.181, pivot - 0.046], [x, top - 0.175, v], 0.173, 0.15)
    beam(s.lip, [x, y - 0.181, pivot + 0.046], [x, top - 0.246, d - 0.226], 0.152, 0.141)
    if (!fine) continue
    for (const side of signs) {
      const e = pivot + side * 1.22,
        h =
          y -
          0.207 +
          (side < 0
            ? ((top - 0.175 - (y - 0.181)) * 1.22) / (pivot - v)
            : ((top - 0.246 - (y - 0.181)) * 1.22) / (d - 0.226 - pivot))
      const shaft = (m: Coating, f: number, r: number) =>
        t.pipe(
          m,
          point(x, y - 0.979, pivot),
          point(x, y - 0.979 + (h - y + 0.979) * f, pivot + (e - pivot) * f),
          r,
          10,
        )
      shaft(zinc, 1, 0.043)
      shaft(iron, 0.592, 0.078)
      for (const [w, g] of [
        [pivot, y - 0.979],
        [e, h],
      ])
        t.pipe(bronze, point(x - 0.145, g, w), point(x + 0.145, g, w), 0.096, 10)
    }
    pad(accent, x, 0.789, pivot, 0.226, 0.643, 0.226, 0.012)
  }
  counter(s, a * 0.57, pivot - 0.614)
  if (!fine) return
  pad(signal, 0, top - 0.248, -d + 0.484, 2 * a - 1.29, 0.044, 0.138)
  for (const k of signs) {
    const x = k * (a - 0.95)
    beam(zinc, [x, y - 0.626, pivot + 0.174], [x, y - 0.374, pivot + 0.82], 0.045)
    pad(bark, x, y - 0.419, pivot + 0.815, 0.467, 0.144, 0.517, 0.031)
    pad(warm, x, y - 0.488, pivot + 0.815, 0.35, 0.074, 0.42)
  }
}

// Three convex cuts take the eye from water, over the apron and up the
// receiver. A narrow glazed collector in ice sits on the same plinth.
function sluice(s: Section, a: number, d: number) {
  const {
    fine,
    ice,
    pad,
    beam,
    point,
    glass,
    d: { t, concrete, iron, accent },
  } = s
  const top = Math.min(s.h - 0.119, 3.522)
  const e = -d + 0.16,
    lip = e + 0.51,
    p = d * 0.19,
    back = d - 0.17
  const high = top - 0.33
  channel(
    s,
    -a,
    a,
    [
      [e, 0],
      [lip, 0.678],
      [back, 0.678],
      [back - 0.21, 0],
    ],
    [concrete, ice ? glass : pool, concrete],
    s.d.shadow,
  )
  channel(
    s,
    -a + 0.27,
    a - 0.27,
    [
      [p, 1.36],
      [back - 0.274, top],
      [back, high],
      [p + 0.13, 1.158],
    ],
    [ice ? s.cap : bronze, accent, s.lip],
    iron,
  )
  const count = Math.ceil((2 * a) / (fine ? 5 : 8))
  for (let i = 0; i <= count; i++) {
    const x = (a - 0.527) * ((2 * i) / count - 1)

    beam(iron, [x, 0.659, p + 0.021], [x, high, back - 0.088], 0.174, 0.173)
    beam(iron, [x, 0.671, back - 0.411], [x, high, back - 0.121], 0.144)
    pad(s.lip, x, 0.975, p + 0.135, 0.256, 0.624, 0.263)
    if (fine) {
      pad(bronze, x, 0.771, back - 0.4, 0.282, 0.224, 0.312)
      pad(iron, x, 0.814, p + 0.127, 0.517, 0.283, 0.574)
      beam(zinc, [x, 1.36, p], [x, top, back - 0.274], 0.065, 0.081)
    }
  }
  pad(iron, 0, 1.258, p - 0.042, 2 * a - 0.498, 0.304, 0.228)
  pad(s.lip, 0, 0.691, lip, 2 * a - 0.12, 0.131, 0.141)
  for (const k of signs)
    pad(concrete, k * (a - 0.106), 0.697, (lip + back) * 0.5, 0.208, 0.188, back - lip + 0.027)
  if (!fine) return
  t.pipe(bronze, point(-a + 0.198, 1.24, p - 0.152), point(a - 0.198, 1.24, p - 0.152), 0.109, 12)
  joints(-a + 0.738, a - 0.738, 1.416, (x) => {
    const z = p - 0.491
    s.pipe(
      zinc,
      [
        [x, 1.236, p - 0.154],
        [x, 1.236, z],
        [x, 0.988, z],
      ],
      0.1,
      0.103,
    )
    pad(iron, x, 1.03, z, 0.148, 0.115, 0.153)
    if (!ice) t.pipe(pool, point(x, 0.995, z), point(x, 0.661, z), 0.033, 7, 0.021)
  })
  const x = -a + 0.254
  pad(iron, x, 0.813, p - 0.16, 0.218, 0.269, 0.306, 0.027)
  pad(cool, x, 0.829, p - 0.318, 0.131, 0.041, 0.028)
}

// South-facing drying comb. Full lengths of textile are trained over a
// brake roll and led down to a removable batten. Air gaps between bolts.
function weave(s: Section, a: number, d: number) {
  const {
    fine,
    ice,
    dry,
    h,
    point,
    pad,
    beam,
    d: { t, iron, trellis },
  } = s
  const z = -d * 0.49,
    e = d * 0.57,
    top = Math.min(3.643, h - 0.068),
    low = ice ? 1.491 : 0.791
  const dyes = dry ? [indigo, canvas, madder, milk] : [madder, milk, indigo, reed]
  const count = Math.max(2, Math.round((2 * a - 0.92) / (fine ? 2.67 : 3.92)))
  const run = (a * 2 - 0.667) / count
  const L = -a + 0.33
  for (let j = 0; j < count; j++) {
    const x = L + run * j + 0.057,
      r = x + run - 0.171
    const m = dyes[j % 4],
      y = low + (j % 3) * 0.219
    const path: Cut[] = fine
      ? [
          [e, top - 0.121],
          [e - 0.17, top - 0.127],
          [(z + 3 * e) * 0.25, y * 0.25 + top * 0.75 - 0.339],
          [(z + e) * 0.5, (top + y) * 0.5 - 0.378],
          [(3 * z + e) * 0.25, y * 0.75 + top * 0.25 - 0.21],
          [z, y],
        ]
      : [
          [e, top - 0.121],
          [(z + e) * 0.5, (top + y) * 0.5 - 0.371],
          [z, y],
        ]
    for (let k = 1; k < path.length; k++) {
      const [v, w] = path[k - 1],
        [p, q] = path[k]
      const cloth = (l: number, r: number, m: Coating) => {
        const strip = [point(l, w, v), point(l, q, p), point(r, q, p), point(r, w, v)]
        t.face(strip, m, Y)
        // Keep the back lit as cloth folds below the sightline.
        t.face(
          strip.map(([x, y, z]): V => [x, y - 0.018, z]),
          m,
          [0, -1, 0],
        )
      }
      if (fine) {
        cloth(x, x + 0.057, milk)
        cloth(x + 0.057, r - 0.31, m)
        cloth(r - 0.31, r - 0.246, milk)
        cloth(r - 0.246, r, m)
      } else cloth(x, r, m)
    }
    pad(trellis, (x + r) * 0.5, y, z, r - x + 0.211, 0.114, 0.128)
    for (const p of [x, r]) pad(iron, p, y * 0.5, z, 0.074, y, 0.077)
    if (fine)
      for (const p of [x + 0.104, r - 0.104]) {
        pad(bronze, p, y + 0.011, z, 0.074, 0.156, 0.156)
        pad(bronze, p, top - 0.12, e, 0.073, 0.239, 0.245)
      }
  }
  pad(iron, 0, top - 0.136, e, a * 2, 0.207, 0.216)
  const n = Math.ceil(a / (fine ? 3.34 : 4.51))
  for (let i = 0; i <= n; i++) {
    const x = (a - 0.217) * ((2 * i) / n - 1)
    // Props on the service side, well clear of the rolls.
    pad(trellis, x, (top - 0.166) * 0.5, e + 0.105, 0.151, top - 0.166, 0.147)
    beam(zinc, [x, 0.116, d - 0.181], [x, top - 0.751, e + 0.144], 0.108)
    if (fine) {
      t.pipe(bronze, point(x - 0.138, top - 0.136, e), point(x + 0.138, top - 0.136, e), 0.154, 12)
      pad(iron, x, 0.247, d - 0.176, 0.223, 0.305, 0.232)
    }
  }
}

// Coffee plot. Saw-cut ridge across pairs of inclined fruiting supports.
// A brass handrail faces the understory, shaded benches face out.
function arbor(s: Section, a: number, d: number) {
  const {
    fine,
    ice,
    dry,
    pad,
    beam,
    h,
    d: { iron, trellis },
  } = s
  const y = Math.min(3.212, h - 0.189),
    tip = -d * 0.913,
    p = d * 0.369,
    r = d - 0.156
  const n = Math.max(2, Math.round(a * (fine ? 0.511 : 0.35)))
  const l = a - 0.263
  const rise = ice ? 0.719 : 0.454
  const at = (v: number) => y - ((v - tip) / (p - tip)) * rise
  for (let i = 0; i <= n; i++) {
    const x = l * ((2 * i) / n - 1)
    beam(trellis, [x, 0.087, r - 0.112], [x, at(p), p], 0.174, 0.18)
    beam(trellis, [x, at(p), p], [x, y, tip], 0.177, 0.159)
    if (!fine) continue
    beam(
      iron,
      [x, at(p) - 0.981, p + ((r - 0.112 - p) * 0.981) / at(p)],
      [x, at(p - 0.814), p - 0.814],
      0.11,
    )
    pad(iron, x, 0.257, r - 0.129, 0.286, 0.351, 0.295)
    pad(bronze, x, at(p), p, 0.209, 0.217, 0.227)
    pad(warm, x, y - 0.092, tip + 0.134, 0.101, 0.058, 0.148)
  }
  const cover = ice ? s.glass : dry ? canvas : moss
  if (ice) {
    channel(
      s,
      -a + 0.065,
      a - 0.065,
      [
        [tip, y],
        [p, y - rise],
        [p, y - rise - 0.086],
        [tip, y - 0.086],
      ],
      [cover, trellis, cover],
      iron,
    )
  } else {
    // Full over the harvest table, loose green vine cap at the open end.
    const start = a * 0.224
    channel(
      s,
      -a + 0.07,
      start,
      [
        [tip, y],
        [p, y - rise],
        [p, y - rise - 0.12],
        [tip, y - 0.12],
      ],
      [cover, bark, turf],
      trellis,
    )
    for (let i = 0; i < 5; i++) {
      const v = tip + 0.092 + ((p - tip - 0.184) * i) / 4
      pad(trellis, (start + a) / 2 - 0.033, at(v), v, a - start - 0.062, 0.126, 0.166)
    }
  }
  channel(
    s,
    -a + 0.081,
    a - 0.081,
    [
      [p - 0.362, bed],
      [p - 0.411, 0.693],
      [r, 0.693],
      [r - 0.072, bed],
    ],
    [s.d.clay, turf, bark],
    iron,
  )
  pad(
    dry ? reed : moss,
    0,
    0.789,
    (r + p - 0.39) * 0.5,
    2 * a - 0.384,
    0.234,
    r - p + 0.184,
    fine ? 0.097 : 0,
  )
  if (d >= 2.4) counter(s, a * 0.586, p - 1.282)
  if (!fine) return
  for (let j = 0; j < n; j++) {
    const x = l * ((2 * (j + 0.5)) / n - 1)
    const v = tip + 0.119
    beam(iron, [x, at(v) - 0.059, v], [x, at(v) - 0.354, v], 0.029)
    pad(iron, x, at(v) - 0.353, v, 0.466, 0.088, 0.222)
    pad(s.d.signal, x, at(v) - 0.399, v, 0.354, 0.03, 0.184)
  }
  const z = p - 0.537
  for (const i of signs) post(s, i * (l - 0.095), z, 1.14, 0.084)
  pad(bronze, 0, 1.137, z, 2 * l - 0.046, 0.056, 0.09, 0.012)
  for (let j = 1; j < 6; j++) {
    const v = tip + (j * (p - tip)) / 6
    pad(s.lip, -a * 0.352, at(v) + 0.032, v, a * 1.091, 0.052, 0.066)
  }
}

// Timber stepped reading galleries. The edge handrail follows the rake,
// leaving a seat-height return at each landing.
function stands(s: Section, a: number, d: number) {
  const {
    fine,
    point,
    pad,
    d: { t, iron, signal },
  } = s
  const n = Math.max(2, Math.floor((2 * d - 0.442) / 0.87))
  const span = (2 * d - 0.733) / n,
    step = Math.min(0.308, (s.h - 1.25) / n)
  const last = d - 0.153
  const high = n * step + floor

  const foot = last - n * span
  for (let j = 0; j < n; j++) {
    const z = foot + j * span,
      y = floor + (j + 1) * step
    channel(
      s,
      -a + 0.11,
      a - 0.11,
      [
        [z, bed],
        [z, y],
        [z + span - 0.006, y],
        [z + span - 0.006, bed],
      ],
      [bark, j % 2 ? treads : oak, bark],
      s.d.clay,
    )
    // Two walking risers per sitting height, with the handrail aligned
    // to the side aisle instead of bisecting a seat.
    const lo = y - step - 0.007,
      half = y - step * 0.5
    channel(
      s,
      -a + 0.19,
      -a + 1.49,
      [
        [z - 0.345, lo],
        [z - 0.345, half],
        [z + 0.014, half],
        [z + 0.014, lo],
      ],
      [bark, oak, iron],
      iron,
    )
    if (!fine) continue
    const x = Math.min(a * 0.537, 3.64)
    pad(oak, 0, y + 0.016, z + 0.11, 2 * a - 0.219, 0.044, 0.242)
    pad(iron, 0, y - 0.076, z, 2 * x, 0.108, 0.065)
    for (const k of signs) pad(signal, k * (x - 0.19), y - 0.065, z - 0.036, 0.238, 0.031, 0.015)
  }
  const z = last - 0.081,
    y = high + 0.91
  pad(iron, 0, y, z, 2 * a - 0.24, 0.062, 0.087)
  joints(-a + 0.18, a - 0.18, fine ? 1.88 : 5.16, (x) => {
    pad(iron, x, high + 0.46, z, 0.069, 0.979, 0.069)
    if (fine) pad(bronze, x, high + 0.105, z, 0.111, 0.184, 0.113)
  })
  if (!fine) return
  for (const k of signs) {
    const x = k * (a - 0.18)
    const hand = (v: number, h: number) => point(x, h, v)
    t.pipe(bronze, hand(foot + 0.21, floor + 1.11), hand(z, y), 0.034, 10)
    pad(iron, x, floor + 0.549, foot + 0.21, 0.059, 1.117, 0.065)
  }
  for (const u of [0.265, 0.574]) pad(zinc, 0, high + u, z, 2 * a - 0.383, 0.027, 0.032)
}

// Raised open-air spa. Split the thermal basin with a warm stone
// partition. Alternating heat and cold are visible in the water colour.
function soak(s: Section, a: number, d: number) {
  const {
    fine,
    ice,
    pad,
    pipe,
    d: { iron, clay, concrete, signal },
  } = s
  const width = a - 0.142
  const e = -d + 1.351,
    r = d - 0.779
  const h = 0.649
  const divider = a * 0.297
  const spring = ice ? metal.glass(0x438593) : pool
  channel(
    s,
    -width,
    width,
    [
      [e - 0.165, 0],
      [e, h],
      [r, h],
      [r + 0.138, 0],
    ],
    [clay, spring, concrete],
    iron,
  )

  const side = r - e
  pad(s.glass, (divider + width) * 0.5, h + 0.019, (e + r) * 0.5, width - divider, 0.046, side)
  for (const x of [-width + 0.195, divider, width - 0.195])
    pad(concrete, x, h, (e + r) * 0.5, 0.434, 0.279, side + 0.345, fine ? 0.057 : 0)
  for (const z of [e, r]) pad(milk, 0, h + 0.012, z, 2 * width, 0.217, 0.277, fine ? 0.036 : 0)
  // Screen the neighbouring gallery, retaining views to the water.
  const z = r + 0.331
  const top = ice ? 2.656 : 2.325
  for (const k of signs) {
    const start = k < 0 ? -width : divider + 0.35,
      end = k < 0 ? divider - 0.635 : width
    const ledge = k < 0 ? top : top - 0.381
    channel(
      s,
      start,
      end,
      [
        [z - 0.093, bed],
        [z - 0.069, ledge],
        [z + 0.137, ledge],
        [z + 0.098, bed],
      ],
      [bark, oak, s.lip],
      iron,
    )
    if (!fine) continue
    joints(start + 0.147, end - 0.147, 1.76, (x) => {
      post(s, x, z - 0.035, ledge + 0.04, 0.154)
    })
    for (const f of [0.26, 0.73, 0.88])
      pad(oak, (start + end) * 0.5, ledge * f, z - 0.081, end - start + 0.018, 0.091, 0.075)
    pad(signal, (start + end) * 0.5, ledge - 0.096, z - 0.091, end - start - 0.138, 0.041, 0.085)
  }
  const depths = [0, 0.28, 0.56, 0.84]
  for (let j = 0; j < depths.length; j++) {
    const y = floor + 0.166 * (j + 1),
      z = e - 1.167 + depths[j]
    channel(
      s,
      -width,
      width,
      [
        [z, bed],
        [z, y],
        [z + 0.292, y],
        [z + 0.283, bed],
      ],
      [bark, oak, iron],
      iron,
    )
  }
  if (!fine) return
  for (const k of signs) {
    const x = divider + k * 0.45
    pipe(
      zinc,
      [
        [x, 0.169, e - 1.074],
        [x, 1.089, e - 1.074],
        [x, 1.62, e + 0.07],
        [x, 1.6, e + 0.54],
        [x, 0.625, e + 0.61],
      ],
      0.066,
      0.118,
    )
  }
  for (const x of [divider - 0.308, divider + 0.26]) {
    pad(bronze, x, 0.833, r - 0.081, 0.144, 0.186, 0.41, 0.014)
    pad(iron, x, 0.828, r - 0.289, 0.093, 0.061, 0.038)
  }
  for (const k of signs) pad(iron, k * (width - 0.36), 0.829, e - 0.135, 0.196, 0.115, 0.149, 0.025)
}

// Cross-flow recovery drum: paddles in an open headrace and a ring of
// bronze end shoes. The journal continues through both masonry bearings.
function wheel(s: Section, a: number, d: number) {
  const {
    fine,
    ice,
    pad,
    point,
    d: { t, iron, accent, concrete },
  } = s
  const radius = Math.min(1.43, d - 0.39)
  const y = radius + 0.516
  const x = -a * 0.328
  const span = Math.min(3.81, a * 0.413)
  const z = 0.041
  const cast = ice ? zinc : bronze
  channel(
    s,
    -a,
    a,
    [
      [-d, bed],
      [-d + 0.215, 0.59],
      [d - 0.215, 0.59],
      [d, bed],
    ],
    [concrete, pool, concrete],
    iron,
  )
  const at = (u: number, v: number, angle: number) =>
    point(x + u, y + v * Math.cos(angle), z + v * Math.sin(angle))

  for (const k of signs) {
    const q = x + k * (span + 0.361)
    const j = d * 0.67
    channel(
      s,
      q - 0.237,
      q + 0.237,
      [
        [-j, 0.581],
        [-0.52, y + 0.152],
        [0.52, y + 0.152],
        [j, 0.581],
      ],
      [s.lip, accent, iron],
      concrete,
    )
    t.pipe(iron, point(q - 0.295, y, z), point(q + 0.295, y, z), 0.336, fine ? 18 : 6)
    if (fine) {
      t.pipe(cast, point(q + k * 0.284, y, z), point(q + k * 0.377, y, z), 0.246, 14)
      t.pipe(zinc, point(q + k * 0.371, y, z), point(q + k * 0.427, y, z), 0.14, 10)
    }
    pad(s.lip, 0, 0.631, k * (d - 0.211), 2 * a - 0.09, 0.212, 0.281)
  }
  t.pipe(iron, at(-span - 0.3, 0, 0), at(span + 0.3, 0, 0), 0.188, fine ? 14 : 6)
  const n = fine ? 16 : 8
  for (let j = 0; j < n; j++) {
    const u = (j * Math.PI * 2) / n,
      v = ((j + 1) * Math.PI * 2) / n
    const inside = radius * (fine ? 0.665 : 0.73)
    const root = u - (fine ? 0.101 : 0.21)
    const normal: V = [0, -Math.sin(u), Math.cos(u)]
    const lip = [
      at(-span, radius, u),
      at(span, radius, u),
      at(span, inside, root),
      at(-span, inside, root),
    ]
    t.face(lip, j % 3 ? cast : accent, normal)
    t.face(
      lip.map(([a, b, c]): V => [a, b - 0.031 * normal[1], c - 0.031 * normal[2]]),
      iron,
      [0, -normal[1], -normal[2]],
    )
    for (const k of signs) {
      const rim = k * (span - 0.065)
      const a = at(rim, radius, u),
        b = at(rim, radius, v)
      t.beam(cast, a, b, 0.119, 0.125)
      if (j % (fine ? 4 : 2) === 0) t.beam(iron, at(rim, 0, 0), a, 0.112, 0.108)
      if (!fine) continue
      t.pipe(zinc, at(rim - 0.092, radius, u), at(rim + 0.092, radius, u), 0.044, 7)
      t.beam(iron, at(rim, inside, root), at(rim, inside, root + v - u), 0.087, 0.069)
    }
    if (fine) t.beam(s.lip, lip[0], lip[1], 0.059, 0.058)
  }
  // Third bearing encloses the alternator on the east bank.
  const drive = x + span + 0.791,
    end = a - 0.618
  t.pipe(iron, point(drive - 0.173, y, z), point(end, y, z), 0.143, fine ? 12 : 6)
  const h = y + 0.792
  channel(
    s,
    drive + 0.134,
    end,
    [
      [z - 0.781, 0.571],
      [z - 0.761, y + 0.371],
      [z - 0.336, h],
      [z + 0.357, h],
      [z + 0.743, y + 0.419],
      [z + 0.795, 0.571],
    ],
    [s.d.shadow, cast, s.cap, cast, iron],
    accent,
  )
  if (!fine) return
  t.pipe(iron, point(end - 0.1, y, z), point(end + 0.174, y, z), 0.512, 18)
  t.pipe(cast, point(end + 0.147, y, z), point(end + 0.241, y, z), 0.367, 18)
  t.pipe(iron, point(end + 0.222, y, z), point(end + 0.286, y, z), 0.27, 12)
  const back = drive + 0.351
  joints(back, end - 0.164, 0.733, (u) => {
    pad(cast, u, 1.419, z - 0.783, 0.079, 1.689, 0.145)
  })
  s.pipe(
    cast,
    [
      [back, h - 0.05, z],
      [back, h + 0.289, z],
      [end - 0.37, h + 0.289, z],
      [end - 0.37, h - 0.04, z],
    ],
    0.148,
    0.137,
  )
  pad(cool, (back + end) * 0.5, y + 0.119, z - 0.786, end - back - 0.272, 0.046, 0.066)
}

// A pentatonic chime with its own hanging length for each note.
// Offset the reflecting back and leave a low performance riser in front.
function bells(s: Section, a: number, d: number) {
  const {
    fine,
    h,
    pad,
    beam,
    point,
    d: { t, iron, accent, signal },
  } = s
  const top = Math.min(h - 0.164, 3.624)
  const rack = d * 0.318
  const low = top - 0.428
  const x0 = -a + 0.286,
    x1 = a - 0.368
  const l = x1 - x0
  const count = Math.min(fine ? 15 : 9, Math.max(5, Math.round(l / 0.885)))
  const head = (x: number) => low + (0.428 * (x - x0)) / l
  const cover = s.ice ? zinc : s.dry ? bronze : metal.turned(0xb59054)
  beam(cover, [x0 - 0.132, low, rack], [x1 + 0.133, top, rack], 0.204, 0.266)
  for (const x of [x0, x1]) {
    beam(iron, [x, 0.097, d - 0.198], [x, head(x), rack], 0.19, 0.186)
    beam(accent, [x, 0.081, rack - 0.786], [x, head(x), rack], 0.145, 0.154)
  }
  const riser = -d + 0.329
  channel(
    s,
    -a + 0.216,
    a - 0.216,
    [
      [riser - 0.207, 0],
      [riser, 0.34],
      [rack + 0.308, 0.34],
      [rack + 0.33, 0],
    ],
    [bark, oak, iron],
    accent,
  )
  const length = [1.0, 0.943, 0.864, 0.784, 0.733, 0.694, 0.654]
  for (let j = 0; j < count; j++) {
    const x = x0 + ((j + 0.5) * l) / count,
      y = head(x)
    const bottom = y - 0.383 - (low - 0.997) * length[j % length.length] * (j > 6 ? 0.804 : 1)
    const r = 0.147 - 0.008 * (j % length.length)
    const z = rack
    if (!fine) {
      pad(cover, x, (bottom + y) * 0.5, z, r * 1.7, y - bottom, r * 1.7)
      continue
    }
    const hub = point(x, 0, z)
    t.turn(
      iron,
      hub,
      [
        [y - 0.33, 0.031],
        [y - 0.064, 0.031],
      ],
      5,
      vertical,
    )
    t.turn(
      cover,
      hub,
      [
        [bottom, r * 1.36],
        [bottom + 0.153, r],
        [y - 0.358, r],
        [y - 0.286, 0.025],
      ],
      9,
      vertical,
    )
    t.turn(
      iron,
      hub,
      [
        [bottom - 0.105, 0],
        [bottom - 0.105, 0.048],
        [bottom + 0.019, 0.048],
        [bottom + 0.019, r * 1.34],
      ],
      6,
      vertical,
    )
    if (j % 3 === 1) pad(signal, x, y - 0.067, z - 0.133, 0.133, 0.046, 0.023)
  }
  if (!fine) return
  for (const x of [x0, x1]) {
    t.pipe(zinc, point(x, head(x), rack - 0.214), point(x, head(x), rack + 0.214), 0.102, 10)
    pad(iron, x, 0.127, d - 0.224, 0.338, 0.246, 0.346)
  }
  const v = -d + 0.161
  pad(bronze, 0, 0.201, v, a * 2 - 0.77, 0.056, 0.142)
  for (const k of signs) pad(signal, k * (a - 0.701), 0.191, v - 0.068, 0.237, 0.047, 0.045)
}
const rooms = { rill, saloon, bar, sluice, weave, arbor, soak, wheel, bells, stands }
// Ice requires extra headroom above the bridge under the Arbour.
// That moves its roof cabin and turns the longer trellis east.
const winterArbour: Room[] = [
  ['arbor', 1, -9.82, 4.2, 3.36],
  ['rill', 0, -10.4, 5.83, 4.07],
]

// Preserve the silhouette from the approach without carrying individual
// chimes, stools or supports out to the district horizon.
function horizon(s: Section, a: number, d: number, use: keyof typeof rooms) {
  const h = Math.min(s.h - 0.11, 3.4)
  const x = a - 0.12,
    z = d - 0.14
  switch (use) {
    case 'bar':
      return
    case 'stands':
      return channel(
        s,
        -x,
        x,
        [
          [-z, 0],
          [z, z * 0.33 + 0.28],
          [z, 0],
        ],
        [oak, s.d.iron],
        bark,
      )
    case 'rill':
      return channel(
        s,
        -x,
        x,
        [
          [0, 0],
          [0, 0.892],
          [z, 0.839],
          [z, 0],
        ],
        [s.d.clay, s.ice ? s.glass : moss, s.d.clay],
        s.d.shadow,
      )
    case 'soak':
      return channel(
        s,
        -x,
        x,
        [
          [-z + 0.85, 0],
          [-z + 1, 0.649],
          [z - 0.48, 0.649],
          [z, 0],
        ],
        [bark, pool, s.d.clay],
        s.d.shadow,
      )
    case 'saloon':
      return channel(
        s,
        -x,
        x,
        [
          [0, 0],
          [-z, h],
          [d * 0.224, h - 0.613],
          [z, h - 0.13],
        ],
        [s.d.iron, milk, s.cap, s.d.shadow],
        s.d.shadow,
      )
    case 'arbor':
      return channel(
        s,
        -x,
        x,
        [
          [-z, h - 0.1],
          [d * 0.369, h - 0.55],
          [z, 0],
          [d * 0.474, 0],
        ],
        [s.ice ? s.glass : s.dry ? canvas : moss, s.d.trellis, s.d.iron],
        s.d.shadow,
      )
    case 'weave':
      return channel(
        s,
        -x,
        x,
        [
          [-d * 0.49, 0.91],
          [d * 0.57, h],
          [d * 0.61, 0],
        ],
        [indigo, s.d.accent, bark],
        s.d.shadow,
      )
    case 'sluice':
      return channel(
        s,
        -x,
        x,
        [
          [d * 0.1, 0.58],
          [z, h],
          [z - 0.11, 0],
          [-z, 0],
          [-z + 0.32, 0.58],
        ],
        [bronze, s.d.iron, s.d.shadow, s.d.clay, pool],
        s.d.shadow,
      )
    case 'bells':
      return channel(
        s,
        -x,
        x,
        [
          [0, 0],
          [d * 0.318, h],
          [d * 0.427, h],
          [z, 0],
        ],
        [bronze, s.d.iron, bark],
        s.d.shadow,
      )
    case 'wheel':
      return channel(
        s,
        -x * 0.71,
        x * 0.14,
        [
          [-1.36, 0],
          [-1.36, 2.46],
          [-0.62, 3.1],
          [0.69, 3.1],
          [1.36, 2.46],
          [1.36, 0],
        ],
        [s.d.iron, bronze, s.d.accent, bronze, s.d.iron],
        s.lip,
      )
  }
}
const c = [1, 0, -1, 0],
  sn = [0, 1, 0, -1]
export function homeowners(b: House, w: number, r: number) {
  const address = b.d.role * 10 + b.index
  const runs = address === 32 && b.d.ice ? winterArbour : sites[address]
  if (!runs) return
  const s = section(b, w, r)
  for (const [use, k, left, right, depth] of runs) {
    const a = (right - left) * 0.5,
      u = (left + right) * 0.5,
      d = depth * 0.5
    const z = (k % 2 ? w : r) + 1.4 + d
    install(b.d, c[k] * u + sn[k] * z, c[k] * z - sn[k] * u, c[k], sn[k], () => {
      if (!s.mid) return horizon(s, a, d, use)
      sill(s, a, d)
      rooms[use](s, a, d)
    })
  }
}
