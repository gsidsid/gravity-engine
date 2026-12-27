import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { casework } from './frame.ts'
import { housing } from './housing.ts'
import { installation } from './installation.ts'
import { drawing } from './stock.ts'
import type { Hall } from './survey.ts'

/** One occupied transfer and one full exhibition at every distance.
 * Drawing 14 keeps the existing high-street transfer and entrance.
 * Two wide high precincts instead carry a covered shopping colonnade. */
export function showroom(g:Works,theme:PortTheme,h:Hall,lod:number,plinth=0) {
  const d=drawing(g,theme,h,lod)
  housing(d,plinth)
  casework(d)
  installation(d)
}
