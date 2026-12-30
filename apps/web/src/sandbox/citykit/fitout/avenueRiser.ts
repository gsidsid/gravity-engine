import type { Wall } from '../../urban/commons/district'
import { formedTube, metal } from '../../port/metalwork'
import { X, Y, Z, roll } from '../../vessel/geometry'
import { type Bench, bench, brass, felt, gun, hands, iron, nickel, oxide, seal, steel } from './supportsKit.ts'

const zinc=metal.satin(0xa39376),latch=metal.turned(0xb89571)
const soot=metal.grit(0x473a31),clay=metal.enamel(0x80533c)
const tile=metal.ceramic(0xb9a37e),bronze=metal.satin(0x936b48)

// Sorrel's bakery has its own outside-air riser, set into the solid
// return between the upper lights and the east gallery. The first side
// window is only 813 mm from the corner. Keep its reveal unobstructed.
export function avenueRiser(e:Wall,left:number,low:number,high:number){
  const {w,d,b}=e
  const x=(w+left)*.5
  const a=bench(d.t,'badlands','Sorrel air washer',x,0,true)
  const {box,t,at}=a
  const width=w-left,l=width*-.5,r=-l
  const y=low+4.811
  const span=(m:typeof b.main,u:number,v:number,bottom:number,top:number,z:number)=>
    t.face([at(u,top,z),at(v,top,z),at(v,bottom,z),at(u,bottom,z)],m,Z)
  const wall=.941
  span(b.main,l,r,y,high,0)
  span(b.main,l,-wall,low,y,0)
  span(b.main,wall,r,low,y,0)
  span(soot,-wall,wall,low,y,-.622)
  for(const s of hands){
    const u=s*wall
    t.face([at(u,low,0),at(u,y,0),at(u,y,-.622),at(u,low,-.622)],s<0?d.shadow:d.concrete,[-s,0,0])
    const h=s<0?low:y
    t.face([at(-wall,h,0),at(wall,h,0),at(wall,h,-.622),at(-wall,h,-.622)],
      s<0?d.deck:d.iron,[0,-s,0])
    box(s<0?gun:oxide,u*.926,low+2.411,-.19,.159,4.821,.316)
    box(zinc,u*.904,low+2.857,-.051,.067,3.651,.083)
  }
  // A rolled lip clears the dirty ledge. Liquid and dust fall away
  // from the joint at the back of the narrow tea-coloured filter.
  box(soot,-.017,low+.115,-.306,1.729,.139,.588)
  box(zinc,-.039,low+.212,-.271,1.754,.198,.491)
  box(bronze,-.051,low+.231,-.041,1.719,.096,.061)
  box(iron,.106,low+.882,-.398,1.727,1.299,.487)
  a.panel(tile,.263,low+.795,-.167,.953,.921,.153,.054)
  a.panel(gun,.235,low+.84,-.081,.714,.466,.073,.032)
  box(zinc,.212,low+.834,-.047,.413,.105,.071)
  a.stud(brass,.595,low+.532,-.096,.043)
  // Access hatch is separate from the large folded hood. The darker
  // metal at the folds continues behind the intake rather than ending
  // on the front face. The weather blades have real spaces between.
  box(seal,.217,low+2.277,-.439,1.092,1.614,.417)
  box(felt,.219,low+2.292,-.218,1.011,1.541,.062)
  for(let i=0;i<5;i++){
    const v=low+1.679+i*.29
    t.box(i===0?bronze:zinc,at(.226,v,-.164),[1.124,.086,.296],0,roll(.476))
  }
  for(const s of hands){
    const u=.218+s*.556
    box(gun,u,low+2.313,-.215,.12,1.692,.396)
    for(const h of [.228,1.39])a.stud(nickel,u,low+1.483+h,-.029,.044)
  }
  t.loft(clay,[
    [low+3.118,.24,.649,.062,0,.128],[low+3.437,.247,.627,.067,0,.114],
    [low+3.889,.187,.426,.054,-.108,.293],[low+4.835,.187,.426,.054,-.108,.293],
  ],at(0,0,-.299),[Y,Z,X])
  box(soot,.134,low+3.117,-.312,1.487,.188,.566)
  box(steel,.11,low+3.216,-.114,1.425,.122,.205)
  box(gun,.281,low+4.127,-.333,1.115,.153,.59)
  formedTube(t,bronze,[at(-.46,low+.723,-.291),at(-.46,low+.723,-.112),
    at(-.593,low+1.29,-.112),at(-.593,low+3.391,-.112),at(-.329,low+3.391,-.23)],.082,.132,8)
  for(const q of [low+1.142,low+2.818]){
    box(iron,-.61,q,-.293,.389,.183,.474)
    t.pipe(latch,at(-.593,q-.074,-.112),at(-.593,q+.063,-.112),.102,8)
  }
  grate(a,l,low)
}

// The opening to the neighbouring room has its own rain ledge and a
// shielded inspection light for the filters. Stand both on the sill.
function grate(a:Bench,left:number,low:number){
  const {box,t,at}=a
  const x=left-1.842
  box(gun,x,low+.163,-.528,3.842,.187,.85)
  box(soot,x-.034,low+.208,-.439,3.899,.102,.531)
  box(clay,x+.027,low+.301,-.136,3.786,.132,.212)
  box(steel,x-.068,low+.321,-.077,3.513,.054,.079)
  for(const k of hands){
    const q=x+k*1.507
    box(iron,q,low+.143,-.692,.182,.339,1.225)
    t.beam(zinc,at(q,low+.01,-.89),at(q,low+.341,-.147),.115,.138)
  }
  box(iron,left-.415,low+.493,-.524,.98,.544,.704)
  box(oxide,left-.452,low+.511,-.217,.849,.36,.204)
  box(seal,left-.428,low+.485,-.119,.668,.171,.103)
  box(metal.optic(0xffdc96),left-.421,low+.491,-.067,.524,.096,.056)
  box(zinc,left-.398,low+.701,-.206,.965,.084,.361)
}
