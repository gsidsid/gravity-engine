import { metal } from '../../../port/metalwork'
import { add, cross, dot, sub, tau, unit, type Coating, type V } from '../../../vessel/geometry'
import type { Jig } from './rimTool'

const trough = metal.elastic(0x080b0c), returnWall = metal.elastic(0x111314)
const gum = metal.elastic(0x17191a), bead = metal.elastic(0x1d2123), raised = metal.elastic(0x2d3030)
const wet = metal.elastic(0x212527), winter = metal.elastic(0x24282a), gravel = metal.elastic(0x252421)
const polishedHeel = metal.elastic(0x292d2f), stoneEdge = metal.elastic(0x34312b)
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
function shoulders(q: Jig, crown: number, belt: Coating, edge: Coating,gt:boolean) {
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
  const recess = dry?.0029:cold?.0048:.0036
  const wall = dry?stoneEdge:polishedHeel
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
      if(!gt)continue
      const toe = (a:number) => sample(q,.115,.306,a*pitch,.971)
      skin(q,gum,heel(i),toe(i),heel(i+1))
      skin(q,gum,heel(i+1),toe(i),toe(i+1))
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
    if(!gt)fillet(q,edge,heel(i),heel(i+1),roll)
    else{
      // Carry each slot over the edge. Its two flanks are cut into
      // the rubber and meet at one drain floor on the heel. The
      // shoulder guards end at the first sidewall bead mould line.
      const a=heel(i), d=heel(i+1)
      const cut=sample(q,.106-recess,.322-.54*recess,(i+.49*width)*pitch,.816)
      const exit=sample(q,.106,.322,(i+width)*pitch,.816)
      skin(q,returnWall,a,roll[0],roll[1],true)
      skin(q,returnWall,a,roll[1],cut,true)
      skin(q,trough,cut,roll[1],roll[2],true)
      skin(q,returnWall,cut,roll[2],exit,true)
      skin(q,returnWall,exit,roll[2],roll[3],true)
      skin(q,edge,exit,roll[3],d)
      skin(q,edge,d,roll[3],roll[4])
      const toe=sample(q,.115,.306,i*pitch,.971)
      const next=sample(q,.115,.306,(i+1)*pitch,.971)
      skin(q,returnWall,toe,a,cut,true)
      skin(q,returnWall,toe,cut,exit,true)
      skin(q,i%4===phase?wall:edge,toe,exit,d)
      skin(q,edge,toe,d,next)
    }
    for(let j=0;j<4;j++){
      const m=j===3?belt:j===1?trough:returnWall
      skin(q,m,run[j],run[j+1],roll[j],j!==3)
      skin(q,m,roll[j],run[j+1],roll[j+1],j!==3)
    }
  }
}

// A raised wear index and direction pairs are part of the vulcanised
// cheek. Sink their complete perimeter into the wall, leaving just
// the narrow trapezoidal crown to catch grazing light.
function witnesses(q: Jig,gt:boolean) {
  const { t, s, at, z } = q
  const bar = (a:number,p:number,b:number,h:number,width:number,m:Coating) => {
    const point=(u:number,side:number,x:number) => at(x,p+(h-p)*u,a+(b-a)*u+side*width)
    const base=gt?.1133:.1147,peak=gt?.1179:.1171
    const l=point(0,-1,base),r=point(0,1,base),u=point(1,-1,base),v=point(1,1,base)
    const low=point(.085,0,peak),high=point(.915,0,peak)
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
    const index=a+(gt?.032:.028)*s,w=gt?.013:.009
    bar(a,.281,index,.2895,w,raised)
    bar(a,.299,index,.2905,w,raised)
    const code = j%2===0 ? [1,.68,.68,.9,1] : [.64,1,.8]
    for(const [k,b] of code.entries()){
      const v=a+(gt?.072+k*.032:.059+k*.021)*s
      bar(v,.282,v+(gt?.014:.006)*s,.282+.017*b,gt?.011:.007,k===0?raised:bead)
    }
  }
}

function cheek(q:Jig,gt:boolean) {
  // A three-millimetre mould break divides the scuffed shoulder
  // from the darker vulcanised rubber carrying the wear witnesses.
  const profile=(i:number)=>{
    const a=i*tau/q.count
    if(!gt)return [sample(q,.106,.322,a,.816),sample(q,.115,.306,a,.971),sample(q,.116,.278,a,1)]
    return [sample(q,.115,.306,a,.971),sample(q,.1137,.302,a,.998),sample(q,.116,.278,a,1)]
  }
  let row=profile(0)
  for(let i=1;i<=q.count;i++){
    const next=profile(i)
    for(let j=0;j<2;j++){
      const sharp=gt&&j===0,stock=sharp?returnWall:gum
      skin(q,stock,row[j],row[j+1],next[j],sharp)
      skin(q,stock,next[j],row[j+1],next[j+1],sharp)
    }
    row=next
  }
}

// The closed shoulder remains standard on Vesper and Nami.
// Only the GT tooling has the through heel and serrated witness mould.
export function tyre(q: Jig,gt=false) {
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
    shoulders(q,crown,belt,edge,gt)
    cheek(q,gt)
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
  shoulders(q,crown,belt,edge,gt)
  cheek(q,gt)
  turn(bead,[[.116,.278],[.118,.274],[.117,.267]])
  turn(trough,[[.117,.267],[.108,.259],[.107,.252]])
  witnesses(q,gt)
}
