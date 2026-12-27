import { type V, sub, unit, Y } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { arc, radial, vertical } from '../../../citykit/civic/fabrication'
import { tint } from '../../../citykit/civic/joinery'
import { noise } from '../../../citykit/civic/wear'
import { leaf } from '../../roofline/setback/living/foliage'
import { type Yard, brass, down, heartwood, timber } from './yard'
import { treeCentre } from './canopy'

type Point = [number, number]
// The poured walk makes a tongue on the house side, behind it the orchard
// projects past the shelter. Its outer arris drops to the street datum.
const lodge: Point[] = [
  [-10.59, -4.21],
  [-9.36, -5.54],
  [-1.64, -5.54],
  [1.17, -4.32],
  [3.74, -5.3],
  [6.39, -5.3],
  [9.19, -3.55],
  [9.88, -0.47],
  [8.17, 2.11],
  [5.19, 3.16],
  [1.69, 3.16],
  [-0.32, 5.07],
  [-0.32, 6.92],
  [-4.38, 6.92],
  [-4.38, 4.31],
  [-6.27, 2.93],
  [-9.19, 2.93],
  [-10.59, 1.51],
]
const arbor: Point[] = [
  [-6.54, -1.27],
  [-5.32, -3.23],
  [-2.7, -4.18],
  [0.48, -3.11],
  [5.45, -3.11],
  [6.68, -1.73],
  [6.68, 1.35],
  [5.66, 2.68],
  [5.66, 5.25],
  [2.48, 5.25],
  [2.48, 4.34],
  [0.97, 3.11],
  [-3.67, 3.11],
  [-5.86, 1.69],
]

// Twelve centimetres of easing, then a 24 mm bronze echo. The inlet
// remains open. The finish at the threshold runs out without a step.
function apron(s: Yard) {
  const { g, d, fine } = s
  const shape = s.lodge ? lodge : arbor
  const colour = tint(d.deck, 1.095)
  const segments = shape.map(([x, z], i) => {
    const [a, b] = shape[(i + 1) % shape.length]
    return unit([z - b, 0, a - x])
  })
  const ring = (w: number, y: number) =>
    shape.map(([x, z], i): V => {
      const a = segments[(i + shape.length - 1) % shape.length],
        b = segments[i]
      const scale = w / (1 + a[0] * b[0] + a[2] * b[2])
      return [x + scale * (a[0] + b[0]), y, z + scale * (a[2] + b[2])]
    })
  const lo = ring(0, 0),
    hi = ring(0.12, 0.024)
  const inner = ring(fine ? 0.222 : 0.12, 0.024)
  const edge = fine ? ring(0.198, 0.024) : inner
  // An interior point sees the body but not the three projections.
  // Ear-clipping leaves the non-convex outside edges intact.
  const border = inner.slice()
  const side = ([x, , z]: V, [a, , b]: V, [u, , v]: V) => (a - x) * (v - z) - (b - z) * (u - x)
  while (border.length > 3) {
    const ear = border.findIndex((p, i) => {
      const n = border.length,
        q = border[(i + n - 1) % n],
        r = border[(i + 1) % n]
      return (
        side(q, p, r) > 0.001 &&
        !border.some(
          (v) =>
            p !== v &&
            q !== v &&
            r !== v &&
            side(q, p, v) >= 0 &&
            side(p, r, v) >= 0 &&
            side(r, q, v) >= 0,
        )
      )
    })
    if (ear < 0) throw Error('Fold in inn apron')
    const n = border.length
    g.face([border[(ear + n - 1) % n], border[ear], border[(ear + 1) % n]], colour, Y)
    border.splice(ear, 1)
  }
  g.face(border, colour, Y)
  if (!s.mid) return
  for (let i = 0; i < shape.length; i++) {
    const j = (i + 1) % shape.length
    g.face([lo[i], hi[i], hi[j], lo[j]], d.shadow, Y)
    if (fine) {
      g.face([hi[i], edge[i], edge[j], hi[j]], colour, Y)
      g.face([edge[i], inner[i], inner[j], edge[j]], brass, Y)
    }
  }
}

const mulch = metal.grit(0x3c342c)
const sedge = [metal.grit(0x59734c), metal.grit(0x77944b), metal.grit(0x6a7c56)]
const straw = [metal.grit(0xb9994d), metal.grit(0x908044), metal.grit(0x98a45c)]
const heath = [metal.grit(0x688476), metal.grit(0x486369), metal.grit(0x97aaa4)]

function border(s: Yard, at: V, r: number) {
  const greens = s.dry ? straw : s.ice ? heath : sedge
  // Three groups of underplanting. Leave the root flares visible in front.
  for (let i = 0; i < 37; i++) {
    const a = 1.18 + 1.92 * (i % 3) + noise(3 * i) * 1.15
    const u = r - 0.24 - 0.43 * noise(53 * i)
    const p = radial(a, u)
    const base: V = [at[0] + p[0], 0.371, at[2] + p[2]]
    const h = 0.19 + 0.44 * noise(2.9 * i)
    for (let j = 0; j < 8; j++) {
      const k = a + 2.4 * j
      const rise = h * (1.07 - 0.073 * j) * (0.737 + 0.5 * noise(6 * k))
      leaf(
        s.d,
        base,
        k,
        h * (0.115 + j * 0.088),
        rise,
        h * (s.dry ? 0.044 : 0.102),
        rise * (s.ice ? 0.15 : s.dry ? 0.123 : 0.39),
        greens[(i + j) % 3],
        j < 4 ? 1 : 0,
      )
    }
  }
}

// The seat has a stone toe, planting upstand, mulch below the seat and
// short arc segments of replaceable hardwood over concealed steel shoes.
function bed(s: Yard) {
  const { g, d, m, fine, mid } = s
  const r = s.lodge ? 2.77 : 2.19
  const at = treeCentre(s)
  if (!mid) {
    g.turn(
      d.concrete,
      at,
      [
        [0, r],
        [0.464, r],
        [0.464, 0],
      ],
      8,
      vertical,
    )
    return
  }
  const n = fine ? 58 : 18
  if (fine) {
    g.turn(
      d.shadow,
      at,
      [
        [0, r - 0.178],
        [0.224, r - 0.178],
        [0.224, r - 0.087],
      ],
      n,
      vertical,
    )
    g.turn(
      d.concrete,
      at,
      [
        [0.224, r - 0.087],
        [0.388, r - 0.087],
        [0.396, r - 0.096],
        [0.396, r - 0.57],
        [0.426, r - 0.57],
        [0.436, r - 0.58],
        [0.436, r - 0.631],
        [0.426, r - 0.642],
        [0.371, r - 0.642],
      ],
      n,
      vertical,
    )
    g.turn(
      mulch,
      at,
      [
        [0.371, r - 0.642],
        [0.384, 0],
      ],
      n,
      vertical,
    )
    border(s, at, r - 0.642)
  } else {
    g.turn(
      d.concrete,
      at,
      [
        [0, r - 0.097],
        [0.415, r - 0.097],
        [0.415, r - 0.586],
      ],
      n,
      vertical,
    )
    g.turn(
      mulch,
      at,
      [
        [0.415, r - 0.586],
        [0.415, 0],
      ],
      n,
      vertical,
    )
  }
  const arcs = s.lodge
    ? [
        [-1.76, -0.36],
        [0.11, 0.95],
        [2.38, 4.2],
      ]
    : [
        [-0.77, 0.82],
        [1.22, 2.48],
        [3.76, 4.93],
      ]
  for (const [a, b] of arcs) {
    if (!fine) {
      arc(g, heartwood, [at[0], 0.438, at[2]], r - 0.244, 0.494, 0.066, a, b, 4)
      continue
    }
    const count = Math.ceil(((b - a) * (r - 0.28)) / 0.87)
    const pitch = (b - a) / count
    for (let i = 0; i < count; i++) {
      const u = a + i * pitch,
        v = u + pitch
      arc(g, m.frame, [at[0], 0.408, at[2]], r - 0.287, 0.41, 0.026, u + 0.018, v - 0.018, 3)
      for (let k = 0; k < 4; k++) {
        const wood = tint(timber, 0.841 + 0.216 * noise(71 * u + 19 * k))
        arc(g, wood, [at[0], 0.454, at[2]], r - 0.09 - 0.127 * k, 0.119, 0.067, u + 0.003, v - 0.003, 4)
      }
      // A recessed downlight behind the lip, never an exposed luminous rim.
      if (i % 2 === 0) {
        const from = radial((u + v) * 0.5 - 0.086, r - 0.144),
          to = radial((u + v) * 0.5 + 0.086, r - 0.144)
        const diff = sub(to, from)
        const out = unit(radial((v + u) / 2))
        const q: V = [at[0] + from[0], 0.223, at[2] + from[2]]
        const point = (fraction: number, w: number): V => [
          q[0] + fraction * diff[0] + w * out[0],
          q[1],
          q[2] + fraction * diff[2] + w * out[2],
        ]
        g.face([point(0.06, 0), point(0.94, 0), point(0.94, 0.031), point(0.06, 0.031)], m.glow, down)
      }
    }
  }
}

export function garden(s: Yard) {
  s.w.heatedFloor(() => apron(s))
  bed(s)
}
