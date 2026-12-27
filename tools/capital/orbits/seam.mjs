// One real motorway mouth, formed steel, both highway barriers and the
// three-lane transfer section. All clips are in the traffic frame.
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
import {capture,separated} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {city,name} from './map.mjs'
const {orbits,eccentricity}=await library('orbits/survey.ts')
const {wearing,bearing,upright,shoulder,crank}=await library('orbits/steel.ts')
const {flood}=await library('roadlights/heads.ts')
const {sections,circulate}=await library('orbits/traffic.ts')
const {paving}=await library('orbits/alignment.ts')
const {deck}=await library('../urban/motorways/deck.ts')
const {loops}=orbits(city),chunks=sections(loops)
const theme={spaceport:'alpine',snowport:'ice',dustport:'badlands'}[name]
// Snapshot flags such as "saved globe" are independent of the LOD
// selection. Never coerce a flag into an invalid geometric detail.
const levels=process.argv.slice(3).find(s=>/^[012]+$/.test(s))??'012'
assert.equal(loops.length,2)
const check=(g,parts,id)=>{
 let bad=0
 for(let i=0;i<g.idx.length;i+=3){
   const a=3*g.idx[i],b=3*g.idx[i+1],c=3*g.idx[i+2],p=g.pos,n=g.norm
   const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
   const r=p[c]-p[a],s=p[c+1]-p[a+1],t=p[c+2]-p[a+2]
   const nx=z*s-y*t,ny=x*t-z*r,nz=y*r-x*s
   if(nx*nx+ny*ny+nz*nz<1e-17||nx*n[a]+ny*n[a+1]+nz*n[a+2]<-1e-7)bad++
 }
 const collide=skins(g,parts)
 if(bad||collide.length){console.log(id,{bad,overlap:collide.length},collide.slice(0,3));process.exitCode=1}
 assert(g.pos.every(Number.isFinite))
}
function clip(poly,k,h,r) {
 const out=[]
 for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length]
   const p=(a[k]-h)*r,q=(b[k]-h)*r
   if(p>=0)out.push(a)
   if((p<0)!==(q<0))out.push(a.map((v,j)=>v+(b[j]-v)*p/(p-q)))
 }
 return out
}
function inspect(g,project){
 let obstruction=0,area=0
 for(let i=0;i<g.idx.length;i+=3) {
  let p=[0,1,2].map(j=>{const a=g.idx[i+j]*3;return project(...g.pos.slice(a,a+3))})
  for(const t of [[0,-54.94,1],[0,54.94,-1],[2,8.1,1],[2,24.1,-1]])p=clip(p,...t)
  if(p.length<3)continue
  if(p.every(v=>Math.abs(v[1])<1e-5)){
    // A cat's-eye bottom is flush to the tar. Only upward-facing
    // motorway surface provides an additional square metre of road.
    if(g.norm[g.idx[i]*3+1]<.99)continue
    for(let j=1;j<p.length-1;j++)area+=Math.abs((p[j][0]-p[0][0])*(p[j+1][2]-p[0][2])-(p[j][2]-p[0][2])*(p[j+1][0]-p[0][0]))*.5
  }else if(p.some(v=>v[1]>.065))obstruction++
 }
 return {area,obstruction}
}
for(const ch of levels) {
 const level=+ch
 assert(Number.isInteger(level)&&level>=0&&level<=2)
 const lamp=new Works(),end=capture(lamp)
 shoulder(lamp,theme,level)
 flood(lamp,theme,level)
 const parts=end()
 assert.deepEqual(separated(parts),[])
 check(lamp.g,parts,'lantern')
 for(let i=0;i<lamp.g.pos.length;i+=3){
   const [x,y,z]=lamp.g.pos.slice(i,i+3)
   assert(Math.abs(x)<=.52&&Math.abs(z)<=.47&&y>=-1.16&&y<=12.55 ||
     Math.abs(x)<=2.34&&Math.abs(z-1.74)<=1.51&&y>=11.21&&y<=12.75,'lamp beyond survey '+[x,y,z])
 }
 for(const fn of [bearing,upright]){
   const w=new Works(),finish=capture(w)
   fn(w,theme,level)
   check(w.g,finish(),fn.name)
 }
 const saddle=new Works(),doneSaddle=capture(saddle)
 crank(saddle,theme,level)
 bearing(saddle,theme,level)
 check(saddle.g,doneSaddle(),'cranked bearing')
 for(let i=0;i<saddle.g.pos.length;i+=3){
   const [x,y,z]=saddle.g.pos.slice(i,i+3)
   assert(Math.abs(x)<=3.59&&Math.abs(z)<=6.32&&y>=-14.52&&y<=-8.11 ||
     Math.abs(x)<=3.32&&Math.abs(z-eccentricity/2)<=3.65&&y>=-18.12&&y<=-11.25 ||
     Math.abs(x)<=3.12&&Math.abs(z-eccentricity)<=3.44&&y<=-15.69,'bearing beyond survey '+[x,y,z])
 }
 const seen=new Set()
 for(const ring of loops)for(const [i,{a}] of ring.spans.entries()){
   const q=a.opening
   if(!q||seen.has(q.hand))continue
   seen.add(q.hand)
   const base=new Works(),lane=new Works(),done=capture(lane),main=capture(base)
   deck(base,theme,level,q.hand)
   const extent=process.argv.includes('math')?2:18
   wearing(lane,theme,ring.spans.slice(i-extent,i+extent+1),[q.x,q.y,q.z],level)
   const way=city.motorways[q.road],inlet=way[q.station-1],outlet=way[q.station]
   const len=Math.hypot(inlet[0]-outlet[0],inlet[2]-outlet[2])
   const first={area:0,obstruction:0}
   for(const {start,finish,open} of paving(q,len,level===0)){
     if(!open)continue
     const piece=inspect(base.g,(x,y,z)=>[(x*(finish-start)/36+.5*(start+finish-1))*len*q.hand,y,z*q.hand])
     first.area+=piece.area
     first.obstruction+=piece.obstruction
   }
   const second=inspect(lane.g,(x,y,z)=>[q.tx*x+q.tz*z,y,q.tx*z-q.tz*x])
   check(lane.g,done(),'curve')
   check(base.g,main(),'artery')
   const area=first.area+second.area,blocks=first.obstruction+second.obstruction
   console.log(name,level,q.hand,'area delta',+(area-109.88*16).toFixed(8),'blocks',blocks)
   if(Math.abs(area-109.88*16)>.001||blocks)process.exitCode=1
 }
}
for(const ring of loops){
 const p=ring.joints[0],eye={x:p.x,y:p.y,z:p.z}
 const visible={visible:()=>true},traffic=[]
 const pieces=chunks.filter(q=>ring.marks.includes(q.spans[0].a))
 const schedule=pieces.flatMap(q=>q.spans)
 assert.equal(schedule.length,ring.spans.length)
 for(const [i,q] of schedule.entries()){
   const next=schedule[(i+1)%schedule.length]
   const dt=q.exit-q.entry
   const end=q.initial+q.acceleration*dt
   const bend=q.b.tangent-q.a.tangent
   const curvature=Math.abs(Math.atan2(Math.sin(bend),Math.cos(bend)))/q.a.length
   assert(dt>0&&Math.abs(q.a.length-.5*(q.initial+end)*dt)<1e-6)
   assert(Math.abs(next.initial-end)<1e-6&&end>14&&end<=28.121)
   assert(q.acceleration<1.371&&q.acceleration> -1.811)
   assert(curvature*Math.max(end,q.initial)**2<2.241)
 }
 // A particular wheel set must cross the closing splice exactly
 // once, in the right direction, without losing its travel or plate.
 const m=ring.marks[0]
 const origin={x:m.x+3.76*Math.sin(m.tangent),y:m.y,z:m.z-3.76*Math.cos(m.tangent)}
 let last
 for(const time of [-.002,0,.002]){
   const cars=[]
   circulate(pieces,visible,time,origin,cars)
   const match=cars.filter(({p})=>Math.hypot(p.x-origin.x,p.y-origin.y,p.z-origin.z)<.21)
   assert.equal(match.length,1)
   assert.equal(match[0].number,1)
   if(last!==undefined)assert(match[0].p.wheel>last&&match[0].p.wheel<last+.058)
   last=match[0].p.wheel
 }
 circulate(chunks,visible,173,eye,traffic)
 const same=[]
 circulate(chunks,visible,173,eye,same)
 assert.deepEqual(traffic,same)
 assert(traffic.length>10)
 let gap=Infinity
 for(const [i,car] of traffic.entries()){
   assert(Object.values(car.p).every(Number.isFinite))
   assert(Math.abs(car.p.grade)<.119)
   for(const prev of traffic.slice(0,i))gap=Math.min(gap,Math.hypot(car.p.x-prev.p.x,car.p.y-prev.p.y,car.p.z-prev.p.z))
 }
 console.log('passing',traffic.length,'gap',+gap.toFixed(3))
 assert(gap>3.6)
}
