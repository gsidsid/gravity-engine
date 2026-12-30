// Hosted Node. Exercise the fixed street cross section, live variation in
// panel depth, lower steel contacts, and the previous clearances.
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {web,tendon}=await library('../urban/motorways/tendon.ts')
const {deck}=await library('../urban/motorways/deck.ts')
const {dot,sub,cross}=await library('../vessel/geometry.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {bufferBytes}=await library('layers/residency.ts')
const themes=(process.env.THEMES||'alpine,ice,badlands').split(',')
const flags=new Set()
function check(ok,label,kind,value){
  if(ok)return
  const mark=label+' '+kind
  if(flags.size<26&&!flags.has(mark))console.log('FAIL',mark,value)
  flags.add(mark)
}
const at=(v,k)=>v.slice(3*k,3*k+3)
const round=x=>+x.toFixed(5)
const seam=new Set()
let cases=0,triangles=0,connections=0,peaks=[0,0,0]
function make(fn,theme,level){
 const w=new Works(),g=w.g,done=capture(w)
 fn(w,theme,level)
 const parts=done(),name=fn===web?'web':'chord',label=theme+'/'+level+'/'+name
 const limit=fn===web?[48,428,1264]:[20,443,2220]
 const {pos,idx,norm,finish}=g
 check(idx.length/3<=limit[level],label,'budget',[idx.length/3,limit[level]])
 const strip=[new Set(),new Set()]
 let lamps=0
 for(let i=0;i<pos.length;i+=3){
   const [x,y,z]=pos.slice(i,i+3)
   check(Math.abs(x)<=18.000001&&Math.abs(z)<=6.53&&y<=1.343&&y>=(fn===web?-17.17:-1.93),label,'extent',[x,y,z])
   if(Math.abs(Math.abs(x)-18)<1e-6)strip[+(x>0)].add(round(y)+','+round(z))
   if(finish[2*(i/3)+1]===70){
      lamps++
      check(Math.abs(x)<=.409&&Math.abs(Math.abs(z)-6.47)<.031&&Math.abs(y+.547)<=.067,label,'marker moved',[x,y,z])
   }
 }
 check(lamps===(fn===web||!level?0:48),label,'marker count',lamps)
 let caps=0
 for(let i=0;i<idx.length;i+=3){
   const a=idx.slice(i,i+3),[p,q,r]=a.map(k=>at(pos,k))
   if(Math.abs(Math.abs(p[0])-18)<1e-6&&q[0]===p[0]&&r[0]===p[0])caps++
   const n=cross(sub(q,p),sub(r,p))
   if(!(Math.hypot(...n)>1e-10)||!a.every(k=>dot(n,at(norm,k))<-1e-11))
      check(false,label,'normal',[i/3,p,q,r,a.map(k=>at(norm,k))])
 }
 check(!caps,label,'blind cut',caps)
 if(fn===tendon){
   // The rub strip subdivides a flat plate. The endpoints of every
   // additional segment must lie on that same parent plane.
   for(const [i,s] of strip.entries()){
      const hull=[]
      for(const tag of s){
        const [y,z]=tag.split(',').map(Number)
        if(Math.abs(z)>5.99&&y>-.69&&y<.85){
          check(Math.abs(Math.abs(z)-5.994-(.85-y)*.256/1.54)<.000007,label,'floating cap',[i,tag])
        } else hull.push(tag)
      }
      seam.add(hull.sort().join(';'))
   }
 }
 const bake=prepareWorks(w,false,true)
 let result=bake.next();while(!result.done)result=bake.next()
 check(result.value.data.indices.length===idx.length,label,'upload',idx.length)
 const bytes=bufferBytes(result.value)
 console.log(label,idx.length/3,'tris',Math.round(bytes/1024),'KiB')
 return {g,parts,name,bytes}
}
const assign=(w,low,f)=>{
 const {pos}=w.g
 for(let i=low;i<pos.length;i+=3)pos[i+1]=f(pos[i],pos[i+1])+50
}
function fit(theme,upper,lower,a,b){
 const d=(a+b)*.5,key=[theme,upper,lower,a,b].join('/')
 // Take the underside directly from the installed road. This keeps
 // unrelated lane furniture and maintenance lights out of the solver.
 const host=new Works()
 deck(host,theme,0)
 const base=host.g
 const w=new Works(),g=w.g,end=capture(w)
 for(const [start,length] of base.flats){
   const points=Array.from({length},(_,j)=>at(base.pos,start+j))
   if(points.every(p=>Math.abs(p[1]+12.87)<1e-6))
     g.face(points.map(([x,y,z])=>[x,y+50,z]),[0,.55,68],[0,-1,0])
 }
 check(g.idx.length===6,key,'actual underside',g.idx.length)
 const first=g.pos.length
 tendon(w,theme,lower)
 const cut=g.pos.length
 assign(w,first,(x,y)=>y+x*(a-b)/36-12.55-d)
 web(w,theme,upper)
 assign(w,cut,(x,y)=>-12.55+y*d/16)
 const parts=end()
 for(const p of parts){
   p.low.fill(Infinity);p.high.fill(-Infinity)
   for(let j=p.start*3;j<p.end*3;j++){
     p.low[j%3]=Math.min(p.low[j%3],g.pos[j])
     p.high[j%3]=Math.max(p.high[j%3],g.pos[j])
     if(j%3===1)check(g.pos[j]>=50-14.5-Math.max(a,b),key,'under surveyed clearance',g.pos[j]-50)
   }
   p.method=(3*p.start<first?'deck':3*p.start<cut?'tendon':'web')+'.'+p.method
 }
 const hits=[...skins(g,parts)]
 check(!hits.length,key,'coincident',hits.slice(0,6))
 const loose=islands(g,parts)
 const where=p=>p.method+'('+p.low.map((x,k)=>round((x+p.high[k])*.5-(k===1?50:0))).join()+')'
 check(!loose.length,key,'joint',loose.slice(0,4).map(l=>l.slice(0,3).map(where)))
 const start=parts[0]
 const through=parts.filter(p=>p.method.startsWith('web.')&&p.low[1]<start.low[1]&&p.high[1]>start.high[1])
 check(through.some(p=>p.low[2]<-3)&&through.some(p=>p.high[2]>3),key,'missing crosshead',through.length)
 connections+=through.length
 cases++;triangles+=g.idx.length/3
}
for(const theme of themes)for(let lod=0;lod<3;lod++){
 const bottom=make(tendon,theme,lod),arms=make(web,theme,lod)
 peaks[lod]=Math.max(peaks[lod],arms.bytes+bottom.bytes)
 for(const [a,b] of [[1.32,1.32],[3.787,.34],[5.39,9.11],[16.375,18.55],[19.2,19.2]])
    fit(theme,lod,lod,a,b)
 // With asynchronous loading the upper and lower pieces can be
 // neighbours from different detail queues for several frames.
 for(const mix of [0,1,2])if(mix!==lod) fit(theme,lod,mix,14.56,12.316)
}
check(seam.size===1,'sections','cut disagreement',[...seam])
console.log({cases,triangles,connections,peaks,issues:flags.size})
if(flags.size)process.exitCode=1
