import { liftN, trimN, type Instruments } from '../flightdeck/regulation.ts'
import { airframeOf, type Airframe } from '../simulation/airframe.ts'
import { add, body, clamp, cross, dot, mag, scale, sub, unit } from '../simulation/frames.ts'
import type { Tick, Triple } from '../simulation/schema.ts'
import { turnTo, type Attitude } from './attitude.ts'
import type { deviation } from './path.ts'

type Guidance = ReturnType<typeof deviation>
type Basis = ReturnType<Guidance['frame']['basis']>

export function inertial(basis: Basis, local: Triple): Triple {
  return add(scale(basis.east, local[0]), sub(scale(basis.up, local[1]), scale(basis.north, local[2])))
}

// Approximate attached-flow derivative after the stick has trimmed out the
// restoring moment. For a tail at xT, sum(F*x) = 0 means its added load is
// -sum(F*x)/xT. The actual deflections, gusts and stall still come from WASM.
function liftSlope(model: Airframe, axis: 1 | 2) {
  const arm = model.wings.find((w) => w.flap && w.normal[axis])?.offset_m[0]
  if (!arm) return 0
  return model.wings.reduce((sum, w) => {
    if (!w.normal[axis]) return sum
    const aspect = w.aspect_ratio
    const slope = (2 * Math.PI * aspect) / (2 + Math.hypot(2, aspect))
    return sum + slope * w.area_m2 * (1 - w.offset_m[0] / arm)
  }, 0)
}

export function cruiseFlow(t: Tick) {
  const air = t.air
  const flow = air?.environment?.relative_air_m_s
  // The attached-flow approximation needs a forward pass with enough
  // dynamic pressure for the controls to steer the craft.
  if (
    !flow ||
    air.dynamic_pressure_pa < 1250 ||
    air.horizontal_m_s < 42 ||
    dot(body(t.pose).nose, unit(flow)) < 0.8
  )
    return
  return flow
}

export function cruise(
  t: Tick,
  next: Guidance,
  flow: Triple,
  mass: number,
  limit: number,
  gravity: Triple,
  air: Triple,
  target?: Attitude,
  timeLeft = 0,
) {
  const { frame, desired, delta, dv } = next
  const basis = frame.basis(t)
  const { nose, roof, right } = body(t.pose)
  const along = unit(flow)
  const side = unit(cross(along, roof))
  const up = cross(side, along)
  const pressure = t.air!.dynamic_pressure_pa / mass
  // Scale the side loop with rudder authority. A short final has much less
  // damping than a fast overflight, especially in a crosswind.
  const authority = clamp((pressure - 0.15) / 0.21)
  const correction = add(scale(delta, 0.49 + 0.16 * authority), scale(dv, 1.05 + 0.37 * authority))
  correction[1] = 1.16 * delta[1] + 1.95 * dv[1]
  const request = inertial(basis, add(sub(desired.a, gravity), correction))
  // Throttle compensates measured drag. Lift and side force come from
  // incidence, so aim slightly *above* the flow, not along the net force.
  const drive = dot(along, sub(request, inertial(basis, air)))
  const throttle = limit > 0 ? clamp(drive / limit) : 0
  const model = airframeOf(t.setup.hull)
  const incidence = (normal: Triple, axis: 1 | 2, max: number) => {
    const gain = pressure * liftSlope(model, axis) + throttle * limit
    return clamp(dot(normal, request) / Math.max(gain, 0.001), -max, max)
  }
  const pitch = incidence(up, 1, 0.34)
  const yaw = incidence(side, 2, 0.2)
  const dPitch = pitch - Math.asin(clamp(dot(nose, up), -1, 1))
  const dYaw = yaw - Math.asin(clamp(dot(nose, side), -1, 1))
  const [rollRate, yawRate, pitchRate] = t.pose.omega_rad_s
  const axes: Triple = [
    clamp(1.85 * dot(right, basis.up) - 1.2 * rollRate, -1, 1),
    clamp(-(3.7 + 1.3 * authority) * dYaw - 1.55 * yawRate, -1, 1),
    clamp((6 + 6 * clamp(pressure)) * dPitch - 1.7 * pitchRate, -1, 1),
  ]
  const direction = unit(add(along, add(scale(up, pitch), scale(side, yaw))))
  const locked = target && turnTo(t, basis, target, direction, timeLeft)
  const steer = locked?.finishing ? locked : { direction, axes }
  return { ...steer, throttle, demand: Math.max(0, drive), limit }
}

// A level hull with deployed belly feet lands on the lift jets. Their
// reaction is along the body roof, never an assumed upward world vector.
export function hover(
  t: Tick,
  basis: Basis,
  acceleration: Triple,
  mass: number,
  limit: number,
  target?: Attitude,
  timeLeft = 0,
) {
  const { nose, roof, right } = body(t.pose)
  const [rollRate, , pitchRate] = t.pose.omega_rad_s
  const roll = Math.atan2(dot(right, basis.up), dot(roof, basis.up))
  const pitch = Math.asin(clamp(dot(nose, basis.up), -1, 1))
  const axes: Triple = [
    clamp(5 * roll - 2.1 * rollRate, -1, 1),
    0,
    clamp(-5 * pitch - 2.1 * pitchRate, -1, 1),
  ]
  const lift = (liftN * (t.hardware?.thrust_fraction ?? 1)) / mass
  const demand = dot(acceleration, roof)
  const ventral = lift > 0 ? clamp(demand / lift) : 0
  const across = sub(acceleration, scale(roof, demand))
  const throttle = limit > 0 ? clamp(dot(across, nose) / limit) : 0
  const lateral = sub(across, scale(nose, throttle * limit))
  // dispatch shares this request between the lift vanes and the trim tank.
  const trim = scale(unit(lateral), Math.min(mag(lateral), 0.334 * ventral * lift + trimN / mass))
  const instruments: Instruments = { inhibit: true, ventral, trim }
  const direction = unit(sub(nose, scale(basis.up, dot(nose, basis.up))), basis.east)
  const turn = target ? turnTo(t, basis, target, direction, timeLeft) : { direction, axes }
  return { ...turn, throttle, demand, limit: lift, instruments }
}
