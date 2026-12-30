import { type Yard, sides, ink, zinc, rib } from '../../urban/admiralty/works'
import { type Coating, type V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { pad, intake, screw, slab, jamb, beacon, weld, lamp, cast } from '../fabric/armour'

const frost=metal.enamel(0xc3c9c5)
const hot=metal.optic(0xffc38b)
const line=metal.stripe(0xe4decd)
const caution=metal.stripe(0xb77642)
const curb=metal.grate(0x232c30)
export const deck=metal.asphalt(0x555c61)

// Overrun patterns and expansion seams are separate from the level of
// the supporting deck. Stripes in the same course never overlap in plane.
export function paint(d:Yard,m:Coating,x:number,y:number,z:number,w:number,l:number) {
  const a=w*.5,b=l*.5
  d.t.face([[x-a,y,z-b],[x+a,y,z-b],[x+a,y,z+b],[x-a,y,z+b]],m,[0,1,0])
}

// Two recessed launch rails, each with a dark outer insulating strip.
// These are side-release freight berths. Leave the middle clear of pylons,
// thresholds and hatches throughout the entire path from lip to backstop.
export function track(d:Yard,x:number,y:number,from:number,to:number,u:number,id:number){
  const {mid,fine}=d
  const pitch=(to-from),z=(from+to)*.5
  const nx=fine?11:6,nz=Math.ceil(pitch/(fine?15:33))
  const q=y+.066
  if(mid){
    for(let i=0;i<=nx;i++)paint(d,curb,x+1.85*u*(i/nx-.5),q,z,.36,pitch-1)
    for(let i=0;i<nz;i++)
      paint(d,rib,x,q+.036,from+pitch*(i+.5)/nz,1.862*u,.38)
  }
  for(const s of sides){
    const lane=x+s*.674*u
    paint(d,curb,lane,q+.12,z,u*.137,pitch)
    paint(d,weld,lane,q+.16,z,u*.045,pitch-.7)
    paint(d,line,lane-s*.095*u,q+.14,z,1.16,pitch-1.31)
    paint(d,caution,lane+s*.13*u,q+.17,z,2.76,pitch-1.74)
    const n=Math.max(5,Math.floor(pitch/36))
    for(let i=0;i<n;i++){
      const a=from+pitch*(i+.5)/n
      paint(d,i<n*.17?caution:line,x+s*.13*u,q+.18,a,2.44,pitch*.55/n)
      paint(d,i%5===1?d.light:hot,lane+s*.119*u,q+.202,a,1.01,6.7)
      paint(d,weld,lane,q+.21,a,u*.11,3.54)
      if(!mid)continue
      for(const e of sides){
        paint(d,curb,lane+s*.047*u,q+.24,a+e*.91,1.68,.56)
        paint(d,d.alum,lane+s*.15*u,q+.19,a+e*3.45,2.3,.94)
      }
    }
    // Saw-cut arrest pockets along the shoulder and registration bars
    // to indicate the correct track from a rising approach.
    for(let i=0;i<id+1;i++){
      const a=to-27-i*8
      paint(d,line,x+s*.431*u,q+.25,a,.216*u,3.4)
    }
    for(let i=0;i<3;i++)paint(d,d.light,x+s*(.295+i*.072)*u,q+.22,to-8,3.84,5.5)
  }
  // A narrow chevron has parallel flanks with no spike at the tip.
  for(const s of sides)for(let i=0;i<3;i++){
    const w=14,z=to-80-i*23
    const p=(a:number,b:number):V=>[x+s*a,q+.29,z+b]
    d.t.face([p(.38,.38),p(w,w),p(w,w+4),p(.38,4.38)],i===0?hot:line,[0,1,0])
  }
}

// Retractable docking shoes bolted into the wind curb. The black recess
// behind each piston remains visible in a grazing view along the berth.
export function clamp(d:Yard,x:number,y:number,z:number,s:number,lock:boolean){
  const {box,t,mid,fine}=d
  pad(d,x,z,25,52,y-.07,y+4.64,4.4,rib,.48)
  pad(d,x,z,21,49,y+4.08,y+9.62,3.82,d.spine,.37)
  for(const e of sides){
    const a=z+e*14.4
    box(d.service,x+s*2.63,y+13.6,a,13.1,9.9,14.1,1.22)
    t.pipe(cast,[x+s*4,y+13.8,a],[x-s*9.6,y+13.8,a],4.89,fine?20:10)
    t.pipe(weld,[x-s*8.7,y+13.8,a],[x-s*14.1,y+13.8,a],3.78,fine?20:10)
    if(mid){
      t.pipe(ink,[x-s*13.4,y+13.8,a],[x-s*14.41,y+13.8,a],2.33,fine?20:10)
      box(zinc,x+s*3,y+18.36,a,6.2,.87,8.8,.09)
      for(const j of sides)box(d.lip,x+s*10.48,y+6.74,a+j*3.31,.72,4.49,2.54)
    }
  }
  box(d.feature,x-s*14.31,y+13.51,z,3.91,9.43,42.42,1.41)
  box(ink,x-s*16.08,y+13.51,z,1.89,6.27,38.75)
  box(d.service,x+s*3.74,y+10.11,z,7.69,1.58,14.87)
  box(lock?hot:d.light,x+s*3.33,y+10.95,z,5.67,.62,12.33)
  if(fine)for(let i=-4;i<=4;i++){
    box(i===0?d.alum:cast,x-s*16.93,y+13.51,z+i*4.22,.52,5.82,2.71)
    box(zinc,x+s*12.11,y+3.08,z+i*4,.87,1.71,2.82)
  }
}

// Nose of the receiving deck. Thin glowing lines are set back from the
// top lip. The signal is a separate directional fitting on each sill.
export function prow(d:Yard,x:number,y:number,z:number,u:number,h:number,seed:number) {
  const {box,mid,fine}=d
  const w=u*2
  const v=y-h*.495
  const frame:[number,number,number,number,number]=[x,v,w,h*.664,h*.15]
  slab(d,frame,z-.38,z+3.56,ink,1.18,weld)
  jamb(d,[x,v,w-1.5,h*.645,h*.138],z+3.24,5.47,4.87,d.hull)
  const m=Math.max(2,Math.floor(w/60)),pitch=(w-48)/m
  for(let i=0;i<m;i++){
    const p=x+pitch*(i-(m-1)*.5)
    if((i+seed)%3===1)intake(d,p,v,z+3.71,pitch-7,h*.411,10,d.lip)
    else {
      box(rib,p,v,z+4.13,pitch-2,.432*h,2.88)
      box((i+seed)%3?d.spine:d.service,p,v-1,z+5.68,pitch-3,.301*h,1.34)
      box((i+seed)%2?frost:d.lip,p,v+.107*h,z+6.34,pitch-4,1.44,1.26)
      if(mid)for(let k=-2;k<=2;k++){
        box(d.lip,p+k*pitch*.158,v-2.1,z+6.8,pitch*.094,h*.178,1.96)
        if(fine)for(const s of sides)screw(d,p+k*pitch*.158,v-2.1+s*h*.061,z+7.74,.43)
      }
    }
    box(i%3===2?d.light:lamp,p,y-h*.109,z+.53,pitch*.817,2.22,1.87)
    d.g.lamp([p,y-h*.109,z+1.52],i%3===2?d.light[0]:lamp[0],3.8,3+i*.17)
  }
  for(const s of sides){
    box(d.lip,x+s*(u-7.2),y-h*.127,z+.14,11.8,h*.19,3.88,.78)
    beacon(d,x+s*(u-7.17),y-h*.038,z+.11,.554,1+seed*.11)
  }
}
