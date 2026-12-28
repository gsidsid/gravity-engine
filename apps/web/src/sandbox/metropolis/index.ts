import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { LandData } from '../land/field'
import type { SitePlan } from '../simulation/sites'
import { webOf } from '../light/web'
import { raiseIntercity, type Eye, type Facilities } from './intercity/index'
import { platforms } from './intercity/platforms'
import { surveyTransitSteps } from './intercity/region'

export { surveyTransit, transitContact } from './intercity/region'

/** All coordinates are ASL metres in the same frame as the terrain. */
export function* regionalTransit(
  scene: Scene,
  parent: TransformNode,
  data: LandData,
  site: SitePlan,
  facilities: Facilities,
) {
  const region = yield* surveyTransitSteps(data, site)
  const { network, access, stations } = region
  const root = new TransformNode('Regional transit', scene)
  root.parent = parent
  webOf(scene)?.aboveSeaLevel(root, site.base)
  root.setEnabled(false)
  // The stations and the rolling stock share one pair of light batches,
  // one for static lamps and one for moving signals.
  const buildings = yield* platforms(root, region, facilities, data.theme)
  const service = yield* raiseIntercity(
    scene,
    root,
    network,
    network.ground,
    network.clear,
    facilities,
    data.theme,
    buildings.light,
    region,
  )
  let live = false
  return {
    access,
    network,
    stations,
    root,
    update(time: number, eye: Eye) {
      if (!live) {
        root.setEnabled(true)
        live = true
      }
      service.update(time, eye)
      buildings.update(eye)
    },
    dispose() {
      service.dispose()
      root.dispose(false, false)
    },
  }
}
