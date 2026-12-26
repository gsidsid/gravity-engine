import type { PortTheme } from '../berths/reserve'
import type { Yard } from '../port/fabrication'
import { hall } from './platform'
import { intake } from './intake'
import { survey, place, type Pier } from './plan'
import { copper } from './copper'
import { frost } from './frost'
import { range } from './range'

export function install(yard:Yard,p:Pier){
  const name='Headhouse • '+p.theme+' • '+(p.index+1)
  const construct=(g:Parameters<typeof hall>[0],close:boolean)=>{
    hall(g,p,close)
    if(p.theme==='ice')frost(g,p,close)
    else if(p.theme==='badlands')copper(g,p,close)
    else range(g,p,close)
  }
  yard.order(name,g=>construct(g,false),p.pose)
  yard.detail(name,g=>construct(g,true),Math.hypot(p.w,p.d,p.height)+152)
  const use=p.theme==='alpine'?'terminal':p.theme==='ice'?'shelter':'freight'
  const gate='Headhouse • '+use
  yard.order(gate,g=>intake(g,p.theme,use,false),place(p,0,0,p.front))
  yard.detail(gate,g=>intake(g,p.theme,use,true),103)
}

export function headhouses(yard:Yard,theme:PortTheme){
  for(const p of survey(theme))install(yard,p)
}
