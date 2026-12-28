import { portTheme } from '../../berths/reserve'
import { specify, standardOf } from '../../citykit/letterpress/measure'
import { architecture } from '../../port/sheets'
import { raise } from '../../port/raise'
import { worksMesh } from '../../port/upload'
import { finish } from '../../view/slices'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { type Motion, Yard } from '../../port/fabrication'
import { Works } from '../../port/kit'
import { signals } from '../../port/optics'
import { carriage, doors } from '../../dispatch/rollingStock'
import { service } from './service'
import { transferFleet } from './transfer'
import type { RegionTransit } from './region'
import { Rig, brake, diode, fore } from '../../motorpool/shop'
import { deck } from './structure'
import { terminals } from './stops'
import { fittings } from './plant'
import { bearings } from './bearings'
import { viaduct } from './piers'
import {
  intercityPlan,
  type IntercityPlan,
  type Ground,
  type Available,
  type IntercityLine,
} from './survey'

export { intercityNetwork, type IntercityNetwork } from './network'
export { intercityPlan, type IntercityPlan, type IntercityLine, type Station } from './survey'
export type Facilities = Pick<ReturnType<typeof architecture>, 'material' | 'apron' | 'street'>
export type Eye = { x: number; y: number; z: number }

export function trainsets(plan: IntercityPlan, yard: Yard, ice: boolean) {
  // Each car gets a fresh Works, including detailed replacements.
  const civic = standardOf(yard)
  const runs = plan.guides.flatMap((g, index) => [service(g, -1, index === 0), service(g, 1)])
  const groups: Motion[][] = [[], [], []]
  for (const { body } of runs)
    for (const [k, at] of body.entries()) groups[k === 0 ? 0 : k === body.length - 1 ? 2 : 1].push(at)
  for (const [i, tracks] of groups.entries()) {
    if (!tracks.length) continue
    const key = 'Intercity • service ' + i
    const type = i === 0 ? 'cab' : i === 2 ? 'reverse' : 'saloon'
    yard.motion(
      key,
      (g) => {
        carriage(specify(g, civic), ice, type, false)
        // The vehicle kit provides a fixed pair of headlights. The cars
        // on this route work both ways, so assign those optics below.
        if (type !== 'saloon')
          for (let j = g.lamps.length - 1; j >= 0; j--)
            if (g.lamps[j].at[2] > 11.7) g.lamps.splice(j, 1)
      },
      ...tracks,
    )
    yard.detail(key, (g) => carriage(specify(g, civic), ice, type, true), 111)
  }
  for (const j of [0, 1]) {
    const tracks = runs.flatMap((run) => run.doors[j])
    if (!tracks.length) continue
    const key = 'Intercity • door ' + j,
      hand = j ? 1 : -1
    yard.motion(key, (g) => doors(g, ice, hand, false), ...tracks)
    yard.detail(key, (g) => doors(g, ice, hand, true), 111)
  }
  if (runs.length)
    for (const cab of ['head', 'tail'] as const) {
      const head = cab === 'head'
      yard.motion(
        'Intercity • ' + cab + ' signals',
        (g) => {
          const r = new Rig(g, 'carrier', { detail: 'road' })
          const y = ice ? 1.85 : 1.47
          for (const x of [-1.413, 1.413]) {
            for (const [w, h, b] of [
              [0.35, 0.037, 0.111],
              [0.16, -0.089, 0.059],
            ])
              r.strip([x - w, y + h, 11.71], [x + w, y + h, 11.71], fore, b, head ? diode : brake)
            g.lamp([x, y + 0.039, 11.739], head ? 0xdceefd : 0xea4f32, head ? 1.18 : 0.89)
          }
        },
        ...runs.map((run) => run[cab]),
      )
    }
  return runs
}

export function intercity(...args: Parameters<typeof raiseIntercity>) {
  return finish(raiseIntercity(...args))
}

export function* raiseIntercity(
  scene: Scene,
  parent: TransformNode,
  lines: readonly IntercityLine[] | IntercityPlan,
  ground: Ground,
  clear: Available,
  facilities?: Facilities,
  region = 'alpine',
  work = new Works(),
  transfer?: RegionTransit,
) {
  const root = new TransformNode('Intercity • passenger railway', scene)
  root.parent = parent
  // Near cab, signalling deck and every lower detail level share the
  // same depth convention, regardless of vehicle drive attributes.
  root.metadata = { ...root.metadata, intercityTrack: true }
  const plan = 'guides' in lines ? lines : intercityPlan(lines, ground, clear)
  const flux = { time: 0, climate: region === 'ice' ? 1 : region === 'badlands' ? 2 : 0 }
  const atlas = facilities ? undefined : architecture(scene, flux)
  const materials = facilities ?? atlas!
  const yard = specify(new Yard(work), portTheme(region))
  const supports = plan.guides.map((guide) => bearings(guide, ground, clear))
  yield
  viaduct(yard, supports)
  const shoe = region === 'ice' ? 1.68 : 1.859
  terminals(yard, plan.guides, shoe)
  yield
  const nearby = fittings(plan.guides, supports, root, materials.material, shoe)
  yield
  const runs = trainsets(plan, yard, region === 'ice')
  if (transfer) transferFleet(yard, transfer, runs, region)
  yield
  for (const g of plan.guides) {
    const span = deck(g, shoe)
    yield
    yield* worksMesh(span, materials.material, root, 'Intercity • dual rail')
  }
  const standing = yield* raise(yard, root, materials)
  // Lamps on the civil guide follow the curved chart, just as the
  // dual rail, station roofs and moving vehicle skins do.
  const lights = signals(scene, root, work, yard.movingLights, true)
  return {
    root,
    stations: plan.stations,
    supports,
    runs,
    update(time: number, eye: Eye) {
      flux.time = time % (2 * Math.PI * 1000)
      nearby(eye)
      standing.update(time, true)
      lights.update(time)
    },
    dispose() {
      lights.dispose()
      root.dispose(false, false)
      atlas?.dispose()
    },
  }
}
