import type { Setup, Tick } from './schema.ts'
import { approachSeconds, portAhead } from './portCourse.ts'
import { worldFor, type WorldKey } from './worlds.ts'
import { packageKey, roadSite } from './roadPlan.ts'
import plans, { type Release } from './releasePlans.ts'
import { prepareRelease, releasedCity, releasedRoads } from './releasedRoads.ts'

export type Packet = { key: string, city?: Uint8Array, roads?: Float64Array }

/** Hold at most one candidate outside WASM. A prediction never selects a
 * world or replaces the simulator's one-shot LAID and READY slots. */
export function arrivalRoads(ready: Promise<unknown>) {
  type Entry = { key: string, cancel: AbortController, data: Promise<Packet>, arriving?: () => void }
  let held: Entry | undefined, check = 0, until = 0, trialled = ''
  function release() {
    held?.cancel.abort()
    held = undefined
  }
  function request(site: WorldKey, ahead = false) {
    const key = JSON.stringify(site)
    if (held?.key === key) return held
    const baked = packageKey(site)
    const plan = plans?.[baked]
    if (!plan) return
    release()
    const cancel = new AbortController()
    let arriving: (() => void) | undefined
    const needed = ahead ? new Promise<void>(resolve => { arriving = resolve }) : undefined
    const read = (entry: Release) => Promise.all([
      releasedCity(baked,ready,cancel.signal,entry).catch(() => undefined),
      releasedRoads(baked,ready,cancel.signal,entry,needed).catch(() => undefined),
    ]).then(([city,roads]) => ({ key, city, roads }))
    const data: Promise<Packet> = 'prepare' in plan
      ? prepareRelease(plan,cancel.signal).then(entry => entry && !cancel.signal.aborted ? read(entry) : { key })
      : read(plan)
    return held = { key, cancel, data, arriving }
  }
  function consume(site: WorldKey) {
    const entry = request(site)
    entry?.arriving?.()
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
      const port = roadSite(worldFor(t.setup)) ?? portAhead(t)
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
      const occupied = (here?.port || here?.town) && !(t.setup.start === 'orbit' && !t.air)
      if (occupied || t.air?.landed || t.air?.crashed || t.craft.impact) {
        release()
        return
      }
      const site = portAhead(t)
      if (!site) {
        if (time > until) release()
        return
      }
      until = time + approachSeconds
      return request(site, true)?.data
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
