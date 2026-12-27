// CI worker: node tools/capital/tenants/terminals.mjs
// Inspect the new structures without attributing pre-existing track or
// throat contacts to the hall. Then verify the complete live mounting.
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {wing}=await library('../urban/admiralty/wing.ts')
const {sill}=await library('tenants/terminals/sill.ts')
const {pressure}=await library('tenants/terminals/pressure.ts')
const {conservatory}=await library('tenants/terminals/conservatory.ts')
const {smelter}=await library('tenants/terminals/smelter.ts')
const {commandYard}=await library('fabric/command.ts')
const {cross,sub,dot}=await library('../vessel/geometry.ts')
const {default:foundations}=await library('../urban/admiralty/foundations.json')
const [climates='ice,badlands,alpine',levels='012',hands='EW']=process.argv.slice(2)
const point=(p,i)=>p.slice(3*i,3*i+3)
const fmt=p=>p.map(x=>+x.toFixed(4)).join('/')
// Most-forward physical hit on an orthographic +Z inspection line.
// This catches a filled-in aperture even when all outer bounds still fit.
function forward(p,idx,x,y){
  let z=-Infinity
  for(let j=0;j<idx.length;j+=3){
    const i=3*idx[j],b=3*idx[j+1],c=3*idx[j+2]
    const u=p[b]-p[i],v=p[b+1]-p[i+1],a=p[c]-p[i],e=p[c+1]-p[i+1]
    const s=x-p[i],t=y-p[i+1],det=u*e-v*a
    if(Math.abs(det)<1e-8)continue
    const q=(s*e-t*a)/det,r=(u*t-v*s)/det
    if(q>=0&&r>=0&&q+r<=1)z=Math.max(z,p[i+2]*(1-q-r)+p[b+2]*q+p[c+2]*r)
  }
  return +z.toFixed(4)
}
let draws=0,issues=0
for(const theme of climates.split(','))for(const side of hands)for(const level of levels){
  const east=side==='E',lod=Number(level)
  if(!east&&theme==='alpine')continue
  const [, , u,v, ,h]=foundations[theme].wings.find(row=>(row[0]>0)===east)
  const w=new Works(),g=w.g,yard=commandYard(w,theme,lod)
  const stop=capture(yard.g)
  let base=0
  if(theme==='alpine')conservatory(yard)
  else {
    const d=sill(yard,east)
    base=g.idx.length/3
    if(theme==='ice')pressure(d,east);else smelter(d,east)
  }
  const parts=stop(),p=g.pos,n=g.norm,idx=g.idx
  const fail=(...args)=>{issues++;console.log(theme,side,lod,...args)}
  const tri=idx.length/3
  const bad=[]
  for(let j=0;j<idx.length;j+=3){
    const ids=idx.slice(j,j+3),[a,b,c]=ids.map(i=>point(p,i))
    const normal=cross(sub(b,a),sub(c,a))
    if(Math.hypot(...normal)<1e-9||ids.reduce((m,i)=>m+dot(normal,point(n,i)),0)>=0){
      bad.push([fmt(a),fmt(b),fmt(c)])
    }
  }
  if(bad.length)fail('winding',bad.length,bad.slice(0,6))
  if(!east){
    // Existing crane crosshead terminates at 79 - 5.931 m. Measure the
    // closest new hall part independent of its possible overlap in X.
    const reach=parts.reduce((v,e)=>Math.max(v,e.high[2]),-Infinity)
    const gap=+(79-5.931-reach).toFixed(3)
    if(gap<=0)fail('crane intrusion',gap)
    console.log(theme,side,lod,'crane clearance',gap)
  }
  if(theme==='ice'){
    const active=(w.heated??[]).reduce((sum,[a,b])=>sum+b-a,0)
    if(!active)fail('no heated floor')
    if(east){
      const rays=[[140.5,56],[140.5,90.615],[-160,55.12],[-160,73.29]]
        .map(([x,y])=>forward(p,idx,x,y))
      if(!rays.every(Number.isFinite)||rays[0]>-23||rays[1]<44||rays[2]>30||rays[3]<73)
        fail('throat relief',rays)
      // The payload exclusion box stops ahead of the rear window wall.
      const hits=parts.filter(({low,high})=>low[0]<170&&high[0]>111&&low[1]<71
        &&high[1]>42&&low[2]<116&&high[2]>-24)
      if(hits.length)fail('obstructed transfer',hits.length,hits.slice(0,3).map(p=>[fmt(p.low),fmt(p.high)]))
      console.log(theme,side,lod,'throat depths',rays,'heated vertices',active)
    }
  }
  const fights=skins(g,parts)
  if(fights.length)fail('coincident',fights.length,fights.slice(0,18))
  const groups=islands(g,parts)
  if(groups.length)fail('loose',groups.length,groups.slice(0,18).map(G=>{
    const l=[0,1,2].map(k=>Math.min(...G.map(a=>a.low[k])))
    const t=[0,1,2].map(k=>Math.max(...G.map(a=>a.high[k])))
    return [G.length,fmt(l),fmt(t)]
  }))
  const test=new Works()
  wing(test,theme,east?1:-1,lod)
  const m=test.g
  assert(m.pos.length>p.length)
  const peak=[0,0,0]
  let outside=0,feet=0,wear=0
  const {finish,uv}=m.content()
  for(let i=0;i<m.pos.length;i+=3){
    const j=i/3,[x,y,z]=point(m.pos,j)
    if(![x,y,z,...point(m.norm,j),uv[j*2],uv[j*2+1],finish[j*2+1]].every(Number.isFinite)
     ||Math.abs(Math.hypot(...point(m.norm,j))-1)>1e-6)fail('invalid',i)
    if(Math.abs(y)<.0001)feet++
    if(Math.abs(x)>u+.0001||y<-.0001||y>h+.0001||Math.abs(z)>v+.0001)outside++
    for(let k=0;k<3;k++)peak[k]=Math.max(peak[k],Math.abs(m.pos[i+k]))
    if(uv[j*2+1]>=4&&uv[j*2+1]<7)wear++
  }
  if(outside||!wear||!feet)fail('limits',outside,wear,feet,fmt(peak))
  console.log(theme,side,lod,'sill/structure/live',base,tri-base,m.idx.length/3,'bounds',fmt(peak),
    'deck vertices',feet,'material vertices',wear,'contacts',parts.length)
  draws++
}
console.log({draws,issues})
if(!draws||issues)process.exitCode=1
