import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { chargePost } from './charger'
import { source } from './portPlan'
import { portGirts } from './portGirts'
import { portGuard, portDirectory } from './portGuard'
import { portHouse } from './portHouse'
import { portPaving } from './portPaving'

/** The existing street chassis and this assembly use one world-space
 * origin. The terminal deck never inherits the approach chord's scale. */
export function portStation(g:Works,theme:PortTheme,detail:number){
  portPaving(g,theme,detail)
  portGirts(g,theme,detail)
  portGuard(g,theme,detail)
  portDirectory(g,theme,detail)
  chargePost(g,theme,detail,...source)
  portHouse(g,theme,detail)
}
