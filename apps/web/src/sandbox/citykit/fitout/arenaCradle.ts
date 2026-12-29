import type { District } from '../../urban/strata/station'
import { formedTube, metal } from '../../port/metalwork'
import { type Bench, bench, brass, gun, hands, iron, nickel, oxide, seal, steel } from './supportsKit.ts'

const lake=metal.enamel(0x265250),rope=metal.cord(0x383939)
const galvanised=metal.satin(0x808475),wear=metal.grit(0x483f35)
const lamp=metal.optic(0xffa372),stop=metal.optic(0xf65e52)

// Arena's ticket gallery has a continuous outer rail. A docked cleaning
// cradle hangs between the existing piers. The two trucks are on the
// same runner; each has a working line and an independent arrest cable.
export function arenaCradle(b:District){
  const a=bench(b.t,b.theme,'Arena maintenance cradle',-24.716,b.v-1.777,true)
  const {t,box,at}=a
  const roof=b.plinth-1.21
  const floor=Math.min(9.774,b.plinth*.612)+.696
  const y=floor+1.723
  const half=4.152
  // Rollers clear the standing rails. The two ends of the steel track
  // stop short of the gallery ribs, with a crush block inside each end.
  const length=20.682
  const x=4.267
  box(iron,x,roof-.124,.964,length,.319,.692)
  box(galvanised,x,roof-.359,.958,length-.14,.365,.19)
  box(gun,x,roof-.559,.943,length-.215,.153,.614)
  box(wear,x+.234,roof-.488,1.173,length-.805,.105,.132)
  for(const k of hands){
    const u=x+k*(length/2-.294)
    box(oxide,u,roof-.339,.938,.283,.672,.789)
    box(seal,u-k*.163,roof-.441,.951,.164,.368,.896)
    const v=k*half
    truck(a,v,roof,y,k)
  }
  // Two toe boards, clear mesh deck and self-closing end gate.
  box(iron,0,y-.158,.864,8.739,.314,1.048)
  box(metal.grate(0x67675d),0,y-.012,.853,8.568,.065,1.096)
  box(steel,0,y-.238,1.382,8.494,.147,.128)
  box(lake,0,y+.034,1.416,8.662,.238,.121)
  box(iron,0,y+.013,.292,8.636,.184,.142)
  for(const k of hands){
    const z=k===1?1.413:.287
    for(const q of [0,.458]){
      const h=y+1.164-q
      t.pipe(q?gun:galvanised,at(-half-.128,h,z),at(half+.128,h,z),q?.042:.059,6)
    }
    for(const u of [-half,-half/2,0,half/2,half])
      box(k===1&&u===half?oxide:lake,u,y+.584,z,.087,1.216,.101)
    const u=k*half
    box(iron,u,y+.736,.842,.113,.116,1.214)
    box(steel,u,y+1.168,.848,.091,.104,1.197)
    box(oxide,u,y+.443,.853,.209,.618,.551)
  }
  // A fixed ladder ends at the self-closing gate, with handholds
  // above the landing. Keep the gate swing inside the cradle.
  for(const k of hands){
    const z=.862+k*.361
    box(steel,half+.514,floor+1.34,z,.118,2.769,.091)
    box(iron,half+.267,y-.147,z,.587,.152,.181)
    box(gun,half+.521,floor+.036,z,.382,.146,.229)
  }
  for(let i=1;i<=5;i++){
    const h=floor+i*.304
    box(i===1?oxide:gun,half+.538,h,.862,.163,.083,.792)
  }
  // The deck runs level. A replaceable heel in each sill saddle
  // carries it when parked and leaves the ropes unloaded overnight.
  for(const u of [-3.336,3.281]){
    box(gun,u,floor+.716,.907,.211,1.496,.852)
    box(iron,u,floor+.05,.923,.529,.197,1.016)
    box(brass,u,floor+1.405,.901,.463,.237,.926)
    box(steel,u,floor+.747,1.332,.096,1.027,.122)
  }
  const u=half-.209
  box(oxide,u,y+.499,1.333,.888,.816,.369)
  box(iron,u,y+.463,1.504,.646,.446,.136)
  box(stop,u+.023,y+.484,1.568,.342,.217,.067)
  box(steel,u+.034,y+.821,1.481,1.002,.124,.358)
  // A catenary of insulated supply cable is tied to real clamps. It
  // hangs above the kick plate, outside the working width of the deck.
  formedTube(t,rope,[at(-half,y+.988,1.384),at(-half,y+.988,1.551),
    at(-2.185,y+.474,1.56),at(-.644,y+.396,1.56),at(.982,y+.747,1.54),
    at(3.126,y+.507,1.548),at(u-.264,y+.634,1.459)],.036,.123,6)
  box(iron,1.012,y+.72,1.488,.109,.217,.216)
  const q=-2.871
  box(iron,q,y-.337,1.171,1.934,.241,.381)
  box(lamp,q-.037,y-.461,1.234,1.559,.074,.197)
}

function truck(a:Bench,u:number,h:number,y:number,k:number){
  const {box,t,at}=a
  box(lake,u,h-.728,.957,1.151,.499,.794)
  for(const hand of hands){
    const x=u+hand*.371
    t.pipe(iron,at(x,h-.354,1.091),at(x,h-.354,1.303),.149,9)
    t.pipe(nickel,at(x,h-.354,1.286),at(x,h-.354,1.381),.104,7)
    box(steel,x,h-.579,1.351,.242,.578,.084)
  }
  box(gun,u,h-1.047,.946,.483,.289,.573)
  t.pipe(oxide,at(u-.393,h-1.056,.934),at(u+.393,h-1.056,.934),.266,9)
  t.pipe(brass,at(u+k*.34,h-1.056,.934),at(u+k*.441,h-1.056,.934),.157,8)
  for(const hand of hands){
    const z=.907+hand*.139
    const x=u+hand*.046
    t.pipe(hand>0?rope:steel,at(x,h-1.15,z),at(x,y+.575,z),hand>0?.048:.035,6)
    box(steel,x,y+.781,z,.122,.341,.147)
  }
}
