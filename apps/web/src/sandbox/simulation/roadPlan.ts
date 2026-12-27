import type { WorldKey } from './worlds'

/** The flight worker is the sole author of roads, buildings and excavations.
 * A saved recipe also avoids a city worth of collision data per drawing worker. */
export type RoadPlan = {
  world: WorldKey
  numbers: Float64Array
  terrain?: string
  site?: string
  /** ASL metres, only after contact on both passenger platforms has been verified. */
  upperDeck?: number
}

let latest: RoadPlan | undefined
export function keepRoads(plan: RoadPlan) {
  latest = plan
}
export function roadsOf({ theme, seed, port }: WorldKey) {
  const w = latest?.world
  return w?.theme === theme && w.seed === seed && w.port === port ? latest! : undefined
}
