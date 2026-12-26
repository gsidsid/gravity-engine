import type { WorldKey } from './worlds'

/** Roads of a port as the simulation planned them. Planning takes about a
 * second, so the flight worker does it once and the landscape workers reuse it. */
export type RoadPlan = { world: WorldKey; numbers: Float64Array }

let latest: RoadPlan | undefined
export function keepRoads(plan: RoadPlan) {
  latest = plan
}
export function roadsOf({ theme, seed, port }: WorldKey) {
  const w = latest?.world
  return w?.theme === theme && w.seed === seed && w.port === port ? latest!.numbers : undefined
}
