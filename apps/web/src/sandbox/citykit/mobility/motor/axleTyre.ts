import { metal } from '../../../port/metalwork'
import { type V, tau, add, mul, unit } from '../../../vessel/geometry'
import type { Wheel } from './axle'
import { mix, sheet } from './die'

const web=metal.elastic(0x171919),groove=metal.elastic(0x101314)
const land=metal.elastic(0x292b2a),heel=metal.elastic(0x222423)
const mountain={
  belt:metal.elastic(0x212425),cheek:metal.elastic(0x171b1e),
  rubbed:metal.elastic(0x393d3c),load:metal.grit(0x41433f),
}
const winter={
  belt:metal.elastic(0x303536),cheek:metal.elastic(0x202528),
  rubbed:metal.elastic(0x464d50),load:metal.grit(0x646a67),
}
const quarry={
  belt:metal.elastic(0x312e2a),cheek:metal.elastic(0x201e1d),
  rubbed:metal.elastic(0x484035),load:metal.grit(0x5a5146),
}
type Compound=typeof mountain

// Tread sipes are valleys in the actual shoulder rubber. Both circumferential
// edges are straight subdivisions of the adjacent ring chords. A second set
// of raised tread tiles would float above the flats of the rolling polygon.
function shoulder(q:Wheel,x:number,compound:Compound){
  const {b,n,s,at,axis}=q,angle=tau/n
  const cold=b.theme==='ice',grit=b.theme==='badlands'
  const run=cold?.32:grit?.41:.257
  const bite=cold?.022:grit?.029:.016
  const skew=cold?.178:q.heavy?.069:.133
  const a=(i:number)=>at(x,1,i*angle)
  const c=(i:number)=>at(.961,.889,i*angle)
  const ridge=(i:number,drop:number)=>at(.834-.59*drop,.965-drop,(i+s*skew)*angle)
  for(let j=0;j<n;j++){
    const first=a(j),last=a(j+1),lo=c(j),hi=c(j+1)
    let p=first,h=ridge(j,0),r=lo
    for(const f of [run*.48,run,1]){
      const v=mix(first,last,f),w=mix(lo,hi,f)
      const drop=f<run?bite:0
      const k=ridge(j+f,drop)
      const ink=f<1?(drop?groove:web):j%11===3?compound.rubbed:compound.belt
      const t=(j+f)*angle
      const out:V=[.5*s,Math.cos(t),s*Math.sin(t)]
      sheet(b,ink,p,v,k,h,out)
      sheet(b,f===1?(j%13===0?compound.load:compound.belt):groove,h,k,w,r,axis[0])
      p=v;h=k;r=w
    }
  }
}

// Narrow rubbed cord just outside the rim protector. Carry the colour of
// road salt or dust only on worn sectors, flush with the moulded lettering
// land. The strip has a broad smooth sidewall normal, not forty flat stamps.
function breaker(q:Wheel,compound:Compound){
  const {n,s,at,axis,t,b,z}=q
  const shift=(s>0?11:2)+Math.round(3*Math.abs(z))
  const residue=b.theme==='badlands'?9:b.theme==='ice'?6:2
  const normal=(a:number)=>unit(add(axis[0],mul([0,Math.cos(a),s*Math.sin(a)],.147)))
  for(let i=0;i<n;i++){
    const a=i*tau/n,c=(i+1)*tau/n
    const j=(i+shift)%n
    const m=j<residue||j===residue+1?compound.load:j===29||j===31?heel:compound.rubbed
    const l=normal(a),r=normal(c)
    t.face([at(1.006,.812,a),at(1.006,.812,c),at(1.013,.788,c),at(1.013,.788,a)],
      m,axis[0],[l,r,r,l])
  }
}

export function casing(q:Wheel) {
  const {turn,seat,b,fine}=q
  const compound=b.theme==='ice'?winter:b.theme==='badlands'?quarry:mountain
  const x=b.theme==='ice'?.546:b.theme==='badlands'?.636:.594
  if(!fine){
    turn(compound.belt,[[-1,0],[-1,.813],[-.692,1],[.687,1],[1,.824]])
    turn(compound.cheek,[[1,.824],[.937,seat]])
    return
  }
  // Both lands stay at the surveyed rolling radius. The recessed
  // collector leads into forty handed drains at the exposed shoulder.
  turn(web,[[-1,0],[-1,.814],[-.883,.944],[-x,1]])
  turn(land,[[-x,1],[-.122,1]])
  turn(groove,[[-.122,1],[-.073,.981],[.037,.981],[.089,1]])
  turn(compound.belt,[[.089,1],[x,1]])
  shoulder(q,x,compound)
  turn(compound.cheek,[[.961,.889],[1,.854],[1.006,.812]])
  breaker(q,compound)
  turn(web,[[1.013,.788],[.989,.776]])
  turn(compound.cheek,[[.989,.776],[.98,seat+.031],[.937,seat]])
}
