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

// Same bearings, brake and tyre seat on all three exchanges. A split
// forging for the valley, handed snow shields that pump water out of
// the winter rim, and an open six-arm centre on the rough-road wheel.
// Each radial course gives radius, external land, width and offset.
type Section=[radius:number,x:number,half:number,bend:number]
const split:Section[]=[
  [.124,.109,.132,.15],[.142,.112,.096,.166],[.173,.116,.067,.214],
  [.197,.113,.074,.257],[.214,.108,.117,.252],
]
const winter:Section[]=[
  [.137,.108,.363,-.1],[.155,.116,.351,-.054],[.176,.118,.329,-.013],
  [.191,.116,.291,.041],[.213,.109,.285,.133],
]
const quarry:Section[]=[
  [.108,.105,.358,.054],[.129,.109,.276,.028],[.162,.112,.184,0],
  [.192,.115,.159,-.037],[.213,.109,.23,-.043],
]

function cover(q:Jig){
  const {fine,mid,b,s,centre,turn,axis,at,count}=q
  const ice=b.theme==='ice',dry=b.theme==='badlands'
  const arms=ice?7:dry?6:5
  const splitWheel=!ice&&!dry
  const coat=ice?salt:dry?dust:silver
  const land=ice?.144:dry?.116:.132
  if(!mid){
    turn(coat,[[.107,.252],[.116,.214]])
    for(let j=0;j<count;j++){
      const p=(i:number,k:number)=>at(k?.11:.116,k?land-.005:.214,tau*i/count)
      const u=(j+.5)*arms/count
      const open=Math.abs(u-Math.round(u))<(ice?.095:.271)
      sheet(b,open?graphite:coat,p(j,0),p(j+1,0),p(j+1,1),p(j,1),axis[0])
    }
    turn(ice?coat:satin,[[.11,land-.005],[.106,.066]])
    turn(cap,[[.106,.066],[.112,0]])
    return
  }
  // The carrier turns inside the same bearing tube. The polished lip
  // and recessed ring outside the caliper keep their original sweep.
  turn(graphite,[[-.068,.05],[-.008,.064],[.083,.062],[.092,.052]],fine?24:12)
  turn(shadow,[[.107,.252],[.117,.249],[.119,.242]])
  turn(lightCut,[[.119,.242],[.119,.232],[.115,.224]])
  turn(dry?smoked:coat,[[.115,.224],[.111,.211],[.098,.205]])
  turn(smoked,[[.098,.205],[.078,.205],[.077,.223],[-.085,.224]])
  turn(ice?coat:dry?dust:satin,[[.073,land],[.108,land],[.115,land-.007],[.115,land-.016],[.105,.082]])
  turn(dry?graphite:satin,[[.105,.082],[.1,.075],[.098,.062],[.085,.055],[.085,.039]])
  turn(graphite,[[.085,.039],[.101,.037],[.103,.035]],fine?24:16)
  turn(cap,[[.103,.035],[.106,.031],[.106,0]],fine?24:16)

  const ribs=ice?winter:dry?quarry:split
  for(let i=0;i<arms*(splitWheel?2:1);i++){
    const anchor=splitWheel?tau*(i>>1)/arms:tau*(i+.5)/arms
    const hand=splitWheel?(i%2?-1:1):s
    const rails=ribs.filter((_,k)=>fine||k!==2).map(([r,x,w,d])=>{
      const p=(u:number,h:number):V=>at(x+h,r,anchor+hand*d+u*w)
      if(splitWheel){
        // Deeper undercut behind the leading rolled edge. Opposed
        // arms separate at the hub and open to a full-width throat.
        return fine?[p(-.91,-.027),p(-1,-.006),p(-.735,0),p(.327,.002),p(.87,0),p(1,-.007),p(.93,-.027)]:
          [p(-.91,-.027),p(-1,-.006),p(.847,.001),p(1,-.027)]
      }
      if(ice){
        const row=[p(-.947,-.028),p(-1,-.008),p(-.899,-.003)]
        if(fine)row.push(p(-.691,-.001),p(.521,.001))
        return row.concat([p(.807,0),p(1,-.008),p(.903,-.027)])
      }
      // Copper casting has a broad dark channel between the two
      // machined lips, with the anodised support ribs left exposed.
      const row=[p(-.952,-.026),p(-1,-.005),p(-.81,.001)]
      if(fine)row.push(p(-.47,.001),p(-.303,-.005),p(.303,-.005),p(.47,.001))
      return row.concat([p(.81,.001),p(1,-.005),p(.952,-.026)])
    })
    for(let n=1;n<rails.length;n++){
      const a=rails[n-1],c=rails[n]
      for(let k=1;k<a.length;k++){
        const face=k===1||k===a.length-1?shadow:
          dry&&fine&&k>=4&&k<=6?smoked:k===2&&fine?lightCut:coat
        const side=k===1?sub(a[0],a.at(-1)!):k===a.length-1?sub(a.at(-1)!,a[0]):axis[0]
        sheet(b,face,a[k-1],c[k-1],c[k],a[k],side)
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

// In silhouette a 16-station lip retains the four contact extrema.
// The closer drawings retain the swept rubber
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
