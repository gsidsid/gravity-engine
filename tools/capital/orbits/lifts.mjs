// Node 24, no site_plan, WASM, renderer or simulation clock.
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
import {capture,separated} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
const {tie,street,carriage,guides,threshold}=await library('lifts/steel.ts')
const {ladder}=await library('lifts/machinery.ts')
const {loadTower}=await library('lifts/tower.ts')
const {side,offset,pocket,stroke,dock,groundEnd}=await library('lifts/survey.ts')
let faces=0,bad=0,loose=0,overlap=0,miss=0,blocked=0,models=0
let wall=Infinity,heel=Infinity,throat=Infinity,lead=Infinity
function intersects(b,low,high){
  return low.every((x,i)=>b.high[i]>x+1e-6&&b.low[i]<high[i]-1e-6)
}
for(const theme of ['alpine','ice','badlands'])for(const lod of [0,1,2]){
 const size={}
 function stock(name,draw,inspect){
   const w=new Works(),done=capture(w)
   draw(w,theme,lod)
   const parts=done(),g=w.g
   const hits=skins(g,parts)
   if(hits.length&&overlap<15)console.log(theme,lod,name,'common area',hits.slice(0,8))
   overlap+=hits.length
   for(const p of parts)inspect(p)
   for(let i=0;i<g.idx.length;i+=3){
     const [a,b,c]=g.idx.slice(i,i+3).map(k=>g.pos.slice(k*3,k*3+3))
     const n=g.norm.slice(g.idx[i]*3,g.idx[i]*3+3)
     const [x,y,z]=b.map((v,j)=>v-a[j]),[l,m,r]=c.map((v,j)=>v-a[j])
     const ax=z*m-y*r,ay=x*r-z*l,az=y*l-x*m
     if(!(n[0]*ax+n[1]*ay+n[2]*az>1e-12))bad++
     faces++
   }
   size[name]=g.idx.length/3
   models++
   return parts
 }
 const error=(what,p)=>{
   if(miss+blocked<10)console.log(theme,lod,what,p)
   if(what.includes('outside'))miss++
   else blocked++
 }
 function support(p){
   const x=Math.max(-p.low[0],p.high[0]),z=Math.max(-p.low[2],p.high[2])
   const d=Math.max(p.low[2],-p.high[2])
   if(x>3.98||z>2.54)error('outside guide',p)
   if(d<side)error('travel',p)
   throat=Math.min(throat,d-side)
 }
 const plates=stock('guides',guides,support)
 const regular=stock('tie',tie,support)
 const service=stock('service',(w,t,l)=>tie(w,t,l,true),support)
 const rungs=lod===2?stock('ladder',ladder,support):[]
 function lift(parts,shift){
   return parts.map(p=>({...p,low:p.low.map((v,i)=>v+shift[i]),high:p.high.map((v,i)=>v+shift[i])}))
 }
 function check(name,parts){
   const clusters=separated(parts,.0005)
   if(clusters.length&&loose<6)console.log(theme,lod,name,'loose',clusters.slice(0,3).map(c=>c[0]))
   loose+=clusters.length
 }
 if(lod)check('fixed',plates.concat(lift(regular,[0,33,0]),lift(service,[0,45,0]),lift(rungs,[0,39,0])))
 const tower=stock('tower',loadTower,p=>{
   if(p.low[0]<-3.4||p.high[0]>3.4||p.low[1]<-100||p.high[1]>0||p.low[2]<-3.2||
      p.high[2]>3.2)error('outside pier permit',p)
 })
 check('tower',lift(tower,[0,100,0]))
 const upper=stock('threshold',threshold,p=>{
   for(const a of [-1,1]){
     if(intersects(p,[stroke-pocket,-14,a*offset-side],[stroke+pocket,2,a*offset+side]))
       error('closed loading slot',p)
   }
 })
 const bottom=stock('street',street,p=>{
   if(p.low[0]<stroke-3.98||p.high[0]>groundEnd+.06||p.low[1]<-.0001||p.high[1]>6.29||
     Math.max(-p.low[2],p.high[2])>offset+2.54||Math.max(p.low[2],-p.high[2])<offset-2.54)error('outside landing',p)
   for(const a of [-1,1]){
     if(intersects(p,[stroke-pocket,.084,a*offset-side],[stroke+pocket,6.29,a*offset+side]))error('lift well',p)
     if(intersects(p,[stroke-3.22,dock+.013,a*offset-1.2],[23.191,dock+2.89,a*offset+1.2]))error('loading run',p)
   }
 })
 check('lower',bottom)
 check('upper',upper)
 if(lod===2){
   const pallet=stock('carriage',carriage,p=>{
     wall=Math.min(wall,side-Math.max(-p.low[2],p.high[2]))
     heel=Math.min(heel,pocket-Math.max(-p.low[0],p.high[0]))
     lead=Math.min(lead,dock-.083+p.low[1])
     if(intersects(p,[-3.22,.014,-1.2],[3.58,2.89,1.2]))error('cargo',p)
   })
   check('pallet',lift(pallet,[0,3,0]))
 }
 console.log(theme,lod,size)
}
console.log({models,faces,bad,loose,overlap,miss,blocked,wall,heel,lead,throat})
assert(wall>.006&&heel>.08&&lead>.004&&throat>.001)
assert(!bad&&!loose&&!overlap&&!miss&&!blocked)
