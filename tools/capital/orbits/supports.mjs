// One immutable cached capital and the measured stations only.
import assert from 'node:assert/strict'
import {library} from '../terrace/load.mjs'
import {city,name} from './map.mjs'
const {orbits,eccentricity}=await library('orbits/survey.ts')
const {stemAxes}=await library('orbits/seats.ts')
const {address}=await library('../urban/chart.ts')
const plan=orbits(city)
assert.equal(plan.loops.length,2)
for(const [i,q] of plan.loops.entries()){
 let margin=Infinity,air=Infinity,clear=Infinity,aligned=0
 const details=[]
 const steel=q.spans.filter(p=>p.web)
 const gaps=q.posts.map((p,j)=>{
   const next=q.posts[j+1]?.station??q.posts[0].station+q.length
   const gap=next-p.station
   if(gap>565){
     assert(p.web&&q.posts[(j+1)%q.posts.length].web)
     for(const span of q.spans){
       const station=span.a.station
       const begin=station+(station+span.a.length<=p.station?q.length:0)
       if(begin<next&&begin+span.a.length>p.station)assert(span.web)
     }
   }
   if(gap>615)details.push([Math.round(gap),Math.round(p.station),Math.round(p.x),Math.round(p.z)])
   return gap
 })
 for(const p of q.posts){
   if(!p.aligned)continue
   aligned++
   const [x,z,u,v,h,,c,s,first,count]=p.ward
   const a=(p.x-x)*c-(p.z-z)*s,b=(p.x-x)*s+(p.z-z)*c
   const axis=stemAxes(p),cos=Math.abs(c*axis.c+s*axis.s),sin=Math.abs(c*axis.s-s*axis.c)
   const U=cos*3.12+sin*3.44,V=sin*3.12+cos*3.44
   assert(Math.abs(a)>=18&&Math.abs(b)>=19)
   assert(Math.abs(h-p.level-.38)<1e-6&&p.y-p.level>=34)
   clear=Math.min(clear,p.y-p.level)
   margin=Math.min(margin,u-Math.abs(a)-U,v-Math.abs(b)-V)
   for(let k=first;k<first+count;k++){
     const [e,f,w,d,,,,r]=address(city,k)
     air=Math.min(air,Math.max(Math.abs(a-e)-(r%2?d:w)-U,Math.abs(b-f)-(r%2?w:d)-V))
   }
   const mark=q.spans.find(({a})=>p.station>=a.station&&p.station<a.station+a.length)
   assert(mark&&!mark.a.opening)
   const t=(p.station-mark.a.station)/mark.a.length
   assert(Math.hypot(p.x+p.hand*eccentricity*p.dz-mark.a.x-t*(mark.b.x-mark.a.x),
     p.z-p.hand*eccentricity*p.dx-mark.a.z-t*(mark.b.z-mark.a.z))<1e-5)
 }
 console.log(name,i,'old/new',q.posts.length-aligned,q.posts.length,'aligned',aligned,
   'air',+air.toFixed(3),'edge',+margin.toFixed(3),'rise',+clear.toFixed(2),
   'minimum',Math.round(Math.min(...gaps)),'maximum',Math.round(Math.max(...gaps)),
   'over600',gaps.filter(g=>g>600).length,'over1000',gaps.filter(g=>g>1000).length)
 console.log('truss',Math.round(steel.reduce((s,p)=>s+p.a.length,0)),'m',
   gaps.filter(g=>g>565).length,'gaps',q.posts.filter(p=>p.web).length,'heads',
   q.posts.filter(p=>Math.abs(p.hand)===.5).length,'shoes')
 assert(margin>=1.129&&air>=.999&&Math.min(...gaps)>=140.9)
}
