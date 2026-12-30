import { type Car, sides } from '../../../urban/fleet/schedule'
import { type V, type Coating, tau } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { press } from '../motor/pressingDie'
import { sheet } from '../motor/die'
import { jig, type Jig, lightCut, darkCut, satin, graphite, voidCoat, smoked } from './rimTool'
import { upright, rotor } from './rimBrake'
import { roadCasing } from './rimTyre'

const brass=metal.turned(0xc5a774), bronze=metal.satin(0x766451)
const nickel=metal.turned(0xb9c3c4), gun=metal.satin(0x545d64)

// The outer third rolls into the bead on a changing lead. A generous
// radius on the pressure face meets one bright turned facet. Its trailing
// bevel steps back into the satin web, so the two metals catch different
// lights. The vanes on the two sides pump in the same direction.
function blades(q:Jig,edge:Coating,finish:Coating) {
  const {at,b,s,fine}=q
  // Radius, distance outboard of the hub, sweep, half-angle. The heel
  // extends into the barrel all the way across the back of the vane.
  const tool=[
    [.060,.091,-.322,.427], [.071,.094,-.283,.391],
    [.085,.099,-.233,.332], [.109,.108,-.154,.272],
    [.141,.115,-.067,.227], [.172,.1176,.048,.214],
    [.194,.1167,.155,.235], [.207,.115,.232,.266],
    [.221,.112,.329,.321], [.238,.106,.433,.379],
  ]
  const drawing=fine?tool:[0,2,3,5,7,9].map(i=>tool[i])
  for(let i=0;i<6;i++){
    const rows=drawing.map(([r,x,a,w])=>{
      const p=(t:number,h:number):V=>at(x+h,r,tau*i/6 + s*(a+w*t))
      const strip=fine?[
        p(-.827,-.024),p(-1,-.013),p(-.968,-.0057),
        p(-.807,-.0008),p(-.222,.0013),p(-.132,-.0038),
        p(.367,-.005),p(.837,-.0087),p(1,-.0155),p(.812,-.0254),
      ]:[
        p(-.783,-.024),p(-1,-.008),p(-.787,-.0009),
        p(-.173,.0009),p(.811,-.0077),p(1,-.021),
      ]
      strip.push(strip[0])
      return strip
    })
    // Each swage carries a single tangent field from boss to shoulder,
    // including across the diagonals of the six long polished faces.
    press(b,smoked,rows,s,0,1)
    if(fine){
      press(b,finish,rows,s,1,2)
      press(b,edge,rows,s,2,4)
      press(b,darkCut,rows,s,4,5)
      press(b,finish,rows,s,5,8)
      press(b,graphite,rows,s,8,10)
    }else{
      press(b,edge,rows,s,1,3)
      press(b,finish,rows,s,3,5)
      press(b,graphite,rows,s,5,6)
    }
  }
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
  // Keep the spoke and rim budget by sampling the small central boss
  // less often than the much broader outer bead.
  const n=fine?26:18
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
      roadCasing(q,false)
      if(b.mid)rotor(q,1)
      casting(q)
    },b.r*.25)
  }
}
