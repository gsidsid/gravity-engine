import { metal } from '../../port/metalwork'
import { type Bench, pair, seal, soot, zinc } from '../tenants/workbench'
import { ash, brass, chalk, coal, milk, nickel, steel, tea, vertical, warm } from './diningRoom'
import { lightfall } from './diningLightfall'

const hide=metal.cord(0x5e3d2e),vinyl=metal.cord(0x354241)
const tin=metal.satin(0x626765),oak=metal.grit(0x774e33)
const linen=metal.cord(0xb59e73),slate=metal.grit(0x4b4841)
const curry=metal.ceramic(0xa85a28),paper=metal.grit(0xb7915e)
const clip=metal.turned(0x897760),binding=metal.cord(0x352e26)

// Glass stays within the original 220 mm radius pendant reservation.
// The bronze bail continues into the roof shoe. The warm core sits
// under a dark spun reflector, protected by a lower wire guard.
export function cage(b:Bench,x:number,y:number,z:number,broad:boolean){
  const {t,at,fine,box}=b
  const n=fine?13:9
  box(coal,x,3.112,z,.178,.142,.169)
  t.pipe(seal,at(x,y+.179,z),at(x,3.095,z),.016,6)
  b.pan(clip,x,y+.198,z,.094,.117,.084,.014)
  const m=b.dry?brass:b.ice?steel:slate
  const r=broad?.192:.143
  t.turn(m,at(x,y,z),[[.014,r],[.061,r],[.132,r*.537],[.141,.065],
    [.179,.05],[.179,0]],n,vertical)
  t.pipe(warm,at(x,y-.096,z),at(x,y+.134,z),.096,n)
  if(fine){
    for(const s of pair)t.beam(coal,at(x+s*(r-.008),y+.037,z),at(x+s*.094,y-.127,z),.014,.018)
    t.band(clip,at(x,0,z),y-.124,y-.11,.114,.087,.003,n,vertical)
    t.pipe(coal,at(x,y+.431,z),at(x,y+.51,z),.029,7)
  }
}

function seat(b:Bench,x:number,z:number,end:boolean){
  const {t,at,box,fine}=b
  const m=end?hide:vinyl
  for(const s of pair){
    const a=x+s*.16
    t.beam(steel,at(a,.016,z+.137),at(a,.698,z+.102),.036,.029)
    t.beam(tin,at(a,.017,z-.153),at(a,.682,z-.112),.031,.033)
    if(fine)box(clip,a,.317,z-.01,.026,.027,.287)
  }
  box(ash,x,.681,z,.381,.067,.299)
  box(zinc,x,.291,z+.124,.359,.031,.03)
  t.loft(m,[[.69,.196,.159,.031],[.734,.203,.17,.037],[.768,.181,.152,.031]],at(x,0,z),vertical)
  if(end){
    for(const s of pair)t.beam(steel,at(x+s*.149,.642,z-.124),
      at(x+s*.151,.933,z-.172),.032,.023)
    b.pan(ash,x,.92,z-.171,.392,.121,.046,.029)
  }
}

// Built in at the window. A broad brushed edge, welt, toe rail, angled
// knee braces and a removable tray distinguish the serving side. The
// clear area between the trays is left free for the next order.
export function mealRail(b:Bench,x:number,w:number,d:number,count:number,end:boolean){
  const {box,t,at,fine}=b,z=d-.402
  const deck=end?slate:ash
  box(coal,x,.919,z,w-.053,.107,.383)
  box(deck,x,.991,z,w,.066,.471)
  box(nickel,x,.987,z+.234,w-.016,.033,.023)
  box(clip,x,.947,z+.194,w-.133,.018,.014)
  for(const s of pair){
    const a=x+s*(w*.5-.108)
    box(tin,a,.483,z+.087,.081,.944,.078)
    box(seal,a,.051,z+.087,.166,.074,.209)
    t.beam(steel,at(a,.599,z+.068),at(a,.885,z-.163),.049,.044)
    box(coal,a,.333,z+.023,.056,.051,.304)
  }
  t.pipe(brass,at(x-w*.5+.066,.337,z-.121),at(x+w*.5-.066,.337,z-.121),.022,8)
  for(let j=0;j<count;j++)seat(b,x+w*((j+.5)/count-.5),z-.411-.014*(j%2),j===0)
  const q=x+w*(end?.178:-.184)
  const p=at(q,1.043,z+.013),n=fine?14:9
  box(oak,q,1.033,z,.599,.028,.374)
  t.turn(end?tea:chalk,p,[[-.003,0],[0,.061],[.071,.124],
    [.115,.138],[.117,.13],[.104,.117],[.032,.057],[.025,0]],n,vertical)
  t.pipe(curry,at(q,1.132,z+.013),at(q,1.136,z+.013),.112,n)
  box(linen,q+.195,1.05,z+.016,.099,.019,.217)
  if(fine){
    for(const s of pair)t.beam(binding,at(q+.18+.015*s,1.063,z-.081),
      at(q+.218+.011*s,1.062,z+.129),.009,.01)
    t.pipe(tin,at(q-.216,1.042,z+.044),at(q-.216,1.199,z+.044),.047,9,.048)
    t.pipe(seal,at(q-.216,1.197,z+.044),at(q-.216,1.201,z+.044),.042,8)
  }
  if(!end){
    const a=x+w*.291
    box(tin,a,1.045,z+.086,.381,.049,.155)
    box(ash,a+.088,1.142,z+.086,.151,.171,.112)
    t.pipe(tea,at(a-.067,1.055,z+.088),at(a-.067,1.21,z+.088),.068,n)
    t.pipe(brass,at(a-.067,1.193,z+.088),at(a-.067,1.233,z+.088),.067,n)
  }
}

// Bag pickup at the last pane, in the truck sightline. Stacked insulated
// sleeves clipped to an open shelf and a tied meal parcel on the scale.
// Cable for the operator terminal drops behind the frame.
export function packingBench(b:Bench,x:number,d:number,w:number){
  const {box,t,at,fine}=b
  const z=d-.514,span=w-.254,a=x-span*.234
  const first=t.pos.length/3
  box(soot,x,.118,z,span-.222,.209,.44)
  box(tin,x,.521,z,span-.079,.717,.557)
  box(oak,x,.914,z,span,.104,.686)
  box(clip,x,.922,z+.343,span-.047,.051,.018)
  for(const s of pair){
    const u=a+s*.359
    if(s>0)box(coal,u,1.147,z-.151,.039,.437,.044)
    box(zinc,u,1.349,z-.026,.041,.045,.375)
  }
  box(steel,a,1.375,z-.037,.865,.046,.387)
  box(seal,a,1.394,z+.127,.832,.052,.061)
  for(let j=0;j<2;j++){
    const y=1.003+j*.121
    b.pan(j?hide:vinyl,a,y+.028,z,.512,.139,.373,.048)
    for(const s of pair)box(binding,a+s*.151,y+.031,z+.184,.031,.123,.016)
    box(clip,a+.127,y+.037,z+.196,.071,.031,.019)
  }
  const c=x+span*.219
  box(zinc,c,1.001,z+.024,.624,.084,.477)
  box(ink,c,1.045,z+.017,.531,.043,.413)
  box(paper,c-.073,1.21,z+.012,.266,.305,.197)
  box(ash,c-.072,1.361,z+.008,.278,.057,.077)
  box(linen,c-.079,1.198,z+.117,.176,.078,.026)
  if(fine){
    for(const s of pair){
      const u=c-.071+s*.086
      t.beam(tin,at(u,1.368,z+.019),at(u,1.453,z+.007),.013,.015)
    }
    t.pipe(clip,at(c-.163,1.447,z+.007),at(c+.023,1.447,z+.007),.009,7)
  }
  const u=c+.211
  box(tin,u,1.206,z-.155,.037,.317,.052)
  b.pan(seal,u,1.377,z-.09,.252,.165,.114,.024)
  b.pan(tea,u,1.376,z-.031,.215,.127,.018,.014)
  box(nickel,u-.046,1.397,z-.02,.062,.016,.009)
  if(fine){
    t.beam(binding,at(u,1.323,z-.122),at(u+.066,1.225,z-.202),.017,.019)
    t.beam(binding,at(u+.065,1.232,z-.204),at(u+.047,.922,z-.291),.014,.016)
  }
  // Narrow task lamp carried on a single cantilever post.
  const lamp=a-.026
  box(ink,a-.356,1.551,z-.154,.053,1.232,.064)
  box(tin,lamp,2.149,z-.106,.879,.061,.19)
  box(milk,lamp,2.112,z-.092,.763,.026,.068)
  lightfall(b,first,lamp,2.091,z-.09,.742)
}

const ink=metal.carbon(0x242626)
