import { reach } from '../../view/detail.ts'

// Zero is reserved for an absent ward. An address can still need its own
// façade after the street beneath it has settled into the permanent base.
export const street = { pieces: 1, quarter: 2, base: 3, skyline: 4 } as const

/** The single quarter keeps the crossing, kerbs and painted bands. The
 * remaining difference is mostly the three metre division of each verge.
 * The flat base also loses the twelve metre road, so keep it further out.
 * The old 965 m paving and 2940 m quarter boundaries still protect every
 * close court, joint, railing, lobby and underslung crossing. */
export function pavementLens() {
  const verge = reach(3, 1.5), road = reach(12)
  return (i: number, previous: number, distance: number, height: number, exposed: boolean) => {
    if (distance <= 965) return street.pieces
    const phase = 1 + .18 * ((Math.imul(i, 0x9e3779b1) >>> 0) / 4294967296)
    if (distance > 2940) {
      const settled = previous >= street.base
      if (!exposed && height >= (settled ? 0 : 32) && distance > road * (phase + (settled ? 0 : .08)))
        return street.base
      return street.quarter
    }
    return distance > verge * (phase + (previous >= street.quarter ? 0 : .08))
      ? street.quarter : street.pieces
  }
}
