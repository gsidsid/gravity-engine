// Hosted Node 24. An express change is only valid when both the
// platform and the next vehicle share the same stop in the same city.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { library } from '../terrace/load.mjs'
const {commuter}=await library('mobility/journey.ts')
const {ridePlanner}=await library('mobility/serviceRoute.ts')
const {localPads,threshold}=await library('harbours/localair/locations.ts')
const {duration,length}=await library('mobility/footsteps.ts')
const {location}=await library('mobility/interchanges.ts')
const {executivePad}=await library('transfers/executiveSurvey.ts')
const {address}=await library('../urban/chart.ts')
const {roofTaxi}=await library('mobility/roofTaxi.ts')
const gap=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
function verify(legs,origin,target){
 let at=origin
 for(const l of legs){
  assert.ok(gap(l.path[0],at)<1e-5,'open joint '+l.mode+' '+gap(l.path[0],at))
  if(l.geometry!=='reservation')assert.ok(Math.abs(length(l.path)-l.metres)<1e-4,l.mode)
  assert.ok(l.seconds>=0&&isFinite(l.seconds)&&l.metres>=0&&isFinite(l.metres))
  at=l.path.at(-1)
 }
 assert.ok(gap(target,at)<1e-5)
}
const percentile=(a,n)=>a.slice().sort((a,b)=>a-b)[Math.floor(n*(a.length-1))]
for(const file of process.argv.slice(2)){
 const plan=commuter(JSON.parse(readFileSync(file)).capital)
 const {city,rail}=plan,{stops,minutes,change}=rail
 const [x,z,y,,c,s,role]=city.gate,theme=['alpine','badlands','ice'][role],pads=localPads(theme)
 const port=stops[0].at,summary={theme,stops:stops.length,verifiedTimes:0,services:{},paths:{},jobs:0,detours:0}
 const examples={},lines=new Map(),n=new Set(),lengths=[],degrees=[],angles=[]
 function path(legs){
  for(const l of legs)summary.paths[l.mode]=(summary.paths[l.mode]??0)+1
 }
 const ride=ridePlanner(city,rail),slot=i=>new Map([[i,{cost:0,legs:[]}]])
 for(const [i,q]of stops.entries()){
  assert.ok(isFinite(minutes[i]))
  if(i)assert.ok(minutes[i]>minutes[change[i]])
  const neighbours=new Set(),routes=new Map()
  degrees.push(q.services.length)
  for(const r of q.services){
   assert.ok(!neighbours.has(r.to))
   neighbours.add(r.to)
   const row=stops[r.to],both=row.services.find(o=>o.to===i)
   assert.equal(both?.line,r.line)
   assert.equal(both?.mode,r.mode)
   assert.ok(q.region===row.region||r.line[0]==='R')
   const v=routes.get(r.line)??[]
   v.push(r.to)
   assert.ok(v.length<=2,'fork '+r.line+' through '+i+' '+v)
   routes.set(r.line,v)
   if(r.to<i){
    summary.services[r.mode]=(summary.services[r.mode]??0)+1
    if(r.mode==='branch')lengths.push(r.metres)
    const graph=lines.get(r.line)??new Map()
    for(const [a,b]of [[i,r.to],[r.to,i]]){
     const p=graph.get(a)??[]
     p.push(b);graph.set(a,p)
    }
    lines.set(r.line,graph)
   }
  }
  if(i===0||i%41!==0&&!q.services.some(r=>r.line.startsWith('R')))continue
  const legs=ride(slot(i),slot(0))
  assert.ok(legs)
  assert.ok(Math.abs(duration(legs)-minutes[i]*60)<1e-5,'fare mismatch '+i)
  summary.verifiedTimes++
  verify(legs,q.at,port)
  path(legs)
  const p1=legs.filter(l=>l.mode==='express'&&l.geometry==='structure')
  assert.equal(p1.length,1)
  assert.ok(p1[0].metres>=432-1e-4)
  if(legs.some(l=>l.mode==='regional'))examples.trunk??={from:i,to:0,legs}
 }
 for(const [name,graph]of lines){
  n.clear()
  const u=Array.from(graph.keys())[0],a=[u]
  while(a.length){
    const i=a.pop()
    if(n.has(i))continue
    n.add(i)
    const v=graph.get(i)
    a.push(...v)
    if(v.length===2){
      const p=stops[i].at,[b,c]=v.map(j=>stops[j].at)
      const d=Math.atan2(b[0]-p[0],b[2]-p[2])-Math.atan2(c[0]-p[0],c[2]-p[2])
      angles.push(Math.round(Math.acos(-Math.cos(d))*180/Math.PI))
    }
  }
  assert.equal(n.size,graph.size,name+' has disconnected signs')
 }
 summary.branches=[.1,.5,.9,1].map(p=>Math.round(percentile(lengths,p)))
 summary.turns=[.5,.9,.99,1].map(p=>percentile(angles,p))
 summary.degree=[.5,.9,.99,1].map(p=>percentile(degrees,p))
 summary.routes=lines.size
 for(const p of pads){
  if(p.occupied){assert.equal(plan.stand(p.id),undefined);continue}
  const point=[x+c*p.x+s*p.z,y+p.y,z-s*p.x+c*p.z]
  const trip=plan.stand(p.id)
  verify(trip,point,port)
  verify(plan.stand(p.id,true),port,point)
  const hall=trip.find(a=>a.mode==='walk')
  assert(hall.geometry==='structure')
  for(const [a,h,b]of hall.path){
   assert(Math.abs((a-x)*c-(b-z)*s-p.x)<1e-4)
   assert(Math.abs(h-y-p.y-.09)<1e-4)
   const v=(a-x)*s+(b-z)*c
   assert.ok(v>=threshold[theme]-42.5&&v<=p.z-22.99)
  }
 }
 for(const bad of ['XX','',null,pads[0].id+'1'])assert.equal(plan.stand(bad),undefined)
 for(const w of city.wards)for(let i=w[8];i<w[8]+w[9];i++){
  if(!executivePad(address(city,i)[5]))continue
  const q=plan.charter(i),eligible=roofTaxi(city,i)
  if(!eligible){assert.equal(q,undefined);continue}
  const door=plan.door(i)
  assert.ok(door&&q&&q.taxi.pad===eligible.pad&&q.reserved)
  verify(q.legs,location(door.block.w,...door.at.point),port)
  assert.ok(q.legs.filter(l=>l.mode==='liftcraft').length===1)
  assert.ok(!pads.find(p=>p.occupied&&p.id===q.taxi.pad))
  if(q.taxi.path.length>9){summary.detours++;examples.detour??=q}
  examples.charter??=q
  summary.jobs++
 }
 assert.ok(summary.jobs>0)
 console.log(JSON.stringify(summary))
 if(process.env.SAVE==='1')writeFileSync(file.split('/').at(-1).replace('.json','-exchange.json'),JSON.stringify({summary,examples}))
}
