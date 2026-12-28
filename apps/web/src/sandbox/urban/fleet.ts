import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import { vehicle } from './fleet/schedule'
import { passengerBody } from '../citykit/mobility/motor/passengers'
import { heavy } from '../citykit/mobility/heavy/index'
export { spec, rolling, axles, lamps } from './fleet/schedule'

// Complete prototypes, +Z along the road. Encoded wheel centres, marker
// and stop lamps use the same instance controls as the apron vehicles.
export function fleet(g: Works, theme: PortTheme, id: number, lod: number) {
  const b = vehicle(g, theme, id, lod)
  if (id === 0 || id === 3 || id === 4) return passengerBody(b)
  return heavy(b)
}
