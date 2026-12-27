import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { commandYard } from '../../citykit/fabric/command'
import { connection } from './wing/framing'
import { interchange } from './wing/interchange'
import { exchange } from './wing/exchange'

/** Local to the centre of the wing slab. Only the glazed connection
 * extends through the slab's perimeter setback to the central terminal. */
export function wing(g: Works, theme: PortTheme, hand: 1 | -1, lod: 0 | 1 | 2) {
  const d = commandYard(g, theme, lod)
  const u = hand === 1 ? (theme === 'alpine' ? 246 : 325) : 321
  connection(d, hand, u)
  if (hand === 1) interchange(d, u)
  else exchange(d)
}
