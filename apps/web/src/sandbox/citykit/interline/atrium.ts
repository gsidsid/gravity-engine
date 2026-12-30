import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { commandYard } from '../fabric/command'
import { headworks } from './headworks'
import { tower } from './atriumTower'
import { power } from './atriumPower'
import { control } from './atriumControl'
import { checkIn, blade } from './atriumSign'

/** A1 transfer tower. Align the first mode-1 chord at X=53 so the
 * open ends meet at X=21. Upper and lower passenger banks share X=-48.
 * The fleet draws its own four moving platens in the existing bay. */
export function atrium(g:Works,theme:PortTheme,lod:number,depth:number){
  headworks(g,theme,lod,depth,false)
  const d=commandYard(g,theme,lod)
  tower(d,-depth)
  power(d,-depth)
  control(d)
  checkIn(d)
  blade(d)
}
