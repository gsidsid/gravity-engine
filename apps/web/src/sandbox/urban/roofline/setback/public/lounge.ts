import type { Terrace } from '../lot'
import { bronze, cool, down, level, milk, oak, seal, signs, zinc, Y } from '../../../commons/district'
import { metal } from '../../../../port/metalwork'
import { type V } from '../../../../vessel/geometry'
import { sweep } from '../../../terminal/profiles'
import {
  amber,
  ash,
  brass,
  bronzeWood,
  cinnabar,
  hood,
  indigo,
  placard,
  sail,
  settle,
  slab,
  slate,
  vertical,
} from './fittings'
import { spray, tree } from './grove'

const paper = metal.grit(0xc7c7b2)
const coffee = metal.grit(0x492417)
const felt = metal.grit(0x4a5c54)

function saucer(s: Terrace, x: number, y: number, z: number) {
  const { t } = s.d
  t.turn(
    milk,
    [x, y, z],
    [
      [0, 0],
      [0, 0.073],
      [0.013, 0.094],
      [0.02, 0.093],
      [0.017, 0.044],
      [0.021, 0.04],
      [0.124, 0.057],
      [0.128, 0.052],
      [0.031, 0.032],
      [0.023, 0],
    ],
    10,
    vertical,
  )
  t.pipe(coffee, [x, y + 0.103, z], [x, y + 0.11, z], 0.047, 9)
  t.beam(milk, [x + 0.04, y + 0.104, z], [x + 0.084, y + 0.076, z], 0.014, 0.017)
  t.beam(milk, [x + 0.084, y + 0.076, z], [x + 0.035, y + 0.041, z], 0.016, 0.017)
}

function bistro(s: Terrace, x: number, z: number, course: number) {
  const { d } = s,
    { t, box, fine } = d
  if (!fine) {
    box(slate, x, 0.389, z, 0.113, 0.778, 0.116)
    box(d.trellis, x, 0.762, z, 1.086, 0.067, 0.601)
    for (const k of signs) {
      box(slate, x + k * 0.834, 0.218, z, 0.122, 0.436, 0.122)
      box(felt, x + k * 0.834, 0.455, z, 0.443, 0.082, 0.472)
      box(ash, x + k * 1.043, 0.638, z, 0.047, 0.389, 0.449)
    }
    return
  }
  t.turn(
    slate,
    [x, 0, z],
    [
      [0, 0],
      [0, 0.257],
      [0.033, 0.247],
      [0.083, 0.114],
      [0.169, 0.063],
      [0.647, 0.063],
      [0.697, 0.18],
      [0.709, 0],
    ],
    10,
    vertical,
  )
  t.loft(
    oak,
    [
      [0.685, 0.284, 0.516, 0.102],
      [0.746, 0.316, 0.552, 0.102],
      [0.789, 0.304, 0.543, 0.113],
    ],
    [x, 0, z],
    vertical,
  )
  for (const k of signs) {
    const a = x + k * 0.834
    t.turn(
      d.iron,
      [a, 0, z],
      [
        [0, 0],
        [0, 0.196],
        [0.049, 0.177],
        [0.094, 0.049],
        [0.365, 0.049],
        [0.427, 0.179],
        [0.44, 0],
      ],
      9,
      vertical,
    )
    slab(s, felt, a, 0.455, z, 0.443, 0.082, 0.472, 0.161, 0, 0.023)
    for (const v of signs) {
      t.beam(
        brass,
        [a + k * 0.096, 0.416, z + v * 0.146],
        [a + k * 0.213, 0.749, z + v * 0.146],
        0.026,
        0.027,
      )
    }
    // The ends of the bentwood back wrap toward the diner. The two
    // spindle ends enter its underside, clear of the seat cushion.
    const shell: V[][] = [-1, -0.69, 0, 0.69, 1].map((u) => {
      const dx = a + k * (0.22 - 0.067 * u * u)
      return [
        [dx - k * 0.021, 0.683, z + u * 0.226],
        [dx + k * 0.007, 0.682, z + u * 0.226],
        [dx + k * 0.044, 0.842 - 0.025 * u * u, z + u * 0.239],
        [dx + k * 0.016, 0.845 - 0.025 * u * u, z + u * 0.239],
      ]
    })
    sweep(d.g, shell, [bronzeWood, ash, bronzeWood, ash], bronzeWood)
  }
  if (course === 1) {
    t.pipe(d.clay, [x + 0.076, 0.789, z], [x + 0.076, 0.934, z], 0.072, 9, 0.105)
    spray(s, [x + 0.076, 0.933, z], 0.187, 0.198, 1.2)
    return
  }
  if (course === 2) return
  saucer(s, x - 0.289, 0.789, z + 0.086)
  const corner: V = [x + 0.119, 0.792, z - 0.113]
  t.face(
    [
      corner,
      [x + 0.358, 0.792, z - 0.061],
      [x + 0.314, 0.792, z + 0.145],
      [x + 0.071, 0.792, z + 0.092],
    ],
    paper,
    Y,
  )
}

// Counter over a back run of cold drawers. Four tensioned corners pull
// the fabric against one another, leaving the customer side open.
export function buffet(s: Terrace) {
  const { d, a, r } = s,
    { t, box, mid, fine } = d
  const left = -a + 0.411,
    end = left + Math.min(a + 0.781, 10.774)
  const rear = -Math.min(2.258, r - 0.349),
    edge = Math.min(2.321, r - 0.389)
  const x = (left + end) / 2
  const dye = d.ice ? cinnabar : d.dry ? sail : indigo
  const top = (u: number, v: number): V => {
    const a = u * 2 - 1,
      b = v * 2 - 1
    return [
      left + (end - left) * u - 0.112 * a * (1 - b * b),
      3.137 + 0.414 * a * b - 0.194 * (2 - a * a - b * b),
      rear + (edge - rear) * v - 0.264 * b * (1 - a * a),
    ]
  }
  const n = fine ? 8 : mid ? 4 : 2
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = top(i / n, j / n),
        b = top((i + 1) / n, j / n),
        c = top((i + 1) / n, (j + 1) / n),
        e = top(i / n, (j + 1) / n)
      const outer = i === 0 && n > 2 ? bronzeWood : dye
      t.face([a, b, c], outer, Y)
      t.face([c, e, a], outer, Y)
      if (mid) {
        const lining = ([x, y, z]: V): V => [x, y - 0.012, z]
        const q = lining(a),
          u = lining(b),
          h = lining(c),
          v = lining(e)
        t.face([q, u, h], sail, [0, -1, 0])
        t.face([h, v, q], sail, [0, -1, 0])
        if (i === 0) t.face([a, e, v, q], d.iron, [-1, 0, 0])
        if (i === n - 1) t.face([b, c, h, u], d.iron, [1, 0, 0])
        if (j === 0) t.face([a, b, u, q], d.iron, [0, 0, -1])
        if (j === n - 1) t.face([e, c, h, v], d.iron, [0, 0, 1])
      }
      if (!fine) continue
      if (i === 0) t.pipe(slate, a, e, 0.018, 6)
      if (i === n - 1) t.pipe(slate, b, c, 0.018, 6)
      if (j === 0) t.pipe(slate, a, b, 0.018, 6)
      if (j === n - 1) t.pipe(slate, e, c, 0.018, 6)
    }
  for (const i of [0, 1])
    for (const j of [0, 1]) {
      const [u, y, v] = top(i, j)
      if (!mid) {
        d.flat(slate, u, (y + 0.151) / 2, v, 0.174, y + 0.151)
        continue
      }
      box(d.iron, u, (y + 0.132) / 2, v, 0.126, y + 0.132, 0.136, fine ? 0.021 : 0)
      if (fine) {
        t.pipe(bronze, [u, y - 0.063, v], [u, y + 0.028, v], 0.123, 9)
        box(zinc, u, 0.105, v, 0.281, 0.21, 0.283, 0.041)
        t.beam(d.p.frame, [u, 0.134, v], [u + (i ? -0.22 : 0.22), 0.066, v], 0.069, 0.096)
      }
    }
  const w = end - left - 1.174
  const z = rear + 0.696
  const span = a - 0.153 - end
  if (r > 4.25) tree(s, end + 0.568 * span, -r + 1.542, 1.271, 2.13)
  if (!mid) {
    box(d.p.frame, x, 0.492, z, w, 0.984, 0.972)
    t.face(level(end + 0.689, Math.min(a - 0.241, end + 2.722), 0.795, -0.272, 0.281), oak, Y)
    return
  }
  box(seal, x, 0.064, z - 0.041, w - 0.162, 0.128, 0.811)
  slab(s, d.p.frame, x, 0.553, z, w, 0.874, 0.972, 0.132)
  slab(s, oak, x, 1.024, z + 0.034, w + 0.213, 0.094, 1.171, 0.186, 0, 0.019)
  box(slate, x, 0.894, z + 0.517, w - 0.164, 0.103, 0.094)
  t.face(level(x - 0.45 * w, x + 0.45 * w, 0.838, z + 0.506, z + 0.546), amber, down)
  box(d.iron, x, 2.355, rear, end - left + 0.059, 0.123, 0.16)
  box(d.p.glass, x, 1.789, rear, w - 0.212, 0.846, 0.057)
  box(d.p.frame, x, 2.252, rear, w - 0.116, 0.114, 0.138)
  for (const k of signs) {
    t.beam(
      d.iron,
      [x + k * (w * 0.5 - 0.106), 0.677, z - 0.303],
      [x + k * (w * 0.5 - 0.106), 2.345, rear],
      0.107,
      0.072,
    )
    t.beam(zinc, [x + k * 0.842, 2.356, rear], [x + k * 0.842, 2.339, z + 0.642], 0.053, 0.066)
  }
  hood(s, x, 2.345, z + 0.55, 1.865)
  const diners = Math.min(3, Math.max(1, Math.floor(span / 3.178)))
  for (let j = 0; j < diners; j++)
    bistro(s, end + (span * (j + 0.5)) / diners, j === 1 ? 0.413 : Math.max(-0.53, rear + 0.791), j)
  if (!fine) return
  const v = z + 0.522
  const trays = Math.max(3, Math.floor(w / 0.921))
  for (let j = 0; j < trays; j++) {
    const u = x + w * ((j + 0.5) / trays - 0.5)
    box(j === 0 ? bronzeWood : d.p.flank, u, 0.474, v - 0.022, w / trays - 0.066, 0.669, 0.071, 0.023)
    box(brass, u, 0.683, v + 0.031, 0.216, 0.033, 0.084)
  }
  placard(s, 'GALLEY', x, 2.267, rear + 0.097, 1.322, amber)
  // Pressure brewer, steam wand, a cup and a short stack of serving trays.
  const m = x - w * 0.286
  box(slate, m, 1.124, z, 0.689, 0.104, 0.624, 0.021)
  box(cinnabar, m, 1.417, z - 0.218, 0.702, 0.568, 0.211, 0.034)
  box(d.p.rib, m, 1.646, z, 0.732, 0.225, 0.639, 0.056)
  for (const k of signs) {
    t.pipe(zinc, [m + k * 0.128, 1.508, z + 0.137], [m + k * 0.128, 1.556, z + 0.137], 0.081, 9)
    t.pipe(slate, [m + k * 0.128, 1.526, z + 0.137], [m + k * 0.158, 1.521, z + 0.357], 0.026, 8)
  }
  t.pipe(zinc, [m + 0.289, 1.561, z + 0.209], [m + 0.31, 1.28, z + 0.353], 0.015, 7)
  saucer(s, m - 0.113, 1.176, z + 0.122)
  for (let j = 0; j < 4; j++)
    slab(s, paper, x + w * 0.262, 1.086 + 0.038 * j, z, 0.48, 0.039, 0.314, 0.052)
  // Open pickup shelf with a glazed backing and lacquer serving bowls.
  slab(s, slate, x, 1.137, z, 1.598, 0.137, 0.774, 0.105)
  slab(s, ash, x, 1.743, z - 0.117, 1.575, 0.061, 0.581, 0.126)
  for (const k of signs) {
    box(brass, x + k * 0.706, 1.458, z - 0.268, 0.036, 0.565, 0.043)
    t.beam(brass, [x + k * 0.706, 1.186, z + 0.325], [x + k * 0.706, 1.73, z + 0.122], 0.036, 0.032)
  }
  box(d.p.glass, x, 1.461, z - 0.269, 1.395, 0.536, 0.021)
  box(bronzeWood, x, 1.239, z + 0.322, 1.424, 0.059, 0.027)
  t.face(level(x - 0.613, x + 0.613, 1.709, z - 0.052, z + 0.014), amber, down)
  for (let j = -1; j <= 1; j++) {
    const p: V = [x + j * 0.414, 1.205, z + (j ? -0.091 : 0.064)]
    t.turn(
      j ? cinnabar : milk,
      p,
      [
        [0, 0],
        [0, 0.073],
        [0.066, 0.164],
        [0.119, 0.179],
        [0.122, 0.167],
        [0.054, 0.115],
        [0.034, 0],
      ],
      10,
      vertical,
    )
  }
  if (w < 6.7) return
  // Twin chilled-water dispensers, with a shared drip tray slightly
  // proud of the counter and a high spout clear of a refill bottle.
  const fill = x + w * 0.415
  slab(s, slate, fill, 1.095, z + 0.047, 0.834, 0.058, 0.512, 0.111)
  for (let i = -4; i <= 4; i++) box(zinc, fill + i * 0.081, 1.126, z + 0.163, 0.018, 0.009, 0.164)
  for (const k of signs) {
    const a = fill + k * 0.188
    t.turn(
      k > 0 ? brass : d.p.rib,
      [a, 1.113, z - 0.094],
      [
        [0, 0],
        [0, 0.111],
        [0.033, 0.107],
        [0.092, 0.057],
        [0.328, 0.057],
        [0.403, 0.146],
        [0.644, 0.146],
        [0.665, 0.134],
        [0.682, 0.093],
        [0.682, 0],
      ],
      12,
      vertical,
    )
    t.pipe(zinc, [a, 1.581, z + 0.017], [a, 1.581, z + 0.168], 0.042, 10)
    t.pipe(seal, [a, 1.59, z + 0.147], [a, 1.496, z + 0.147], 0.027, 10)
    t.pipe(bronze, [a, 1.607, z + 0.126], [a, 1.741, z + 0.186], 0.019, 8)
    t.pipe(k > 0 ? ash : zinc, [a, 1.692, z + 0.163], [a, 1.76, z + 0.196], 0.038, 10)
  }
  placard(s, 'REFILL', fill, 2.306, rear + 0.088, 0.944, cool)
}

function desk(s: Terrace, x: number, z: number, w: number, quiet: boolean) {
  const { d } = s,
    { box, t, fine } = d
  const desk = z + 0.512,
    seat = desk + 0.784
  slab(s, quiet ? oak : ash, x, 0.763, desk, w, 0.089, 0.756, 0.127, 0, 0.012)
  for (const k of signs)
    t.beam(
      d.iron,
      [x + k * (w * 0.5 - 0.243), 0, desk - 0.171],
      [x + k * (w * 0.5 - 0.174), 0.747, desk - 0.061],
      0.241,
      0.062,
    )
  slab(s, felt, x, 0.448, seat, 0.608, 0.119, 0.517, 0.138, 0, 0.041)
  if (!fine) {
    box(d.p.frame, x, 0.209, seat, 0.184, 0.418, 0.183)
    d.flat(felt, x, 0.722, seat + 0.256, 0.612, 0.617)
    return
  }
  t.turn(
    d.p.frame,
    [x, 0, seat],
    [
      [0, 0],
      [0, 0.248],
      [0.041, 0.228],
      [0.082, 0.071],
      [0.326, 0.061],
      [0.405, 0.217],
      [0.433, 0],
    ],
    8,
    vertical,
  )
  for (const k of signs) {
    const a = x + k * 0.282
    t.beam(bronze, [a, 0.431, seat + 0.112], [a, 0.815, seat + 0.254], 0.038, 0.041)
    slab(s, bronzeWood, a, 0.645, seat + 0.027, 0.061, 0.046, 0.415, 0.026)
    box(nickel, a, 0.557, seat - 0.124, 0.031, 0.194, 0.044)
  }
  // Reclined wool shell in a bent timber cradle.
  const hoops: V[][] = [-1, -0.79, 0, 0.79, 1].map((u) => {
    const f = seat + 0.255 - 0.064 * u * u
    return [
      [x + u * 0.289, 0.528, f - 0.041],
      [x + u * 0.289, 0.528, f + 0.034],
      [x + u * 0.308, 1.041 - 0.062 * u * u, f + 0.134],
      [x + u * 0.308, 1.047 - 0.062 * u * u, f + 0.066],
    ]
  })
  sweep(d.g, hoops, [bronzeWood, ash, felt, felt], bronzeWood)
  // Some booths have a raked microfilm reader, the others a bound atlas.
  const k = x - 0.144
  if (!quiet) {
    slab(s, slate, k, 0.831, desk, 0.693, 0.053, 0.473, 0.064)
    t.beam(bronze, [k, 0.839, desk - 0.038], [k, 1.086, desk - 0.243], 0.044, 0.246)
    box(d.p.frame, k, 1.114, desk - 0.171, 0.644, 0.443, 0.104, 0.032)
    box(paper, k, 1.124, desk - 0.121, 0.548, 0.332, 0.018)
    for (let i = 0; i < 6; i++)
      d.flat(bronzeWood, k + 0.073, 1.212 - 0.038 * i, desk - 0.109, i === 5 ? 0.194 : 0.279, 0.009)
    d.flat(d.p.glass, k - 0.156, 1.144, desk - 0.109, 0.134, 0.177)
    for (const side of signs)
      t.pipe(
        brass,
        [k + side * 0.207, 0.854, desk + 0.119],
        [k + side * 0.207, 0.907, desk + 0.119],
        0.069,
        10,
      )
  } else {
    box(cinnabar, k, 0.822, desk + 0.031, 0.464, 0.029, 0.304, 0.011)
    for (const dir of signs) {
      const b = k + dir * 0.055
      const end = k + dir * 0.213
      t.face(
        [
          [k, 0.832, desk - 0.107],
          [b, 0.858, desk - 0.107],
          [b, 0.858, desk + 0.166],
          [k, 0.832, desk + 0.166],
        ],
        paper,
        Y,
      )
      t.face(
        [
          [b, 0.858, desk - 0.107],
          [end, 0.843, desk - 0.107],
          [end, 0.843, desk + 0.166],
          [b, 0.858, desk + 0.166],
        ],
        milk,
        Y,
      )
    }
  }
  t.beam(bronze, [x + 0.477, 0.806, desk - 0.242], [x + 0.477, 1.193, desk - 0.127], 0.037, 0.037)
  t.beam(zinc, [x + 0.477, 1.191, desk - 0.129], [x + 0.29, 1.226, desk + 0.036], 0.038, 0.031)
  slab(s, brass, x + 0.29, 1.217, desk + 0.036, 0.251, 0.038, 0.094, 0.042)
  t.face(level(x + 0.205, x + 0.375, 1.194, desk + 0.006, desk + 0.069), amber, down)
}
const nickel = metal.turned(0xa9b1b2)

// Reading niches alternate the deeper shadow and the high clerestory
// along one side of the terrace. Leave a continuous approach outboard.
export function carrels(s: Terrace) {
  const { d, a, r } = s,
    { t, box, mid, fine } = d
  const n = a > 12 ? 4 : a > 7.31 ? 3 : 2
  const gap = Math.min(0.73, a * 0.088)
  const unit = Math.min(4.571, (2 * a - 0.588 - (n - 1) * gap) / n)
  const center = -(n - 1) * 0.5 * (unit + gap)
  const back = -Math.min(2.411, r - 0.293)
  for (let i = 0; i < n; i++) {
    const x = center + i * (unit + gap)
    const tall = i % 2 === 0
    const z = back + (tall ? 0 : Math.min(0.668, (r - 1.55) * 0.538))
    const w = unit * 0.5 - 0.092
    const top = tall ? 3.096 : 2.714
    const m = tall ? d.p.rib : d.trellis
    if (!mid) {
      t.face(
        [
          [x - w, top, z],
          [x + w, top, z],
          [x + w, top + 0.346, z + 1.989],
          [x - w, top + 0.346, z + 1.989],
        ],
        m,
        Y,
      )
      d.flat(d.iron, x, top / 2, z, unit - 0.182, top)
      t.face(
        [
          [x - w, 0, z],
          [x - w, top, z],
          [x - w, top + 0.346, z + 1.989],
          [x - w, 0, z + 1.989],
        ],
        d.p.frame,
        [-1, 0, 0],
      )
      continue
    }
    // An acoustic liner protects one end of the desk. The other opens to
    // a side light over the low return, with a daylight slot above.
    const f = z + 1.984
    if (fine) {
      box(d.p.frame, x, 0.646, z, 2 * w, 1.292, 0.181)
      box(d.p.frame, x, (top + 2.429) * 0.5, z, 2 * w, top - 2.429, 0.181)
      for (const k of signs) box(d.p.frame, x + k * (w - 0.101), 1.861, z, 0.201, 1.141, 0.182)
      box(d.p.glass, x, 1.862, z + 0.039, 2 * w - 0.371, 1.147, 0.041)
      slab(s, bronzeWood, x, 1.274, z + 0.102, 2 * w - 0.436, 0.053, 0.291, 0.058)
    } else {
      box(d.p.frame, x, top * 0.5, z, 2 * w, top, 0.181)
      d.flat(d.p.glass, x, 1.862, z + 0.112, 2 * w - 0.285, 1.137)
    }
    for (const k of signs) {
      const high = k < 0 === tall
      const side = x + k * (w - 0.121)
      if (high) {
        // A swept wind cheek shelters the records and returns under
        // the upturned edge of the canopy at the front of the recess.
        t.loft(
          felt,
          [
            [0, 0.794, 0.073, 0, 0.794],
            [0.865, 0.852, 0.062, 0, 0.852],
            [top - 0.531, 0.675, 0.059, 0, 0.675],
            [top - 0.132, 0.864, 0.063, 0, 0.864],
          ],
          [side, 0, z],
          vertical,
        )
      } else {
        slab(s, d.clay, side, 0.451, z + 0.883, 0.143, 0.901, 1.748, 0.067)
      }
      if (fine) {
        t.beam(brass, [side, 0.542, f - 0.372], [side, top + 0.129, f - 0.249], 0.059, 0.073)
        t.beam(bronzeWood, [side, top - 0.151, z], [side, top + 0.126, f - 0.159], 0.092, 0.152)
        if (high) {
          t.beam(ash, [side, top - 0.195, z + 0.033], [side, top - 0.037, f - 0.266], 0.277, 0.102)
        } else {
          slab(s, ash, side, 0.917, z + 0.817, 0.237, 0.071, 1.448, 0.091)
        }
      }
    }
    if (fine) {
      // Split the lip into a thin folded metal return above a timber
      // soffit. Roll both corners back to open the view between desks.
      const deck: V[][] = [-1, -0.968, -0.892, 0.892, 0.968, 1].map((u) => {
        const a = x + u * (w + 0.049)
        const roll = Math.max(0, Math.abs(u) - 0.892) * 2.42
        return [
          [a, top - 0.171, z - 0.127],
          [a, top + 0.143 - roll * 0.15, f - roll],
          [a, top + 0.254 - roll * 0.15, f + 0.118 - roll],
          [a, top + 0.283 - roll * 0.15, f + 0.106 - roll],
          [a, top - 0.012, z - 0.119],
        ]
      })
      sweep(d.g, deck, [ash, bronzeWood, brass, m, seal], m)
    } else {
      t.beam(m, [x, top - 0.094, z - 0.112], [x, top + 0.218, f], 0.174, 2 * w + 0.089)
    }
    t.beam(d.iron, [x - w, top - 0.103, z + 0.211], [x + w, top - 0.103, z + 0.211], 0.092, 0.187)
    hood(s, x, top - 0.114, z + 0.231, 1.263, tall ? cool : amber)
    desk(s, x, z + 0.132, Math.min(2 * w - 0.66, 2.061), tall)
    if (fine) {
      const u = x + (tall ? -1 : 1) * (w - 0.167)
      placard(s, 'ABCD'[i], u, 1.417, z + 1.729, 0.248, amber)
      box(bronzeWood, u, 1.387, z + 1.657, 0.287, 0.427, 0.116)
      for (let j = 0; j < 5; j++)
        box(ash, x + (tall ? -1 : 1) * (w - 0.347 - j * 0.166), 1.911, z + 0.109, 0.061, 1.259, 0.093)
    }
  }
  if (a > 12)
    for (const k of signs) {
      const free = a - (Math.abs(center) + unit * 0.5)
      const radius = Math.min(1.212, 0.471 * r)
      const bed = free > 5.751 ? radius * 2 + 0.308 : 0
      if (bed) tree(s, k * (a - bed * 0.5), back + radius, radius, 2.672 * k)
      if (mid && free > 2.917)
        settle(s, k * (a - (free + bed) * 0.5), back + 0.619, Math.min(3.619, free - bed - 0.762))
    }
}
