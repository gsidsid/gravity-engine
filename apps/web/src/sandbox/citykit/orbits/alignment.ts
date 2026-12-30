import type { Capital } from '../../urban/chart'
import type { District, Point } from './land'

export const exchange = 110
export const offset = 18.8
const half=exchange*.5, radius=137, sweep=41*Math.PI/180, tangent=56
const pi=Math.PI,tau=2*pi
const angle=(a:number,b:number)=>((a-b)%tau+tau)%tau
const delta=(a:number,b:number)=>angle(a,b-pi)-pi
const heading=(a:Point,b:Point)=>Math.atan2(b.z-a.z,b.x-a.x)
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
export const between=(a:Point,b:Point,h:number)=>({x:a.x+(b.x-a.x)*h,z:a.z+(b.z-a.z)*h})
type Node = Point & { t?:number, junction?:Junction, cover?:number }
export type Junction = Point & {
  road:number, station:number, tx:number, tz:number, y:number, hand:number,
  bearing:number, weight:number, approach:Node[]
}
export type Mark = Node & {
  y:number, high:number, fixed?:number, opening?:Junction, station:number, length:number,
  dx:number, dz:number, tangent:number
}
export type Loop = { marks:Mark[], length:number, joints:Junction[] }

type Bay = { start:number, finish:number, open:boolean }
const bonds=new WeakMap<Junction,{full:Bay[],distant:Bay[]}>()
/** Keep the two shared cuts at every distance. Divide the side
 * lengths and shoulder independently, so no girder gets squashed
 * into a few centimetres at a near-coincident expansion joint. */
export function paving(q:Junction,length:number,distant:boolean) {
  let plan=bonds.get(q)
  if(!plan){
    const sides=(length-exchange)*.5
    const make=(n:number,m:number)=>{
      const parts:Bay[]=[]
      const run=(x:number,width:number,count:number,open:boolean)=>{
        for(let i=0;i<count;i++)parts.push({
          start:(x+i*width/count)/length,finish:(x+(i+1)*width/count)/length,open,
        })
      }
      run(0,sides,n,false)
      run(sides,exchange,m,true)
      run(sides+exchange,sides,n,false)
      return parts
    }
    plan={full:make(Math.max(1,Math.round(sides/36)),3),distant:make(1,1)}
    bonds.set(q,plan)
  }
  return distant?plan.distant:plan.full
}

// Two reversed circular curves with a straight between the two tangent
// points. The near mouth is level and parallel to the live outer lane.
// By the next pylon the carriageways have already parted company.
function returnCurve(q:Junction) {
  const out:Node[]=[]
  const arc=radius*sweep
  const X=(d:number)=>radius*Math.sin(d/radius),H=(d:number)=>radius*(1-Math.cos(d/radius))
  const length=2*arc+tangent
  for(const side of [-1,1]){
    const run:Node[]=[]
    const add=(x:number,z:number,t:number)=>run.push({
      x:q.x+side*x*q.tx-(offset+z)*q.tz,z:q.z+side*x*q.tz+(offset+z)*q.tx,
      junction:q,t:side*(t+half),
    })
    for(let i=0;i<=9;i++){
      const t=arc*i/9
      add(half+X(t),H(t),t)
    }
    const u=tangent*Math.cos(sweep),v=tangent*Math.sin(sweep)
    add(half+X(arc)+u*.5,H(arc)+v*.5,arc+tangent*.5)
    for(let i=9;i>=0;i--){
      const t=arc*i/9
      add(half+2*X(arc)+u-X(t),2*H(arc)+v-H(t),length-t)
    }
    out.push(...(side<0?run.reverse():run))
  }
  return out
}

// Keep the long axis on the same cadastral bearing as each province.
// Alpine follows the valley, Ice the long shelf, Badlands the ore line.
// The polar side of the inner line still clears both runway ends.
function radiusAt(R:number,region:number,theta:number){
  const bearing=theta+[.327,.653,-.149][region]
  const reach=[.087,.072,-.096][region]*Math.cos(2*bearing)
  const spur=.031*Math.cos(theta*(region+3)+region*1.81)+.014*Math.sin(theta*7)
  const limit=Math.abs(Math.cos(theta))<.36?11350:10750
  return Math.max(limit,Math.min(19860,R*(1+reach+spur)))
}

function options(city:Capital,land:District,d:number,R:number,alternate:boolean,shared?:ReadonlySet<number>) {
  const all:Junction[]=[]
  const region=city.gate?.[6]??1
  for(const [id,line] of (city.motorways??[]).entries()){
    const w=city.wards[line[0][3]-1]
    if(!w)continue
    const c=w[6],s=w[7]
    for(let i=1;i<line.length;i++){
      const [a,y,b,key]=line[i-1],[e,y1,f,other]=line[i]
      if(!key||!other||y!==y1||(e-a)*c-(f-b)*s<(alternate?259:306)||Math.abs((e-a)*s+(f-b)*c)>.003)continue
      const x=(a+e)*.5,z=(b+f)*.5,r=Math.hypot(x,z)
      const hand=d*Math.sign(-x*s-z*c)
      const tx=hand*c,tz=-hand*s,bias=Math.abs(x*tx+z*tz)/r
      const bearing=Math.atan2(z,x)
      const gap=Math.abs(r-radiusAt(R,region,bearing))
      if(!hand||bias>(alternate?.942:.835)||gap>(alternate?3740:3020)||Math.max(Math.abs(x),Math.abs(z))>19260)continue
      const q:Junction={x,z,y,road:id,station:i,tx,tz,hand,bearing,weight:0,approach:[]}
      const run=q.approach=returnCurve(q)
      let room=Infinity
      for(let k=1;k<run.length;k++){
        // Only the transfer and first bend are level. The opposing
        // curve can already start climbing to clear the next block.
        const rise=.112*Math.max(0,Math.min(Math.abs(run[k].t!),Math.abs(run[k-1].t!))-half-98)
        const cover=run[k-1].cover=land.height(run[k-1],run[k],q)+24
        room=Math.min(room,y+rise-cover)
        if(room<0)break
      }
      if(room<0)continue
      // A single arterial with openings at both ends provides an
      // interchange between the belts. Its second mouth must still
      // clear every previously registered bearing, deck and approach.
      q.weight=gap/2240+bias*1.25-Math.min(room,160)/185-(shared?.has(id)?1.15:0)
      all.push(q)
    }
  }
  return all.sort((a,b)=>a.weight-b.weight)
}

function geometry(joints:Junction[],d:number,R:number,region:number) {
  const out:Node[]=[]
  const line=(target:Point,final=false)=>{
    const p=out[out.length-1]
    const n=Math.ceil(distance(p,target)/124)
    for(let j=1;j<n;j++)out.push(between(p,target,j/n))
    if(!final)out.push(target)
  }
  const turn=(a:Point,b:Point,c:Point,design:number)=>{
    const start=heading(a,b),change=delta(heading(b,c),start)
    const k=Math.abs(change),hand=Math.sign(change)
    if(k<.05){line(b);return}
    const slope=Math.tan(k/2)
    const r=Math.min(design,Math.min(distance(a,b),distance(b,c))*.421/slope)
    const p=between(b,a,r*slope/distance(a,b))
    const x=p.x-Math.sin(start)*hand*r,z=p.z+Math.cos(start)*hand*r
    const n=Math.ceil(k/Math.min(.11,119/r))
    for(let i=0;i<=n;i++){
      const t=start+change*i/n
      line({x:x+hand*r*Math.sin(t),z:z-hand*r*Math.cos(t)})
    }
  }
  for(let j=0;j<joints.length;j++){
    const A=joints[j],B=joints[(j+1)%joints.length]
    out.push(...A.approach)
    const a=out[out.length-1],b=B.approach[0]
    const gap=angle(d*B.bearing,d*A.bearing)||tau
    const count=Math.floor(gap/(.346+region*.026))
    const lead=joints.length===1?805:Math.min(805,distance(a,b)*.151)
    const path=[a,{x:a.x+A.tx*lead,z:a.z+A.tz*lead}]
    for(let i=1;i<=count;i++){
      const t=i/(count+1),theta=A.bearing+d*gap*t
      const w=(i===1||i===count)?.32:0
      const span=((1-t)*Math.hypot(A.x,A.z)+t*Math.hypot(B.x,B.z))*w+radiusAt(R,region,theta)*(1-w)
      const trim=(n:number)=>Math.max(-19965,Math.min(19965,n))
      path.push({x:trim(span*Math.cos(theta)),z:trim(span*Math.sin(theta))})
    }
    path.push({x:b.x-B.tx*lead,z:b.z-B.tz*lead},b)
    for(let i=1;i<path.length-1;i++)turn(path[i-1],path[i],path[i+1],i===1||i===path.length-2?483:948)
    line(b,true)
  }
  return out
}

// Solve the minimum clearance profile in both directions around the
// closed alignment. Moving the deck of a live merge is not permissible.
// A conflicting opening is dropped, then its neighbours are re-faired.
function elevation(land:District,nodes:Node[],grade:number){
  const n=nodes.length
  let length=0
  const p:Mark[]=nodes.map((a,i)=>{
    const b=nodes[(i+1)%n],run=distance(a,b)
    const q:Mark={...a,y:0,high:0,station:length,length:run,dx:(b.x-a.x)/run,dz:(b.z-a.z)/run,tangent:0}
    if(a.junction) {
      if(Math.abs(a.t!)<half+98)q.fixed=a.junction.y
      if(a.t===-half)q.opening=a.junction
    }
    length+=run
    return q
  })
  let last=nodes[0].junction!
  for(let i=0;i<n;i++){
    const a=p[i],b=p[(i+1)%n]
    last=a.junction??last
    // Match the worker's 5 km inner reserve and its full 20 km flight
    // corridor. Test the whole span including the outer light hardware.
    if(!(a.length>.05)||Math.hypot(a.x,a.z)<5150||
      (Math.min(a.x,b.x)<235&&Math.max(a.x,b.x)>-235&&
       Math.min(a.z,b.z)<10011&&Math.max(a.z,b.z)>-10011))return {reject:b.junction??last}
    const high=a.cover??(land.height(a,b,a.junction??b.junction)+24)
    a.high=Math.max(a.high,high)
    b.high=Math.max(b.high,high)
  }
  for(const a of p)a.y=Math.max(a.high,a.fixed??0)
  for(let k=0;k<2*n;k++){
    const a=p[k%n],b=p[(k+1)%n]
    b.y=Math.max(b.y,a.y-grade*a.length)
  }
  for(let k=2*n-1;k>=0;k--){
    const a=p[k%n],b=p[(k+1)%n]
    a.y=Math.max(a.y,b.y-grade*a.length)
  }
  let reject:Junction|undefined,excess=.001
  for(const a of p)if(a.fixed!==undefined&&a.y-a.fixed>excess){
    excess=a.y-a.fixed
    reject=a.junction
  }
  if(reject)return {reject}
  function level(i:number,t:number){
    while(t<0){i=(i+n-1)%n;t+=p[i].length}
    while(t>p[i].length){t-=p[i].length;i=(i+1)%n}
    return p[i].y+(p[(i+1)%n].y-p[i].y)*t/p[i].length
  }
  const smooth=p.map((a,i)=>a.opening||p[(i+n-1)%n].opening?a.fixed!:
    .4*a.y+.2*(level(i,-38)+level(i,38))+.1*(level(i,-73)+level(i,73)))
  for(let i=0;i<n;i++){
    const a=p[(i+n-1)%n],b=p[i]
    b.y=smooth[i]
    const portal=a.opening??b.opening
    const t=Math.atan2(a.dz,a.dx)
    b.tangent=portal?Math.atan2(portal.tz,portal.tx):t+delta(Math.atan2(b.dz,b.dx),t)*.5
  }
  for(let i=0;i<n;i++){
    const a=p[i],b=p[(i+1)%n]
    last=a.junction??last
    if(Math.abs(delta(b.tangent,a.tangent))>.01025*a.length)return {reject:b.junction??last}
  }
  return {marks:p,length}
}

/** A straight reach can fall over the centre of a protected avenue.
 * Shift its free portion towards a nearby return, using a pair of
 * tangential reversals. Leave the fixed ramps and 160 m beyond their
 * tangents alone. Re-run the complete grade and clearance survey. */
export function moveReach(land:District,loop:Loop,start:number,gap:number,hand:number):Loop|undefined{
  const {marks,length,joints}=loop
  const separation=(a:number,b:number)=>{
    const q=Math.abs(a-b)
    return Math.min(q,length-q)
  }
  let center=0,width=0
  for(const f of [.5,.32,.68]){
    const s=(start+f*gap)%length
    let room=Math.min(825,gap*.63)
    for(const a of marks)if(a.junction)room=Math.min(room,separation(a.station,s)-160)
    if(room>width){center=s;width=room}
  }
  if(width<318)return
  const tangent=marks.reduce((a,b)=>separation(a.station,center)<separation(b.station,center)?a:b)
  const drift=Math.min(44,width*.066)*hand
  let grade=.097
  const line=marks.map((a,i):Node=>{
    if(Math.abs(marks[(i+1)%marks.length].y-a.y)>.09701*a.length)grade=.112
    const d=separation(a.station,center)
    if(d>=width)return {x:a.x,z:a.z,t:a.t,junction:a.junction,cover:a.cover}
    const h=drift*.5*(1+Math.cos(pi*d/width))
    return {x:a.x-tangent.dz*h,z:a.z+tangent.dx*h}
  })
  const points:Node[]=[]
  for(const [i,a] of line.entries()){
    const b=line[(i+1)%line.length]
    points.push(a)
    if(distance(a,b)>124.0001)points.push(between(a,b,.5))
  }
  const route=elevation(land,points,grade)
  if(route.marks&&route.length)return {marks:route.marks,length:route.length,joints}
}

export function* alignmentSteps(
  city:Capital,land:District,outer:boolean,shared?:ReadonlySet<number>,shift=0,
):Generator<void,Loop|undefined> {
  const region=city.gate?.[6]??1
  const target=(outer?[16400,17400,17700][region]:[12200,12600,12800][region])+shift
  let best:Loop|undefined
  // A steep cirque can mask every exit on one face. Move the control
  // line to the next shelf and test the other side of the carriageway
  // before increasing the ruling grade.
  for(const choice of [0,1,2]){
    yield
    const d=(outer?-1:1)*(choice===2?-1:1)
    const R=target+(!choice?0:outer?choice===1?1260:580:choice===1?1340:725)
    const list=options(city,land,d,R,choice>0,shared)
    for(const grade of [.097,.112]) {
      const denied=new Set<Junction>()
      for(let attempt=0;attempt<list.length;attempt++) {
        yield
        const joints:Junction[]=[]
        for(const q of list){
          if(denied.has(q)||joints.some(r=>r.road===q.road||Math.abs(delta(q.bearing,r.bearing))<.289))continue
          joints.push(q)
        }
        if(!joints.length)break
        joints.sort((a,b)=>d*(a.bearing-b.bearing))
        const route=elevation(land,geometry(joints,d,R,region),grade)
        if(route.reject){denied.add(route.reject);continue}
        if(route.marks&&route.length) {
          if(!best||joints.length>best.joints.length)best={marks:route.marks,length:route.length,joints}
          if(best.joints.length>=3)return best
          break
        }
      }
    }
  }
  return best
}

export function alignment(city:Capital,land:District,outer:boolean,shared?:ReadonlySet<number>,shift=0){
  const work=alignmentSteps(city,land,outer,shared,shift)
  let piece=work.next()
  while(!piece.done)piece=work.next()
  return piece.value
}
