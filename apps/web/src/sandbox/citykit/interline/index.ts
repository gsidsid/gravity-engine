import type { Trace } from '../mobility/abrasion/places'
import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { drawing, hands } from './section'
import { road } from './road'
import { gallery } from './gallery'
import type { GateCut } from '../garages/portPlan'

/** A 64 m continuous viaduct. +X follows the centreline, the surveyed
 * roadway or standalone rail head is Y=0. Modes 1, 2 and 3 respectively
 * carry a trunk, a trunk over a metro and the two-lane service road.
 * Mode 4 places only the same metro gallery on the upper datum. */
export function interline(g: Works, theme: PortTheme, detail: number | 'outline', mode: number, wear=0, event?:Trace, gap?:GateCut) {
  const level = detail === 'outline' ? 0 : detail
  const outline = detail === 'outline' && !gap && !wear && !event
  for (const hand of hands) {
    const d = drawing(g, theme, level, hand, outline)
    if (mode !== 4) road(g, d, mode === 3, mode === 2, wear,
      level&&wear===0&&event?.hand===hand?event:undefined,hand===-1&&mode===1?gap:undefined)
    if (mode === 2 || mode === 4) gallery(d, mode === 2)
  }
}
