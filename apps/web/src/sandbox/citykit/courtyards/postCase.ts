import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Coating, type V, Z } from '../../vessel/geometry'
import { stock } from '../../urban/terminal/profiles'
import { inscription } from '../letterpress/cast'
import { postalFinish } from '../merchants/postal'

export const steel=metal.turned(0x909698),seal=metal.elastic(0x262727)
export const lock=metal.carbon(0x242b31), label=metal.grit(0xd9d5c7)
export const oak=metal.grit(0xa07044),umber=metal.grit(0x815c39)

export function hall(g:Works,theme:PortTheme,level:number){
  const {field,ink,trim,casework}=postalFinish(theme)
  const ice=theme==='ice',dry=theme==='badlands'
  const t=g.g,p=stock[theme],fine=level>1,mid=level>0
  const wall=metal.grit(ice?0x788998:dry?0x8d6f5a:0x787871)
  const ceiling=metal.grit(ice?0x777f85:dry?0x69625e:0x6c736b)
  const tile=metal.footway(ice?0x515c62:dry?0x614d40:0x4f5855)
  const light=metal.optic(ice?0xf0d9b0:dry?0xd7e3db:0xf9dfae)
  const smoked=metal.glass(ice?0x304151:dry?0x253937:0x293935)
  const box=(m:Coating,x:number,y:number,z:number,w:number,h:number,d:number,k=0)=>
    t.box(m,[x,y,z],[w,h,d],fine?k:0)
  const span=(m:Coating,a:number,b:number,l:number,h:number,r:number,f:number)=>
    box(m,(a+b)*.5,(l+h)*.5,(r+f)*.5,b-a,h-l,f-r)
  const front=(m:Coating,x:number,y:number,z:number,w:number,h:number)=>{
    const q=w*.5,r=h*.5
    t.face([[x-q,y-r,z],[x+q,y-r,z],[x+q,y+r,z],[x-q,y+r,z]],m,Z)
  }
  const text=(words:string,x:number,y:number,z:number,w:number,h:number,m:Coating=ink)=>
    inscription(g,words,[x,y,z],w,h,m,fine,true,fine?.011:0,theme)
  const strip=(x:number,y:number,z:number,w:number,spill:number)=>{
    box(casework,x,y,z,w,.121,.317)
    box(light,x,y-.061,z,w-.18,.037,.196)
    if(spill>0)g.lamp([x,y-.139,z],light[0],spill,-1)
  }
  const shaft=(a:V,b:V,r:number)=>t.pipe(steel,a,b,r,fine?12:6)
  return {g,t,p,ice,dry,theme,level,mid,fine,field,ink,trim,casework,wall,tile,
    light,smoked,ceiling,box,span,front,text,strip,shaft}
}
export type Hall = ReturnType<typeof hall>
