import { type V, type Coating, tau } from '../../../../vessel/geometry'
import { metal } from '../../../../port/metalwork'
import { bronze, milk, oak, seal, signs, zinc, install, warm } from '../../../commons/district'
import type { Terrace } from '../lot'
import { coal, herbs, landing, radial, task, teak, vertical, cup, canvas } from './joinery'
import { pillow } from './soft'
import { grove } from './foliage'

const hot = metal.optic(0xf47a36)
const enamel = metal.enamel(0x4a5554)
const clay = metal.grit(0xa65e46)

// A recessed catalytic fire. Its raised heat shield separates the
// coals from the hand rest, no open flame on windy upper levels.
function brazier(s: Terrace, x: number, z: number, large: boolean) {
  const { d } = s
  const { t, fine } = d
  const c: V = [x, 0, z]
  const n = fine ? 22 : 9
  const r = large ? 0.673 : 0.437
  t.turn(
    d.shadow,
    c,
    [
      [0.022, r * 0.66],
      [0.215, r * 0.669],
      [0.383, r],
      [0.441, r],
      [0.441, r * 0.731],
      [0.356, r * 0.671],
    ],
    n,
    vertical,
  )
  t.turn(
    hot,
    c,
    [
      [0.356, r * 0.671],
      [0.356, 0],
    ],
    n,
    vertical,
  )
  if (!fine) return
  t.turn(
    bronze,
    c,
    [
      [0.344, r * 0.894],
      [0.391, r + 0.015],
      [0.421, r + 0.014],
      [0.441, r - 0.027],
    ],
    n,
    vertical,
  )
  for (let j = 0; j < 18; j++) {
    const a = (j * tau) / 18,
      r0 = r * (j % 3 === 1 ? 0.258 : 0.528)
    const p = radial(x, z, r0, a, 0.362)
    t.pipe(
      j % 2 ? coal : clay,
      [p[0], 0.348, p[2]],
      [p[0] + 0.017, p[1] + 0.045 + (j % 4) * 0.018, p[2] - 0.01],
      r * 0.128,
      6,
      r * 0.075,
    )
  }
  for (const side of signs) {
    const line = z + side * r * 0.825
    t.pipe(seal, [x - 0.165, 0.445, line], [x + 0.165, 0.445, line], 0.022, 7)
  }
}

// Cantilever lounge with a leather sling. The bent side frames reach
// the armrests and meet the seat rail at the underside of the pad.
function lounge(s: Terrace, x: number, z: number, heading: number, left: boolean) {
  const { d } = s
  const { t, fine, box } = d
  install(d, x, z, Math.cos(heading), Math.sin(heading), () => {
    const body = left ? d.accent : d.ice ? clay : canvas
    if (!fine) {
      box(body, 0, 0.408, 0, 0.873, 0.161, 0.81)
      t.beam(body, [0, 0.378, -0.294], [0, 0.986, -0.472], 0.184, 0.836)
      for (const side of signs) box(d.iron, side * 0.333, 0.219, 0, 0.086, 0.373, 0.643)
      return
    }
    pillow(d, body, 0, 0.423, 0.007, 0.835, 0.181, 0.763, 0.067, teak)
    pillow(d, body, 0, 0.769, -0.343, 0.854, 0.195, 0.681, 1.279, teak)
    box(d.iron, 0, 0.337, 0, 0.791, 0.062, 0.67, 0.024)
    for (const k of signs) {
      const u = 0.42 * k
      const foot: V = [u, 0.074, -0.379],
        toe: V = [u, 0.074, 0.361]
      const front: V = [u, 0.617, 0.319],
        elbow: V = [u, 0.661, -0.332]
      t.pipe(zinc, foot, toe, 0.041, 7)
      t.pipe(zinc, toe, front, 0.041, 7)
      t.pipe(zinc, elbow, front, 0.039, 7)
      t.pipe(zinc, [u, 0.312, -0.207], [u, 1.019, -0.442], 0.039, 7)
      t.beam(d.iron, [u, 0.333, -0.283], [u, 0.333, 0.35], 0.066, 0.075)
      t.beam(d.iron, [u, 0.33, -0.218], foot, 0.071, 0.061)
      t.beam(oak, [u, 0.711, -0.327], [u, 0.668, 0.35], 0.066, 0.122, 0.021)
      t.pipe(bronze, [u - k * 0.023, 0.627, 0.318], [u + k * 0.054, 0.627, 0.318], 0.039, 7)
    }
    if (left) pillow(d, canvas, -0.164, 0.688, -0.097, 0.417, 0.132, 0.391, 1.137)
  })
}

type Moulding = [radius: number, y: number, finish: Coating]
// Continuous masonry base and pressed copper weather return. The seat
// follows the inside of the curve, with room to stand between it and the
// brazier. The two ends open to the view rather than closing a full ring.
export function hearth(s: Terrace) {
  const { a, r, depth, d } = s
  const { mid, t, dry, fine, ice, box, p } = d
  const radius = Math.min(depth - 1.324, 4.068, a * 0.553)
  const x = a > 7.76 ? -a * 0.273 : 0
  const z = radius - r + 0.248
  const angle = dry ? 1.232 : 1.113
  const weather = dry ? clay : ice ? milk : teak
  const high = ice ? 3.187 : dry ? 2.864 : 2.624
  const shade = Math.min(radius * 0.57, ice ? 1.52 : dry ? 1.383 : 1.046)
  const cushion = ice ? d.accent : canvas
  const strip = (q: Moulding[], from: number, to: number, n: number) => {
    const point = (a: number, i: number) => radial(x, z, q[i][0], a, q[i][1])
    for (let j = 0; j < n; j++) {
      const k = from + ((to - from) * j) / n,
        h = from + ((to - from) * (j + 1)) / n
      for (let i = 1; i < q.length; i++) {
        const dy = q[i][1] - q[i - 1][1]
        const dr = q[i - 1][0] - q[i][0]
        const len = Math.hypot(dy, dr)
        const norm = (phi: number): V => [
          (Math.sin(phi) * dy) / len,
          dr / len,
          (-Math.cos(phi) * dy) / len,
        ]
        t.face(
          [point(k, i - 1), point(h, i - 1), point(h, i), point(k, i)],
          q[i][2],
          norm((k + h) * 0.5),
          [norm(k), norm(h), norm(h), norm(k)],
        )
      }
    }
  }
  const n = fine ? 24 : 9
  const outer = radius + 0.043
  const under = radius - shade
  if (!mid) {
    strip(
      [
        [outer, 0.013, weather],
        [outer, high, weather],
        [under, high + 0.122, p.flank],
        [under, 1.153, p.glass],
      ],
      -angle,
      angle,
      7,
    )
    return
  }
  const l = x - radius - 0.361,
    rgt = x + radius + 0.361
  const sitting = r - z > 2.687 && radius > 3.262
  landing(
    d,
    d.dry ? d.clay : d.deck,
    l,
    rgt,
    0.038 - r,
    z + (sitting ? 2.163 : 0.774),
    sitting ? 1.432 : 0.331,
  )
  // Windward skin, the raked back pad and the seat are one return.
  strip(
    [
      [radius, 0.018, d.iron],
      [radius, high, weather],
      [radius - 0.129, high, p.trim],
      [radius - 0.154, 1.039, d.ice ? d.clay : p.glass],
      [radius - 0.201, 1.048, d.trellis],
      [radius - 0.269, 0.621, cushion],
      [radius - 0.318, 0.493, cushion],
      [radius - 0.683, 0.499, cushion],
      [radius - 0.757, 0.455, cushion],
      [radius - 0.757, 0.335, d.trellis],
      [radius - 0.686, 0.303, warm],
      [radius - 0.668, 0.251, seal],
      [radius - 0.668, 0.018, d.shadow],
    ],
    -angle,
    angle,
    n,
  )
  strip(
    [
      [outer, high - 0.153, weather],
      [outer, high + 0.039, zinc],
      [under, high + 0.178, dry ? d.clay : d.p.shell],
      [under, high + 0.114, bronze],
      [under + 0.016, high + 0.068, d.signal],
      [under + 0.016, high + 0.021, bronze],
      [radius - 0.144, high - 0.134, d.iron],
    ],
    -angle,
    angle,
    n,
  )
  for (const k of signs) {
    const q = angle * k
    const top = radial(x, z, radius - 0.082, q, high + 0.058)
    t.beam(p.trim, radial(x, z, radius - 0.082, q, 0.029), top, 0.184, 0.181)
    t.beam(p.trim, radial(x, z, under, q, high + 0.089), top, 0.129, 0.109)
    const tangent: V = [k * Math.cos(q), 0, k * Math.sin(q)]
    const arm = (r: number, y: number) => radial(x, z, r, q, y)
    t.face(
      [
        arm(radius, 0.023),
        arm(radius, 1.132),
        arm(radius - 0.179, 1.132),
        arm(radius - 0.737, 0.47),
        arm(radius - 0.677, 0.028),
      ],
      d.iron,
      tangent,
    )
    const e = radial(x, z, radius - 0.512, q * 0.962, 0.674)
    t.beam(d.trellis, arm(radius - 0.185, 0.662), arm(radius - 0.721, 0.712), 0.087, 0.153)
    if (fine) t.pipe(zinc, [e[0], 0.397, e[2]], [e[0], 0.681, e[2]], 0.044, 8)
  }
  const lens = radius - Math.min(shade * 0.717, 0.396)
  // The batten sits on the chord at the centre of the canopy.
  const lampY = high - 0.044
  d.box(d.iron, x, lampY, z - lens, 0.91, 0.208, 0.258)
  task(d, x, lampY - 0.103, z - lens, 0.795)
  brazier(s, x, z, radius > 2.447)
  if (sitting) {
    lounge(s, x - 1.451, z + 0.987, 2.143, true)
    lounge(s, x + 1.272, z + 1.237, -2.449, false)
  }
  if (a + x - radius > 2.964) grove(d, x - radius - 1.648, z - 0.784, true)
  if (a - x - radius > 6) grove(d, x + radius + 2.792, z + 0.139)
  if (fine) {
    const cells = radius < 2.5 ? 10 : 16
    for (let i = 1; i < cells; i++) {
      const k = angle * ((2 * i) / cells - 1)
      const post = (rho: number, y: number) => radial(x, z, rho, k, y)
      t.beam(ice ? zinc : bronze, post(radius, 0.047), post(outer, high - 0.057), 0.087, 0.108)
      t.beam(d.trellis, post(radius - 0.141, high - 0.116), post(under, high + 0.031), 0.119, 0.083)
      t.beam(seal, post(radius - 0.761, 0.496), post(radius - 0.274, 0.506), 0.036, 0.023)
      if (i % 2 === 0)
        t.beam(d.iron, post(radius - 0.162, 1.091), post(radius - 0.135, high), 0.087, 0.097)
      if (i % 4 === 1 && radius > 2.8) {
        const where = post(radius - 0.371, 0.702)
        install(d, where[0], where[2], Math.cos(k), -Math.sin(k), () => {
          pillow(d, i === 5 ? d.accent : clay, 0, 0.709, 0, 0.361, 0.176, 0.463, 1.201, oak)
        })
      }
    }
    // A second, lower ceramic shelf at the free side.
    const end = x + radius + 0.118
    t.pipe(zinc, [end, 0.033, z - 0.316], [end, 0.576, z - 0.316], 0.083, 10)
    t.pipe(enamel, [end, 0.523, z - 0.316], [end, 0.613, z - 0.316], 0.386, 18, 0.437)
    cup(d, end + 0.062, 0.612, z - 0.379, milk)
    cup(d, end + 0.116, 0.612, z - 0.127, enamel)
    const pot: V = [end - 0.171, 0.612, z - 0.286]
    t.turn(
      teak,
      pot,
      [
        [0, 0.081],
        [0.073, 0.119],
        [0.154, 0.108],
        [0.223, 0.068],
        [0.229, 0.082],
        [0.237, 0.071],
        [0.259, 0.017],
        [0.259, 0],
      ],
      14,
      vertical,
    )
    t.pipe(bronze, [pot[0], 0.859, pot[2]], [pot[0], 0.896, pot[2]], 0.016, 8, 0.026)
    t.pipe(milk, [pot[0] - 0.061, 0.702, pot[2]], [pot[0] - 0.19, 0.843, pot[2]], 0.058, 10, 0.026)
    t.pipe(coal, [pot[0] - 0.187, 0.842, pot[2]], [pot[0] - 0.192, 0.846, pot[2]], 0.017, 10)
    const handle = (y: number, v: number): V => [pot[0], y, pot[2] - v]
    const bends = [
      handle(0.686, 0.092),
      handle(0.687, 0.162),
      handle(0.785, 0.174),
      handle(0.793, 0.071),
    ]
    for (let i = 1; i < bends.length; i++) t.pipe(bronze, bends[i - 1], bends[i], 0.017, 8)
  }
  if (a > 7.76) {
    const w = Math.min(4.674, a * 0.404)
    const end = a - w * 0.5 - 0.299
    herbs(d, end, 0.69 - r, w)
    const v = 1.499 - r
    box(d.shadow, end, 0.211, v, w - 0.511, 0.416, 0.531)
    box(oak, end, 0.466, v, w - 0.269, 0.119, 0.634, fine ? 0.041 : 0)
    if (fine) {
      for (const k of signs)
        box(d.iron, end + k * (w * 0.5 - 0.291), 0.248, v, 0.148, 0.492, 0.603, 0.031)
      for (let i = -1; i <= 1; i++)
        pillow(
          d,
          i === 1 ? canvas : d.accent,
          end + (w - 0.65) * 0.301 * i,
          0.576,
          v,
          (w - 0.68) * 0.286,
          0.113,
          0.472,
        )
    }
  }
}
