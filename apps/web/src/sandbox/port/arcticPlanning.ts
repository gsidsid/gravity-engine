import { gates } from './arcticMouth'
import { buildSpurs } from './arcticSpurs'
import { dockyard } from './arcticDockyard'
import { buildWorks } from './arcticWorks'
import { finish } from '../view/slices'
import { Yard } from './fabrication'
import { Works } from './kit'
import { buildRail, buildRoad } from './arcticTransit'
import { launchMesa } from './arcticDriver'
import { buildPlant } from './arcticPlant'
import { terminal } from './arcticTerminal'
import { buildBerths } from './arcticBerths'
import { markFrost } from './arcticLamps'

/** Polar terminal at the head of a mass driver. All machinery and
 * movements can be inspected without creating a canvas or Babylon scene. */
export const planArctic = () => finish(planningArctic())
/** The same, piece by piece. */
export function* planningArctic() {
  const works = new Works(),
    yard = new Yard(works)
  launchMesa(yard)
  terminal(yard)
  yield
  const outlets = buildBerths(yard)
  yield
  dockyard(yard)
  yield
  outlets.push(...buildPlant(yard), ...buildWorks(yard), ...buildSpurs(yard))
  yield
  gates(yard)
  buildRail(yard)
  yield
  const routes = buildRoad(yard)
  markFrost(works)
  return { works, yard, routes, outlets }
}
