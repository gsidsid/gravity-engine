import {library} from '../terrace/load.mjs'
import {readFileSync} from 'node:fs'
const {harbours}=await library('harbours/index.ts')
const mission=process.argv[2]
const site=({snowport:'ice',dustport:'badlands',spaceport:'alpine'})[mission]
const rows=harbours(site)
// When an artist is still fitting a structure, compare a proposed export
// against a frozen worker. The final paired check always uses the new rows.
const previous=process.env.AS_BUILT&&JSON.parse(readFileSync(process.env.AS_BUILT))[site]
for(const key of process.argv.slice(3)){
 const {mass,pads,streets,gate,profile}=JSON.parse(readFileSync(key+'/'+mission+'.json'))
 const [east,south,y,rise,c,s]=gate
 const ground=(x,z)=>profile[Math.round((z+4200)/24)][Math.round((x+3960)/24)]
 if(previous||key==='surveys'||key==='regional') {
   // Remove each volume emitted by this port exactly once. Retain any
   // coincident development, even an identically measured building.
   for(const row of previous?[{name:'retired port',solid:previous}]:rows)for(const p of row.solid){
     const k=mass.findIndex(a=>a.every((v,j)=>Math.abs(p[j]-v)<.007))
     if(k<0)throw Error('missing survey '+row.name+' '+p)
     mass.splice(k,1)
   }
 }
 const contacts=new Set(),traffic=new Set()
 let checked=0,buried=0,fail=0
 for(const {name,solid}of rows)for(const [x,z,u,v,lo,hi] of solid){
   checked++
   if(lo< -rise) {
     buried++
     const grade=ground(x,z)
     if(grade<lo||grade>hi) {
       const linked=solid.filter(([a,b,w,h])=>Math.abs(a-x)<=w+.0001&&Math.abs(b-z)<=h+.0001)
         .map(([, , , ,g,t])=>[g,t]).sort((a,b)=>a[0]-b[0])
       let connected=hi
       for(const [a,b] of linked)if(a<=connected+.000001)connected=Math.max(connected,b)
       console.log('ground crossing',key,name,[x,z,u,v],lo,grade,hi,connected)
       if(grade<lo||grade>connected||!Number.isFinite(grade)) {
         console.log('pier misses finished grade',name,x,z,linked);process.exitCode=1
       }
     }
   }
   if(Math.abs(east+x*c+z*s)<224+v)throw Error('runway obstruction '+name)
   for(const [a,b,r]of pads)if(Math.abs(x-a)<r+u+12&&Math.abs(z-b)<r+v+12)throw Error('pad '+[a,b,r]+' '+name)
   for(const [a,b,w,h,g,t]of mass)if(Math.abs(x-a)<u+w-.05&&Math.abs(z-b)<v+h-.05&&lo<t-.05&&hi>g+.05)
      contacts.add(name+' '+[a,b,w,h,g,t])
   // The nearest point on a finite centre line is sufficient for
   // the square sockets of the ground bearings. A diagonal is tested
   // against an enclosing circle as a conservative first rejection.
   for(const [a,b,A,B,r,g,t] of streets){
     if(lo>Math.max(g,t)-y+18)continue
     const l=A-a,h=B-b
     const at=Math.max(0,Math.min(1,((x-a)*l+(z-b)*h)/Math.max(.001,l*l+h*h)))
     const gap=Math.hypot(x-a-l*at,z-b-h*at)
     if(gap<r+Math.hypot(u,v)+2&&hi>g+(t-g)*at-y-3)traffic.add(name+' road '+[a,b,A,B,r,g,t])
   }
 }
 console.log(site,key,checked,'checked',buried,'bearings',contacts.size,'contacts',traffic.size,'road candidates')
 for(const entry of [...contacts,...traffic].slice(0,40))console.log(entry)
 if(contacts.size||traffic.size)process.exitCode=1
}
