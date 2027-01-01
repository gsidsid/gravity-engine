/** Metres in the Kestrel frame. The four equal lift jets have no net
 * moment. The main drive bells remain the aft support in a tail landing. */
export const landingGeometry = {
  deployed: 4.1,
  stowed: 2.65,
  feet: [
    [6.15, -4.1, 2.35],
    [6.15, -4.1, -2.35],
    [-5.1, -4.1, 4.55],
    [-5.1, -4.1, -4.55],
  ],
  motors: [
    [3.2, -2.65, 1.03],
    [3.2, -2.65, -1.03],
    [-3.2, -2.65, 1.03],
    [-3.2, -2.65, -1.03],
  ],
  padHalf: [0.69, 0.38],
} as const

/** Relative increments on the fore and right ends of the ventral grid. */
export type LiftBalance = readonly [number, number, number?]

/** The first two terms describe pitch and roll. A third, diagonal
 * component is needed once an individual motor is lost. This expansion
 * exactly reconstructs the four outlet levels from their mean. */
export function liftBalance(levels?: readonly number[], balance?: LiftBalance): LiftBalance | undefined {
  if (!levels) return balance
  const [a, b, c, d] = levels
  const sum = a+b+c+d
  return sum > 0 ? [(a+b-c-d)/sum, (a-b+c-d)/sum, (a-b-c+d)/sum] : undefined
}

/** Scale the collective at one motor. A midpoint (x or z = 0) gives the
 * mean of the pair. At saturation roundoff can leave a tiny negative. */
export function liftFactor(at: readonly number[], balance?: LiftBalance) {
  if (!balance) return 1
  const x = Math.sign(at[0]), z = Math.sign(at[2])
  return Math.max(0, 1 + (x*balance[0] + z*balance[1] + x*z*(balance[2] ?? 0)))
}

// In the local linkage plane positive x points towards the nearer end
// of the ship. The main trailing link and the levelling tie are parallel.
export const pin = {
  x: -0.53,
  y: -2.11,
  toe: 0.41,
  trunnion: 1.81,
  lug: 0.575,
  tie: 0.322,
  lead: 0.147,
}
/** Interchangeable wheel cassettes. All dimensions in metres.
 * Pitch and track are distances from the pivot to an outer wheel.
 * Tire width, rim and brake footprint scale with the rolling radius. */
export type WheelProfile = Readonly<{
  axles: 2 | 3
  radius: number
  pitch: number
  track: number
}>
export const wheels: WheelProfile = { axles: 3, radius: 0.15, pitch: 0.492, track: 0.247 }

export function wheelLayout({ axles, radius, pitch, track }: WheelProfile) {
  const size = radius / wheels.radius
  const axleHeight = radius - pin.toe
  // Check the folded ram, fixed axle carrier, shutter, tie pin and the
  // existing contact envelope before building either level of detail.
  if (
    ![radius, pitch, track].every(Number.isFinite) || (axles !== 2 && axles !== 3) ||
    radius <= 0.1 || axleHeight + radius > -0.1 ||
    track - 0.086 * size <= 0.15 || track + 0.099 * size > landingGeometry.padHalf[1] ||
    pitch <= pin.tie || pitch + radius > landingGeometry.padHalf[0] ||
    Math.hypot(pitch - pin.tie, axleHeight + pin.lead) <= radius + 0.041
  ) throw new RangeError('Wheel cassette falls outside the landing bay clearance')
  return { axleHeight, size, centers: axles === 3 ? [-pitch, 0, pitch] : [-pitch, pitch] }
}
export const shutter = { y: -2.596, hinge: 0.532, span: 0.525, half: 0.033 }
const drop = landingGeometry.deployed + pin.y - pin.toe
export const armLength = Math.hypot(drop, pin.x)
const travel = Math.atan2(drop, -pin.x)

export function fraction(value: number) {
  return Number.isFinite(value) ? Math.max(0, Math.min(value, 1)) : 0
}
function ease(value: number) {
  const q = fraction(value)
  return q * q * (3 - 2 * q)
}

/** Absolute extension drives every joint, including on reverse and restore.
 * The doors unlock and clear the swept volume before the uplock releases. */
export function linkage(extension: number, compression = 0) {
  const stroke = fraction(extension)
  const door = 2.72 * ease(stroke / 0.2)
  // Move the trailing link about its actual pivot. Shortening its
  // vertical projection swings the wheel centre towards the end of
  // the hull. The parallel tie holds all three axles level.
  const arm = stroke === 1 && compression > 0
    ? Math.asin((drop - Math.min(.24, compression)) / armLength)
    : travel * ease((stroke - 0.2) / 0.8)
  const dx = armLength * Math.cos(arm)
  const dy = -armLength * Math.sin(arm)
  const lugX = pin.x + pin.lug * dx
  const lugY = pin.y + pin.lug * dy
  const ram = Math.atan2(pin.y - lugY, pin.trunnion - lugX)
  return { door, arm, ram, lugX, lugY, ankleX: pin.x + dx, ankleY: pin.y + dy }
}

export function bellySupport(extension: number) {
  const { door, ankleY } = linkage(extension)
  return Math.max(
    landingGeometry.stowed,
    pin.toe - ankleY,
    -shutter.y + shutter.span * Math.sin(door) + shutter.half * Math.abs(Math.cos(door)),
  )
}
