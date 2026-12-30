import { metal } from '../../port/metalwork'
import { type Coating, Z } from '../../vessel/geometry'
import { castText } from '../letterpress/cast'
import { signature } from '../merchants/lettering'
import { salesMark } from '../mobility/marques/registry'
import { salesLayout } from './salesPlan'
import type { Yard } from './yard'

export function gallery(b:Yard,edition=2){
  const p=salesLayout(b.family,edition),m=salesMark(b.theme,p.owner)
  const salon=b.family===99,atelier=b.family===100
  const field=salon?metal.enamel(m.ground):atelier?metal.ceramic(m.ground):metal.carbon(m.ground)
  const trim=salon?metal.satin(m.edge):metal.enamel(m.edge)
  const ink=metal.ceramic(m.ink),glow=metal.optic(m.ink)
  const task=metal.optic(salon?0xffd6aa:atelier?0xe7f6e9:0xffedc9)
  const lining=metal.ceramic(salon?0xb4a699:atelier?0xc5d1c7:0x8e8c7e)
  const wall=metal.grit(salon?0x76645b:atelier?0x899996:0x545756)
  const tiles=metal.grit(salon?0x736f68:atelier?0x969e98:0x636660)
  const fieldLight=metal.satin(salon?0x684441:atelier?0x35797c:0x484844)
  const stamp=(words:string,x:number,y:number,z:number,w:number,h:number,coat:Coating=ink)=>
    castText(b.t,b.theme,words,w,h,coat,Z,(u,v,j)=>[x+u,y+v,z+j],0,coat,true)
  const mark=(x:number,y:number,z:number,w:number,h:number,d:number,logo=false)=>
    signature(b.g,m,[x,y,z],w,h,d,b.fine?2:b.mid?1:0,logo?'seal':'signature',Z,glow,atelier?task:trim)
  // Downlights are recessed in the same trays that carry the visible lens.
  const lamp=(x:number,y:number,z:number,size:number)=>{
    if(b.fine)b.g.lamp([x,y,z],task[0],size,-1)
  }
  return {...b,...p,salon,atelier,field,trim,ink,glow,task,lining,wall,tiles,fieldLight,
    mark,stamp,lamp}
}
export type Gallery=ReturnType<typeof gallery>
