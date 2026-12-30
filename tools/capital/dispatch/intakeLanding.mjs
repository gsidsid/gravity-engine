// Node 24 hosted. Continuously clip the actual triangular wall geometry
// against a 650 x 2100 mm service prism. Also ray-check floor/guard support
// along each deck and the operating heads at each cyclone, on both LODs.
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
const {yard}=await library('garages/yard.ts')
const {intake}=await library('garages/intake.ts')
const {rampX,rampHalf}=await library('garages/plan.ts')
const issues=new Map()
const count={decks:0,faces:0,clips:0,treads:0,rails:0,covers:0}
const add=(key,p)=>{if(!issues.has(key))issues.set(key,p)}
const eps=1e-7
function clip(poly,axis,v,dir){
 const out=[]
 for(let j=0;j<poly.length;j++){
   const a=poly[j],b=poly[(j+1)%poly.length],u=(a[axis]-v)*dir,w=(b[axis]-v)*dir
   if(u>=0)out.push(a)
   if((u>=0)!==(w>=0))out.push(a.map((p,i)=>p+(b[i]-p)*u/(u-w)))
 }
 return out
}
// Orthogonal projections keep every return, including backfacing and
// obscured surfaces. Rays running in XZ see elevation; XY sees setback.
function rays(faces,lateral){
 const d=3-lateral,segments=[]
 for(const {tri:[a,b,c]} of faces){
   const x=a[0],y=a[lateral],u=b[0]-x,v=b[lateral]-y,m=c[0]-x,n=c[lateral]-y,k=u*n-v*m
   if(Math.abs(k)<1e-10)continue
   const low=Math.min(x,b[0],c[0]),high=Math.max(x,b[0],c[0])
   segments.push({x,y,u,v,m,n,k,low,high,d:a[d],s:b[d]-a[d],t:c[d]-a[d]})
 }
 return (x,y)=>{
   const out=[]
   for(const p of segments){
     if(x<p.low-eps||x>p.high+eps)continue
     const a=x-p.x,b=y-p.y,f=(a*p.n-b*p.m)/p.k,g=(b*p.u-a*p.v)/p.k
     if(f>=-eps&&g>=-eps&&f+g<=1+eps)out.push(p.d+f*p.s+g*p.t)
   }
   return out
 }
}
for(const family of [99,100,101])for(const level of [1,2]){
 const edge=rampX-rampHalf
 const work=new Works(),b=yard(work,'badlands',family,level)
 intake(b,edge)
 const tag=family+'/'+level
 const a=-b.u+.584,end=edge-.396,n=family===99?1:family===100?2:4,step=(end-a-3.769)/n
 const l=a+.278+.202,r=end-3.291-.316
 const low=3.279,high=low+2.1,inboard=.876,outboard=.226
 assert(r-l>=4&&inboard-outboard>=.65-eps)
 count.decks++
 const {idx,pos}=work.g
 const point=j=>[pos[3*j],pos[3*j+1],b.v-pos[3*j+2]]
 const faces=[],floor=[]
 let front=0,back=Infinity
 for(let j=0;j<idx.length;j+=3){
   const tri=[point(idx[j]),point(idx[j+1]),point(idx[j+2])]
   count.faces++
   if(tri.every(p=>p[0]<l-eps)||tri.every(p=>p[0]>r+eps)||
      tri.every(p=>p[1]<low-eps)||tri.every(p=>p[1]>high+eps))continue
   const row={tri,j}
   faces.push(row)
   if(tri.every(p=>Math.abs(p[1]-low)<eps))floor.push(row)
   // In X and Y only, find the nearest point to each side and prove
   // the entire prism. A thin face crossing the route cannot slip
   // between samples, even with all three of its vertices outside.
   let p=clip(clip(tri,0,l,1),0,r,-1)
   p=clip(clip(p,1,low+eps,1),1,high,-1)
   if(!p.length)continue
   count.clips++
   const d=p.map(v=>v[2]),i=Math.min(...d),k=Math.max(...d)
   if(k<=outboard)front=Math.max(front,k)
   else if(i>=inboard)back=Math.min(back,i)
   else add(tag+' obstruction',{j,i,k,p})
 }
 const down=rays(floor,2),wall=rays(faces,1)
 let samples=Math.ceil((r-l)/.041)
 for(let j=0;j<=samples;j++){
   const x=l+(r-l)*j/samples
   for(let k=0;k<=19;k++){
     const d=outboard+(inboard-outboard)*k/19
     if(!down(x,d).some(y=>Math.abs(y-low)<eps))add(tag+' floor',{x,d})
     count.treads++
   }
   for(const y of [3.36,3.829,4.36]){
     const depth=wall(x,y)
     if(!depth.some(d=>d>.08&&d<outboard))add(tag+' street edge',{x,y,depth})
     if(!depth.some(d=>d>inboard&&d<1.056))add(tag+' rear edge',{x,y,depth})
     count.rails+=2
   }
 }
 // A hand can reach the captive latch or knock-off grip from the side
 // of the strip. Probe the outside of the hardware rather than tank centre.
 for(let j=0;j<n;j++){
   const hatch=j%2===1||family===99
   const y=hatch?j===1?4.978:4.913:4.649
   const x=a+step*(j+.5)+(hatch?.8660254*(level===2?.865:.757):-.8660254*.8)
   const depth=wall(x,y).filter(v=>v>=inboard)
   const reach=Math.min(...depth)-.79
   if(!(reach>.18&&reach<.51&&y-low<1.74))add(tag+' operating reach',{x,y,depth,reach})
   count.covers++
 }
 if(!(back-front>=.65&&back<1.01&&front>.16))add(tag+' edge separation',{front,back})
 console.log({tag,run:r-l,front,back,minimum:back-front,tread:floor.length,covered:samples+1})
}
console.log(count,[...issues])
assert.equal(count.decks,6)
assert.equal(count.covers,14)
assert.equal(issues.size,0)
