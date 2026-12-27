import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { commandYard } from '../../citykit/fabric/command'
import { terminalFloor } from '../../citykit/fabric/surfaces'
import { receiving } from '../../citykit/receiving/index'
import { response } from '../../citykit/response/index'
import { quayGuard } from '../../citykit/tenants/quayguard'
import { surface } from './apron/surface'
import { edge } from './apron/edge'
import { boarding } from './apron/boarding'
import { service } from './apron/service'
import { portals } from './apron/portals'
import { crosslights } from './apron/crosslights'

/** Entire exposed terrace in the local command-terminal frame. All
 * touchdown geometry is a partition at y=0. clearance.json gives the
 * flight envelope of each raised assembly, from canopy to rescue stand. */
export function royalApron(g: Works, theme: PortTheme, lod: 0 | 1 | 2) {
  const d = commandYard(g, theme, lod)
  terminalFloor(g, theme, () => surface(d))
  edge(d)
  portals(d)
  boarding(d)
  crosslights(d)
  service(d)
  response(d)
  receiving(d)
  quayGuard(d)
}
