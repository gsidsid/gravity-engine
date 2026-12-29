import { type Car, sides } from '../../../urban/fleet/schedule'
import { type V, type Coating, tau, mul, sub, cross } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { sheet } from '../motor/die'
import { jig, type Jig, lightCut, darkCut, satin, graphite, voidCoat, smoked } from './rimTool'
import { upright, rotor } from './rimBrake'
import { tyre } from './rimTyre'

const brass=metal.turned(0xc5a774), bronze=metal.satin(0x766451)
const nickel=metal.turned(0xb9c3c4), gun=metal.satin(0x545d64)

// Six pressure faces with a split finish. The long leading edge is
// diamond-cut after anodising. The relief runs out into the cast heel,
// leaving an open path under each vane for the fixed caliper.
function blades(q:Jig,edge:Coating,finish:Coating) {
  const {at,b,s,fine}=q
  const leaf=(index:number)=>{
    const section=(r:number,x:number,a:number,w:number)=>{
      const p=(t:number,h:number):V=>at(x+h,r,tau*index/6 + s*(a+w*t))
      const strip=[p(-.89,-.02),p(-1,-.009),p(-.958,-.003)]
      if(fine)strip.push(p(-.878,0),p(-.349,.001),p(-.24,-.0022))
      else strip.push(p(-.29,0))
      strip.push(p(.78,-.005),p(1,-.012),p(.78,-.024))
      return strip
    }
    const rows=[section(.061,.093,-.262,.411),section(.095,.101,-.152,.327)]
    if(fine)rows.push(section(.131,.11,-.064,.263))
    rows.push(section(.174,.115,.038,.239),section(.209,.113,.166,.273))
    if(fine)rows.push(section(.219,.11,.211,.323))
    rows.push(section(.23,.106,.234,.37))
    const coats=fine?[smoked,finish,edge,edge,finish,finish,darkCut,graphite,graphite]:
      [smoked,finish,edge,finish,darkCut,graphite,graphite]
    for(let j=1;j<rows.length;j++){
      const a=rows[j-1],c=rows[j]
      for(let k=0;k<a.length;k++){
        const v=(k+1)%a.length
        sheet(b,coats[k],a[k],a[v],c[v],c[k],mul(cross(sub(c[k],a[k]),sub(a[v],a[k])),s))
      }
    }
  }
  for(let i=0;i<6;i++)leaf(i)
}

// The spindle, brake and bead share the coupe platform. All lengths
// are from the hub face in metres. The clamp remains on the upright.
function casting(q:Jig) {
  const {turn,at,fine,mid,b,axis,count}=q
  const edge=b.theme==='badlands'?brass:b.theme==='ice'?nickel:lightCut
  const body=b.theme==='badlands'?bronze:b.theme==='ice'?gun:satin
  if(!mid){
    turn(edge,[[.107,.252],[.116,.233]])
    for(let i=0;i<count;i++){
      const a=i*tau/count,d=(i+1)*tau/count
      sheet(b,[edge,body,graphite,smoked][i%4],at(.116,.233,a),at(.116,.233,d),
        at(.092,.068,d-.398*q.s),at(.092,.068,a-.398*q.s),axis[0])
    }
    turn(graphite,[[.092,.068],[.111,0]])
    return
  }
  turn(graphite,[[.107,.252],[.116,.249]])
  turn(edge,[[.116,.249],[.12,.244],[.12,.237]])
  turn(body,[[.12,.237],[.115,.23],[.11,.229]])
  turn(smoked,[[.11,.229],[.097,.224],[-.085,.224]])
  const n=fine?30:20
  turn(graphite,[[-.068,.053],[-.011,.064],[.078,.066],[.091,.069]],n)
  turn(body,[[.091,.069],[.098,.061],[.098,.03]],n)
  turn(edge,[[.098,.03],[.108,.027],[.108,.021]],n)
  turn(voidCoat,[[.108,.021],[.107,.018],[.107,0]],n)
  blades(q,edge,body)
  if(!fine)return
  for(let i=0;i<5;i++){
    const p=at(.097,.046,tau*i/5)
    turn(voidCoat,[[0,.011],[.004,.01],[.004,0]],9,p)
    turn(lightCut,[[.003,.007],[.009,.007],[.01,0]],6,p,true)
  }
  const valve=(x:number)=>at(x,.231,.71)
  q.t.pipe(voidCoat,valve(.108),valve(.117),.006,9)
  q.t.pipe(brass,valve(.115),valve(.12),.004,6)
}

export function vesperWheels(b:Car){
  for(const s of sides)for(const z of b.axles){
    const q=jig(b,s,z)
    upright(q)
    b.g.articulated(-32-z,()=>{
      tyre(q)
      if(b.mid)rotor(q)
      casting(q)
    },b.r*.25)
  }
}
