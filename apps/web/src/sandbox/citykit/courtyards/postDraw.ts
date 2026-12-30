import type { Source } from '../../urban/placements'
import type { PortTheme } from '../../berths/reserve'
import type { Capital } from '../../urban/chart'
import type { Streets } from '../../urban/batches'
import type { Collector } from '../tenants/returnsFilm'
import { postGlazing } from './postGlass'
import { postOffice } from './postOffice'
import { postalPlan } from './postSurvey'

// An annex is a separate addressable building in only the eight selected
// courts. Do not pack a fifth edition into the four-slot district atlas.
// Hold the same survey matrix as the active block through a level change.
export function mailDraw(streets:Streets,city:Capital,theme:PortTheme,templates:Uint16Array){
  const plan=postalPlan(city)
  const hall=(level:number)=>streets.part(
    'registry mail hall/'+level,g=>postOffice(g,theme,level),true)
  const placed=new Float32Array(16)
  return (i:number,stakes:Source,distance:number,level:number,glazing?:Collector)=>{
    if(templates[i]!==4*86+3||!plan.has(i))return
    const near=level===2?2:1
    let model=hall(near)
    if(!streets.request(model,distance)){
      if(near!==2)return
      model=hall(1)
      if(!streets.request(model,distance+7))return
    }
    streets.house(model,stakes,typeof stakes==='function'?i:i*16)
    if(theme==='ice'&&glazing&&distance<92){
      if(typeof stakes==='function'){
        stakes(placed,0,i)
        postGlazing(glazing,placed,0)
      }else postGlazing(glazing,stakes,i)
    }
  }
}
