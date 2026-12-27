import { type V, Y, X, Z } from '../../../../vessel/geometry'
import { metal } from '../../../../port/metalwork'
import {
  install,
  left,
  down,
  milk,
  oak,
  seal,
  zinc,
  signs,
  bronze,
  bark,
  warm,
} from '../../../commons/district'
import {
  fold,
  landing,
  task,
  shoe,
  teak,
  pond,
  oxblood,
  rye,
  canvas,
  chartreuse,
  herbs,
  vertical,
} from './joinery'
import { pillow } from './soft'
import { grove } from './foliage'
import type { Terrace } from '../lot'

// A child's reading window is also the upholstered bottom shelf of the
// stack. The back panel is held between solid cheeks below the skylight.
function shelf(s: Terrace, x: number, z: number, width: number, seat: boolean) {
  const { d } = s
  const { box, fine, flat, p, accent, t } = d
  const tone = d.dry ? teak : d.ice ? p.flank : oak
  const colours = [milk, oxblood, chartreuse, accent, rye, pond, canvas]
  box(d.shadow, x, 1.061, z, width, 2.121, 0.213)
  if (seat) {
    const row = z + 0.434
    box(tone, x, 0.218, row, width - 0.009, 0.382, 0.744)
    box(accent, x, 0.438, row, width - 0.063, 0.149, 0.732, fine ? 0.064 : 0)
    fold(
      d,
      x - width * 0.5 + 0.079,
      x + width * 0.5 - 0.079,
      [
        [z + 0.077, 0.427],
        [z + 0.106, 1.213],
        [z + 0.211, 1.224],
        [z + 0.347, 0.458],
      ],
      [seal, accent, accent],
      accent,
    )
    if (fine) {
      for (const k of signs) {
        const u = x + k * (width * 0.5 - 0.292)
        pillow(
          d,
          k < 0 ? chartreuse : canvas,
          u,
          0.716,
          z + 0.428,
          0.437,
          0.196,
          0.464,
          1.196,
          d.clay,
        )
      }
      const end = z + 0.633
      for (const k of signs) {
        t.face(
          [
            [x, 0.515, end - 0.121],
            [x, 0.515, end + 0.123],
            [x + k * 0.174, 0.551, end + 0.112],
            [x + k * 0.174, 0.551, end - 0.114],
          ],
          milk,
          Y,
        )
        box(bark, x + k * 0.08, 0.519, end, 0.156, 0.025, 0.235)
      }
    }
  }
  const layers = seat ? 1 : 4
  const rear = z + 0.103
  const widthBook = width - 0.206
  const left = x - 0.5 * widthBook
  for (let j = 0; j < layers; j++) {
    const y = 1.634 - j * 0.397
    box(tone, x, y, z + 0.224, width, 0.076, 0.384)
    const count = Math.min(fine ? 9 : 3, Math.floor(widthBook / (fine ? 0.269 : 0.71)))
    const unit = widthBook / count
    for (let k = 0; k < count; k++) {
      if (fine && (k + 3 * j) % 13 === 0 && j === 1) continue
      const shade = colours[(k * 5 + Math.floor(k / 3) + j) % colours.length]
      const u = left + (k + 0.5) * unit
      const h = 0.191 + 0.092 * (0.5 + 0.5 * Math.cos(k * 1.463 + j * 0.763))
      const front = rear + 0.208 + 0.026 * Math.sin(k * 0.95)
      const mid = y + 0.037 + h * 0.5
      if (!fine) {
        flat(shade, u, mid, rear + 0.013, unit - 0.013, h)
        continue
      }
      // A run of history volumes shares the top leaf block and end
      // boards, but each spine has its own cover, foil and lettering band.
      const l = u - unit * 0.5 + 0.005,
        r = u + unit * 0.5 - 0.005
      const books = Math.floor(unit / (k % 3 ? 0.051 : 0.069))
      const y0 = mid - h * 0.5,
        y1 = mid + h * 0.5
      const q = (a: number, v: number, w: number): V => [a, v, w]
      for (const side of [l, r]) {
        t.face(
          [q(side, y0, rear), q(side, y0, front), q(side, y1, front), q(side, y1, rear)],
          shade,
          side === l ? [-1, 0, 0] : X,
        )
      }
      t.face([q(l, y1, rear), q(r, y1, rear), q(r, y1, front), q(l, y1, front)], milk, Y)
      for (let p = 0; p < books; p++) {
        const w = (r - l) / books
        const x = l + w * (p + 0.5)
        flat(p === 2 && j % 2 === 0 ? colours[(k + j) % 7] : shade, x, mid, front, w - 0.002, h)
      }
      if (k % 2 === 0) flat(milk, u, mid + h * 0.211, front + 0.003, unit - 0.035, 0.015)
    }
  }
  if (fine) {
    box(zinc, x, 2.061, z + 0.051, width - 0.206, 0.061, 0.272)
    box(d.iron, x, 0.141, z + 0.101, width - 0.075, 0.213, 0.297)
    box(d.iron, x, 2.031, z + 0.424, width - 0.118, 0.142, 0.507)
    task(d, x, 1.967, z + 0.535, width * 0.781)
  }
}

// A relief map for evening story time. The mountain ranges are cut
// on separate layers in front of an inlaid sun, with an amber horizon.
function panorama(s: Terrace, u: number, z: number) {
  const { d } = s
  const { box, t, p, fine } = d
  const ink = metal.enamel(0x223446)
  const crest = metal.enamel(d.dry ? 0x99583f : 0x47727a)
  const snow = metal.satin(d.ice ? 0x8aaac1 : 0xb58b6a)
  const profile = fine ? 0.061 : 0
  box(ink, u, 1.156, z, 4.285, 2.327, 0.217, profile)
  box(d.trellis, u, 0.786, z + 0.172, 3.944, 0.174, 0.481, profile)
  box(p.rib, u, 2.376, z + 0.129, 4.663, 0.209, 1.276, profile)
  for (const k of signs) box(p.frame, u + k * 1.977, 1.149, z + 0.179, 0.334, 2.319, 0.336, profile)
  task(d, u, 2.275, z + 0.531, 2.311)
  const mount = z + 0.111
  t.pipe(
    warm,
    [u - 0.814, 1.761, mount - 0.014],
    [u - 0.814, 1.761, mount + 0.024],
    0.339,
    fine ? 30 : 10,
  )
  const relief = [
    [1.402, 1.538, 1.363, 1.465, 1.704, 1.652, 1.871, 1.66, 1.585, 1.429, 1.568, 1.507],
    [1.376, 1.582, 1.678, 1.458, 1.295, 1.451, 1.259, 1.334, 1.813, 1.472, 1.315, 1.487],
    [1.018, 1.122, 1.107, 1.204, 1.179, 1.091, 1.115, 1.137, 1.054, 1.112, 1.219, 1.116],
  ]
  for (let j = 0; j < relief.length; j++) {
    if (!fine && j === 2) break
    const row = relief[j],
      v = mount + 0.051 + j * 0.044
    const pt = (k: number, h: number, b = 0): V => [
      u + 3.696 * (k / (row.length - 1) - 0.5),
      h,
      v - b,
    ]
    for (let k = 0; k < row.length - 1; k++) {
      const a = pt(k, row[k]),
        b = pt(k + 1, row[k + 1])
      t.face([a, b, pt(k + 1, 0.866), pt(k, 0.866)], [snow, crest, d.accent][j], Z)
      if (fine) t.face([a, b, pt(k + 1, row[k + 1], 0.045), pt(k, row[k], 0.045)], zinc, Y)
    }
  }
  if (fine) {
    for (const k of signs) {
      const post = u + k * 1.936
      t.pipe(bronze, [post, 0.126, z + 0.34], [post, 2.317, z + 0.34], 0.047, 9)
      box(oak, post, 0.132, z + 0.242, 0.446, 0.246, 0.466, 0.036)
      t.beam(zinc, [post, 1.94, z + 0.361], [post, 2.311, z + 0.686], 0.081)
      const h = (q: number, j: number): V => [
        u + k * (1.512 + q * 0.597 + j * 0.141),
        0.832 + j * 1.52 + 0.051 * Math.sin(8 * q),
        z + 0.384 + 0.057 * Math.cos(21 * q),
      ]
      for (let i = 0; i < 22; i++) {
        const a = i / 22,
          b = (i + 1) / 22
        t.face([h(a, 0), h(b, 0), h(b, 1), h(a, 1)], oxblood, Z)
      }
    }
    for (const [x, y] of [
      [0.413, 2.048],
      [0.589, 2.121],
      [0.776, 2.018],
      [1.023, 1.964],
      [1.205, 1.814],
    ]) {
      t.pipe(d.signal, [u + x, y, mount - 0.007], [u + x, y, mount + 0.006], 0.021, 7)
    }
    box(bronze, u, 0.883, z + 0.325, 3.291, 0.067, 0.13)
    d.flat(warm, u, 0.881, z + 0.395, 3.122, 0.023)
  }
  const benches = (r: number, h: number, from: number, to: number, n: number) => {
    const origin: V = [u, 0, z + 0.163]
    if (!fine) {
      t.turn(
        d.clay,
        origin,
        [
          [0, r + 0.23],
          [h, r + 0.214],
          [h, r - 0.214],
          [0, r - 0.21],
        ],
        n > 3 ? 4 : 2,
        vertical,
        from,
        to,
      )
      return
    }
    t.turn(
      d.clay,
      origin,
      [
        [0, r + 0.23],
        [h - 0.071, r + 0.259],
        [h, r + 0.214],
        [h, r - 0.214],
        [h - 0.043, r - 0.256],
        [0, r - 0.21],
      ],
      12,
      vertical,
      from,
      to,
    )
    for (let j = 0; j < n; j++) {
      const a = from + ((to - from) * (j + 0.5)) / n
      install(d, u + r * Math.sin(a), origin[2] + r * Math.cos(a), Math.cos(a), Math.sin(a), () => {
        pillow(d, j === 1 && n > 3 ? d.accent : canvas, 0, h + 0.041, 0, 0.667, 0.091, 0.384)
      })
    }
  }
  benches(2.537, 0.31, -0.879, 0.879, 5)
  if (s.depth >= 7) {
    benches(3.926, 0.447, -0.724, -0.181, 2)
    benches(3.926, 0.447, 0.181, 0.724, 2)
  }
}

function storyTable(s: Terrace, x: number, z: number, w: number) {
  const { d } = s
  const { box, t, fine } = d
  for (const k of signs) box(d.p.trim, x + k * w * 0.321, 0.248, z, 0.133, 0.51, 0.51)
  box(d.dry ? milk : oak, x, 0.523, z, w, 0.102, 0.858, fine ? 0.051 : 0)
  for (const k of signs) {
    const u = x + k * w * 0.261
    const v = z + 0.763
    t.pipe(d.iron, [u, 0.003, v], [u, 0.284, v], 0.156, fine ? 10 : 5, 0.103)
    t.pipe(k === 1 ? oxblood : d.accent, [u, 0.239, v], [u, 0.369, v], 0.235, fine ? 12 : 5, 0.242)
    if (fine) {
      box(k === 1 ? canvas : chartreuse, u, 0.59, z, 0.296, 0.038, 0.208, 0.014)
      box(milk, u, 0.608, z + 0.009, 0.254, 0.009, 0.167)
      t.pipe(zinc, [u - 0.067, 0.614, z], [u + 0.07, 0.614, z + 0.06], 0.008, 5)
      t.pipe(zinc, [u, 0.251, v], [u, 0.283, v], 0.251, 12)
    }
  }
}

// A curled copper hood, a long side window and short banks of books.
// On the narrow lots the story table moves to the uncovered end.
export function library(s: Terrace) {
  const { d, r, a, depth } = s
  const { t, p, box, ice, dry, fine, mid } = d
  const l = 0.297 - a
  const width = Math.min(11.85, a * 1.345)
  const end = l + width
  const rear = 0.141 - r
  const reach = Math.min(depth - 0.567, 4.324)
  const eave = rear + reach
  const high = ice ? 3.546 : dry ? 3.23 : 3.413
  const ridge = rear + reach * 0.366
  const brow = eave - 0.498
  const roof = d.dry ? bronze : d.ice ? milk : d.accent
  const section: [number, number][] = [
    [rear, 0],
    [rear, high - 0.626],
    [ridge, high],
    [brow, high - 0.078],
    [eave, high - 0.465],
    [eave, high - 0.715],
  ]
  if (!mid) {
    fold(d, l, end, section, [p.flank, pond, roof, d.trellis, p.frame], p.glass)
    if (depth > 4.937 && a - end > 9.38) {
      const u = (end + a - 2.88) / 2
      box(d.iron, u, 1.183, rear + 0.783, 4.645, 2.371, 0.591)
      t.face(
        [
          [u - 2.31, 2.475, rear + 0.182],
          [u + 2.31, 2.475, rear + 0.182],
          [u + 2.31, 2.475, rear + 1.381],
          [u - 2.31, 2.475, rear + 1.381],
        ],
        p.rib,
        Y,
      )
    }
    return
  }
  landing(d, d.deck, l - 0.092, end + 0.081, rear - 0.061, eave + 0.086, 0.42)
  const heel = rear + 0.147
  box(d.clay, (l + end) * 0.5, (high - 0.649) * 0.5, heel, width - 0.218, high - 0.636, 0.272)
  for (let i = 1; i < 4; i++) {
    const [z, y] = section[i],
      [v, h] = section[i + 1]
    const panel = (x: number, g: number): V => [x, y - g, z]
    const next = (x: number, g: number): V => [x, h - g, v]
    const normal: V = [0, v - z, y - h]
    t.face(
      [panel(l, 0), panel(end, 0), next(end, 0), next(l, 0)],
      i === 1 ? pond : i === 3 ? d.trellis : roof,
      normal,
    )
    t.face(
      [panel(l, 0.173), panel(end, 0.173), next(end, 0.173), next(l, 0.173)],
      i === 1 ? p.glass : d.iron,
      down,
    )
    for (const x of [l, end]) {
      // The fascia is vertical. Offset its lining into the pavilion.
      t.face(
        [panel(x, 0), panel(x, 0.173), next(x, 0.173), next(x, 0)],
        p.frame,
        x === l ? left : X,
      )
    }
  }
  box(p.frame, (l + end) * 0.5, high - 0.576, eave - 0.041, width + 0.013, 0.236, 0.127)
  const count = Math.max(2, Math.floor(width / 2.537))
  const pitch = (width - 0.473) / count
  const start = l + 0.237
  for (let i = 0; i <= count; i++) {
    const u = start + pitch * i
    box(p.frame, u, 1.135, rear + 0.52, 0.091, 2.257, 0.482)
    if (i === count) continue
    const x = u + 0.5 * pitch
    shelf(
      s,
      x,
      rear + 0.421,
      pitch - 0.098,
      (i !== 0 && i !== count - 1) || (count === 2 && i === 1),
    )
    if (i % 2 === 1) {
      const v = brow - 0.414
      box(p.flank, x, high - 0.299, v, 1.648, 0.213, 0.354)
      task(d, x, high - 0.401, v, 1.459)
    }
    if (fine) {
      for (let k = 1; k <= 3; k++) {
        const a = section[k],
          b = section[k + 1]
        t.beam(zinc, [u, a[1] - 0.04, a[0]], [u, b[1] - 0.04, b[0]], 0.138, 0.115)
      }
    }
  }
  const post = eave - 0.377
  for (const u of [l + 0.159, end - 0.159]) {
    const z = eave - 0.473
    t.beam(d.trellis, [u, 0.021, post], [u, high - 0.209, z], 0.142, 0.164)
    if (fine) shoe(d, u, post)
  }
  const n = ice ? 2 : 1
  for (let j = 0; j < n; j++) {
    const u = j === 0 ? l + 0.13 : end - 0.13
    box(ice ? pond : p.glass, u, 1.352, (heel + post) * 0.5, 0.083, 2.629, post - heel - 0.034)
    if (fine)
      for (const y of [0.127, 2.663])
        box(p.rib, u, y, (heel + post) * 0.5, 0.173, 0.137, post - heel + 0.069)
  }
  const deep = depth > 4.937
  if (deep) storyTable(s, (l + end) * 0.5, rear + 2.493, 2.383)
  else storyTable(s, (end + a) * 0.5, rear + 1.027, Math.min(2.34, a - end - 0.261))
  if (a > 8.273) herbs(d, a - 1.963, deep ? rear + 0.702 : eave - 0.427, 3.27)
  if (deep && a - end > 9.38) {
    panorama(s, (end + a - 2.88) / 2, rear + 0.681)
    if (depth >= 7) grove(d, a - 2.082, r - 1.294, true)
  }
  if (fine) {
    t.beam(zinc, [l, high - 0.708, eave], [end, high - 0.708, eave], 0.205, 0.158)
    for (const k of signs) {
      const u = k < 0 ? l + 0.172 : end - 0.172
      t.beam(zinc, [u, 2.243, post], [u, high - 0.26, brow - 0.627], 0.106, 0.152)
    }
  }
}
