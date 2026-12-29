import { type Car, sides, iron, tyre } from '../../../urban/fleet/schedule'
import { type Axes, type Coating, type V, tau, Y, sub, mul } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import type { Wheel } from './axle'
import { casing } from './axleTyre'
import { drive } from './axleHub'
import { sheet } from './die'

const graphite=metal.carbon(0x202627), heat=metal.satin(0x636263)
const lip=metal.turned(0xd0b99b), nickel=metal.turned(0xbdc4c2)
const burnish=metal.turned(0x989e9b), smoke=metal.satin(0x61615d)
const smokeBlue=metal.satin(0x596268), bronze=metal.satin(0x756454)
const liner=metal.elastic(0x141716), stem=metal.turned(0x987955)
type Course=[number,number]

// Nineteen inch forged road wheel. The eight milled ribs arc over the
// recessed bell and sink into a replaceable kerb guard. The brake track
// is exposed between adjacent ribs all the way to the inner barrel.
function forging(q:Wheel){
  const {at,axis,turn,b,fine}=q
  const edge=b.theme==='badlands'?lip:nickel
  const spoke=b.theme==='ice'?smokeBlue:b.theme==='badlands'?bronze:smoke
  turn(liner,[[.937,.694],[1.038,.704],[1.071,.689]])
  turn(edge,[[1.071,.689],[1.117,.672],[1.112,.658]])
  turn(spoke,[[1.112,.658],[1.04,.65],[.986,.631],[.929,.61]])
  turn(graphite,[[.929,.61],[.21,.601],[.21,.58]])
  if(fine){
    turn(burnish,[[.21,.58],[.211,.558]])
    turn(heat,[[.211,.558],[.21,.497]])
    turn(graphite,[[.21,.497],[.19,.492],[.21,.487]])
    turn(heat,[[.21,.487],[.21,.409]])
    turn(burnish,[[.21,.409],[.205,.394]])
    turn(heat,[[.205,.394],[.21,.352]])
  }else turn(heat,[[.21,.58],[.21,.352]])
  turn(graphite,[[.21,.352],[.21,.226]])
  drive(q)
  // The forging is a hollow-back I section. Inner webs carry the load
  // into the flange. A single narrow polished arris frames the brushed
  // face, tapering away again in the depth of the barrel.
  for(let k=0;k<8;k++){
    const a=k*tau/8
    const section=(r:number,lead:number,width:number,d:number)=>{
      const p=(x:number,t:number)=>at(x,r,a+q.s*(lead+width*t))
      return [p(d-.286,-.74),p(d-.066,-1),p(d,-.72),p(d+.01,-.37),
        p(d-.012,.77),p(d-.114,1),p(d-.309,.677)]
    }
    const rows=[
      section(.237,0,.287,.879),
      section(.311,.015,.163,.984),
      section(.477,.045,.101,1.066),
      section(.561,.048,.137,1.052),
      section(.647,.042,.213,.909),
    ]
    const back=mul(axis[0],-1)
    for(let j=1;j<rows.length;j++){
      const u=rows[j-1],v=rows[j]
      const cut=(m:Coating,start:number,end:number,n:V)=>
        sheet(b,m,u[start],v[start],v[end],u[end],n)
      cut(graphite,0,1,sub(u[1],u[5]))
      cut(spoke,1,2,axis[0])
      if(fine){
        cut(edge,2,3,axis[0])
        cut(spoke,3,4,axis[0])
      }else cut(burnish,2,4,axis[0])
      cut(edge,4,5,axis[0])
      cut(graphite,5,6,sub(u[5],u[1]))
      cut(graphite,6,0,back)
    }
  }
  if(!fine)return
  // Recessed valve on a single vent, away from the load path.
  const valve=(d:number)=>at(d,.632,tau/16)
  q.t.pipe(liner,valve(.897),valve(1.081),.0081,10)
  q.t.pipe(stem,valve(1.073),valve(1.108),.0057,6)
  // The mould carries two separated embossed load indexes. End each
  // chevron in the rubber so no labels float above the running tyre.
  for(const i of [0,1,2,3,4,5,21,22,23,24]){
    const a=(i+.137*q.s*q.z)*tau/q.n
    const p=(d:number,r:number,t:number)=>at(d,r,a+t)
    const row=(d:number)=>[p(d,.741,-.05),p(d,.744,.023),p(d,.768,.047),p(d,.765,-.032)]
    const u=row(.942),v=row(1.012)
    sheet(b,i===3||i===23?tyre:liner,v[0],v[1],v[2],v[3],axis[0])
    for(let k=0;k<4;k++){
      const j=(k+1)%4
      sheet(b,liner,u[k],v[k],v[j],u[j],sub(v[k],p(1.012,.755,0)))
    }
  }
}

function cycle(b:Car,s:number,z:number){
  const {t,r,halfTyre:d,fine,model}=b
  const p:V=[s*b.track,r,z],axis:Axes=[[s,0,0],Y,[0,0,s]]
  const n=fine?40:b.mid?24:12
  const turn=(m:Coating,rows:Course[],count=n,centre=p,flat=false)=>
    t.turn(m,centre,rows.map(([x,y]):Course=>[x*d,y*r]),count,axis,0,tau,flat)
  if(!b.mid){
    turn(tyre,[[-1,0],[-1,.819],[-.682,1],[.666,1],[1,.814],[.944,.694]])
    turn(nickel,[[.944,.694],[1.081,.668],[1.053,.612]])
    turn(smoke,[[1.053,.612],[.946,.28]])
    turn(graphite,[[.946,.28],[.997,0]])
    return
  }
  const at=(x:number,h:number,a:number):V=>[p[0]+s*d*x,r+r*h*Math.cos(a),z+s*r*h*Math.sin(a)]
  const q:Wheel={b,t,s,z,r,d,model,fine,n,p,axis,turn,at,seat:.694,core:.258,power:false,heavy:false}
  casing(q)
  forging(q)
}

export function longroofAxles(b:Car){
  const {g,t,track,r,halfTyre:d}=b
  for(const s of sides)for(const z of b.axles){
    const p=(x:number):V=>[s*(track-x),r,z]
    t.pipe(iron,p(d+.53*r+.04),p(d-.026),r*.372,b.fine?16:8)
    g.articulated(-32-z,()=>cycle(b,s,z),r*.25)
  }
}
