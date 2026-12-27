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
export function roadsOf(world: WorldKey) {
  const w = latest?.world
  // lay_terrain checks the entire source key. Omitted flags and day zero
  // have the same meaning as their explicit defaults in the engine.
  if (
    w &&
    w.theme === world.theme &&
    w.seed === world.seed &&
    w.port === world.port &&
    !!w.globe === !!world.globe &&
    !!w.town === !!world.town &&
    w.place?.[0] === world.place?.[0] &&
    w.place?.[1] === world.place?.[1] &&
    (w.day ?? 0) === (world.day ?? 0)
  )
    return latest
}
