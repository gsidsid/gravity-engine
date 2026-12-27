import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import { layouts } from './vaults/plans'
import { bay, building } from './vaults/station'
import { quarters } from './vaults/facade'
import { gallery } from './vaults/gallery'
import { services } from './vaults/services'
import { passages } from './vaults/passages'

// The two flanking cores register at both bearing levels. A second
// district can hang directly from the first in either orientation.
export function vault(g: Works, theme: PortTheme, style: number, lod: number) {
  const b = building(g, theme, style, lod)
  for (const station of layouts[style]) {
    const room = bay(b, station)
    quarters(room)
    if (b.mid && room.sill) gallery(room)
    if (b.mid && room.lo > -64) services(room)
  }
  if (b.mid) passages(b)
}
