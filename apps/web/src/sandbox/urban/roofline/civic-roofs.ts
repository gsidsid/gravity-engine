import {
  type V,
  type Coating,
  add,
  mul,
  cross,
  sub,
  unit,
  along,
  X,
  Y,
  Z,
} from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import {
  type House,
  signs,
  zinc,
  bronze,
  oak,
  milk,
  seal,
  moss,
  warm,
  cool,
  down,
} from '../commons/district'
import { channel, section, type Section } from './sections'

// Survey coordinates in the installed frame of each public roof. All of
// these addresses are on open deck beyond the cabin rectangle. In particular
// leave the passage from its +X lift head towards the long sunny edge clear.
const brass = metal.turned(0xd5a564)
const copper = metal.satin(0xb56340)
const tide = metal.glass(0x2a8689)
const ripple = metal.glass(0x86c3be)
const tile = metal.ceramic(0x61878a)
const charcoal = metal.grit(0x47474a)
const grate = metal.grate()
const reed = metal.enamel(0x87a565)
const linen = metal.grit(0xe1d7ba)
const indigo = metal.enamel(0x3a5965)

// A course owns the surface from the previous course up to its own lip.
// Reverse the profile for a sunken lining, always leaving a dry border
// between the water level and the coping. No overlapping top faces.
type Course = [y: number, halfWidth: number, halfDepth: number, clip: number, surface: Coating]
function curb(s: Section, x: number, z: number, profile: Course[], fill: Coating) {
  let lower: V[] = []
  for (const [y, u, v, c, m] of profile) {
    const row = [
      [-u + c, -v],
      [u - c, -v],
      [u, -v + c],
      [u, v - c],
      [u - c, v],
      [-u + c, v],
      [-u, v - c],
      [-u, -v + c],
    ].map(([a, b]) => s.point(x + a, y, z + b))
    if (lower.length)
      for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8
        const n = cross(sub(row[i], lower[i]), sub(lower[j], lower[i]))
        s.d.t.face([lower[i], lower[j], row[j], row[i]], m, n)
      }
    lower = row
  }
  s.d.t.face(lower, fill, Y)
}

// An anchored timber bench. Raising only the rear beam tilts the back
// while leaving the feet square on the deck. The heel is clear of the wall.
function settle(s: Section, x: number, z: number, y: number, width: number, dir: number) {
  const { pad, beam, fine, d } = s
  const wood = s.ice ? d.p.shell : oak
  for (const k of signs) {
    const u = x + k * (width / 2 - 0.32)
    pad(d.p.rib, u, y + 0.21, z, 0.22, 0.4, 0.49)
    beam(zinc, [u, y + 0.31, z - 0.16 * dir], [u, y + 1.08, z - 0.48 * dir], 0.092, 0.102)
    if (fine) {
      pad(seal, u, y + 0.042, z, 0.33, 0.096, 0.58, 0.024)
      pad(d.p.frame, u, y + 0.75, z + 0.02 * dir, 0.13, 0.097, 0.83, 0.028)
      pad(zinc, u, y + 0.599, z + 0.26 * dir, 0.083, 0.296, 0.104)
    }
  }
  const n = fine ? 4 : 1
  for (let i = 0; i < n; i++)
    pad(
      wood,
      x,
      y + 0.465,
      z + ((i + 0.5) / n - 0.5) * 0.71,
      width,
      0.137,
      0.69 / n - 0.009,
      fine ? 0.011 : 0,
    )
  for (const h of [0.779, 1.017])
    pad(
      d.dry ? d.p.flank : wood,
      x,
      y + h,
      z - dir * (h * 0.407 - 0.003),
      width - 0.08,
      0.207,
      0.091,
      fine ? 0.018 : 0,
    )
}

// Copper Baths. Cold plunge sunk into a raised monolithic stone plinth.
// Approach stair and submerged return land between two brass grab rails.
// The two spouts share the supply chase behind the far lip.
function plunge(s: Section) {
  const { d, mid, fine, w, r, point, pad, beam, pipe } = s
  const x = -w - 4.04,
    stone = d.dry ? d.clay : milk
  const water = d.ice ? metal.glass(0x31828f) : tide
  if (!mid) {
    pad(stone, x, 0.301, 0, 3.99, 0.625, 8.24)
    d.t.face(
      [
        point(x - 1.56, 0.64, -3.66),
        point(x + 1.56, 0.64, -3.66),
        point(x + 1.56, 0.64, 3.66),
        point(x - 1.56, 0.64, 3.66),
      ],
      water,
      Y,
    )
    return
  }
  curb(
    s,
    x,
    0,
    [
      [0, 1.93, 4.02, 0.49, seal],
      [0.148, 1.93, 4.02, 0.49, seal],
      [0.224, 2.03, 4.14, 0.53, bronze],
      [0.53, 2.03, 4.14, 0.53, d.concrete],
      [0.588, 2.09, 4.19, 0.57, bronze],
      [0.694, 2.09, 4.19, 0.57, stone],
      [0.719, 2.052, 4.15, 0.55, stone],
      [0.711, 1.69, 3.763, 0.394, stone],
      [0.67, 1.64, 3.72, 0.362, bronze],
      [0.511, 1.64, 3.72, 0.362, tile],
    ],
    water,
  )
  for (let j = 0; j < 3; j++) {
    const u = x + 2.86 - j * 0.32,
      h = (j + 1) * 0.18
    pad(stone, u, h / 2, 0, 0.335, h, 2.04, 0.021)
    if (fine) pad(bronze, u + 0.102, h + 0.006, 0, 0.049, 0.016, 1.879)
  }
  pad(d.p.rib, x - 1.91, 0.93, 0, 0.25, 0.55, 6.09, 0.056)
  for (const k of signs) {
    const z = k * 1.96
    beam(brass, [x + 1.71, 1.588, k * 0.942], [x + 2.97, 0.973, k * 0.942], 0.09)
    for (const [u, lo, hi] of [
      [1.75, 0.692, 1.61],
      [2.92, 0.162, 1.006],
    ])
      beam(brass, [x + u, lo, k * 0.942], [x + u, hi, k * 0.942], 0.088)
    const jet = x - 0.91
    pipe(
      brass,
      [
        [x - 1.908, 1.15, z],
        [x - 1.908, 2.054, z],
        [jet, 2.054, z],
        [jet, 1.84, z],
      ],
      0.19,
      0.169,
    )
    d.t.pipe(ripple, point(jet, 1.852, z), point(jet, 0.511, z), 0.062, 8, 0.045)
    if (!fine) continue
    d.t.pipe(copper, point(x - 1.908, 1.18, z), point(x - 1.908, 1.292, z), 0.183, 16)
    d.t.pipe(zinc, point(jet, 1.862, z), point(jet, 1.794, z), 0.114, 14)
    // The falling jet breaks up the reflection in a pair of low ripples.
    for (const u of [0.141, 0.307])
      d.t.turn(
        ripple,
        point(jet, 0.515, z),
        [
          [0, u + 0.024],
          [0.011, u],
          [-0.006, u - 0.02],
        ],
        24,
        [Y, Z, X],
      )
    for (let j = 0; j < 8; j++) {
      const v = k * (0.168 + j * 0.373)
      pad(j === 3 ? warm : bronze, x - 1.776, 0.944, v, 0.033, 0.23, 0.046)
    }
    pipe(
      brass,
      [
        [x + 1.53, 0.492, k * 0.942],
        [x + 1.53, 1.58, k * 0.942],
        [x + 1.796, 1.58, k * 0.942],
      ],
      0.078,
      0.115,
    )
  }
  for (const u of [-6.53, -1.65, 3.23]) settle(s, u, r + 2.49, 0, 3.78, -1)
}

// Steam wing. A low dry cooler, side-by-side banks of angled louvres and
// reversible refrigerant loops. The copper pipes return through real collars
// in the roof. The removable plenum is only on the maintenance side.
function coolers(s: Section) {
  const { d, mid, fine, point, pad, beam, pipe, r } = s
  const x = -4.49,
    z = -r - 3.062
  if (!mid) {
    pad(d.p.flank, x, 1.11, z, 12.14, 2.241, 3.306)
    pad(grate, x, 2.267, z, 11.76, 0.146, 2.944)
    return
  }
  for (const u of [x - 5.386, x - 0.331, x + 5.287])
    pad(d.p.rib, u, 0.378, z, 0.746, 0.767, 3.575, 0.069)
  pad(d.p.frame, x, 0.851, z, 12.473, 0.471, 3.612, 0.082)
  pad(grate, x, 1.513, z, 12.07, 0.924, 3.337, 0.058)
  const width = 3.93
  for (let j = -1; j <= 1; j++) {
    const u = x + width * j
    channel(
      s,
      u - 1.912,
      u + 1.912,
      [
        [z - 1.684, 1.953],
        [z - 1.342, 2.722],
        [z + 1.47, 2.329],
        [z + 1.666, 1.953],
      ],
      [d.p.rib, seal, d.p.rib],
      d.p.flank,
    )
    const count = fine ? 13 : 5
    for (let i = 0; i < count; i++) {
      const a = u + 3.678 * ((i + 0.5) / count - 0.5)
      beam(
        j === 0 ? copper : zinc,
        [a, 2.742, z - 1.302],
        [a, 2.372, z + 1.436],
        0.122,
        2.916 / count,
      )
    }
    if (fine) {
      for (let k = 0; k < 9; k++)
        pad(zinc, u + (k - 4) * 0.408, 1.536, z + 1.702, 0.093, 0.721, 0.09)
      for (const k of signs)
        beam(d.p.rib, [u + 1.882 * k, 2.029, z + 1.53], [u + 1.882 * k, 2.39, z - 1.329], 0.095)
    }
  }
  for (const k of signs) {
    const a = x + k * 6.74
    pipe(
      copper,
      [
        [a, 0, z + 0.918],
        [a, 1.536, z + 0.918],
        [a, 1.536, z - 0.89],
        [x + k * 5.94, 1.536, z - 0.89],
      ],
      0.377,
      0.31,
    )
    d.t.pipe(d.p.frame, point(a, 0, z + 0.918), point(a, 0.28, z + 0.918), 0.38, 12)
    if (!fine) continue
    for (const h of [0.38, 1.023])
      d.t.pipe(brass, point(a, h, z + 0.918), point(a, h + 0.121, z + 0.918), 0.225, 12)
    pad(d.iron, x + k * 4.704, 1.646, z + 1.701, 1.183, 0.483, 0.149, 0.041)
    pad(k < 0 ? cool : warm, x + k * 4.704, 1.664, z + 1.786, 0.766, 0.082, 0.042)
  }
}

// Linen court. The pale membrane hangs on two pinned edges. Double curvature
// and the scalloped hem leave deep air slots between the long drying racks.
function sails(s: Section) {
  const { d, w, r, mid, fine, pad, point, beam } = s
  const x = 1.9 - w * 0.46,
    z = r + 3.39
  const roof = (a: number, u: number, v: number): V =>
    point(
      a + u * 4.236,
      2.785 + 0.242 * v - 0.561 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v),
      z + (v - 0.5) * 3.88 + 0.33 * (v - 0.5) * Math.cos(2 * Math.PI * u),
    )
  for (let i = -1; i <= 1; i++) {
    const a = x + i * 4.69 - 2.118
    const n = fine ? 8 : mid ? 4 : 1
    const upper = i === 1 ? d.p.trim : linen
    for (let j = 0; j < n; j++)
      for (let k = 0; k < n; k++) {
        const A = roof(a, j / n, k / n),
          B = roof(a, (j + 1) / n, k / n)
        const C = roof(a, (j + 1) / n, (k + 1) / n),
          D = roof(a, j / n, (k + 1) / n)
        d.t.face([A, B, C], upper, Y)
        d.t.face([A, C, D], upper, Y)
        if (mid) {
          const lower = [A, B, C, D].map((p) => add(p, [0, -0.052, 0]))
          d.t.face([lower[0], lower[1], lower[2]], d.trellis, down)
          d.t.face([lower[0], lower[2], lower[3]], d.trellis, down)
        }
      }
    if (!mid) {
      for (const u of [0, 1]) {
        const top = roof(a, u, 0.5)
        d.t.beam(d.p.frame, point(top[0], 0, top[2]), top, 0.198)
      }
      continue
    }
    for (const u of [0, 1]) {
      const L = roof(a, u, 0),
        R = roof(a, u, 1)
      d.t.beam(d.p.frame, L, R, 0.144, 0.15)
      for (const v of [0, 1]) {
        const foot = roof(a, u, v)
        const b = point(foot[0], 0, foot[2])
        d.t.beam(zinc, b, foot, 0.132)
        if (fine) pad(bronze, b[0], 0.129, b[2], 0.271, 0.263, 0.275, 0.025)
      }
      // A continuous folded outer hem. Two closed beams meeting at
      // every cloth sample would double the internal end faces.
      const sign = u ? 1 : -1
      const hem = (j: number, h: number, lip: number) => add(roof(a, j / n, u), [0, h, lip * sign])
      for (let j = 0; j < n; j++) {
        d.t.face(
          [
            hem(j, -0.052, 0),
            hem(j + 1, -0.052, 0),
            hem(j + 1, -0.036, 0.064),
            hem(j, -0.036, 0.064),
          ],
          d.iron,
          down,
        )
        d.t.face(
          [
            hem(j, -0.036, 0.064),
            hem(j + 1, -0.036, 0.064),
            hem(j + 1, 0.026, 0.061),
            hem(j, 0.026, 0.061),
          ],
          d.p.rib,
          [0, 0, sign],
        )
        d.t.face(
          [hem(j, 0.026, 0.061), hem(j + 1, 0.026, 0.061), hem(j + 1, 0, 0), hem(j, 0, 0)],
          d.p.trim,
          Y,
        )
      }
    }
    for (const k of signs) {
      beam(d.p.rib, [a, 0.936, z + 0.637 * k], [a + 4.236, 0.936, z + 0.637 * k], 0.146)
      pad(d.p.frame, a + 2.118 + k * 1.846, 0.493, z, 0.211, 0.962, 1.363)
    }
    pad(d.p.frame, a + 2.118, 1.064, z, 4.26, 0.244, 1.523, 0.037)
    if (fine)
      for (let j = 0; j < 4; j++)
        pad(j === 1 ? indigo : milk, a + 0.58 + j * 0.976, 1.259, z, 0.889, 0.178, 1.276, 0.064)
  }
}

// Cadenza. A stepped listening terrace is aimed at a faceted acoustic
// shell. Each leaf inclines over its own timber sounding board. The centre
// aisle stays open to the stage and there is a side escape at either end.
function recital(s: Section) {
  const { d, mid, fine, r, pad, beam } = s
  const x = -1.67,
    z = r + 11.7
  const wood = d.ice ? d.p.shell : oak
  if (!mid) pad(d.clay, x, 0.191, z, 16, 0.399, 4.51)
  else
    curb(
      s,
      x,
      z,
      [
        [0, 7.873, 2.174, 0.726, d.p.frame],
        [0.302, 7.95, 2.224, 0.731, d.iron],
        [0.332, 8.081, 2.307, 0.81, brass],
        [0.413, 8.081, 2.307, 0.81, wood],
      ],
      wood,
    )
  for (let j = -2; j <= 2; j++) {
    const u = x + j * 2.98,
      k = Math.abs(j)
    const rear = z + 1.983 - k * 0.375,
      front = z - 2.067 + k * 0.47,
      h = 3.329 - k * 0.212
    channel(
      s,
      u - 1.462,
      u + 1.462,
      [
        [rear - 0.42, 0.379],
        [rear - 0.366, h - 0.939],
        [rear + 0.082, h - 0.763],
        [rear + 0.139, 0.379],
      ],
      [wood, d.p.frame, d.accent],
      d.p.rib,
    )
    channel(
      s,
      u - 1.489,
      u + 1.489,
      [
        [front, h - 0.143],
        [front - 0.021, h],
        [rear + 0.233, h - 0.561],
        [rear + 0.103, h - 0.861],
      ],
      [brass, d.p.shell, d.p.frame],
      d.p.rib,
    )
    if (!mid) continue
    for (const k of signs)
      beam(
        d.p.frame,
        [u + k * 1.306, 0.374, rear - 0.28],
        [u + k * 1.306, h - 0.556, rear - 0.268],
        0.179,
        0.177,
      )
    pad(warm, u, h - 0.219, front + 0.22, 1.994, 0.086, 0.133)
    if (!fine) continue
    for (let i = -3; i <= 3; i++) {
      const a = u + i * 0.341
      beam(
        i === 0 ? brass : d.trellis,
        [a, 0.421, rear - 0.471],
        [a, h - 0.941, rear - 0.403],
        0.083,
        0.072,
      )
    }
    beam(zinc, [u, h - 1.617, rear - 0.503], [u, h - 0.313, front + 0.94], 0.156, 0.145)
  }
  for (let row = 0; row < 3; row++) {
    const y = 0.119 + (2 - row) * 0.173
    for (const k of signs) {
      const u = x + k * 4.045,
        v = z - 9.008 + row * 1.863
      pad(d.concrete, u, y * 0.5, v, 6.45, y, 1.729, mid ? 0.041 : 0)
      if (mid) settle(s, u, v - 0.179, y, 5.881, 1)
    }
  }
  if (fine)
    for (let j = 0; j < 2; j++)
      pad(
        d.deck,
        x,
        0.067 + j * 0.071,
        z - 2.818 + j * 0.373,
        1.814,
        0.136 + j * 0.142,
        0.387,
        0.024,
      )
}

// A trough of alpine herbs or a canopy of waxy broad leaves. Pairs of
// folded leaf planes grow from the soil instead of crossing the curb.
function herbs(s: Section, x: number, z: number, half: number) {
  const { d, fine, point } = s
  curb(
    s,
    x,
    z,
    [
      [0, half - 0.131, 0.51, 0.103, seal],
      [0.568, half, 0.637, 0.163, d.concrete],
      [0.649, half + 0.031, 0.667, 0.177, d.p.trim],
      [0.678, half - 0.12, 0.518, 0.117, d.p.rib],
      [0.604, half - 0.12, 0.518, 0.117, d.iron],
    ],
    charcoal,
  )
  const count = Math.max(3, Math.floor(half * 1.75)),
    n = fine ? 9 : 5
  for (let i = 0; i < count; i++) {
    const root = point(
      x + (half - 0.31) * ((2 * (i + 0.5)) / count - 1),
      0.584,
      z + 0.119 * Math.sin(i * 2.61),
    )
    for (let k = 0; k < n; k++) {
      const a = i * 7.12 + k * 2.4,
        c = Math.cos(a),
        v = Math.sin(a)
      const height =
        (s.dry ? 0.78 : s.ice ? 0.893 : 1.16) * (1 - (0.53 * k) / n + 0.119 * Math.sin(a))
      const fold = add(root, [0.286 * c, height * 0.687, 0.286 * v])
      const tip = add(root, [0.597 * c, height, 0.597 * v])
      for (const sign of signs) {
        const shoulder = add(fold, [0.134 * v * sign, -0.092, -0.134 * c * sign])
        const m = (k + i) % 3 === 0 ? reed : moss
        d.t.face([root, shoulder, fold], m, [c, 1, v])
        d.t.face([fold, shoulder, tip], m, [c, 1, v])
      }
    }
  }
}

// Estuary Clinic. A line of back-to-back recovery seats sits under a
// butterfly trellis. The gutter collects water over two planted beds.
// Taller inner cantilevers keep the walking loop free from cross braces.
function solarium(s: Section) {
  const { d, mid, fine, r, pad, beam } = s
  const z = r + 5.115
  if (!mid) {
    pad(d.p.trim, -1, 2.522, z, 16.82, 0.258, 5.32)
    for (const x of [-6, 4]) pad(d.p.frame, x, 1.318, z, 0.262, 2.641, 0.378)
    return
  }
  pad(d.p.frame, -1, 2.716, z, 17.34, 0.279, 0.383, 0.043)
  for (const x of [-8.871, -2.143, 6.782]) {
    pad(d.p.rib, x, 1.371, z, 0.261, 2.759, 0.304, 0.041)
    for (const k of signs)
      beam(d.trellis, [x, 1.327, z], [x + k * 0.229, 2.91, z + k * 1.721], 0.152, 0.181)
    if (fine) pad(milk, x, 0.237, z, 0.42, 0.491, 0.434, 0.063)
  }
  for (const k of signs) {
    for (const [u, w] of [
      [-5.588, 4.684],
      [2.194, 6.332],
    ])
      settle(s, u, z + 0.978 * k, 0, w, k)
    herbs(s, k === 1 ? -0.56 : -1.61, z + 3.03 * k, 5.122)
    const n = d.ice ? 13 : d.dry ? 28 : 19
    for (let j = 0; j < n; j++) {
      const u = -9.441 + (17.034 * (j + 0.5)) / n
      const width = (d.ice || d.dry ? 16.46 : 13.64) / n
      beam(
        j % 5 === 1 ? d.p.trim : d.ice ? milk : d.trellis,
        [u, 2.823, z + k * 0.101],
        [u, 3.203, z + k * 2.426],
        0.141,
        width,
      )
    }
    beam(d.p.frame, [-9.397, 2.963, z + k * 1.68], [7.533, 2.963, z + k * 1.68], 0.136, 0.161)
    beam(d.p.flank, [-9.44, 3.147, z + k * 2.29], [7.6, 3.147, z + k * 2.29], 0.117, 0.177)
    if (fine)
      for (const x of [-4.12, 3.639]) pad(d.signal, x, 2.626, z + 0.195 * k, 3.932, 0.052, 0.071)
  }
}

// New Tide workshop. A polar instrument with a stepped rain hood,
// anti-reflective objective and counterbalanced fork. Manufacturing
// dimensions are along the barrel, so the lens stays seated at any angle.
function optics(s: Section) {
  const { d, w, point, mid, fine, pad, beam } = s
  const t = d.t,
    x = -w - 5.644,
    z = 0.31
  if (!mid) {
    pad(d.p.frame, x, 1.091, z, 1.84, 2.21, 1.39)
    beam(d.p.shell, [x, 1.691, z - 1.341], [x, 2.631, z + 1.742], 1.16, 1.16)
    return
  }
  curb(
    s,
    x,
    z,
    [
      [0, 2.143, 2.684, 0.753, d.iron],
      [0.309, 2.016, 2.633, 0.749, d.p.rib],
      [0.401, 2.016, 2.633, 0.749, d.accent],
      [0.457, 1.92, 2.522, 0.701, zinc],
    ],
    grate,
  )
  const hub = point(x, 2.167, z),
    axis: V = [0, 0.288, Math.sqrt(1 - 0.288 * 0.288)]
  const n = fine ? 36 : 14
  const axial = (u: number) => add(hub, mul(axis, u))
  t.pipe(d.p.frame, point(x, 0.439, z), point(x, 1.195, z), 1.125, n, 0.872)
  t.pipe(brass, point(x, 1.167, z), point(x, 1.303, z), 0.924, n)
  t.pipe(d.iron, point(x - 0.948, 2.167, z), point(x + 0.948, 2.167, z), 0.164, n)
  for (const k of signs) {
    const q = x + k * 0.75
    t.loft(
      d.p.rib,
      [
        [1.256, 0.131, 0.491, 0.064],
        [1.978, 0.114, 0.326, 0.057],
        [2.369, 0.078, 0.141, 0.058],
      ],
      point(q, 0, z),
      [Y, X, [0, 0, -1]],
    )
    t.pipe(d.accent, point(q, 2.167, z), point(x + k * 0.957, 2.167, z), 0.233, n)
  }
  t.pipe(indigo, axial(-1.402), axial(0.511), 0.389, n, 0.456)
  t.pipe(d.p.shell, axial(0.397), axial(1.769), 0.524, n, 0.612)
  t.pipe(seal, axial(1.734), axial(1.803), 0.516, n)
  t.pipe(metal.glass(0x276078), axial(1.789), axial(1.812), 0.464, n)
  if (!fine) return
  t.turn(
    zinc,
    hub,
    [
      [1.737, 0.633],
      [1.922, 0.642],
      [1.987, 0.601],
      [1.987, 0.566],
      [1.741, 0.549],
    ],
    n,
    along(hub, axial(1)),
  )
  for (const v of [-1.324, -0.873, 0.441, 1.563])
    t.pipe(brass, axial(v), axial(v + 0.089), v < 0 ? 0.433 : 0.628, n)
  pad(d.p.frame, x - 1.699, 0.744, z - 1.158, 0.525, 0.613, 0.819, 0.055)
  pad(cool, x - 1.699, 1.048, z - 1.158, 0.337, 0.037, 0.567)
  for (let j = 0; j < 3; j++)
    pad(d.p.rib, x, 0.081 + j * 0.061, z - 3.348 + j * 0.33, 1.461, 0.168 + j * 0.124, 0.361, 0.021)
}

// Soundings Registry. Three straight struts meet the same suspended feed.
// One radial section turns through a full revolution, including the back
// of the bowl, the rolled edge and a dark central isolation gasket.
function sounder(s: Section) {
  const { d, w, point, pad, mid, fine } = s
  const x = w + 5.589,
    z = -1.712,
    t = d.t
  const n = fine ? 36 : mid ? 14 : 8
  const centre = point(x, 1.57, z),
    axis = unit([0.247, 1, -0.283])
  const axes = along(centre, add(centre, axis))
  const axial = (h: number) => add(centre, mul(axis, h))
  t.pipe(d.p.frame, point(x, 0, z), point(x, 1.39, z), 1.511, n, 0.729)
  t.pipe(indigo, point(x, 1.247, z), point(x, 1.733, z), 0.497, n)
  if (!mid) {
    t.pipe(d.p.shell, centre, axial(0.543), 0.884, n, 2.81)
    return
  }
  t.turn(
    d.p.shell,
    centre,
    [
      [-0.206, 0.312],
      [-0.182, 1.158],
      [0.083, 2.015],
      [0.544, 2.894],
      [0.62, 2.912],
      [0.656, 2.819],
      [0.218, 1.986],
      [-0.049, 1.156],
      [-0.084, 0.312],
    ],
    n,
    axes,
  )
  t.pipe(seal, axial(-0.17), axial(0.056), 0.37, n)
  const radial = (h: number, r: number, angle: number) =>
    add(axial(h), add(mul(axes[1], r * Math.cos(angle)), mul(axes[2], r * Math.sin(angle))))
  const feed = axial(1.538)
  for (let j = 0; j < 3; j++) t.beam(d.p.frame, radial(0.521, 2.525, j * 2.0943951), feed, 0.106)
  t.pipe(brass, axial(1.358), axial(1.71), 0.248, n, 0.144)
  if (!fine) return
  for (let j = 0; j < 12; j++) {
    const phi = (j * Math.PI) / 6
    t.beam(zinc, radial(-0.214, 1.04, phi), radial(0.073, 2.06, phi), 0.107, 0.073)
    t.beam(zinc, radial(0.039, 1.99, phi), radial(0.537, 2.91, phi), 0.106, 0.079)
  }
  t.turn(
    brass,
    centre,
    [
      [0.539, 2.904],
      [0.602, 2.96],
      [0.664, 2.914],
      [0.644, 2.867],
    ],
    n,
    axes,
  )
  for (const k of signs) {
    pad(d.p.trim, x + k * 1.731, 0.22, z, 0.61, 0.468, 1.47, 0.059)
    t.pipe(zinc, point(x + k * 1.679, 0.34, z), point(x + k * 0.734, 1.339, z), 0.136, 12)
  }
}

// Cloudbank. A propagation room with a raised north-light monitor,
// sliding glass ridge and open potting arcade. Offset the work aisle
// from the insulated growing bench, leaving a route past either end.
function nursery(s: Section) {
  const { d, mid, fine, point, beam, pad, r } = s
  const z = r + 5.764,
    x = -2.426
  const a = x - 13.091,
    c = x + 12.682
  const glass = metal.glass(d.ice ? 0x315266 : d.dry ? 0x417469 : 0x316664)
  channel(
    s,
    a,
    c,
    [
      [z - 3.382, 0],
      [z - 3.263, 1.62],
      [z - 2.077, 2.726],
      [z - 0.382, 3.121],
      [z + 0.921, 2.521],
      [z + 1.401, 1.446],
      [z + 1.52, 0],
    ],
    [d.accent, glass, glass, glass, glass, d.p.frame],
    d.accent,
  )
  if (!mid) return
  const n = fine ? 14 : 7
  for (let j = 0; j <= n; j++) {
    const u = a + ((c - a) * j) / n
    const path: V[] = [
      [u, 0, z - 3.4],
      [u, 1.674, z - 3.318],
      [u, 2.767, z - 2.103],
      [u, 3.181, z - 0.382],
      [u, 2.56, z + 0.96],
      [u, 1.506, z + 1.472],
      [u, 0, z + 1.596],
    ]
    for (let i = 1; i < path.length; i++)
      beam(j === 0 || j === n ? d.p.trim : milk, path[i - 1], path[i], 0.144, 0.132)
    if (!fine || j % 3) continue
    pad(d.p.frame, u, 1.356, z - 3.396, 0.275, 0.731, 0.219, 0.027)
    pad(warm, u, 1.57, z - 3.522, 0.171, 0.196, 0.074)
  }
  beam(d.p.shell, [a - 0.139, 0.446, z + 1.54], [c + 0.171, 0.446, z + 1.54], 0.256, 0.239)
  // A rain hood stands off the ridge on metal saddles.
  for (let j = 0; j < 4; j++) {
    const u = a + 3.233 + j * 6.42
    pad(d.p.trim, u, 3.194, z - 0.419, 5.98, 0.181, 0.482, 0.054)
    beam(zinc, [u - 2.973, 3.269, z - 0.459], [u + 2.973, 3.269, z - 0.459], 0.117, 0.19)
  }
  const long = [a + 4.7, c - 4.257]
  for (const u of long) {
    herbs(s, u, z + 3.871, 3.383)
    if (fine) {
      pad(d.p.flank, u, 0.493, z + 2.33, 5.893, 0.16, 0.451, 0.05)
      for (const k of signs) pad(d.p.rib, u + k * 2.321, 0.256, z + 2.33, 0.316, 0.472, 0.359)
    }
  }
  if (fine) {
    // A framed insulated door faces the end path instead of opening
    // straight into one of the growing beds.
    pad(d.p.frame, c + 0.076, 1.154, z - 1.203, 0.173, 2.34, 1.574, 0.052)
    pad(d.accent, c + 0.163, 1.08, z - 1.203, 0.066, 2.093, 1.363, 0.048)
    pad(tide, c + 0.209, 1.51, z - 1.177, 0.052, 0.665, 0.976)
    pad(cool, c + 0.239, 2.23, z - 1.203, 0.078, 0.094, 0.943)
    d.t.pipe(
      brass,
      point(c + 0.235, 0.725, z - 0.703),
      point(c + 0.235, 1.356, z - 0.703),
      0.043,
      10,
    )
  }
}

export function civic(b: House, w: number, r: number) {
  const s = section(b, w, r)
  switch (b.d.role) {
    case 0:
      if (b.index === 1) plunge(s)
      if (b.index === 2) coolers(s)
      if (b.index === 3) sails(s)
      break
    case 1:
      if (b.index === 3) recital(s)
      break
    case 2:
      if (b.index === 4) solarium(s)
      break
    case 3:
      if (b.index === 0) optics(s)
      break
    case 4:
      if (b.index === 0) sounder(s)
      break
    case 5:
      if (b.index === 1) nursery(s)
      break
  }
}
