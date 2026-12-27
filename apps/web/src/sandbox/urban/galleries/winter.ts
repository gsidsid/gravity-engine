import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { setting } from './winter/setting'
import { floors } from './winter/floors'
import { roofs } from './winter/roofs'
import { gardens } from './winter/gardens'
import { shops } from './winter/shops'

/** One 64 m bay of the sunken street. The sheltered public walk runs
 * continuously along the negative-Z wall, above the court and its stalls. */
export function winter(g: Works, theme: PortTheme, kind: number, lod: 0 | 1 | 2) {
  const hall = setting(g, theme, kind, lod)
  floors(hall)
  roofs(hall)
  gardens(hall)
  shops(hall)
}
