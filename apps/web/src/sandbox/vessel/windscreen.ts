import type { Mark } from '../simulation/schema.ts'
import { clamp, defaultHull, mix, pressureBody, ramp, resolveHull, type HullShape } from './shape.ts'

// Longitudinal and angular limits shared by the outer panelling and the
// pilot's view. A dent in the roof, jamb, frame or rubber stays outside.
export const markLimit = 8
export const windscreen = (a: number) => 9.866 - 0.027 * ramp(0, 0.62, a) - 4.482 * ramp(0.594, 1.184, a)
export const brow = (a: number) => 10.872 - 1.763 * Math.sin(a) ** 2
export const mullion = (a: number) => mix(.338, .282, a / 1.217)
export const windowCuts = [0, .03, .537, .571, .827, 1.006, 1.161, 1.217] as const
export const jamb = [.045, .041, .953] as const

const stock = pressureBody(defaultHull)
const refits = new WeakMap<HullShape, typeof stock>()
function loft(shape?: HullShape) {
  if (!shape) return stock
  let get = refits.get(shape)
  if (!get) refits.set(shape, get = pressureBody(resolveHull(shape)))
  return get
}

/** Invert the pressure loft at a contact. The collision shell is made of
 * straight chords. Allow its shallow inset and the 34 mm glass recess.
 * Each pilot pane has its own top-left UV origin, mirrored on the left.
 * The forward windscreen rises towards the tail. */
export function glassContact(hit: Mark, shape?: HullShape) {
  const [x, y, z] = hit.at_m
  if (x < windscreen(windowCuts[6]) || x > brow(0) || !(hit.size_m > 0)) return
  const { center, width, height, curvature } = loft(shape)(x)
  const up = 2 * (y - center) / height, out = 2 * Math.abs(z) / width
  const a = Math.atan2(out, up)
  const [, inner, front, shoulder, , , outer] = windowCuts
  if (a < inner || a > outer || (a > front && a < shoulder)) return
  const u = (x - windscreen(a)) / (brow(a) - windscreen(a))
  const rib = mullion(a)
  if (u < jamb[0] || u > jamb[2] || (u >= rib && u <= rib + jamb[1])) return
  const radius = (up ** curvature + out ** curvature) ** (1 / curvature)
  if (!(Math.abs(1 - 1 / radius) * Math.hypot(y - center, z) < .16)) return
  const side = Math.sign(z)
  if (hit.way[1] * Math.cos(a) + side * hit.way[2] * Math.sin(a) > .4) return
  const span = (u - jamb[0]) / (jamb[2] - jamb[0])
  const size = .024 + .098 * clamp(.26 * hit.size_m + (hit.speed_m_s ?? 8) / 62)
  return a <= front
    ? { x: .5 + side * .5 * (a - inner) / (front - inner), y: span, pane: 0, size }
    : { x: 1 - span, y: (a - shoulder) / (outer - shoulder), pane: side, size }
}
