import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { stock } from '../../urban/terminal/profiles'
import type { Coating } from '../../vessel/geometry'
import { merchant } from '../merchants/shops'
import { signature } from '../merchants/lettering'

export const hands=[-1,1]
export const green=metal.enamel(0x176555)
export const ink=metal.optic(0x8ffbc3)
export const ivory=metal.ceramic(0xd4d0ba)
export const bronze=metal.turned(0xa8804d)
export const steel=metal.satin(0x929e9d)
export const tar=metal.elastic(0x171e21)
export const alloy=metal.satin(0x465051)
export const milk=metal.optic(0xffe4b9)

export function bench(g:Works,theme:PortTheme,level:number) {
  const t=g.g,fine=level===2,p=stock[theme]
  function b(m:Coating,x:number,y:number,z:number,w:number,h:number,d:number,lip=0){
    t.box(m,[x,y,z],[w,h,d],fine?lip:0)
  }
  function stud(x:number,y:number,z:number,r=.014){
    if(!fine)return
    t.pipe(steel,[x,y,z-.01],[x,y,z+.009],r,8)
    t.pipe(tar,[x,y,z+.008],[x,y,z+.011],r*.46,6)
  }
  // Three segments share edges, each with a bearing in its backplate.
  // Set the axis normal to the surface, including the street returns.
  function cross(x:number,y:number,z:number,wide:number,side=0){
    const t=wide*.31,gap=(wide-t)*.5
    const item=(k:number,w:number,h:number)=>{
      b(ink,x,y+k,z,side?.031:w,h,side?w:.031)
    }
    item(0,wide,t)
    for(const hand of hands)item(hand*(t+gap)*.5,t,gap)
  }
  return {g,t,b,stud,cross,p,fine,theme,level}
}
export type Shelter=ReturnType<typeof bench>

// The telephone, its call number and the medical cabinet are separate
// street assets. Retain the letterpress master and elevation of the
// rescue marker, even on the reduced silhouette at the far handover.
export function sign(a:Shelter,word:string){
  const {g,b,stud,theme,level,p}=a
  const x=-.787,y=3.649,w=3.26
  const ice=theme==='ice',dust=theme==='badlands'
  const trim=ice?ivory:dust?alloy:green
  b(trim,x,y,1.409,w,ice?.507:.461,.237,ice?.039:.018)
  b(tar,x,y,1.535,w-.127,.361,.035,.006)
  // Keep the independently lit street cross on every approach. The
  // short trust name fits the original blade without repeating the icon.
  signature(g,merchant(theme,word),[x,y,1.568],w-.282,.296,.019,level,'name',undefined,ink)
  for(const s of hands){
    const k=x+s*(w*.5+.026)
    if(ice){
      b(green,k,y,1.346,.119,.441,.347,.017)
      if(level)b(p.trim,k,y,1.523,.077,.256,.021)
    }else if(dust){
      b(bronze,k,y,1.283,.098,.548,.398,.009)
      if(level)b(p.flank,x,y+.211*s,1.489,w+.057,.036,.096,.005)
    }else{
      b(steel,k,y,1.356,.078,.41,.324,.014)
      if(level)b(bronze,k,y,1.516,.059,.126,.038,.008)
    }
    if(level)for(const h of hands)stud(k,y+.164*h,ice?1.5195:dust?1.482:1.518,.012)
  }
}
