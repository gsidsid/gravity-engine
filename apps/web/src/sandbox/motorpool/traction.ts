import type { Motion, Pose } from '../port/fabrication'
import { frames, belted, idlerRadius, offset as rollingOffset } from './chassis'
import type { MotorRole, Terminal } from './index'
import { lotOf } from '../light/vehicles'

// Arc length and continuously unwrapped yaw at any simulation time.
// Data is reconstructed on seek, without integrating render frames.
export type Odometer = (seconds: number, pose: Pose) => [metres: number, radians: number]
export type Travel = (seconds: number, pose: Pose) => number | [metres: number, radians: number]
const tau = 2 * Math.PI

// The two tag ranges above the material atlas hold a wheel's centre or
// the unwrapped arc length of a removable shoe on a continuous track.
export const belts: MotorRole[] = ['tug', 'cargo', 'carrier', 'plow']
export const beltU = (role: MotorRole) => (belts.indexOf(role) + 1) / 20

/** Vehicles whose body or load is not made with the cab. */
const hauls: MotorRole[] = ['cargo', 'carrier', 'tanker', 'service']

type Motor = {
  role: MotorRole
  travel: Odometer
  trackOffset: number
  tracked: boolean
  /** Tells vehicles of one batch apart, for their paint and wear. */
  lot: number
  clock: number
  time: number
  input: Float32Array
}
const motors = new WeakMap<Motion, Motor>()
export function traction(
  track: Motion,
  role: MotorRole,
  travel: Travel,
  lap?: number,
  site: Terminal = 'range',
) {
  const at: Odometer = (seconds, pose) => {
    const d = travel(seconds, pose)
    if (typeof d !== 'number') return d
    // A signed lap is the length of a constant-speed stadium circuit.
    // Reuse its own positive remainder convention when counting laps so
    // a reverse lane also stays continuous at the straight/turn junction.
    if (lap === undefined) return [d, ((pose[3] ?? 0) * Math.PI) / 2]
    const length = Math.abs(lap),
      arc = lap < 0 ? -d : d
    const rem = ((arc % length) + length) % length
    const turns = Math.round((arc - rem) / length)
    const yaw = (((pose[3] ?? 0) - (lap < 0 ? 2 : 0)) * Math.PI) / 2
    return [d, yaw - turns * tau]
  }
  const [x, , z] = track(0)
  motors.set(track, {
    role,
    travel: at,
    trackOffset: rollingOffset(role, site),
    tracked: belted(role, site),
    lot: 0,
    // Drivers start their turn repeaters independently. The relative
    // phase remains stable across scene reloads and replay scrubs.
    clock: (x * 0.29 + z * 0.71) % tau,
    time: NaN,
    input: new Float32Array(4),
  })
}
export function powered(track: Motion) {
  return motors.has(track)
}
export function phases(track: Motion, seconds: number, pose: Pose, out: Float32Array, offset: number) {
  writeDrive(track, seconds, pose, out, offset)
}

/** The brake command and the vehicle's number that share one channel. */
export function unpackBrake(channel: number): [brake: number, lot: number] {
  const lot = Math.floor(channel / 2 + 0.25)
  return [channel - 2 * lot, lot]
}

const clamp = (v: number) => Math.max(0, Math.min(1, v))

// The schedule is an absolute-time function, so a seek reconstructs the
// same swivel and lights without stepping through any intermediate frames.
// Take the heading change across a 440 ms steering sweep. On a circular
// bend this gives exactly 1/r; around the straight/curve join the actuator
// eases over the transition instead of snapping between steering angles.
function command(
  motor: Motor,
  track: Motion,
  t: number,
  distance: number,
  yaw: number,
  left: number,
  right: number,
) {
  if (motor.time === t) return
  const { input, travel } = motor
  const dt = 0.22
  const [d0, a0] = travel(t - dt, track(t - dt))
  const [d1, a1] = travel(t + dt, track(t + dt))
  const [, a2] = travel(t + 1.12, track(t + 1.12))
  const ds = d1 - d0
  // Wrapped differences also handle a custom motion with no lap counter.
  const wrap = (a: number) => a - tau * Math.round(a / tau)
  const steering = Math.abs(ds) > 1e-6 ? wrap(a1 - a0) / ds : 0
  const deceleration = (2 * distance - d1 - d0) / (dt * dt)
  const warning = wrap(a2 - yaw) + 0.3 * wrap(a1 - a0)
  const pulse = clamp(0.5 + 2.7 * Math.sin(t * tau * 1.29 + motor.clock))
  // Swivelling and skid-steered chassis use the same two channels.
  // A positive first component is the half-track at the kingpins.
  // Otherwise encode the two passive roller angles, with no swivel.
  if (motor.tracked) {
    input[0] = -(((left / idlerRadius) % tau) + tau)
    input[1] = (right / idlerRadius) % tau
  } else {
    input[0] = motor.trackOffset
    input[1] = steering
  }
  input[2] = Math.sign(warning) * clamp(Math.abs(warning) * 16) * pulse
  // Loaded sleds brake in either direction. Hold the lamps during a
  // service dwell, releasing as soon as the axle begins to roll again.
  const brake = clamp((Math.sign(ds) * deceleration - 0.14) / 1.75)
  input[3] = Math.max(brake, clamp(1 - Math.abs(ds) / 0.092))
  motor.time = t
}

/** Fill the existing wheel/belt phases and optionally a compact per-rig
 * steering, roller and lamp command. Parked instances always write zeros. */
export function writeDrive(
  track: Motion,
  seconds: number,
  pose: Pose,
  out: Float32Array,
  offset: number,
  demand?: Float32Array,
) {
  const motor = motors.get(track)
  if (!motor) {
    out.fill(0, offset, offset + 4)
    demand?.fill(0, offset, offset + 4)
    return
  }
  const { role, travel, trackOffset: x } = motor
  const { wheel, axles } = frames[role]
  const [distance, turn] = travel(seconds, pose)
  const left = distance + x * turn,
    right = distance - x * turn
  const belt = 2 * (axles.at(-1)! - axles[0]) + tau * wheel
  // Reduce in double precision, preserving subpixel movement after a long flight.
  out[offset] = (left / wheel) % tau
  out[offset + 1] = (right / wheel) % tau
  out[offset + 2] = left % belt
  out[offset + 3] = right % belt
  if (demand) {
    command(motor, track, seconds, distance, turn, left, right)
    demand.set(motor.input, offset)
    if (!motor.lot) {
      const [x, , z] = track(0)
      motor.lot = lotOf(x, z, axles.length + role.length, hauls.includes(role))
    }
    // The brake command needs 0 to 1. Whole steps of two above it are free.
    demand[offset + 3] += 2 * motor.lot
  }
}
