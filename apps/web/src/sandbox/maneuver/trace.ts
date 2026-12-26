import { depthScale } from './lens.ts'
import type { Relief } from '../view/contours.ts'
import type { Knot, Triple, Maneuver, Track } from '../simulation/schema.ts'
import { add, clamp, dot, mag, scale, sub } from '../simulation/frames.ts'
import type { Point } from '../view/gizmo.ts'
import type { Firing } from './path.ts'
import { leg } from './spline.ts'

export type Window = Pick<Firing, 'from' | 'to' | 'phase' | 'impulse'>

// A transfer reports delivered per-step propulsion. For a free impulse
// only the one predicted interval and its requested vector are known.
export function windows(m: Maneuver | undefined, track: Track): Window[] {
  if (m?.evaluation) return m.evaluation.firings
  if (!m || m.course || !m.enough || m.duration <= 0 || !mag(m.dv)) return []
  const v = track.planned[0]?.v
  const braking = v && dot(v, [m.dv[0], m.dv[1], -m.dv[2]]) < 0
  return [{ from: m.at, to: m.at + m.duration, phase: braking ? 'brake' : 'drive', impulse: mag(m.dv) }]
}

export type Screen = (v: Triple) => Point
export type Trace = { time: number; x: number; y: number; z: number; drive: number }[]
const visible = (p: Point) => p.z >= 0 && p.z < 1 && Number.isFinite(p.x + p.y)

export function between(a: Knot, b: Knot, time: number): Knot {
  const span = b.time - a.time
  if (span <= 0 || time >= b.time) return b
  if (time <= a.time) return a
  const chord = sub(b.p, a.p)
  if (a.v && b.v) return leg({ time: a.time, p: a.p, v: a.v }, { time: b.time, p: b.p, v: b.v }, time)
  return { time, p: add(a.p, scale(chord, (time - a.time) / span)), v: scale(chord, 1 / span) }
}

export function atTime(points: Knot[], time: number): Knot {
  const i = points.findIndex((p) => p.time >= time)
  return i < 0
    ? points[points.length - 1]
    : i === 0
      ? points[0]
      : between(points[i - 1], points[i], time)
}

// The live trial is sampled on the solver clock. Reconstruct its first
// derivative and split the drawing at motor changes and the current epoch.
// Refine in display pixels so the cockpit approach stays smooth at any FOV.
export function trace(
  path: Knot[],
  project: Screen,
  now: number,
  firings: Window[] = [],
  tolerance = 0.6,
): Trace {
  const result: Trace = []
  const toleranceSquared = tolerance * tolerance
  let block = 0
  function piece(a: Knot, b: Knot, drive: number) {
    const p = project(a.p),
      q = project(b.p)
    // Babylon Vector3 exposes its components as getters. Spreading its
    // enumerable properties would lose x, y and z in the cockpit renderer.
    if (!result.length) result.push({ x: p.x, y: p.y, z: p.z, time: a.time, drive: 0 })
    function addPoint(left: Knot, from: Point, right: Knot, to: Point, depth: number) {
      if (depth < 10 && result.length < 4096 && right.time - left.time > 1e-5) {
        const t = (left.time + right.time) * 0.5
        const mid = between(a, b, t),
          m = project(mid.p)
        const dx = to.x - from.x,
          dy = to.y - from.y
        const deviation = (pt: Point) => {
          const u = clamp(
            ((pt.x - from.x) * dx + (pt.y - from.y) * dy) / Math.max(1e-12, dx * dx + dy * dy),
          )
          return (pt.x - from.x - dx * u) ** 2 + (pt.y - from.y - dy * u) ** 2
        }
        const cross = visible(from) !== visible(m) || visible(m) !== visible(to)
        if (
          cross ||
          (visible(m) &&
            (deviation(m) > toleranceSquared ||
              // An S-curve may cross the chord at its precise midpoint.
              (a.v &&
                b.v &&
                depth < 3 &&
                (deviation(project(between(a, b, (left.time + t) * 0.5).p)) > toleranceSquared ||
                  deviation(project(between(a, b, (right.time + t) * 0.5).p)) > toleranceSquared))))
        ) {
          addPoint(left, from, mid, m, depth + 1)
          addPoint(mid, m, right, to, depth + 1)
          return
        }
      }
      result.push({ x: to.x, y: to.y, z: to.z, time: right.time, drive })
    }
    addPoint(a, p, b, q, 0)
  }
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i]
    if (b.time <= now || b.time <= a.time) continue
    let left = between(a, b, Math.max(a.time, now))
    while (left.time < b.time - 1e-8) {
      while (block < firings.length && firings[block].to <= left.time + 1e-8) block++
      const burn = firings[block]
      const firing = burn && burn.from <= left.time + 1e-8
      const change = burn ? (firing ? burn.to : burn.from) : Infinity
      const right = between(a, b, Math.min(b.time, change))
      if (right.time <= left.time) break
      piece(
        left,
        right,
        firing
          ? (burn.phase === 'brake' ? -1 : 1) *
              Math.max(0.04, burn.impulse / Math.max(0.01, burn.to - burn.from))
          : 0,
      )
      left = right
    }
  }
  return result
}

// Depth-test the *strokes*, not just their endpoints. A long, perfectly
// straight burn often has only two knots and can cross several ridgelines.
// Group like segments to preserve joins and phase across dashed courses.
export function strokeRoute(
  c: CanvasRenderingContext2D,
  path: (Point & { drive?: number })[],
  span: number,
  ground: Relief | undefined,
  ink: string, width: number, dash: number[] = [], phase = 0,
) {
  if (path.length < 2) return
  const transform = c.getTransform()
  const w = c.canvas.width / transform.a, h = c.canvas.height / transform.d
  c.save()
  c.lineJoin = c.lineCap = 'round'
  c.strokeStyle = ink
  const alpha = c.globalAlpha
  let prior = -1, distance = 0
  function flush() {
    if (prior >= 0) c.stroke()
    prior = -1
  }
  for (let i = 1; i < path.length; i++) {
    const a = path[i-1], b = path[i]
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z
    const length = Math.hypot(dx, dy)
    if (!Number.isFinite(length) || !length) continue
    if (phase && (b.drive ?? 0) * phase <= 0 ||
        a.x < -6 && b.x < -6 || a.x > w+6 && b.x > w+6 ||
        a.y < -6 && b.y < -6 || a.y > h+6 && b.y > h+6) {
      flush()
      distance += length
      continue
    }
    const steps = clamp(Math.ceil(length / (ground ? 3.5 : 20)), 1, 768)
    for (let j = 0; j < steps; j++) {
      const t = (j + .5) / steps
      const p = { x: a.x + t*dx, y: a.y + t*dy, z: a.z + t*dz }
      const far = (p.z - .5) * depthScale / span
      const shade = ground?.hidden(p) ? 0 : Math.round(12 * clamp(1 - .4 * far, .47, 1))
      if (shade !== prior) {
        flush()
        if (!shade && (phase || width >= 3)) {
          distance += length / steps
          continue
        }
        c.globalAlpha = alpha * (shade ? shade / 12 : .24)
        c.setLineDash(shade ? dash : [2.5, 5])
        c.lineDashOffset = -distance
        c.lineWidth = shade ? width : Math.min(1.3, width)
        c.beginPath()
        c.moveTo(a.x + dx*j/steps, a.y + dy*j/steps)
        prior = shade
      }
      c.lineTo(a.x + dx*(j+1)/steps, a.y + dy*(j+1)/steps)
      distance += length / steps
    }
  }
  flush()
  c.restore()
}
