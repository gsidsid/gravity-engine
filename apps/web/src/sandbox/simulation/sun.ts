import { globe } from './body.ts'
import { morning, type WorldKey } from './worlds.ts'

export type Sun = [east: number, up: number, south: number]
const DEG = Math.PI / 180
/** How much of the time from noon back to sunrise is left. */
const BEFORE_NOON = 0.62

/** Direction of the sun over a landing site, of length 1. On the globe it follows
 * from the latitude and the season: the same share of the day has passed
 * everywhere, so summer has a high sun, the far north a low one, and the
 * polar winter none. The older worlds have one fixed sun each. */
export function sunOver(world: WorldKey, time_s = 0): Sun {
  if (world.globe && world.place) {
    const day_s = (2 * Math.PI) / globe.spin_rad_s
    return sunAt((world.place[0] / 1e6) * DEG, (world.day ?? 0) * day_s + time_s)
  }
  const [e, u, s] = morning[world.theme]
  const long = Math.hypot(e, u, s)
  return [e / long, u / long, s / long]
}

/** The same for any latitude in radians. The north has its midsummer at time zero. */
export function sunAt(latitude: number, time_s = 0): Sun {
  const lean = Math.sin(globe.tilt_deg * DEG) * Math.cos((2 * Math.PI * time_s) / globe.year_s)
  const level = Math.sqrt(1 - lean * lean)
  const [sin, cos] = [Math.sin(latitude), Math.cos(latitude)]
  // Sunrise, as an angle before noon: 0 in the polar night, half a turn in its summer.
  const rise = Math.acos(Math.min(1, Math.max(-1, (-sin * lean) / Math.max(1e-9, cos * level))))
  const hour = BEFORE_NOON * rise
  return [
    level * Math.sin(hour),
    sin * lean + cos * level * Math.cos(hour),
    sin * level * Math.cos(hour) - cos * lean,
  ]
}
