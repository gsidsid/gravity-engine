import { rollerChart } from './roller'
import type { Trace } from '../abrasion/places'
import type { Works } from '../../../port/kit'
import type { PortTheme } from '../../../berths/reserve'
import { median, shoulder } from './barrier'
import { shop } from './steel'
import { refuge } from './repair'
import { wearing } from './wear'
import type { Bend } from './curvature'
export { serviceTube } from './steel'
export { workSide } from './workSide'

export function roadway(g:Works,theme:PortTheme,lod:number,s:number,merge:boolean,repair:boolean,curve?:Bend,incident?:Trace){
  const a=shop(g,theme,lod,s,curve,lod&&!merge&&!repair&&incident?.hand===s?incident:undefined)
  const start=g.g.pos.length/3
  g.heatedFloor(()=>wearing(a,merge,!merge&&repair))
  rollerChart(g,start,curve)
  median(a)
  if(merge)return 0
  const heel=shoulder(a)
  if(repair)refuge(a)
  return heel
}
