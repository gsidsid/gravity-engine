// What a nozzle does to its gas, from the throttle and the air around it.
// Ideal gas relations. The picture reads the result, nothing here is tuned
// per altitude: shock cells near the ground and the wide bell in vacuum both
// follow from the ratio of the gas pressure to the air pressure.

export type Engine = {
  /** Mach number and pressure at the exit with full throttle. */
  mach: number
  exit_pa: number
  /** Half angle of the nozzle wall at the exit, radians. */
  wall: number
  gamma: number
}
/** Hydrogen engine with a large nozzle, matching the ship's 460 s. */
export const mainEngine: Engine = { mach: 4.2, exit_pa: 26000, wall: 0.12, gamma: 1.22 }
/** Small storable-propellant jet. Its short nozzle ends at a higher pressure. */
export const attitudeJet: Engine = { mach: 3.1, exit_pa: 60000, wall: 0.24, gamma: 1.25 }

export type Gas = {
  /** Radius the stream settles to at air pressure, in exit radii. */
  settled: number
  /** Length of one shock cell, in exit radii. */
  cell: number
  /** Angle at which gas leaves the lip, radians. */
  turn: number
  /** 0 a stream held together by the air, 1 free expansion. */
  free: number
  /** Gas pressure over air pressure. Below 1 the air squeezes the stream. */
  ratio: number
}

/** Angle through which a flow has turned to reach a Mach number. */
export function prandtlMeyer(mach: number, g: number) {
  const k = Math.sqrt((g + 1) / (g - 1)),
    m = Math.sqrt(Math.max(0, mach * mach - 1))
  return k * Math.atan(m / k) - Math.atan(m)
}
const area = (m: number, g: number) =>
  Math.pow((2 / (g + 1)) * (1 + ((g - 1) / 2) * m * m), (g + 1) / (2 * (g - 1))) / m

export function expand(e: Engine, power: number, air_pa: number): Gas {
  const g = e.gamma,
    k = (g - 1) / 2,
    n = g / (g - 1)
  const exit = e.exit_pa * Math.max(0.02, Math.min(1, power))
  const chamber = exit * (1 + k * e.mach ** 2) ** n
  // Below a few pascals the stream no longer feels the air.
  const air = Math.max(2, air_pa)
  const mach = Math.sqrt(Math.max(1.05, ((chamber / air) ** (1 / n) - 1) / k))
  const settled = Math.sqrt(area(mach, g) / area(e.mach, g))
  const ratio = exit / air
  const x = Math.min(1, Math.max(0, (Math.log(ratio) - 1) / 4))
  return {
    settled: Math.min(14, settled),
    // Prandtl and Pack, shortened as measured on strong cells.
    cell: Math.min(60, 1.306 * 2 * settled * Math.sqrt(mach * mach - 1) * 0.72),
    turn: Math.min(1.25, Math.max(-0.35, e.wall + prandtlMeyer(mach, g) - prandtlMeyer(e.mach, g))),
    free: x * x * (3 - 2 * x),
    ratio,
  }
}
