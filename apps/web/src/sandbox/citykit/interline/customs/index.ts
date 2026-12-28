import type { PortTheme } from '../../../berths/reserve'
import type { Works } from '../../../port/kit'
import { yard } from '../../../urban/admiralty/works'
import type { Control } from '../../mobility/approach'
import { toll } from './toll'
import { security } from './security'

/** Origin on the wearing course, +X outbound. All passages are open.
 * The two facilities operate as free-flow camera and transponder checks. */
export function control(g:Works,theme:PortTheme,lod:number,kind:Control){
  const d=yard(g,theme,lod)
  if(kind==='toll')toll(d)
  else security(d)
}
