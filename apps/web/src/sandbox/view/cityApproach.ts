import { portAhead } from '../simulation/portCourse.ts'
import { sameChart } from '../simulation/stations.ts'
import { worldFor, type WorldKey } from '../simulation/worlds.ts'
import type { Tick } from '../simulation/schema.ts'
import { portTheme, type PortTheme } from '../berths/reserve.ts'

type Offer = { site: WorldKey, abandoned?: boolean, cancel?: () => void }
type Start = (theme: PortTheme, current: () => boolean) => Promise<(() => void) | undefined>

const start: Start = async (theme, current) => {
  const { prepareCity } = await import('./cityEntry.ts')
  if (current()) return prepareCity(theme)
}

/** The existing bounded atlas and catalogue worker can prepare a port
 * before its ground is needed. Never create a second scene, crew or
 * collision survey. The destination owns the offer once its chart arrives. */
export function cityApproach(load = start) {
  let pending: Offer | undefined
  let last = -Infinity, seen = -Infinity
  function clear() {
    if (pending) pending.abandoned = true
    pending?.cancel?.()
    pending = undefined
    last = seen = -Infinity
  }
  function watch(t: Tick) {
    const time = t.craft.state.time_s
    if (!t.setup.globe || t.air?.landed || t.air?.crashed || t.craft.impact) {
      if (pending) clear()
      return
    }
    if (time < last) clear()
    if (time < last + .5) return
    last = time
    const here = worldFor(t.setup)
    if (here?.port && !(t.setup.start === 'orbit' && !t.air)) {
      if (pending && !sameChart(pending.site.place, here.place)) clear()
      pending = undefined
      return
    }
    const site = portAhead(t, true)
    if (!site) {
      // Avoid tearing down a worker for a brief heading correction.
      if (pending && time > seen + 2) clear()
      return
    }
    if (pending && !sameChart(pending.site.place, site.place)) clear()
    seen = time
    if (pending) return
    const offer: Offer = pending = { site }
    void load(portTheme(site.theme), () => pending === offer).then(cancel => {
      if (offer.abandoned) cancel?.()
      else if (pending === offer) offer.cancel = cancel
    }).catch(() => {
      // The real arrival follows its ordinary module and worker paths.
    })
  }
  return { watch, clear }
}
