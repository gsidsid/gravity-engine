import { type Car, sides } from '../../../urban/fleet/schedule'
import { type V, type Coating, tau } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { press } from '../motor/pressingDie'
import { sheet } from '../motor/die'
import { jig, type Jig, lightCut, darkCut, satin, graphite, voidCoat, smoked } from './rimTool'
import { upright, rotor } from './rimBrake'
import { roadCasing } from './rimTyre'

const brass=metal.turned(0xa99e86), bronze=metal.satin(0x57514c)
const nickel=metal.turned(0xb1bbba), gun=metal.satin(0x4b5257)
// Retain the satin shoulder on the outside, leaving the unturned
// casting inboard of the bead seat a coarser grade of the same alloy.
const barrel:Coating=[0x2c3031,.582,65]

// Six shallow directional webs. The 14 degree lead leaves the brake
// visible on both sides. A narrow turned face follows the leading edge
// of the forging. Keep its full depth at the hub and under the bead.
function blades(q:Jig,edge:Coating,finish:Coating) {
  const {at,b,s,fine}=q
  // Radius, distance outboard of the hub, sweep, half-angle. The heel
  // extends into the barrel all the way across the back of the vane.
  const tool=[
    [.060,.091,-.118,.442], [.079,.096,-.099,.378],
    [.104,.105,-.073,.302], [.143,.114,-.029,.228],
    [.177,.117,.017,.196], [.204,.115,.058,.192],
    [.224,.111,.097,.226], [.238,.106,.126,.279],
  ]
  const drawing=fine?tool:[0,2,4,5,7].map(i=>tool[i])
  for(let i=0;i<6;i++){
    const rows=drawing.map(([r,x,a,w])=>{
      const p=(t:number,h:number):V=>at(x+h,r,tau*i/6 + s*(a+w*t))
      const strip=fine?[
        p(-.811,-.026),p(-1,-.015),p(-.962,-.0058),
        p(-.804,-.001),p(-.602,.0007),p(.164,.001),
        p(.664,-.002),p(.852,-.0064),p(1,-.0158),p(.81,-.026),
      ]:[
        p(-.81,-.026),p(-1,-.008),p(-.799,-.0009),
        p(.13,.001),p(.832,-.0063),p(1,-.021),
      ]
      strip.push(strip[0])
      return strip
    })
    // Each swage carries a single tangent field from boss to shoulder,
    // including across the diagonals of the six long polished faces.
    press(b,smoked,rows,s,0,1)
    if(fine){
      press(b,finish,rows,s,1,2)
      press(b,edge,rows,s,2,3)
      press(b,finish,rows,s,3,7)
      press(b,darkCut,rows,s,7,8)
      press(b,graphite,rows,s,8,10)
    }else{
      press(b,edge,rows,s,1,2)
      press(b,finish,rows,s,2,5)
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
      sheet(b,[body,darkCut,graphite,smoked][i%4],at(.116,.233,a),at(.116,.233,d),
        at(.092,.068,d-.235*q.s),at(.092,.068,a-.235*q.s),axis[0])
    }
    turn(graphite,[[.092,.068],[.111,0]])
    return
  }
  turn(graphite,[[.107,.252],[.116,.249]])
  turn(edge,[[.116,.249],[.12,.246],[.12,.243]])
  turn(body,[[.12,.243],[.115,.232],[.11,.229]])
  turn(smoked,[[.11,.229],[.097,.224]])
  turn(barrel,[[.097,.224],[-.085,.224]])
  // Keep the spoke and rim budget by sampling the small central boss
  // less often than the much broader outer bead.
  const n=fine?26:18
  turn(graphite,[[-.068,.053],[-.011,.064],[.078,.066],[.091,.069]],n)
  turn(body,[[.091,.069],[.098,.061],[.098,.03]],n)
  turn(edge,[[.098,.03],[.104,.028],[.104,.025]],n)
  turn(graphite,[[.104,.025],[.103,.022],[.103,0]],n)
  blades(q,edge,body)
  if(!fine)return
  for(let i=0;i<5;i++){
    const p=at(.097,.046,tau*i/5)
    turn(voidCoat,[[0,.011],[.004,.01],[.004,0]],9,p)
    turn(lightCut,[[.003,.007],[.009,.007],[.01,0]],6,p,true)
  }
  const valve=(x:number)=>at(x,.231,.55*q.s)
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
