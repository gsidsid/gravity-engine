/** Atmosphere at this frame's lens, in the same units as the light pass. */
export interface ViewAir {
  haze: readonly [active: number, precipitation: number, sightKm: number, surfaceY: number]
  overview: number
}

export interface Horizon { below: number; above: number }

// A surface behind seven optical depths contributes <0.1% in linear light.
// Only use the dense, achromatic branch of throughAir. Disregard the extra
// extinction due to rain, droplets, dust and clouds. High tracking cameras
// deliberately see through weather to keep the approach legible.
export function weatherHorizon(air: ViewAir | undefined, eyeY: number): Horizon | undefined {
  if (!air || air.overview !== 0) return
  const [active, , km, ground] = air.haze
  if (active !== 1 || !(km > 0 && km < 1)) return
  const inverseHeight = .00074
  // For endpoints at or below the eye, the least dense path is horizontal.
  // A straight ascent encounters the least air of *any* ray of this length.
  const horizontal = 7000 * km / 3.9 * Math.exp(Math.max(0, eyeY - ground) * inverseHeight)
  if (!(horizontal > 0)) return
  const up = horizontal * inverseHeight
  const ascending = up < 1 ? -Math.log1p(-up) / inverseHeight : Infinity
  // Keep a full local ring for protrusions, landing lights and reflections.
  return { below: (horizontal + 120) ** 2, above: (ascending + 120) ** 2 }
}

export function obscured(air: Horizon, x: number, y: number, z: number, u: number, v: number, w: number) {
  const a = Math.max(0, Math.abs(x) - u)
  const b = Math.max(0, Math.abs(y) - v)
  const c = Math.max(0, Math.abs(z) - w)
  return a*a + b*b + c*c > (y + v <= 0 ? air.below : air.above)
}
