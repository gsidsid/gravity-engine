import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import { vehicle } from './fleet/schedule'
import { passengerBody } from '../citykit/mobility/motor/passengers'
import { heavy } from '../citykit/mobility/heavy/index'
import { registerDye } from '../citykit/mobility/workshop/dyes'
import { chassis } from '../citykit/mobility/workshop/identity'
import { coachbody } from '../citykit/mobility/workshop/marqueModels'
import { crest } from '../citykit/mobility/marques/badges'
import { coachwork } from '../citykit/mobility/workshop'
export { spec, rolling, axles, lamps } from './fleet/schedule'

// Complete prototypes, +Z along the road. Encoded wheel centres, marker
// and stop lamps use the same instance controls as the apron vehicles.
export function fleet(g: Works, theme: PortTheme, id: number, lod: number) {
  const b = vehicle(g, theme, chassis(id), lod)
  if (id >= 10) coachbody(b,id)
  else if (id >= 6) coachwork(b)
  else if (id === 0 || id === 3 || id === 4) passengerBody(b)
  else heavy(b)
  if (b.mid) crest(b,id)
}

// The worker and the synchronous assembly path stamp identical catalogue
// keys before the prepared buffers leave the drawing thread.
export type RoadModel = { theme: PortTheme, vehicle: number, level: number }
export function roadModel(g: Works, { theme, vehicle, level }: RoadModel) {
  fleet(g,theme,vehicle,level)
  registerDye(g,vehicle)
}
