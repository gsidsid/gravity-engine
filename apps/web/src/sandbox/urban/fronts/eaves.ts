import { type Coating, type V, Y } from '../../vessel/geometry'
import type { Course } from './plans'
import { type Site, nickel, rubber } from './site'

type Span = [number, number]
type Limits = [number, number, number, number]
// Reserve the true position of a leaning or expanding storey at each end
// of the parapet. Blocking the whole corner also leaves the flashing room
// to return beneath an overhanging wall.
function walls(b: Site, course: Course): Limits[] {
  const top = course[6]
  const limits: Limits[] = []
  for (const m of b.plan.courses) {
    const [, x, r, z, f, y, h, , sx = 0, sz = 0, k = 1] = m
    const lo = y || b.base
    if (m === course || h <= top || lo > top + 1.52) continue
    const x0 = (x + r) * 0.5,
      z0 = (z + f) * 0.5
    const at = (level: number): Limits => {
      const t = (level - lo) / (h - lo),
        s = t * (k - 1) + 1
      return [
        x0 + (x - x0) * s + t * sx,
        x0 + (r - x0) * s + t * sx,
        z0 + (z - z0) * s + t * sz,
        z0 + (f - z0) * s + t * sz,
      ]
    }
    const a = at(Math.max(lo, top)),
      q = at(Math.min(top + 1.52, h))
    limits.push([
      Math.min(a[0], q[0]),
      Math.max(a[1], q[1]),
      Math.min(a[2], q[2]),
      Math.max(a[3], q[3]),
    ])
  }
  if (!b.plan.courses.some((q) => q[6] > top)) {
    const [, x, z, u, v] = b.plan.cap
    limits.push([x - u - 0.224, x + u + 0.224, z - v - 0.224, z + v + 0.224])
  }
  return limits
}

function runs(a: V, q: V, limits: Limits[]) {
  let spans: Span[] = [[0, 1]]
  for (const [l, r, z, f] of limits) {
    let lo = 0,
      hi = 1
    for (const [start, end] of [
      [a[0] - l, q[0] - l],
      [r - a[0], r - q[0]],
      [a[2] - z, q[2] - z],
      [f - a[2], f - q[2]],
    ]) {
      const u = start + 0.358,
        v = end + 0.358
      if (u < 0 && v < 0) {
        hi = -1
        break
      }
      if (u < 0) lo = Math.max(lo, u / (u - v))
      if (v < 0) hi = Math.min(hi, u / (u - v))
    }
    if (lo >= hi) continue
    const left: Span[] = []
    for (const [i, j] of spans) {
      if (i < lo) left.push([i, Math.min(lo, j)])
      if (j > hi) left.push([Math.max(hi, i), j])
    }
    spans = left
  }
  return spans
}

// Each wing owns its top. Fold a recessed drainage channel into the
// horizontal surface, without laying a second membrane over the same face.
// Every ring uses the actual splayed corner at the head of the tilted wall.
export function coping(b: Site, course: Course, cap: V[]) {
  const { t, p, mid, fine, dry, ice } = b
  const [skin, , , , , , y] = course
  const publicDeck = skin === 'home' || skin === 'sun' || skin === 'hotel' || skin === 'office'
  const apron =
    skin === 'link'
      ? p.flank
      : skin === 'stage' || skin === 'shaft'
        ? p.frame
        : skin === 'mill' || skin === 'store'
          ? p.rib
          : skin === 'hotel'
            ? b.shade
            : b.floor
  const flashing = ice ? p.shell : dry ? b.woodwork : p.flank
  const n = cap.length
  const normals = cap.map(([x, , z], i): V => {
    const [a, , c] = cap[(i + 1) % n]
    const length = Math.hypot(a - x, c - z)
    return [(z - c) / length, 0, (a - x) / length]
  })
  const turns = normals.map(([x, , z], i): V => {
    const [a, , c] = normals[(i + n - 1) % n]
    const m = 1 + x * a + z * c
    return [(x + a) / m, 0, (z + c) / m]
  })
  const point = (i: number, u: number, h: number): V => [
    cap[i][0] - u * turns[i][0],
    y + h,
    cap[i][2] - u * turns[i][2],
  ]
  const deck = ice ? 0.667 : dry ? 0.537 : 0.586
  t.face(
    cap.map((_, i) => point(i, deck, 0)),
    apron,
    Y,
  )
  const limits = mid ? walls(b, course) : []
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const a = cap[i],
      c = cap[j]
    const reach = Math.hypot(a[0] - c[0], a[2] - c[2])
    const fold = (l: number, h: number, r: number, k: number, m: Coating) => {
      t.face([point(i, l, h), point(j, l, h), point(j, r, k), point(i, r, k)], m, Y)
    }
    if (!mid) {
      fold(0, 0, deck, 0, publicDeck ? flashing : b.shade)
      continue
    }
    const [x, , z] = normals[i]
    const outward: V = [x, 0, z],
      inward: V = [-x, 0, -z]
    fold(0, 0, 0.322, 0, flashing)
    fold(0.322, 0, 0.372, -0.083, p.frame)
    fold(0.372, -0.083, deck - 0.041, -0.083, rubber)
    fold(deck - 0.041, -0.083, deck, 0, p.flank)
    const at = (u: number, h: number, t: number): V => {
      const a = point(i, u, h),
        c = point(j, u, h)
      return [a[0] + (c[0] - a[0]) * t, y + h, a[2] + (c[2] - a[2]) * t]
    }
    for (const [start, end] of runs(at(0.176, 0, 0), at(0.176, 0, 1), limits)) {
      const length = reach * (end - start)
      if (length < 0.89) continue
      const rise = publicDeck ? 0.53 : ice ? 0.324 : 0.243
      const strip = (u: number, h: number, v: number, k: number, m: Coating, N: V) => {
        t.face([at(u, h, start), at(u, h, end), at(v, k, end), at(v, k, start)], m, N)
      }
      strip(0.061, 0, 0.061, rise, publicDeck ? b.slab : p.frame, outward)
      strip(0.061, rise, 0.293, rise - 0.021, flashing, Y)
      strip(0.293, rise - 0.021, 0.293, 0, p.frame, inward)
      for (const s of [start, end]) {
        if (s === 0 || s === 1) continue
        const sign = s === start ? -1 : 1
        t.face(
          [at(0.061, 0, s), at(0.061, rise, s), at(0.293, rise - 0.021, s), at(0.293, 0, s)],
          p.frame,
          [sign * z, 0, -sign * x],
        )
      }
      if (!fine) continue
      const count = Math.ceil(length / (publicDeck ? 3.177 : 5.84))
      if (publicDeck) {
        const from = start + 0.088 / reach,
          to = end - 0.088 / reach
        const high = ice ? 1.249 : 1.136
        t.beam(nickel, at(0.159, high, from), at(0.159, high, to), 0.071, 0.091)
        for (let k = 0; k <= count; k++) {
          const q = from + ((to - from) * k) / count
          t.pipe(p.frame, at(0.161, rise - 0.036, q), at(0.161, high + 0.009, q), 0.044, 6)
          if (!k) continue
          const l = from + ((to - from) * (k - 1)) / count + 0.052 / reach,
            r = q - 0.052 / reach
          if (ice || dry)
            t.face(
              [
                at(0.184, rise + 0.062, l),
                at(0.184, high - 0.083, l),
                at(0.184, high - 0.083, r),
                at(0.184, rise + 0.062, r),
              ],
              ice ? p.glass : b.woodwork,
              outward,
            )
          else t.beam(p.frame, at(0.158, 0.817, l), at(0.158, 0.817, r), 0.033)
        }
      }
      // A short open grate over the low point of each drainage run.
      const center = (start + end) * 0.5
      for (let k = -3; k <= 3; k++) {
        const q = center + (k * 0.073) / reach
        t.beam(nickel, at(0.342, -0.031, q), at(deck - 0.017, -0.031, q), 0.047, 0.033)
      }
    }
  }
}
