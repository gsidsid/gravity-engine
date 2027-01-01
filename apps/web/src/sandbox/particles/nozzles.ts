import { landingGeometry, liftFactor, type LiftBalance } from '../undercarriage/layout.ts'
import type { Triple } from './airflow.ts'

/** The lift engines fire in two pairs, a few metres apart. Each pair acts as one
 * jet with the exit area of both, so the airflow carries two jets, not four. */
const pairs = [1, -1].map((end) => {
  const motors = landingGeometry.motors.filter(([x]) => x * end > 0)
  const mean = (i: number) => motors.reduce((sum, m) => sum + m[i], 0) / motors.length
  return {
    at: [mean(0), mean(1), mean(2)] as Triple,
    side: Math.abs(motors[0][2]),
    share: motors.length / landingGeometry.motors.length,
  }
})
export const liftRadius = 0.61 * Math.SQRT2

/** Where the lift engines blow from and to in body axes, with the share of the
 * thrust. The vanes turn the gas aft and to the left. */
export function liftNozzles([aft, left]: readonly [number, number] = [0, 0], balance?: LiftBalance) {
  const long = Math.hypot(aft, 1, left)
  const along: Triple = [-aft / long, -1 / long, -left / long]
  // Two parallel jets combine at their centre of thrust. The right
  // increment shifts each pair laterally in proportion to its own load.
  return pairs.map(({ at, side, share }) => {
    const factor = liftFactor(at, balance)
    const offset = balance ? balance[1]+Math.sign(at[0])*(balance[2] ?? 0) : 0
    const center: Triple = offset !== 0 && factor > 0 ? [at[0], at[1], (side * offset) / factor] : at
    return { at: center, share: share * factor, factor, along }
  })
}
