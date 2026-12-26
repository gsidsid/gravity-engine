import { rotate } from '../simulation/frames.ts'
import type { Quat, Triple } from '../simulation/schema.ts'

// Loose pieces of a craft as rigid bodies: they tumble through the air, strike the
// ground at their corners, slide and come to rest. It is a picture for the viewer.
// The flight does not know about it.

export type Ground = {
  /** Height at a place, or NaN where it is not known. */
  heightAt(x: number, z: number): number
  gravity_m_s2: number
  density_kg_m3: number
  wind_m_s: Triple
}
export type Loose = {
  /** Place of the origin of the craft's axes, so a piece at rest in the craft has its place. */
  at: Triple
  turn: Quat
  speed: Triple
  spin: Triple
  /** Mass centre in the axes of the craft. */
  center: Triple
  corners: Triple[]
  /** Mass over the area that the air meets. */
  load_kg_m2: number
  /** Squared radii of gyration about the axes of the craft. */
  gyration: Triple
  still: number
}
const BOUNCE = 0.12,
  GRIP = 0.55,
  STEP = 1 / 120

export function loose(points: readonly Triple[], load_kg_m2: number): Loose {
  const low = [0, 1, 2].map((k) => Math.min(...points.map((p) => p[k])))
  const high = [0, 1, 2].map((k) => Math.max(...points.map((p) => p[k])))
  const size = low.map((v, k) => Math.max(0.1, high[k] - v))
  // Corners that reach farthest in 26 directions are enough to lie on.
  const corners = new Set<Triple>()
  for (let i = 0; i < 27; i++) {
    const way = [(i % 3) - 1, (Math.floor(i / 3) % 3) - 1, Math.floor(i / 9) - 1]
    if (!way.some(Boolean)) continue
    let best = points[0],
      most = -Infinity
    for (const p of points) {
      const far = way[0] * p[0] + way[1] * p[1] + way[2] * p[2]
      if (far > most) [best, most] = [p, far]
    }
    corners.add(best)
  }
  const part = (a: number, b: number) => (size[a] ** 2 + size[b] ** 2) / 12
  return {
    at: [0, 0, 0],
    turn: [0, 0, 0, 1],
    speed: [0, 0, 0],
    spin: [0, 0, 0],
    center: low.map((v, k) => (v + high[k]) / 2) as Triple,
    corners: [...corners],
    load_kg_m2,
    gyration: [part(1, 2), part(0, 2), part(0, 1)],
    still: 0,
  }
}

const sum = (a: Triple, b: Triple, k = 1): Triple => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const dot = (a: Triple, b: Triple) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Triple, b: Triple): Triple => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const back = ([x, y, z, w]: Quat): Quat => [-x, -y, -z, w]
/** Turn that a push makes, for each unit of mass. */
function answer(b: Loose, torque: Triple): Triple {
  const own = rotate(back(b.turn), torque)
  return rotate(b.turn, own.map((v, k) => v / b.gyration[k]) as Triple)
}

export function fall(b: Loose, dt: number, g: Ground) {
  if (b.still > 0.6) return
  const steps = Math.max(1, Math.ceil(dt / STEP - 1e-6))
  for (let n = 0; n < steps; n++) step(b, dt / steps, g)
}
function step(b: Loose, dt: number, g: Ground) {
  b.speed[1] -= g.gravity_m_s2 * dt
  const flow = sum(b.speed, g.wind_m_s, -1)
  const drag = (0.5 * g.density_kg_m3 * Math.hypot(...flow)) / b.load_kg_m2
  b.speed = sum(b.speed, flow, -Math.min(1, drag * dt))
  b.spin = b.spin.map((v) => v * Math.exp(-Math.min(2, 0.4 * drag) * dt)) as Triple
  const arm = rotate(b.turn, b.center)
  let middle = sum(sum(b.at, arm), b.speed, dt)
  const rate = Math.hypot(...b.spin)
  if (rate > 1e-6) {
    const s = Math.sin((rate * dt) / 2) / rate,
      [x, y, z] = b.spin.map((v) => v * s),
      w = Math.cos((rate * dt) / 2),
      [a, c, d, e] = b.turn
    const next = [
      w * a + x * e + y * d - z * c,
      w * c - x * d + y * e + z * a,
      w * d + x * c - y * a + z * e,
      w * e - x * a - y * c - z * d,
    ]
    const size = Math.hypot(...next)
    b.turn = next.map((v) => v / size) as Quat
  }
  const h = g.heightAt(middle[0], middle[2])
  let deep = 0
  if (Number.isFinite(h)) {
    const reach = 0.8
    const slope = [
      g.heightAt(middle[0] + reach, middle[2]) - h,
      g.heightAt(middle[0], middle[2] + reach) - h,
    ].map((v) => (Number.isFinite(v) ? Math.max(-1, Math.min(1, v / reach)) : 0))
    const size = Math.hypot(slope[0], 1, slope[1])
    const up: Triple = [-slope[0] / size, 1 / size, -slope[1] / size]
    const hits: Triple[] = []
    for (const c of b.corners) {
      const r = rotate(b.turn, sum(c, b.center, -1))
      if (middle[1] + r[1] > h + 4) continue
      const gap = middle[1] + r[1] - g.heightAt(middle[0] + r[0], middle[2] + r[2])
      if (gap < 0.02) {
        hits.push(r)
        deep = Math.max(deep, -gap)
      }
    }
    const pushed = hits.map(() => 0)
    const start = hits.map((r) => dot(sum(b.speed, cross(b.spin, r)), up))
    for (let round = 0; round < 6; round++)
      hits.forEach((r, i) => {
        const push = (way: Triple, by: number) => {
          b.speed = sum(b.speed, way, by)
          b.spin = sum(b.spin, answer(b, cross(r, way)), by)
        }
        const ease = (way: Triple) => 1 / (1 + dot(cross(answer(b, cross(r, way)), r), way))
        const v = sum(b.speed, cross(b.spin, r))
        const wanted = start[i] < -1.5 ? -BOUNCE * start[i] : 0
        const before = pushed[i]
        pushed[i] = Math.max(0, before + (wanted - dot(v, up)) * ease(up))
        push(up, pushed[i] - before)
        const slide = sum(b.speed, cross(b.spin, r))
        const side = sum(slide, up, -dot(slide, up)),
          fast = Math.hypot(...side)
        if (fast < 1e-6) return
        const way = side.map((x) => -x / fast) as Triple
        push(way, Math.min(fast * ease(way), GRIP * Math.max(0, pushed[i])))
      })
    // Lift it out softly, so it does not jump.
    if (deep > 0.03) middle = sum(middle, up, Math.min(0.3 * (deep - 0.03), 6 * dt))
    if (hits.length) b.spin = b.spin.map((v) => v * Math.exp(-0.8 * dt)) as Triple
    const calm = hits.length > 2 && Math.hypot(...b.speed) < 0.12 && Math.hypot(...b.spin) < 0.06
    b.still = calm ? b.still + dt : 0
  }
  b.at = sum(middle, rotate(b.turn, b.center), -1)
}
