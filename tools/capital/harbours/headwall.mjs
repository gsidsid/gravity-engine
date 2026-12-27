// Node 24. Both mirrored end bearings are submitted at every range.
// The shaft lining and guide-lane prototype are measured separately.
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
import assert from 'node:assert/strict'

import {readFileSync} from 'node:fs'
import {root} from '../terrace/load.mjs'
const {site_plan,initSync}=await import(new URL('../pkg/gravity.js',root))
const {worldFor,siteFor}=await library('../simulation/worlds.ts')
initSync({module:readFileSync(new URL('../pkg/gravity_bg.wasm',root))})

const {headwall}=await library('harbours/headwall.ts')
const {caisson}=await library('../berths/caisson.ts')
const {carriage,track}=await library('../berths/carriage.ts')
const {finishes}=await library('../berths/markings.ts')
const {default:plan}=await library('../berths/airfields.json')

for(const site of ['badlands','ice']){
  const c=plan[site].capital,p=finishes[site]
  const w=new Works(),g=w.g,done=capture(w)
  headwall(w,c)
  const parts=done(),hits=skins(g,parts)
  const low=[Infinity,Infinity,Infinity],high=low.map(()=>-Infinity)
  let winding=0,regulation=0,sweep=0,bad=0,projection=0
  const {pos,norm,idx,uv}=g
  const name=t=>t.method+' '+t.low.map((v,k)=>((v+t.high[k])/2).toFixed(3)).join(',')
  const contacts=islands({pos:pos.map((v,i)=>i%3===1?v+c.depth+2:v),idx},
    parts.map(q=>({...q,low:q.low.map((v,k)=>k===1?v+c.depth+2:v),high:q.high.map((v,k)=>k===1?v+c.depth+2:v)})))
  const loose=contacts.map(v=>[v.length,name(v[0])])
  // Take the actual outermost extremity and lowest elevation of
  // each moving leaf including its near casing at full extension.
  let nose=0,soffit=Infinity,clearance=Infinity,leafPeak=-Infinity
  for(let i=0;i<c.leaves;i++)for(const near of [false,true]){
    const a=new Works()
    carriage(a,c,p,i,near)
    const b=a.g.pos
    for(let j=0;j<b.length;j+=3){
      nose=Math.max(nose,Math.abs(b[j+2])-c.v)
      soffit=Math.min(soffit,track(c,i)+b[j+1])
      leafPeak=Math.max(leafPeak,track(c,i)+b[j+1])
    }
  }
  const point=i=>pos.slice(i*3,i*3+3)
  for(let j=0;j<pos.length/3;j++){
    const q=point(j),[x,y,z]=q
    q.forEach((v,k)=>{low[k]=Math.min(low[k],v);high[k]=Math.max(high[k],v)})
    if(Math.abs(x)>c.wing||y>c.roof+17||z<0||z>c.end-c.v||y< -c.depth-2.001)regulation++
    if(!q.every(Number.isFinite)||!Number.isFinite(uv[j*2])||!Number.isFinite(uv[j*2+1])||
      !(Math.abs(Math.hypot(...norm.slice(3*j,3*j+3))-1)<.00001))bad++
  }
  const sockets=[-1,1].map(s=>[s*(c.u+38),56])
  const seats=[false,false]
  let op=0
  const conflicts=new Set()
  for(let i=0;i<idx.length;i+=3){
    while(idx[i]>=parts[op].end)op++
    const t=idx.slice(i,i+3),[a,b,d]=t.map(point)
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],ex=d[0]-a[0],ey=d[1]-a[1],ez=d[2]-a[2]
    const h=dz*ey-dy*ez,k=dx*ez-dz*ex,l=dy*ex-dx*ey,area=Math.hypot(h,k,l)
    if(!(area>1e-8)||t.some(j=>(norm[3*j]*h+norm[3*j+1]*k+norm[3*j+2]*l)/area<.805)){
      winding++;conflicts.add('winding '+name(parts[op]))
    }
    if(Math.max(a[1],b[1],d[1])>=soffit){
      const gap=Math.min(a[2],b[2],d[2])-nose
      clearance=Math.min(clearance,gap)
      if(gap<=0){sweep++;conflicts.add('leaf '+name(parts[op]))}
    }
    for(const [j,[x,z]] of sockets.entries()){
      const left=Math.min(a[0],b[0],d[0]),right=Math.max(a[0],b[0],d[0])
      const back=Math.min(a[2],b[2],d[2]),front=Math.max(a[2],b[2],d[2])
      if(x-2.2>right||x+2.2<left||z-2.2>front||z+2.2<back)continue
      if(Math.max(a[1],b[1],d[1])>c.roof+15.0001)projection++
      if(k<=0||[a,b,d].some(p=>Math.abs(p[1]-c.roof-15)>.0001))continue
      const inside=(u,v)=>(v[0]-u[0])*(z-u[2])-(v[2]-u[2])*(x-u[0])>=-.00001
      if(inside(a,b)&&inside(b,d)&&inside(d,a))seats[j]=true
    }
  }
  const poses=[],dock=new Works(),end=capture(dock)
  caisson({order(name,draw,...placements){if(name==='end bearings'){draw(dock);poses.push(...placements)}},detail(){}},'',c,p)
  assert.deepEqual(poses,[[c.x,0,c.z+c.v],[c.x,0,c.z-c.v,2]])
  assert.ok(dock.g.idx.length>idx.length,'missing shaft detail')
  assert.deepEqual(dock.g.pos.slice(0,pos.length),pos,'headwall should be first in crosshead')
  const built=end().map(t=>({...t,method:(3*t.start<pos.length?'wall.':'lining.')+t.method}))
  const joins=skins(dock.g,built).filter(s=>s.includes('wall.')&&s.includes('lining.'))
  const rail=built.filter(t=>t.method.startsWith('lining.')).reduce((a,b)=>a.high[1]>b.high[1]?a:b)
  // Independent of the Rust construction recipe. Verify every axle face
  // against the returned static blocks on both ends in the real flight plan.
  const mission=site==='ice'?'snowport':'dustport'
  const {central}=JSON.parse(site_plan(JSON.stringify(worldFor({mission,...siteFor(mission)}))))
  const bearing=central.filter(([x,z,u,v])=>Math.abs(x-c.x)<=u+c.wing&&Math.abs(z-c.z)<=v+c.end)
  for(const [x,z,u,v] of bearing){
    assert.ok(Math.abs(x-c.x)>=c.u+u||Math.abs(z-c.z)>=c.v+v,'shaft obstructed '+[x,z,u,v])
  }
  for(const s of [-1,1]){
    for(const t of built.filter(t=>t.high[1]>c.roof+17)){
      for(let k=t.start;k<t.end;k++){
        const x=c.x+dock.g.pos[k*3]*s,h=dock.g.pos[k*3+1],z=c.z+s*(c.v+dock.g.pos[k*3+2])
        const hit=bearing.some(([a,b,u,v,H])=>Math.abs(x-a)<=u+.0001&&Math.abs(z-b)<=v+.0001&&h<=H+.0001)
        assert.ok(hit,'uncapped guide '+[x,z,h])
      }
    }
  }
  console.log(site,'measured high guides accounted for, inside lane open')
  const metres=n=>n.toFixed(3)
  console.log(site,'guide top',metres(rail.high[1]),'roof +',metres(rail.high[1]-c.roof),
    'end allowance',metres(c.roof+17),'guide half-width',metres(rail.high[0]),
    'z from shaft',metres(rail.low[2]),'..',metres(rail.high[2]),'moving roof peak',metres(leafPeak))
  const lean=w.faces.filter(f=>Math.abs(f.normal[1])>.001).length
  assert.equal(w.faces.length,4,'inspection and receiving sill count')
  console.log(site,{triangles:idx.length/3,parts:parts.length,low,high,nose,soffit,clearance,seats,
    winding,sweep,projection,regulation,bad,lean,overlap:hits.length,joins:joins.length,loose:loose.length,poses})
  if(conflicts.size)console.log([...conflicts].slice(0,32))
  if(hits.length)console.log(hits.slice(0,48))
  if(joins.length)console.log(joins.slice(0,48))
  if(loose.length)console.log(loose.slice(0,48))
  if(winding+sweep+projection+regulation+bad+lean+hits.length+loose.length+joins.length||!seats.every(Boolean))process.exitCode=1
}
