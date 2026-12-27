import { type Yard, sides, ink, rib, zinc } from '../../urban/admiralty/works'
import { type Coating, type V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { beacon, cast, pad, up, weld } from '../fabric/armour'

const cage=metal.satin(0x586565)
const casing=metal.carbon(0x2b3439)
const plenum=metal.elastic(0x171d20)
const salt=metal.enamel(0x8a968f)
const jacket=metal.enamel(0x26504f)
const lube=metal.turned(0x8e6448)
const ochre=metal.stripe(0xbd9150)
const cell=metal.glass(0x1e3842)
const pool=metal.glass(0x142831)
const axle=-993
const base=423.514

// The carrier engine test needs a pair of draw-through plenums. Set the
// drives down behind the parapet. Their casings turn up around the impellers,
// so the pilot sees a recess from above and a dark slot from the side.
function exhaust(d:Yard,x:number,z:number,s:number){
  const {mid,fine,t,box}=d
  const n=fine?64:mid?40:24
  const axis:V=[x,0,z]
  pad(d,x,z,158.7,158.7,base-.31,429.6,28,casing,1.71)
  t.pipe(plenum,[x,429.23,z],[x,431.69,z],69.84,n)
  t.band(cage,axis,429.37,444.18,68.2,61.37,1.02,n,up)
  t.band(ink,axis,431.14,439.96,61.92,58.05,.89,n,up)
  t.band(weld,axis,443.39,445.43,67.64,63.11,.64,n,up)
  t.pipe(rib,[x,431.17,z],[x,438.39,z],14.7,n>>1,11.3)
  for(let i=0;i<11;i++){
    const angle=i*2*Math.PI/11
    const vector=(r:number,tangent:number,h:number):V=>[
      x+r*Math.cos(angle)-s*tangent*Math.sin(angle),h,z+r*Math.sin(angle)+s*tangent*Math.cos(angle)]
    // Broad swept blades. Each root disappears into a tapered drive hub.
    t.beam(i%4===0?cage:cast,vector(9,-2.73,435.71),vector(54.46,12.92,434.09),2.36,mid?7.11:7.32)
    if(mid)t.beam(weld,vector(10.1,-4.36,436.54),vector(54.07,11.37,435.13),1.83,1.31)
  }
  // One side is shut down for maintenance. The other shows the rotor.
  if(s<0) {
    for(let j=-4;j<=4;j++){
      const length=2*Math.sqrt(61.93**2-(12.13*j)**2)
      box(cage,x,440.67,z+12.13*j,length,2.94,11.46,.618)
      if(mid)box(j===0?ochre:rib,x,442.114,z+12.13*j+2.71,length-2.25,.81,2.42)
    }
  }
  for(const a of sides){
    const rail=x+a*17.3
    box(cast,rail,446.42,z,3.34,3.94,132.71)
    if(mid){
      box(weld,rail,448.39,z,3.94,.79,132.18)
      for(const b of sides)box(b===s?ochre:salt,rail,448.81,z+b*61.23,5.04,1.26,7.97,.42)
    }
  }
  box(jacket,x,446.7,z,39.94,5.32,20.3,1.31)
  if(!mid)return
  box(cast,x,449.32,z,23.42,1.57,14.02,.43)
  for(let j=-3;j<=3;j++)box(zinc,x+j*2.94,450.14,z,1.35,.69,12.84)
  if(fine)for(let i=0;i<24;i++){
    const angle=Math.PI*i/12
    const a=x+65.22*Math.sin(angle),b=z+65.22*Math.cos(angle)
    t.pipe(zinc,[a,445.14,b],[a,446.29,b],.899,6)
  }
}

// North-light collectors occupy the two trusses clear of the exhaust.
// The working half has its shutters drawn back onto the fourth bay.
// The maintenance half has rain leaves stacked across the lower panes.
function collector(d:Yard,x:number,s:number){
  const {mid,fine,box}=d
  const z=-793
  pad(d,x,z,151,247.9,base-.39,429.239,11,casing,1.25)
  pad(d,x,z,140.7,239.62,428.71,431.751,9.64,plenum,.87)
  for(const a of sides){
    const rail=x+a*68.44
    pad(d,rail,z,12.79,245.1,428.49,443.773,3.6,cage,.875)
    box(ink,rail,444.27,z,5.11,2.07,236.34,.374)
    box(zinc,rail,445.348,z,2.17,1.4,231.71)
  }
  for(let i=0;i<4;i++){
    const p=z+58.2*(i-1.5)
    const cover=i===0||i===1&&s<0||i===3&&s>0
    // Avoid continuous glass. Deep opaque transoms take a travelling
    // inspection bridge and separate the quadrants of the light well.
    box(cast,x,437.22,p-28.34,126.66,13.244,4.81,.64)
    box(d.lip,x,443.78,p-28.34,120.12,1.73,3.86)
    if(cover){
      pad(d,x,p,124.68,52.72,430.74,441.62,5.71,s<0&&i===1?jacket:cage,1.17)
      box(casing,x,441.47,p,106.52,2.02,40.32)
      for(let j=-2;j<=2;j++){
        const q=p+j*7.64
        box(i+j===2?salt:weld,x,443.42,q,104.96,3.136,5.49,mid?.648:0)
        if(fine)for(const a of sides)box(zinc,x+47.23*a,445.023,q,5.32,.37,3.02)
      }
      continue
    }
    box(cell,x,433.36,p,125.69,3.45,52.962)
    for(const a of sides){
      box(pool,x+30.73*a,435.46,p,56.33,1.573,48.19)
      if(mid)for(let j=-2;j<=2;j++){
        const q=x+30.73*a+j*10.7
        box(d.sheen,q,436.56,p,9.43,1.246,46.54)
        if(fine)box(cage,q+4.79,436.976,p,1.113,1.03,47.13)
      }
    }
    box(cage,x,438.76,p,4.12,8.37,54.79,.421)
    if(mid)for(const a of sides)box(d.dim,x+60.23*a,436.13,p,1.033,3.24,31.41)
  }
  const cross=z+(s>0?29.72:-28)
  pad(d,x,cross,147.31,19.69,445.32,449.85,3.67,jacket,.73)
  for(const a of sides)box(ochre,x+66.5*a,449.57,cross,12.97,2.03,11.64,.77)
  if(mid){
    box(ink,x,450.13,cross,101.6,.929,8.7)
    for(const a of sides)box(weld,x,450.49,cross+a*3.43,96.14,1.547,1.4)
  }
}

// Supply and return runs enter the taller houses on the back edge.
// The paired pipes follow the joint in the roof. Their hangers bear
// on the drainage channel below rather than on the louvre covers.
function feed(d:Yard,x:number){
  const {mid,fine,t,box}=d
  const n=fine?24:mid?14:10
  for(const s of sides){
    const a=x+s*6.02
    t.pipe(s<0?lube:jacket,[a,434.83,-932],[a,434.83,-654.1],4.39,n)
    if(!mid)continue
    for(let i=0;i<4;i++){
      const z=-890+67*i
      t.pipe(cage,[a,434.83,z-2.53],[a,434.83,z+2.53],5.16,n)
      if(fine)for(const q of sides){
        const b=z+2.03*q
        t.pipe(weld,[a,434.83,b-.43],[a,434.83,b+.43],5.64,n)
      }
    }
  }
  for(let j=0;j<5;j++){
    const z=-918+j*61
    box(rib,x,430.26,z,25.07,14.56,7.53,.43)
    box(weld,x,439.42,z,24.27,4.01,6.19)
  }
}

export function carrierCrown(d:Yard,finish:Coating){
  const {mid,box}=d
  // The weather deck is 25 metres below the original roofline. Fire
  // walls carry the older machine houses independent of the light wells.
  pad(d,axle,-908,856,593,410,base,37,finish,1.86)
  pad(d,axle,-1065.34,854,276,base-.52,448,36,finish,1.79)
  pad(d,axle,-638.5,831.42,53.98,base-.771,446.27,23,finish,1.55)
  pad(d,axle,-791.5,49.39,265,base-.303,444.7,5.37,casing,1.26)
  for(const s of sides){
    const x=axle+s*398
    pad(d,x,-795.31,55.44,272.73,base-.821,448.54,8,finish,1.43)
    for(let j=0;j<4;j++){
      const z=-889+j*65.53
      pad(d,x,z,42.38,58.79,448.051,450.46,5.84,j===1&&s>0?jacket:d.spine,.744)
      if(mid){
        box(weld,x,450.244,z+5.7,35.22,1.97,3.12)
        box(ink,x,450.31,z-3.39,29.83,1.39,12.94)
      }
    }
    beacon(d,x,446.18,-638,.989,1.22)
    const p=axle+s*276.3
    exhaust(d,p,-765.932,s)
    pad(d,p,-885.5,161.81,64,base-.5,441.86,7.73,d.spine,.75)
    box(ink,p,441.64,-885,148.8,2.69,49.33)
    for(let i=-4;i<=4;i++)box(cage,p+15.63*i,444.146,-885,10.54,5.94,46.11,mid?.815:0)
    feed(d,axle+184.1*s)
    collector(d,axle+s*99.1,s)
    if(mid)for(let j=0;j<5;j++){
      const a=axle+s*(41.55+j*73.76)
      box(rib,a,446.71,-638,70.81,1.321,28.4)
      box(j===1?jacket:finish,a,447.46,-638,69.47,2.41,25.36,.722)
    }
  }
  box(ink,axle,444.29,-795,23,2.21,231.1)
  for(let i=-2;i<=2;i++)box(i===0?salt:weld,axle,446.814,-795+44.19*i,16.38,4.62,37.03,.982)
}
