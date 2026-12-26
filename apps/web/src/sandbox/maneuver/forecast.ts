import { circuitViolation } from '../avionics/orbit.ts'
import { equipment } from '../avionics/vehicle.ts'
import { contactReason, type Rejection } from '../avionics/rejection.ts'
import type { Maneuver, NodeSpec, Reply, Tick, Track, Request, Knot } from '../simulation/schema.ts'
import { accumulate } from './impulses.ts'
import { elapsed, interrupted, stopped } from '../simulation/burn.ts'
import { relativeFrame, horizon } from '../simulation/neighborhood.ts'
import { mag, sub, zero } from '../simulation/frames.ts'
import {
  compile,
  demand,
  destination,
  deviation,
  endState,
  gateMiss,
  type GateMiss,
  residual,
  readArrival,
  type Firing,
  type Arrival,
  trim,
  until,
  neutral,
  type Trim,
  type Course,
} from './path.ts'
import { curve,maximumSeconds } from './spline.ts'

type Command = Extract<Request, { kind: 'pilot' }>
type Pilot = (t: Tick, q: Command) => Tick
const dt = 0.1
const durationLimit = 240

export function courseCommand(
  t: Tick,
  course: Course,
  seconds: number,
  samples = false,
  wind: Trim = neutral,
): Command {
  const command = demand(t, course, wind)
  const { axes, throttle } = command
  const now = elapsed(t)
  const gate = course.nodes.find((node) => node.time > now + 1e-6)
  const boundary = gate?.via?.find((node) => node.time > now + 1e-6) ?? gate
  const step = Math.min(dt, seconds, boundary ? boundary.time - now : Infinity)
  // While the pilot owns the course, hand over the attitude and power
  // loops together. Independent altitude or braking requests would change
  // both the measured impulse and the trajectory shown in the inspector.
  const instruments = command.instruments ?? { inhibit: true }
  // Request the real 3.8 s extension in preview and live flight alike. A
  // lock too late for first contact must still fail in the contact solver.
  if (course.points.at(-1)?.land && equipment(t.setup.vehicle).gear && t.systems && !t.systems.switches.down)
    instruments.settings = { ...t.systems.switches, down: true }
  return {
    kind: 'pilot',
    dt: Math.max(1e-7, step),
    axes,
    throttle,
    assist: true,
    samples,
    ...(t.setup.vehicle ? { instruments } : {}),
  }
}

// A point targets position and velocity, not a force at a future epoch.
// Exercise the actual steering servo, drive, weather and collision adapter
// in isolation. A slow forecast is never applied as a live flight state.
export function flyPreview(start: Tick, spec: NodeSpec, revision: number, pilot: Pilot): Reply {
  if (!spec.path || spec.scope !== 'local' || mag(spec.dv) || spec.delay !== 0)
    throw RangeError('A path is separate from an impulse')
  const course = compile(start, spec.path),
    frame = relativeFrame(start, course.anchor)
  const now = elapsed(start),
    duration = until(course) - now
  const knot = (t: Tick): Knot => ({ time: elapsed(t), p: frame.position(t), v: frame.velocity(t) })
  const arrivals: (Arrival | undefined)[] = []
  const firings: Firing[] = []
  const initial = knot(start),
    planned = [initial],
    coast = [initial]
  let reason: Maneuver['reason'] = interrupted(start)
  if (!reason && duration > (frame.kind==='station'?maximumSeconds:durationLimit)) reason = 'duration'
  const coincident = course.points.findIndex(
    (p, i) => !p.orbit && p.speed > 0 && mag(sub(p.p, course.nodes[i].p)) < 1e-5,
  )
  let gate: GateMiss | undefined
  if (!reason && coincident >= 0) {
    gate = { index: coincident + 1, error: 0, speedError: course.points[coincident].speed }
    reason = 'precision'
  }
  let wind = neutral,
    t = start,
    worstError = 0,
    settled = false
  const terminal =
    frame.kind === 'station' ? zero : frame.kind === 'surface' ? destination(start) : undefined
  let activeLeg = 0
  const recordStep = Math.max(0.14, duration / 112)
  const fuel = start.craft.state.fuel_kg
  let nextSample = now + recordStep
  if (!reason)
    for (let i = 0; i < Math.min(maximumSeconds/dt+200,Math.ceil(duration/dt)+200); i++) {
      const q = courseCommand(t, course, dt, false, wind)
      let next: Tick
      try {
        next = pilot(t, q)
      } catch (e) {
        if (!String(e).includes('exit from active landing patch')) throw e
        reason = 'bounds'
        break
      }
      if (elapsed(next) <= elapsed(t)) {
        reason = 'failure'
        break
      }
      accumulate(firings, t, next, frame, activeLeg)
      wind = trim(t, next, course, wind)
      t = next
      const miss = deviation(t, course)
      worstError = Math.max(worstError, mag(miss.delta))
      gate ??= gateMiss(t, course)
      const state = endState(t, course)
      const passed = course.nodes.findIndex((n, i) => i > 0 && Math.abs(n.time - elapsed(t)) < 1e-6) - 1
      if (passed >= 0) {
        arrivals[passed] = readArrival(t, course, passed)
        activeLeg = Math.min(passed + 1, course.points.length - 1)
      }
      if (state === 'complete' || (state === 'missed' && elapsed(t) >= until(course))) {
        arrivals[course.points.length - 1] = readArrival(t, course, course.points.length - 1)
      }
      if (state === 'complete') {
        settled = true
        break
      }
      reason = interrupted(t)
      if (reason || state === 'missed') break
      if (elapsed(t) >= nextSample || passed >= 0) {
        planned.push(knot(t))
        if (elapsed(t) >= nextSample) nextSample += recordStep
      }
    }
  if (elapsed(t) > now) planned.push(knot(t))
  if (!reason && (!settled || gate)) reason = 'precision'

  // Coast under exactly the current orientation. Limit this comparison so
  // long transfers cannot dominate the chart or the worker budget.
  let drift = start
  const compare = Math.min(horizon(start), Math.max(duration, 3))
  for (let j = 0; j < 26 && !stopped(drift); j++) {
    try {
      drift = pilot(drift, {
        kind: 'pilot',
        axes: zero,
        assist: spec.assist ?? true,
        dt: compare / 26,
        throttle: 0,
        samples: false,
        ...(start.setup.vehicle ? { instruments: { inhibit: true } } : {}),
      })
    } catch (e) {
      if (String(e).includes('exit from active landing patch')) break
      throw e
    }
    coast.push(knot(drift))
  }
  const track: Track = {
    kind: frame.kind,
    coast,
    planned,
    desired: curve(course.nodes),
    node: initial.p,
    axes: [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, -1],
    ],
    target: terminal,
  }
  if (stopped(t)) track.end = t.air?.landed ? 'contact' : 'failure'
  let rejection: Rejection | undefined
  if (reason === 'impact')
    rejection = contactReason(t, !!course.points.at(-1)?.land, until(course) - elapsed(t))
  else if (reason === 'precision') {
    rejection = circuitViolation(t, course, mag(deviation(t, course).delta))
    if (!rejection && t.pose.rcs_kg <= 0) rejection = {cause: 'jets'}
  }
  const evaluation = {
    ...(rejection ? {rejection} : {}),
    ...residual(t, course),
    arrivals,
    firings,
    worstError,
    gate,
    fuel: fuel - t.craft.state.fuel_kg,
    rcs: start.pose.rcs_kg - t.pose.rcs_kg,
    settled,
    landed: !!t.air?.landed,
  }
  const direction = demand(start, course).direction
  return {
    kind: 'forecast',
    revision,
    track,
    craft: t.craft,
    range: t.range,
    maneuver: {
      ...spec,
      course,
      duration,
      at: now,
      point: start.craft.state,
      direction,
      enough: !reason,
      evaluation,
      ...(reason ? { reason } : {}),
    },
  }
}
