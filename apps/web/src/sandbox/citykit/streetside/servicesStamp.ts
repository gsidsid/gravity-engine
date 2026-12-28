import { metal } from '../../port/metalwork'
import { Y, mul, type Coating } from '../../vessel/geometry'
import { station } from './servicesSurface.ts'
import { type Shop, gasket, hands, iron, zinc } from './servicesKit.ts'

import { abrasion } from './abrasion'

const tin=metal.turned(0xb6b5a3),worn=metal.satin(0x8b8374)

// The bed is the physical face of the machine. Short folded sections
// let the distant assembly retain the gauges, overlapping shutter lips
// and door furniture without a separate box behind each item.
export function stamp(a:Shop,x:number,y:number,z:number,view:'left'|'right'|'front'|'back'='front'){
  const panel=station(a,x,y,z,view)
  const {at,t,u,n}=panel
  const dry=a.theme==='badlands',ice=a.theme==='ice'
  const rim=dry?worn:ice?zinc:tin
  function lip(x:number,y:number,w:number,h:number,d:number,m:Coating,back=gasket,side=false){
    const point=(i:number,j:number,k:number)=>at(x+w*(side?j:i),y+h*(side?i:j),k)
    const top=(s:number)=>point(s*.5,.5,0)
    const ridge=(s:number)=>point(s*.5,-.27,d)
    const low=(s:number)=>point(s*.5,-.5,0)
    t.face([top(-1),top(1),ridge(1),ridge(-1)],m,n)
    t.face([ridge(-1),ridge(1),low(1),low(-1)],back,n)
    if(a.fine)for(const s of hands)t.face([top(s),ridge(s),low(s)],back,mul(side?Y:u,s))
  }
  // Thin spring tab. Its upper edge is folded into the seat, with
  // a clean lower edge standing just proud of the casting.
  function tab(x:number,y:number,w:number,h:number,d:number,m:Coating){
    t.face([at(x-.5*w,y+.5*h,0),at(x+.5*w,y+.5*h,0),
      at(x+.5*w,y-.5*h,d),at(x-.5*w,y-.5*h,d)],m,n)
  }
  function wear(x:number,y:number,w:number,h:number,key:number,count=6){
    if(a.fine)abrasion(t,at,n,a.theme,x,y,w,h,key,count)
  }
  return {...panel,lip,tab,wear,rim}
}

// A cast bezel with a set-back window and a bright folded rain hood.
// The four sides are drawn individually so the lower lip can catch
// light without obscuring the instrument beyond the aperture.
export function bezel(a:Shop,x:number,y:number,z:number,w:number,h:number,d:number,m=iron){
  const {at,t,n}=station(a,x,y,z)
  const r=Math.min(.024,.117*h,.076*w)
  const point=(i:number,j:number,b:number,p:number)=>at(i*(w*.5-b),j*(h*.5-b),p)
  const ring=(b:number,p:number)=>[point(-1,1,b,p),point(1,1,b,p),point(1,-1,b,p),point(-1,-1,b,p)]
  const bed=ring(0,-.003),edge=ring(.18*r,d),face=ring(r,d+.001),seat=ring(r*1.28,-.003)
  for(let j=0;j<4;j++){
    const k=(j+1)%4
    t.face([bed[j],bed[k],edge[k],edge[j]],m,n)
    t.face([edge[j],edge[k],face[k],face[j]],j===0?worn:m,n)
    t.face([face[j],face[k],seat[k],seat[j]],j===2?tin:gasket,n)
  }
}
