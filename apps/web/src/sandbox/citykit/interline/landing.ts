import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { commandYard } from '../fabric/command'
import { hands } from './section'
import { bank } from './landingBank'
import { plinth } from './landingDeck'
import { inspection } from './landingStair'
import { switchyard } from './landingYard'

/** The origin lies at station X=64 on P1's rail head. Place the A1
 * atrium on the same centre, with the ground of that drawing at +74.
 * Depth here is the distance from the rail head to the street. */
export function landing(g:Works,theme:PortTheme,detail:number,depth:number) {
  const d=commandYard(g,theme,detail)
  plinth(d)
  for(const s of hands)bank(d,-depth,s)
  inspection(d)
  switchyard(d)
}
