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
function witnesses(q: Jig,gt:boolean,reinforced=false) {
  const { t, s, at, z } = q
  const bar = (a:number,p:number,b:number,h:number,width:number,m:Coating) => {
    const point=(u:number,side:number,x:number) => at(x,p+(h-p)*u,a+(b-a)*u+side*width)
    const base=reinforced?.1122:gt?.1133:.1147,peak=reinforced?.1183:gt?.1179:.1171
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
    const index=a+(gt?.032:.028)*s,w=reinforced?.014:gt?.013:.009
    bar(a,.281,index,.2895,w,raised)
    bar(a,reinforced?.294:.299,index,.2905,w,raised)
    const code = j%2===0 ? [1,.68,.68,.9,1] : [.64,1,.8]
    for(const [k,b] of code.entries()){
      const v=a+(reinforced?.074+k*.039:gt?.072+k*.032:.059+k*.021)*s
      if(reinforced)bar(v,.280,v+(gt?.014:.006)*s,.28+.014*b,.014,k===0?raised:bead)
      else bar(v,.282,v+(gt?.014:.006)*s,.282+.017*b,gt?.011:.007,k===0?raised:bead)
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

// Nami retains the standard casing. The close sports tyres use the
// relieved mould below. The rolling gauge is shared at every range.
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

// Asymmetric road mould. The tyre is drawn on the unloaded spindle.
// The moving chassis applies its contact correction after rotation,
// so collector floors and shoulder cuts retain their physical depth.
// Both sides share a bead seat with the existing cast wheels.
function streetShoulder(q:Jig,crown:number,belt:Coating,edge:Coating,gt:boolean){
  const {b,s,r,count,z}=q
  const pitch=tau/count,ice=b.theme==='ice',dry=b.theme==='badlands'
  const phase=z<0?3:0
  const sweep=s*(gt?(ice?.228:.305):(dry?.133:.182))
  const depth=ice?.0073:gt?.0054:.0064
  const width=(ice?.299:dry?.261:.232)*(gt?.89:1)
  const picks=[1,.838,1.122,.957,1.05,.925,1.16,.948]
  const curb=metal.elastic(dry?0x3c352d:ice?0x353839:0x2a2c2b)
  const witness=metal.elastic(dry?0x51463a:ice?0x444746:0x363936)
  const tooth=(i:number)=>picks[(i+phase)%8]
  const groove=(i:number)=>width*tooth(i)
  const shift=(i:number)=>i%(count/4)===0?0:.201*(tooth(i)-1)
  const sampleAt=(x:number,r:number,t:number,h:number)=>sample(q,x,r,t*pitch,h)
  const sole=(i:number)=>sampleAt(.03,r,i,0)
  // The collector has a tapered floor on the road face. Beyond the
  // turn of the shoulder the groove broadens into a four-corner exit.
  const leg=(i:number,span:number,make:(angle:number,d:number)=>Sample)=>{
    const a=i+shift(i),w=span*groove(i)
    return [make(a,0),make(a+w*.475,1),make(a+w,0),make(i+1+shift(i+1),0)]
  }
  const step=(i:number)=>sampleAt(.106,.321,i,.822)
  const lug=(i:number)=>{
    const full=(i+phase)%(gt?3:4)===0
    return sampleAt(full?.1164:.1149,full?.299:.305,i,.972)
  }
  // Keep the low rim of the abrasion rail intact. The shoulder lugs
  // wrap over it with longer rocker blocks on the leading corners.
  const railing=(i:number)=>sampleAt(.1132,.295,i,.998)
  const inner=(i:number)=>sampleAt(.116,.277,i,1)
  for(let i=0;i<count;i++){
    const foot=leg(i,.844,(a,h)=>sampleAt(crown,r-h*depth,a,.106))
    const flex=leg(i,1,(a,h)=>sampleAt(.094-.0039*h,.335-.0051*h,a+sweep,.478))
    fillet(q,belt,sole(i),sole(i+1),foot)
    for(let j=0;j<3;j++){
      const c=j===2?belt:j===0?trough:returnWall
      skin(q,c,foot[j],foot[j+1],flex[j],j!==2)
      skin(q,c,flex[j],foot[j+1],flex[j+1],j!==2)
    }
    const a=step(i),c=step(i+1)
    const notch=(gt?.0047:.0054)*tooth(i)
    const floor=(t:number)=>sampleAt(.106-notch,.321-.63*notch,i+t*groove(i),.822)
    const l=floor(.185),h=floor(.809),end=sampleAt(.106,.321,i+groove(i),.822)
    skin(q,returnWall,a,flex[0],flex[1],true)
    skin(q,returnWall,a,flex[1],l,true)
    skin(q,trough,l,flex[1],h,true)
    skin(q,returnWall,h,flex[1],flex[2],true)
    skin(q,returnWall,h,flex[2],end,true)
    skin(q,edge,end,flex[2],c)
    skin(q,edge,c,flex[2],flex[3])
    const tip=lug(i),next=lug(i+1)
    const land=(i+phase)%5===0?curb:edge
    skin(q,returnWall,tip,a,l,true)
    skin(q,trough,tip,l,h,true)
    skin(q,returnWall,tip,h,end,true)
    skin(q,land,tip,end,c)
    skin(q,land,tip,c,next)
    const low=railing(i),other=railing(i+1)
    skin(q,returnWall,tip,low,next,true)
    skin(q,(i+phase)%6===0?witness:returnWall,next,low,other,true)
    skin(q,gum,low,inner(i),other)
    skin(q,gum,other,inner(i),inner(i+1))
  }
  q.turn(bead,[[.116,.277],[.1177,.272],[.116,.266]])
  q.turn(trough,[[.116,.266],[.108,.26],[.107,.252]])
}

export function roadCasing(q:Jig,gt:boolean){
  if(!q.fine)return tyre(q,gt)
  const {b,r,z,turn}=q
  const ice=b.theme==='ice',dry=b.theme==='badlands'
  const crown = ice ? .061 : z<0 ? .073 : .069
  const belt=ice?winter:dry?gravel:wet
  const edge=ice?winterEdge:dry?gravelEdge:wetEdge
  // A single V collector and unbroken inboard running land leave the
  // budget for the shower outlets visible on the street side.
  turn(gum,[[-.085,.224],[-.11,.28],[-.082,.332],[-.067,r]])
  turn(belt,[[-.067,r],[-.014,r]])
  turn(trough,[[-.014,r],[-.006,.336],[.003,r]])
  turn(belt,[[.003,r],[.03,r]])
  streetShoulder(q,crown,belt,edge,gt)
  witnesses(q,gt,true)
}
