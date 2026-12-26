import { RADIUS } from '../simulation/body.ts'

// Skylight on level ground by the height of the sun in degrees, as a share of
// a clear morning. From measured clear-sky illuminance, down to nautical dusk.
const skyShare: readonly (readonly [number, number])[] = [
  [-12, 2e-6],
  [-6, 5e-4],
  [-3, 6e-3],
  [0, 0.11],
  [2, 0.26],
  [5, 0.51],
  [10, 0.85],
  [12.6, 1],
]
/** What the air leaves of daylight, each as a share of a clear day with the
 * sun well up: `sun` for the direct beam at the ground, `sky` for the light of
 * the open sky, `beam` for the share of the sun that comes through the clouds. */
export function daylight(sunUp: number, cloud: number, precipitation: number, sightKm: number) {
  const turbidity = Math.min(0.48, Math.max(0.004, 3.912 / Math.max(0.3, sightKm) - 0.012))
  // The path through a curved layer of air, in kilometres of ground density.
  const path = (e: number, layer: number) => layer / Math.sqrt(e * e + (layer * 1000) / RADIUS)
  const loss = (e: number, c: number) => c * path(e, 8) + turbidity * path(e, 1.24)
  // The disc sinks behind the horizon over half a degree.
  const seen = Math.min(1, Math.max(0, (sunUp + 0.012) / 0.012))
  const e = Math.max(0, sunUp)
  const sun = [0.005802, 0.013558, 0.0331].map((c) => seen * Math.min(1, Math.exp(loss(0.3, c) - loss(e, c)))) as [
    number,
    number,
    number,
  ]
  const degrees = (Math.asin(Math.max(-1, Math.min(1, sunUp))) * 180) / Math.PI
  let i = 1
  while (i < skyShare.length - 1 && degrees > skyShare[i][0]) i++
  const [a, u] = skyShare[i - 1],
    [b, v] = skyShare[i]
  const t = Math.min(1, Math.max(0, (degrees - a) / (b - a)))
  const sky = Math.exp(Math.log(u) * (1 - t) + Math.log(v) * t)
  return { sun, sky, beam: Math.max(0.03, 1 - 0.55 * cloud * cloud - 0.42 * precipitation) }
}
