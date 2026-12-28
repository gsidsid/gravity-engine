import { globe } from './body.ts'
import type { Setup, Triple } from './schema.ts'
import { morning, type Place, type WorldKey } from './worlds.ts'

export type Sun = [east: number, up: number, south: number]
const DEG = Math.PI / 180
/** How much of the time from noon back to sunrise is left. */
const BEFORE_NOON = 0.62

/** Seconds since midsummer in the north, `time_s` into a flight. */
export const sinceMidsummer = (world: Pick<WorldKey,'day'>, time_s: number) => ((world.day ?? 0) * 2 * Math.PI) / globe.spin_rad_s + time_s
/** Angle on the orbit from its point nearest to the sun (Kepler), as in season.rs. */
function angleAt(time_s: number) {
  const e = globe.eccentricity
  const turns = time_s / globe.year_s - globe.near_phase
  const mean = 2 * Math.PI * (turns - Math.round(turns))
  let a = mean
  for (let i = 0; i < 12; i++) a -= (a - e * Math.sin(a) - mean) / (1 - e * Math.cos(a))
  return 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(a / 2), Math.sqrt(1 - e) * Math.cos(a / 2))
}
/** Sine of the latitude over which the sun stands. */
const leanAt = (time_s: number) => Math.sin(globe.tilt_deg * DEG) * Math.cos(angleAt(time_s) - angleAt(0))

/** How far into its summer a place is: 1 in the middle of it, -1 in the middle
 * of winter, about 0 at the equator. Leaves and grass that change with the year
 * read this. The weather of the engine follows the same number. */
export function summerOver(world: WorldKey, time_s = 0): number {
  if (!world.globe || !world.place) return 1
  const north = Math.sin((world.place[0] / 1e6) * DEG)
  const share = Math.min(1, Math.max(0, (north / 0.3 + 1) / 2))
  const side = 2 * share * share * (3 - 2 * share) - 1
  return (side * leanAt(sinceMidsummer(world, time_s))) / Math.sin(globe.tilt_deg * DEG)
}

/** Direction of the sun over a landing site, of length 1. On the globe it follows
 * from the latitude and the season: the same share of the day has passed
 * everywhere, so summer has a high sun, the far north a low one, and the
 * polar winter none. The older worlds have one fixed sun each. */
export function sunOver(world: WorldKey, time_s = 0): Sun {
  if (world.globe && world.place) {
    return sunAt((world.place[0] / 1e6) * DEG, sinceMidsummer(world, time_s))
  }
  const [e, u, s] = morning[world.theme]
  const long = Math.hypot(e, u, s)
  return [e / long, u / long, s / long]
}

/** The same for any latitude in radians. The north has its midsummer at time zero. */
export function sunAt(latitude: number, time_s = 0, beforeNoon?:number): Sun {
  const lean = leanAt(time_s)
  const level = Math.sqrt(1 - lean * lean)
  const [sin, cos] = [Math.sin(latitude), Math.cos(latitude)]
  // Sunrise, as an angle before noon: 0 in the polar night, half a turn in its summer.
  const rise = Math.acos(Math.min(1, Math.max(-1, (-sin * lean) / Math.max(1e-9, cos * level))))
  const hour = beforeNoon ?? BEFORE_NOON * rise
  return [
    level * Math.sin(hour),
    sin * lean + cos * level * Math.cos(hour),
    sin * level * Math.cos(hour) - cos * lean,
  ]
}

// One local clock has 1,440 minutes per rotation. Store the longitude
// of solar noon at launch, in millionths of a degree. The ship's inertial
// longitude already includes rotation. Recentring the chart must never
// move the light or reset the clock.
export const usualMinutes = 9 * 60
const wrap = (x:number) => ((x % 360e6) + 360e6) % 360e6
export const noonLongitude = (at:Place,minutes:number) =>
  wrap(at[1] - (minutes - 720) * 250000 + 180e6) - 180e6
export const localMinutes = (at:Place,noon:number) =>
  Math.round(wrap(at[1] - noon + 180e6) / 250000) % 1440
export const timeText = (minutes:number) =>
  [Math.floor(minutes / 60), minutes % 60].map(n => String(n).padStart(2,'0')).join(':')
export const parseClock = (value:string) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)
  ? Number(value.slice(0,2)) * 60 + Number(value.slice(3)) : undefined

export function chartSun(at:Place,noon:number,day=0):Sun {
  return sunAt(at[0]*DEG/1e6,sinceMidsummer({day},0),(noon-at[1])*DEG/1e6)
}
export function flightSun(setup:Pick<Setup,'day'|'noon'>,[x,y,z]:Triple,time_s:number):Sun {
  const hour=setup.noon===undefined?undefined:setup.noon*DEG/1e6-Math.atan2(y,x)
  return sunAt(Math.atan2(z,Math.hypot(x,y)),sinceMidsummer(setup,time_s),hour)
}
