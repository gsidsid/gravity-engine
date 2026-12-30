// Hosted. Test zero to full lock on both hands and every possible
// wheel phase. The lower bearing, which must contact, is excluded.
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
const {namiWheels}=await library('mobility/workshop/namiWheels.ts')
const {vehicle}=await library('../urban/fleet/schedule.ts')
const {steerLock}=await library('../motorpool/chassis.ts')
const {min,max,hypot,abs,cos,sin}=Math

// Radial projection (x,r) gives the exact locus under arbitrary spin.
// Use closed bounding boxes around each curved projection and refine
// near retained metal. The inner radius may lie inside a triangle.
function project(tri){
  const x=tri.map(p=>p[0])
  let lo=Infinity,hi=0,positive=0,negative=0
  for(const [i,[,y,z]] of tri.entries()){
    const [,b,c]=tri[(i+1)%3],dy=b-y,dz=c-z
    const t=min(1,max(0,-(y*dy+z*dz)/max(1e-24,dy*dy+dz*dz)))
    lo=min(lo,hypot(y+dy*t,z+dz*t))
    hi=max(hi,hypot(y,z))
    const d=y*c-z*b
    if(d>0)positive++
    if(d<0)negative++
  }
  return {tri,x0:min(...x),x1:max(...x),r0:positive===3||negative===3?0:lo,r1:hi}
}
function tree(parts){
  if(parts.length===1)return parts[0]
  const hull={x0:Infinity,x1:-Infinity,r0:Infinity,r1:0}
  for(const p of parts){
    hull.x0=min(hull.x0,p.x0);hull.x1=max(hull.x1,p.x1)
    hull.r0=min(hull.r0,p.r0);hull.r1=max(hull.r1,p.r1)
  }
  const centre=hull.x1-hull.x0>hull.r1-hull.r0?p=>p.x0+p.x1:p=>p.r0+p.r1
  parts.sort((a,b)=>centre(a)-centre(b))
  const cut=Math.floor(parts.length/2)
  hull.parts=[tree(parts.slice(0,cut)),tree(parts.slice(cut))]
  return hull
}
function bisect({tri}){
  const edge=tri.map((v,i)=>{
    const a=tri[(i+1)%3]
    return (v[0]-a[0])**2+(v[1]-a[1])**2+(v[2]-a[2])**2
  })
  const i=edge.indexOf(max(...edge))
  const a=tri[i],b=tri[(i+1)%3],c=tri[(i+2)%3]
  const mid=a.map((v,j)=>(v+b[j])*.5)
  return [project([a,mid,c]),project([mid,b,c])]
}
const gap=.0015,intervals=32
const span=p=>p.x1-p.x0+p.r1-p.r0
function touching(fixed,moving,margin,n=0){
  const dx=max(0,moving.x0-fixed.x1,fixed.x0-moving.x1)
  const dr=max(0,moving.r0-fixed.r1,fixed.r0-moving.r1)
  if(dx*dx+dr*dr>margin*margin)return
  if(n>=32)return {fixed:fixed.tri,moving:moving.tri,margin}
  if(moving.parts){
    for(const b of moving.parts){
      const hit=touching(fixed,b,margin,n)
      if(hit)return hit
    }
    return
  }
  const m=span(moving)>span(fixed)
  for(const p of bisect(m?moving:fixed)){
    const hit=m?touching(fixed,p,margin,n+1):touching(p,moving,margin,n+1)
    if(hit)return hit
  }
}
function upper(tri){
  // Clip away only the intentional axle / carrier engagement.
  const poly=[]
  for(let i=0;i<3;i++){
    const a=tri[i],b=tri[(i+1)%3],u=a[1]-.105,v=b[1]-.105
    if(u>=0)poly.push(a)
    if(u*v<0)poly.push(a.map((x,k)=>x+(b[k]-x)*u/(u-v)))
  }
  return poly.slice(2).map((p,i)=>[poly[0],poly[i+1],p])
}
let failures=0
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(','))for(const d of [1,2]){
  const kit=new Works(),body=vehicle(kit,theme,4,d)
  namiWheels(body)
  const {idx,pos}=kit.g
  let pairs=0,tests=0,arcs=0
  for(const s of [-1,1])for(const z of body.axles){
    const group=kit.uniforms.filter(([i,,a])=>s*pos[3*i]>0&&abs(a+32+z)<1e-7)
    assert.equal(group.length,1)
    const [[first,end]]=group
    const moving=[],fixed=[]
    for(let j=0;j<idx.length;j+=3){
      const i=idx[j]
      if(s*pos[3*i]<=0||z*pos[3*i+2]<=0)continue
      const tri=idx.slice(j,j+3).map(k=>[s*pos[3*k]-body.track,pos[3*k+1]-body.r,pos[3*k+2]-z])
      if(i<first||i>=end)fixed.push(...upper(tri))
      else{
        const p=project(tri)
        if(p.r1>=.095&&p.r0<=.24)moving.push(p)
      }
    }
    assert(moving.length>130&&fixed.length>20)
    const assembly=tree(moving)
    pairs++
    let failed=false
    for(let i=0;i<=intervals&&!failed;i++){
      const angle=steerLock*(2*i/intervals-1)
      const c=cos(angle),w=sin(angle)
      arcs++
      for(const t of fixed){
        // Inverse swivel of the static jaw. Between samples every
        // point travels at most the chord at the largest vertex
        // radius. The (x,r) projection cannot enlarge that distance.
        const delta=2*sin(.5*steerLock/intervals)*max(...t.map(([x,,z])=>hypot(x,z)))
        const seen=project(t.map(([x,y,z])=>[c*x-w*z,y,w*x+c*z]))
        assert(seen.r1<=.23&&delta<.005)
        const hit=touching(seen,assembly,gap+delta)
        tests++
        if(hit){
          failures++;failed=true
          console.log('unresolved running clearance',JSON.stringify({theme,d,s,z,angle,...hit}))
          break
        }
      }
    }
  }
  console.log(theme,d,{gapMM:1000*gap,pairs,arcs,tests,failures})
}
if(failures)process.exitCode=1
