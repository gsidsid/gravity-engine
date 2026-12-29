import type { Coating, V } from '../../../vessel/geometry'
import { tau, sub } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Car, sides } from '../../../urban/fleet/schedule'
import { sheet } from '../motor/die'
import { upright, rotor } from './rimBrake'
import { tyre } from './rimTyre'
import { type Jig, jig, voidCoat, graphite, satin, smoked, lightCut } from './rimTool'

const salt=metal.satin(0xa6b1b1), silver=metal.turned(0xb9bdb3)
const dust=metal.satin(0xa0937d), shadow=metal.carbon(0x23282a)
const cap=metal.enamel(0x295854)

// Keep the same brake sweep. A narrower ring of eight through ports
// surrounds the sealed hub cover. Each port has a pressed return into
// the brake chamber, leaving the inside wall and disc in view.
function cover(q:Jig){
  const {fine,mid,b,s,centre,turn,axis,at,count}=q
  const coat=b.theme==='ice'?salt:b.theme==='badlands'?dust:silver
  if(!mid){
    turn(coat,[[.107,.252],[.116,.214]])
    for(let j=0;j<count;j++){
      const p=(i:number,k:number)=>at(k?.11:.116,k?.127:.214,tau*i/count)
      sheet(b,j%2?graphite:coat,p(j,0),p(j+1,0),p(j+1,1),p(j,1),axis[0])
    }
    turn(coat,[[.11,.127],[.106,.066]])
    turn(cap,[[.106,.066],[.112,0]])
    return
  }
  // Bearing tube and retainer keyed to the upright. The edge of the
  // tube is buried in a spun land at the back of the rain cap.
  turn(graphite,[[-.068,.05],[-.008,.064],[.083,.062],[.092,.052]],fine?24:12)
  turn(shadow,[[.107,.252],[.117,.249],[.119,.242]])
  turn(lightCut,[[.119,.242],[.119,.232],[.115,.224]])
  turn(coat,[[.115,.224],[.111,.211],[.098,.205]])
  turn(smoked,[[.098,.205],[.078,.205],[.077,.223],[-.085,.224]])
  // The area inside the vents is dished to protect the badge and
  // fasteners. Give the broad face its own satin turn and narrow lip.
  turn(coat,[[.073,.132],[.109,.132],[.115,.125],[.115,.113],[.105,.082]])
  turn(satin,[[.105,.082],[.1,.075],[.098,.062],[.085,.055],[.085,.039]])
  turn(graphite,[[.085,.039],[.101,.037],[.103,.035]],fine?24:16)
  turn(cap,[[.103,.035],[.106,.031],[.106,0]],fine?24:16)

  // Leading and trailing corners are drawn separately. A stamped
  // tangential vane closes the heel of each opening against salt spray.
  for(let i=0;i<8;i++){
    const anchor=tau*i/8
    const loop=(r:number,x:number,w:number,d:number)=>{
      const point=(k:number,h:number):V=>at(x+h,r,anchor+s*(d+k*w))
      const row=[point(-.95,-.034),point(-1,-.009),point(-.828,0)]
      if(fine)row.push(point(-.59,.002),point(-.385,.002))
      return row.concat([point(.837,-.003),point(1,-.01),point(.953,-.034)])
    }
    const rails=[loop(.126,.109,.317,-.034),loop(.143,.112,.213,-.02)]
    if(fine)rails.push(loop(.182,.114,.181,.006))
    rails.push(loop(.198,.113,.196,.014),loop(.213,.107,.269,.02))
    for(let n=1;n<rails.length;n++){
      const a=rails[n-1],c=rails[n]
      for(let k=1;k<a.length;k++){
        const m=k===1||k===a.length-1?shadow:k===2||k===3&&fine?lightCut:coat
        const side=k===1?sub(a[0],a.at(-1)!):k===a.length-1?sub(a.at(-1)!,a[0]):axis[0]
        sheet(b,m,a[k-1],a[k],c[k],c[k-1],side)
      }
    }
  }
  if(!fine)return
  for(let i=0;i<5;i++){
    const p=at(.092,.067,tau*(i+.5)/5)
    turn(voidCoat,[[0,.01],[.01,.01],[.011,0]],8,p)
    turn(silver,[[.009,.006],[.015,.006],[.015,0]],6,p,true)
  }
  turn(lightCut,[[.104,.023],[.108,.021],[.108,.015],[.104,.013]],8,centre,true)
}

// In silhouette a 16-station lip keeps two stations per port and the
// four contact extrema. The closer drawings retain the swept rubber
// shoulders, but use a lighter carcass than the long-distance coupe.
export function namiWheels(b:Car){
  for(const s of sides)for(const z of b.axles){
    const base=jig(b,s,z)
    const count=b.fine?40:b.mid?20:16
    const turn=(m:Coating,rows:[number,number][],n=count,p=base.centre,flat=false)=>
      base.turn(m,rows,n,p,flat)
    const q={...base,count,turn}
    upright(q)
    b.g.articulated(-32-z,()=>{
      tyre(q)
      if(b.mid)rotor(q)
      cover(q)
    },b.r*.25)
  }
}
