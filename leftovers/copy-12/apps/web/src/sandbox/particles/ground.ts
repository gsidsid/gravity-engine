import type { Triple } from './airflow'

/** What covers the ground at one place, and how it answers to moving air. */
export type Ground = {
  /** Share of a loose bed, 0 for clean rock to 1 for deep dust. */
  dust: number
  /** Wind just above it that starts to carry it off. */
  lifts_m_s: number
  /** Colour in sunlight, linear. */
  tone: Triple
  /** How dense its clouds are, and how long they hang, 1 for desert dust. */
  thick: number
  hangs: number
  grain_m: number
  wet: boolean
}

const snow: Ground = { dust: 1, lifts_m_s: 7, tone: [0.84, 0.88, 0.93], thick: 0.75, hangs: 0.85, grain_m: 0.007, wet: false }
/** Wash this fast tears the surface of water. Foam ends about there, and spray
 * leaves from its edge: `airflow.scours(jet, tears_m_s)`. */
export const tears_m_s = 20
export const water: Ground = { dust: 0.85, lifts_m_s: 9, tone: [0.66, 0.71, 0.74], thick: 0.34, hangs: 0.6, grain_m: 0.018, wet: true }
const beds: Record<string, Ground> = {
  dune: { dust: 1, lifts_m_s: 7, tone: [0.58, 0.44, 0.3], thick: 1, hangs: 1, grain_m: 0.009, wet: false },
  badlands: { dust: 1, lifts_m_s: 7.5, tone: [0.5, 0.33, 0.23], thick: 1, hangs: 1.1, grain_m: 0.012, wet: false },
  range: { dust: 0.95, lifts_m_s: 8, tone: [0.5, 0.39, 0.28], thick: 0.95, hangs: 1, grain_m: 0.011, wet: false },
  alpine: { dust: 0.42, lifts_m_s: 11, tone: [0.27, 0.225, 0.17], thick: 0.7, hangs: 0.8, grain_m: 0.013, wet: false },
  meadow: { dust: 0.36, lifts_m_s: 12, tone: [0.25, 0.2, 0.13], thick: 0.65, hangs: 0.75, grain_m: 0.011, wet: false },
  marsh: { dust: 0.22, lifts_m_s: 13, tone: [0.2, 0.17, 0.12], thick: 0.5, hangs: 0.6, grain_m: 0.014, wet: true },
  ice: snow,
}

// Runway, taxiways and pads, as in port/weathering. Kept clean, so only what
// has blown in since then is loose.
export function paved(east: number, south: number) {
  const x = Math.abs(east), z = Math.abs(south)
  return (x < 40 && z < 780) || Math.hypot(x, z) < 45 || (x < 135 && Math.min(Math.abs(z - 218), Math.abs(z - 105), z) < 11) ||
    (Math.abs(x - 95) < 11 && z < 1048) || (Math.abs(z - 927) < 15 && x < 135)
}

/** `sea` is true over open water, `deep` the settled snow in metres. */
export function lay(theme: string, { sea = false, deck = false, deep = 0, wet = 0 }): Ground {
  if (sea) return water
  const bed = deep > 0.02 ? snow : (beds[theme] ?? beds.range)
  const clean = deck ? 0.6 : 1
  // Rain binds dust. Snow stays loose.
  const bound = bed === snow ? 1 : 1 - 0.85 * wet
  if (clean === 1 && bound === 1) return bed
  return { ...bed, dust: bed.dust * clean * bound, thick: bed.thick * (deck ? 0.75 : 1), wet: bed.wet || wet > 0.5 }
}
