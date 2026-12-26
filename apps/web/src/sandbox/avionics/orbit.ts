import { clamp, mag, sub } from '../simulation/frames.ts'
import type { Track, Triple, Tick } from '../simulation/schema.ts'
import type { Vertex, Waypoint } from '../maneuver/spline.ts'
import type { Rejection } from './rejection.ts'
import type { Course } from '../maneuver/path.ts'

export type Circuit = { radius: number; clockwise: boolean; repeat: boolean }
const segments = 24
const tau = 2 * Math.PI

export function orbitPoint(kind: Track['kind'], from: Triple, point: Waypoint): Waypoint {
  const station = kind === 'station'
  const center: Triple = station ? [0, 0, 0] : [...point.p]
  if (point.land) center[1] = Math.max(from[1], center[1] + 35)
  const distance = Math.hypot(from[0] - center[0], from[2] - center[2])
  const radius = station ? 300 : Math.round(clamp(distance || 90, 45, 180))
  const speed = Math.round(Math.sqrt(radius * (station ? 0.42 : 1.25)) * 10) / 10
  return { p: center, speed, orbit: { radius, clockwise: true, repeat: true } }
}

// A powered circuit in east / south coordinates. Position and the exact
// signed tangent agree across the seam. The arrival time includes the
// intercept and one complete circuit. No velocity is applied directly.
export function shapeOrbit(start: Vertex, end: Vertex, point: Waypoint, station: boolean) {
  const { radius, clockwise } = point.orbit!
  const sign = clockwise ? 1 : -1
  const { p: center, speed } = point
  const [x, , z] = sub(start.p, center)
  const range = Math.hypot(x, z)
  const lead = Math.acos(clamp(radius / Math.max(radius, range)))
  const bearing = Math.atan2(z, x) + sign * Math.max(lead, Math.PI / 3)
  const arc = (fraction: number, time: number): Vertex => {
    const angle = bearing + sign * tau * fraction
    const c = Math.cos(angle), s = Math.sin(angle)
    return {
      time,
      p: [center[0] + radius * c, center[1], center[2] + radius * s],
      v: [-sign * speed * s, 0, sign * speed * c],
    }
  }
  const entry = arc(0, 0)
  const distance = mag(sub(start.p, entry.p))
  entry.time = start.time + Math.max(3, Math.sqrt(6 * distance / (station ? 0.58 : 2.2)))
  const period = tau * radius / speed
  end.via = [entry]
  for (let i = 1; i < segments; i++)
    end.via.push(arc(i / segments, entry.time + period * i / segments))
  end.time = entry.time + period
  end.p = entry.p
  end.v = entry.v
}

// Continue only after closing the previous circuit within its physical
// velocity and position tolerances. Keep the target in the original frame.
export function nextCircuit(course: Course): Course | undefined {
  const point = course.points.at(-1)!
  const end = course.nodes.at(-1)!
  if (!point.orbit?.repeat || !end.via) return
  const [entry, ...rest] = end.via.length === segments ? end.via : [course.nodes[0], ...end.via]
  const period = end.time - entry.time
  const start = { ...entry, time: end.time }
  return {
    ...course,
    points: [point],
    nodes: [start, { ...end, time: end.time + period, via: rest.map(k => ({...k, time:k.time + period})) }],
  }
}

// Protect the rotating ~100 m habitat, allowing clearance for the ship.
// A closed loop alone cannot verify an orbit. Check the whole flown arc,
// including the seam on subsequent laps, with the same rule in both pilots.
export function circuitViolation(
  t: Tick, course: Course, trackingError: number,
): Rejection | undefined {
  const point = course.points.at(-1)!
  if (!point.orbit) return
  if (course.anchor.kind === 'station' && t.range < 125) return { cause: 'station' }
  const end = course.nodes.at(-1)!
  const entry = end.time - tau * point.orbit.radius / point.speed
  if (t.craft.state.time_s >= entry - 1e-6 && trackingError > Math.max(3, point.orbit.radius * .06))
    return { cause: 'arc', measured: trackingError }
}
