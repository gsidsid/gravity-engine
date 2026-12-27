import { portSeen, type WorldKey } from './worlds.ts'

/** A neighbouring chart sees the original city's cuts, even in another biome. */
export function roadSite(world?: WorldKey) {
  return world?.port ? world : world?.town ? portSeen(world) : undefined
}

/** Flight day affects weather but leaves all streets and leases unchanged. */
export function packageKey(world: WorldKey) {
  return JSON.stringify({ ...world, day: undefined })
}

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
export function roadsOf({ theme, seed, port, globe, place, day }: WorldKey) {
  const w = latest?.world
  // lay_terrain validates the complete live key, including its day and station.
  if (w?.theme === theme && w.seed === seed && w.port === port && w.globe === globe &&
      w.day === day && w.place?.[0] === place?.[0] && w.place?.[1] === place?.[1]) return latest
}
