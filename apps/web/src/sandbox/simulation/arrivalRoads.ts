import { add, mag, mu, scale } from './frames.ts'
import { RADIUS, type Setup, type Tick } from './schema.ts'
import { reseat } from './stations.ts'
import { worldFor, type WorldKey } from './worlds.ts'
import { packageKey, roadSite } from './roadPlan.ts'
import plans, { type Release } from './releasePlans.ts'
import { prepareRelease, releasedCity, releasedRoads } from './releasedRoads.ts'

// Estimate only which release file to read. The actual flight, including
// which station owns it and when the chart changes, uses reseat in pilot().
function approaching({ setup, craft }: Tick) {
  const state = craft.state
  const r = mag(state.position_m), g = mu/(r*r*r)
  for (const dt of [0, 6, 18, 36]) {
    // Short ballistic arc in the inertial frame. reseat applies body spin.
    const position_m = add(scale(state.position_m, 1-.5*g*dt*dt), scale(state.velocity_m_s, dt))
    const estimate = { ...state, position_m, time_s: state.time_s+dt }
    const next = reseat(setup, estimate, mag(position_m)-RADIUS)
    if (next === setup) continue
    const site = roadSite(worldFor(next))
    if (site) return site
  }
}

export type Packet = { key: string, city?: Uint8Array, roads?: Float64Array }

/** Hold at most one candidate outside WASM. A prediction never selects a
 * world or replaces the simulator's one-shot LAID and READY slots. */
export function arrivalRoads(ready: Promise<unknown>) {
  type Entry = { key: string, cancel: AbortController, data: Promise<Packet> }
  let held: Entry | undefined, check = 0, until = 0, trialled = ''
  function release() {
    held?.cancel.abort()
    held = undefined
  }
  function request(site: WorldKey) {
    const key = JSON.stringify(site)
    if (held?.key === key) return held
    const baked = packageKey(site)
    const plan = plans?.[baked]
    if (!plan) return
    release()
    const cancel = new AbortController()
    const read = (entry: Release) => Promise.all([
      releasedCity(baked,ready,cancel.signal,entry).catch(() => undefined),
      releasedRoads(baked,ready,cancel.signal,entry).catch(() => undefined),
    ]).then(([city,roads]) => ({ key, city, roads }))
    const data: Promise<Packet> = 'prepare' in plan
      ? prepareRelease(plan,cancel.signal).then(entry => entry && !cancel.signal.aborted ? read(entry) : { key })
      : read(plan)
    return held = { key, cancel, data }
  }
  function consume(site: WorldKey) {
    const entry = request(site)
    return entry?.data.then(packet => {
      if (entry.cancel.signal.aborted) throw new DOMException('Arrival cancelled', 'AbortError')
      held = undefined
      return packet
    })
  }
  return {
    reset() {
      release()
      check = 0
      trialled = ''
    },
    /** A dedicated predictor gets snapshots, never a reset or the live
     * worker's WASM state. Keep only its last port key between trials. */
    trial(t: Tick) {
      if (!plans) return
      const port = roadSite(worldFor(t.setup)) ?? (t.setup.globe ? approaching(t) : undefined)
      const key = port ? JSON.stringify(port) : ''
      if (key === trialled) return
      trialled = key
      if (port) return consume(port)
    },
    watch(t: Tick) {
      if (!plans || !t.setup.globe) return
      const time = t.craft.state.time_s
      if (time < check) return
      check = time+.5
      const here = worldFor(t.setup)
      if (here?.port || here?.town || t.air?.landed || t.craft.impact) {
        release()
        return
      }
      const site = approaching(t)
      if (!site) {
        if (time > until) release()
        return
      }
      until = time+36
      return request(site)?.data
    },
    /** Only an actual chart change can wait for a late package. Reuse a
     * prediction or start the correct download on a time jump. A replaced
     * load must not wake up and procedurally build the abandoned city. */
    take(setup: Setup, previous?: Setup) {
      if (!plans) return
      const site = roadSite(worldFor(setup))
      if (!site) return
      if (previous && JSON.stringify(roadSite(worldFor(previous))) === JSON.stringify(site)) return
      return consume(site)
    },
  }
}
