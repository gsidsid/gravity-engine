import { gates } from './arcticMouth'
import { buildSpurs } from './arcticSpurs'
import { dockyard } from './arcticDockyard'
import { buildWorks } from './arcticWorks'
import type { Scene } from '@babylonjs/core/scene'
import { mountPort } from './mount'
import { Yard } from './fabrication'
import { Works } from './kit'
import { frostFinish, iceSheet, markFrost } from './arcticIce'
import { buildRail, buildRoad } from './arcticTransit'
import { launchMesa } from './arcticDriver'
import { buildPlant } from './arcticPlant'
import { terminal } from './arcticTerminal'
import { buildBerths } from './arcticBerths'

/** Polar terminal at the head of a mass driver. All machinery and
 * movements can be inspected without creating a canvas or Babylon scene. */
export function planArctic() {
  const works = new Works(),
    yard = new Yard(works)
  launchMesa(yard)
  terminal(yard)
  const outlets = buildBerths(yard)
  dockyard(yard)
  outlets.push(...buildPlant(yard), ...buildWorks(yard), ...buildSpurs(yard))
  gates(yard)
  buildRail(yard)
  const routes = buildRoad(yard)
  markFrost(works)
  return { works, yard, routes, outlets }
}

/** The central complex is local to the common pressure datum. Its outer
 * district generator and physical support remain owned by the world. */
export function createArctic(scene: Scene) {
  return mountPort(scene, 'Frost • polar terminal', frostFinish, 1, planArctic, iceSheet)
}
