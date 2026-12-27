import type { Trip } from './survey'
import { cycle } from '../signals/cycle'
import type { Eye } from '../../metropolis/intercity'

export const parts = [
  'liner',
  'anorak',
  'signal',
  'cape',
  'mask',
  'cap',
  'cowl',
  'case',
  'tote',
  'upper',
  'cuff',
  'reader',
  'trouser',
  'calf',
  'boot',
] as const
export type Part = (typeof parts)[number]
export type Pose = {
  x: number
  y: number
  z: number
  heading: number
  stride: number
  amount: number
  arc: number
  pivot: number
  range: number
}
export const origin = (): Pose => ({
  x: 0,
  y: 0,
  z: 0,
  heading: 0,
  stride: 0,
  amount: 0,
  arc: 0,
  pivot: 0,
  range: 0,
})
const tau = 2 * Math.PI
const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
const end = (q: number, n: number) =>
  q < 1 ? 0.5 * q * q : q > n ? n - 0.5 * (n + 1 - q) ** 2 : q - 0.5

// A step is a transfer of weight between planted feet. Both shoes are
// at rest at each end. During a stop the person turns toward the side
// of the walk, looks at the street, then turns the other way to leave.
export function locate(t: Trip, time: number, eye: Eye, out: Pose) {
  const { length, pause, step, phase, turn } = t
  let u = 0,
    heading = Math.atan2(t.dx, t.dz),
    stride = 0
  out.pivot = out.arc = 0
  if (length) {
    const seconds = (length / t.speed) * (1 + 1 / step)
    const crossing = t.signal !== undefined
    const lap = crossing ? 2 * cycle : 2 * seconds + pause * 2.6
    const position = crossing ? (time + t.signal!) / lap : time / lap + phase
    const clock = (position - Math.floor(position)) * lap
    const reversal = crossing ? cycle : seconds + pause
    const back = clock >= reversal
    const elapsed = back ? clock - reversal : clock
    stride = Math.min(step + 1, (elapsed * (step + 1)) / seconds)
    const at = (length * end(stride, step)) / step
    u = back ? length - at : at
    const rest = elapsed - seconds
    const waiting = crossing ? cycle - seconds : back ? 1.6 * pause : pause
    const leaving = rest >= waiting - 1.35
    const a = leaving ? (rest - waiting + 1.35) / 1.35 : rest / 1.131
    const angle = leaving ? 0.437 + 0.563 * smooth(a) : 0.437 * smooth(a)
    if (a > 0 && a < 1) {
      out.arc = turn * (back ? -1 : 1) * Math.PI * (leaving ? 0.563 : 0.437)
      out.pivot = a
    }
    heading += turn * Math.PI * (back ? 1 - angle : angle)
  }
  out.x = t.x + t.dx * u
  out.z = t.z + t.dz * u
  out.y = t.y
  out.heading = heading
  out.stride = stride
  out.amount = Math.min(1, stride, step + 1 - stride)
  out.range = (out.x - eye.x) ** 2 + (out.y + 0.95 - eye.y) ** 2 + (out.z - eye.z) ** 2
}

export type Submit = (
  part: Part,
  x: number,
  y: number,
  z: number,
  yaw: number,
  pitch: number,
  sx: number,
  sy: number,
  sz: number,
) => void

const thigh = 0.436,
  shin = 0.424,
  sole = 0.11
const clothes: Part[] = ['liner', 'anorak', 'signal', 'cape']
const head: Part[] = ['mask', 'cap', 'cowl', 'cap']
const feet = [-1, 1]

// All segment axes point down from their joint in the rest drawing.
// A positive pitch rotates the lower endpoint forward. A common stature
// scale preserves the arc lengths; coat width can change separately.
export function pose(trip: Trip, p: Pose, time: number, put: Submit) {
  const { stride, amount, heading } = p
  const { scale, width, phase, style } = trip
  const c = Math.cos(heading),
    s = Math.sin(heading)
  const emit = (part: Part, x: number, y: number, z: number, pitch = 0, yaw = 0, w = 1) => {
    put(
      part,
      p.x + scale * (x * c + z * s),
      p.y + scale * y,
      p.z + scale * (z * c - x * s),
      heading + yaw,
      pitch,
      scale * w,
      scale,
      scale,
    )
  }
  const clock = time * (0.861 + 0.253 * phase) + phase * 57.4
  const idle = 1 - amount,
    sway = Math.sin(clock * 0.817)
  const shift = Math.sin(Math.PI * stride)
  const seated = trip.purpose === 'bench'
  const talking = trip.purpose === 'talk'
  const trading = trip.purpose === 'shop'
  // Pauses come in conversational phrases. The palms turn up on one
  // side, relax and fall before the next gesture.
  const gesture =
    idle * smooth((Math.sin(clock * 0.791) - 0.027) * 1.48) * (0.84 + 0.16 * Math.sin(clock * 2.38))
  const hip = seated
    ? 0.493 / scale + 0.11
    : 0.881 + 0.022 * amount * (1 - Math.cos(tau * stride)) + 0.004 * idle * sway
  const centre = -amount * 0.019 * shift + idle * 0.014 * sway
  const pitch =
    (seated ? 0.106 + gesture * 0.071 : trading ? 0.048 : 0) +
    0.047 * amount +
    0.014 * Math.cos(clock * 0.86)
  const swing = Math.cos(Math.PI * stride) * amount
  const shoulderYaw = 0.129 * swing + idle * 0.042 * Math.sin(0.612 * clock)
  const lean = 0.067 * amount + 0.013 * sway
  const jacket = clothes[style]
  const breathing = 0.0038 * Math.cos(clock * 2.02)
  const turn = Math.sin(shoulderYaw)
  const shoulder = 0.541 + breathing
  const reading = !trip.length && trip.pack
  emit(jacket, centre, hip + breathing, 0, -pitch, shoulderYaw, width)
  if (trip.pack && !reading) emit('case', centre, hip + breathing, 0, -pitch, shoulderYaw, width)
  const look = reading
    ? 0.234
    : talking
      ? -0.11 + 0.227 * sway
      : (idle * 0.336 + 0.089) * (Math.sin(clock * 0.677) + 0.47 * Math.sin(clock * 0.374))
  const nod = reading
    ? -0.275
    : trading
      ? -0.15 + 0.087 * sway
      : talking
        ? -0.028 + 0.07 * gesture * Math.sin(3.01 * clock)
        : -0.036 + 0.039 * Math.sin(0.94 * clock)
  emit(
    head[style],
    centre,
    hip + shoulder + 0.089,
    0.013 + lean + (seated ? 0.057 : 0),
    nod,
    look + shoulderYaw,
  )
  const k = Math.floor(stride),
    f = stride - k
  const footFall = trip.length / (trip.step * scale)
  const travel = end(stride, trip.step)
  for (const side of feet) {
    const moving = (k % 2 === 0 ? 1 : -1) === side
    const left = Math.max(0, k - 1),
      right = Math.min(k + 1, trip.step)
    const planted = moving ? left + (right - left) * smooth(f) : Math.min(k, trip.step)
    const lift = moving ? Math.sin(Math.PI * f) ** 2 : 0
    const step = (planted - travel) * footFall
    // During a pivot the stance foot holds its world bearing. Transfer
    // the turn in two small steps, leading with the outward foot.
    const toe = p.arc * side > 0 ? 0 : 1
    const pivot = p.pivot * 2
    const half = pivot >= 1 ? 1 : 0
    const q = Math.max(0, Math.min(1, (pivot - half) * 2 - toe))
    const angle = p.arc * ((half + smooth(q)) * 0.5 - smooth(p.pivot))
    const soleY = lift * (0.123 + phase * 0.019) + 0.058 * Math.sin(Math.PI * q) ** 2
    const X = side * 0.106 * Math.cos(angle)
    const ankleZ = seated
      ? 0.5 + side * 0.038
      : step + (trip.length ? 0 : 0.052 * side) - side * 0.106 * Math.sin(angle)
    const bootPitch = lift * (f - 0.553) * 1.038
    // Pivot at the ankle. Lift includes enough clearance for the front
    // of the shoe during the toe-down part of the swing.
    const ankleY = soleY + sole
    emit('boot', X, ankleY, ankleZ, bootPitch, side * 0.058 + angle)
    const dy = hip - ankleY
    const reach = Math.hypot(dy, ankleZ)
    const flex = Math.acos(
      Math.min(1, (reach * reach + thigh * thigh - shin * shin) / (2 * reach * thigh)),
    )
    const thighPitch = Math.atan2(ankleZ, dy) + flex
    const kneeY = hip - thigh * Math.cos(thighPitch)
    const kneeZ = thigh * Math.sin(thighPitch)
    emit('trouser', X, hip, 0, thighPitch)
    emit('calf', X, kneeY, kneeZ, Math.atan2(ankleZ - kneeZ, kneeY - ankleY))

    const hand = reading && side === 1
    const carrying = trip.tote && side === -1
    const reachFor = side === 1 && trading && !hand
    const talk = side === (phase < 0.5 ? -1 : 1) && talking
    const x = centre + side * (0.218 * width + (carrying ? 0.059 : 0.022))
    const z = shoulder * pitch - 0.218 * side * turn
    const liftArm = hand
      ? 0.186
      : seated
        ? 0.31 + 0.09 * gesture
        : carrying
          ? -0.037 + 0.146 * side * swing
          : reachFor
            ? 0.256 + 0.24 * gesture
            : talk
              ? 0.044 + 0.27 * gesture
              : -0.092 + side * 0.348 * swing + idle * 0.054 * Math.sin(clock * 0.776 + side)
    const elbowY = hip + shoulder - 0.304 * Math.cos(liftArm)
    const elbowZ = z + 0.304 * Math.sin(liftArm)
    emit('upper', x, hip + shoulder, z, liftArm)
    const flexArm = hand
      ? 1.947 + 0.044 * sway
      : seated
        ? 1.077 + 0.09 * gesture
        : carrying
          ? 0.118 + 0.08 * side * swing
          : reachFor
            ? 1.017 + 0.56 * gesture
            : talk
              ? 0.581 + 1.112 * gesture
              : liftArm + 0.327 + 0.082 * amount
    emit(hand ? 'reader' : 'cuff', x, elbowY, elbowZ, flexArm)
    if (carrying)
      emit(
        'tote',
        x,
        elbowY - 0.34 * Math.cos(flexArm),
        elbowZ + 0.34 * Math.sin(flexArm),
        swing * 0.121,
      )
  }
}
