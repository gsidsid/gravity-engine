import type { LandData } from '../land/field.ts'
import type { SitePlan } from '../simulation/sites.ts'
import { between, sameChart } from '../simulation/stations.ts'
import { portSeen, type WorldKey } from '../simulation/worlds.ts'

/** A chart can look onto another port with an entirely different layout. Its
 * road clearances, visual footprint and bearing must all refer to that port.
 * Reuse a standing terminal only when it is the same site. */
export function neighborOf(chart: WorldKey, host: WorldKey) {
  const world = portSeen(chart)
  if (!world || world.theme === 'ocean') return
  const home =
    host.port &&
    world.theme === host.theme &&
    world.seed === host.seed &&
    world.globe === host.globe &&
    sameChart(world.place, host.place)
  // Two charts are turned against each other, especially near the poles.
  const to = between(world.place, chart.place)
  const [x, z] = to(0, 0),
    [u, v] = to(1000, 0),
    length = Math.hypot(u - x, v - z)
  if (!(length > 0 && Number.isFinite(length))) return
  const { theme, seed, place } = world
  return {
    home,
    world,
    x,
    z,
    cos: (u - x) / length,
    sin: (v - z) / length,
    land(plan: SitePlan): LandData['town'] {
      return { theme, seed, port: true, place, districts: plan.districts, roads: plan.roads }
    },
  }
}
