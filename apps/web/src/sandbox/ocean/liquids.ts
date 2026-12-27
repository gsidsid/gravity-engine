// Seas as properties. Waves, colour, depth of view and foam all follow from
// these numbers, so another world needs a new entry and no new shader.

export type Rgb = readonly [number, number, number]
export type Sea = {
  /** Surface gravity, m/s2. Sets how fast a wave of a given length travels. */
  gravity: number
  /** Density of the liquid and of the air above it, kg/m3. */
  density: number
  air: number
  /** Surface tension, N/m. Rules the shortest ripples. */
  tension: number
  /** Refractive index. */
  index: number
  /** Absorption and backscatter per metre, linear RGB. */
  absorbs: Rgb
  scatters: Rgb
  /** Linear colour of the wet bed. */
  bed: Rgb
  /** Seconds in which foam loses most of itself. 0 for a liquid that has none. */
  foams: number
  /** Freezing point, kelvin. */
  freezes: number
}

const earth = { gravity: 9.81, density: 1025, air: 1.22, tension: 0.074, index: 1.334, freezes: 271.3 }
export const seas = {
  ocean: {
    ...earth,
    absorbs: [0.36, 0.068, 0.033],
    scatters: [0.0016, 0.0042, 0.0062],
    bed: [0.3, 0.25, 0.17],
    foams: 4.5,
  },
  /** River water with peat and fine silt. */
  estuary: {
    ...earth,
    density: 1005,
    freezes: 273.1,
    absorbs: [0.62, 0.42, 0.72],
    scatters: [0.034, 0.031, 0.017],
    bed: [0.092, 0.068, 0.04],
    foams: 3,
  },
  /** Titan: dark, thin and light liquid under thick air and weak gravity. */
  methane: {
    gravity: 1.352,
    density: 540,
    air: 5.4,
    tension: 0.018,
    index: 1.27,
    freezes: 90.7,
    absorbs: [0.09, 0.16, 0.34],
    scatters: [0.0011, 0.0008, 0.0004],
    bed: [0.05, 0.032, 0.016],
    foams: 0.8,
  },
} satisfies Record<string, Sea>

/** The same sea in the climate of its coast. Cold water is mixed to the surface
 * and full of life, which takes the blue and sends back green. Warm water lies
 * still in layers, has nothing to feed on, and is clear and blue. */
export function inClimate(sea: Sea, kelvin: number): Sea {
  const t = Math.min(1, Math.max(0, (299 - kelvin) / 16)),
    rich = t * t * (3 - 2 * t)
  const mix = (a: Rgb, b: Rgb): Rgb => [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * rich) as unknown as Rgb
  return {
    ...sea,
    absorbs: mix(sea.absorbs, [0.55, 0.3, 0.38]),
    bed: mix(sea.bed, [0.16, 0.14, 0.1]),
    scatters: mix(sea.scatters, [0.013, 0.023, 0.0195]),
  }
}

/** Angular frequency of a deep wave of wave number k, capillary range included. */
export const frequency = (s: Sea, k: number) =>
  Math.sqrt(s.gravity * k + (s.tension / s.density) * k ** 3)

/** Wind that would raise the same sea on Earth. The push of the air grows with
 * its density, the resistance with the weight of the liquid. */
export const likeEarth = (s: Sea, wind: number) =>
  wind * Math.sqrt((s.air / s.density / (earth.air / earth.density)) * (earth.gravity / s.gravity))

/** Share of the surface under foam (Monahan and O'Muircheartaigh 1980). */
export const whitecaps = (s: Sea, wind: number) =>
  s.foams ? Math.min(0.35, 3.84e-6 * likeEarth(s, wind) ** 3.41) : 0

/** Reflectance at normal incidence. */
export const facing = (s: Sea) => ((s.index - 1) / (s.index + 1)) ** 2
