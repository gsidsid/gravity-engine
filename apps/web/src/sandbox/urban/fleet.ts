import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import { vehicle } from './fleet/schedule'
import { distance, lights } from './fleet/distance'
import { chassis } from './fleet/running'
import { taxi, shuttle } from './fleet/passenger'
import { sweeper, tractor } from './fleet/working'
import { estate, coldChain } from './fleet/couriers'
export { spec, rolling, axles, lamps } from './fleet/schedule'

// Complete prototypes, +Z along the road. Encoded wheel centres, marker
// and stop lamps use the same instance controls as the apron vehicles.
const designs = [taxi, sweeper, tractor, shuttle, estate, coldChain]
export function fleet(g: Works, theme: PortTheme, id: number, lod: number) {
  const b = vehicle(g, theme, id, lod)
  if (!lod) return distance(b)
  chassis(b)
  designs[id](b)
  lights(b)
}
