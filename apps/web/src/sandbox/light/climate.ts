// From what the simulation reports to what the surfaces show. No drawing and no
// memory: the same moment always looks the same, however it was reached.
import type { Weather } from './rain'
import { deposits } from './matter.ts'
import { sinks } from './rings.ts'

/** Air at the craft. The optional values come with the storm model. */
export type Air = {
  temperature_k: number
  precipitation: number
  wind_m_s: readonly number[]
  humidity?: number
  rain_mm_h?: number
  snow_mm_h?: number
  steady_m_s?: readonly number[]
}
/** The ground after the last hours of rain, thaw and drying. */
export type Ground = { wet: number; water_mm: number; snow_m: number; pack?: Pack }
/** Snow of the cold season: its depth high up, and the heights above the sea at
 * which it begins and at which all of it lies. */
export type Pack = { depth_m: number; from_m: number; full_m: number }
/** Water, ice and snow on one part of a hull. */
export type Coat = { ice_m: number; snow_m: number; wet: number }

const clamp = (x: number) => Math.min(1, Math.max(0, x))
const ease = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const mean = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0)
/** Snow is laid out anew when its depth changes, so it changes in steps. */
export const depthStep = 0.005
const stepped = (m: number) => Math.round(m / depthStep) * depthStep

// The seasonal pack is fixed to world height. Reject it per surface
// after reconstructing that height, never by the pilot's altitude. A
// distant ridge can rise thousands of metres above the current lens.
export const deepest = ({ snowDepth, pack }: Pick<Weather, 'snowDepth' | 'pack'>) =>
  Math.max(snowDepth, pack[0])

/** A dusting confined to mountain slopes belongs to their material.
 * Local accumulation, deep drifts and fitted hull snow use the full
 * weather pass. The camera never changes which system owns the pack. */
export function coatingDepth(weather: Pick<Weather, 'snowDepth' | 'pack' | 'shipSnow'>) {
  const [depth, from, full] = weather.pack
  return weather.snowDepth === 0 && weather.shipSnow === 0 && depth <= sinks && from < full
    ? 0 : deepest(weather)
}

/** The hull receives a fitted bed only if its own accumulation reaches
 * the shader's two percent coverage threshold. Ice reads just the grain. */
export const fittedCoat = (shipSnow: number, most: number) =>
  most > 0 && shipSnow / Math.max(most, .001) > .02

// The weather pass can hide the ground only in open country. Smoothed gradient
// noise around .5 is bounded by .78 * sqrt(.5), so a slab varies by at most
// 1.11 times its amplitude. Leave room for the .24 edge and .05 grain there.
export const heldSlope = deposits.snow.holds - 1.11 * deposits.snow.varies - .31
type Mantle = [base: number, high: number, above: number, depthError: number]
export const uncovered: Mantle = [0, 0, 0, 0]

/** How much ground texture to retire under snow. The two shares apply at
 * every height and above the snow line. Never assume that a port is exposed. */
export function mantle(weather: Pick<Weather, 'snowDepth' | 'pack' | 'deposit' | 'yard'>, near: number): Mantle {
  if (weather.yard >= -.5 || weather.deposit !== deposits.snow || !(near > 0)) return uncovered
  const most = deepest(weather)
  // Even a whole thin pack lets rock and tussocks through. At heldSlope the
  // tallest exposed bank in rain.ts is under .14 m. Fade through the next 3 cm.
  const enough = Math.max(.15, most * .5)
  if (!(most > enough)) return uncovered
  const [pack, from, full] = weather.pack
  const high = full > from ? Math.min(pack, most) : 0
  // Invert the same smoothstep as the snow line. The terrain knows its true
  // elevation, the entering weather pass reconstructs it from rounded depth.
  const above = high > enough
    ? from + (full - from) * (.5 - Math.sin(Math.asin(1 - 2 * enough / high) / 3))
    : 0
  return [ease(enough, enough + .03, weather.snowDepth), ease(enough, enough + .03, high), above, 1.5e-7 / near]
}

/** Rain and snow in mm of water per hour. */
export function falls(air: Air) {
  if (air.rain_mm_h !== undefined || air.snow_mm_h !== undefined) return { rain: air.rain_mm_h ?? 0, snow: air.snow_mm_h ?? 0 }
  const frozen = clamp((275.15 - air.temperature_k) * 0.25)
  return { rain: 22 * air.precipitation * (1 - frozen), snow: 7 * air.precipitation * frozen }
}

/** `lasting`: snow that lies all year on this site, metres. `upper`: the parts of
 * the hull that face up. `height`: of the craft above the site, metres. `sea`:
 * height of the sea in the scene. */
export function climate(
  into: Weather,
  time: number,
  lasting: number,
  air?: Air,
  ground?: Ground,
  upper: readonly Coat[] = [],
  height = 0,
  sea = 0,
) {
  // The air is measured at the craft. Down at the site it is warmer.
  const lapse = 0.0065 * Math.min(11000, Math.max(0, height)),
    temperature = air ? air.temperature_k + lapse : lasting > 0 ? 262 : 288,
    { rain, snow } = air ? falls({ ...air, temperature_k: temperature }) : { rain: 0, snow: 0 },
    wind = air?.steady_m_s ?? air?.wind_m_s ?? [0, 0, 0]
  into.time = time
  into.temperature = temperature
  into.rain = rain
  into.snowfall = snow
  into.wind = [wind[0], wind[1], wind[2]]
  // Standing water shows as puddles, which need the upper end of the scale.
  into.wet = ground
    ? clamp(ground.wet * (0.75 + 0.25 * clamp(ground.water_mm / 2)))
    : 1 - Math.exp(-rain / 3)
  into.waterMm = ground?.water_mm ?? 0
  into.lying = Math.max(lasting, ground?.snow_m ?? 0)
  into.snowDepth = stepped(into.lying)
  const pack = ground?.pack
  into.seasonal = pack?.depth_m ?? 0
  into.pack = pack ? [stepped(into.seasonal), pack.from_m + sea, pack.full_m + sea] : [0, 0, 1]
  // Damp air below freezing leaves needles on open metal. Rain melts them.
  into.hoar = clamp((272 - temperature) / 18) * ease(0.35, 0.7, air?.humidity ?? 0.8) * (1 - clamp(rain))
  into.shipSnow = mean(upper.map((c) => c.snow_m))
  into.shipWet = upper.length ? clamp(mean(upper.map((c) => c.wet))) : into.wet * (rain > 0 ? 1 : 0)
}
