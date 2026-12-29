import type { Weather } from '../light/rain'

type Conditions = Pick<Weather,
  'pack' | 'yard' | 'snowDepth' | 'snowfall' | 'wet' | 'rain' | 'hoar' | 'shipSnow' | 'shipWet' | 'tide'>

/** Clearance in metres from the highest possible local snow receiver to
 * the start of the seasonal pack. A negative result keeps the normal
 * survey. Never apply this to the weather pass itself. Distant ridges,
 * parked things and the ship have independent weather and geometry. */
export function snowClearance(
  weather: Conditions, ice: number, observer: ArrayLike<number>, toSite: ArrayLike<number>,
  radius: number, reach: number,
) {
  const [depth, from, full] = weather.pack
  if (!(weather.yard === 0 && weather.snowDepth === 0 && weather.snowfall === 0 &&
    weather.rain === 0 && weather.wet >= 0 && weather.wet <= .01 && weather.tide[1] === 0 &&
    ice === 0 && weather.hoar === 0 && weather.shipSnow === 0 && weather.shipWet === 0 &&
    depth > 0 && Number.isFinite(depth) && full > from && Number.isFinite(from) && Number.isFinite(full))) return -Infinity

  // nearSnow and wideSnow both measure distance in site axes. Require
  // a rigid site transform. This Gram bound gives a minimum scale of
  // sqrt(1 - 3 * .001), well inside the 20% prefetch allowance.
  for (let i = 0; i < 12; i += 4) {
    if (toSite[i + 3] !== 0) return -Infinity
    for (let j = i; j < 12; j += 4) {
      const dot = toSite[i] * toSite[j] + toSite[i + 1] * toSite[j + 1] + toSite[i + 2] * toSite[j + 2]
      if (!(Math.abs(dot - (i === j ? 1 : 0)) <= .001)) return -Infinity
    }
  }
  const radial = Math.hypot(observer[12], observer[14]), y = observer[13]
  const distance = 1.2 * reach + 256
  if (!(observer[15] === 1 && toSite[15] === 1 && Math.abs(y) < 1e5 && radial < 1e5 &&
    Math.hypot(toSite[12], toSite[13], toSite[14]) < 1e5 && reach > 0 && distance < 1e5 &&
    radius >= 1e6 && Number.isFinite(radius))) return -Infinity

  // P.y + fallen(P) in the soak shader. Bound the two terms independently
  // in camera-relative world axes, allowing another 64 m for float error.
  const cap = y + distance + (radial + distance) ** 2 / (2 * radius) + 64
  return Math.fround(from) - cap
}
