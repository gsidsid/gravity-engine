import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { yard } from '../../urban/admiralty/works'
import { stayForm } from './staySurvey.ts'
import { cradle } from './stayCradle'
import { mast } from './stayMast'
import { snowshed } from './stayFrost'
import { foundrySpan } from './stayCopper'
import { web } from './stayWeb'

/** Origin at the upper motor floor of the A1 bay. The road starts at
 * X=21, the lower apron closes at X=-34 and the first conventional
 * bearing sits at (span,rise,0). The bay has no ground bearing. */
export function stay(g:Works,theme:PortTheme,detail:number,span:number,rise:number,depth:number){
  const d=yard(g,theme,detail),f=stayForm(span,rise,depth)
  cradle(d,f)
  if(d.ice)snowshed(d,f)
  else if(d.dry)foundrySpan(d,f)
  else {
    web(d,f)
    mast(d,f)
  }
}

export { stayBoxes } from './staySurvey.ts'
