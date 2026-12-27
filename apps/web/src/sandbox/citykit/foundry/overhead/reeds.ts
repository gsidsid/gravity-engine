// Wet district. A bank of unequal sectoral horns is aimed down the three
// approaches to a road cut. A common mechanical bridge takes the weight.
// The flares are two skins of spun sheet. Rain hoods and rolled lips
// project beyond the throat and converge at different vertical angles.
import {
  add,
  mul,
  sub,
  unit,
  Z,
  type Shell,
  type V,
  type Axes,
  type Coating,
} from '../../../vessel/geometry'
import { formedTube, metal, milled } from '../../../port/metalwork'
import { stamp } from '../../civic/joinery.ts'
import {
  bezier,
  carbon,
  coordinate,
  front,
  lateral,
  shade,
  sides,
  skin,
  socketHead,
  steel,
  strand,
  tau,
  vertical,
} from '../form.ts'
import { scuff, weep, weld } from '../wear.ts'
import {
  aft,
  boltRing,
  bronze,
  charcoal,
  dog,
  down,
  heat,
  ivory,
  joist,
  kingpin,
  lettering,
  loom,
  mill,
  nut,
  polar,
  primer,
  tar,
  zinc,
  warm,
} from './hardware.ts'
import { focus, piston, soundMount } from './wave.ts'

type Horn = { p: V; axis: Axes; length: number; w: number; h: number; r: number; paint: Coating }
const white = metal.satin(0x929d9a)
const liner = metal.grit(0x393d3b)
const trench = metal.enamel(0x354c4b)
const soot = metal.carbon(0x242927)
const shell = metal.satin(0x465054)
const oxideGreen = metal.grit(0x58665d)

const treble: Horn = {
  p: [0.788, 6.024, -0.619],
  axis: focus(0.248, 0.163),
  length: 1.559,
  w: 0.821,
  h: 0.451,
  r: 0.174,
  paint: shell,
}
const mid: Horn = {
  p: [0.819, 5.137, -0.629],
  axis: focus(0.302, 0.406),
  length: 1.352,
  w: 0.736,
  h: 0.362,
  r: 0.153,
  paint: trench,
}
const bass: Horn = {
  p: [-0.828, 5.934, -0.653],
  axis: focus(-0.256, 0.312),
  length: 1.847,
  w: 1.107,
  h: 0.636,
  r: 0.242,
  paint: trench,
}
const bells = [bass, treble, mid]

function flange(g: Shell, h: Horn, fine: boolean) {
  const { p, axis, r, paint } = h,
    n = fine ? 36 : 10
  const u = (a: number) => add(p, mul(axis[0], a * r))
  // Compression driver, damping collar and a hard bolted back plate.
  g.turn(
    paint,
    p,
    [
      [-2.59 * r, 0],
      [-2.59 * r, 0.681 * r],
      [-2.41 * r, 0.971 * r],
      [-1.966 * r, 1.147 * r],
      [-1.103 * r, 1.22 * r],
      [-0.893 * r, 1.193 * r],
      [-0.58 * r, 1.119 * r],
      [-0.537 * r, 1.308 * r],
      [-0.269 * r, 1.271 * r],
      [-0.228 * r, 0],
    ],
    n,
    axis,
  )
  g.band(charcoal, p, -0.356 * r, 0.053 * r, 1.321 * r, 0.978 * r, 0.056 * r, n, axis)
  g.band(zinc, p, -0.19 * r, -0.087 * r, 1.382 * r, 1.145 * r, 0.011 * r, n, axis)
  g.band(dog, p, -2.81 * r, -2.315 * r, 0.543 * r, 0, 0.032 * r, n, axis)
  const back: Axes = [mul(axis[0], -1), mul(axis[1], -1), axis[2]]
  kingpin(g, u(-2.721), back, 0.353 * r, fine, dog)
  piston(g, u(-0.028), axis, r, fine, false)
  if (!fine) return
  boltRing(g, p, axis, 0.053 * r, 1.224 * r, 12, 0.051 * r, 0.17)
  for (let j = 0; j < 17; j++) {
    const a = (tau * j) / 17
    g.beam(
      j % 5 ? dog : bronze,
      polar(p, axis, -2.117 * r, a, 1.137 * r),
      polar(p, axis, -0.967 * r, a, 1.226 * r),
      0.094 * r,
      0.117 * r,
      0.006,
    )
  }
  for (const d of [-2.18, -0.933]) {
    const rad = d === -2.18 ? 1.143 : 1.237
    g.band(
      tar,
      p,
      (d - 0.047) * r,
      (d + 0.043) * r,
      r * (rad + 0.086),
      r * (rad - 0.107),
      r * 0.014,
      n,
      axis,
    )
  }
}

// A continuously flared, rounded-rectangular bell. The cross-section
// transitions from nearly circular at the driver to a creased mouth.
// The inner material and outer return meet at a real welded seam.
function bell(g: Shell, h: Horn, fine: boolean) {
  const { p, axis, length, r, w, paint } = h
  const station = (t: number, a: number, offset = 0): V => {
    const v = 1.144 * r
    const k = Math.sin(a),
      l = Math.cos(a),
      power = 2.04 + 4.866 * t
    const q = (Math.abs(k) ** power + Math.abs(l) ** power) ** (-1 / power)
    const width = v + (w - v) * (0.18 * t + 0.82 * t ** 1.91)
    const height = v + (h.h - v) * (0.393 * t + 0.607 * t ** 1.36)
    return coordinate(p, axis, t * length, (width + offset) * q * l, (height + offset) * q * k)
  }
  const n = fine ? 48 : 16,
    m = fine ? 21 : 8
  const contour = (t: number, b: number) =>
    Array.from({ length: n }, (_, i) => station(t, (tau * i) / n, b))
  const panels = (z: number) => Array.from({ length: m + 1 }, (_, j) => contour(j / m, z))
  skin(
    g,
    panels(0),
    (j, i) => {
      const t = j / m,
        a = (tau * i) / n
      const streak = 0.116 * Math.max(0, Math.cos(a * 38 + 1.728 * t)) ** 7
      return shade(
        paint,
        0.951 + 0.024 * Math.sin(j * 7.83 + i * 215.1) - streak + 0.032 * Math.sin(6 * a),
      )
    },
    true,
  )
  skin(
    g,
    panels(-0.019),
    (j, i) => {
      const t = j / m,
        a = (tau * i) / n
      const soot = 0.078 * Math.cos(i * 17 + j * 0.361)
      return shade(liner, 0.69 + 0.377 * t + soot - 0.197 * Math.max(0, Math.sin(-a)) ** 6)
    },
    true,
    true,
  )
  skin(g, [contour(0, -0.019), contour(0, 0)], soot, true)
  const lip = [
    [0.965, -0.007],
    [0.973, 0.021],
    [0.999, 0.027],
    [1.009, 0.021],
    [1.014, 0.011],
    [1.013, -0.016],
    [1.004, -0.029],
    [0.991, -0.029],
    [0.976, -0.012],
  ]
  skin(
    g,
    lip.map(([u, d]) => contour(u, d)),
    white,
    true,
  )
  // Quarter-point braces on the upper and lower shells lead to the
  // frame. The inside is free of grille bars over the centreline.
  const ribs = fine ? 8 : 4
  for (let j = 0; j < ribs; j++) {
    const a = ((j + 0.529) * tau) / ribs
    const line = Array.from({ length: fine ? 15 : 6 }, (_, q) =>
      station(0.019 + (0.947 * q) / (fine ? 14 : 5), a, 0.002),
    )
    strand(g, j === 2 ? bronze : dog, line, 0.014, fine ? 10 : 6)
  }
  // Two short splitter vanes at each throat edge control dispersion,
  // with rolled hems on the exposed edges and dark undersides.
  for (const s of sides) {
    const x = s * w * 0.419
    const at = (t: number, y: number) =>
      coordinate(
        p,
        axis,
        t * length,
        x * (0.331 + 0.669 * t ** 1.44),
        y * (r * 1.144 + (h.h - r * 1.144) * (0.393 * t + 0.607 * t ** 1.36) - 0.01),
      )
    const rows = Array.from({ length: fine ? 14 : 6 }, (_, j) => {
      const u = 0.317 + (0.661 * j) / (fine ? 13 : 5)
      return [at(u, -1), at(u, 1)]
    })
    const side = mul(axis[1], 0.007)
    const lo = rows.map((row) => row.map((a) => sub(a, side))),
      hi = rows.map((row) => row.map((a) => add(a, side)))
    skin(g, hi, liner)
    skin(g, lo, charcoal, false, true)
    for (const row of [rows[0], rows.at(-1)!]) g.pipe(zinc, row[0], row[1], 0.011, fine ? 12 : 6)
    if (fine) {
      // Replaceable tuning strips take sacrificial wear at the divider edge.
      const a = rows[rows.length - 1],
        b = rows[rows.length - 2]
      for (const k of [0, 1]) {
        const f = k === 0 ? 0.026 : 0.816
        const lead = add(a[0], mul(sub(a[1], a[0]), f))
        const foot = add(b[0], mul(sub(b[1], b[0]), f + 0.084))
        g.beam(k === 0 ? bronze : shell, lead, foot, 0.022, 0.083, 0.003)
      }
    }
  }
  if (!fine) return
  for (let k = 0; k < 2; k++) {
    const t = k === 0 ? 0.437 : 0.683
    skin(
      g,
      [
        [t - 0.016, -0.004],
        [t - 0.011, 0.009],
        [t + 0.012, 0.009],
        [t + 0.016, -0.003],
      ].map(([u, d]) => contour(u, d)),
      k === 0 ? oxideGreen : shell,
      true,
    )
  }
  for (const s of sides)
    for (let j = 0; j < 7; j++) {
      const v = tau * (j / 21 + 0.085) + (s < 0 ? Math.PI : 0)
      const pt = station(0.997, v, 0.026)
      const out = unit(sub(pt, station(0.997, v, 0.0)))
      socketHead(g, pt, out, 0.011, dog)
    }
}

function yokes(g: Shell, fine: boolean) {
  for (const horn of bells) {
    const { p, axis, r } = horn
    const throat = coordinate(p, axis, -1.47 * r, 0, 0)
    for (const s of sides) {
      // The lower horn is on a longer cheek, set back clear of the
      // treble driver so the two can be tilted independently.
      const q = coordinate(throat, axis, 0, s * r * 1.674, 0)
      const arm: Axes = [mul(axis[1], s), axis[2], mul(axis[0], s)]
      const tip = add(q, mul(arm[0], 0.047))
      const j: V = [
        q[0] + s * (horn === mid ? 0.146 : 0.046),
        q[1] + 0.202,
        horn === mid ? -1.472 : q[2],
      ]
      const top: V = [j[0], 6.67, j[2]]
      g.pipe(mill, coordinate(throat, axis, 0, s * r * 1.121, 0), tip, 0.054, fine ? 21 : 9)
      g.band(heat, q, -0.062, -0.036, 0.071, 0.052, 0.004, fine ? 21 : 9, arm)
      g.beam(dog, q, j, 0.091, 0.126, 0.012)
      g.beam(oxideGreen, j, top, 0.112, 0.081, 0.009)
      g.box(shell, j, [0.112, 0.144, 0.136], 0.013)
      g.box(zinc, top, [0.146, 0.128, 0.166], 0.011)
      kingpin(g, tip, arm, 0.087, fine)
      if (horn === mid) joist(g, dog, [j[0], 6.69, -1.574], [j[0], 6.69, -0.892], 0.141, 0.113, 0.018)
      if (fine)
        for (const y of [j[1] - 0.032, j[1] + 0.032]) nut(g, [j[0], y, j[2] - 0.068], aft, 0.018, true)
    }
    const lead = coordinate(throat, axis, 0, 0, -1.14 * r)
    g.band(heat, lead, -0.062, 0.033, 0.054, 0, 0.005, fine ? 19 : 8, vertical)
    g.band(tar, lead, -0.079, -0.048, 0.042, 0, 0.003, fine ? 16 : 6, vertical)
    const tail: V = [horn === bass ? -1.667 : horn === mid ? -1.536 : -1.807, 5.719, -0.972]
    g.band(zinc, tail, 0.038, 0.139, 0.041, 0, 0.008, fine ? 18 : 7, aft)
    g.band(tar, tail, 0.122, 0.157, 0.036, 0, 0.005, fine ? 16 : 7, aft)
    const b: V = [horn === bass ? -1.216 : 0.157, horn === mid ? 5.17 : 5.644, -1.51]
    const c = bezier(
      lead,
      add(lead, [0, -0.461, -0.112]),
      add(b, [0.346, -0.224, 0.002]),
      b,
      fine ? 25 : 8,
    )
    const d = bezier(
      b,
      add(b, [-0.346, 0.224, -0.002]),
      add(tail, [0.146, -0.089, -0.736]),
      tail,
      fine ? 28 : 8,
    )
    strand(
      g,
      horn === mid ? bronze : loom,
      c.concat(d.slice(1)),
      horn === bass ? 0.028 : 0.022,
      fine ? 13 : 7,
    )
  }
}

// A folded windbreak sheds water away from the bell mouths. Exposed
// roof channels collect runoff in a pitched gutter on the service end.
function bridge(g: Shell, fine: boolean) {
  joist(g, carbon, [-2.244, 6.69, -0.915], [2.074, 6.69, -0.915], 0.294, 0.308, 0.042)
  joist(g, dog, [-2.357, 6.704, 0.488], [2.104, 6.704, 0.488], 0.172, 0.197, 0.022)
  for (const s of sides) {
    const p = soundMount(s),
      x = p[0]
    g.box(carbon, add(p, [0, -0.034, 0]), [0.533, 0.068, 1.361], 0.008)
    g.loft(
      shell,
      [
        [-0.221, 0.151, 0.838, 0.042, 0, 0.061],
        [-0.19, 0.186, 0.866, 0.049, 0, 0.071],
        [-0.131, 0.191, 0.806, 0.038, 0, 0.064],
        [-0.059, 0.211, 0.664, 0.036],
      ],
      p,
      vertical,
    )
    for (const dz of [-0.771, 0.494]) {
      const z = p[2] + dz
      g.band(tar, [x, 6.932, z], -0.127, 0.097, 0.133, 0, 0.012, fine ? 27 : 9, vertical)
      g.band(mill, [x, 6.932, z], -0.081, 0.061, 0.144, 0.128, 0.007, fine ? 27 : 9, vertical)
      if (fine)
        for (let j = 0; j < 3; j++) {
          const q = 6.836 + j * 0.047
          g.band(dog, [x, q, z], -0.007, 0.008, 0.15, 0.116, 0.0016, 27, vertical)
        }
    }
    joist(g, s === -1 ? zinc : trench, [x, 6.562, -1.122], [x, 6.562, 0.792], 0.172, 0.242, 0.024)
    for (const t of sides) {
      g.beam(mill, [x, 6.559, t * 0.231], [x - s * 0.266, 6.798, t * 0.182], 0.078, 0.063, 0.009)
      if (fine) for (const z of [-0.521, 0.427]) nut(g, [x + t * 0.227, 7.152, z], down, 0.026, true)
    }
  }
  // Individual gutters deliberately stop short of the roof mounting
  // cheeks. Their front rails have drip returns and a dull bare edge.
  for (const [lo, hi, edge, z] of [
    [-2.589, -0.125, 6.402, 1.126],
    [-0.117, 2.207, 6.478, 1.008],
  ]) {
    const width = hi - lo,
      x = (hi + lo) * 0.5
    g.loft(
      oxideGreen,
      [
        [-0.247, 0.5 * width - 0.12, 0.035, 0.009, 0, 6.818],
        [0.588, 0.5 * width, 0.051, 0.013, 0, 6.766],
        [z - 0.101, 0.5 * width, 0.087, 0.011, 0, edge + 0.214],
        [z, 0.5 * width - 0.061, 0.064, 0.018, 0, edge + 0.167],
      ],
      [x, 0, 0],
      front,
    )
    g.box(shell, [x, edge + 0.074, z - 0.033], [width - 0.086, 0.198, 0.072], 0.009)
    g.box(steel, [x, edge - 0.021, z - 0.024], [width - 0.074, 0.019, 0.098], 0.004)
    const m = Math.floor(width / 0.43)
    for (let i = 0; i < m; i++) {
      const q = lo + ((i + 0.5) * width) / m
      g.beam(dog, [q, 6.852, -0.108], [q, 6.812, 0.593], 0.031, 0.037, 0.005)
      g.beam(dog, [q, 6.812, 0.593], [q, edge + 0.235, z - 0.046], 0.029, 0.037, 0.004)
      if (!fine) continue
      for (const t of sides) {
        socketHead(g, [q + t * 0.068, edge + 0.112, z + 0.003], Z, 0.015)
        if ((i + t) % 3 === 0)
          weep(g, [q + t * 0.068, edge + 0.101, z + 0.003], [0.005, -0.091, 0], Z, 0.024, 81 + i)
      }
    }
    if (fine)
      scuff(
        g,
        [lo + 0.184, edge + 0.004, z + 0.003],
        [lo + 0.609, edge + 0.006, z + 0.003],
        Z,
        0.009,
        76,
      )
  }
  g.box(primer, [-0.468, 6.477, 1.134], [0.489, 0.151, 0.031], 0.008)
  if (fine) {
    stamp(g, 'A23', [-0.468, 6.477, 1.1495], 0.092, lettering)
    for (const t of sides) socketHead(g, [-0.468 + t * 0.205, 6.478, 1.1495], Z, 0.014, mill)
  }
}

// Feed isolator, surge bank and a protected fault lamp. A removable
// radiator on the back can be reached without taking a bell down.
function isolator(g: Shell, fine: boolean) {
  const c: V = [-1.904, 5.565, -0.773]
  g.loft(
    trench,
    [
      [-0.289, 0.408, 0.411, 0.061],
      [-0.224, 0.436, 0.448, 0.071],
      [0.193, 0.439, 0.46, 0.04],
      [0.218, 0.424, 0.435, 0.038],
      [0.28, 0.387, 0.407, 0.031],
    ],
    c,
    front,
  )
  for (const s of sides) {
    const x = c[0] + 0.29 * s
    g.box(dog, [x, 6.118, -0.833], [0.105, 0.986, 0.164], 0.013)
    g.beam(zinc, [x, 6.541, -0.816], [x, 5.898, -0.547], 0.067, 0.092, 0.011)
    if (fine) weld(g, [x - 0.046, 6.429, -0.751], [x + 0.046, 6.429, -0.751], Z, 0.006, 8)
  }
  milled(g, tar, [-1.904, 5.565, -0.49], 0.764, 0.766, 0.043, 0.061, 0.007)
  milled(g, oxideGreen, [-1.904, 5.565, -0.468], 0.734, 0.727, 0.041, 0.043, 0.006)
  for (const s of sides) {
    g.box(steel, [-2.282, 5.565 + s * 0.222, -0.469], [0.083, 0.124, 0.084], 0.009)
    const p: V = [-2.302, 5.565 + s * 0.222, -0.446]
    g.band(mill, p, -0.081, 0.081, 0.024, 0, 0.005, fine ? 16 : 6, vertical)
    if (fine)
      for (const t of sides) socketHead(g, [-1.904 + t * 0.306, 5.565 + s * 0.314, -0.4475], Z, 0.017)
  }
  g.box(charcoal, [-1.904, 5.721, -0.439], [0.48, 0.162, 0.035], 0.008)
  milled(g, primer, [-1.774, 5.397, -0.431], 0.253, 0.19, 0.057, 0.036, 0.008)
  kingpin(g, [-1.774, 5.397, -0.403], front, 0.074, fine, mill)
  g.box(dog, [-1.904, 5.565, -1.113], [0.684, 0.666, 0.147], 0.026)
  for (let j = 0; j < 10; j++) {
    const x = -2.196 + j * 0.064
    g.box(j === 3 ? heat : shell, [x, 5.565, -1.228], [0.028, 0.56, 0.174], 0.007)
  }
  // Replacement surge bank, hung low and bolted to the original enclosure.
  const p: V = [-1.883, 5.032, -0.851]
  g.box(carbon, p, [0.71, 0.194, 0.332], 0.021)
  for (const t of sides) {
    const x = p[0] + 0.212 * t
    g.band(zinc, [x, p[1], p[2]], -0.171, -0.078, 0.103, 0, 0.014, fine ? 28 : 9, vertical)
    g.band(ivory, [x, p[1], p[2]], -0.428, -0.139, 0.082, 0, 0.018, fine ? 28 : 9, vertical)
    g.band(heat, [x, p[1], p[2]], -0.481, -0.407, 0.067, 0, 0.011, fine ? 28 : 9, vertical)
    if (fine)
      for (let j = 0; j < 6; j++) {
        const q = [x, 4.664 + j * 0.041, p[2]] as V
        g.band(steel, q, -0.011, 0.009, 0.107, 0.075, 0.005, 19, vertical)
      }
  }
  formedTube(
    g,
    bronze,
    [
      [-2.095, 4.573, -0.851],
      [-2.095, 4.362, -0.851],
      [-1.671, 4.362, -0.851],
      [-1.671, 4.573, -0.851],
    ],
    0.027,
    0.087,
    fine ? 17 : 7,
  )
  formedTube(
    g,
    loom,
    [
      [-2.06, 5.944, -0.624],
      [-2.06, 6.32, -0.624],
      [-2.06, 6.32, -0.146],
      [-2.06, 7.074, -0.146],
    ],
    0.046,
    0.128,
    fine ? 17 : 7,
  )
  for (const s of sides) {
    const x = -1.904 + s * 0.168
    g.box(dog, [x, 5.721, -0.414], [0.063, 0.156, 0.043], 0.005)
  }
  g.band(warm, [-1.904, 5.721, -0.418], -0.157, 0.157, 0.034, 0, 0.006, fine ? 25 : 9, lateral)
  if (!fine) return
  for (const y of [5.692, 5.743])
    formedTube(
      g,
      steel,
      [
        [-2.076, y, -0.419],
        [-2.076, y, -0.361],
        [-1.732, y, -0.361],
        [-1.732, y, -0.419],
      ],
      0.009,
      0.022,
      11,
    )
  for (const j of [0, 1, 2, 3]) {
    const x = -2.201 + j * 0.037
    weep(g, [x, 5.511, -0.4475], [0.008, -0.153 + j * 0.014, 0], Z, 0.029, 220 + j)
  }
  stamp(g, 'F1', [-2.078, 5.393, -0.4475], 0.078, lettering)
  scuff(g, [-1.612, 5.294, -0.4475], [-1.593, 5.574, -0.4475], Z, 0.011, 21)
}

export function reedBank(g: Shell, fine: boolean) {
  for (const horn of bells) {
    flange(g, horn, fine)
    bell(g, horn, fine)
  }
  yokes(g, fine)
  bridge(g, fine)
  isolator(g, fine)
}
