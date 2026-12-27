import { metal } from '../../port/metalwork'
import { type Coating, type V, Y } from '../../vessel/geometry'
import { axle, carriage, curbs, guard, sides, stop, stopRadius, street, wheel } from './plan'
import { amber, asphalt, black, cast, clay, frame, nickel, pearl, plate, red, type Shop, window } from './shop'

const road = street+.061
const seal = metal.wheelpath(0x272a2d)
const yellow = metal.stripe(0xb88644)
const rubber = metal.elastic(0x1b1f20)
const concrete = metal.grit(0x575551)

function patch(q: Shop, m: Coating, r: number, w: number, a: number, b: number, y: number) {
  const at = (angle: number, d: number): V => [Math.sin(angle)*d,y,Math.cos(angle)*d]
  q.t.face([at(a,r),at(a,r+w),at(b,r+w),at(b,r)],m,Y)
}

// A short inter-plant transfer vehicle secured to the lifting table.
// No vehicles are parked across the through lane. The two opposed
// tables are surveyed solids only where an actual carrier is present.
function carrier(q: Shop, angle: number, outward: boolean) {
  const {t,m,id,fine,lod}=q
  const {at,box}=frame(q,angle, Math.sin(angle)*stopRadius,road+.07,Math.cos(angle)*stopRadius)
  const yellowCab = id === 'tenrib'
  const cabin = yellowCab ? m.band : m.jacket
  for(const h of sides)for(const x of [-3.19,-1.87,2.94]) {
    t.pipe(rubber,at(x,.56,h*1.02),at(x,.56,h*1.52),.56,lod?16:12)
    if(!lod)continue
    t.pipe(plate,at(x,.56,h*1.518),at(x,.56,h*1.586),.345,12)
    if(fine)t.pipe(nickel,at(x,.56,h*1.58),at(x,.56,h*1.623),.161,12)
  }
  box(black,0,.78,0,8.89,.63,2.26,lod ? .11 : 0)
  box(cast,0,1.2,0,9.04,.46,3.12,lod ? .09 : 0)
  box(cabin,2.99,1.64,0,2.86,1.16,2.98,.22)
  box(window,2.84,2.48,0,2.5,.86,2.92,.17)
  box(cabin,2.72,2.967,0,2.74,.24,3.1,.086)
  box(plate,4.43,1.1,0,.25,.42,3.16)
  box(black,4.414,1.63,0,.16,.45,1.68)
  if(outward){
    box(m.armour,-1.56,2.17,0,5.49,1.59,2.9,.27)
    box(m.band,-1.55,2.96,0,5.17,.21,2.47,.063)
    for(const x of [-3.6,.42])box(cast,x,2.36,0,.21,1.94,3.11)
  } else {
    for(const h of sides) {
      t.pipe(nickel,at(-3.9,2.08,h*.72),at(.88,2.08,h*.72),.63,lod?16:9)
      for(const x of [-3.22,.16])box(plate,x,2.12,h*.72,.27,1.49,1.36)
    }
  }
  if(!lod)return
  for(const h of sides){
    box(black,4.411,1.76,h*1.14,.139,.26,.482)
    box(amber,4.49,1.76,h*1.14,.055,.127,.263)
    box(red,-4.513,1.19,h*1.18,.072,.145,.4)
    box(cabin,2.13,2.44,h*1.458,.186,1.07,.145)
    box(black,2.23,1.77,h*1.49,.42,.092,.074)
    if(fine){
      box(nickel,2.987,1.347,h*1.567,1.61,.091,.174)
      box(black,3.423,2.31,h*1.51,.095,.844,.173)
      for(const x of [-3.72,-2.32,-.92,.48])box(nickel,x,1.28,h*1.56,.22,.16,.047)
    }
  }
}

// The inner lane is a lift queue, the outer lane remains continuous.
// Recessed receiving pockets on diagonally opposite service blocks
// connect both levels without making the lower avenue a cul-de-sac.
export function traffic(q: Shop) {
  const {t,m,lod,fine}=q
  const half=Math.PI/curbs
  for(let i=0;i<curbs;i++) {
    const a=i*2*half,b=a+2*half,theta=a+half
    const {box}=frame(q,theta)
    patch(q,asphalt,33.96,13.21,a,b,road)
    patch(q,concrete,47.83,2.57,a,b,street+.034)
    patch(q,concrete,31.05,2.64,a,b,street+.034)
    if(lod){
      for(const h of sides)patch(q,seal,wheel+h*.98-.27,.54,a,b,road+.011)
      patch(q,pearl,40.22,.23,a+.013,b-.028,road+.023)
      patch(q,yellow,34.52,.24,a,b,road+.028)
      patch(q,pearl,46.46,.24,a,b,road+.027)
    }
    const arc = (r: number) => 2*r*Math.sin(half)
    const reach = (r: number) => r*Math.cos(half)
    const crossing=i%12===0||i%12===11
    box(cast,0,crossing?22.033:22.254,reach(34.01),arc(33.56),crossing ? .099 : .584,.81)
    box(plate,0,crossing?22.04:22.166,reach(47.5),arc(47.04),crossing ? .116 : .39,.82)
    const {angle,radius,halfWidth}=guard(i)
    const rail=frame(q,angle)
    rail.box(m.stone,0,22.555,radius,2*halfWidth-.059,1.17,.84)
    if(!lod)continue
    rail.box(nickel,0,23.217,radius,2*halfWidth-.034,.206,.49)
    if(i%3===0) {
      rail.box(black,0,22.77,radius-.39,1.11,.32,.171)
      rail.box(i%6===0?amber:pearl,0,22.78,radius-.49,.61,.119,.061)
    }
    if(i%6===2) {
      const f=frame(q,theta)
      const at=(x:number,z:number)=>f.at(x,road+.047,z+wheel)
      t.face([at(-1.98,-.19),at(.36,-.19),at(.36,.19),at(-1.98,.19)],pearl,Y)
      t.face([at(.36,-.89),at(2.16,0),at(.36,.89)],pearl,Y)
    }
    if(fine&&!crossing&&i%2===0)box(black,1.1,22.528,reach(34),.13,.108,.605)
  }
  for(const a of [stop,axle]){
    const {box}=frame(q,a)
    box(cast,0,road-.008,carriage,11.71,.133,4.93)
    box(plate,0,road+.053,carriage,10.98,.034,4.32)
    for(const h of sides){
      box(clay,h*5.33,road+.077,carriage,.29,.048,4.09)
      if(lod){
        box(yellow,0,road+.07,carriage+h*2.279,10.74,.04,.134)
        box(black,h*4.8,road+.094,carriage-h*1.83,.25,.113,.32)
        box(amber,h*4.8,road+.154,carriage-h*1.83,.1,.039,.21)
      }
    }
    carrier(q,a,a===stop)
  }
}
