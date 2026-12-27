import { rain } from './setbacks/filters'
import type { Drawing } from './drawing'
import type { Wing } from './sections'
import type { fabrication } from './terraces'
import { leaseOf } from './setbacks/allocations'
import { fit } from './setbacks/deck'
import { orchard } from './setbacks/gardens'
import { bath } from './setbacks/baths'
import { collectors, lightCourt, stacks, airStation } from './setbacks/industrial'
import { dining } from './setbacks/verandas'
import { walk } from './setbacks/galleries'

// A lower roof is an extension of the occupier's floor. Preserve a free
// maintenance route even when only a drainage scupper fits on the return.
export function setback(
  s: Drawing,
  wing: Wing,
  plot: ReturnType<typeof fabrication>,
  headroom: number,
) {
  const H = Math.min(headroom - 0.23, 4.411)
  if (H < 1.622 || plot.width < 3.734 || plot.length * plot.width < 64) return
  const d = fit(s, plot, H)
  const { a, b } = d
  const use = leaseOf(s, wing)
  if (use === 'solar' && b > 1.31) return collectors(d)
  if (use === 'coil' || use === 'air') return airStation(d, use === 'coil')
  if (use === 'daylight') return lightCourt(d)
  if ((use === 'kiln' || use === 'stack') && a >= 4.2) return stacks(d, use === 'kiln')
  if (use === 'grow' || use === 'orchard') return orchard(d, use === 'grow')
  if (use === 'pool' && a >= 12 && b >= 8) return bath(d)
  if (use === 'dining' && b >= 3.64 && a >= 5.512 && !s.cold) return dining(d)
  if (use === 'dining' && s.cold) return orchard(d, true)
  if (use === 'dry' || use === 'walk' || use === 'dining') return walk(d, use === 'dry')
  return rain(d)
}
