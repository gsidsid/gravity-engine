import { practicals } from './practicals'
import { arrivals } from '../berths/index'
import { regionalTraffic } from './feeder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { Yard, Motion } from './fabrication'
import { lighting } from './guidance'
import { bakeSite, type Flux, type Site } from './irradiance'
import { architecture, type Works } from './kit'
import { contact } from './traffic'
import type { Outlet } from './vapour'

export type PortPlan = { works: Works; yard: Yard; routes: Motion[]; outlets: readonly Outlet[] }
export type SurfacePrint = (scene: Scene, root: TransformNode, flux: Flux) => () => void

/** Attach a self-contained facility to a world. The factory owns placement
 * and mechanical semantics. The adapter owns the frame lifecycle and GPU
 * resources, including the two optical passes and static work-light field. */
export function mountPort(
  scene: Scene,
  label: string,
  site: Site,
  climate: number,
  plan: () => PortPlan,
  paving: SurfacePrint,
) {
  const root = new TransformNode(label, scene)
  const flux: Flux = { site, time: 0, climate }
  const sheet = paving(scene, root, flux)
  const hardware = architecture(scene, flux)
  const { works, yard, routes, outlets } = plan()
  const receiving = arrivals(scene,yard)
  const deliveries = regionalTraffic(scene, yard, routes)
  const feet = contact(scene, root, [...routes, ...deliveries])
  yard.build(root, hardware)
  const lights = lighting(scene, root, works, [], yard.movingLights, outlets)
  const irradiance = bakeSite(scene, works.lamps, site)
  const nearby=practicals(flux,root,works.lamps,yard.movingLights.lamps)
  flux.texture = irradiance
  if (works.g.pos.length) works.upload(hardware.material, root, label + ' • utility equipment')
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
      yard.update(t, true)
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
