import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { commandYard } from '../fabric/command'
import { crown } from './portalCrown'
import { drop } from './portalLift'
import { island, transfer } from './portalRail'

// The rail head at the open end is the origin. The route supplies the
// two complete mode-4 tiles, centred at X=32 and X=96. Ground entrance
// centre is (64,-depth,-42), facing -Z. All levels use the same datum.
export function portal(g:Works,theme:PortTheme,detail:number,depth:number){
  const d=commandYard(g,theme,detail)
  drop(d,depth)
  // The covered tracks and boarding strips are protected from snowfall.
  g.heatedFloor(()=>{
    transfer(d)
    island(d)
  })
  crown(d)
}
