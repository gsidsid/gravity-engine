import { metal, formedTube, press } from '../../port/metalwork'
import { type Stall, pair, up, tin, char, gold, nickel, lead, reed, tan,
  navy, walnut, ash, brick, linen, skin } from './arcadeKit'

const tyre=metal.elastic(0x262524),strap=metal.cord(0x49392b)
const sand=metal.enamel(0xb77a3b),port=metal.enamel(0x753429)
const canvas=metal.cord(0x364857),pine=metal.cord(0x41544a)

// A 550 mm cabin roller, wheel contact to grip. The two shells close
// towards a continuous rubber zipper track. Leave room behind the bag
// for the telescoping tubes within the weighing frame.
export function roller(b:Stall,x:number,y:number,z:number){
  const {t,at,box,rod,detail,ice,dry}=b
  const colour=ice?sand:dry?navy:port
  const c=at(x,y+.284,z)
  if(!detail){
    press(t,colour,c,[[-.123,.348,.447,.044],[-.099,.382,.473,.058],
      [.075,.379,.469,.057],[.108,.366,.458,.063],[.121,.341,.426,.053]],2,true)
    for(const s of pair){
      const u=x+s*.133
      rod(tyre,[u-.025,y+.031,z+.025],[u+.025,y+.031,z+.025],.032,16)
      rod(tyre,[u-.023,y+.031,z-.072],[u+.023,y+.031,z-.072],.032,16)
      box(lead,u,y+.059,z-.021,.055,.063,.147)
      box(tin,x+s*.078,y+.632,z-.089,.018,.294,.023)
    }
    box(char,x,y+.776,z-.089,.203,.03,.039)
    return
  }
  press(t,tyre,c,[[-.038,.378,.462,.056],[-.035,.386,.478,.056],
    [-.017,.386,.478,.056],[-.013,.374,.463,.055]],3)
  for(const s of pair){
    box(char,x+.079*s,y+.523,z-.088,.038,.03,.054,.004)
    box(lead,x+.071*s,y+.52,z+.019,.031,.044,.028)
    const u=x+s*.136
    rod(nickel,[u-.032,y+.031,z+.024],[u+.032,y+.031,z+.024],.013,9)
    box(char,u,y+.061,z+.074,.051,.035,.053,.006)
    // Short boot clips wrap around the lower moulding.
    box(lead,x+.169*s,y+.109,z+.057,.04,.069,.083,.007)
    box(tin,x+.182*s,y+.115,z+.09,.009,.037,.028)
  }
  box(tyre,x,y+.54,z+.018,.157,.02,.037,.005)
  box(gold,x+.039,y+.54,z+.034,.036,.008,.012)
  // The ribs fade near the rounded end returns. A claim tag is looped
  // through the side latch, separate from the handle.
  for(const i of [-2,-1,0,1,2]){
    const h=.366-.029*Math.abs(i)
    b.plate(colour,x+i*.062,y+.284,z+.123,.032,h,.015,.012)
  }
  box(char,x-.19,y+.344,z-.027,.025,.061,.116)
  b.plate(skin,x-.19,y+.267,z+.058,.054,.147,.029,.008)
  for(const i of [0,1,3,4,7,9])box(lead,x-.191,y+.221+i*.005,z+.072,.038,.002,.003)
}

// The soft holdall is cut from unequal, sagging gussets. Wrap each
// strap over both faces. Handles emerge from the reinforcing patches.
export function holdall(b:Stall,x:number,y:number,z:number){
  const {t,at,box,detail,ice,dry}=b
  const cloth=ice?pine:dry?canvas:tan,web=ice?tan:dry?linen:strap
  const c=at(x,y,z)
  if(!detail){
    t.loft(cloth,[[-.382,.088,.127,.052,.105,-.015],[-.326,.143,.186,.064,.138,-.011],
      [-.156,.164,.191,.059,.156,.004],[.071,.149,.181,.078,.146,-.003],
      [.269,.171,.175,.061,.165,-.008],[.363,.096,.119,.051,.12,.019]],c)
    t.loft(strap,[[-.339,.015,.151,.009,.012],[-.27,.021,.186,.013,.012],
      [.273,.021,.18,.013,.012],[.334,.016,.149,.01,.012]],c)
    for(const s of pair){
      const u=x+s*.166
      box(web,u,y+.142,z+.188,.049,.239,.038)
      box(web,u,y+.147,z-.174,.048,.239,.032)
    }
    return
  }
  for(const s of pair){
    const u=x+s*.166
    b.plate(strap,u,y+.229,z+.206,.071,.066,.014,.009)
    box(gold,u,y+.243,z+.213,.052,.012,.01)
    box(web,u,y+.142,z-.188,.045,.205,.019)
    // Reinforced feet on the shop side.
    b.rod(lead,[u,y+.083,z+.201],[u,y+.083,z+.219],.01,7)
  }
  const handle=(k:number,h:number,v:number)=>formedTube(t,web,
    [at(x-.166,y+.238,z+k*.18),at(x-.141,y+.337,z+k*.124),
      at(x-.072,y+h,z+v),at(x+.099,y+h+.01,z+v+.008),
      at(x+.151,y+.346,z+k*.122),at(x+.168,y+.242,z+k*.176)],.013,.034,7)
  handle(1,.401,.029)
  handle(-1,.432,-.011)
  b.rod(walnut,[x-.059,y+.401,z+.029],[x+.058,y+.41,z+.035],.019,10)
  b.plate(cloth,x+.018,y+.141,z+.18,.201,.14,.029,.018)
  box(char,x+.02,y+.174,z+.195,.18,.012,.006)
  box(gold,x+.078,y+.17,z+.201,.012,.027,.009)
  for(const s of pair){
    b.rod(strap,[x-.32,y+.263,z+s*.023],[x-.156,y+.319,z+s*.029],.008,7)
    b.rod(strap,[x-.156,y+.319,z+s*.029],[x+.07,y+.293,z+s*.023],.008,7)
    b.rod(strap,[x+.07,y+.293,z+s*.023],[x+.26,y+.334,z+s*.018],.008,7)
  }
}

// A folding trolley for survey gear. The upright case bears on the
// shelf and is strapped to the cross-members behind the padded hoops.
export function porterCart(b:Stall){
  const {box,at,t,rod,detail,ice,dry}=b
  const x=3.61,z=-.053
  const paint=ice?navy:dry?b.field:reed
  if(!detail){
    box(lead,x,.202,.119,1.057,.104,1.285)
    box(tyre,x,.254,.124,.953,.047,1.183)
    for(const s of pair){
      const u=x+s*.397
      for(const q of [-.369,.612]){
        rod(tyre,[u-.044,.089,q],[u+.044,.089,q],.089,24)
        box(tin,u,.143,q,.123,.073,.068)
      }
      rod(nickel,[u,.178,-.354],[u,1.368,-.354],.039,14)
      b.beam(tin,[u,.702,-.351],[u,.244,.291],.039)
    }
    rod(lead,[x-.449,1.357,-.354],[x+.449,1.357,-.354],.049,16)
    rod(paint,[x,.273,z],[x,1.662,z],.159,23,.138)
    for(const y of [.558,1.114]){
      box(lead,x,y,-.32,.829,.095,.067)
      box(walnut,x,y,-.228,.32,.105,.151)
    }
    return
  }
  for(const s of pair){
    const u=x+.397*s
    for(const q of [-.369,.612]){
      rod(tin,[u-.061,.089,q],[u+.061,.089,q],.043,11)
      box(lead,u+.056*s,.113,q,.034,.098,.043,.005)
    }
    rod(tyre,[u-.073,1.357,-.354],[u+.071,1.357,-.354],.056,11)
    rod(tin,[u,.234,.579],[u,.815,-.359],.015,8)
  }
  box(ash,x,.23,.763,.949,.054,.021)
  box(gold,x,.21,.776,.207,.024,.011)
  const c=at(x,0,z)
  t.band(lead,c,.272,.338,.173,.147,.008,15,up)
  t.band(tin,c,1.562,1.65,.156,.119,.005,17,up)
  t.turn(char,c,[[1.626,0],[1.626,.147],[1.691,.147],[1.714,.108],[1.714,0]],17,up)
  for(const y of [.558,1.114]){
    t.band(tan,c,y-.042,y+.043,.178,.145,0,19,up)
    box(gold,x+.011,y,z+.119,.093,.096,.025,.006)
    box(strap,x+.012,y+.004,z+.134,.066,.054,.014)
    for(const s of pair)box(tan,x+s*.151,y,z-.14,.033,.067,.223)
  }
  formedTube(t,strap,[at(x+.13,1.29,z+.028),at(x+.226,1.268,z+.03),
    at(x+.231,.886,z+.023),at(x+.135,.858,z+.015)],.021,.049,8)
  b.plate(brick,x,.813,z+.147,.086,.136,.018,.011)
  box(skin,x,.832,z+.158,.051,.011,.009)
  for(let i=0;i<6;i++)box(char,x-.026+i*.01,.782,z+.157,.004,.047,.006)
}
