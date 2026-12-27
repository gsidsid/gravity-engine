// Plant access and heat recovery. The mezzanine belongs to the plenum
// itself, leaving the equipment leases on the roof below unobstructed.
import { metal, formedTube } from '../../port/metalwork'
import { type V, X, Y, Z } from '../../vessel/geometry'
import { sweep } from '../terminal/profiles'
import { type Site, nickel, rubber, bronze, paper, sides, warm } from './site'

const grate = metal.grate()
const copper = metal.satin(0xad6745)
const navy = metal.enamel(0x355165)
const soot = metal.carbon(0x2f3030)

export function housing(
  b: Site,
  x: number,
  z: number,
  u: number,
  v: number,
  y: number,
  top: number,
) {
  const { t, mid, fine, p, ink, box, id, light } = b
  const a = x - u,
    c = x + u,
    rear = z - v,
    front = z + v
  const hot = id === 9,
    pool = id === 10
  const face = hot || id === 4 ? bronze : pool ? navy : p.frame
  const hatch = id === 6 || id === 9 || id === 10 ? c - 1.509 : a + 1.426
  // The lower stringer ties both ends into the lift head. Return the
  // outside fascia through two mitres into the leading beam.
  const shelf = top + 0.247
  const flush = (x: number): V[] => [
    [x, top - 0.52, front - 0.003],
    [x, top - 0.531, front + 0.161],
    [x, top - 0.197, front + 0.459],
    [x, shelf - 0.106, front + 0.457],
    [x, shelf, front + 0.381],
    [x, shelf, front - 1.036],
    [x, top - 0.021, front - 1.071],
  ]
  if (!mid) {
    t.face(
      [
        [a, top - 0.27, front + 0.261],
        [c, top - 0.27, front + 0.261],
        [c, shelf, front + 0.261],
        [a, shelf, front + 0.261],
      ],
      ink,
      Z,
    )
    t.face(
      [
        [a, shelf, front + 0.261],
        [c, shelf, front + 0.261],
        [c, shelf, front - 1.036],
        [a, shelf, front - 1.036],
      ],
      grate,
      Y,
    )
    t.face(
      [
        [a, top - 0.41, front],
        [c, top - 0.41, front],
        [c, top - 0.27, front + 0.261],
        [a, top - 0.27, front + 0.261],
      ],
      p.frame,
      [0, -1, 0],
    )
    for (const k of sides) {
      const u = x + k * (c - a) * 0.5
      t.face(
        [
          [u, top - 0.41, front],
          [u, top - 0.27, front + 0.261],
          [u, shelf, front + 0.261],
          [u, shelf, front - 1.036],
          [u, top, front - 1.036],
        ],
        p.rib,
        [k, 0, 0],
      )
    }
    return
  }
  sweep(
    b.g,
    [flush(a + 0.034), flush(c - 0.034)],
    [p.dark, face, ink, p.rib, grate, p.frame, p.frame],
    p.rib,
  )
  // A ladder bay interrupts the return. Both rails curve over its top
  // edge. At close range the hooks fold under the landing to a heel plate.
  const lip = shelf + 1.025
  for (const k of sides) {
    const end = x + k * (u - 0.118)
    const start = hatch + k * 0.556
    const at = (x: number, y: number): V => [x, y, front + 0.341]
    const sections = Math.max(1, Math.ceil(Math.abs(end - start) / 2.96))
    const cap = hot || pool ? ink : p.rib
    t.beam(cap, at(start, lip), at(end, lip), 0.107, 0.086)
    if (fine) t.beam(nickel, at(start, shelf + 0.506), at(end, shelf + 0.506), 0.057, 0.049)
    const n = fine ? sections : Math.ceil(sections / 2)
    for (let i = 0; i <= n; i++) {
      const q = start + ((end - start) * i) / n
      t.beam(p.frame, at(q, shelf - 0.063), at(q, lip + 0.027), 0.092, 0.081)
      if (!fine) continue
      box(nickel, q, shelf + 0.053, front + 0.348, 0.184, 0.161, 0.154, 0.014)
      if (i === 0 || i === n) box(light, q, lip - 0.036, front + 0.401, 0.122, 0.107, 0.051)
    }
    const rail = hatch + k * 0.407
    if (fine)
      formedTube(
        t,
        nickel,
        [
          [rail, y + 0.191, front + 0.708],
          [rail, lip, front + 0.708],
          [rail, lip, front - 0.179],
          [rail, shelf - 0.032, front - 0.179],
        ],
        0.056,
        0.176,
        7,
      )
    else box(nickel, rail, (y + lip) / 2, front + 0.708, 0.102, lip - y, 0.097)
    for (const h of [y + 0.23, top - 0.745]) {
      t.beam(face, [rail, h, front - 0.018], [rail, h, front + 0.738], 0.133, 0.114)
      if (fine) box(ink, rail, h, front + 0.086, 0.226, 0.28, 0.183, 0.027)
    }
    // A weather seal follows three sides. Keep the header gutter free.
    const q = x + k * (u - 0.083)
    t.beam(face, [q, top - 0.066, rear + 0.106], [q, top - 0.066, front - 1.079], 0.256, 0.207)
    if (fine) {
      t.beam(p.rib, [q, top + 0.059, rear + 0.111], [q, top + 0.059, front - 1.139], 0.074, 0.229)
      t.beam(cap, at(end, lip), [end, lip, front - 1.022], 0.093, 0.083)
      box(p.frame, end, (shelf + lip) / 2, front - 1.022, 0.096, lip - shelf + 0.188, 0.102)
      box(light, end, top - 0.142, front + 0.458, 0.143, 0.091, 0.039)
    }
  }
  const rungs = Math.max(4, Math.round((shelf - y) / 0.324))
  for (let i = 1; i <= rungs; i++) {
    const h = y + ((shelf - y) * i) / rungs
    if (!fine && i % 2 === 0) continue
    t.beam(
      i === rungs ? ink : nickel,
      [hatch - 0.431, h, front + 0.715],
      [hatch + 0.431, h, front + 0.715],
      0.061,
      0.072,
    )
  }
  // Alternating rib and access shutter panels leave an actual maintenance
  // face beneath the walkway. Every shutter's hinge lands on a pier.
  const n = Math.ceil(u / 2.189)
  for (let i = 0; i < n; i++) {
    const a = x - u + ((i + 0.5) * 2 * u) / n
    const w = u / n
    if (Math.abs(a - hatch) < w + 0.432) continue
    const h = top - y - 0.82
    if (i % 3 === 1 || hot) {
      box(p.frame, a, y + 0.176 + h * 0.5, front + 0.074, 1.828 * w, h, 0.16)
      box(
        i % 2 ? ink : p.flank,
        a,
        y + 0.192 + h * 0.501,
        front + 0.165,
        1.673 * w,
        h - 0.178,
        0.124,
        fine ? 0.045 : 0,
      )
      if (!fine) continue
      for (const k of sides) {
        box(rubber, a + k * w * 0.682, y + 0.46 * h, front + 0.237, 0.138, 0.281, 0.053)
        box(nickel, a + k * w * 0.682, y + 0.46 * h, front + 0.272, 0.061, 0.154, 0.049)
      }
    } else if (fine) {
      const cuts = Math.max(4, Math.floor(h / 0.238))
      for (let j = 0; j < cuts; j++) {
        const l = y + 0.143 + ((j + 0.5) * h) / cuts
        t.face(
          [
            [a - w * 0.92, l, front + 0.219],
            [a + w * 0.92, l, front + 0.219],
            [a + w * 0.92, l + 0.159, front + 0.036],
            [a - w * 0.92, l + 0.159, front + 0.036],
          ],
          p.rib,
          [0, 1, 1],
        )
      }
    }
  }
}

// Chimney branch pipes meet a common insulated header on the rear.
// This is a recirculation route, not three independent smoking stacks.
export function kiln(
  b: Site,
  x: number,
  z: number,
  u: number,
  y: number,
  h: number,
  r: number,
  pitch: number,
) {
  const { p, t, mid, fine, box } = b
  const back = z - 4.907
  const height = y + 1.068
  const c = x - u + 1.012
  if (!mid) {
    box(soot, x, y + 0.793, back, 2 * u - 1.808, 1.631, 1.094)
    for (const k of [-1, 0, 1])
      box(copper, x + k * pitch, height, (back + z - r) / 2, 0.778, 0.91, z - r - back + 0.217)
    return
  }
  // Insulated duct with a tapered removable shoe at its service end.
  const path: V[] = [
    [c, y - 0.012, back],
    [c, height, back],
    [x + u - 1.139, height, back],
    [x + u - 1.139, y - 0.012, back],
  ]
  formedTube(t, p.frame, path, 0.548, 0.695, fine ? 14 : 8)
  for (let j = -1; j <= 1; j++) {
    const centre = x + j * pitch
    const throat = h - (j + 1) * 0.844
    // Even the short stack needs two 271 mm elbows before the header.
    const level = y + 0.567 * (throat - y)
    const start = z - r * 0.626
    formedTube(
      t,
      copper,
      [
        [centre, level, start],
        [centre, level, back + 0.877],
        [centre, height, back + 0.877],
        [centre, height, back],
      ],
      0.268,
      0.271,
      fine ? 11 : 7,
    )
    t.pipe(
      nickel,
      [centre, level, z - r * 0.717],
      [centre, level, z - r * 0.924],
      0.418,
      fine ? 14 : 8,
    )
    for (const k of sides) {
      const q = centre + k * 0.702
      box(p.rib, q, y + 0.345, back, 0.241, 0.707, 1.321, 0.036)
      if (fine) {
        t.pipe(bronze, [q - 0.071, height, back], [q + 0.071, height, back], 0.609, 12)
        box(soot, q, y + 0.085, back, 0.36, 0.168, 1.43, 0.035)
      }
    }
    if (!fine) continue
    // Each exhaust guard is clamped to a lower wind collar. Its four
    // tension rods meet a flared foot on the transfer slab.
    for (const k of sides)
      for (const m of sides) {
        const a = centre + k * r * 0.985,
          d = z + m * r * 0.838
        const high: V = [centre + k * r * 0.551, level, z + m * r * 0.514]
        box(b.ink, a, y + 0.117, d, 0.429, 0.256, 0.519, 0.036)
        t.beam(p.rib, [a, y + 0.131, d], high, 0.142, 0.164)
        t.beam(nickel, [a, y + 0.143, d + 0.149], [high[0], level + 0.103, high[2]], 0.049)
      }
  }
  if (fine) {
    box(b.ink, x, y + 0.733, back - 1.115, 3.228, 1.473, 0.939, 0.07)
    for (const u of [-0.637, 0.637]) {
      box(soot, x + u, y + 0.781, back - 1.61, 1.043, 1.15, 0.083)
      box(paper, x + u, y + 1.09, back - 1.66, 0.75, 0.139, 0.039)
    }
  }
}

// Woven noise screens shelter the theatre, while the water works have
// a blue return main with independent takeoffs. Neither needs the kiln's
// flue cap or its thermal insulation.
export function recovery(
  b: Site,
  x: number,
  z: number,
  u: number,
  v: number,
  y: number,
  r: number,
  n: number,
  step: number,
) {
  const { t, p, mid, fine, box } = b
  const wet = b.id === 10
  const z0 = z - v
  const q = z0 + (wet ? 0.839 : 2.084)
  const l = x - u + 0.469,
    c = x + u - 0.522
  if (!wet) {
    const side = (a: number): V[] => [
      [a, y - 0.011, q - 1.152],
      [a, y + 1.66, q - 1.137],
      [a, y + 1.978, q - 0.77],
      [a, y + 1.27, q + 1.131],
      [a, y - 0.009, q + 1.136],
    ]
    sweep(b.g, [side(l), side(c)], [p.frame, b.ink, grate, p.flank, p.dark], nickel)
    if (mid) {
      const k = fine ? 19 : 8
      for (let j = 0; j < k; j++) {
        const a = l + ((c - l) * (j + 0.5)) / k
        t.beam(p.rib, [a, y + 1.966, q - 0.752], [a, y + 1.283, q + 1.094], 0.12, 0.17)
      }
    }
  } else {
    if (!mid) box(navy, x, y + 0.538, q, c - l, 1.097, 0.821)
    else {
      t.pipe(navy, [l, y + 0.812, q], [c, y + 0.812, q], 0.374, fine ? 12 : 7)
      for (let j = 0; j < n; j++) {
        const a = x + (j - (n - 1) * 0.5) * step
        box(p.frame, a, y + 0.277, q, 0.624, 0.578, 1.098, 0.046)
        t.pipe(nickel, [a, y + 0.808, q], [a, y + 0.808, z - r * 0.749], 0.252, 9)
        if (fine) {
          box(b.ink, a, y + 0.814, q + 0.762, 0.689, 0.773, 0.36, 0.033)
          t.pipe(bronze, [a, y + 0.955, q + 0.769], [a, y + 1.449, q + 0.769], 0.093, 9)
          t.pipe(b.ink, [a, y + 1.431, q + 0.769], [a, y + 1.546, q + 0.769], 0.31, 12)
        }
      }
    }
  }
}

// Smaller rooftop condensers at the restaurant and the library.
// Their paired housings carry either a grease trap or a sound baffle.
export function filters(b: Site, x: number, z: number, u: number, v: number, y: number) {
  const { p, t, box, fine, mid } = b
  const x0 = x - u + 0.26,
    x1 = x + u - 0.33
  const q = z - v + 0.924
  const colour = b.id === 2 ? bronze : navy
  const tall = b.id === 2 ? 0.87 : 1.156
  if (!mid) {
    box(colour, x, y + tall / 2, q, 2 * u - 0.847, tall, 1.338)
    return
  }
  for (const k of sides) {
    const left = k < 0 ? x0 : x + 0.157,
      right = k < 0 ? x - 0.157 : x1
    sweep(
      b.g,
      [left, right].map((a): V[] => [
        [a, y - 0.01, q - 0.673],
        [a, y + tall - 0.226, q - 0.668],
        [a, y + tall, q - 0.423],
        [a, y + tall, q + 0.263],
        [a, y + tall - 0.171, q + 0.573],
        [a, y - 0.011, q + 0.601],
      ]),
      [colour, p.rib, grate, nickel, p.frame, p.dark],
      colour,
    )
    if (!fine) continue
    for (let j = 0; j < 7; j++) {
      const u = left + (right - left) * (0.13 + 0.122 * j)
      t.beam(p.rib, [u, y + tall - 0.031, q - 0.522], [u, y + tall + 0.036, q + 0.302], 0.11, 0.127)
    }
    box(p.frame, left + 0.813, y + tall * 0.389, q + 0.6, 1.149, 0.383, 0.089)
    box(b.light, left + 0.716, y + tall * 0.44, q + 0.647, 0.71, 0.067, 0.037)
  }
}

// The chimney lip is rolled into a dark well, with access lugs at
// opposing sides of the clamp. Attach the roof guards over the opening.
export function collar(
  b: Site,
  a: number,
  z: number,
  top: number,
  H: number,
  r: number,
  n: number,
) {
  const { p, t, box, id, fine } = b
  const hot = id === 9
  const end = H - top
  t.turn(
    hot ? soot : b.ink,
    [a, top, z],
    [
      [end * 0.782, r * 0.763],
      [end * 0.812, r * 0.815],
      [end * 0.878, r * 0.815],
      [end * 0.893, r * 0.772],
    ],
    n,
    [Y, Z, X],
  )
  if (!fine) return
  for (const sign of sides) {
    const x = a + sign * r * 0.811
    box(p.frame, x, top + end * 0.66, z, 0.207, end * 0.401, 0.469, 0.044)
    box(nickel, x + sign * 0.099, top + end * 0.69, z, 0.098, 0.252, 0.196, 0.022)
    if (hot) {
      t.pipe(soot, [x, top + end * 0.714, z], [x, top + end * 0.796, z], 0.118, 9)
      box(warm, x + sign * 0.122, top + end * 0.764, z, 0.032, 0.114, 0.126)
    }
  }
}
