// From what the simulation reports to what the surfaces show. No drawing and no
// memory: the same moment always looks the same, however it was reached.
import type { Weather } from './rain'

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
  into.snowDepth = stepped(Math.max(lasting, ground?.snow_m ?? 0))
  const pack = ground?.pack
  into.pack = pack ? [stepped(pack.depth_m), pack.from_m + sea, pack.full_m + sea] : [0, 0, 1]
  // Damp air below freezing leaves needles on open metal. Rain melts them.
  into.hoar = clamp((272 - temperature) / 18) * ease(0.35, 0.7, air?.humidity ?? 0.8) * (1 - clamp(rain))
  into.shipSnow = mean(upper.map((c) => c.snow_m))
  into.shipWet = upper.length ? clamp(mean(upper.map((c) => c.wet))) : into.wet * (rain > 0 ? 1 : 0)
}

/** The deepest snow in view. Land that high above the craft is rare. */
export const deepest = ({ snowDepth, pack }: Pick<Weather, 'snowDepth' | 'pack'>) =>
  Math.max(snowDepth, pack[1] < 2000 ? pack[0] : 0)

/** Where this snow hides the land whole, for the shader of the ground: the height
 * in the scene from which it is deep enough, and the slopes that hold it. Ports are
 * swept and have roofs, so there it says nowhere. */
export function mantle(weather: Pick<Weather, 'snowDepth' | 'pack' | 'deposit' | 'yard'>) {
  const { snowDepth, pack, deposit, yard } = weather,
    [high, from, full] = pack,
    most = deepest(weather),
    { holds, varies } = deposit
  // Half of the greatest depth, and two centimetres, are full cover in `soakShader`.
  const enough = Math.max(0.5 * most, 0.02),
    rise = most && enough / Math.min(most, high)
  let above = Infinity
  if (yard < 0 && snowDepth >= enough) above = -1e9
  // Where the smooth step from one height to the other has risen that far.
  else if (yard < 0 && rise > 0 && rise < 1) above = from + (full - from) * (0.5 - Math.sin(Math.asin(1 - 2 * rise) / 3))
  return [Math.min(above, 1e9), holds, varies, 0]
}
