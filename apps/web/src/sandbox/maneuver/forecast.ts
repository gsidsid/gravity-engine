import type {
  Maneuver,
  NodeSpec,
  Reply,
  Tick,
  Track,
  Triple,
  Request,
  Knot,
} from '../simulation/schema.ts'
import { elapsed, interrupted, stopped } from '../simulation/burn.ts'
import { relativeFrame, horizon } from '../simulation/neighborhood.ts'
import { mag, sub, zero } from '../simulation/frames.ts'
import {
  compile,
  demand,
  deviation,
  endState,
  gateMiss,
  type GateMiss,
  residual,
  trim,
  until,
  neutral,
  type Trim,
  type Course,
} from './path.ts'
import { curve } from './spline.ts'
import { worldFor } from '../simulation/worlds.ts'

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
  const { axes, throttle } = demand(t, course, wind)
  const now = elapsed(t)
  const gate = course.nodes.find((node) => node.time > now + 1e-6)
  const step = Math.min(dt, seconds, gate ? gate.time - now : Infinity)
  return { kind: 'pilot', dt: Math.max(1e-7, step), axes, throttle, assist: true, samples }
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
  const knot = (t: Tick): Knot => ({ time: elapsed(t), p: frame.position(t) })
  const initial = knot(start),
    planned = [initial],
    coast = [initial]
  let reason: Maneuver['reason'] = interrupted(start)
  if (!reason && duration > durationLimit) reason = 'duration'
  const coincident = course.points.findIndex(
    (p, i) => p.speed > 0 && mag(sub(p.p, course.nodes[i].p)) < 1e-5,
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
    frame.kind === 'station'
      ? zero
      : start.setup.mission === 'landing'
        ? zero
        : worldFor(start.setup)?.port
          ? ([0, 180, 0] as Triple)
          : undefined
  const recordStep = Math.max(0.14, duration / 112)
  const fuel = start.craft.state.fuel_kg
  let nextSample = now + recordStep
  if (!reason)
    for (let i = 0; i < 2600; i++) {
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
      wind = trim(t, next, course, wind)
      t = next
      const miss = deviation(t, course)
      worstError = Math.max(worstError, mag(miss.delta))
      gate ??= gateMiss(t, course)
      const state = endState(t, course)
      if (state === 'complete') {
        settled = true
        break
      }
      reason = interrupted(t)
      if (reason || state === 'missed') break
      if (elapsed(t) >= nextSample) {
        planned.push(knot(t))
        nextSample += recordStep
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
  const evaluation = {
    ...residual(t, course),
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
