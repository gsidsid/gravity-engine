import { rollerChart } from './roller'
import type { Trace } from '../abrasion/places'
import type { Works } from '../../../port/kit'
import type { PortTheme } from '../../../berths/reserve'
import { median, shoulder } from './barrier'
import { mill, shop, zinc } from './steel'
import { refuge } from './repair'
import { wearing } from './wear'
import type { Bend } from './curvature'
export { serviceTube } from './steel'
export { workSide } from './workSide'

export function roadway(g:Works,theme:PortTheme,lod:number|'outline',s:number,merge:boolean,repair:boolean,curve?:Bend,incident?:Trace){
  const a=shop(g,theme,lod==='outline'?0:lod,s,curve,lod&&!merge&&!repair&&incident?.hand===s?incident:undefined)
  const start=g.g.pos.length/3
  g.heatedFloor(()=>wearing(a,merge,!merge&&repair))
  rollerChart(g,start,curve)
  // Beyond the last resolved rail keep the actual lane paint and
  // de-icing, crown, kerb and height at both open ends of the span.
  if(lod==='outline'){
    const rail=a.ice?a.p.frame:a.dry?mill:zinc
    const heel=a.dry?.299:a.ice?.401:.368
    a.press([0,1.05],[[.252,1.05,rail],[.44,0,a.p.rib]])
    a.press([12.38,0],[[12.65,1.34,zinc],[13.04,1.34,rail],[13.04,heel,a.p.frame]])
    return heel
  }
  median(a)
  if(merge)return 0
  const heel=shoulder(a)
  if(repair)refuge(a)
  return heel
}
