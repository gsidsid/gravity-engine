import type { Coating, V } from '../../../vessel/geometry'
import { tau, sub } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Car, sides } from '../../../urban/fleet/schedule'
import { sheet } from '../motor/die'
import { upright, rotor } from './rimBrake'
import { roadCasing } from './rimTyre'
import { type Jig, jig, voidCoat, graphite, satin, smoked } from './rimTool'

const salt=metal.satin(0x464d52),slate=metal.satin(0x343c43)
const dust=metal.satin(0x594f42),shadow=metal.carbon(0x1b2024)
// Coarse anti-chip powder on the inner barrel. Keep it in the carbon
// family as both flexible stocks receive rolling tread and bead wear.
const barrel:Coating=[0x0e1316,.902,68]
const fillet=metal.satin(0x666d70),edge=metal.satin(0x9d9b92)
const curb=metal.elastic(0x242728),heel=metal.elastic(0x16191b)
const cap=metal.enamel(0x183332)

// Radial forgings on a five-bolt centre. Stations are radius, axial
// crown and half angle. The root sits behind the lug circle. The
// throat bows clear of the fixed caliper before diving into the rim.
type Section=[radius:number,x:number,half:number]
const forged:Section[]=[
  [.073,.079,.342],[.106,.097,.215],[.138,.108,.162],
  [.185,.114,.162],[.215,.105,.239],
]
const winter:Section[]=[
  [.073,.079,.314],[.109,.099,.249],[.137,.108,.174],
  [.187,.111,.174],[.215,.105,.226],
]
const quarry:Section[]=[
  [.073,.079,.329],[.104,.095,.226],[.139,.107,.171],
  [.187,.112,.171],[.215,.105,.213],
]

function cover(q:Jig){
  const {fine,mid,b,s,centre,turn,axis,at,count}=q
  const ice=b.theme==='ice',dry=b.theme==='badlands'
  const arms=ice?7:dry?6:5
  const coat=ice?salt:dry?dust:slate
  const land=.082
  if(!mid){
    turn(heel,[[.107,.252],[.114,.235]])
    turn(fillet,[[.114,.235],[.116,.212]])
    for(let j=0;j<count;j++){
      const p=(i:number,k:number)=>at(k?.089:.116,k?land:.212,tau*i/count)
      const u=(j+.5)*arms/count
      const open=Math.abs(u-Math.round(u))<(ice?.307:.348)
      sheet(b,open?graphite:coat,p(j,0),p(j+1,0),p(j+1,1),p(j,1),axis[0])
    }
    turn(coat,[[.089,land],[.089,.034]])
    turn(cap,[[.089,.034],[.093,0]])
    return
  }

  // The rubber curb guard rolls down to a 470 mm lip. Only the
  // three-millimetre witness of the turned rim catches full light.
  turn(heel,[[.107,.252],[.113,.249]])
  turn(curb,[[.113,.249],[.115,.24],[.114,.235]])
  turn(graphite,[[.114,.235],[.116,.231],[.118,.227]])
  turn(edge,[[.118,.227],[.118,.224]])
  turn(coat,[[.118,.224],[.111,.216],[.102,.208]])
  turn(barrel,[[.102,.208],[.078,.208],[.077,.223],[-.085,.224]])

  const hub=fine?24:16
  turn(graphite,[[-.068,.05],[-.008,.064],[.074,.061],[.078,land]],fine?20:12)
  turn(coat,[[.078,land],[.084,land],[.087,land-.004],[.089,.044],[.086,.036]],hub)
  turn(shadow,[[.086,.036],[.089,.033],[.091,.032]],hub)
  turn(cap,[[.091,.032],[.093,.028],[.093,0]],hub)

  const ribs=ice?winter:dry?quarry:forged
  for(let i=0;i<arms;i++){
    const anchor=tau*(i+.5)/arms
    const rails=ribs.filter((_,k)=>fine||k!==1).map(([r,x,w])=>{
      const p=(u:number,h:number):V=>at(x+h,r,anchor+s*u*w)
      const a=p(-.91,-.026),l=p(-1,-.008),h=p(1,-.008),c=p(.91,-.026)
      if(!fine)return [a,l,p(-.661,0),p(.661,0),h,c]
      if(dry)return [a,l,p(-.811,.001),p(-.48,.001),p(-.34,-.005),
        p(.34,-.005),p(.48,.001),p(.811,.001),h,c]
      if(ice)return [a,l,p(-.81,-.002),p(-.667,.001),
        p(.667,.001),p(.81,-.002),h,c]
      // Two narrow cuts on a low ridge. The depth changes across the
      // web while the outline stays radial on both sides of the car.
      return [a,l,p(-.827,-.004),p(-.694,-.001),p(-.47,.001),
        p(.631,-.001),p(.823,-.004),h,c]
    })
    for(let n=1;n<rails.length;n++){
      const a=rails[n-1],c=rails[n]
      for(let k=1;k<a.length;k++){
        const back=k===1||k===a.length-1
        const face=back?shadow:!fine?coat:
          dry?k===5?smoked:k===2||k===8?fillet:coat:
          ice?k===3||k===5?fillet:coat:
          k===3?fillet:k===2||k===7?graphite:coat
        const side=k===1?sub(a[0],a.at(-1)!):k===a.length-1?sub(a.at(-1)!,a[0]):axis[0]
        sheet(b,face,a[k-1],c[k-1],c[k],a[k],side)
      }
    }
  }
  if(!fine)return
  for(let i=0;i<5;i++){
    const p=at(.082,.056,tau*(i+.5)/5)
    turn(voidCoat,[[0,.01],[.008,.01],[.009,0]],8,p)
    turn(satin,[[.008,.006],[.012,.006],[.012,0]],6,p,true)
  }
  turn(fillet,[[.092,.017],[.094,.016],[.094,.013],[.092,.012]],8,centre,true)
}

export function namiWheels(b:Car){
  for(const s of sides)for(const z of b.axles){
    const base=jig(b,s,z)
    const count=b.fine?40:b.mid?20:16
    const turn=(m:Coating,rows:[number,number][],n=count,p=base.centre,flat=false)=>
      base.turn(m,rows,n,p,flat)
    const q={...base,count,turn}
    upright(q)
    b.g.articulated(-32-z,()=>{
      roadCasing(q,false)
      if(b.mid)rotor(q,2)
      cover(q)
    },b.r*.25)
  }
}
