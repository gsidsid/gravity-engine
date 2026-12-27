import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { clinic } from './pharmacy'
import { drive } from './drive'
import { locked } from './freight'
import { plate } from './plate'

/** Full product masters at exhibition scale. Local y is measured from the
 * centre of the projected field and +z is the front of the packaging. */
export function product(works:Works,theme:PortTheme,row:number) {
  const p=plate(works)
  if(row%3===0)clinic(p,theme,row>=3)
  else if(row%3===1)drive(p,theme,row>=3)
  else locked(p,theme,row>=3)
  return p.strokes
}
