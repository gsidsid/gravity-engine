import type { Slices } from '../view/slices'
import { practicals } from './practicals'
import { arrivals } from '../berths/index'
import { regionalTraffic } from './feeder'
import { contact } from './beams'
import { bakingSite, type Flux } from './irradiance'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { paving } from './paving'
import { webOf } from '../light/web'
import { Matrix } from '@babylonjs/core/Maths/math.vector'
import { fitting, portPaint } from './sheets'
import { lighting } from './optics'
import { planningPort } from './planning'
import { raise } from './raise'
import { worksMesh } from './upload'

/** Authored facility in the local east/up/south frame. Place the root at the
 * flat site's actual deck elevation. No terrain mesh or collision authority
 * is created here. Each pause leaves a part of it standing. Surface paint and flush lights leave the runway clear. */
export function* createPort(scene: Scene, theme = 'alpine', parent: TransformNode | null = null, survey?: Slices<void>) {
  const root = new TransformNode('Range 04 • planetary port', scene)
  root.parent = parent
  const flux: Flux = {
    time: 0,
    climate: theme === 'ice' ? 1 : theme === 'badlands' || theme === 'dune' ? 2 : 0,
  }
  const deck = yield* paving(scene, root, flux)
  yield
  const facilities = yield* fitting(scene, flux)
  yield
  const { works, yard, vents, routes } = yield* planningPort()
  yield
  if (survey) yield* survey
  const receiving = arrivals(scene,yard)
  const deliveries = yield* regionalTraffic(scene, yard, routes)
  const fleet = contact(scene, root, [...routes, ...deliveries])
  fleet.update(0)
  const standing = yield* raise(yard, root, facilities)
  const guidance = lighting(scene, root, works, vents, yard.movingLights)
  yield
  const lights = yield* bakingSite(scene, works.lamps)
  const nearby=practicals(flux,root,works.lamps,yard.movingLights.lamps)
  flux.texture = lights
  yield
  const range = yield* worksMesh(works, facilities.material, root, 'Range')
  webOf(scene)?.fix(range, new Float32Array(Matrix.Identity().m), portPaint(range))
  guidance.update(0, 0, 0)
  let time = 0
  return {
    root,
    receiving,
    routes,
    update(...args: Parameters<typeof guidance.update>) {
      if (time !== args[0]) {
        time = args[0]
        // All task light frequencies are integer milliradians per second.
        flux.time = time % (2 * Math.PI * 1000)
        fleet.update(time)
      }
      // Camera proximity still changes during a paused replay.
      standing.update(time, true)
      nearby()
      guidance.update(...args)
    },
    dispose() {
      root.dispose()
      facilities.dispose()
      lights.dispose()
      fleet.dispose()
      guidance.dispose()
      deck()
    },
  }
}
