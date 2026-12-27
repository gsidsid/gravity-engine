import { type Yard, ink, rib, zinc, sides } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { roll } from '../../vessel/geometry'
import { pad, slab, jamb, intake, beacon, rooms, cast, weld, lamp } from '../fabric/armour'
import { pilaster, stack, lining } from './tracery'
import { horizon } from './horizon'
import { apronWatch, controllerPlate } from './apronWatch'

const shale=metal.grit(0x555f60)
const kaolin=metal.grit(0x8c9086)
const basalt=metal.carbon(0x303938)
const chalk=metal.ceramic(0xb6b8a9)
const bronze=metal.satin(0x916c48)

// The rain separators seat in the lower wall at z=78.5. The pilaster's
// inner chamfer starts at |x|=150.2. Leave the full channel and light
// clear and keep every projecting part in the |x|=120..150 survey bay.
function rainSeparator(d:Yard,s:number) {
  const x=s*135,{box,mid,fine}=d
  slab(d,[x,161.5,25.738,69.583,[2.82,2.82,5.4,5.4]],77.958,80.177,ink)
  jamb(d,[x,161.5,27,71,[3.17,3.17,5.934,5.934]],77.84,9.472,2.736,kaolin)

  // Two banks of folded rain blades. The shortened head blade fits the
  // clipped return. The two vertical supports seat in the liner.
  const pitch=roll(Math.PI/4)
  for(const q of sides)box(cast,x+q*7.572,169.931,82.531,.852,43.891,4.978)
  for(const [lo,count] of [[150.087,6],[175.299,5]]) {
    for(let i=0;i<count;i++){
      const y=lo+i*3.861,w=y>190?16.883:21.815
      d.t.box(i===0?d.lip:d.spine,[x,y,82.79],[w,.56,3.58],0,pitch)
      if(mid)box(weld,x,y-1.195,84.064,w-.71,.423,.394)
    }
  }
  slab(d,[x,172.292,22.11,1.892,.413],79.917,85.439,basalt,.168,d.lip)
  slab(d,[x,146.193,22.62,2.878,.583],79.785,86.429,cast,.31,weld)
  box(bronze,x,146.563,86.51,20.33,.786,.652)

  // Sludge collects in a clean-out drawer beneath the common sill.
  // The outer guide also carries the bronze downlead from the high tray.
  slab(d,[x,136.744,19.842,13.782,[2.163,2.163,.96,.96]],79.89,85.612,basalt,.518,d.lip)
  if(!mid)return
  const u=x+s*7.572
  box(bronze,u,159.599,85.085,.517,25.736,.411)
  slab(d,[x,136.811,17.944,11.834,[1.498,1.498,.624,.624]],85.394,86.322,d.service,.322,weld)
  box(ink,x,137.487,86.333,9.434,2.087,.46)
  box(d.lip,x,137.92,86.631,7.321,.494,.493)
  if(!fine)return
  for(const y of [151.377,164.452])box(d.lip,u,y,85.114,1.017,.866,.746)
  for(const q of sides){
    const p=x+q*6.993
    box(cast,p,136.836,86.446,1.193,8.314,.746)
    for(const y of [133.83,139.618])
      box(zinc,p,y,86.812,1.469,.789,.492)
  }
}

// The mountain control building is a deep wall pierced through the long
// axis of the approach. The two abutments and the lintel are structural.
// A crossing over the aperture contains the radar floor. The observation
// galleries are set back a full bay from the ends of the piers.
export function citadel(d:Yard) {
  const {box,service,lip,spine,light,mid,fine}=d
  // A common foundation at the rear of the passenger hall. The tall
  // console at its centre runs up into the opening between the bents.
  pad(d,0,-7,455,188,.03,108,28,shale,2)
  pad(d,0,-6,418,169,106.1,203,23,d.spine,3.4)
  pad(d,0,-4,373,151,202.5,269,16,basalt,1.7)
  for(const s of sides){
    const x=116*s
    pad(d,x,-7,145,141,265,658,16.5,shale,2.6)
    pad(d,s*108,-7,129.3,129,655,765,13,spine,1.8)
    const q=s*108
    // The core tapers only by setting the outer stair back one bay.
    pad(d,s*181,-9,43,117,107.4,534,10,basalt,1.22)
    pad(d,s*185,-9,28.71,102,531.7,602,7,weld,1.63)
    pilaster(d,s*174.2,49,96,519,48,39,kaolin)
    rainSeparator(d,s)
    pilaster(d,s*149,59.5,515,744,38,22,d.hull)
    pilaster(d,s*76,62.7,233,651,39,31,chalk,1,true)
    pilaster(d,s*77,-77,210,651,35,20,shale,-1,true)
    pilaster(d,s*134,-76,120,660,44,26,kaolin,-1)
    stack(d,s*121,63.1,216,512,46,17,s+3)
    stack(d,s*110,63.1,514,650.7,30,7,s+2)
    stack(d,s*103,-77.1,267,613,21,18,2,true)
    // Inner door returns and guide shoes. Below the lintel the daylight
    // runs all the way through this aperture, including at distance.
    for(const k of sides){
      box(rib,s*43.58,458,k*33-6,3.32,364,12.2)
      box(lip,s*41.82,461,k*33-6,1.42,345,7.53)
      for(let i=0;i<7;i++){
        box(i===5?lamp:d.dim,s*41.13,313+i*48,k*33-6,.64,28.53,1.72)
      }
    }
    // Galleries on the short sides, veiled by a three-fin brise soleil.
    for(let i=0;i<3;i++){
      const z=-42+i*33
      const y=142+i*19,h=498-y
      box(ink,202*s,y+h*.5,z,3.2,h,24)
      box(i===1?d.lip:spine,s*205.11,y+h*.5,z,6.55,h-.86,12.45)
      if(mid)for(let j=0;j<16;j++){
        const f=y+(j+.5)*h/16
        box(i===1?d.sheen:rib,s*208.47,f,z,.88,h*.053,9.83)
        if((j+i)%3===1)box(d.dim,s*208.92,f+h*.008,z,.35,h*.012,7.77)
        box(lip,s*207.36,f-h*.029,z,5.78,.87,14.87)
      }
    }
    box(cast,s*198.41,570,-9,4.47,60,70)
    for(let i=0;i<6;i++)box(i===1?d.alum:lip,s*202.39,570,i*10-34,5.43,58,4.12)
    if(mid){
      for(let i=0;i<8;i++){
        box(weld,s*189.47,632+i*3,-8,5.22,1.62,74.4)
      }
    }
    // Cabling and vent slits continue over the setback into the head.
    box(ink,q,700,58,42,80,5.2)
    for(let i=0;i<6;i++){
      box(i===2?service:lip,q-17+i*6.8,700,60.88,3.68,79,3.75)
    }
    for(const k of sides)box(d.hull,q+k*22,699,61.1,4.72,84,7.92)
    if(fine)for(let i=0;i<10;i++)box(zinc,q,666+i*7,62.83,41,.31,.47)
  }
  // Hard 45 degree diagonal returns. Kept clear of the main flats so
  // the facade can cast an unbroken, deep slot in oblique sunlight.
  for(const s of sides){
    for(const z of [-53,43]){
      d.t.beam(shale,[s*60,588,z],[s*10,638,z],25,26,1.26)
      d.t.beam(lip,[s*60,588,z+13],[s*10,638,z+13],14,3,.61)
      d.t.beam(d.spine,[s*9,267,z],[s*53,311,z],21,22,1.23)
    }
  }
  pad(d,0,-7,226,123,632,764,13,shale,1.74)
  // Flight review console roughly the size of the main access hall.
  slab(d,[0,687,188,86,[31,31,9,9]],50,82,basalt,2,weld)
  jamb(d,[0,688,185,83,[30,30,8,8]],81.2,15.1,9.7,d.hull)
  box(ink,0,698,83.3,160,28,3)
  rooms(d,0,699.13,85.3,150.17,13.4,87)
  for(const s of sides){
    box(lip,0,699+s*8.33,88.17,158,1.87,11.31)
    box(light,0,699+s*7.5,92.23,150,.95,1.14)
    box(d.service,s*45,671,85.1,17,8.78,6.71)
  }
  intake(d,0,671,82.12,58,11.37,9)
  if(mid)for(let i=-4;i<=4;i++)box(lip,i*16.7,699,88,.88,16.6,5.21)
  // A recessed vertical register above the arrivals porch.
  slab(d,[0,169,183,176,[12,12,31,31]],72,92,basalt,2.66,lip)
  jamb(d,[0,168,177,171,[11,11,30,30]],90,13,8,kaolin)
  apronWatch(d)
  lining(d,0,121,92,145,41,5,service,7)
  controllerPlate(d)
  // A narrow shadow band cuts off the weather hood from the concrete
  // at every viewing distance. The mast foot sits on solid roof steel.
  pad(d,0,-7,304,122,751,778,11,basalt,2.3)
  pad(d,0,-7,282,113,777.4,797,12,kaolin,1.42)
  pad(d,-27,-7,209,104,796,837,11,d.spine,1.7)
  pad(d,-62,-7,135,96,836,874,10,d.hull,1.8)
  horizon(d)
  stack(d,-27,44.8,798,834,174,3,2)
  lining(d,-62,848,41,107,17,4,d.lip,1)
  for(const s of sides){
    box(lip,139*s,763,-7,4.67,22.21,83.71)
    box(light,s*101,765,54.7,66.11,2.18,3.46)
    beacon(d,s*127,796.77,-35,1.82,1.19)
  }
  for(let i=0;i<3;i++){
    const x=28+i*21, top=882-i*31
    box(cast,x,(top+795.4)*.5,-12,14.84,top-795.4,34.8)
    box(d.lip,x,(top+797.7)*.5,6,10.86,top-798.3,3.28)
    box(ink,x,(top+798)*.5,7.53,4.65,top-799,1.66)
    if(mid)for(let j=0;j<6;j++)box(d.alum,x,top-7-j*2.46,8.12,11.51,1.12,1.54)
    if(i===0)beacon(d,x,top,-12,1.4,1.54)
  }
}
