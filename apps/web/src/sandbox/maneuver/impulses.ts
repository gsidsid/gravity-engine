import { delivered, elapsed } from '../simulation/burn.ts'
import { add, body, dot, mag, scale, unit } from '../simulation/frames.ts'
import type { relativeFrame } from '../simulation/neighborhood.ts'
import { mainExhaust, liftExhaust } from '../avionics/propellant.ts'
import { equipment } from '../avionics/vehicle.ts'
import { dryOf, type Tick } from '../simulation/schema.ts'
import type { Firing } from './path.ts'

// The axial engine and belly jets share a tank but have different exhaust
// velocities. Subtract the measured axial share of the mass ratio. Thruster
// trim spends its own RCS gas and is reported in body axes by the worker.
export function propulsion(before: Tick, after: Tick, frame: ReturnType<typeof relativeFrame>) {
  const main = delivered(before, after)
  const bodyA = body(before.pose),
    bodyB = body(after.pose)
  const a = frame.basis(before),
    b = frame.basis(after)
  const axis = (name: keyof typeof bodyA) => unit(add(a.project(bodyA[name]), b.project(bodyB[name])))
  const forward = axis('nose')
  const force = after.craft.thrust_n
  const fit = equipment(before.setup.vehicle)
  if (!after.actuators || !fit.airControl)
    return { delta: scale(forward, main), peak: force, lift: false }
  const used = before.craft.state.fuel_kg - after.craft.state.fuel_kg
  const mass =
    dryOf(before.setup, before.hardware) + before.craft.state.fuel_kg + (before.air?.thermal.coating_kg ?? 0)
  const lift = liftExhaust(before.setup) * Math.max(0, -Math.log1p(-used / mass) - main / mainExhaust(before.setup))
  const [x, y, z] = scale(
    after.actuators.trim,
    (fit.engines.trimN * (elapsed(after) - elapsed(before))) / (mass - used * 0.5),
  )
  const [along, across] = after.actuators.vanes
  const roof = axis('roof'), right = axis('right')
  const liftAxis = unit(add(roof, add(scale(forward, along), scale(right, across))))
  const delta = add(
    add(scale(forward, main + x), scale(roof, y)),
    add(scale(right, z), scale(liftAxis, lift)),
  )
  const peak = Math.hypot(force, after.air?.ventral_n ?? 0, mag(after.actuators.trim) * fit.engines.trimN)
  return { delta, peak, lift: lift > main && lift > 1e-6 }
}

// Integrate measured propulsion in the same rotating chart as the path.
// Gravity and aerodynamic loads never become fictitious thruster cues.
export function accumulate(
  out: Firing[],
  before: Tick,
  after: Tick,
  frame: ReturnType<typeof relativeFrame>,
  leg: number,
) {
  const { delta, peak, lift } = propulsion(before, after, frame)
  const dv = mag(delta)
  if (!(dv > 0)) return
  const direction = unit(delta)
  const fuel = before.craft.state.fuel_kg - after.craft.state.fuel_kg
  const from = elapsed(before),
    to = elapsed(after)
  const prior = out.at(-1)
  // A continuous burn that turns around midway must show its acceleration
  // and braking windows separately. A dead band prevents a noisy hold from
  // switching labels at each integration step.
  const speed = add(frame.velocity(before), frame.velocity(after))
  const signed = dot(direction, speed) / Math.max(0.7, mag(speed))
  const contiguous = prior && prior.leg === leg && Math.abs(prior.to - from) < 1e-7
  const phase = lift
    ? 'lift'
    : Math.abs(signed) > 0.26
      ? signed < 0
        ? 'brake'
        : 'drive'
      : contiguous &&
          prior.phase !== 'lift' &&
          Math.abs(signed) > 0.12 &&
          signed < 0 === (prior.phase === 'brake')
        ? prior.phase
        : 'trim'
  if (contiguous && prior.phase === phase) {
    prior.to = to
    prior.peak = Math.max(prior.peak, peak)
    prior.delta = add(prior.delta, delta)
    prior.fuel += fuel
    prior.impulse += dv
  } else out.push({ from, to, delta, peak, fuel, leg, phase, impulse: dv })
}
