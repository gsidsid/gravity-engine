import type { Tick } from '../simulation/schema.ts'
import { access, dockTime, serviceFrame } from './operations.ts'

// The worker can refresh trees or instruments on a stopped ship, returning
// another copy of the same contact. An accepted jump or restore calls cancel
// explicitly, including a reset onto the exact same stand.
function sameContact(a: Tick, b: Tick) {
  if (a === b) return true
  const p = a.setup, q = b.setup, x = a.craft.state, y = b.craft.state
  return p.mission === q.mission && p.stand === q.stand && p.seed === q.seed &&
    p.globe === q.globe && p.day === q.day && p.place?.[0] === q.place?.[0] && p.place?.[1] === q.place?.[1] &&
    x.time_s === y.time_s && x.position_m.every((value, i) => value === y.position_m[i])
}

/** One per simulator. Parked physics stays on its supported deck throughout.
 * The caller sends depart immediately if begin returns false, otherwise once
 * when frame returns true. Keep the doors open until the worker replies. */
export function createDeparture() {
  let last: Tick | undefined
  let phase: 'parked' | 'opening' | 'clear' | 'sent' = 'parked'

  function cancel() {
    if (last && phase !== 'parked') serviceFrame(last, 0, false)
    phase = 'parked'
    last = undefined
  }
  function bind(t: Tick) {
    if (last && !sameContact(last, t)) cancel()
    if (last && last !== t) serviceFrame(t, 0, false, phase !== 'parked', last)
    last = t
  }
  function begin(t: Tick) {
    if (!t.air?.landed) return false
    bind(t)
    if (phase !== 'parked') return true
    const lane = access(t, dockTime(t))
    if (!lane?.inside) return false
    serviceFrame(t, 0, false, true)
    if (lane.open === 1 && lane.lift === 0) {
      phase = 'sent'
      return false
    }
    phase = 'opening'
    return true
  }
  function frame(t: Tick, dt: number, advance: boolean) {
    if (!t.air?.landed || !t.air.environment) {
      if (last) cancel()
      return false
    }
    bind(t)
    const moving = advance && dt > 0 && phase !== 'sent'
    const position = serviceFrame(t, dt, moving, phase !== 'parked')
    if (!moving || position !== 0) return false
    // Present one frame at the lower stop with the roof fully retracted
    // before allowing the first powered simulation interval.
    if (phase === 'opening') phase = 'clear'
    else if (phase === 'clear') {
      phase = 'sent'
      return true
    }
    return false
  }
  return { begin, frame, cancel, get active() { return phase === 'opening' || phase === 'clear' } }
}
