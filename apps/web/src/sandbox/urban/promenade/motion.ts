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
  'mantle',
  'sweep',
  'knot',
  'linen',
  'wrist',
  'oilskin',
  'gauntlet',
  'slack',
  'gaiter',
  'flask',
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
  roll?: number,
) => void

const thigh = 0.436,
  shin = 0.424,
  sole = 0.11
const clothes: Part[] = ['liner', 'anorak', 'signal', 'cape', 'mantle']
const head: Part[] = ['mask', 'sweep', 'cap', 'knot', 'cowl', 'knot', 'sweep', 'cap']
const sleeves: Part[] = ['upper', 'linen', 'oilskin']
const cuffs: Part[] = ['cuff', 'wrist', 'gauntlet']
const feet = [-1, 1]

// All segment axes point down from their joint in the rest drawing.
// A positive pitch rotates the lower endpoint forward. A common stature
// scale preserves the arc lengths; coat width can change separately.
export function pose(trip: Trip, p: Pose, time: number, put: Submit) {
  const { stride, amount, heading } = p
  const { scale, width, phase, style } = trip
  const c = Math.cos(heading),
    s = Math.sin(heading)
  const emit = (
    part: Part,
    x: number,
    y: number,
    z: number,
    pitch = 0,
    yaw = 0,
    w = 1,
    h = 1,
    d = 1,
    roll = 0,
  ) => {
    put(
      part,
      p.x + scale * (x * c + z * s),
      p.y + scale * y,
      p.z + scale * (z * c - x * s),
      heading + yaw,
      pitch,
      scale * w,
      scale * h,
      scale * d,
      roll,
    )
  }
  // Every itinerary already carries a stable random phase. Draw the
  // layers and mannerisms independently from it, including after a seek.
  const seed = Math.imul(phase * 4294967296, 0x45d9f3b)
  const traits = seed ^ (seed >>> 16)
  const face = style === 2 && traits & 1 ? 'mask' : head[traits & 7]
  const cloth = (traits >>> 4) & 3
  const pair = style === 2 ? (cloth === 0 ? 2 : 0) : style === 4 ? (cloth === 1 ? 0 : 1) : cloth % 3
  const tailored = style !== 2 && (style === 4 || !!(traits & 128))
  const rise = 0.931 + ((traits >>> 8) & 15) * 0.00863
  const girth = 0.88 + 0.64 * (width - 0.879) + ((traits >>> 14) & 3) * 0.024
  const leg = 1 + 0.259 * (width - 1)
  const stance = 0.106 + ((traits >>> 16) & 3) * 0.003
  const lead = traits & 0x40000 ? 1 : -1
  const energy = ((traits >>> 19) & 15) / 15
  const pace = (trip.speed - 1.283) * 0.035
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
    : 0.926 + amount * (-0.045 + 0.021 * (1 - Math.cos(tau * stride))) + 0.005 * idle * sway
  const centre = -amount * (0.018 + 0.009 * energy) * shift + idle * (0.014 * sway + 0.021 * lead)
  const pitch =
    (seated ? 0.106 + gesture * 0.071 : trading ? 0.048 : 0) +
    (0.021 + pace + 0.052 * energy) * amount +
    0.014 * Math.cos(clock * 0.86)
  const swing = Math.cos(Math.PI * stride) * amount
  const shoulderYaw =
    -(0.069 + 0.066 * energy) * swing + idle * (0.058 * Math.sin(0.612 * clock) + lead * 0.069)
  const lean = 0.019 * amount + 0.009 * sway
  const jacket = clothes[style]
  const breathing = 0.0038 * Math.cos(clock * 2.02)
  const turn = Math.sin(shoulderYaw)
  const shoulder = 0.541 * rise
  const neck = 0.63 * rise
  const shoulderY = hip + breathing + shoulder * Math.cos(pitch)
  const sideFacing = Math.cos(shoulderYaw)
  const reading = !trip.length && trip.pack
  emit(jacket, centre, hip + breathing, 0, -pitch, shoulderYaw, width, rise, girth)
  if (trip.pack && !reading)
    emit('case', centre, hip + breathing, 0, -pitch, shoulderYaw, width, rise, girth)
  const look = reading
    ? 0.137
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
    face,
    centre + neck * Math.sin(pitch) * turn,
    hip + breathing + neck * Math.cos(pitch),
    0.01 + neck * Math.sin(pitch) * sideFacing + lean,
    nod,
    look + shoulderYaw * 0.65 + p.arc * 0.167 * Math.sin(Math.PI * p.pivot),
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
    const soleY = lift * (0.104 + energy * 0.046) + 0.058 * Math.sin(Math.PI * q) ** 2
    const X = side * stance * Math.cos(angle)
    const ankleZ = seated
      ? 0.413 + side * lead * 0.027
      : step +
        (trip.length ? 0 : (0.038 + 0.028 * energy) * lead * side) -
        side * stance * Math.sin(angle)
    const bootPitch = lift * (f - 0.51) * 0.86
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
    emit(tailored ? 'slack' : 'trouser', X, hip, 0, thighPitch, 0, leg, 1, girth)
    emit(
      tailored ? 'gaiter' : 'calf',
      X,
      kneeY,
      kneeZ,
      Math.atan2(ankleZ - kneeZ, kneeY - ankleY),
      0,
      leg,
      1,
      girth,
    )

    const hand = reading && side === 1
    const carrying = trip.tote && side === lead
    const drink = trip.flask && side === lead
    const reachFor = side === 1 && trading && !hand && !carrying && !drink
    const talk = side === (trip.flask ? -lead : lead) && talking
    const hailing = side === lead && trip.purpose === 'queue' && !reading && !carrying
    const relax = side === lead && style !== 2 && !talk && !trading && !trip.pack
    const shoulderGap = 0.202 * width + 0.006
    const x = centre + side * shoulderGap * sideFacing + turn * shoulder * Math.sin(pitch)
    const z = shoulder * Math.sin(pitch) * sideFacing - side * shoulderGap * turn
    const liftArm = hand
      ? 0.19
      : drink
        ? 0.04 + 0.052 * sway
        : seated
          ? 0.247 + 0.074 * gesture
          : carrying
            ? -0.047 + 0.126 * side * swing
            : reachFor
              ? 0.253 + 0.172 * gesture
              : talk
                ? 0.044 + 0.212 * gesture
                : hailing
                  ? 0.031 + 0.178 * gesture
                  : -0.115 +
                    side * (0.204 + energy * 0.219) * swing +
                    idle * 0.054 * Math.sin(clock * 0.776 + side)

    // Abduct from the shoulder and turn the forearm inward independently.
    // The wrist carrying a load stays over that load as the gait reverses.
    const upperRoll =
      side * (carrying ? 0.25 : seated ? 0.153 : hand || drink ? 0.12 : 0.077 + 0.04 * energy)
    const length = 0.304 * Math.cos(upperRoll)
    const elbowY = shoulderY - length * Math.cos(liftArm)
    const elbowZ = z + length * Math.sin(liftArm)
    const elbowX = x + 0.304 * Math.sin(upperRoll)
    const thick = 0.91 + 0.59 * (width - 0.88)
    emit(sleeves[pair], x, shoulderY, z, liftArm, 0, thick, 1, thick, upperRoll)
    const flexArm = hand
      ? 1.94 + 0.036 * sway
      : drink
        ? 1.292 + 0.081 * sway
        : seated
          ? 1.017 + 0.127 * gesture
          : carrying
            ? 0.115 + 0.092 * side * swing
            : reachFor
              ? 1.017 + 0.52 * gesture
              : talk
                ? 0.581 + 1.06 * gesture
                : hailing
                  ? 0.455 + 0.68 * gesture
                  : liftArm +
                    0.273 +
                    0.145 * energy +
                    0.083 * amount +
                    (relax ? 0.778 * idle * gesture : 0)
    const lowerRoll =
      side *
      (carrying
        ? 0.08
        : hand
          ? -0.43
          : drink
            ? -0.351
            : seated
              ? -0.201
              : talk || reachFor
                ? -0.182 * gesture
                : relax
                  ? -0.25 * idle * gesture
                  : 0)
    emit(hand ? 'reader' : cuffs[pair], elbowX, elbowY, elbowZ, flexArm, 0, 1, 1, 1, lowerRoll)
    if (carrying || drink) {
      const reach = 0.34 * Math.cos(lowerRoll)
      emit(
        drink ? 'flask' : 'tote',
        elbowX + 0.34 * Math.sin(lowerRoll),
        elbowY - reach * Math.cos(flexArm),
        elbowZ + reach * Math.sin(flexArm),
        drink ? 0.026 * sway : swing * 0.111,
        0,
        1,
        1,
        1,
        drink ? 0 : side * 0.037 * swing,
      )
    }
  }
}
