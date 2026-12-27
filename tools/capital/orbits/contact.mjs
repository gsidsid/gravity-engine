// Compare the three most twisted bends of each belt against the actual
// emitted pavement triangles. No use of the production plane equations.
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
import {city,name} from './map.mjs'
const {orbits}=await library('orbits/survey.ts')
const {wearing}=await library('orbits/steel.ts')
const {sections,circulate}=await library('orbits/traffic.ts')
const theme={spaceport:'alpine',snowport:'ice',dustport:'badlands'}[name]
const {loops}=orbits(city)
assert.equal(loops.length,2)
const weight=q=>Math.abs(Math.sin(q.a.tangent-q.b.tangent)*(q.a.y-q.b.y)/q.a.length)
let vehicles=0,paint=0,largest=0
for(const loop of loops){
 const chunks=sections([loop])
 const queue=chunks.flatMap(k=>k.spans).filter(p=>!p.a.opening).sort((p,q)=>weight(q)-weight(p))
 for(const item of queue.slice(0,3)){
   const {a,b,entry,exit}=item
   const w=new Works()
   wearing(w,theme,[item],[a.x,a.y,a.z],2)
   const g=w.g
   const vertex=i=>g.pos.slice(i*3,i*3+3)
   const surface=[0,3].map(i=>g.idx.slice(i,i+3).map(vertex))
   function pavement(x,z){
     for(const [A,B,C] of surface){
       const dx=x-A[0],dz=z-A[2],u=B[0]-A[0],v=B[2]-A[2],r=C[0]-A[0],s=C[2]-A[2]
       const a=(dx*s-dz*r)/(u*s-v*r),b=(dz*u-dx*v)/(u*s-v*r)
       if(Math.min(a,b,1-a-b)<-1e-7)continue
       return A[1]+a*(B[1]-A[1])+b*(C[1]-A[1])
     }
     throw Error('no asphalt under '+[x,z])
   }
   for(let j=6;j<g.idx.length;j+=3){
     const i=g.idx[j]*4
     const color=g.shades.slice(i,i+3).reduce((a,p)=>a*256+Math.round(p*255),0)
     const lift=color===0x34393c?.006:color===0xe2dcca||color===0xcc9e35?.012:0
     if(!lift)continue
     const tri=g.idx.slice(j,j+3).map(vertex)
     const [x,y,z]=tri.reduce((a,p)=>a.map((s,h)=>s+p[h]/3),[0,0,0])
     const miss=Math.abs(y-lift-pavement(x,z))
     assert(miss<.00001,'paint drift '+miss)
     largest=Math.max(largest,miss);paint++
   }
   for(const lane of chunks[0].lanes)for(const t of [.08,.27,.46,.68,.91]){
     const seconds=entry+(exit-entry)*t
     const time=(seconds*28.12-67*lane.index)/lane.speed
     const list=[]
     circulate(chunks,{visible:()=>true},time,a,list)
     const dt=seconds-entry
     const f=dt*(item.initial+.5*item.acceleration*dt)/a.length
     const x=a.x+f*(b.x-a.x)-lane.offset*((1-f)*Math.sin(a.tangent)+f*Math.sin(b.tangent))
     const z=a.z+f*(b.z-a.z)+lane.offset*((1-f)*Math.cos(a.tangent)+f*Math.cos(b.tangent))
     const car=list.find(({p})=>Math.hypot(p.x-x,p.z-z)<.00001)
     assert(car,'missing assigned car')
     const miss=Math.abs(car.p.y-a.y-.014-pavement(x-a.x,z-a.z))
     assert(miss<.00001,'tyre drift '+miss)
     largest=Math.max(largest,miss);vehicles++
   }
 }
}
assert(paint>100&&vehicles===90)
console.log(name,'paint triangles',paint,'traffic',vehicles,'worst error mm',largest*1000)
