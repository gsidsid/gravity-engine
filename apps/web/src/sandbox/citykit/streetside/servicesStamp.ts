import { metal } from '../../port/metalwork'
import { Y, mul, type Coating } from '../../vessel/geometry'
import { station } from './servicesSurface.ts'
import { type Shop, gasket, hands, iron, zinc } from './servicesKit.ts'

const splash=metal.grit(0x614936),damp=metal.satin(0x33392e),oxide=metal.grit(0x946340)
const brine=metal.grit(0xb4c6c9),slush=metal.satin(0x5f757b),sand=metal.grit(0xc19057)
const pitch=metal.satin(0x312727),primer=metal.grit(0x965238)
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
  // Painted witness marks and worn-down edges follow the access point.
  // Alternate polished metal cuts with a small trail of collected dirt
  // below the source. Saline crust remains light on the cold enclosures.
  function wear(x:number,y:number,w:number,h:number,key:number,count=6){
    if(!a.fine)return
    const rand=()=>{key=(Math.imul(1664525,key)+1013904223)>>>0;return key/4294967296}
    for(let i=0;i<count;i++){
      const c=x+w*((i+.19+rand()*.62)/count-.5)
      const v=y-rand()*.012
      const step=w/count
      const r=Math.min(.036,step*(.12+.154*rand()))
      const l=h*(.14+.86*rand())
      const d=.00178+rand()*.0023
      const soil=dry?i%3?pitch:oxide:ice?i%3?brine:slush:i%3?splash:damp
      const cap=dry?i%2?sand:primer:ice?i%2?brine:tin:i%2?rim:oxide
      const a=at(c-r,v,0),b=at(c+r*.76,v+.002,0)
      const q=at(c+.19*r,v-l*.274,d)
      const k=at(c-r*.494,v-l,0)
      t.face([a,b,q],soil,n)
      t.face([a,q,k],soil,n)
      t.face([q,b,k],soil,n)
      const u=c+.039*r
      t.face([at(u-.914*r,v+.007,0),at(u+.634*r,v+.011,0),at(u+.412*r,v-.002,d+.0011),
        at(u-.566*r,v-.005,d+.0011)],cap,n)
    }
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
