import { add, dot, mag, mu, scale } from './frames.ts'
import { RADIUS, type Tick } from './schema.ts'
import { arrival, reseat } from './stations.ts'
import { worldFor } from './worlds.ts'
import { roadSite } from './roadPlan.ts'
import { homeSeed } from './home.ts'

export const approachSeconds = 36

/** Short, rotating-ground preview shared by the simulation and drawing
 * workers. Only the real pilot can change the chart. A neighbour already
 * needs surveyed road cuts, but wait for a crossing of the port itself
 * before reserving an entire catalogue of street models. */
export function portAhead({ setup, craft, air }: Tick, buildings = false) {
  if (!setup.globe || setup.seed !== undefined && setup.seed !== homeSeed ||
      air?.landed || air?.crashed || craft.impact) return
  const state = craft.state
  const r = mag(state.position_m), speed = mag(state.velocity_m_s)
  if (!(r > 0 && Number.isFinite(r + speed + state.time_s))) return
  // An orbital start can carry an old chart for navigation. Only a
  // projected entry into the column may spend resources on that chart.
  const orbital = setup.start === 'orbit' && !air
  const ceiling = orbital ? 120000 : arrival
  const climb = dot(state.position_m, state.velocity_m_s) / r
  if (r - RADIUS + Math.min(0, climb) * approachSeconds - 5 * approachSeconds ** 2 > ceiling) return
  const g = mu / (r * r * r)
  // Limit gaps across a fast approach to roughly one third of the
  // province. Slow pilots need only three segments. Never walk a route
  // of arbitrary length, including after a warp or a restored save.
  const steps = Math.min(12, Math.max(3, Math.ceil(speed * approachSeconds / 36000)))
  for (let i = 0; i <= steps; ++i) {
    const dt = i * approachSeconds / steps
    const position_m = add(scale(state.position_m, 1 - .5 * g * dt * dt), scale(state.velocity_m_s, dt))
    const altitude = mag(position_m) - RADIUS
    if (altitude > ceiling) continue
    const next = reseat(setup, { ...state, position_m, time_s: state.time_s + dt }, altitude)
    if (next === setup && !orbital) continue
    const world = worldFor(next)
    if (world?.port || (!buildings && world?.town)) return roadSite(world)
  }
}
