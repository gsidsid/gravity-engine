import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { finish, type Slices } from '../view/slices'
import { weighStations } from '../dispatch/scales'
import type { Scene } from '@babylonjs/core/scene'
import { Works } from '../port/kit'
import { Yard } from '../port/fabrication'
import { mountPort, type PortPlan } from '../port/mount'
import type { Outlet } from '../port/vapour'
import { plates } from './plan'
import { annex } from './annex'
import { docks } from './docks'
import { refinery } from './refinery'
import { transit } from './transit'
import { copperFinish, copperSheet } from './paving'

export const planTerminal = () => finish(planningTerminal())
/** The same, piece by piece. */
function* planningTerminal(): Slices<PortPlan> {
  const works = new Works(),
    yard = new Yard(works)
  refinery(yard)
  yield
  docks(yard)
  yield
  annex(yard)
  yield
  const routes = transit(yard)
  weighStations(yard, routes, true)
  const outlets: Outlet[] = []
  for (const [x, z, , , h] of plates.receiver) outlets.push([x, h * 0.96, z, 2.4])
  for (const [x, z, , , h] of plates.furnace) outlets.push([x, h * 0.945, z, 1.59])
  for (const [x, z, , , h] of plates.reactor) outlets.push([x, h * 0.904, z, 1.96])
  for (const [x, z] of plates.dispatch) outlets.push([x - 21, 24, z + 32, 0.44])
  return { works, yard, routes, outlets }
}
export function createCopper(scene: Scene, parent?: TransformNode, survey?: Slices<void>) {
  return mountPort(
    scene,
    'Copper • solar works',
    copperFinish,
    2,
    planningTerminal,
    copperSheet,
    parent,
    survey,
  )
}
