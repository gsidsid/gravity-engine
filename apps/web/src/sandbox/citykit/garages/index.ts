import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { yard } from './yard'
import { roads } from './ramp'
import { threshold } from './threshold'
import { frame } from './structure'
import { tagCourt } from './thresholdFinish'
import { crown } from './upper'

/** The public court, vehicle handling equipment and roof share one lot. */
export function garage(g:Works,theme:PortTheme,family:number,detail:number){
  const b=yard(g,theme,family,detail)
  roads(b)
  const first=g.g.pos.length/3
  frame(b)
  threshold(b)
  tagCourt(g,first,b.v,theme)
  crown(b)
}
