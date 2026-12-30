import { type Yard, ink, rib, sides, zinc } from '../../urban/admiralty/works'
import { type V, Y } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Lane, slab } from '../summits/glacierPlan'
import { trench, nickel, cold, sodium } from '../summits/section'
import { pad, weld } from '../fabric/armour'
import { deck, track, paint } from './sill'

// Top face of the continuous thermal liner carries the side plinths.
export const trackLevel=slab+.034
const etched=metal.grate(0x303d43)
const tread=metal.wheelpath(0x474d53)
const paintwork=metal.stripe(0xceb78d)
const black=metal.stripe(0x272e32)
const ochre=metal.stripe(0xb67941)

// A retracted transverse receiver. Each crossing shoe closes flush
// behind a removable cover. The feathered shoe tapers towards the
// middle, leaving the two dashed lines uninterrupted along the keel.
function arrest(d: Yard,l: Lane,z: number,s: number,lit: boolean) {
  const {x,u,id}=l, {box,mid,fine}=d
  const w=id===2?19.843:id===3?11.263:14.831
  const a=x+s*u*.461,b=x+s*u*.674
  pad(d,a,z,.537*u,w,slab+.013,slab+.284,4.371,ink,.097)
  const q=x+s*u*.385
  pad(d,q,z,.324*u,w*.812,slab+.183,slab+.401,2.671,weld,.063)
  const grip=x+s*u*.322
  // The guidance bar and lock plate are recessed into opposite ends.
  pad(d,b,z,u*.178,w-2.333,slab+.017,slab+.427,1.644,trench,.078)
  box(nickel,b,slab+.404,z,u*.047,.193,w-3.683,.06)
  const h=slab+.404
  box(rib,q,h,z,u*.296,.099,2.282)
  box(lit?cold:zinc,grip,slab+.454,z,.112*u,.081,.963)
  if (!mid) return
  const n=id===2?7:5
  for(let i=0;i<n;i++){
    const a=q+(i-(n-1)*.5)*.264*u/(n-1)
    for (const side of sides){
      const p=z+side*w*.236
      box(i===0||i===n-1?black:etched,a,slab+.409,p,.95,.086,w*.238)
    }
  }
  for(const side of sides){
    const p=b+side*u*.056
    box(lit?sodium:paintwork,p,slab+.418,z,1.744,.087,w*.388)
    if (!fine) continue
    for(const end of sides) {
      const v=z+end*w*.281
      box(ink,p,slab+.423,v,2.311,.089,1.243)
      box(zinc,p,slab+.488,v,1.291,.149,.733,.036)
    }
  }
}

// The anti-icing circuit ends in a grated sump at the inner edge of
// each service strip. Run-in lines remain continuous at z = -832.
function shoulder(d: Yard,l: Lane,s:number,lo: number,hi: number) {
  const {x,u,id}=l
  const v=(hi-lo)*.5,z=hi-v,a=x+s*(u-8.642)
  const {box,mid,fine}=d
  box(etched,a,slab+.093,z,5.848,.161,v*2-.614)
  for(const t of sides)box(t===1?weld:ink,a+t*2.963,slab+.119,z,.803,.164,v*2-1.633)
  const p=x+s*(u-24.641)
  paint(d,id===2?ochre:paintwork,p,slab+.238,z,1.313,2*v-.892)
  const cuts=Math.ceil(v/19.4)
  for(let j=0;j<cuts;j++) {
    const q=lo+(j+.5)*v*2/cuts
    const c=x+s*(u-20.291)
    paint(d,j%3?ochre:black,c,slab+.217,q,4.653,3.124)
    paint(d,j%3?d.light:cold,p,slab+.297,q,1.027,3.374)
    if(!mid)continue
    const n=fine?7:3
    for(let i=0;i<n;i++){
      const b=q+(i-(n-1)*.5)*3.611
      box(i===0?nickel:weld,a,slab+.154,b,5.631,.191,.828)
    }
  }
}

// One continuous plate over the excavation. Keep the upper surface
// just above the supporting quarry slab, below the first paint course.
// The drawing may be streamed separately from the neighbouring slip.
export function landing(d: Yard,l: Lane,lip: number) {
  const {x,u,id,stop}=l
  const lo=stop+.383,hi=lip-.231,pitch=hi-lo
  d.box(deck,x,(trackLevel+slab)*.5,(lip+stop)*.5,u*2-.038,trackLevel-slab,lip-stop-.028)
  const z=(lo+hi)/2
  const n=id===1?4:id===2?6:3
  for (const s of sides) {
    // Two polished lanes under the broad body of the carrier.
    paint(d,tread,x+s*u*.406,slab+.048,z,u*.241,pitch)
    shoulder(d,l,s,lo,hi)
    for (let i=0;i<n;i++) {
      const q=lo+74.37+(pitch-166.826)*i/(n-1)
      arrest(d,l,q,s,(i+id)%2===0)
    }
    // Split yellow limit line at the rear and mirrored 45° registration
    // corners. Neither side crosses the protected lift line.
    const a=x+u*.339*s,q=lo+45.817
    const p=(r:number,v:number):V=>[a+s*r,slab+.324,q+v]
    d.t.face([p(0,0),p(15.747,15.747),p(15.747,18.108),p(0,2.361)],ochre,Y)
    paint(d,paintwork,x+s*u*.594,slab+.337,q,u*.368,2.207)
    if(!d.mid)continue
    const steps=Math.ceil(pitch/77)
    for(let i=0;i<steps;i++) {
      const a=lo+pitch*(i+.5)/steps
      const c=x+s*u*.242
      paint(d,black,c,slab+.152,a,4.908,14.663)
      for(let j=0;j<3;j++)
        paint(d,j===1?ochre:paintwork,c,slab+.186,a+(j-1)*4.482,4.271,1.66)
    }
  }
  track(d,x,slab,lo,hi,u,id)
}
