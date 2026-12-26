import { practicals } from './practicals'
import { arrivals } from '../berths/index'
import { regionalTraffic } from './feeder'
import { servicing } from './servicing'
import { freightYard, terminalSigns } from './wharf'
import { handling } from './handling'
import { traffic, contact } from './traffic'
import { bakeSite, type Flux } from './irradiance'
import { city } from './city'
import { logistics } from './logistics'
import { Yard } from './fabrication'
import { terrainBlocks, railways } from './foundations'
import { exchange } from './exchange'
import { freighterGate } from './gate'
import { liftComplex } from './lifters'
import { barriers, transfer } from './industry'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { weighStations } from '../dispatch/scales'
import type { Scene } from '@babylonjs/core/scene'
import { paving } from './paving'
import { webOf } from '../light/web'
import { Matrix } from '@babylonjs/core/Maths/math.vector'
import { architecture, portPaint, Works, cream, safety, oxide, tile, carbon, blue, steel } from './kit'
import { hangar } from './halls'
import { offices, tower } from './terminal'
import { fuel, depot } from './freight'
import { motor, type MotorRole } from '../motorpool/index'
import { beacons, lighting } from './guidance'

import { blocks, halls, control, vehicles, signs } from './layout'

function campus(g: Works) {
  for (const [s, x, z, w, d, h, open] of halls) hangar(g, s, x, z, w, d, h, open)
  for (const [x, z, w, d, h, s] of blocks) offices(g, x, z, w, d, h, s)
  fuel(g)
  transfer(g)
  barriers(g)
  tower(g, ...control)
  g.box(steel, [131, 6.7, -34], [15, 1.467, 7.174])
  g.box(blue, [131, 9, -34], [14.71, 3.792, 6.618])
  g.box(cream, [131, 11, -34], [16.13, 0.511, 7.162])
  for (const s of [-1, 1]) {
    const z = -34 + s * 3.361
    g.sheet(
      tile.windows,
      0xffffff,
      [
        [124, 10.32, z],
        [138, 10.32, z],
        [138, 7.763, z],
        [124, 7.763, z],
      ],
      [0, 0, s],
    )
  }
  depot(g)
  for (const [x, z] of signs) {
    const s = Math.sign(x)
    g.box(carbon, [x, 0.618, z], [1.2, 1.219, 4.143])
    g.face(tile.checker, x - 0.611 * s, 0.641, z, 3.922, 0.827, -s)
  }
}

/** Geometry and motion can be inspected without a canvas or GPU. */
export function planPort() {
  const works = new Works()
  campus(works)
  const yard = new Yard(works)
  // The same cab and payload in multiple parking bays share one upload.
  // Use a low roof kit under the 3.6 m authored obstruction envelopes.
  const dispatch: MotorRole[] = ['tug', 'crane', 'service', 'cargo']
  for (const [x, z, s, c, t] of vehicles) {
    const role = t === 1 ? 'tanker' : c === 2 && x < 0 ? 'cargo' : dispatch[c]
    const paint = [cream, safety, oxide, blue][c]
    const name = 'Apron • ' + role + ' ' + c
    const setup = { paint, variant: c, heightLimit: 3.57 }
    yard.order(name, (g) => motor(g, role, { ...setup, detail: 'road' }), [x, 0, z, s === 1 ? 0 : 2])
    yard.detail(name, (g) => motor(g, role, setup), 55)
  }
  terrainBlocks(yard)
  freighterGate(yard)
  handling(yard)
  freightYard(yard)
  terminalSigns(yard)
  exchange(yard)
  city(yard)
  liftComplex(yard)
  servicing(yard)
  railways(yard)
  const vents = logistics(yard)
  const routes = traffic(yard)
  weighStations(yard, routes)
  beacons(works)
  return { works, yard, vents, routes }
}

/** Authored facility in the local east/up/south frame. Place the root at the
 * flat site's actual deck elevation. No terrain mesh or collision authority
 * is created here. Surface paint and flush lights leave the runway clear. */
export function createPort(scene: Scene, theme = 'alpine') {
  const root = new TransformNode('Range 04 • planetary port', scene)
  const flux: Flux = {
    time: 0,
    climate: theme === 'ice' ? 1 : theme === 'badlands' || theme === 'dune' ? 2 : 0,
  }
  const deck = paving(scene, root, flux)
  const facilities = architecture(scene, flux)
  const { works, yard, vents, routes } = planPort()
  const receiving = arrivals(scene,yard)
  const deliveries = regionalTraffic(scene, yard, routes)
  const fleet = contact(scene, root, [...routes, ...deliveries])
  fleet.update(0)
  yard.build(root, facilities)
  const guidance = lighting(scene, root, works, vents, yard.movingLights)
  const lights = bakeSite(scene, works.lamps)
  const nearby=practicals(flux,root,works.lamps,yard.movingLights.lamps)
  flux.texture = lights
  const range = works.upload(facilities.material, root, 'Range')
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
      yard.update(time, true)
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
