import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { cast, legend, signal, slab, weld } from '../../fabric/armour'
import { inland, returnWall } from '../reveal'
import { cart, lower, upper } from './plan'

const tread=metal.grate(0x474842)
const track=metal.turned(0x8a8170)
const cooling=metal.satin(0x4c5151)

// A load bridge is held against the platform sill. The interlock closes
// the upper gate before this latch can take the weight of the car.
function lift(d:Yard) {
  const {box,t,fine,mid}=d
  const y=lower
  box(rib,-740,y-1.391,-29,18.979,2.124,18.11)
  box(tread,-740,y-.217,-29,18,.434,18)
  box(weld,-740,y-.23,-19.728,18.49,.451,.544)
  box(d.service,-740,y+12.741,-29,18.683,1.094,18.76)
  box(weld,-740,y+13.41,-29,18.41,.662,18.54)
  for(const s of sides){
    const x=-740+9.39*s
    box(d.spine,x,y+5.977,-29,.471,12.342,18.51)
    box(ink,-740+9.128*s,y-.146,-29,.273,.286,18.015)
    box(d.feature,x,y+1.277,-29,.491,.183,17.848)
    for(const j of sides){
      const z=-29+8.477*j
      box(cast,x,y+5.971,z,.533,12.971,.748)
      box(weld,x,y+2.042,z,.564,3.161,.796)
      if(!mid)continue
      box(d.feature,x,y+2.974,z,.586,.246,.848)
      box(d.light,x,y+10.484,z,.57,.815,.267)
    }
    // Corner returns keep the tail of the car inside its guide pocket.
    box(cast,-740+7.182*s,y+12.201,-29,1.129,.288,17.792)
    box(d.light,-740+7.182*s,y+12.068,-29,.663,.131,17.228)
    box(ink,-740+7.127*s,y-.116,-29,.73,.256,17.947)
    if(!mid)continue
    for(const j of sides)box(zinc,-740+s*7.127+j*.284,y-.043,-29,.082,.128,17.721)
    for(let j=-3;j<=3;j++){
      const z=-29+2.239*j
      box(weld,-740+9.18*s,y+5.802,z,.292,10.829,.418)
      box(d.service,-740+9.197*s,y+1.464,z,.271,2.576,.587)
      if(fine) t.pipe(track,[-740+9.097*s,y+1.644,z-.224],[-740+9.097*s,y+1.644,z+.224],.086,10)
    }
  }
  box(d.hull,-740,y+6,-19.258,18.77,12.168,.566)
  const end=inland(d,-740,-19.541)
  slab(end,[0,y+5.933,13.67,8.438,.941],-.063,.237,cast,.128,d.lip)
  slab(end,[0,y+6.118,11.06,3.191,.413],.164,.414,ink,.119,weld)
  legend(end,'FREIGHT',0,y+6.118,.416,9.415,1.844,d.light)
  for(const j of sides)box(d.feature,-740+5.966*j,y+6.016,-19.775,.483,7.369,.34)
}

function gate(d:Yard){
  const {box,mid,fine}=d
  const y=upper
  box(ink,-740,y+6,-37.979,18.046,12,.439)
  const face=inland(d,-740,-38.13)
  for(let j=0;j<12;j++){
    const h=y+.5+j
    slab(face,[0,h,17.96,.941,.184],-.127,.141,j<2?d.lip:cast,.113,weld)
    if(!mid)continue
    for(const s of sides){
      box(d.hull,-740+8.277*s,h,-38.246,.75,.812,.131)
      if(fine)box(zinc,-740+8.277*s,h,-38.306,.579,.083,.041)
    }
  }
  slab(face,[0,y+4.517,8.417,1.862,.31],.084,.287,d.service,.087,ink)
  legend(face,'LOCKED',0,y+4.531,.288,6.71,1.12,d.light)
  for(const s of sides){
    box(signal,-740+s*6.444,y+5.123,-38.259,1.889,.138,.157)
    box(d.feature,-740+s*5.884,y+1.99,-38.246,4.783,.174,.159)
  }
}

export function machine(d:Yard) {
  const {box,t,mid,fine}=d
  const h=upper-lower+16
  // Independent guide steel extends past both thresholds to the crown
  // and the buffer seat. Hoist wires run down the outside of the car.
  for(const s of sides){
    const x=-740+s*10.071
    box(d.service,x,lower+h*.5-1,-28.62,.367,h,18.674)
    box(weld,x,upper+15.376,-29,.801,1.41,18.421)
    for(const q of sides){
      const z=-29+q*7.271
      box(rib,x,lower+h*.5-1.12,z,.466,h+.149,1.423)
      // The standing line meets the sheave tangentially. Its axle
      // reaches the side steel, and the winding side of each rope
      // drops to a separate drum outside the swept cargo aperture.
      const p=-740+9.244*s,y=upper+14.791,r=.688
      const centre=z+q*r,tail=centre+q*r
      const n=fine?28:mid?18:10
      box(cast,p,lower+13.622,z,.567,.718,.831)
      t.pipe(track,[p,lower+13.77,z],[p,y,z],.089,fine?16:8)
      t.pipe(cooling,[p-.138,y,centre],[p+.138,y,centre],r,n)
      t.pipe(weld,[p-.237*s,y,centre],[x+.166*s,y,centre],.201,mid?14:8)
      t.pipe(track,[p,y,tail],[p,y-.944,tail],.089,fine?12:8)
      t.pipe(cooling,[p-.227*s,y-.944,tail],[x+.113*s,y-.944,tail],.367,n)
      if(mid)for(const side of sides){
        const u=p+side*.162
        t.pipe(d.lip,[u-.048,y,centre],[u+.048,y,centre],r+.094,n)
      }
      if(!mid)continue
      for(let j=0;j<9;j++){
        const y=lower+1.617+j*14.362
        box(weld,x,y,z,.604,.969,1.972)
        box(d.hull,x,y+.062,z,.632,.461,2.386)
      }
    }
  }
  box(cast,-740,upper+16.219,-29,19.515,1.673,19.447)
  box(cast,-740,lower+13.499+(h-13.33)*.5,cart[3]+.46,19.398,h-13.33,.746)
  lift(d)
  gate(d)
}

// Controls are on the outer side of the gallery return, off the cart
// path. A second collar carries the latch and isolate wiring.
export function panel(d:Yard,y:number,z:number) {
  const face=returnWall(d,-749.145,z,1)
  slab(face,[0,y+1.561,1.042,1.718,.11],-.174,.027,weld)
  slab(face,[0,y+1.912,.872,.613,.058],.022,.084,ink)
  legend(face,'CALL',0,y+1.917,.086,.637,.218,d.light)
  for(const s of sides){
    face.t.pipe(rib,[.174*s,y+1.261,-.023],[.174*s,y+1.261,.084],.119,10)
    face.t.pipe(s>0?d.feature:d.fire,[.174*s,y+1.261,.071],[.174*s,y+1.261,.128],.076,10)
  }
}
