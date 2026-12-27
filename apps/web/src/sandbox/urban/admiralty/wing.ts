import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { commandYard } from '../../citykit/fabric/command'
import { connection } from './wing/framing'
import { conservatory } from '../../citykit/tenants/terminals/conservatory'
import { exchange } from './wing/exchange'
import { sidings } from './wing/sidings'
import { sill } from '../../citykit/tenants/terminals/sill'
import { pressure } from '../../citykit/tenants/terminals/pressure'
import { smelter } from '../../citykit/tenants/terminals/smelter'

/** Local to the centre of the wing slab. Only the glazed connection
 * extends through the slab's perimeter setback to the central terminal. */
export function wing(g: Works, theme: PortTheme, hand: 1 | -1, lod: 0 | 1 | 2) {
  const d = commandYard(g, theme, lod)
  const u = hand === 1 ? (theme === 'alpine' ? 246 : 325) : 321
  connection(d, hand, u)
  if (theme === 'alpine') {
    if (hand === 1) conservatory(d)
    else exchange(d)
    return
  }
  const east = hand === 1
  const hall = sill(d, east)
  if (theme === 'ice') pressure(hall, east)
  else smelter(hall, east)
  if (!east) sidings(hall)
}
