import { metal } from '../../../port/metalwork'
import { add, cross, dot, sub, tau, unit, type Coating, type V } from '../../../vessel/geometry'
import type { Jig } from './rimTool'

const trough = metal.elastic(0x080b0c), returnWall = metal.elastic(0x111314)
const gum = metal.elastic(0x17191a), bead = metal.elastic(0x1d2123), raised = metal.elastic(0x2d3030)
const wet = metal.elastic(0x212527), winter = metal.elastic(0x24282a), gravel = metal.elastic(0x252421)
const wetEdge = metal.elastic(0x1a1e1e), winterEdge = metal.elastic(0x232729), gravelEdge = metal.elastic(0x22201d)

type Sample = { p: V; n: V }

// Surface normal at the mould, axial component toward the outer face.
// The cap is smoothly crowned. Only the actual cuts have sharp walls.
function sample(q: Jig, x: number, r: number, a: number, tilt: number): Sample {
  const m = Math.sqrt(1 - tilt * tilt)
  return { p:q.at(x, r, a), n:[q.s * tilt, m * Math.cos(a), q.s * m * Math.sin(a)] }
}

function skin(q: Jig, stock: Coating, a: Sample, b: Sample, c: Sample, crease = false) {
  const out = add(a.n,add(b.n,c.n))
  // Keep the ends of sipes sharp where the cut runs out in the sidewall.
  // A smooth land on either side shares its normal with the next pitch.
  const n = unit(cross(sub(b.p,a.p),sub(c.p,a.p)))
  const side = dot(n,out) > 0 ? 1 : -1
  const plane = crease || Math.min(side*dot(n,a.n),side*dot(n,b.n),side*dot(n,c.n)) < .61
  q.t.face([a.p,b.p,c.p],stock,out,plane ? undefined : [a.n,b.n,c.n])
}

// The heel and collector are uncut, so each slot ends at one existing
// vertex of its ring. No free-standing tread blocks or offset overlays.
function fillet(q: Jig, land: Coating, a: Sample, b: Sample, row: Sample[]) {
  const n = row.length - 2
  for(let i=1;i<=n;i++)skin(q,i===2&&n===3?trough:returnWall,a,row[i-1],row[i],true)
  skin(q,land,a,row[n],b)
  skin(q,land,b,row[n],row[n+1])
}

// Drainage sweeps from the outer circumferential collector, across
// the full-radius land and down onto the shoulder. A wide winter cut
// accepts packed snow; short steep slots deflect gravel on the dry set.
// Eight phased mould pitches break the beat without moving any axle,
// rolling diameter, bead, or point of contact at a cardinal station.
function shoulders(q: Jig, crown: number, belt: Coating, edge: Coating) {
  const { count, b, s, r, fine, z } = q
  const pitch = tau/count, cold = b.theme==='ice', dry = b.theme==='badlands'
  const sweep = (cold?.123:dry?.064:.15)*s
  const phase = z < 0 ? 3 : 0
  const depth = cold?.0076:dry?.0062:.0059
  const span = cold?.231:dry?.171:.143
  const code = [1,.87,1.06,.96,1.09,.91,1.14,.94]
  const center = (i:number) => code[(i+phase)%code.length]-1
  // The four surveyed contact vertices are on a land, never in a
  // channel. Vary the intermediate pitches only between these points.
  const entryAt = (i:number) => i%(count/4)===0 ? 0 : .248*center(i)
  const inner = (j:number) => sample(q,fine?.037:crown,r,j*pitch,0)
  const heel = (j:number) => sample(q,.106,.322,j*pitch,.816)
  for(let i=0;i<count;i++){
    const shift = center(i), width = span*(1+shift)
    const entry = entryAt(i)
    const end = entryAt(i+1)
    if(!fine){
      // One valley on the smaller mould. Retain the same end curvature
      // and show the rolling land from both oblique and broadside views.
      const ridge = (a:number,h:number)=>sample(q,.094-h*.57,.335-h,pitch*a,.493)
      const row=[ridge(i-width*.31,0),ridge(i,.0042),ridge(i+width*.31,0),ridge(i+1-span*(1+center(i+1))*.31,0)]
      fillet(q,belt,inner(i),inner(i+1),row)
      fillet(q,edge,heel(i),heel(i+1),row)
      continue
    }
    const crownPoint=(a:number,h:number)=>sample(q,crown,r-h,a*pitch,.114)
    const treadPoint=(a:number,h:number)=>sample(q,.095-.563*h,.334-h,(a+sweep)*pitch,.537)
    const groove=(point:(k:number,h:number)=>Sample,h:number)=>[
      point(i+entry,0),point(i+entry+width*.227,h),
      point(i+entry+width*.773,h),point(i+entry+width,0),point(i+1+end,0),
    ]
    const run=groove(crownPoint,depth),roll=groove(treadPoint,depth*.692)
    fillet(q,belt,inner(i),inner(i+1),run)
    fillet(q,edge,heel(i),heel(i+1),roll)
    for(let j=0;j<4;j++){
      const m=j===3?belt:j===1?trough:returnWall
      skin(q,m,run[j],run[j+1],roll[j],j!==3)
      skin(q,m,roll[j],run[j+1],roll[j+1],j!==3)
    }
  }
}

// A raised wear index and direction pairs are part of the vulcanised
// cheek. Sink their complete perimeter into the wall, leaving just
// the narrow 1.5 mm trapezoidal crown to catch grazing light.
function witnesses(q: Jig) {
  const { t, s, at, z } = q
  const bar = (a:number,p:number,b:number,h:number,width:number,m:Coating) => {
    const point=(u:number,side:number,x:number) => at(x,p+(h-p)*u,a+(b-a)*u+side*width)
    const l=point(0,-1,.1147),r=point(0,1,.1147),u=point(1,-1,.1147),v=point(1,1,.1147)
    const low=point(.085,0,.1171),high=point(.915,0,.1171)
    const n:V=[s,0,0]
    t.face([l,r,low],m,n)
    t.face([u,v,high],m,n)
    t.face([l,low,u],m,n)
    t.face([low,high,u],m,n)
    t.face([r,low,v],m,n)
    t.face([low,high,v],m,n)
  }
  for(let j=0;j<4;j++){
    const a=j*tau/4+(z<0?.215:.087)
    // A pair of directional witness bars precedes the factory block.
    bar(a,.281,a+.028*s,.2895,.009,raised)
    bar(a,.299,a+.028*s,.2905,.009,raised)
    const code = j%2===0 ? [1,.68,.68,.9,1] : [.64,1,.8]
    for(const [k,b] of code.entries()){
      const v=a+(.059+k*.021)*s
      bar(v,.282,v+.006*s,.282+.017*b,.007,k===0?raised:bead)
    }
  }
}

function cheek(q:Jig) {
  // Blend the transition from tread to sidewall. The turned lower
  // protector is a hard step to protect the polished outer wheel lip.
  const profile=(i:number)=>{
    const a=i*tau/q.count
    return [sample(q,.106,.322,a,.816),sample(q,.115,.306,a,.971),sample(q,.116,.278,a,1)]
  }
  let row=profile(0)
  for(let i=1;i<=q.count;i++){
    const next=profile(i)
    for(let j=0;j<2;j++){
      skin(q,gum,row[j],row[j+1],next[j])
      skin(q,gum,next[j],row[j+1],next[j+1])
    }
    row=next
  }
}

export function tyre(q: Jig) {
  const { b, r, turn, fine, mid, z } = q
  const crown = b.theme === 'ice' ? .061 : z < 0 ? .073 : .069
  const belt = b.theme==='ice'?winter:b.theme==='badlands'?gravel:wet
  const edge = b.theme==='ice'?winterEdge:b.theme==='badlands'?gravelEdge:wetEdge
  if (!mid) {
    turn(belt,[[-.107,0],[-.107,.286],[-.069,r],[crown,r],[.115,.286]])
    turn(gum,[[.115,.286],[.107,.252]])
    return
  }
  if(!fine){
    turn(gum,[[-.085,.224],[-.11,.283],[-.067,r]])
    turn(belt,[[-.067,r],[crown,r]])
    shoulders(q,crown,belt,edge)
    cheek(q)
    turn(bead,[[.116,.278],[.117,.268]])
    turn(trough,[[.117,.268],[.107,.252]])
    return
  }
  // The inboard V sheds water toward the unloaded heel. Outboard, a
  // wider collector feeds each handed shoulder slot from the running rib.
  turn(gum,[[-.085,.224],[-.11,.28],[-.082,.332],[-.067,r]])
  turn(belt,[[-.067,r],[-.039,r]])
  turn(trough,[[-.039,r],[-.032,.336],[-.025,r]])
  turn(belt,[[-.025,r],[.023,r]])
  turn(trough,[[.023,r],[.026,.336],[.034,.336],[.037,r]])
  shoulders(q,crown,belt,edge)
  cheek(q)
  turn(bead,[[.116,.278],[.118,.274],[.117,.267]])
  turn(trough,[[.117,.267],[.108,.259],[.107,.252]])
  witnesses(q)
}
