import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { regeneration } from './pharmacy'
import { drive } from './drive'
import { optics } from './freight'
import { plate } from './plate'

/** Six revolving subjects in two campaigns per brand. The optical field
 * raises each local y minimum to the surveyed projection datum. */
export function product(works:Works,theme:PortTheme,row:number) {
  const p=plate(works)
  if(row%3===0)regeneration(p,theme,row>=3)
  else if(row%3===1)drive(p,theme,row>=3)
  else optics(p,theme,row>=3)
  return p.strokes
}
