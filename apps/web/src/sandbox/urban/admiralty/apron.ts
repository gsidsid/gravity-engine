import type { PortTheme } from '../../berths/reserve'
import { finish } from '../../view/slices'
import type { Works } from '../../port/kit'
import { flightYard } from '../../citykit/fabric/command'
import { finishTerminalFloor } from '../../citykit/fabric/surfaces'
import { receiving } from '../../citykit/receiving/index'
import { response } from '../../citykit/response/index'
import { quayGuard } from '../../citykit/tenants/quayguard'
import { apronCoupling } from '../../citykit/garages/apronCoupling'
import { surfaceSteps } from './apron/surface'
import { edge } from './apron/edge'
import { boarding } from './apron/boarding'
import { service } from './apron/service'
import { portals } from './apron/portals'
import { crosslights } from './apron/crosslights'

/** Entire exposed terrace in the local command-terminal frame. All
 * touchdown geometry is a partition at y=0. clearance.json gives the
 * flight envelope of each raised assembly, from canopy to rescue stand. */
export function royalApron(g: Works, theme: PortTheme, lod: 0 | 1 | 2) {
  finish(royalApronSteps(g, theme, lod))
}

export function* royalApronSteps(g: Works, theme: PortTheme, lod: 0 | 1 | 2) {
  const d = flightYard(g, theme, lod)
  const first = g.uniforms.length
  yield* surfaceSteps(d)
  finishTerminalFloor(g, theme, first)
  yield
  edge(d)
  yield
  portals(d)
  yield
  boarding(d)
  yield
  crosslights(d)
  yield
  service(d)
  yield
  apronCoupling(d)
  yield
  response(d)
  yield
  receiving(d)
  yield
  quayGuard(d)
}
