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
  if(company===3)crosswake({...base,hull:metal.satin(0xc6cfce),colour:metal.enamel(0x12465a),
    signal:metal.optic(0xb8f4e0),accent:metal.enamel(0x64d7c0)})
  if(company===5)meridian({...base,hull:metal.satin(0xc8c5c3),colour:metal.enamel(0x4b3864),
    signal:metal.optic(0xffe5d1),accent:metal.enamel(0xb58f73)})
  if(company===6)nearsun({...base,hull:metal.ceramic(0xded6be),colour:metal.enamel(0xc78824),
    signal:metal.optic(0xffdda2),accent:metal.enamel(0xb85121)})
}
