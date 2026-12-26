import type { Tick, Triple } from '../simulation/schema.ts'
import type { relativeFrame } from '../simulation/neighborhood.ts'
import { add, align, body, clamp, cross, deg, dot, mag, scale, sub } from '../simulation/frames.ts'

// All three angles refer to the selected chart. Heading increases clockwise
// from north, pitch above the local plane, bank toward the right wing.
// Matrices are in east, up, south order, matching relativeFrame.project.
export type Attitude = { heading: number; pitch: number; bank: number }
type Axes = { nose: Triple; right: Triple; roof: Triple }
type Basis = ReturnType<ReturnType<typeof relativeFrame>['basis']>
const rad = Math.PI / 180
export function axesFor({ heading, pitch, bank }: Attitude): Axes {
  const h = heading * rad,
    p = pitch * rad,
    r = bank * rad
  const nose: Triple = [Math.sin(h) * Math.cos(p), Math.sin(p), -Math.cos(h) * Math.cos(p)]
  const lateral: Triple = [Math.cos(h), 0, Math.sin(h)]
  const roof = cross(lateral, nose)
  const right = sub(scale(lateral, Math.cos(r)), scale(roof, Math.sin(r)))
  return { nose, right, roof: cross(right, nose) }
}

export function anglesFor(axes: Pick<Axes, 'nose' | 'right'>): Attitude {
  const { nose, right } = axes
  const flat = Math.hypot(nose[0], nose[2])
  // At the pole heading has no unique value. Use north and report the
  // remaining rotation as twist. No epsilon rotation enters the controller.
  const heading = flat < 1e-6 ? 0 : (360 + deg(Math.atan2(nose[0], -nose[2]))) % 360
  const pitch = deg(Math.atan2(nose[1], flat))
  const ref = axesFor({ heading, pitch, bank: 0 })
  return { heading, pitch, bank: deg(Math.atan2(-dot(ref.roof, right), dot(ref.right, right))) }
}
export function shipAxes(t: Tick, basis: Basis): Axes {
  const b = body(t.pose)
  return { nose: basis.project(b.nose), right: basis.project(b.right), roof: basis.project(b.roof) }
}
export const attitudeError = (a: Axes, b: Axes) =>
  deg(
    Math.acos(
      clamp((dot(a.nose, b.nose) + dot(a.roof, b.roof) + dot(a.right, b.right) - 1) * 0.5, -1, 1),
    ),
  )

export function poseError(t: Tick, basis: Basis, goal?: Attitude) {
  return goal ? attitudeError(shipAxes(t, basis), axesFor(goal)) : 0
}

export function turnTo(t: Tick, basis: Basis, target: Attitude, direction: Triple, timeLeft: number) {
  const goal = axesFor(target)
  const here = shipAxes(t, basis)
  const roll = Math.atan2(dot(here.right, goal.roof), dot(here.right, goal.right))
  const error = Math.acos(clamp(dot(goal.nose, here.nose), -1, 1))
  const facing = sub(
    add(scale(basis.east, goal.nose[0]), scale(basis.up, goal.nose[1])),
    scale(basis.north, goal.nose[2]),
  )
  // There is only one primary nozzle. Finish the translation first and
  // spend the angular stopping distance on slewing toward the chosen pose.
  // If a turn steals the required braking burn the trial reports a miss.
  const authority = t.hardware?.rcs_fraction ?? 1
  const response = Math.max(0.05, Math.sqrt(clamp(authority)))
  const finishing = timeLeft <= 0.65 + (1.55 * Math.sqrt(error)) / response + 0.53 * error
  const cue = finishing ? facing : direction
  const axes = align(t.pose, cue, authority)
  const rate =
    Math.sign(roll) *
    Math.min(0.92, Math.sqrt(Math.abs(roll) * 2.5) * response, Math.abs(roll) * 3.9 * response)
  const command =
    Math.abs(roll) < 0.00038 || mag(sub(here.nose, goal.nose)) > 1.15
      ? 0
      : clamp((5.3 * (rate - t.pose.omega_rad_s[0])) / response, -1, 1)
  return { finishing, direction: cue, axes: [command, axes[1], axes[2]] as Triple }
}
