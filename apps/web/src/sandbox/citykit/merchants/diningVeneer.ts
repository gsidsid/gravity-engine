import type { Coating } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, pair, seal, zinc } from '../tenants/workbench'
import type { DiningRoom } from './diningPlan'

const oak=metal.grit(0x8b5432),cherry=metal.grit(0x532921),ash=metal.grit(0xad7c4d)
const bronze=metal.turned(0xb58b50),tarnish=metal.turned(0x826243),edge=metal.turned(0xbeb6a0)
const iron=metal.satin(0x3b3c3f),peat=metal.cord(0x3e3a31),honey=metal.cord(0xc29b53)
const leaf=metal.cord(0x4e7266),port=metal.cord(0x832e2a),flax=metal.cord(0xb79970)
const blue=metal.cord(0x354b59),ivory=metal.ceramic(0xc8bea5)
type Sash=DiningRoom['sash']

export function cloth(b:Bench,sash:Sash,code:number){
  switch(sash){
    case 'tea':return b.ice?leaf:b.dry?flax:peat
    case 'coffee':return b.dry?blue:flax
    case 'bread':return code%3===2?honey:flax
    case 'grill':return b.ice?blue:port
    case 'bistro':return b.dry?leaf:port
    case 'steam':return b.ice?port:blue
  }
}

// A settee faces into the room, so the street sees the timber ladder,
// the reverse of the pad and its fastenings. Keep those surfaces off the
// pane and out of the path of the underside sill cap.
export function ladder(b:Bench,x:number,z:number,w:number,count:number,sash:Sash,trim:Coating){
  const {box,fine,ice,dry}=b
  const wood=sash==='tea'?oak:sash==='bread'?ash:sash==='coffee'?cherry:trim
  const metal=ice&&sash!=='tea'?edge:dry?tarnish:bronze
  // Rails engage the two legs and top capping, with air around the
  // textile and a narrow welt visible between the lumbar and head pads.
  box(wood,x,.546,z+.182,w-.063,.087,.064)
  box(wood,x,1.058,z+.189,w-.057,.057,.071)
  for(const s of pair){
    const u=x+s*(w*.5-.075)
    box(sash==='grill'?iron:wood,u,.841,z+.18,.061,.791,.077)
    if(fine)box(metal,u,.671,z+.218,.033,.117,.012)
  }
  const pitch=w/count
  for(let j=0;j<count;j++){
    const a=x+w*((j+.5)/count-.5)
    if(sash==='tea'){
      const n=pitch>1.037?5:3
      for(let i=0;i<n;i++){
        const v=a+.676*pitch*((i+.5)/n-.5)
        box(i===1?ash:oak,v,.807,z+.204,.043,.478,.057)
        if(fine)box(bronze,v,.883,z+.235,.033,.051,.011)
      }
      box(metal,a,.592,z+.209,pitch-.112,.027,.055)
    }else if(sash==='coffee'){
      // Harness leather wraps the lower rail and doubles back under
      // a brass buckle. The two stitched belts retain the cushion.
      for(const s of pair){
        const v=a+pitch*s*.207
        box(peat,v,.808,z+.194,.086,.577,.068)
        box(bronze,v,.889,z+.233,.102,.066,.039)
        if(fine)box(cherry,v,.921,z+.249,.062,.107,.026)
      }
      box(wood,a,.762,z+.17,pitch-.108,.064,.107)
    }else if(sash==='bread'){
      for(const s of pair)box(ash,a,.817+s*.117,z+.202,pitch-.082,.135,.06)
      if(fine){
        box(cherry,a,.721,z+.229,pitch-.146,.016,.021)
        box(bronze,a,.888,z+.224,pitch-.169,.012,.028)
      }
    }else if(sash==='bistro'){
      const n=pitch>.901?4:3
      for(let i=0;i<n;i++){
        const v=a+pitch*((i+.5)/n-.5)
        b.pan(dry?leaf:port,v,.811,z+.19,pitch/n-.026,.441,.078,.024)
        if(fine)box(metal,v,.915,z+.227,.029,.027,.013)
      }
    }else if(sash==='grill'){
      box(iron,a,.704,z+.181,pitch-.087,.25,.09)
      box(metal,a,.721,z+.224,pitch-.175,.038,.021)
      for(const sign of pair)box(iron,a+sign*pitch*.305,.924,z+.177,.073,.268,.052)
    }else{
      for(const s of pair){
        const u=a+s*pitch*.294
        box(wood,u,.819,z+.197,.058,.593,.057)
        if(fine)box(edge,u,.605,z+.223,.046,.057,.015)
      }
      box(metal,a,.885,z+.194,pitch-.094,.038,.055)
    }
    if(fine)box(metal,a,1.15,z+.203,pitch-.174,.012,.018)
  }
}

// Edge bindings and kick rails on the seating opposite the high sill.
export function seatEdge(b:Bench,x:number,z:number,w:number,back:number,c:number){
  const {box,fine,ice}=b
  const metal=ice?edge:bronze
  const s=back>x?1:-1
  box(c%2===1?cherry:oak,back-.023*s,.738,z+.282,.058,.299,.043)
  box(metal,back-.023*s,.668,z+.304,.057,.041,.027)
  box(metal,x,.316,z+.272,w-.144,.026,.033)
  if(fine){
    box(seal,x,.139,z+.284,w-.102,.018,.025)
    box(ice?zinc:ash,back-.018*s,.832,z+.305,.053,.019,.021)
  }
}

export function waitingRail(b:Bench,x:number,w:number,d:number,sash:Sash){
  const {box,fine}=b
  const m=sash==='grill'||sash==='coffee'?iron:cherry
  box(m,x,.688,d-.159,w-.2,.071,.071)
  for(const s of pair){
    const u=x+s*(w*.5-.17)
    box(m,u,.683,d-.163,.062,.412,.053)
    if(fine)box(bronze,u,.726,d-.128,.027,.07,.021)
  }
}

// One return at the last light. Two drawers below the top and just the
// things being used during service. No row of display products.
export function dresser(b:Bench,p:DiningRoom,x:number,w:number){
  const {box,fine,ice,dry}=b
  const {depth:d,sash}=p
  const top=sash==='coffee'||sash==='grill'?iron:dry?cherry:oak
  const pull=ice?edge:bronze
  const span=w-.321
  for(const s of pair){
    const q=x+span*.244*s
    box(top,q,.723,d-.127,span*.473,.238,.053)
    box(pull,q,.82,d-.099,Math.min(.338,.29*span),.033,.044)
    if(fine)box(seal,q,.807,d-.079,.202,.017,.021)
  }
  // A folded covering, a steel warmer or a ceramic drip tray under
  // the coffee linen. The full centre of the return stays unoccupied.
  const v=x+p.side*span*.277,wide=Math.min(.619,span*.295)
  if(span<1.53)return
  if(sash==='tea'||sash==='coffee'){
    box(top,v,.999,d-.339,wide,.088,.403)
    box(pull,v,1.032,d-.148,wide+.018,.032,.051)
    box(ivory,v,1.091,d-.311,wide-.064,.119,.223)
    if(fine)box(flax,v,1.154,d-.325,wide-.106,.022,.124)
  }else{
    const heated=sash==='steam'||sash==='grill'
    box(heated?iron:flax,v,1.012,d-.412,wide,.12,.312)
    box(heated?zinc:ivory,v,1.072,d-.43,wide-.056,.048,.277)
    box(heated?pull:peat,v,1.039,d-.261,wide-.173,.043,.051)
  }
}
