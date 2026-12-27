import { add, mul, type V, type Coating, Y } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { zinc, oak, bronze, moss, signs, down } from '../commons/district'
import { channel, joints, type Section } from './sections'
import { roofLight } from '../daylight/lamps'

const ochre = metal.grit(0xa29952),
  tip = metal.grit(0x81a762)
const under = metal.grit(0x334633),
  reed = metal.grit(0x607948)
const bark = metal.grit(0x6d5537)
const sand = metal.grit(0xa0805b)
const turf = metal.grit(0x3a5536)

// Raised beds have downturned lips and an open face into the drainage
// channel. A heated nursery replaces outdoor planting in the ice city.
function planter(s: Section, left: number, right: number, z: number, r: number) {
  const {
    d: { t, p, iron, trellis },
    h,
    dry,
    ice,
    point,
    pad,
    fine,
    cap,
  } = s
  const w = right - left,
    x = (left + right) * 0.5
  const edge = z - r,
    end = z + r
  channel(
    s,
    left,
    right,
    [
      [edge + 0.106, 0],
      [edge, 0.447],
      [edge, 0.611],
      [end, 0.611],
      [end, 0.413],
      [end - 0.103, 0],
    ],
    [iron, p.flank, dry ? sand : turf, p.flank, iron],
    p.frame,
  )
  if (ice) {
    const hi = Math.min(h - 0.292, 1.75)
    channel(
      s,
      left + 0.13,
      right - 0.13,
      [
        [edge + 0.12, 0.567],
        [edge + 0.12, hi - 0.491],
        [z, hi],
        [end - 0.116, hi - 0.358],
        [end - 0.116, 0.567],
      ],
      [p.rib, cap, s.glass, p.frame],
      p.rib,
      true,
    )
    if (fine)
      joints(left + 0.215, right - 0.215, 2.6, (u) => {
        t.beam(zinc, point(u, hi + 0.018, z), point(u, hi - 0.371, end - 0.087), 0.081, 0.09)
        pad(p.trim, u, hi - 0.349, end - 0.113, 0.136, 0.083, 0.197)
      })
    return
  }
  for (const k of signs) pad(trellis, x, 0.607, z + k * (r - 0.075), w + 0.042, 0.113, 0.193)
  if (!fine) return
  // Branches grow from one stock into dense folded leaves. The golden
  // angle distributes the stems; no individual pot changes dimensions.
  const n = Math.max(2, Math.min(8, Math.round(w / 1.98)))
  for (let j = 0; j < n; j++) {
    const q = left + 0.859 + ((w - 1.718) * (j + 0.5)) / n
    const b = point(q, 0.577, z + 0.063 * Math.cos(j * 2.27))
    const a = add(b, [0.09, dry ? 0.178 : 0.336, 0.057])
    t.pipe(bark, b, a, 0.073, 6, 0.041)
    for (let k = 0; k < 8; k++) {
      const theta = (j + 0.631) * 1.407 + k * 2.39996
      const axis: V = [Math.cos(theta), 0, Math.sin(theta)]
      const out: V = [-axis[2], 0, axis[0]]
      const rise = (dry ? 0.436 : 0.796) * (1 - 0.071 * k)
      const stem = add(a, mul(Y, 0.152))
      const c = add(add(stem, mul(axis, 0.413)), mul(Y, rise * 0.619))
      const leaf = add(add(c, mul(axis, 0.26)), mul(Y, dry ? rise * 0.38 : -rise * 0.186))
      const color = k % 3 === 0 ? (dry ? ochre : tip) : k % 3 === 1 ? (dry ? reed : moss) : under
      for (const sign of signs) {
        const edge = add(add(c, mul(out, sign * (dry ? 0.103 : 0.229))), mul(Y, -0.085))
        t.face([a, c, edge], color, Y)
        t.face([c, leaf, edge], color, Y)
      }
    }
  }
}

// Tensioned shade. Continuous corner cables and unequal mast heads
// carry each bay, so low afternoon sun travels beneath the fabric.
// The folded panels have real thickness, closed returns at both ends.
function sail(s: Section, x0: number, x1: number, z0: number, z1: number, m: Coating) {
  const {
    d: { t, trellis, iron, p },
    point,
    pad,
    h,
    mid,
    fine,
  } = s
  const n = fine ? 7 : mid ? 3 : 1
  const loft = (j: number, k: number, lower = false) => {
    const u = j / n,
      fall = (k === 0 ? 0.19 : 0.13) * Math.sin(Math.PI * u)
    const pitch = k === 0 ? 0.103 + 0.063 * u : 0.137 * (1 - u)
    return point(x0 + u * (x1 - x0), h * (1 - pitch - fall) - (lower ? 0.092 : 0), k ? z1 : z0)
  }
  for (let i = 0; i < n; i++) {
    for (const bottom of [false, true]) {
      const q = bottom ? down : Y,
        film = bottom ? trellis : m
      const a = loft(i, 0, bottom),
        b = loft(i + 1, 0, bottom),
        c = loft(i + 1, 1, bottom),
        d = loft(i, 1, bottom)
      t.face([a, b, c], film, q)
      t.face([c, d, a], film, q)
    }
    for (const k of [0, 1]) {
      t.face([loft(i, k), loft(i + 1, k), loft(i + 1, k, true), loft(i, k, true)], iron, [
        0,
        0,
        k ? 1 : -1,
      ])
      if (!fine) continue
      // The turned hem keeps the web continuous through the sag. Share
      // entire cross sections at bends so the visible flange has no lap.
      const edge = (j: number) => {
        const [u, y, z] = loft(j, k, true)
        const x = u + (j === 0 ? -0.027 : j === n ? 0.027 : 0)
        const s = k ? 1 : -1
        const at = (u: number, v: number): V => [x, y + v, z + s * u]
        return [at(-0.062, 0.02), at(0.065, 0.02), at(0.065, -0.051), at(-0.062, -0.051)]
      }
      const a = edge(i),
        b = edge(i + 1)
      const sides: V[] = [Y, [0, 0, k ? 1 : -1], down, [0, 0, k ? -1 : 1]]
      for (let j = 0; j < 4; j++) {
        const l = (j + 1) % 4
        t.face([a[j], b[j], b[l], a[l]], p.rib, sides[j])
      }
      if (i === 0) t.face(a, p.rib, [-1, 0, 0])
      if (i === n - 1) t.face(b, p.rib, [1, 0, 0])
    }
    if (fine && i > 0) t.beam(trellis, loft(i, 0, true), loft(i, 1, true), 0.128, 0.122)
  }
  for (const i of [0, n]) {
    const sign = i === 0 ? -1 : 1
    t.face([loft(i, 0), loft(i, 1), loft(i, 1, true), loft(i, 0, true)], trellis, [sign, 0, 0])
    for (const k of [0, 1]) {
      const q = loft(i, k, true)
      const x = q[0] - sign * 0.281,
        z = q[2] + (k ? -0.158 : 0.158)
      t.beam(iron, point(x, -0.016, z), q, 0.162, 0.179)
      if (fine) {
        pad(p.frame, x, 0.12, z, 0.311, 0.252, 0.32, 0.029)
        const foot = point(x, -0.016, z),
          other = loft(i, 1 - k, true)
        const along = (to: V, r: number): V => add(mul(q, 1 - r), mul(to, r))
        t.beam(
          zinc,
          along(foot, 0.684 / (q[1] - foot[1])),
          along(other, 1.029 / (z1 - z0)),
          0.086,
          0.089,
        )
      }
    }
  }
}

// Open civic overlook. Long tenancies get two separate fabric bays.
// The steep climate roof encloses the same bench behind a windscreen.
export function orchard(s: Section) {
  const {
    a,
    c,
    h,
    v,
    d: { signal, accent, trellis, iron, p },
    dry,
    ice,
    mid,
    fine,
    cap,
    glass,
    pad,
  } = s
  const start = a + 0.071,
    end = c - 0.088
  const rear = -0.89 * v,
    front = v * 0.203
  if (!mid) {
    channel(
      s,
      start,
      end,
      [
        [rear, 0],
        [rear, h * 0.737],
        [front, h],
        [front, 0],
      ],
      [iron, dry ? accent : cap, glass],
      iron,
    )
    return
  }
  if (ice) {
    channel(
      s,
      start,
      end,
      [
        [rear, 0],
        [rear, h * 0.736],
        [rear + 0.932, h],
        [front, h * 0.772],
        [front, 0],
      ],
      [iron, p.trim, cap, glass],
      p.rib,
    )
    joints(start + 0.124, end - 0.124, fine ? 2.547 : 6.89, (u) =>
      pad(p.frame, u, h * 0.381, front, 0.127, h * 0.776, 0.197),
    )
  } else {
    const n = end - start > 28 ? 2 : 1
    for (let i = 0; i < n; i++) {
      const width = (end - start) / n,
        l = start + i * width
      sail(
        s,
        l + 0.088,
        l + width - 0.088,
        rear,
        front,
        i ? accent : dry ? metal.enamel(0xbb8050) : p.shell,
      )
    }
  }
  const w = end - start
  const span = w * 0.418
  const radius = Math.min(v * 0.176, 1.07)
  for (const k of signs) {
    const x = k < 0 ? start : end - span
    planter(s, x, x + span, v * 0.718, radius)
    if (ice) continue
    // Turn the timber deck into a seat beneath the shade, open to
    // the larger central aisle and set clear of the fabric columns.
    const z = rear + 0.841
    const center = x + 0.5 * span
    pad(iron, center, 0.183, z, span - 0.91, 0.401, 0.619)
    pad(dry ? trellis : oak, center, 0.418, z, span - 0.757, 0.124, 0.784)
    if (!fine) continue
    pad(oak, center, 0.658, z - 0.338, span - 0.782, 0.565, 0.114)
    pad(signal, center, 0.276, z + 0.306, span - 1.047, 0.051, 0.054)
    for (const x of [center - span * 0.227, center + span * 0.227]) {
      pad(p.frame, x, 0.534, z, 0.107, 0.348, 0.493)
      pad(zinc, x, 0.696, z, 0.119, 0.053, 0.552)
    }
  }
}

// An illuminated reading room under a cantilevered, swept cornice. The
// roof is split by an inset strip of overhead glass with a dark reveal.
export function lantern(s: Section) {
  const {
    a,
    c,
    v,
    h,
    cap,
    dry,
    ice,
    mid,
    fine,
    glass,
    d: { p, iron, signal, trellis, accent },
    pad,
    point,
  } = s
  const wide = c - a,
    x = (a + c) * 0.5
  const z = v * 0.447,
    rear = -v * 0.681,
    tall = h * 0.791
  if (!mid) {
    channel(
      s,
      a,
      c,
      [
        [rear, 0],
        [rear, h],
        [z, h],
        [z, 0],
      ],
      [p.frame, cap, glass],
      iron,
    )
    return
  }
  channel(
    s,
    a + 0.49,
    c - 0.48,
    [
      [rear, 0],
      [rear, tall],
      [z, tall],
      [z, 0],
    ],
    [p.frame, iron, glass],
    p.flank,
  )
  const first = -v * 0.868,
    second = v * 0.825
  const a0 = -v * 0.334,
    a1 = v * 0.101
  channel(
    s,
    a,
    c,
    [
      [first, tall - 0.02],
      [first + 0.301, h],
      [a0 - 0.13, h],
      [a0, tall - 0.02],
    ],
    [iron, ice ? p.rib : accent, iron],
    p.flank,
  )
  channel(
    s,
    a,
    c,
    [
      [a1, tall - 0.074],
      [a1 + 0.097, h - 0.073],
      [second - 0.43, h - 0.073],
      [second, h - 0.296],
      [second, tall - 0.074],
    ],
    [iron, dry ? bronze : cap, p.trim, iron],
    p.frame,
  )
  // The horizontal glass replaces the central band of the roof.
  // Each end is supported inside the cheek of the returning fascia.
  const firstPane = s.d.t.pos.length / 3
  s.d.t.face(
    [
      point(a + 0.123, tall + 0.106, a0 - 0.033),
      point(c - 0.132, tall + 0.106, a0 - 0.033),
      point(c - 0.132, tall + 0.138, a1 + 0.036),
      point(a + 0.123, tall + 0.138, a1 + 0.036),
    ],
    glass,
    Y,
  )
  roofLight(s.d.t, firstPane)
  for (const k of signs)
    pad(
      p.frame,
      k < 0 ? a + 0.263 : c - 0.263,
      tall + 0.115,
      (a0 + a1) * 0.5,
      0.351,
      0.355,
      a1 - a0 + 0.222,
    )
  pad(signal, x, tall - 0.134, second - 0.291, wide - 0.967, 0.148, 0.116)
  joints(a + 0.659, c - 0.629, fine ? 2.26 : 6.71, (u, i) => {
    pad(trellis, u, tall * 0.5, z, 0.149, tall + 0.023, 0.153)
    if (!fine) return
    pad(i % 2 ? p.frame : zinc, u, tall + 0.157, (a0 + a1) * 0.5, 0.115, 0.166, a1 - a0 + 0.22)
    s.d.t.beam(p.rib, point(u, tall - 0.685, z), point(u, tall - 0.098, second - 0.375), 0.117, 0.168)
  })
  if (fine) {
    pad(p.trim, x, tall - 0.193, z + 0.07, wide - 1.113, 0.281, 0.254)
    pad(p.frame, x, 0.146, z, wide - 0.886, 0.317, 0.201)
    for (let j = 0; j < 4; j++) pad(trellis, x, 0.436 + 0.194 * j, rear, wide - 1.237, 0.073, 0.247)
  }
}
