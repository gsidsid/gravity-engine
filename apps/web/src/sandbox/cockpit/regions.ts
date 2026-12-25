// Fractions of the seated viewport on the actual display aperture.
// The first and second computers occupy adjacent halves of the same texture.
export const glass = { width: 0.21, top: 0.762, height: 0.248 }
export const rail = 0.42

// The host uses these same locations for the interactive hit rectangles.
export const pilotRegions = {
  throttle: { left: 0.175, top: 0.821, width: 0.021, height: 0.123 },
  stick: { left: 0.196, top: 0.816, width: 0.073, height: 0.132 },
  engine: { left: 0.679, top: 0.93, width: 0.05, height: 0.044 },
  assist: { left: 0.731, top: 0.93, width: 0.042, height: 0.044 },
  align: { left: 0.775, top: 0.93, width: 0.047, height: 0.044 },
} as const

export type PilotControls = {
  /** Commanded throttle and actual delivered fraction, both zero to one. */
  throttle: number
  power: number
  assist: boolean
  steering: boolean
  /** Whether the current guidance cue can be selected for alignment. */
  align: boolean
  /** Seat visibility and the normalized zoom into the maneuver plot. */
  seat: number
  panel: number
}
