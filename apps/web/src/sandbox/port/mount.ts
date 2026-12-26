import { practicals } from './practicals'
import { arrivals } from '../berths/index'
import { regionalTraffic } from './feeder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { Yard, Motion } from './fabrication'
import { lighting } from './optics'
import { bakingSite, type Flux, type Site } from './irradiance'
import type { Works } from './kit'
import { fitting } from './sheets'
import { raise } from './raise'
import { worksMesh } from './upload'
import { contact } from './beams'
import type { Slices } from '../view/slices'
import type { Outlet } from './vapour'

export type PortPlan = { works: Works; yard: Yard; routes: Motion[]; outlets: readonly Outlet[] }
export type SurfacePrint = (scene: Scene, root: TransformNode, flux: Flux) => Slices<() => void>

/** Attach a self-contained facility to a world, piece by piece. The factory owns placement
 * and mechanical semantics. The adapter owns the frame lifecycle and GPU
 * resources, including the two optical passes and static work-light field. */
export function* mountPort(
  scene: Scene,
  label: string,
  site: Site,
  climate: number,
  plan: () => Slices<PortPlan>,
  paving: SurfacePrint,
  parent: TransformNode | null = null,
  survey?: Slices<void>,
) {
  const root = new TransformNode(label, scene)
  root.parent = parent
  const flux: Flux = { site, time: 0, climate }
  const sheet = yield* paving(scene, root, flux)
  yield
  const hardware = yield* fitting(scene, flux)
  yield
  const { works, yard, routes, outlets } = yield* plan()
  yield
  if (survey) yield* survey
  const receiving = arrivals(scene,yard)
  const deliveries = yield* regionalTraffic(scene, yard, routes)
  const feet = contact(scene, root, [...routes, ...deliveries])
  const standing = yield* raise(yard, root, hardware)
  const lights = lighting(scene, root, works, [], yard.movingLights, outlets)
  yield
  const irradiance = yield* bakingSite(scene, works.lamps, site)
  const nearby=practicals(flux,root,works.lamps,yard.movingLights.lamps)
  flux.texture = irradiance
  yield
  if (works.g.pos.length) yield* worksMesh(works, hardware.material, root, label + ' • utility equipment')
  feet.update(0)
  lights.update(0, 0, 0)
  let last = 0
  return {
    root,
    receiving,
    routes,
    update(...args: Parameters<typeof lights.update>) {
      const [t] = args
      if (last !== t) {
        last = t
        flux.time = t % (Math.PI * 2000)
        feet.update(t)
      }
      flux.lock=receiving?.signal
      standing.update(t, true)
      nearby()
      lights.update(...args)
    },
    dispose() {
      root.dispose()
      hardware.dispose()
      irradiance.dispose()
      feet.dispose()
      lights.dispose()
      sheet()
    },
  }
}
