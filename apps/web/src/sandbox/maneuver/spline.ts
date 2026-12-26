import { add, clamp, mag, scale, sub, unit, zero } from '../simulation/frames.ts'
import type { Circuit } from '../avionics/orbit.ts'
import type { Attitude } from './attitude.ts'
import type { Triple } from '../simulation/schema.ts'

// East / up / south metres in one moving reference. Speed is the length of
// the tangent in that reference. A stop is exactly zero on every axis.
export type Waypoint = {
  p: Triple
  speed: number
  land?: boolean
  orbit?: Circuit
  // When present this signed derivative replaces the chord-derived tangent.
  // The scalar remains the exact magnitude for older consumers.
  velocity?: Triple
  seconds?: number
  pose?: Attitude
}
export type Sample = { time: number; p: Triple; v: Triple; a: Triple }
type Knot = Pick<Sample, 'time' | 'p' | 'v'>
export type Vertex = Knot & { via?: Knot[] }

// Keep the public waypoint indices stable when the computer supplies
// intermediate knots, e.g. the flare above a landing target.
export function trajectory(route: Vertex[]): Knot[] {
  return route.flatMap(({ via, ...end }) => via ? [...via, end] : [end])
}
export const maxPoints = 12,
  maxSpeed = 1200
export const maximumSeconds=1200
export const validVector = (p: Triple) =>
  Array.isArray(p) &&
  p.length === 3 &&
  Number.isFinite(p[0]) &&
  Number.isFinite(p[1]) &&
  Number.isFinite(p[2])

export function validate(points: Waypoint[]) {
  if (!Array.isArray(points) || !points.length || points.length > maxPoints)
    throw RangeError('Outside local waypoint count')
  for (const [i, pt] of points.entries()) {
    if (
      !pt ||
      !validVector(pt.p) ||
      mag(pt.p) > 2e6 ||
      !Number.isFinite(pt.speed) ||
      pt.speed < 0 ||
      pt.speed > maxSpeed ||
      (pt.velocity !== undefined &&
        (!validVector(pt.velocity) || Math.abs(mag(pt.velocity) - pt.speed) > 1e-7 || pt.land)) ||
      (pt.seconds !== undefined &&
        (!Number.isFinite(pt.seconds) || pt.seconds < 0.35 || pt.seconds > maximumSeconds)) ||
      (pt.pose !== undefined &&
        (!pt.pose ||
          !Number.isFinite(pt.pose.heading) ||
          pt.pose.heading < 0 ||
          pt.pose.heading > 360 ||
          !Number.isFinite(pt.pose.pitch) ||
          Math.abs(pt.pose.pitch) > 90 ||
          !Number.isFinite(pt.pose.bank) ||
          Math.abs(pt.pose.bank) > 180)) ||
      (pt.orbit !== undefined && (
        !pt.orbit || i !== points.length - 1 || pt.land || pt.velocity || pt.pose ||
        pt.seconds !== undefined || pt.speed < 0.5 ||
        !Number.isFinite(pt.orbit.radius) || pt.orbit.radius < 25 || pt.orbit.radius > 10000 ||
        typeof pt.orbit.clockwise !== 'boolean' || typeof pt.orbit.repeat !== 'boolean'
      )) ||
      (pt.land !== undefined && typeof pt.land !== 'boolean') ||
      (pt.land && (pt.speed !== 0 || i !== points.length - 1))
    )
      throw RangeError('Invalid waypoint or touchdown')
  }
}

function tangent(before: Triple, at: Triple, after?: Triple) {
  const left = sub(at, before)
  if (!after) return unit(left)
  const right = sub(after, at)
  // Chord directions, rather than raw control-point deltas, keep one long
  // leg from pulling a short, precise arrival leg through the ground.
  const d = add(unit(left), unit(right))
  return mag(d) < 1e-6 ? unit(right) : unit(d)
}

export function vertices(start: Vertex, points: Waypoint[], acceleration = 2.4): Vertex[] {
  validate(points)
  if (
    !validVector(start.p) ||
    !validVector(start.v) ||
    !Number.isFinite(start.time) ||
    !(acceleration > 0 && Number.isFinite(acceleration))
  )
    throw RangeError('Invalid departure')
  const out = [start]
  for (const [i, q] of points.entries()) {
    const previous = out[i],
      length = mag(sub(q.p, previous.p))
    const heading = q.land ? ([0, -1, 0] as Triple) : tangent(previous.p, q.p, points[i + 1]?.p)
    // Keep the editor drawable even at a coincident handle. The controller
    // cannot infer a direction at an isolated point, so the trial refuses it.
    const v =
      q.velocity ?? (q.speed > 0 ? scale(unit(heading, unit(previous.v, [1, 0, 0])), q.speed) : zero)
    // Use mean endpoint speed for a linear speed ramp. Between two
    // stops the cubic accelerates, cruises through its midpoint, then
    // decelerates. Its peak longitudinal acceleration is 6L / duration².
    const speed = mag(previous.v) + q.speed
    const dt =
      q.seconds ??
      Math.max(
        0.35,
        Math.min((2 * length) / Math.max(1e-6, speed), Math.sqrt((6 * length) / acceleration)),
      )
    out.push({ time: previous.time + dt, p: q.p, v })
  }
  return out
}

// Cubic Hermite in physical time. Derivatives are evaluated analytically,
// including at a zero-speed end where a normalized tangent is undefined.
export function leg(a: Vertex, b: Vertex, time: number): Sample {
  for (const knot of b.via ?? []) {
    if (time < knot.time) return leg(a, knot, time)
    a = knot
  }
  const dt = b.time - a.time,
    u = clamp((time - a.time) / dt)
  const chord = scale(sub(b.p, a.p), 1 / dt)
  const k = sub(scale(chord, 3), add(scale(a.v, 2), b.v))
  const j = sub(add(a.v, b.v), scale(chord, 2))
  return {
    time: clamp(time, a.time, b.time),
    p: u === 1 ? b.p : add(a.p, scale(add(a.v, scale(add(k, scale(j, u)), u)), u * dt)),
    v: u === 1 ? b.v : add(a.v, scale(add(scale(k, 2), scale(j, 3 * u)), u)),
    a: scale(add(scale(k, 2), scale(j, 6 * u)), 1 / dt),
  }
}

export function waypointAt(route: Vertex[], time: number) {
  for (let i = 1; i < route.length; i++) if (time < route[i].time) return i
  return route.length - 1
}
export function sample(route: Vertex[], time: number): Sample {
  const n = waypointAt(route, time)
  if (time > route[n].time) return { ...route[n], a: zero }
  return leg(route[n - 1], route[n], time)
}

export function curve(nodes: Vertex[], samples = 24) {
  const route = trajectory(nodes)
  const result: Vertex[] = [route[0]]
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1],
      b = route[i]
    for (let j = 1; j <= samples; j++) {
      const { p, v, time } = leg(a, b, a.time + ((b.time - a.time) * j) / samples)
      result.push({ p, v, time })
    }
  }
  return result
}
