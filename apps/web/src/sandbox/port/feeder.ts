import type { Scene } from '@babylonjs/core/scene'
import { serviceLanes, dispatch } from '../districts/serviceRoad'
import { roadbed } from '../districts/roadbed'
import { circuits, laneDistance } from '../copper/plan'
import type { LandData } from '../land/field'
import type { Motion, Yard } from './fabrication'
import { assignVehicle } from './traffic'
import { timetable } from './schedule'
import { finish } from '../view/slices'
import { dutyOf } from '../dispatch/duties'
import { lineHaul } from './linehaul'
import type { Terminal } from '../motorpool/index'

// The Copper perimeter is a working crossing. Its service traffic
// repeats on a known timetable. Wait for measured road clearance, and
// use that timetable's own period so the windows never drift on replay.
function copperCrossing(tracks: readonly Motion[]) {
  const index = 2
  const [loop, speed, count] = circuits[index]
  const start = circuits.slice(0, index).reduce((n, c) => n + c[2], 0)
  const actors = tracks.slice(start, start + count)
  const period = dutyOf(actors[0])?.period ?? timetable(loop, speed).period
  return {
    period,
    distance: (x: number, z: number) => laneDistance(loop, x, z),
    clear(time: number, x: number, z: number, radius: number) {
      for (const at of actors) {
        const [u, , v] = at(time)
        if ((u - x) ** 2 + (v - z) ** 2 < radius ** 2) return false
      }
      return true
    },
  }
}

/** Traffic on real inter-district links is separate from the local
 * numbered circuits. Vehicle selection does not depend on the seed. */
export function regionalTimetable(...input: Parameters<typeof scheduling>) {
  return finish(scheduling(...input))
}
function* scheduling(data: LandData, inner: readonly Motion[]) {
  const ring = data.theme === 'badlands' ? copperCrossing(inner) : undefined
  const jobs: NonNullable<ReturnType<typeof dispatch>>[] = []
  for (const [i, lane] of (yield* serviceLanes(data)).entries()) {
    yield
    const job = dispatch(lane, i, ring)
    if (job) jobs.push(job)
  }
  return jobs
}

export function* regionalTraffic(scene: Scene, yard: Yard, inner: readonly Motion[]) {
  const data = roadbed(scene)
  if (!data) return []
  const site: Terminal = data.theme === 'ice' ? 'frost' : data.theme === 'badlands' ? 'copper' : 'range'
  const jobs = yield* scheduling(data, inner)
  const routes: Motion[] = []
  for (const [i, job] of jobs.entries()) {
    const large = job.lane.hand > 0
    const load = (i + (data.seed >>> 0)) % 3
    const key = 'Interchange • ' + (large ? 'freight' : 'courier') + ' ' + load
    let when = Number.NaN
    let position: ReturnType<typeof job.at>
    const sample = (time: number) => {
      if (time !== when) {
        position = job.at(time)
        when = time
      }
      return position
    }
    const at: Motion = (time) => sample(time).pose
    assignVehicle(
      at,
      large ? 'carrier' : 'tug',
      (time) => {
        const p = sample(time)
        return [p.s, p.yaw]
      },
      undefined,
      site,
      true,
    )
    yard.motion(key, (g) => lineHaul(g, site, large, load, false), at)
    yard.detail(key, (g) => lineHaul(g, site, large, load, true), 108)
    routes.push(at)
  }
  return routes
}
