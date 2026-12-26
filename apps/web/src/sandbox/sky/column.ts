import { RADIUS } from '../simulation/body.ts'

// Local weather uses the same tangent chart as World::support. The camera
// moves in the ship's rebased frame, but a cloud stays fixed in the chart.
// Unit meridian .5 is directly above the origin of that chart.
const radiusKm = () => RADIUS / 1000
export function cloudOrigin(meridian: number, latitude: number, centerX: number, centerZ: number) {
  const longitude = (meridian - 0.5) * 2 * Math.PI
  const east = Math.sin(longitude) * Math.cos(latitude)
  const up = Math.cos(longitude) * Math.cos(latitude)
  const south = -Math.sin(latitude)
  // The gnomonic projection is only meaningful on the near hemisphere.
  // Beyond the landing chart continue on a bounded orthographic projection.
  const km = radiusKm(),
    scale = km / Math.max(up, 0.5)
  return [east * scale - centerX * km, south * scale - centerZ * km] as const
}

const molecularHeight = 8
const aerosolHeight = 1.24

// Vertical optical thickness depends on the altitude and current weather,
// not on which pixel is looking through the column. Estimate the solar
// extinction at the observer once per observation. A curvature correction
// gives the tangent path a finite length, even at sunrise.
export function opticalColumn(heightKm: number, visibilityKm: number, sunUp: number) {
  const air = Math.exp(-heightKm / molecularHeight) * molecularHeight
  const extinction = Math.min(0.48, Math.max(0.004, 3.912 / Math.max(0.3, visibilityKm) - 0.012))
  const mist = Math.exp(-heightKm / aerosolHeight) * aerosolHeight * extinction
  const mu2 = Math.max(0, sunUp) ** 2
  const beamAir = air / Math.sqrt(mu2 + molecularHeight / radiusKm())
  const beamMist = mist / Math.sqrt(mu2 + aerosolHeight / radiusKm())
  return [air, mist, beamAir, beamMist] as const
}

// Match the ground shader's cloud-base chart (land/atmosphere.ts). The
// column above the crest is independent of the observer. Climbing through
// a bank should change the intervening haze, never the light on the bank.
export function cloudLayer(
  theme: import('../view/planet').PlanetWeather['theme'],
  coverage: number,
  precipitation: number,
  visibilityKm: number,
  sunUp: number,
) {
  const cloud = Math.min(1, Math.max(0, coverage))
  const wet = Math.min(1, Math.max(0, precipitation))
  const level = theme === 'ocean' ? 2.38 : theme === 'marsh' ? 1.46 : theme === 'badlands' ? 1.93 : 3.24
  const bottom = level + 0.85 * (1 - cloud) - 0.48 * wet
  const thickness = 1.25 + 1.95 * cloud
  const [, , air, mist] = opticalColumn(bottom + 0.57 * thickness, visibilityKm, sunUp)
  return [bottom, thickness, air, mist] as const
}
