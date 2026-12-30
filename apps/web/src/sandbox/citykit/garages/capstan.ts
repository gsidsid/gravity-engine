import type { Coating, V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { indoors } from '../merchants/shelter'
import { rampHalf, rampX } from './plan'
import { type Yard, seal, sides } from './yard'
import { type Bed, fixture, joint, rail, slot, porcelain, signal, shoe, bronze } from './capstanBed'
import { induction, spindle, tread } from './capstanCore'

const limit=3.115

// Four sides are cut on the same spoke lines. At the corners only the
// field returns to square, so all three drums can turn 180 degrees clear
// of the stationary gutters. The eight collar covers lift out separately.
function wheel(d:Bed){
  const {R,mid,fine,ice,dry,face,point,lip,bed,entry,rothe,sen}=d
  const n=fine?16:mid?8:4
  const q=rothe?.752:1.81
  const collar=R-.218
  const alloy=ice?bronze:dry?d.cut:rail
  for(let i=0;i<4;i++){
    const p=(x:number,z:number,h=0):V=>i===0?point(x,z,h):i===1?point(z,-x,h):
      i===2?point(-x,-z,h):point(-z,x,h)
    for(let j=0;j<n;j++){
      const a=(j/n-.5)*Math.PI*.5,c=((j+1)/n-.5)*Math.PI*.5
      const x=Math.sin(a),y=Math.cos(a),u=Math.sin(c),v=Math.cos(c)
      const wedge=(m:Coating,r:number,k:number,h=0,b=0)=>
        face(m,p(x*r,y*r,h),p(u*r,v*r,h),p(u*k,v*k,b),p(x*k,y*k,b))
      const square=(m:Coating,s:number,r:number)=>
        face(m,p(s*x/y,s),p(s*u/v,s),p(u*r,v*r),p(x*r,y*r))
      const index=j===n/2||j===n/2-1
      const pit=j===1||j===n-2
      square(d.b.asphalt,limit,R)
      if(mid){
        // The channel never rises above a tyre. Heated copper trace at
        // the snow line, sediment baskets in the dry court, storm slots
        // at the Range. Index keys line up with the stationary sill.
        wedge(alloy,R,R-.024)
        wedge(joint,R-.024,R-.048,0,.011)
        wedge(pit?rail:dry?shoe:slot,R-.048,R-.122,.011,.011)
        wedge(seal,R-.122,R-.147,.011,0)
        wedge(index?lip:pit?alloy:entry,R-.147,collar)
      }else wedge(shoe,R,collar)

      if(rothe){
        // A paver in each spoke pocket, separated by burnished gold
        // inlay at the quarter points. Rubber records the swept axle.
        const edge=index?d.fall:(j%5===2?d.cut:bed)
        if(mid){
          wedge(edge,collar,2.102)
          wedge(bronze,2.102,2.047)
          wedge(j===0||j===n-1?entry:d.rubber,2.047,1.506)
          wedge(dry?d.fall:lip,1.506,1.454)
          wedge(index?lip:bed,1.454,1.172)
        }else wedge(edge,collar,1.172)
        square(entry,q,1.172)
      }else{
        const end=i%2===0
        const lane=end&&Math.abs(j+.5-n*.5)<n*.227
        if(sen){
          const park=end&&(j===n*.25||j===n*.75-1)
          square(park?porcelain:lane?d.rubber:index?entry:bed,q,collar)
        }else{
          const lock=mid&&(j===1||j===n-2)
          square(lock?signal:lane?d.track:end?entry:bed,q,collar)
        }
      }
    }
  }
  if(rothe)spindle(d,q)
  else if(sen)induction(d,q)
  else tread(d,q)
}

// Replaceable edge shutters beside the stationary drum. No part of
// the cable path or either bollard depends on these inspection covers.
function margins(d:Bed,l:number,r:number,back:number){
  const {rect,mid,fine,cut,b,fall}=d
  rect(b.asphalt,l,r,back,-limit)
  for(const hand of sides){
    const a=hand<0?l:limit,v=hand<0?-limit:r
    if(!mid){rect(b.asphalt,a,v,-limit,limit);continue}
    const w=v-a
    const drain=d.dry?cut:slot
    if(hand<0){
      d.across(a,-limit,limit,[[a+.135,b.asphalt],[v-.158,cut],[v-.131,seal],[v,drain]])
      continue
    }
    rect(cut,a,a+.114,-limit,limit)
    const left=a+.114,right=v-w*.18
    rect(b.asphalt,right,v,-limit,limit)
    if(!fine){rect(fall,left,right,-limit,limit);continue}
    const n=d.ice?4:d.dry?3:2
    for(let i=0;i<n;i++){
      const s=limit*(2*i/n-1),t=limit*(2*(i+1)/n-1)
      d.rim(joint,left,right,s,t,.012,.005)
      d.keys(left+.012,left+.107,s+.012,t-.012,rail,2,.005)
      d.along(left+.107,right-.012,s+.012,[
        [s+.162,fall],[s+.222,shoe],[t-.012,i===1?cut:fall]],.005)
    }
  }
}

// The stand is roofed. It shares an ordinary heated draw with the
// driveway but must stay dry under the fixed deck. The strip between
// the surveyed tyre tracks is also the existing civic EV paint bed.
export function indexingFloor(b:Yard){
  const d=fixture(b),{v,ev,asphalt,mid}=b
  const [x,,z]=ev.bay
  const left=rampX+rampHalf-x,right=-3.38-x,front=v-1.24-z
  d.face(asphalt,[left+x,0,v],[right+x,0,v],d.point(right,front),d.point(left,front))
  indoors(b.g,()=>{
    wheel(d)
    margins(d,left,right,v-11-z)
  })
  if(!mid){d.rect(asphalt,left,right,limit,front);return}
  const apron=metal.asphalt(b.dry?0x5c4c40:b.ice?0x484f54:0x4e514d)
  // The incoming and outgoing centre lines are identical. Broad,
  // low-sheen scuffs stop short of the open transverse collector.
  const stop=front-.434
  d.across(left,limit,stop,[[-1.478,asphalt],[-1.439,d.cut],[-.974,apron],
    [-.867,d.rubber],[-.652,d.track],[-.541,d.rubber],[.541,apron],
    [.652,d.rubber],[.867,d.track],[.974,d.rubber],[1.439,apron],
    [1.478,d.cut],[right,asphalt]])
  d.rect(asphalt,left,right,stop,front)
}
