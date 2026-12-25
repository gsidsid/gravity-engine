import { type Anchor, anchorFor, relativeFrame } from '../simulation/neighborhood.ts'
import { delivered, elapsed, thrust } from '../simulation/burn.ts'
import { type Tick, type Triple, PODS, RADIUS } from '../simulation/schema.ts'
import {
  add,
  align,
  body,
  clamp,
  cross,
  dot,
  mag,
  mu,
  scale,
  sub,
  unit,
  zero,
} from '../simulation/frames.ts'
import { worldFor } from '../simulation/worlds.ts'
import { type Waypoint, type Vertex, validVector, sample, vertices } from './spline.ts'

export type Path = { anchor: Anchor; points: Waypoint[] }
export type Course = Path & { nodes: Vertex[] }
export type GateMiss = { index: number; error: number; speedError: number }
export type Evaluation = {
  gate?: GateMiss
  error: number
  speedError: number
  worstError: number
  fuel: number
  rcs: number
  settled: boolean
  landed: boolean
}
export function pathFrom(t: Tick, points: Waypoint[]): Path {
  return { anchor: anchorFor(t), points }
}
export function compile(t: Tick, path: Path): Course {
  const { anchor, points } = path
  const s = anchor?.state
  if (
    !s ||
    !['station', 'surface', 'inertial'].includes(anchor.kind) ||
    !validVector(s.position_m) ||
    mag(s.position_m) < RADIUS - 0.001 ||
    !validVector(s.velocity_m_s) ||
    !Number.isFinite(s.time_s) ||
    s.time_s > elapsed(t) + 0.001 ||
    s.time_s < 0 ||
    (anchor.kind !== 'surface' && points.at(-1)?.land)
  )
    throw RangeError('Invalid local reference')
  const frame = relativeFrame(t, anchor)
  const start = { p: frame.position(t), v: frame.velocity(t), time: elapsed(t) }
  return { ...path, nodes: vertices(start, points, frame.kind === 'station' ? 0.67 : 2.85) }
}
export const until = (course: Course) => course.nodes.at(-1)!.time
export const touchdown = (course: Course) => !!course.points.at(-1)?.land

// Keep editing and flight asynchronous. If a slow trial returns after
// departure conditions have materially changed, let a fresh trial replace
// it rather than treating its feasibility verdict as an indefinite lock.
export function canStart(t: Tick, course: Course) {
  const start = course.nodes[0],
    first = course.nodes[1]
  const age = elapsed(t) - start.time
  if (age < 0 || age > Math.min(2, 0.2 * (first.time - start.time))) return false
  const frame = relativeFrame(t, course.anchor)
  const slack = clamp(0.12 * mag(sub(first.p, start.p)), 0.3, 20)
  return mag(sub(frame.position(t), start.p)) <= slack && mag(sub(frame.velocity(t), start.v)) <= 4
}

const gravity = (r: Triple) => scale(r, -mu / mag(r) ** 3)

// Free acceleration expressed in the same rotating frame as each vertex.
// Track what the craft needs from the motor, including the Coriolis term,
// rather than prescribing its motion. The worker still computes all forces.
function drift(t: Tick, frame: ReturnType<typeof relativeFrame>) {
  const r = t.craft.state.position_m
  const basis = frame.basis(t),
    omega = frame.omega(t)
  let a = gravity(r),
    d = r,
    v = t.craft.state.velocity_m_s
  if (frame.kind === 'station') {
    const port = t.station.state
    a = sub(a, gravity(port.position_m))
    d = sub(r, port.position_m)
    v = sub(v, port.velocity_m_s)
  }
  const spin = cross(omega, d)
  return basis.project(sub(a, cross(omega, sub(scale(v, 2), spin))))
}

export function deviation(t: Tick, course: Course) {
  const frame = relativeFrame(t, course.anchor)
  const pos = frame.position(t),
    velocity = frame.velocity(t)
  const end = course.nodes.at(-1)!
  const desired = sample(course.nodes, elapsed(t))
  const remaining = end.time - elapsed(t)
  const range = mag(sub(pos, end.p))
  const contact = touchdown(course)
  // Over water the target is zero relative to the *moving* interface.
  // Datum marks on a chart must never prescribe the wave phase.
  const sea = t.air?.environment
  if (
    contact &&
    remaining < 5 &&
    Math.hypot(pos[0] - end.p[0], pos[2] - end.p[2]) < 8 &&
    !sea?.obstruction &&
    t.air?.ground_m !== undefined
  ) {
    const blend = clamp(1 - Math.max(0, remaining) / 4)
    const height = t.air.ground_m
    const lift = height - end.p[1]
    desired.p = add(desired.p, [0, blend * lift, 0])
    desired.v = add(desired.v, [0, (sea?.wave_speed_m_s ?? 0) * blend, 0])
  }
  const delta = sub(desired.p, pos),
    dv = sub(desired.v, velocity)
  return { frame, desired, delta, dv, range, remaining, contact }
}

// Estimate wind and aerodynamic acceleration from the last accepted
// interval. This correction uses only sensor readings and spent fuel, so
// a new planet does not need a duplicate atmospheric model in the pilot.
export type Trim = { air: Triple; heave: number }
export const neutral: Trim = { air: zero, heave: 0 }
export function trim(before: Tick, after: Tick, course: Course, prior: Trim = neutral): Trim {
  const dt = elapsed(after) - elapsed(before)
  if (dt < 1e-6 || course.anchor.kind !== 'surface') return prior
  const frame = relativeFrame(before, course.anchor)
  const change = sub(frame.velocity(after), frame.velocity(before))
  const nozzle = unit(add(body(before.pose).nose, body(after.pose).nose))
  const impulse = scale(frame.basis(before).project(nozzle), delivered(before, after))
  const external = sub(scale(sub(change, impulse), 1 / dt), drift(before, frame))
  const correction = sub(external, prior.air)
  const k = -Math.expm1(-dt / 0.48) * Math.min(1, 12 / Math.max(0.01, mag(correction)))
  const a = before.air?.environment,
    b = after.air?.environment
  const heave = a?.water && b?.water ? clamp((b.wave_speed_m_s - a.wave_speed_m_s) / dt, -5, 5) : 0
  return { air: add(prior.air, scale(correction, k)), heave }
}

export function demand(t: Tick, course: Course, wind: Trim = neutral) {
  const { frame, desired, delta, dv, remaining, contact } = deviation(t, course)
  const basis = frame.basis(t)
  const vacuum = frame.kind === 'station'
  const ground = frame.kind === 'surface'
  const k = vacuum ? 0.087 : 0.39,
    d = vacuum ? 0.49 : 1.07
  const force = add(drift(t, frame), wind.air)
  let correction = add(scale(delta, k), scale(dv, d))
  if (ground) {
    // The vertical loop has direct throttle authority. The two transverse
    // axes wait for the RCS to tilt the engine, so use slower gains there.
    correction[1] = 1.43 * delta[1] + 2.24 * dv[1]
  }
  const request = add(sub(desired.a, force), correction)
  if (contact) request[1] += wind.heave * clamp(1 - remaining / 4)
  if (contact && remaining < 1.36 && t.air) {
    // Finish with a soft settling speed relative to the instantaneous deck.
    // The reference tangent stays zero. Never snap the final state to it.
    const gap = t.craft.altitude_m - (t.air.ground_m ?? 0)
    if (gap < 1.25) {
      const relative = t.air.vertical_m_s - (t.air.environment?.wave_speed_m_s ?? 0)
      // Track a decaying sink rate. Feed forward its derivative so that a
      // small landing tolerance is independent of the display frame rate.
      const target = -1.28 * gap - 0.034
      request[1] = wind.heave - force[1] + clamp(-1.28 * relative + 4.5 * (target - relative), -3, 5.4)
    }
  }
  const acceleration = add(
    scale(basis.east, request[0]),
    sub(scale(basis.up, request[1]), scale(basis.north, request[2])),
  )
  const direction = unit(acceleration, body(t.pose).nose)
  const mass =
    PODS[t.setup.pod].dry + t.craft.state.fuel_kg + (t.air?.thermal.coating_kg ?? t.setup.shield ?? 0)
  const limit = thrust(t, 1) / mass
  const throttle = limit > 0 ? clamp(dot(body(t.pose).nose, acceleration) / limit) : 0
  return { direction, throttle, axes: align(t.pose, direction), demand: mag(acceleration), limit }
}

export function residual(t: Tick, course: Course) {
  const frame = relativeFrame(t, course.anchor)
  const end = course.nodes.at(-1)!
  const pos = frame.position(t),
    vel = frame.velocity(t)
  if (touchdown(course) && t.air) {
    return {
      error: mag(sub(pos, [end.p[0], t.air.ground_m ?? end.p[1], end.p[2]])),
      speedError: mag(sub(vel, [0, t.air.environment?.wave_speed_m_s ?? 0, 0])),
    }
  }
  return { error: mag(sub(end.p, pos)), speedError: mag(sub(end.v, vel)) }
}

// A successful final hold cannot compensate for missing an intermediate
// waypoint. The scheduler ends each integration interval at or before the
// next knot, so there is no sample-rate-dependent nearest-point lookup.
export function gateMiss(t: Tick, course: Course): GateMiss | undefined {
  const now = elapsed(t)
  for (let i = 1; i < course.nodes.length - 1; i++) {
    const target = course.nodes[i]
    if (Math.abs(now - target.time) > 1e-6) continue
    const frame = relativeFrame(t, course.anchor)
    const error = mag(sub(frame.position(t), target.p))
    const speedError = mag(sub(frame.velocity(t), target.v))
    const speed = mag(target.v)
    if (error > Math.min(2.2, 0.65 + 0.12 * speed) || speedError > Math.min(1.75, 0.18 + 0.07 * speed))
      return { index: i, error, speedError }
  }
}

export function endState(t: Tick, course: Course): 'complete' | 'missed' | undefined {
  const { remaining, contact, delta, dv } = deviation(t, course)
  const end = course.nodes.at(-1)!
  const stop = mag(end.v) < 1e-7
  const ok = mag(delta) < (stop ? 0.65 : 2.2) && mag(dv) < (stop ? 0.18 : 1.75)
  if (contact && t.air?.landed) {
    // Never count contact as completion while a later leg is pending,
    // even if the path happens to pass the eventual touchdown point.
    if (elapsed(t) + 1e-6 < course.nodes.at(-2)!.time || remaining > 1.36) return 'missed'
    const miss = residual(t, course)
    return miss.error < 2 && miss.speedError < 0.5 ? 'complete' : 'missed'
  }
  if (!contact && remaining <= 1e-6 && ok && !t.air?.landed) return 'complete'
  // Holding forever can drain an entire ship. Give a stop a small settling
  // window and return authority to the pilot on a missed transit.
  if (remaining < -(contact ? 4 : stop ? 12 : 0.001)) return 'missed'
}

// Starter control point in the current chart. A body passing a station
// aims for a stand-off position, never for its centre of mass.
export function suggestion(t: Tick): Path {
  const f = relativeFrame(t)
  const p = f.position(t),
    velocity = f.velocity(t)
  const pad = worldFor(t.setup)?.port || t.setup.mission === 'landing'
  let goal: Waypoint
  if (f.kind === 'station') {
    const offset = scale(unit(p, [1, 0, 0]), Math.min(190, 0.65 * mag(p)))
    goal = { p: offset, speed: 0 }
  } else if (f.kind === 'surface') {
    const h = t.air?.ground_m ?? 0
    if (pad && Math.hypot(p[0], p[2]) < 250)
      goal = { p: [0, t.setup.mission === 'landing' ? 0 : 180, 0], speed: 0, land: true }
    else if (p[1] - h < 600 && Math.hypot(velocity[0], velocity[2]) < 6)
      goal = { p: [p[0] + velocity[0] * 1.8, h, p[2] + velocity[2] * 1.8], speed: 0, land: true }
    else
      goal = {
        p: add(p, scale(velocity, clamp(1500 / Math.max(1, mag(velocity)), 0.1, 12))),
        speed: Math.min(180, mag(velocity)),
      }
  } else goal = { p: add(p, [85, -90, -12]), speed: 15 }
  return pathFrom(t, [goal])
}
