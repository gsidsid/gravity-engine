import { reach } from '../../view/detail.ts'

// Zero is reserved for an absent ward. The one-piece quarter replaces
// paving only. The occupied floors below it still have their own view.
export const street = { pieces: 1, quarter: 2, skyline: 3 } as const

const phase = (i: number) => (Math.imul(i, 0x9e3779b1) >>> 0) / 4294967296

/** The survey already carries the footprint, resident skyline, roof and
 * windows. Once a six metre bay falls below two detail pixels, keep that
 * survey through any changes in ship speed. Stagger neighbouring wards
 * and give a retreating camera a small margin. The entire wall approach
 * stays inside the inner boundary, even on a phone. */
export function skylineLens() {
  const start = Math.max(1640, Math.min(7300, reach(6)))
  return {
    far: Math.min(7300, 1.25 * start),
    range(i: number, previous: number) {
      const hold = previous && previous !== street.skyline ? .07 : 0
      return Math.min(7300, start * (1 + .18 * phase(i) + hold))
    }
  }
}

/** The single quarter keeps the crossing, kerbs and painted bands. The
 * remaining difference is mostly the three metre division of each verge.
 * Never replace the close court, its lit approaches or threshold joints. */
export function pavementLens() {
  const verge = reach(3, 1.5)
  return (i: number, previous: number, distance: number) => {
    if (distance <= 965) return street.pieces
    if (distance > 2940) return street.quarter
    return distance > verge * (1 + .18 * phase(i) + (previous >= street.quarter ? 0 : .08))
      ? street.quarter : street.pieces
  }
}
