import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { bench } from '../tenants/workbench'
import { galleyHead } from './galleyHead'
import { hireRail } from './hireRail'
import { pressFabric } from './pressFabric'
import { spaCrest } from './spaCrest'
import { merchant } from './shops'

// The heads use the cabinet's back surface as their mounting datum.
// The public face remains inside the 161 mm deep return under the eave.
export function serviceHead(g:Works,theme:PortTheme,name:string,lod:number){
  if(name!=='BROTH'&&name!=='STEAM PRESS'&&name!=='TOOL HIRE'&&name!=='BATHS')return
  const m=merchant(theme,name)
  if(name==='BROTH')return galleyHead(g,m,lod)
  const seat=(y:number,z:number)=>bench(g,theme,lod,[0,y,z],[0,0,-1])
  if(name==='STEAM PRESS')pressFabric(seat(3.703,-1.579),m)
  else if(name==='TOOL HIRE')hireRail(seat(3.921,-1.604),m)
  else if(name==='BATHS')spaCrest(seat(4.177,-2.004),m)
}
