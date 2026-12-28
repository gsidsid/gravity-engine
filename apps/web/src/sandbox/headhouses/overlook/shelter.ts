import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { letters } from '../../frontage/sign'
import { metal, milled, captive, formedTube } from '../../port/metalwork'
import { type V, type Coating, X, Y, Z } from '../../vessel/geometry'
import { limbs, skin, core, web, zinc, brass, cool, warm, loom } from '../section'

// Top of roof across the building, from west wall to east. The canyon
// station is asymmetric with a leeward monitor and deep overhang. The
// alpine hall carries a continuous laminated bow and the polar station
// has two steep shoulders, sheltered behind heated outboard buttresses.
type Slice = [x: number, top: number]
const drawings: Record<PortTheme, Slice[]> = {
  badlands: [
    [-8.91, 4.84],
    [-7.61, 5.3],
    [-5.27, 5.38],
    [-4.71, 5.14],
    [-2.49, 4.21],
    [1.88, 4.21],
    [3.68, 4.65],
    [7.41, 4.65],
    [8.91, 4.01],
  ],
  alpine: [
    [-8.94, 3.19],
    [-8.22, 3.73],
    [-6.8, 4.44],
    [-5.31, 4.83],
    [-3.46, 5.16],
    [-1.54, 5.31],
    [0, 5.34],
    [1.54, 5.31],
    [3.46, 5.16],
    [5.31, 4.83],
    [6.8, 4.44],
    [8.22, 3.73],
    [8.94, 3.19],
  ],
  ice: [
    [-8.86, 3.02],
    [-7.83, 4.82],
    [-6.94, 5.33],
    [-3.27, 5.33],
    [-2.53, 4.72],
    [2.53, 4.72],
    [3.27, 5.33],
    [6.94, 5.33],
    [7.83, 4.82],
    [8.86, 3.02],
  ],
}
function elevation(theme: PortTheme, x: number) {
  const stations = drawings[theme]
  for (let i = 1; i < stations.length; i++) {
    const [a, p] = stations[i - 1],
      [b, q] = stations[i]
    if (x <= b) return p + ((q - p) * (x - a)) / (b - a)
  }
  return stations[stations.length - 1][1]
}

function roof(g: Works, theme: PortTheme, close: boolean) {
  const t = g.g,
    { white, dark, accent } = skin[theme]
  const timber = metal.grit(0x8e6748),
    soffit = theme === 'alpine' ? timber : dark
  const lamp = theme === 'ice' ? warm : cool
  const section: [number, number, Coating][] = [
    [5.12, -0.161, white],
    [5.39, 0, white],
    [12.58, 0, white],
    [12.86, -0.163, accent],
    [12.86, -0.258, loom],
    [12.77, -0.325, zinc],
    [12.68, -0.325, dark],
    [12.63, -0.507, white],
    [12.47, -0.63, soffit],
    [5.77, -0.63, white],
    [5.6, -0.511, loom],
    [5.6, -0.367, accent],
    [5.32, -0.367, white],
    [5.12, -0.244, white],
  ]
  const cut = ([x, h]: Slice): V[] => section.map(([z, y]) => [x, h + y, z])
  const stations = drawings[theme]
  let prev = cut(stations[0])
  for (const [i, [x, h]] of stations.entries()) {
    const ring = cut([x, h])
    if (i) {
      const [a, b] = stations[i - 1]
      for (const [k, [z, y, coat]] of section.entries()) {
        const j = (k + 1) % section.length
        // Fold the two light tracks directly into the distant soffit.
        // Endpoints follow exactly the same roof survey as the near trays.
        if (!close && k === 8) {
          const strip = [z, 12.004, 11.896, 6.081, 5.973, section[j][0]]
          for (let n = 1; n < strip.length; n++) {
            const u = strip[n - 1],
              v = strip[n]
            t.face(
              [
                [a, b + y, u],
                [x, h + y, u],
                [x, h + y, v],
                [a, b + y, v],
              ],
              n % 2 ? coat : lamp,
              [0, -1, 0],
            )
          }
          continue
        }
        t.face([prev[k], ring[k], ring[j], prev[j]], coat, [0, section[j][0] - z, y - section[j][1]])
      }
      // Lean the light tray back from the lip. The fixture never protrudes
      // past the ends of the roof or coincides with the sheet below it.
      if (close) {
        for (const v of [6.027, 11.95]) {
          t.beam(loom, [a, b - 0.677, v], [x, h - 0.677, v], 0.13, 0.202)
          t.beam(lamp, [a, b - 0.744, v], [x, h - 0.744, v], 0.044, 0.108)
        }
        for (const v of [7.14, 10.83]) t.beam(zinc, [a, b + 0.024, v], [x, h + 0.024, v], 0.081, 0.114)
        for (const v of [6.53, 11.34])
          t.beam(accent, [a, b - 0.644, v], [x, h - 0.644, v], 0.079, 0.058)
      }
    }
    if (!i || i === stations.length - 1) {
      const normal: V = [i ? 1 : -1, 0, 0]
      const cap = (...ids: number[]) =>
        t.face(
          ids.map((n) => ring[n]),
          dark,
          normal,
        )
      cap(0, 1, 2, 3, 4, 5, 6, 11, 12, 13)
      cap(11, 6, 7, 8, 9, 10)
    }
    prev = ring
  }
}

// Broad, ramped architraves, side counterforts and plinths form a room
// around the waiting benches, rather than a canopy perched on four sticks.
function gallery(g: Works, theme: PortTheme, s: number, close: boolean) {
  const t = g.g,
    { white, dark, accent } = skin[theme]
  const ice = theme === 'ice',
    dry = theme === 'badlands'
  const x = s * 7.45,
    h = elevation(theme, x) - 0.51,
    support = dry ? accent : white
  const depth = ice ? 0.78 : dry ? 0.61 : 0.458
  const lamp = ice ? warm : cool
  core(g, x, 9, [
    [0, 0.73, 3.62, 0.37, loom],
    [0.128, 0.73, 3.62, 0.37, zinc],
    [0.293, 0.67, 3.54, 0.291, white],
    [0.491, 0.61, 3.47, 0.253, dark],
  ])
  web(g, support, x, depth, [
    [0.31, 5.73],
    [0.31, 6.91],
    [h, 7.63],
    [h, 6.17],
  ])
  web(g, support, x, depth, [
    [0.31, 11.39],
    [0.31, 12.29],
    [h, 11.98],
    [h, 10.63],
  ])
  web(g, dark, x, depth + 0.04, [
    [h - 0.41, 6.31],
    [h - 0.41, 11.83],
    [h, 11.83],
    [h, 6.31],
  ])
  web(g, accent, x, depth + 0.067, [
    [0.484, 6.3],
    [0.484, 11.93],
    [0.849, 11.93],
    [0.849, 6.3],
  ])
  for (const v of [6.4, 11.72]) {
    const u = x + s * (depth * 0.5 + 0.024)
    const tip = v < 9 ? 6.73 : 11.46
    t.beam(loom, [u, 0.62, v], [u, h - 0.34, tip], 0.134, 0.187)
    t.beam(lamp, [u + s * 0.079, 0.83, v], [u + s * 0.079, h - 0.49, tip], 0.038, 0.072)
  }
  if (dry) {
    // Raking ceramic fins across the windward lightwell block afternoon
    // sun. Their two flanges share the same top and bottom channels.
    for (let k = 0; k < 9; k++) {
      const z = 7.01 + k * 0.439
      t.beam(white, [x + s * 0.264, 0.771, z], [x + s * 0.264, h - 0.39, z + 0.39], 0.247, 0.197)
    }
  } else if (!ice) {
    web(g, metal.grit(0x8d6341), x, 0.291, [
      [0.73, 7.34],
      [0.73, 7.91],
      [h - 0.32, 10.47],
      [h - 0.32, 10.11],
    ])
  } else {
    for (const z of [7.76, 8.36, 9.67, 10.31]) {
      t.beam(accent, [x, 0.71, z], [x, h - 0.35, z], 0.082, 0.111)
      if (close) t.pipe(brass, [x + s * 0.086, 0.83, z], [x + s * 0.086, h - 0.37, z], 0.032, 9)
    }
  }
  const height = elevation(theme, 2.74 * s) - 0.55
  web(g, dark, 2.74 * s, 0.382, [
    [0.024, 11.27],
    [0.024, 12.44],
    [height, 12.26],
    [height, 11.55],
  ])
  core(g, 5.09 * s, 11.78, [
    [0, 2.425, 0.634, 0.12, loom],
    [0.119, 2.429, 0.63, 0.124, zinc],
    [0.8, 2.407, 0.57, 0.123, white],
    [0.928, 2.439, 0.641, 0.131, accent],
    [1.001, 2.41, 0.614, 0.13, dark],
  ])
  for (const q of [3.48, 4.54, 5.6, 6.66]) {
    const u = q * s,
      v = elevation(theme, u) - 0.53
    if (close) t.pipe(zinc, [u, 0.927, 11.783], [u, v, 11.783], 0.061, 10)
    else
      t.turn(
        zinc,
        [u, 0, 11.783],
        [
          [0.927, 0.073],
          [v, 0.073],
        ],
        4,
        [Y, Z, X],
        Math.PI / 4,
        Math.PI * 2.25,
        true,
      )
  }
  g.lamp([5.16 * s, elevation(theme, 5.16 * s) - 0.92, 6.027], warm[0], 1.678, -1)
  if (!close) return
  for (const k of [-1, 0, 1]) {
    const u = s * 5.09 + k * 1.43
    milled(t, loom, [u, 0.473, 12.388], 1.284, 0.441, 0.114, 0.048, 0.014, 3)
    for (let j = -2; j <= 2; j++) t.box(zinc, [u, 0.468 + j * 0.073, 12.447], [1.137, 0.021, 0.052])
  }
  for (const v of [6.05, 11.96])
    for (let j = 0; j < 4; j++) {
      const y = 0.99 + j * 0.402
      const f = (y - 0.31) / (h - 0.31)
      const z = v === 6.05 ? v + 0.45 * f : v - 0.39 * f
      t.pipe(
        zinc,
        [x + s * (depth * 0.5 - 0.016), y, z],
        [x + s * (depth * 0.5 + 0.046), y, z],
        0.054,
        9,
      )
    }
}

export function windbreak(g: Works, theme: PortTheme) {
  const m = metal.clear(theme === 'ice' ? 0x598196 : 0x577171)
  for (const s of limbs) {
    const x = s * 7.45,
      h = elevation(theme, x) - 0.91
    g.g.face(
      [
        [x, 0.741, 6.55],
        [x, h, 7.21],
        [x, h, 11.384],
        [x, 0.741, 11.667],
      ],
      m,
      [s, 0, 0],
    )
    const breaks = [2.75, 3.48, 4.54, 5.6, 6.66, 7.34]
    for (let i = 1; i < breaks.length; i++) {
      const a = s * breaks[i - 1],
        b = s * breaks[i],
        z = 11.782
      g.g.face(
        [
          [a, 0.987, z],
          [b, 0.987, z],
          [b, elevation(theme, b) - 0.608, z],
          [a, elevation(theme, a) - 0.608, z],
        ],
        m,
        [0, 0, 1],
      )
    }
  }
}

export function canopy(g: Works, theme: PortTheme, close: boolean) {
  const { dark, accent } = skin[theme],
    t = g.g
  roof(g, theme, close)
  for (const s of limbs) {
    gallery(g, theme, s, close)
    // A two-sided arrival totem always faces its public approach.
    const z = 9 + s * 2.73,
      h = 3.04
    const h0 = elevation(theme, 2.06) - 0.63
    for (const i of limbs) {
      const u = i * 2.06
      if (close) {
        t.pipe(zinc, [u, h + 0.262, z], [u, h0 + 0.07, z], 0.06, 12)
        t.pipe(loom, [u, h + 0.238, z], [u, h + 0.482, z], 0.098, 10)
      } else
        t.turn(
          zinc,
          [u, 0, z],
          [
            [h + 0.417, 0.098],
            [h + 0.482, 0.06],
            [h0 + 0.07, 0.06],
          ],
          5,
          [Y, Z, X],
        )
    }
    if (close) milled(t, dark, [0, h, z], 4.72, 0.876, 0.296, 0.171, 0.036, 4)
    else
      t.loft(
        dark,
        [
          [-0.148, 2.36, 0.438, 0.13],
          [0.148, 2.36, 0.438, 0.13],
        ],
        [0, h, z],
        [Z, X, Y],
      )
    t.box(accent, [0, h + 0.378, z], [4.296, 0.071, 0.326])
    const face = z + 0.156 * s,
      down: V = [0, -1, 0],
      right: V = [s, 0, 0]
    letters(g, 'CLIFF', [-0.637 * s, h, face], right, down, 0.407, 0xf3dcba, true, theme)
    letters(
      g,
      theme === 'alpine' ? '01' : theme === 'ice' ? '02' : '03',
      [1.394 * s, h, face],
      right,
      down,
      0.436,
      0x88e6ed,
      true,
      theme,
    )
    t.box(warm, [0.684 * s, h, face], [0.035, 0.415, 0.041])
    if (close) for (const i of limbs) t.pipe(zinc, [i * 2.135, h, z], [i * 2.135, h, face], 0.043, 12)
  }
  const crown = elevation(theme, 0) - 0.63
  t.beam(loom, [0, crown - 0.072, 6.41], [0, crown - 0.072, 11.59], 0.175, 0.279)
  for (const i of limbs)
    t.beam(warm, [i * 0.077, crown - 0.167, 6.55], [i * 0.077, crown - 0.167, 11.45], 0.043, 0.051)
  g.lamp([0, crown - 0.195, 9], 0xffd097, 1.88, -1)
}

// A formed bench with a recessed kick, open footwell and eased shoulder.
// The subframe and arm sockets follow the shell instead of the wall.
export function terrace(g: Works, theme: PortTheme, close: boolean) {
  const { dark, white, accent } = skin[theme]
  const t = g.g,
    ice = theme === 'ice'
  const seat = metal.enamel(theme === 'alpine' ? 0x7f5840 : ice ? 0x9a6651 : 0x636965)
  const trace: [number, number][] = [
    [0.397, -0.294],
    [0.453, -0.342],
    [0.503, -0.324],
    [0.506, -0.218],
    [0.46, 0.091],
    [0.478, 0.158],
    [0.561, 0.197],
    [0.871, 0.248],
    [0.957, 0.306],
    [0.952, 0.359],
    [0.888, 0.402],
    [0.516, 0.301],
    [0.417, 0.231],
    [0.378, 0.133],
  ]
  const draw = (x: number, half: number) => {
    const outer = (s: number): V[] => trace.map(([h, z]) => [x + s * half, h, z])
    const l = outer(-1),
      r = outer(1)
    // Use a paired open strip through the deep bend, keeping the void
    // below the seat and behind its fascia completely unobstructed.
    for (let i = 0; i < l.length; i++) {
      const j = (i + 1) % l.length
      const n: V = [0, l[j][2] - l[i][2], l[i][1] - l[j][1]]
      t.face([l[i], r[i], r[j], l[j]], i >= 10 ? dark : seat, n)
    }
    for (const s of limbs) {
      const p = s < 0 ? l : r
      const strip = [
        [0, 1, 2, 3, 13],
        [3, 4, 13],
        [4, 5, 12, 13],
        [5, 6, 12],
        [6, 11, 12],
        [6, 7, 10, 11],
        [7, 8, 9, 10],
      ]
      for (const row of strip)
        t.face(
          row.map((j) => p[j]),
          dark,
          [s, 0, 0],
        )
    }
  }
  if (close) for (let j = -2; j <= 2; j++) draw(0.63 * j, 0.303)
  else draw(0, 1.563)
  t.box(loom, [0, 0.322, 0.039], [3.36, 0.16, 0.232])
  for (const s of limbs) {
    web(g, dark, s * 1.229, 0.126, [
      [0, -0.213],
      [0, 0.262],
      [0.351, 0.211],
      [0.351, -0.101],
    ])
    t.box(zinc, [s * 1.229, 0.035, 0.024], [0.26, 0.07, 0.551])
    if (!close) continue
    for (const v of limbs)
      t.pipe(brass, [1.228 * s, 0.064, v * 0.178], [1.228 * s, 0.119, v * 0.178], 0.033, 8)
    for (const k of [1.609, 0.951]) {
      const x = s * k
      formedTube(
        t,
        white,
        [
          [x, 0.244, 0.066],
          [x, 0.384, -0.181],
          [x, 0.671, -0.182],
          [x, 0.671, 0.233],
          [x, 0.569, 0.286],
        ],
        0.034,
        0.064,
        10,
      )
      t.pipe(accent, [x, 0.681, -0.109], [x, 0.681, 0.151], 0.042, 10)
      // Form the socket on the visible side of the bench rail. The stock
      // fastener faces +Z, so turn its complete solid towards the court.
      const first = t.pos.length
      captive(t, [0, 0.313, 0], 0.04)
      for (let i = first; i < t.pos.length; i += 3) {
        t.pos[i] = x - t.pos[i]
        t.pos[i + 2] = -0.076 - t.pos[i + 2]
        t.norm[i] *= -1
        t.norm[i + 2] *= -1
      }
    }
  }
  if (close) t.box(ice ? warm : cool, [0, 0.249, -0.062], [2.314, 0.031, 0.043])
}
