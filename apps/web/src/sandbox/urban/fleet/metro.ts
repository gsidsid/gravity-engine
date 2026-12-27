import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { drawing } from './metroStock'
import { gear } from './metroGear'
import { shell } from './metroBody'
import { roof } from './metroRoof'

// 22 m coupler pitch, +X leading. Seat on the interline gallery at
// z = ±8 m and y = 0 m (standalone) or −14 m (below the motorway).
// Reverse the last cab by a half turn about Y. Door centres are at
// x = ±5.324 on both sides, sill 1.35 m above the running surface.
export function metroCar(g: Works, theme: PortTheme, lod: 0 | 1 | 2, cab: boolean) {
  const m = drawing(g,theme,lod,cab)
  gear(m)
  shell(m)
  roof(m)
}
