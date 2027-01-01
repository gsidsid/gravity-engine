import { clamp } from '../simulation/frames.ts'
import type { Triple } from '../simulation/schema.ts'
import { landingGeometry } from '../undercarriage/layout.ts'

// Four outlets at (+/-fore, height, +/-right) in the Kestrel body frame.
// A positive fore or right share adds thrust on that side and takes the
// same amount from the other side. The vanes stay parallel. Thus total
// force, impulse and fuel cost are unchanged by redistribution.
const [fore, height, right] = landingGeometry.motors[0]
export type Balance = [number, number]
export type LiftMoment = { balance: Balance, torque: Triple }

/** Limit the common vane command to what the lift engines can trim
 * about the mass centre. At full collective no differential remains. */
export function trimVanes(vanes: Balance, upward: number, rated: number) {
  const [a, b] = vanes
  const bias = Math.abs(height * a / fore) + Math.abs(height * b / right)
  // The most loaded motor carries (1 + bias * k) times the mean,
  // whose magnitude also falls as the slope k is reduced. The chord
  // from k=0 to k=1 bounds this convex product from above. It preserves
  // useful steering even when the original request uses the whole rating.
  const peak = (1 + bias) * Math.hypot(1, a, b)
  return peak > 1 ? clamp((rated / upward - 1) / (peak - 1)) : 1
}

/** Convert a requested roll and pitch moment (N m) into four throttle
 * settings. Each motor is bounded by zero and one quarter of rated
 * thrust, including the horizontal component. */
export function balanceLift(upward: number, rated: number, [a,b]: Balance,
  roll: number, pitch: number): LiftMoment | undefined {
  if (!(upward > 0 && rated > 0)) return
  const headroom = clamp(rated / (upward * Math.hypot(1,a,b)) - 1)
  // Counter the common thrust line's displacement below the centre of
  // mass before asking the same motors for a restoring moment.
  const x = height * a / fore, z = height * b / right
  const dx = pitch / (fore * upward), dz = -roll / (right * upward)
  // Both diagonal pairs must fit. Reduce the requested correction by the
  // same factor on each axis, preserving its direction during saturation.
  const room = (bias: number, move: number) =>
    move === 0 ? 1 : (headroom - Math.sign(move) * bias) / Math.abs(move)
  const share = clamp(Math.min(room(x + z, dx + dz), room(x - z, dx - dz)))
  const f = x + share * dx, r = z + share * dz
  // Sum r cross F in body axes. A canted engine pair can also yaw the
  // ship, even though the controller is only trying to level the wings.
  return {
    balance: [f,r],
    torque: [
      upward * (height * b - right * r),
      upward * (right * r * a - fore * f * b),
      upward * (fore * f - height * a),
    ],
  }
}
