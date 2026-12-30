import { reach } from '../../view/detail.ts'

// Zero is reserved for an absent ward. The one-piece quarter replaces
// paving only. The occupied floors below it still have their own view.
export const street = { pieces: 1, quarter: 2, skyline: 3 } as const

/** The single quarter keeps the crossing, kerbs and painted bands. The
 * remaining difference is mostly the three metre division of each verge.
 * Never replace the close court, its lit approaches or threshold joints. */
export function pavementLens() {
  const verge = reach(3, 1.5)
  return (i: number, previous: number, distance: number) => {
    if (distance <= 965) return street.pieces
    if (distance > 2940) return street.quarter
    const phase = 1 + .18 * ((Math.imul(i, 0x9e3779b1) >>> 0) / 4294967296)
    return distance > verge * (phase + (previous >= street.quarter ? 0 : .08))
      ? street.quarter : street.pieces
  }
}
