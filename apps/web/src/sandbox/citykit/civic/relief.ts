import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { dust } from './reliefCopper.ts'
import { bench,sign } from './reliefFrame.ts'
import { winter } from './reliefFrost.ts'
import { rain } from './reliefRange.ts'

// FIRST AID site. The cabinet and emergency telephone are installed
// by the porch catalogue on the existing foundations. All structure
// ahead of their service route stays above 2.84 m or at the sides.
export function relief(g:Works,theme:PortTheme,level:number,word:string){
  const a=bench(g,theme,level)
  if(theme==='ice')winter(a)
  else if(theme==='badlands')dust(a)
  else rain(a)
  sign(a,word)
}
