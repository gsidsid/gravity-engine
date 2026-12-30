// Hosted only. node tools/capital/dispatch/intakeBlade.mjs
// Enclose every active vane in a continuous annulus over a full turn.
// No time sampling. Intersect all neighbouring triangles with the rotor
// slab and find the exact in-plane radial extent, including edge minima.
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
const {yard}=await library('garages/yard.ts')
const {intake}=await library('garages/intake.ts')
const {rampX,rampHalf}=await library('garages/plan.ts')
const {sub,cross}=await library('../vessel/geometry.ts')
function clip(p,z,s){
 const out=[]
 for(let i=0;i<p.length;i++){
   const a=p[i],b=p[(i+1)%p.length]
   const lo=s*(a[2]-z),hi=s*(b[2]-z)
   if(lo>=0)out.push(a)
   if((lo>=0)!==(hi>=0))out.push(a.map((x,k)=>x+(b[k]-x)*lo/(lo-hi)))
 }
 return out
}
function radii(p){
 if(!p.length)return [Infinity,0]
 let lo=Infinity,hi=0,sum=0,positive=false,negative=false
 for(let i=0;i<p.length;i++){
   const a=p[i],b=p[(i+1)%p.length]
   hi=Math.max(hi,Math.hypot(a[0],a[1]))
   const dx=b[0]-a[0],dy=b[1]-a[1]
   const p0=Math.max(0,Math.min(1,-(a[0]*dx+a[1]*dy)/(dx*dx+dy*dy||1)))
   lo=Math.min(lo,Math.hypot(a[0]+p0*dx,a[1]+p0*dy))
   const det=a[0]*b[1]-a[1]*b[0]
   if(det>1.e-12)positive=true
   if(det< -1.e-12)negative=true
   sum+=det
 }
 return [Math.abs(sum)>1.e-11&&(!positive||!negative)?0:lo,hi]
}
let faces=0,entries=0
const problems=new Set()
for(const level of [1,2])for(const family of [99,100,101]){
 const w=new Works(),end=capture(w),b=yard(w,'alpine',family,level)
 const edge=rampX-rampHalf,a=-b.u+.584,d=edge-.396,n=family-98
 const step=(d-a-.914)/n,q=(d+a)*.5+step*(n-1)*.5
 const origin=[q-(step-1.417)*.5+1.008,1.764,b.v]
 intake(b,edge)
 const parts=end(),{pos,idx}=w.g
 const local=i=>sub(pos.slice(i*3,i*3+3),origin)
 const radius=p=>Math.hypot(p[0],p[1])
 const blades=new Set(parts.filter(p=>p.method==='loft'&&p.high[2]<b.v-.56&&p.low[2]>b.v-.8&&
    Math.hypot(...sub(p.high,origin).slice(0,2))<1))
 assert.equal(blades.size,7,[family,level,'blades'].join('/'))
 let bottom=Infinity,top=-Infinity,outside=0,bore=Infinity,rear=Infinity,fore=Infinity
 for(const part of blades){
   let root=Infinity
   for(let i=part.start;i<part.end;i++){
     const p=local(i)
     bottom=Math.min(bottom,p[2]);top=Math.max(top,p[2])
     outside=Math.max(outside,radius(p));root=Math.min(root,radius(p))
   }
   assert(root<.155,'unseated blade')
 }
 assert(outside>.656&&outside<.68&&top-bottom>.129,'full vane')
 let current=0
 for(let j=0;j<idx.length;j+=3){
   const i=idx[j]
   while(current<parts.length-1&&parts[current].end<=i)current++
   const part=parts[current]
   if(blades.has(part))continue
   const p=[i,idx[j+1],idx[j+2]].map(local)
   const area=Math.hypot(...cross(sub(p[1],p[0]),sub(p[2],p[0])))
   assert(area>1.e-11)
   const [l,h]=radii(p)
   if(h<.204)continue // fixed central bearing reaches the 202 mm drum
   const zs=p.map(q=>q[2]),z0=Math.min(...zs),z1=Math.max(...zs)
   if(l<outside){
     if(z1<=bottom)rear=Math.min(rear,bottom-z1)
     if(z0>=top)fore=Math.min(fore,z0-top)
   }
   const slab=clip(clip(p,bottom-.008,1),top+.008,-1)
   if(!slab.length)continue
   const [low,high]=radii(slab)
   if(high<=.204)continue
   faces++
   bore=Math.min(bore,low-outside)
   if(low<outside+.008)problems.add([family,level,part.method,current,low.toFixed(5)].join('/'))
 }
 console.log({family,level,bottom,top,outside,bore,rear,fore})
 assert(Number.isFinite(rear+fore+bore))
 entries++
}
console.log({entries,faces,issues:problems.size},[...problems].slice(0,20))
assert(entries===6&&faces>100&&!problems.size)
