import type { V } from '../../../vessel/geometry'
import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { tile } from '../../../port/kit'
import { jamb, rooms, screw, slab, weld } from '../../fabric/armour'
import { basalt, chalk, cold, marine, rescue, sodium, trench } from '../../summits/section'

// A deep, insulated wall in front of a bearing plane. On approach the
// return, dark lining and lamps survive. Up close the front splits into
// separately glazed cells and the snow guard has a turned lower edge.
export function gallery(d:Yard,x:number,y:number,z:number,w:number,h:number,key:number) {
  const {mid,fine,box}=d
  const rim=Math.min(h*.15,5.8)
  slab(d,[x,y,w,h,h*.18],z-1.76,z+1.41,trench,.73)
  jamb(d,[x,y,w+.63,h+.49,h*.195],z+.27,7.71,rim,d.spine)
  const run=w-2*rim-1.03
  if(mid)for(const side of sides)
    box(rib,x,y+side*(h-2.51*rim)*.5,z+2.09,run+2,.72,3.65)
  const n=Math.max(1,Math.round(run/56)), span=run/n
  for(let i=0;i<n;i++){
    const u=x+(i-(n-1)/2)*span
    if(mid)rooms(d,u,y,z+3.64,span-2.28,h-2.51*rim,key+11*i)
    else {
      box(d.glass,u,y,z+1.94,span-1.94,h-2.39*rim,1.96)
      box(i%3===0?cold:d.dim,u,y+.215*h,z+2.89,.77*span,.051*h,.38)
    }
    if(i)box(rib,u-.5*span,y,z+3.58,2.62,h-1.83*rim,6.71)
    if(!fine)continue
    box(zinc,u,y-.41*h,z+7.92,span-4.12,.36,1.42)
    for(const s of sides)screw(d,u+s*.357*span,y+.423*h,z+7.91,.37)
  }
  box(marine,x,y+.48*h,z+5.6,w+1.26,.23*rim+1.49,13.31,.42)
}

// An open inspection ledge bolts to the service casing. The outer rail
// and light trays share the same stanchions, with no unlit floating bars.
export function walk(d:Yard,l:number,r:number,y:number,z:number) {
  const {box,t,mid,fine}=d
  const w=r-l, x=(l+r)/2
  box(d.spine,x,y,z+3.72,w,1.84,9.73,.42)
  box(rib,x,y-.69,z+8.43,w-.73,1.12,1.29)
  if(!mid)return
  const n=Math.ceil((w-5)/(fine?7.7:18.3))
  for(let i=0;i<=n;i++) {
    const u=l+2.5+(w-5)*i/n
    box(weld,u,y+1.57,z+8.13,.32,2.41,.43)
    if(i%(fine?4:2)===0){
      t.beam(basalt,[u,y-8.07,z-.56],[u,y-.38,z+7.13],1.25,1.51,.24)
      box(d.light,u,y-.64,z+9.03,3.73,.48,.51)
    }
  }
  for(const h of fine?[1.52,2.68]:[2.68])
    box(h>2?zinc:rib,x,y+h,z+8.13,w-4.58,.26,.42)
}

// Replaceable ceramic heat exchangers sit in a trough ahead of the wall.
// A pressure line returns through the top saddle into the insulated bank.
export function coil(d:Yard,x:number,z:number,base:number,top:number,w:number,key:number) {
  const {box,t,mid,fine}=d
  const h=top-base,y=(base+top)*.5
  const cut=Math.min(w*.163,13)
  slab(d,[x,y,w,h,cut],z-5.71,z+2.36,ink,1.37)
  jamb(d,[x,y,w+1.75,h+1.41,cut+1.16],z+.13,15.61,Math.min(6.7,w*.127),marine)
  const count=Math.max(2,Math.floor(w/16)), pitch=(w-14)/count
  for(let j=0;j<count;j++){
    const a=x+(j-(count-1)/2)*pitch
    const delivery=(key+j)%3===1
    const r=key%2===1?2.73:3.16
    t.pipe(delivery?d.service:zinc,[a,base+3,z+8],[a,top-3,z+8],r,fine?16:8)
    if(mid){
      for(const k of [base+13,top-14])
        t.pipe(delivery?rescue:d.lip,[a,k-2.46,z+8],[a,k+2.46,z+8],r+.89,12)
      if(fine){
        t.pipe(weld,[a+.79*r,base+4,z+10],[a+.79*r,top-4,z+10],.57,8)
        box(delivery?sodium:cold,a,top-7.18,z+11,pitch*.49,1.31,1.82)
      }
    }
  }
  const ties=Math.max(2,Math.round(h/64))
  for(let i=1;i<ties;i++){
    const k=base+h*i/ties
    box(d.lip,x,k,z+11.2,w-5.02,7.13,9.41,1.27)
    if(mid){
      box(ink,x,k,z+15.64,w-13.74,3.31,1.14)
      box(i===1?d.light:d.dim,x,k,z+16.08,w*.41,1.26,.84)
    }
  }
  if(fine)walk(d,x-.46*w,x+.46*w,base+1.09,z+14.43)
}

// Recessed rail siding. The edge returns and skin are separate so that
// the door rests behind the frame and can be read from the gorge floor.
export function shutter(d:Yard,x:number,y:number,z:number,w:number,h:number) {
  const {g,box}=d
  const k=Math.min(w,h)*.112
  slab(d,[x,y,w,h,k],z-1.5,z+1.21,trench,.34)
  jamb(d,[x,y,w+1.81,h+1.93,k+.63],z+.31,8.43,.67*k,d.spine)
  const x0=x-w/2+k*.87, x1=x+w/2-k*.87
  const high=y+h/2-k,low=y-h/2+k
  const rect:V[]=[[x0,high,z+1.28],[x1,high,z+1.28],[x1,low,z+1.28],[x0,low,z+1.28]]
  g.sheet(tile.shutter,0x849398,rect,[0,0,1])
  box(rib,x,y,z+2.48,1.68,h-1.27*k,3.36)
  box(chalk,x,high-1.2,z+2.33,w-1.59*k,2.71,3.13)
  if(d.mid)for(const s of sides)box(d.light,x+s*w*.365,high-1.13,z+3.88,w*.097,1.59,.49)
}
