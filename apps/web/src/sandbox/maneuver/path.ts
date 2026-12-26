import type { Rejection } from '../avionics/rejection.ts'
import { equipment } from '../avionics/vehicle.ts'
import { shapeOrbit, circuitViolation } from '../avionics/orbit.ts'
import { shapeApproach } from '../avionics/approach.ts'
import type { Instruments } from '../flightdeck/regulation.ts'
import { cruise, cruiseFlow, hover, inertial } from './airCourse.ts'
import { propulsion } from './impulses.ts'
import { apronDatum, selectedStand } from '../berths/operations.ts'
import { anglesFor, attitudeError, poseError, shipAxes, turnTo, type Attitude } from './attitude.ts'
import { type Anchor, anchorFor, relativeFrame } from '../simulation/neighborhood.ts'
import { elapsed, thrust } from '../simulation/burn.ts'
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
import { validWorld, worldFor } from '../simulation/worlds.ts'
import { type Waypoint, type Vertex, maxSpeed, validVector, sample, vertices } from './spline.ts'

export type Path = { anchor: Anchor; points: Waypoint[] }
export type Course = Path & {
  nodes: Vertex[]
  departure: {
    axes: ReturnType<typeof shipAxes>
    omega: Triple
    fuel: number
    rcs: number
    vehicle?: Tick['setup']['vehicle']
    gearDown?: boolean
    trimOn?: boolean
  }
}
export type GateMiss = { index: number; error: number; speedError: number; angle?: number }
export type Arrival = {
  time: number
  velocity: Triple
  pose: Attitude
  angle: number
  error: number
}
export type Firing = {
  leg: number
  phase: 'drive' | 'trim' | 'brake' | 'lift'
  impulse: number
  from: number
  to: number
  peak: number
  delta: Triple
  fuel: number
}
export const poseTolerance = 1
export type Evaluation = {
  rejection?: Rejection
  gate?: GateMiss
  arrivals: (Arrival | undefined)[]
  firings: Firing[]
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
    !validWorld({ ...t.setup, place: anchor.place }) ||
    (anchor.kind !== 'surface' && points.at(-1)?.land)
  )
    throw RangeError('Invalid local reference')
  const frame = relativeFrame(t, anchor)
  const start = { p: frame.position(t), v: frame.velocity(t), time: elapsed(t) }
  const departure = {
    axes: shipAxes(t, frame.basis(t)),
    omega: t.pose.omega_rad_s,
    fuel: t.craft.state.fuel_kg,
    rcs: t.pose.rcs_kg,
    vehicle: t.setup.vehicle,
    gearDown: t.systems?.switches.down,
    trimOn: t.systems?.switches.rcs,
  }
  // The selected coordinate is the surface. The spline guides the ship's
  // centre and the live contact controller follows the actual feet.
  const gear = frame.kind === 'surface' ? equipment(t.setup.vehicle).gear : undefined
  const support = gear?.supportM ?? t.air?.support_m ?? 0
  const gates = points.map((point) =>
    point.land ? { ...point, p: add(point.p, [0, support, 0]) } : point,
  )
  const nodes = vertices(start, gates, frame.kind === 'station' ? 0.67 : 2.85)
  const last = points.at(-1)!
  if (last.orbit) {
    if (frame.kind === 'inertial') throw RangeError('Choose a station or terrain centre')
    shapeOrbit(nodes.at(-2)!, nodes.at(-1)!, last, frame.kind === 'station')
  } else if (gear)
    shapeApproach(nodes.at(-2)!, nodes.at(-1)!, points.at(-1)!, t.systems?.gear ?? 0, gear)
  return { ...path, departure, nodes }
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
  // A ship can turn in place while a costly forecast is running. Its old
  // translation can still match a trial that the nozzle can no longer fly.
  const { axes, omega, fuel, rcs } = course.departure
  if (
    t.setup.vehicle !== course.departure.vehicle ||
    t.systems?.switches.down !== course.departure.gearDown ||
    t.systems?.switches.rcs !== course.departure.trimOn ||
    attitudeError(axes, shipAxes(t, frame.basis(t))) > poseTolerance ||
    mag(sub(omega, t.pose.omega_rad_s)) > 0.035 ||
    fuel - t.craft.state.fuel_kg > 1 ||
    rcs - t.pose.rcs_kg > 0.15
  )
    return false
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
  const gear = equipment(t.setup.vehicle).gear
  const autoFinal = !!gear && !course.points.at(-1)?.seconds
  const distance = Math.hypot(pos[0] - end.p[0], pos[2] - end.p[2])
  const flare = end.via?.at(-1)
  const follow = autoFinal && flare && !sea?.water
    ? Math.min(15, end.time - flare.time + 2) : 4
  if (
    contact &&
    remaining < follow &&
    distance < 8 &&
    !sea?.obstruction &&
    t.air?.ground_m !== undefined
  ) {
    // The forecast grid can be a few metres above or below the feet.
    // Once over the target, blend to the actual altimeter well before
    // touchdown. Lock to the deck for the final two seconds.
    const fade = autoFinal && !sea?.water ? 2 : 0
    const blend = clamp((follow - remaining) / (follow - fade)) * clamp((8 - distance) / 4)
    const support = gear && t.systems?.gear !== 1
      ? gear.supportM : t.air.support_m ?? 0
    const height = t.air.ground_m + support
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
  const impulse = propulsion(before, after, frame).delta
  const external = sub(scale(sub(change, impulse), 1 / dt), drift(before, frame))
  const correction = sub(external, prior.air)
  // The first reading counts in full, so that the drive meets the drag at once.
  const k =
    prior === neutral ? 1 : -Math.expm1(-dt / 0.48) * Math.min(1, 12 / Math.max(0.01, mag(correction)))
  const a = before.air?.environment,
    b = after.air?.environment
  const heave = a?.water && b?.water ? clamp((b.wave_speed_m_s - a.wave_speed_m_s) / dt, -5, 5) : 0
  return { air: add(prior.air, scale(correction, k)), heave }
}

type Demand = {
  axes: Triple
  direction: Triple
  demand: number
  limit: number
  throttle: number
  instruments?: Instruments
}
export function demand(t: Tick, course: Course, wind: Trim = neutral): Demand {
  const next = deviation(t, course)
  const { frame, desired, delta, dv, remaining, contact } = next
  const basis = frame.basis(t)
  const vacuum = frame.kind === 'station'
  const ground = frame.kind === 'surface'
  const k = vacuum ? 0.087 : 0.39,
    d = vacuum ? 0.49 : 1.07
  const gravity = drift(t, frame)
  const force = add(gravity, wind.air)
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
    const gap = t.craft.altitude_m - (t.air.ground_m ?? 0) - (t.air.support_m ?? 0)
    if (gap < 1.25) {
      const relative = t.air.vertical_m_s - (t.air.environment?.wave_speed_m_s ?? 0)
      // Track a decaying sink rate. Feed forward its derivative so that a
      // small landing tolerance is independent of the display frame rate.
      const target = -1.28 * gap - 0.034
      request[1] = wind.heave - force[1] + clamp(-1.28 * relative + 4.5 * (target - relative), -3, 5.4)
    }
  }
  const acceleration = inertial(basis, request)
  const direction = unit(acceleration, body(t.pose).nose)
  const mass =
    PODS[t.setup.pod].dry + t.craft.state.fuel_kg + (t.air?.thermal.coating_kg ?? t.setup.shield ?? 0)
  const limit = thrust(t, 1) / mass
  const throttle = limit > 0 ? clamp(dot(body(t.pose).nose, acceleration) / limit) : 0
  const now = elapsed(t)
  const i = course.nodes.findIndex((n) => n.time > now + 1e-6)
  const node = i < 0 ? course.points.length : i
  const target = course.points[node - 1].pose
  if (ground) {
    const timeLeft = course.nodes[node].time - now
    const desiredStop = course.points[node - 1].speed === 0 || !!course.points[node - 1].orbit
    const controls = equipment(t.setup.vehicle).airControl
    if (controls && t.air && (t.air.horizontal_m_s < controls.hoverMps ||
        (desiredStop && t.air.horizontal_m_s < controls.poweredBrakeMps)))
      return hover(t, basis, acceleration, mass, limit, target, timeLeft)
    const flow = cruiseFlow(t)
    if (flow) return cruise(t, next, flow, mass, limit, gravity, wind.air, target, timeLeft)
  }
  const turn = target
    ? turnTo(t, basis, target, direction, course.nodes[node].time - now)
    : { direction, axes: align(t.pose, direction, t.hardware?.rcs_fraction ?? 1) }
  return { ...turn, throttle, demand: mag(acceleration), limit }
}

export function readArrival(t: Tick, course: Course, index: number): Arrival {
  const frame = relativeFrame(t, course.anchor)
  const basis = frame.basis(t)
  const goal = course.points[index]
  return {
    time: elapsed(t),
    velocity: frame.velocity(t),
    pose: anglesFor(shipAxes(t, basis)),
    angle: poseError(t, basis, goal.pose),
    error: goal.land || goal.orbit ? residual(t, course).error : mag(sub(frame.position(t), goal.p)),
  }
}

export function residual(t: Tick, course: Course) {
  const frame = relativeFrame(t, course.anchor)
  const end = course.nodes.at(-1)!
  const pos = frame.position(t),
    vel = frame.velocity(t)
  if (touchdown(course) && t.air) {
    return {
      error: mag(
        sub(pos, [
          end.p[0],
          t.air.ground_m !== undefined ? t.air.ground_m + (t.air.support_m ?? 0) : end.p[1],
          end.p[2],
        ]),
      ),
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
    const angle = poseError(t, frame.basis(t), course.points[i - 1].pose)
    if (
      angle > poseTolerance ||
      error > Math.min(2.2, 0.65 + 0.12 * speed) ||
      speedError > Math.min(1.75, 0.18 + 0.07 * speed)
    )
      return { index: i, error, speedError, angle }
  }
}

export function endState(t: Tick, course: Course): 'complete' | 'missed' | undefined {
  const { remaining, contact, delta, dv, frame } = deviation(t, course)
  const end = course.nodes.at(-1)!
  if (circuitViolation(t, course, mag(delta))) return 'missed'
  const stop = mag(end.v) < 1e-7
  const aligned = () => poseError(t, frame.basis(t), course.points.at(-1)?.pose) <= poseTolerance
  const ok = mag(delta) < (stop ? 0.65 : 2.2) && mag(dv) < (stop ? 0.18 : 1.75)
  if (contact && t.air?.landed) {
    // Never count contact as completion while a later leg is pending,
    // even if the path happens to pass the eventual touchdown point.
    if (elapsed(t) + 1e-6 < course.nodes.at(-2)!.time || remaining > 1.36) return 'missed'
    const miss = residual(t, course)
    return miss.error < 2 && miss.speedError < 0.5 && aligned() ? 'complete' : 'missed'
  }
  if (!contact && remaining <= 1e-6 && ok && !t.air?.landed && aligned()) return 'complete'
  // Holding forever can drain an entire ship. Give a stop a small settling
  // window and return authority to the pilot on a missed transit.
  if (remaining < -(contact ? 4 : stop ? 12 : 0.001)) return 'missed'
}

export function destination(t: Tick): Triple | undefined {
  if (t.setup.mission === 'landing') return zero
  if (!worldFor(t.setup)?.port) return
  const stand = selectedStand(t.setup)
  return [stand?.x ?? 0, apronDatum + (stand?.deck ?? 0), stand?.z ?? 0]
}

/** Where a low and slow ship comes to rest, at its own altitude. Undefined for
 * a ship that is too high or too fast to land next. */
export function settling(t: Tick, f: ReturnType<typeof relativeFrame>): Triple | undefined {
  if (f.kind !== 'surface') return
  const p = f.position(t),
    v = f.velocity(t)
  if (p[1] - (t.air?.ground_m ?? 0) < 600 && Math.hypot(v[0], v[2]) < 6)
    return [p[0] + v[0] * 1.8, p[1], p[2] + v[2] * 1.8]
}

/** A landing on the nearest level ground. A place to the side gets a gate
 * above it, so that the ship crosses clear of the land in between. */
function settle(t: Tick, p: Triple, rest: Triple): Waypoint[] {
  const { haven } = t,
    ground = t.air?.ground_m ?? 0
  // No level ground in reach. Climb for a look at more of it.
  if (haven === null) return [{ p: [rest[0], Math.max(rest[1], ground + 60) + 60, rest[2]], speed: 0 }]
  if (!haven) return [{ p: [rest[0], ground, rest[2]], speed: 0, land: true }]
  const [east, south] = haven.offset_m
  const land: Waypoint = { p: [east, haven.ground_m, south], speed: 0, land: true }
  if (haven.gate_m === undefined) return [land]
  // Sink through the gate: a full stop there would ask for more precision.
  // Cross gently, so that a gust on the way is made good before it.
  const over: Triple = [east, haven.gate_m, south]
  const seconds = Math.max(3, Math.sqrt(3 * mag(sub(over, p))))
  return [{ p: over, speed: 5, velocity: [0, -5, 0], seconds }, land]
}

// Starter control point in the current chart. A body passing a station
// aims for a stand-off position, never for its centre of mass.
export function suggestion(t: Tick): Path {
  const f = relativeFrame(t)
  const p = f.position(t),
    velocity = f.velocity(t)
  const pad = destination(t)
  let goal: Waypoint
  if (f.kind === 'station') {
    const offset = scale(unit(p, [1, 0, 0]), Math.min(190, 0.65 * mag(p)))
    goal = { p: offset, speed: 0 }
  } else if (f.kind === 'surface') {
    const rest = settling(t, f)
    if (pad && Math.hypot(p[0] - pad[0], p[2] - pad[2]) < 250 && p[1] - pad[1] < 600)
      goal = { p: pad, speed: 0, land: true }
    else if (rest) return pathFrom(t, settle(t, p, rest))
    else {
      const speed = mag(velocity)
      // A trimmed lifting body can enter a constant ground-track pass in
      // forward flight. Preserve the signed descent tangent through the
      // first gate. The isolated trial still integrates the wind and stall.
      const seconds = clamp(1800 / Math.max(1, speed), 0.1, 12)
      goal =
        speed <= maxSpeed && cruiseFlow(t)
          ? { p: add(p, scale(velocity, seconds)), velocity, speed, seconds }
          : {
              p: add(p, scale(velocity, clamp(1500 / Math.max(1, speed), 0.1, 12))),
              speed: Math.min(180, speed),
            }
    }
  } else {
    // Departure tangents in this chart are inertial. Gravity alone drops a
    // low-orbit vehicle hundreds of metres in ten seconds. Seed a reachable
    // arc under the measured acceleration and a gentle prograde burn.
    const seconds = 8
    const a = add(drift(t, f), scale(f.basis(t).project(body(t.pose).nose), 1.35))
    const v = add(velocity, scale(a, seconds))
    goal = { p: add(p, scale(add(velocity, v), 0.5 * seconds)), speed: mag(v), velocity: v, seconds }
  }
  return pathFrom(t, [goal])
}
