import { type Axes, type V, type Coating, tau, Y, sub } from '../../../vessel/geometry'
import { type Car, iron, sides } from '../../../urban/fleet/schedule'
import { metal } from '../../../port/metalwork'
import { type Wheel } from '../motor/axle'
import { drive } from '../motor/axleHub'
import { sheet } from '../motor/die'
import { freightTyres } from './freightTyres'

const scale=metal.carbon(0x403c35),navy=metal.carbon(0x41494d)
const under=metal.carbon(0x161a1c),drum=metal.satin(0x55504b)
const spun=metal.turned(0xbeb8a7),brush=metal.satin(0x888685)
const oxide=metal.satin(0x8a735e),alloy=metal.satin(0xa3adae)
const stub=metal.elastic(0x1a1c1c),key=metal.amber(0xb67d35)

type Pair=[number,number]

// The zinc bead seats and drop centre run from the rubber to the
// exposed drum. The front dish opens toward the hub to protect the
// steering knuckle. Each drive wheel has an offset reduction cover.
function rim(q:Wheel){
  const {power,b,turn,fine,seat,core,at,axis,s}=q
  const lacquer=b.theme==='ice'?alloy:b.theme==='badlands'?oxide:brush
  const dark=b.theme==='badlands'?scale:navy
  const count=b.model===5?8:10
  if(!b.mid){
    turn(spun,[[.966,seat],[1.064,seat-.043]])
    turn(dark,[[1.064,seat-.043],[.79,core]])
    turn(lacquer,[[.79,core],[1.074,0]])
    return
  }
  turn(under,[[.966,seat],[1.054,seat+.012]])
  turn(spun,[[1.054,seat+.012],[1.083,seat-.003],[1.083,seat-.029]])
  turn(lacquer,[[1.083,seat-.029],[1.041,seat-.046],[.88,seat-.071]])
  turn(dark,[[.88,seat-.071],[.601,seat-.076],[.128,seat-.113]])
  if(fine){
    turn(under,[[.128,seat-.113],[.129,seat-.172]])
    turn(drum,[[.129,seat-.172],[.166,.353],[.183,.342]])
    turn(under,[[.183,.342],[.21,core-.032]])
  }else turn(under,[[.128,seat-.113],[.21,core-.032]])
  drive(q)

  // A formed web between adjacent hand holes. The leading bevel
  // and visible return enter the turned hub shoulder at one end,
  // then disappear into the rolled rim at the other.
  for(let j=0;j<count;j++){
    const angle=(j+.5)*tau/count
    const pivot=tau/(2*count)
    const web=(x:number,r:number,w:number)=>{
      const p=(k:number,d:number)=>at(x+d,r,angle+s*pivot*k*w)
      return [p(-.88,-.181),p(-1,-.078),p(-.824,-.022),p(0,.008),
        p(.824,-.022),p(1,-.078),p(.88,-.181)]
    }
    const row=[web(.792,core-.026,.962),web(power?.859:.934,core+.011,.867)]
    if(fine)row.push(web(power?.756:1.018,core+.074,.662))
    row.push(web(power?.692:.964,seat-.139,.581),web(power?.709:.921,seat-.102,.697),
      web(.816,seat-.066,.954))
    for(let i=1;i<row.length;i++){
      const a=row[i-1],c=row[i]
      for(let k=1;k<a.length;k++){
        if(!fine&&(k===2||k===3||k===5))continue
        const l=fine?k-1:k===6?4:k===4?1:0
        const edge=k===1||k===6
        const m=edge?under:k===2||k===5?dark:lacquer
        const side=k===1?sub(a[0],a[6]):k===6?sub(a[6],a[0]):axis[0]
        sheet(b,m,a[l],c[l],c[k],a[k],side)
      }
    }
  }
  if(!fine)return
  const a=tau/count
  const valve=(x:number)=>at(x,seat-.088,a)
  q.t.pipe(stub,valve(.535),valve(.963),.009,8)
  q.t.pipe(key,valve(.959),valve(1.061),.006,6)
}

export function freightWheels(b:Car){
  const {r,t,halfTyre:d,fine,mid,model,g}=b
  const n=fine?40:mid?16:12
  for(const s of sides)for(const z of b.axles){
    const p:V=[s*b.track,r,z],axis:Axes=[[s,0,0],Y,[0,0,s]]
    const power=z<0
    const at=(x:number,h:number,a:number):V=>
      [p[0]+s*d*x,r+r*h*Math.cos(a),z+s*r*h*Math.sin(a)]
    const turn=(m:Coating,rows:Pair[],samples=n,centre=p,flat=false)=>
      t.turn(m,centre,rows.map(([x,h]):Pair=>[x*d,h*r]),samples,axis,0,tau,flat)
    const q:Wheel={b,t,model,r,d,s,z,p,axis,n,fine,at,turn,seat:model===5?.627:.61,
      core:power?.329:.301,heavy:true,power}
    const pin=(x:number):V=>[p[0]-s*x,r,z]
    t.pipe(iron,pin(d+.53*r+.04),pin(d-.026),r*.372,fine?16:8)
    g.articulated(-32-z,()=>{
      freightTyres(q)
      rim(q)
    },r*.25)
  }
}
