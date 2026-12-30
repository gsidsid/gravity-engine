import type { Coating, V } from '../../../vessel/geometry'
import { tau, sub } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Car, sides } from '../../../urban/fleet/schedule'
import { sheet } from '../motor/die'
import { upright, rotor } from './rimBrake'
import { tyre } from './rimTyre'
import { type Jig, jig, voidCoat, graphite, satin, smoked, lightCut } from './rimTool'

const salt=metal.satin(0x9ca6aa), silver=metal.turned(0xb9bdb3)
const dust=metal.satin(0x80725d), shadow=metal.carbon(0x1b2024)
const cap=metal.enamel(0x193838),slate=metal.satin(0x475158)

// Five broad forged spokes. The cut grows out of a thin root at the
// five-bolt hub and opens into the turned lip. The seven frost shields
// and six rough-road webs use the same bearing, brake and bead seat.
// Each course gives radius, external land, angular half-width and lead.
type Section=[radius:number,x:number,half:number,bend:number]
const forged:Section[]=[
  [.098,.103,.393,-.022],[.139,.106,.277,.027],[.16,.112,.277,.027],
  [.185,.116,.277,.027],[.215,.109,.382,.062],
]
const winter:Section[]=[
  [.122,.106,.404,-.026],[.149,.111,.336,-.004],[.165,.115,.336,-.004],
  [.191,.117,.336,-.004],[.214,.11,.301,.066],
]
const quarry:Section[]=[
  [.105,.103,.354,0],[.135,.108,.219,0],[.162,.112,.219,0],
  [.183,.115,.219,0],[.216,.109,.281,0],
]

function cover(q:Jig){
  const {fine,mid,b,s,centre,turn,axis,at,count}=q
  const ice=b.theme==='ice',dry=b.theme==='badlands'
  const arms=ice?7:dry?6:5
  const coat=ice?salt:dry?dust:slate
  const land=ice?.129:dry?.113:.108
  if(!mid){
    turn(dry?dust:silver,[[.107,.252],[.116,.214]])
    for(let j=0;j<count;j++){
      const p=(i:number,k:number)=>at(k?.11:.116,k?land-.005:.214,tau*i/count)
      const u=(j+.5)*arms/count
      const open=Math.abs(u-Math.round(u))<(ice?.113:.268)
      sheet(b,open?graphite:ice||dry?coat:silver,p(j,0),p(j+1,0),p(j+1,1),p(j,1),axis[0])
    }
    turn(smoked,[[.11,land-.005],[.106,.049]])
    turn(cap,[[.106,.049],[.112,0]])
    return
  }
  // The carrier turns inside the same bearing tube. The polished lip
  // and recessed ring outside the caliper keep their original sweep.
  turn(graphite,[[-.068,.05],[-.008,.064],[.083,.062],[.092,.052]],fine?24:12)
  turn(shadow,[[.107,.252],[.117,.249],[.119,.242]])
  turn(lightCut,[[.119,.242],[.119,.237],[.116,.234]])
  turn(dry?smoked:coat,[[.116,.234],[.113,.216],[.098,.205]])
  turn(smoked,[[.098,.205],[.078,.205],[.077,.223],[-.085,.224]])
  turn(coat,[[.073,land],[.103,land],[.107,land-.005],[.107,land-.014],[.101,.082]])
  turn(dry?graphite:satin,[[.101,.082],[.1,.075],[.098,.062],[.085,.055],[.085,.039]])
  turn(graphite,[[.085,.039],[.101,.037],[.103,.035]],fine?24:16)
  turn(cap,[[.103,.035],[.106,.031],[.106,0]],fine?24:16)

  const ribs=ice?winter:dry?quarry:forged
  for(let i=0;i<arms;i++){
    const anchor=tau*(i+.5)/arms
    const rails=ribs.filter((_,k)=>fine||k!==2).map(([r,x,w,d])=>{
      const p=(u:number,h:number):V=>at(x+h,r,anchor+s*(d+u*w))
      if(!ice&&!dry){
        // A diagonal diamond-cut face opens over a dark inner barrel.
        // Keep one uninterrupted throat behind each web, with no fake
        // lugs or separate plates in the swept caliper cavity.
        const knee=.581-1.129*(r-.098)/.117
        return fine?[p(-.93,-.026),p(-1,-.007),p(-.902,-.002),
          p(knee-.116,-.003),p(knee,.001),p(.823,.002),p(1,-.005),p(.912,-.026)]:
          [p(-.94,-.026),p(-1,-.003),p(knee,0),p(1,.001),p(.91,-.026)]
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
          dry&&fine&&k>=4&&k<=6?smoked:
          !ice&&!dry?(k===(fine?5:3)?silver:fine&&k===4?lightCut:slate):
          ice&&k===3?slate:k===2&&fine?lightCut:coat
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
