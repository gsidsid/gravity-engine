import type { Triple } from './airflow'
import { runway } from '../simulation/rollout.ts'
import type { Theme } from '../simulation/worlds.ts'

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
  /** Bodies of dust that a square metre holds before it is swept clean. Endless
   * when left out: snow and water keep their own account. */
  stock?: number
}

const snow: Ground = { dust: 1, lifts_m_s: 7, tone: [0.84, 0.88, 0.93], thick: 0.75, hangs: 0.85, grain_m: 0.007, wet: false }
export const water: Ground = { dust: 0.85, lifts_m_s: 9, tone: [0.66, 0.71, 0.74], thick: 0.34, hangs: 0.6, grain_m: 0.018, wet: true }
const drenched: Ground = { dust: 0.6, lifts_m_s: 9, tone: [0.6, 0.63, 0.65], thick: 0.26, hangs: 0.5, grain_m: 0.01, wet: true }
const puddled: Ground = { ...drenched, dust: 0.75 }
// Roots and leaves hold the soil of green land, so little of it flies.
const beds: Record<string, Ground> = {
  dune: { dust: 1, lifts_m_s: 7, tone: [0.58, 0.44, 0.3], thick: 1, hangs: 1, grain_m: 0.009, wet: false },
  badlands: { dust: 1, lifts_m_s: 7.5, tone: [0.5, 0.33, 0.23], thick: 1, hangs: 1.1, grain_m: 0.012, wet: false },
  range: { dust: 0.95, lifts_m_s: 8, tone: [0.5, 0.39, 0.28], thick: 0.95, hangs: 1, grain_m: 0.011, wet: false },
  alpine: { dust: 0.2, lifts_m_s: 13, tone: [0.23, 0.2, 0.155], thick: 0.4, hangs: 0.8, grain_m: 0.013, wet: false },
  meadow: { dust: 0.12, lifts_m_s: 13, tone: [0.25, 0.23, 0.17], thick: 0.15, hangs: 0.75, grain_m: 0.011, wet: false },
  marsh: { dust: 0.1, lifts_m_s: 13, tone: [0.24, 0.22, 0.17], thick: 0.15, hangs: 0.6, grain_m: 0.014, wet: true },
  ice: snow,
}

// Runway, taxiways and pads, as in port/weathering. Kept clean, so only what
// has blown in since then is loose.
export function paved(east: number, south: number, theme: Theme = 'alpine') {
  const x = Math.abs(east), z = Math.abs(south)
  const {edge,overrun}=runway(theme)
  if (x<=edge && z<=overrun) return 'runway'
  return Math.hypot(x, z) < 45 || (x < 135 && Math.min(Math.abs(z - 218), Math.abs(z - 105), z) < 11) ||
    (Math.abs(x - 95) < 11 && z < 1048) || (Math.abs(z - 927) < 15 && x < 135)
}

/** Loose dry share of the ground, 0 to 1, and the colour of its dust. */
export type Soil = { bare: number, tone: Triple }
/** Between held soil and open desert, for worlds that say what their soil is. */
function bare({ bare: k, tone }: Soil): Ground {
  const { meadow: held, dune: open } = beds
  const to = (a: number, b: number) => a + (b - a) * k
  const shade = (i: 0 | 1 | 2) => to(held.tone[i], Math.min(0.9, 1.65 * tone[i]))
  return {
    dust: to(held.dust, open.dust), lifts_m_s: to(held.lifts_m_s, open.lifts_m_s),
    tone: [shade(0), shade(1), shade(2)],
    thick: to(held.thick, open.thick), hangs: to(held.hangs, open.hangs), grain_m: open.grain_m, wet: false,
  }
}

/** What the wind has left on tarmac. No roots hold it, so it flies as easily as
 * sand and has the colour of the soil. Fine dust travels, so land that is half
 * bare dusts a port nearly as much as a desert does. */
function settled({ bare: k, tone }: Soil): Ground {
  const { dune: open } = beds, much = 1 - (1 - k) ** 2, all = bare({ bare: much, tone })
  const shade = (i: 0 | 1 | 2) => Math.min(0.9, 1.65 * tone[i])
  return { ...all, lifts_m_s: open.lifts_m_s, hangs: open.hangs, tone: [shade(0), shade(1), shade(2)] }
}

/** `sea` is true over open water, `deep` the settled snow in metres. */
export function lay(theme: string, { sea = false, deck = false, deep = 0, wet = 0, soil }: { sea?: boolean, deck?: boolean | 'runway', deep?: number, wet?: number, soil?: Soil }): Ground {
  if (sea) return water
  // A film of water flies as mist, and the soil under it stays put.
  if (deep <= 0.02 && wet > 0.5) return deck ? puddled : drenched
  // Swept strips have no loose soil to feed the wake. Keep spray,
  // accumulated snow and the wind-blown dust beside the pavement.
  if (deck === 'runway' && deep <= 0.02) return swept
  const bed = deep > 0.02 ? snow : soil ? (deck ? settled(soil) : bare(soil)) : (beds[theme] ?? beds.range)
  const clean = deck ? 0.6 : 1
  const stock = bed === snow || bed.wet ? undefined : deck ? 0.09 : 0.5 + 1.5 * bed.dust
  // Rain binds dust. Snow stays loose.
  const bound = bed === snow ? 1 : 1 - 0.85 * wet
  if (stock === undefined && clean === 1 && bound === 1) return bed
  return { ...bed, stock, dust: bed.dust * clean * bound, thick: bed.thick * (deck ? 0.75 : 1), wet: bed.wet || wet > 0.5 }
}
const swept: Ground = { ...beds.range, dust: 0, stock: 0 }
