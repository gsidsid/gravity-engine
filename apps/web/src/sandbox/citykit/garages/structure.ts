import { spanLanding } from './spanLanding'
import { spanApron } from './spanApron'
import { indoors } from '../merchants/shelter'
import { skyDeck } from './skyDeck'
import { rainFrame } from './rainFrame'
import { levelLight } from './portal'
import { deckPier } from './deckPier'
import { type V, Z, Y } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { tile } from '../../port/kit'
import { type Yard, iron, seal, steel, nickel, paper, ochre, sides, rear } from './yard'
import { landing } from './parcel'
import { rampX, rampHalf } from './plan'

/** The parking level receives the two-lane grade in one uninterrupted
 * transverse aisle. Pallets are hoisted above the public decks in two
 * enclosed shafts. The crown bridges their guide wells. */
export function frame(b:Yard){
  const {u,v,g,t,mid,fine,box,slab,strip,family,ice,dry}=b
  slab(b.earth,-u+.284,u-.279,-v+.217,v-.404,8.685,9.612)
  slab(b.frame,-u+.38,u-.389,-v+.288,-v+.646,4.067,8.717)
  slab(b.stone,u-1.03,u-.379,-v+.322,v-.608,.014,8.724)
  const edge=rampX+rampHalf
  for(const x of [edge+.37,-3.478,3.378,u-1.39]){
    box(b.frame,x,6.384,v-.952,.52,4.504,.886,.051)
    if(!mid)box(b.stone,x,8.333,v-1.036,.841,.769,1.022,.046)
  }
  slab(iron,edge+.052,u-.526,v-.782,v-.417,landing,5.181)
  deckPier(b)
  slab(b.frame,edge+.035,edge+.298,b.end+.021,v-.55,landing-.058,5.047)
  // Protect the passenger side of the grade. The wall rises with the
  // road along the outside. The upper rail meets the return above it.
  if(mid){
    box(steel,edge+.188,5.113,(b.end+v-.31)*.5,.211,.156,v-.31-b.end)
    const count=Math.ceil((2*v-3.412)/8.2)
    for(let j=0;j<=count;j++){
      const z=(j/count-.5)*(2*v-3.412)
      box(b.frame,0,8.524,z,2*u-1.092,.491,.482)
      box(iron,0,8.338,z,2*u-1.21,.113,.613)
      // Seat a pair of downlights at the last clear span. On even
      // runs the previous odd station is inboard of both weather bays.
      // Move that pair onto the public edge; leave the deeper rows alone.
      const front=j===count
      for(const x of [front?-6.584:-14.12,.744,u-4.315]){
        const on=front?x<=.744:x>0&&j%2===1&&j<count-1
        levelLight(b,x,z,front,fine&&on)
      }
    }
    for(const s of sides){
      const x=s*4.221
      t.pipe(iron,[x,8.552,-v+.428],[x,8.552,v-.61],.164,8)
    }
    for(let j=0;j<5;j++){
      const x=-4.92+j*5.271
      strip(paper,x,-v+4.928,landing+.008,2.73,.124)
    }
    for(const s of sides){
      const x=s*3.21
      strip(ochre,x,2.6,landing+.005,.092,v-1.46)
    }
    const back=-v+.669
    const lifts=family===101?3:2
    for(let j=0;j<lifts;j++){
      const x=9.44+6.117*j
      box(iron,x,6.48,back,5.728,4.25,.29)
      g.sheet(tile.shutter,b.skin[0],[[x-2.493,4.392,back+.154],[x+2.493,4.392,back+.154],
        [x+2.493,7.897,back+.154],[x-2.493,7.897,back+.154]],Z)
      for(const hand of sides)box(ochre,x+hand*2.603,4.919,back+.19,.124,1.209,.142)
      if(fine)b.sign('LIFT '+(j+1),x,8.162,back+.197,2.11,.449)
    }
    rainFrame(b)
    spanLanding(b,(2*v-3.412)/count)
    indoors(g,()=>spanApron(b))
    // Weather faces span the public deck, but leave the parked noses,
    // central aisle and charging head visible from the pavement.
    for(const x of [-3.434,3.402,u-1.425]){
      const z=v-.523
      box(steel,x,6.736,z,.356,3.083,.155,.021)
      if(fine){
        box(seal,x,6.956,z+.105,.176,1.286,.07)
        box(b.light,x,7.038,z+.144,.083,.894,.034)
      }
    }
    for(let j=0;j<5;j++){
      const a=edge+.86+(u-edge-1.934)*j/4
      box(steel,a,4.736,v-.387,.356,.947,.147,.024)
    }
  }
  skyDeck(b)
  // Slot the return elevation between shear walls and the roof ring.
  for(const side of sides){
    const x=side*(u-.338)
    const count=family===99?5:family===100?6:7
    for(let j=0;j<count;j++){
      const span=(2*v-1.723)/count,z=(j+.5-count*.5)*span
      box(side===1?b.earth:b.frame,x,4.356,z,.459,8.694,span-.031)
      if(!mid)continue
      const l=z-span*.41,r=z+span*.41,a=x+side*.271
      const vertices:V[]=[[a,2.611,l],[a,7.711,l],[a,7.711,r],[a,2.611,r]]
      g.sheet(ice?tile.equipment:dry?tile.vent:tile.shutter,b.earth[0],vertices,[side,0,0])
      box(steel,a,2.651,z,.104,.243,r-l+.128)
      box(steel,a,7.679,z,.116,.264,r-l+.117)
      if(fine)for(const hand of sides)box(b.paint,a,5.12,z+hand*.421*span,.131,5.07,.119)
    }
  }
  // Back of the through walk. Service lanes are closed at the rear.
  if(mid)for(const s of sides){
    const x=s*(u*.5+1.808)
    const width=u-4.84
    box(b.frame,x,4.337,-v+.383,width,8.591,.466)
    const n=Math.ceil(width/7.1)
    for(let j=0;j<n;j++){
      const span=width/n,k=x+span*(j-(n-1)*.5)
      box(steel,k,4.344,-v+.185,span-.12,7.819,.209)
      const q=-v+.073
      g.sheet(tile.vent,b.frame[0],[[k-span*.392,2.39,q],[k+span*.392,2.39,q],
        [k+span*.392,6.876,q],[k-span*.392,6.876,q]],rear)
    }
  }
}

// Service equipment on the roof well behind the exposed parapet.
export function fan(b:Yard,x:number,y:number,z:number,r:number){
  const {t,box,mid,fine}=b
  box(b.frame,x,y+.209,z,r*2.115,.541,r*2.127,.116)
  if(!mid)return
  t.pipe(seal,[x,y+.348,z],[x,y+.611,z],r,16)
  t.turn(steel,[x,y,z],[[.462,r],[.858,r],[.858,r-.206],[.527,r-.206]],fine?26:12,[Y,Z,[1,0,0]])
  if(!fine)return
  const wheel=metal.satin(b.dry?0x9b7752:0x6b797c)
  t.pipe(nickel,[x,y+.581,z],[x,y+.772,z],.183*r,10)
  for(let j=0;j<6;j++){
    const a=1.0472*j,c=Math.cos(a),s=Math.sin(a)
    const at=(u:number,v:number,w:number):V=>[x+r*(c*u-s*w),y+v,z+r*(s*u+c*w)]
    t.beam(wheel,at(.113,.686,.022),at(.776,.697,.178),.079,.188*r)
  }
  for(const s of sides){
    const h=y+.843+s*.039
    t.beam(iron,[x-r*.8,h,z-r*s*.572],[x+r*.8,h,z+r*s*.572],.102,.113)
  }
}
