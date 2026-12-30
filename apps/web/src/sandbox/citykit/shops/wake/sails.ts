import { metal, formedTube } from '../../../port/metalwork'
import { X, Y, Z, add, mul, sub, unit, type V, type Axes } from '../../../vessel/geometry'
import { shade, skin, strand, bezier, tau } from '../../foundry/form.ts'
import { black, front, up, sides, brass, type Shop } from '../joinery.ts'
import { copper, dry, side, tin, presswork, cornerBolts, rivet } from '../bench.ts'
import { word } from '../signs.ts'
import { menu } from './identity.ts'

const hemp = metal.cord(0x817057),
  thread = metal.cord(0xa08869)
const red = metal.grit(0x783e2c),
  ochre = metal.grit(0x91654a),
  flax = metal.grit(0xa7875f)
const tar = metal.grit(0x383730),
  bitumen = metal.cord(0x292626)
const shellac = metal.enamel(0x584936)
const rope = metal.cord(0x554331)

// Opposed high corners make this a true saddle. The kitchen hood and the
// intake screens keep working when the market is in a crosswind.
function saddle(u: number, v: number): V {
  const along = 1 - u * u,
    across = 1 - v * v
  const ripple =
    0.017 * Math.sin(9.5 * Math.PI * u + 0.38 * Math.sin(3 * v)) * Math.sqrt(Math.max(0, along))
  const y = 3.307 - 0.476 * u * v - 0.287 * along * across - 0.11 * along - 0.074 * across + ripple
  return [u * (2.972 - 0.222 * across), y, v * (2.16 - 0.143 * along)]
}

function shadeCloth(s: Shop) {
  const { g, fine } = s
  const nu = fine ? 76 : 16,
    nv = fine ? 33 : 11
  const strip = (i: number, j: number, offset: number) => {
    const t = saddle((i * 2) / nu - 1, (j * 2) / nv - 1)
    return add(t, [0, offset, 0])
  }
  const panels = [red, ochre, flax, ochre, red, tar, red, ochre, flax, red]
  const intervals = [0, 7, 18, 23, 32, 41, 46, 55, 64, 69, 76].map((i) => Math.round((i / 76) * nu))
  const veil = (i: number, j: number) => {
    const sooty = Math.exp(-((i / nu - 0.271) ** 2 + (j / nv - 0.114) ** 2) * 37)
    return (
      0.881 -
      0.426 * sooty +
      0.071 * Math.sin(i * 93.6 + j * 13.29) +
      0.043 * Math.sin(j * 19.641 + i * 1.564)
    )
  }
  for (let k = 0; k < intervals.length - 1; k++) {
    const a = intervals[k],
      b = intervals[k + 1]
    const cloth = (offset: number) =>
      Array.from({ length: nv + 1 }, (_, j) =>
        Array.from({ length: b - a + 1 }, (_, i) => strip(i + a, j, offset)),
      )
    const paint = panels[k]
    skin(
      g,
      cloth(0.0027),
      (j, i) => shade(paint, veil(i + a, j), 1.46 * Math.cos(j * 0.96 + i * 0.47)),
      false,
      true,
    )
    skin(g, cloth(-0.0027), (j, i) => shade(paint, 0.87 * veil(i + a, j)), false)
    if (!fine) continue
    // Double felled seams with exposed bast fibre and unevenly spaced ties.
    const selvedge = Array.from({ length: nv + 1 }, (_, j) => strip(a, j, 0.004))
    strand(g, k === 5 ? bitumen : thread, selvedge, 0.008, 7)
    for (let j = (k % 3) + 1; j < nv; j += 4) {
      const start = strip(a, j, 0.011),
        end = add(start, [0.039, 0.008 * ((j % 3) - 1), 0.028])
      g.pipe(hemp, start, end, 0.0035, 6)
    }
  }
  for (const d of sides) {
    const long = Array.from({ length: nu + 1 }, (_, i) => strip(i, d > 0 ? nv : 0, 0))
    const cross = Array.from({ length: nv + 1 }, (_, j) => strip(d > 0 ? nu : 0, j, 0))
    strand(g, rope, long, 0.019, fine ? 10 : 6)
    strand(g, bitumen, cross, 0.022, fine ? 9 : 6)
  }
  if (!fine) return
  // Two patches cut from older canvas. The diagonal stitches pass through
  // both skins. The underlying seam is picked out at the corners.
  for (const [i, j, width, height] of [
    [55, 13, 11, 6],
    [22, 24, 7, 5],
    [4, 16, 10, 8],
  ]) {
    const pad = Array.from({ length: height + 1 }, (_, v) =>
      Array.from({ length: width + 1 }, (_, u) => strip(i + u, j + v, 0.009)),
    )
    skin(
      g,
      pad,
      (u, v) => shade(i === 22 ? tar : hemp, 0.78 + Math.sin(6.02 * u + v) * 0.086),
      false,
      true,
    )
    for (const u of [0, width]) {
      for (let v = 0; v < height; v++) {
        const p = pad[v][u],
          q = pad[v + 1][u]
        const end = add(p, [0, -0.021, 0])
        g.pipe(thread, end, add(p, [0, 0.002, 0]), 0.0033, 6)
        g.pipe(thread, p, add(q, [0, -0.013, 0]), 0.0038, 6)
      }
    }
  }
}

function mast(s: Shop, u: number, v: number) {
  const { g, m, fine } = s
  const q = saddle(u, v),
    x = q[0],
    z = q[2]
  const c: V = [x, 0, z],
    y = q[1]
  const n = fine ? 17 : 8
  g.turn(
    m.frame,
    c,
    [
      [0.052, 0.144],
      [0.231, 0.129],
      [0.25, 0.102],
      [0.558, 0.081],
      [0.605, 0.073],
      [y - 0.503, 0.06],
      [y - 0.477, 0.046],
      [y + 0.139, 0.043],
      [y + 0.158, 0],
    ],
    n,
    up,
  )
  for (const k of [0.499, 0.624, 1.409, y - 0.52, y - 0.216, y + 0.003]) {
    g.band(k < 1 ? tin : copper, c, k - 0.031, k + 0.03, k < 1 ? 0.091 : 0.079, 0.039, 0.005, n, up)
    if (fine) {
      const pin = add(c, [0, k, k < 1 ? 0.09 : 0.078])
      rivet(s, pin, front, 0.012)
    }
  }
  if (fine) {
    for (let i = 0; i < 5; i++) {
      const h = y - 0.194 + 0.028 * i
      g.band(i % 3 ? rope : hemp, c, h - 0.013, h + 0.01, 0.051, 0.039, 0.002, 14, up)
    }
    // Field lashings between the clevis and the edge cable.
    for (let i = 1; i < 4; i++) {
      const b = saddle(u * (1 - 0.042 * i), v)
      g.pipe(hemp, add(q, [0, 0.045 * i, 0]), add(b, [0, 0.002, 0]), 0.007, 7)
    }
  }
}

function screen(s: Shop, a: number) {
  const { g, m, fine } = s
  const axis: Axes = [mul(X, a), Y, mul(Z, a)]
  const pt = (d: number, y: number, z: number): V => [a * (2.977 + d), y, z]
  const length = a < 0 ? 2.481 : 1.626
  const end = length - 2.091
  const y = a < 0 ? 2.54 : 3.009
  const rail = pt(0, 0, end)
  g.pipe(tin, add(rail, [0, 0.086, 0]), add(rail, [0, y + 0.207, 0]), 0.064, fine ? 14 : 7)
  for (const h of [0.173, 1.151, y])
    g.beam(m.frame, pt(0.012, h, -2.178), pt(0.012, h, end), 0.056, 0.082, 0.006)
  // Offset slats and brush seals at the base catch the coarser blowing sand.
  const n = fine ? 17 : 7
  for (let j = 0; j < n; j++) {
    const z = -2.098 + (length * (j + 0.493)) / n
    const width = (0.78 * length) / n
    g.loft(
      shade(j % 5 === 0 ? tin : shellac, 0.741 + 0.162 * Math.sin(j * 6.96)),
      [
        [0.102, 0.027, width * 0.5, 0.008, 0, 0.008],
        [0.602, 0.034, width * 0.5, 0.011, -0.021 * a, 0.018],
        [1.24, 0.029, width * 0.5, 0.01, 0.022 * a, -0.016],
      ],
      pt(0, 0, z),
      up,
    )
    if (fine) g.box(dry, pt(0.039, 0.164, z), [0.043, 0.081, width * 0.88], 0.006)
  }
  const h = y - 1.17
  for (let i = 0; i < (fine ? 8 : 4); i++) {
    const k = (i + 0.561) / (fine ? 8 : 4)
    const p = pt(0.048, 1.149 + h * k, -2.125)
    const b = pt(0.048, 1.154 + h * k, end + 0.025)
    const angle = 0.371
    const basis: Axes = [
      Z,
      [Math.cos(angle), Math.sin(angle), 0],
      [-Math.sin(angle), Math.cos(angle), 0],
    ]
    g.box(i % 4 ? m.inlay : shellac, mul(add(p, b), 0.5), [b[2] - p[2], 0.205, 0.022], 0.007, basis)
    if (fine) rivet(s, b, front, 0.012)
  }
  if (fine) {
    g.beam(tin, pt(0.112, 1.092, -2.143), pt(0.112, y + 0.022, end + 0.017), 0.039, 0.074, 0.006)
    for (const z of [-1.748, -0.823]) {
      presswork(s, red, pt(0.033, 0.771, z), axis, 0.496, 0.305, 0.049, 0.031, 0.007)
      cornerBolts(s, pt(0.0575, 0.771, z), axis, 0.417, 0.234, 0.009)
    }
  }
  // The remaining bays are open. A sling carries a service feed and
  // shade hardware to the outboard post without closing that view.
  const lead = pt(0, y, -2.17),
    tail = pt(0, y, end)
  g.pipe(tin, tail, pt(-0.005, y + 0.26, 2.161), 0.024, fine ? 10 : 6)
  if (fine) {
    strand(
      g,
      rope,
      bezier(lead, pt(-0.093, y - 0.337, -1.364), pt(-0.11, y - 0.215, end), tail, 18),
      0.011,
      7,
    )
    strand(
      g,
      bitumen,
      bezier(
        tail,
        pt(-0.134, y - 0.53, 0.702),
        pt(-0.141, y - 0.061, 1.651),
        pt(0.012, y + 0.24, 2.161),
        20,
      ),
      0.016,
      8,
    )
  }
}

function cooler(s: Shop) {
  const { g, m, fine } = s
  const x = -2.804,
    z = 1.12,
    c: V = [x, 0, z],
    n = fine ? 24 : 10
  // Evaporative clay cooler with copper recirculation and a grit pre-screen.
  g.turn(
    black,
    c,
    [
      [0.075, 0.203],
      [0.189, 0.231],
      [0.76, 0.196],
      [1.017, 0.238],
      [1.064, 0.199],
    ],
    n,
    up,
  )
  g.turn(
    m.panel,
    c,
    [
      [0.931, 0.153],
      [1.159, 0.259],
      [1.307, 0.287],
      [1.677, 0.231],
      [1.821, 0.112],
      [1.873, 0.126],
      [1.894, 0.096],
      [1.894, 0],
    ],
    n,
    up,
  )
  g.turn(
    tin,
    c,
    [
      [1.829, 0.111],
      [1.876, 0.146],
      [1.913, 0.147],
      [1.934, 0.079],
      [1.938, 0],
    ],
    n,
    up,
  )
  for (let j = 0; j < (fine ? 12 : 5); j++) {
    const y = 0.18 + (0.472 * j) / (fine ? 12 : 5)
    g.turn(
      hemp,
      c,
      [
        [y, 0.188],
        [y + 0.008, 0.241],
        [y + 0.025, 0.241],
        [y + 0.029, 0.188],
      ],
      n,
      up,
    )
  }
  formedTube(
    g,
    copper,
    [
      [x, 1.88, z],
      [x, 2.361, z],
      [x, 2.361, -0.411],
      [-2.988, 2.361, -0.411],
    ],
    0.032,
    0.104,
    fine ? 12 : 6,
  )
  if (fine) {
    for (let j = 0; j < 3; j++)
      g.band(tin, c, 1.301 + j * 0.04, 1.318 + j * 0.04, 0.294 - 0.006 * j, 0.264, 0.003, n, up)
    g.beam(black, add(c, [0.007, 0.789, 0]), [-2.977, 0.733, 0.26], 0.077, 0.061, 0.012)
  }
  presswork(s, black, [x, 1.417, z + 0.256], front, 0.243, 0.624, 0.216, 0.071, 0.014)
  menu(s, [x, 1.417, z + 0.346])
}

function boom(s: Shop) {
  const { g, m, fine, w } = s
  g.pipe(tin, [-2.969, 2.859, 2.139], [2.973, 2.674, 2.139], 0.043, fine ? 14 : 8)
  const wire = (t: number): V => [
    -2.973 + 5.946 * t,
    2.913 - 0.23 * t - 0.141 * Math.sin(Math.PI * t),
    2.103 - 0.149 * Math.sin(tau * t),
  ]
  strand(
    g,
    bitumen,
    Array.from({ length: 33 }, (_, k) => wire(k / 32)),
    0.013,
    8,
  )
  // Recovered road sign blanks hang on four unequal lengths of chain.
  for (let i = 0; i < 4; i++) {
    const x = -1.581 + i * 0.512,
      y = 2.562 - 0.081 * Math.sin(i * 2.24) - i * 0.026
    const c: V = [x, y, 2.136]
    presswork(s, black, c, front, 0.47, 0.609, 0.052, 0.041, 0.009, brass)
    presswork(
      s,
      shade(i === 2 ? tar : red, 0.821 + 0.07 * Math.sin(i)),
      add(c, [0, 0, 0.031]),
      front,
      0.416,
      0.567,
      0.022,
      0.032,
      0.006,
    )
    // A failed supply still has a white porcelain diffuser in the channel.
    word(w, 'WAKE'[i], add(c, [0, 0.011, 0.042]), 0.368, i === 2 ? metal.ceramic(0xffefd2) : m.glow, fine)
    for (const a of sides) {
      const px = x + 0.154 * a
      const h = 2.766 - 0.031 * px
      g.pipe(rope, [px, y + 0.116, 2.116], [px, h, 2.116], 0.011, fine ? 9 : 5)
      if (fine) {
        for (const k of sides) rivet(s, add(c, [a * 0.176, k * 0.252, 0.042]), front, 0.011)
        g.band(copper, [px, h, 2.139], -0.017, 0.014, 0.053, 0.039, 0.004, 12, side)
      }
    }
  }
  for (const t of [0.143, 0.794]) {
    const p = wire(t),
      dir = unit(sub(wire(t + 0.01), wire(t - 0.01)))
    const c = add(p, [0, -0.234, 0])
    g.pipe(black, p, add(c, [0, 0.087, 0]), 0.015, fine ? 9 : 7)
    g.turn(
      shellac,
      c,
      [
        [0.023, 0.147],
        [0.04, 0.151],
        [0.08, 0.058],
        [0.124, 0.039],
        [0.137, 0.018],
        [0.137, 0],
      ],
      fine ? 16 : 9,
      up,
    )
    g.turn(
      m.glow,
      c,
      [
        [-0.118, 0],
        [-0.094, 0.046],
        [-0.018, 0.054],
        [0.044, 0.037],
        [0.064, 0.061],
        [0.074, 0.101],
      ],
      fine ? 14 : 8,
      up,
    )
    w.lamp(add(c, [0, -0.123, 0]), 0xffaa61, 0.871, -0.79)
    if (fine) {
      for (let k = 0; k < 7; k++) {
        const a = (k * tau) / 7
        const pt = (r: number, h: number) => add(c, [r * Math.cos(a), h, r * Math.sin(a)])
        strand(
          g,
          black,
          bezier(pt(0.116, 0.071), pt(0.063, 0.003), pt(0.088, -0.151), pt(0.016, -0.117), 9),
          0.005,
          7,
        )
      }
      g.pipe(copper, add(p, mul(dir, -0.04)), add(p, mul(dir, 0.041)), 0.023, 10)
    }
  }
}

export function sails(s: Shop) {
  shadeCloth(s)
  for (const u of sides) {
    for (const v of sides) mast(s, u, v)
    screen(s, u)
  }
  cooler(s)
  boom(s)
}
