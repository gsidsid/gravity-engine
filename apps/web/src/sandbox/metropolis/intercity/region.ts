import { beforeCapital } from '../../urban/chart'
import stock from '../../urban/stock.json' with { type: 'json' }
import type { LandData } from '../../land/field'
import type { SitePlan } from '../../simulation/sites'
import { finish } from '../../view/slices'
import { stationAccessSteps, type Collision } from '../concourse/access'
import { stationDesign, surveyConcourse, type Interchange } from '../concourse/survey'
import { networkSteps } from './network'
import { bearings } from './bearings'
import { deckHalf } from './survey'

// Pure surveys are also used by the worker contact snapshot. No camera,
// rendering distance, simulation time or Babylon state affects the result.
export function* surveyTransitSteps(data: LandData, site: SitePlan) {
  // Worker snapshots return stationLots and stationBoxes for the rest of
  // the world. Planning a station against its own previous output would
  // exclude it on the very next load. Keep both out of the source chart.
  const { stationLots: _lots, stationBoxes: _boxes, ...source } = beforeCapital(site)
  const base = {...data,site:source}
  const network = yield* networkSteps(base, source)
  yield
  const stations: Interchange[] = []
  for (const stop of network.stations) {
    const report = surveyConcourse(stop, stationDesign(data, stop), network.ground)
    if (!report.fit) throw Error('Inconsistent platform grade at ' + stop.line + '/' + stop.stop)
    stations.push(report.site)
  }
  yield
  const access = yield* stationAccessSteps(data, source, network, stations, stock)
  yield
  return { network, stations, access }
}
export function surveyTransit(data: LandData, site: SitePlan) {
  return finish(surveyTransitSteps(data, site))
}
export type RegionTransit = ReturnType<typeof surveyTransit>

/** Segment-oriented solid volumes in metres. Sine is negative here because
 * a contact rotates the query back into the local frame. Never use the box
 * of an entire curved guideway: the space underneath it stays passable. */
export function transitContact(data: LandData, site: SitePlan) {
  const { network, stations, access } = surveyTransit(data, site)
  const boxes: Collision[] = [...access.collisions]
  const routes = network.guides.map((guide) => {
    const path: [number, number, number][] = []
    // At 18 m chords even a 600 m curve leaves less than 7 cm of sag.
    const segments = Math.ceil(guide.length / 18)
    for (let i = 0; i <= segments; i++) {
      const p = guide.at((guide.length * i) / segments)
      if (i) {
        const [x, y, z] = path[i - 1],
          dx = p.x - x,
          dz = p.z - z,
          length = Math.hypot(dx, dz)
        boxes.push([
          (x + p.x) / 2,
          (z + p.z) / 2,
          length / 2 + 0.19,
          deckHalf + 0.15,
          Math.min(y, p.y) - 2.38,
          Math.abs(y - p.y) + 2.42,
          dx / length,
          -dz / length,
        ])
      }
      path.push([p.x, p.y, p.z])
    }
    const supports = bearings(guide, network.ground, network.clear)
    for (const { at, feet } of supports) {
      for (const p of feet) {
        boxes.push([p.x, p.z, 1.55, 2.68, p.bottom, at.y - p.bottom - 4.45, at.c, -at.s])
      }
      const a = feet[0].offset,
        b = feet.at(-1)!.offset,
        mid = (a + b) / 2
      boxes.push([
        at.x - at.s * mid,
        at.z + at.c * mid,
        1.32,
        feet.length === 1 ? 4.56 : (b - a) / 2 + 2.44,
        at.y - 4.67,
        2.51,
        at.c,
        -at.s,
      ])
    }
    return { path, stops: guide.stations.map((s) => s.distance) }
  })
  return { theme: data.theme, seed: data.seed, routes, stations, boxes, lots: access.lots, courts: access.courts }
}
