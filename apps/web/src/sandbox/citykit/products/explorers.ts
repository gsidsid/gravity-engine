import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { nearsun } from './nearsun'
import { meridian } from './meridian'
import { crosswake } from './crosswake'

/** Static gallery articles. +Z faces the showcase. The shoes stand on y=0,
 * and all exterior fittings lie inside the full 36 × 44 × 13.5 m envelope. */
export function explorer(g:Works, theme:PortTheme, company:3|5|6, detail:number){
  const base={g,t:g.g,theme,detail}
  if(company===3)crosswake({...base,hull:metal.ceramic(0x949d97),colour:metal.enamel(0x223e47),
    signal:metal.optic(0x87c4b3),accent:metal.enamel(0x548e82)})
  if(company===5)meridian({...base,hull:metal.ceramic(0x948e85),colour:metal.carbon(0x453740),
    signal:metal.optic(0xd5c7af),accent:metal.enamel(0x9e7b59)})
  if(company===6)nearsun({...base,hull:metal.ceramic(0xa89c80),colour:metal.carbon(0x51483b),
    signal:metal.optic(0xd6b379),accent:metal.enamel(0xa5682c)})
}
