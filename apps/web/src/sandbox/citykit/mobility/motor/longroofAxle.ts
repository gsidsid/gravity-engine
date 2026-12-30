import { type Car, sides, iron, tyre } from '../../../urban/fleet/schedule'
import { type Axes, type Coating, type V, tau, Y, sub, mul } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import type { Wheel } from './axle'
import { casing } from './axleTyre'
import { drive } from './axleHub'
import { mix, sheet } from './die'

const graphite=metal.carbon(0x202627), heat=metal.satin(0x636263)
const lip=metal.turned(0xd0b99b), nickel=metal.turned(0xbdc4c2)
const burnish=metal.turned(0x989e9b), smoke=metal.satin(0x61615d)
const smokeBlue=metal.satin(0x596268), bronze=metal.satin(0x756454)
const glacier=metal.satin(0x8b9ca5),bellMetal=metal.satin(0xaf977a)
const liner=metal.elastic(0x141716), stem=metal.turned(0x987955)
type Course=[number,number]

// Eight directional intake blades. The frost pressing closes more
// of the face against packed snow and salt. Alpine needs a deeper
// through-flow. The short, reverse-swept gravel fin leaves the kerb
// ring proud of the tips and the outside valve accessible for airing.
function casting(b:Car){
  const arctic=b.theme==='ice',dry=b.theme==='badlands'
  const edge=dry?lip:nickel
  const spoke=arctic?smokeBlue:dry?bronze:smoke
  const wear=arctic?glacier:dry?bellMetal:burnish
  return {edge,spoke,wear,arctic,dry}
}

function forging(q:Wheel){
  const {at,axis,turn,b,fine}=q
  const {edge,spoke,wear,arctic,dry}=casting(b)
  turn(liner,[[.937,.694],[1.038,.704],[1.071,.689]])
  turn(edge,[[1.071,.689],[1.117,.672],[1.112,.658]])
  turn(spoke,[[1.112,.658],[1.04,.65],[.986,.631],[.929,.61]])
  turn(graphite,[[.929,.61],[.21,.601],[.21,.58]])
  if(fine){
    turn(burnish,[[.21,.58],[.211,.558]])
    turn(heat,[[.211,.558],[.21,.497]])
    turn(graphite,[[.21,.497],[.19,.492],[.21,.487]])
    turn(heat,[[.21,.487],[.21,.352]])
  }else turn(heat,[[.21,.58],[.21,.352]])
  turn(graphite,[[.21,.352],[.21,.226]])
  drive(q)
  // The polished arris turns into the forward vane, over a central
  // crease to a recessed trailing blade. The back face returns on
  // both sides into the hub and rim without closing the brake slots.
  const lead=arctic?.132:dry?-.022:.156
  const root=arctic?.034:dry?.097:-.118
  const inlet=arctic?.254:dry?.221:.176
  const heel=arctic?.316:dry?.309:.274
  const back=mul(axis[0],-1)
  for(let k=0;k<8;k++){
    const a=k*tau/8
    const section=(r:number,sweep:number,width:number,d:number)=>{
      const p=(x:number,t:number)=>at(x,r,a+q.s*(root+(lead-root)*sweep+width*t))
      return [p(d-.326,-.814),p(d-.093,-1),p(d,-.816),p(d+.011,-.547),
        p(d-.023,arctic?.27:dry?-.122:.083),p(d-.142,.37),
        p(d-.159,.861),p(d-.217,1),p(d-.33,.807)]
    }
    const rows=[
      section(.237,0,.298,.869),
      section(.328,.084,inlet+.047,.992),
      section(.461,.414,inlet,arctic?1.082:dry?1.026:1.072),
      section(.562,.771,(heel+inlet)*.486,arctic?1.063:dry?1.004:1.052),
      section(.648,1,heel,.941),
    ]
    for(let j=1;j<rows.length;j++){
      const u=rows[j-1],v=rows[j]
      const cut=(m:Coating,start:number,end:number,n:V)=>
        sheet(b,m,u[start],v[start],v[end],u[end],n)
      cut(graphite,0,1,sub(u[1],u[7]))
      cut(spoke,1,2,axis[0])
      if(fine){
        cut(edge,2,3,axis[0])
        cut(wear,3,4,axis[0])
        cut(graphite,4,5,axis[0])
        cut(spoke,5,6,axis[0])
        cut(edge,6,7,axis[0])
      }else{
        cut(wear,2,4,axis[0])
        cut(spoke,4,7,axis[0])
      }
      cut(graphite,7,8,sub(u[7],u[1]))
      cut(graphite,8,0,back)
    }
  }
  if(!fine)return
  // Recessed valve on a single vent, away from the load path.
  const valve=(d:number)=>at(d,.632,tau/16+q.s*lead)
  q.t.pipe(liner,valve(.897),valve(1.081),.0081,10)
  q.t.pipe(stem,valve(1.073),valve(1.108),.0057,6)
  // Three mould runs of different lengths. The root dies under
  // the actual casing, the raised crown catches a grazing highlight.
  for(const [index,start] of [.051,.386,.669].entries()){
    const count=index===0?7:index===1?5:4
    for(let j=0;j<count;j++){
      const a=(start+.043*q.s*q.z)*tau+.049*j
      const notch=j===0||j===count-1
      const x=(r:number,v:number,d:number)=>at(d,r,a+q.s*v)
      const h=notch?.773:.767-j%3*.006
      const l=x(.735,-.012,.958),r=x(.735,.012,.958)
      const u=x(h,-.002,.963),v=x(h,.022,.963)
      const bottom=x(.739,.001,1.004),top=x(h-.004,.009,1.01)
      const m=notch?tyre:liner
      for(const tri of [[l,r,bottom],[u,v,top],[l,u,bottom],[bottom,u,top],[r,v,bottom],[bottom,v,top]])
        q.t.face(tri,m,axis[0])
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
    // Keep the same eight intake openings on the far wheel. Split
    // the twelve rim chords at their midpoint, using the triangles
    // previously spent on an invisible second lip.
    const {edge,spoke,wear}=casting(b)
    turn(edge,[[.944,.694],[1.053,.612]])
    const point=(i:number,h:number,x:number)=>{
      const a=Math.floor(i/2)*tau/n
      const p=(t:number):V=>[s*(b.track+x*d),r+r*h*Math.cos(t),z+s*r*h*Math.sin(t)]
      return i%2?mix(p(a),p(a+tau/n),.5):p(a)
    }
    for(let i=0;i<2*n;i++){
      const outer=(j:number)=>point(j,.612,1.053)
      const inside=(j:number)=>point(j,.28,.946)
      const sector=s>0?i%3:2-i%3
      sheet(b,sector===0?spoke:sector===1?wear:graphite,outer(i),outer(i+1),inside(i+1),inside(i),axis[0])
    }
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
