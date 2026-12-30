import type { Stand } from '../berths/operations'
import { span, track, displacement } from '../berths/carriage'
import { clamp } from '../simulation/frames'

// Distances from the lane axis to the moving seams. Guide rails remain
// fixed on the north and south sills. All positions are in site metres.
export function opening(bay: Stand, open: number, rate: number) {
  if (open <= 0 || open > 1 || rate < 0.00001) return
  const c = bay.capital
  const width = c ? span(c) : 33
  const edge = c ? displacement(c, 0, open) - 0.5 * width : 67.5 * open
  const last = c ? c.leaves - 1 : 1
  const spacing = width * (1 - open)
  const outside = edge + last * spacing + width
  const sill = c ? track(c, 0) + 4.38 : 104.23
  const step = c ? 16 : 7
  const end = c ? c.v + 11 : 65.1
  const speed = (c ? c.u + 16 : 67.5) * rate
  const energy = Math.sqrt(clamp(speed / (c ? 19 : 6)))
  return { edge, spacing, last, outside, sill, step, end, energy, speed, scale: c ? 4.15 : 1 }
}
