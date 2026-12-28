import type { PortTheme } from '../../berths/reserve'
import type { Capital } from '../../urban/chart'
import type { Streets } from '../../urban/batches'
import { postOffice } from './postOffice'
import { postalPlan } from './postSurvey'

// An annex is a separate addressable building in only the eight selected
// courts. Do not pack a fifth edition into the four-slot district atlas.
// Hold the same survey matrix as the active block through a level change.
export function mailDraw(streets:Streets,city:Capital,theme:PortTheme,templates:Uint16Array){
  const plan=postalPlan(city)
  const hall=(level:number)=>streets.part(
    'registry mail hall/'+level,g=>postOffice(g,theme,level),true)
  return (i:number,stakes:Float32Array,distance:number,level:number)=>{
    if(templates[i]!==4*86+3||!plan.has(i))return
    const near=level===2?2:1
    const model=hall(near)
    if(streets.request(model,distance))streets.house(model,stakes,i*16)
    else if(near===2){
      const backing=hall(1)
      if(streets.request(backing,distance+7))streets.house(backing,stakes,i*16)
    }
  }
}
