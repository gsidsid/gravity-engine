// Independent test of a single city's actual loops, surrounding roads,
// occupied intervals, terrain, support siting and flight obstructions.
import assert from 'node:assert/strict'
import {library} from '../terrace/load.mjs'
import {city,ground,name,init,each,crest} from './map.mjs'
const {orbits,orbitBoxes,eccentricity}=await library('orbits/survey.ts')
const {stemAxes}=await library('orbits/seats.ts')
const {exchange,offset,paving}=await library('orbits/alignment.ts')
const {reach}=await library('lifts/survey.ts')
const {motorwayBoxes,reservePiers}=await library('../urban/motorways/section.ts')
const before=performance.now(),layout=orbits(city)
console.log(name,'profile',city.wards.length,city.motorways.length,'ms',Math.round(performance.now()-before))
assert.equal(orbits(city),layout)
if(layout.loops.length!==2)console.log('missing belt',layout.loops.map(p=>p.joints.map(q=>[q.road,q.station,q.hand])))
else {
 const shared=[]
 for(const a of layout.loops[0].joints)for(const b of layout.loops[1].joints)
   if(a.road===b.road)shared.push({road:a.road,stations:[a.station,b.station],hands:[a.hand,b.hand]})
 console.log('common feeder roads',JSON.stringify(shared))
}
const math=process.argv.includes('math')
if(!math)init()
const failures=[]
const fail=(reason,i,p,spare=0)=>{
 if(failures.length<12)failures.push([reason,i,Math.round(p.x),Math.round(p.z),Math.round(spare)])
}
const rings=math?[]:[...orbitBoxes(city)],ascending=[]
function covers(B,x,y,z,margin=0){
 const [a,b,u,v,h,d,c,s]=B
 return y>=h-margin&&y<=h+d+margin&&Math.abs((x-a)*c-(z-b)*s)<=u+margin&&Math.abs((x-a)*s+(z-b)*c)<=v+margin
}
for(const [lane,loop] of layout.loops.entries()){
 const {spans,length,joints,posts}=loop
 let grade=0,landing=Infinity,soil=Infinity,turn=0,angle=0,r=Infinity,height=0,edge=0,rate=0
 const joins=[]
 for(const [i,{a:p,b:q}] of spans.entries()){
   assert.equal(q,spans[(i+1)%spans.length].a)
   assert(p.length>0&&p.length<=124.001&&Math.abs(p.length-Math.hypot(p.x-q.x,p.z-q.z))<.0001)
   assert(Math.abs((p.station+p.length)-(q.station||length))<.0001)
   assert([p.x,p.y,p.z,p.dx,p.dz,p.tangent,p.high].every(Number.isFinite))
   const k=math?1:Math.ceil(p.length/4.54)
   grade=Math.max(grade,Math.abs(q.y-p.y)/p.length)
   const prev=spans[(i+spans.length-1)%spans.length].a
   rate=Math.max(rate,Math.abs((q.y-p.y)/p.length-(p.y-prev.y)/prev.length)/((p.length+prev.length)*.5))
   if(p.y+3.36<p.high)fail('grade undercut',i,p,p.y-p.high)
   const bend=Math.atan2(Math.sin(q.tangent-p.tangent),Math.cos(q.tangent-p.tangent))
   turn=Math.max(turn,Math.abs(bend)/p.length);angle+=bend
   const seam=p.junction??q.junction
   const skip=o=>{
    if(!seam||o.kind!=='road'||Math.abs(o.y+13-seam.y)>.002||Math.abs(o.top-seam.y)>1.47)return false
    const end=city.motorways[seam.road][seam.station]
    const x=o.x-seam.x,z=o.z-seam.z
    return Math.abs(seam.tx*z-seam.tz*x)<.04&&
      Math.abs(seam.tx*x+seam.tz*z)<Math.hypot(end[0]-seam.x,end[2]-seam.z)+.08
   }
   for(let j=0;j<k;j++){
     const t=j/k,x=p.x+t*(q.x-p.x),z=p.z+t*(q.z-p.z),y=p.y+t*(q.y-p.y)
     r=Math.min(r,Math.hypot(x,z))
     if(Math.abs(x)<234&&Math.abs(z)<10010)fail('approach',i,{x,z})
     if(math)continue
     const {top,kind}=crest(x,z,8.46,skip)
     // An artificial terrain guard must never hide a real obstacle.
     if(kind==='soil'&&y-top<14.5)each(x,z,8.46,o=>{
       if(!skip(o)&&o.top>y-14.5)fail(o.kind,i,{x,z},y-o.top)
     })
     const gap=y-top
     if(gap<landing)landing=gap
     if(kind!=='soil'&&gap<14.5)fail(kind,i,{x,z},gap)
     for(const w of [-6.49,0,6.49]){
       const g=y-ground(x-w*p.dz,z+w*p.dx)
       if(!(g>16.48))fail('soil',i,{x,z},g)
       soil=Math.min(soil,g)
     }
     ascending.push({lane,i,x,y,z,s:p.station+t*p.length,length})
   }
   if(!p.opening)continue
   const h=p.opening
   const path=city.motorways[h.road],station=path[h.station],pre=path[h.station-1]
   assert.equal(layout.joins.get(path).get(h.station),h)
   assert(Math.abs(p.length-exchange)<1e-6)
   assert(Math.abs(prev.y-p.y)<1e-6)
   assert(Math.abs(q.y-spans[(i+2)%spans.length].a.y)<1e-6)
   assert(Math.abs(Math.sin(p.tangent)*h.tx-Math.cos(p.tangent)*h.tz)<1e-8)
   joins.push([h.road,h.station,h.hand].join('/'))
   height=Math.max(height,Math.abs(station[1]-q.y),Math.abs(station[1]-p.y))
   const len=Math.hypot(station[0]-pre[0],station[2]-pre[2])
   for(const distant of [false,true]){
     const bays=paving(h,len,distant)
     let t=0,width=0
     for(const [j,bay] of bays.entries()){
       assert(Math.abs(t-bay.start)<1e-10)
       const run=(bay.finish-bay.start)*len
       const cut=(j===0&&h.station===1||j===bays.length-1&&h.station===path.length-1)?reach:0
       assert(run-cut>12)
       if(bay.open){
         assert(!cut&&Math.abs((bay.start+bay.finish-1)*len*.5)<exchange/2)
         width+=run
       }
       t=bay.finish
     }
     assert(Math.abs(1-t)<1e-10&&Math.abs(width-exchange)<1e-6)
   }
   const range={x:h.x,z:h.z,radius:118,exact:true}
   const boxes=[...motorwayBoxes(city,range),...orbitBoxes(city,range)]
   for(const s of [-1,1]){
     const t=.5+s*h.hand*exchange/(2*len)
     const x=pre[0]+t*(station[0]-pre[0])-h.tz*12.4
     const z=pre[2]+t*(station[2]-pre[2])+h.tx*12.4
     const end=s<0?p:q
     edge=Math.max(edge,Math.hypot(end.x+6.4*Math.sin(end.tangent)-x,end.z-6.4*Math.cos(end.tangent)-z))
   }
   // Roll directly across the declared shoulder in both directions.
   for(const u of [-54.94,...Array.from({length:19},(_,i)=>-54+6*i),54.94])for(let w=9.94;w<offset+5.5;w+=.333){
     const x=h.x+u*h.tx-w*h.tz,z=h.z+u*h.tz+w*h.tx
     if(!boxes.some(({box})=>covers(box,x,h.y-.12,z)))fail('pavement hole',i,{x,z})
     if(boxes.some(({box})=>covers(box,x,h.y+.06,z)))fail('kerb',i,{x,z})
     for(const v of [1.58,3.46,5.36])if(boxes.some(({box})=>covers(box,x,h.y+v,z)))fail('gate',i,{x,z},v)
   }
 }
 for(const [i,p] of posts.entries()){
   const h=math?0:ground(p.x,p.z)
   let plate=false
   const {a,b}=spans.find(({a})=>a.station<=p.station&&p.station<a.station+a.length)
   const t=(p.station-a.station)/a.length
   assert(Math.abs(a.x+t*(b.x-a.x)-p.x-p.hand*p.dz*eccentricity)<.0001)
   assert(Math.abs(a.z+t*(b.z-a.z)-p.z+p.hand*p.dx*eccentricity)<.0001)
   assert(Math.abs(a.y+t*(b.y-a.y)-p.y)<.0001)
   if(p.ward){
     const [x,z,,,y,,c,s]=p.ward
     const slots=[]
     reservePiers(city,p.ward,slots)
     const u=(p.x-x)*c-(p.z-z)*s,v=(p.x-x)*s+(p.z-z)*c
     assert(Math.abs(u)>=18&&Math.abs(v)>=19&&Math.abs(y-p.level-.38)<1e-6)
     assert(slots.some(q=>Math.hypot(q.x-u,q.z-v)<.0001&&q.u>=4.7&&q.v>=4.7))
   }
   if(math)continue
   const axis=stemAxes(p)
   each(p.x,p.z,5.27,q=>{
     if(q.kind==='ward'){if(Math.abs(p.level-city.wards[q.src][4])<1)plate=true;return}
     // A ward-oriented foot can stand inside a 9 m masonry return
     // even when its enclosing search disc would touch an adjacent lot.
     const x=p.x-q.x,z=p.z-q.z,c=Math.abs(q.c*axis.c+q.s*axis.s),s=Math.abs(q.c*axis.s-q.s*axis.c)
     if(Math.abs(x*q.c-z*q.s)>q.u+3.12*c+3.44*s+.4||
       Math.abs(x*q.s+z*q.c)>q.v+3.12*s+3.44*c+.4||
       Math.abs(x*axis.c-z*axis.s)>3.52+q.u*c+q.v*s||
       Math.abs(x*axis.s+z*axis.c)>3.84+q.u*s+q.v*c)return
     if(q.top>p.level+1&&q.y<p.y-9)fail('pier '+q.kind,i,p,q.top)
   })
   if(!plate&&!(p.level<h))fail('unseated post',i,p,p.level-h)
 }
 const gaps=posts.map((p,i)=>i?p.station-posts[i-1].station:p.station+length-posts.at(-1).station)
 console.log('ward seats',posts.filter(p=>p.ward).length,'offset',posts.filter(p=>p.hand).length)
 console.log(lane,'spans',spans.length,'m',Math.round(length),'posts',posts.length,'longest',Math.round(Math.max(...gaps)),'lamps',loop.lamps.length,'joins',joins.join(' '))
 console.log('pitch',+grade.toFixed(4),'change',+rate.toFixed(5),'radius',Math.round(1/turn),'winding',+(angle/Math.PI*.5).toFixed(5),'port',Math.round(r),'floor',+landing.toFixed(2),'earth',+soil.toFixed(2),'seam',edge,'rise',height)
 if(!(posts.length&&joins.length===joints.length&&joints.length>0&&grade<=.1121&&rate<.01&&Math.abs(Math.abs(angle)-2*Math.PI)<1e-5&&r>5100&&turn<.0103&&edge<.015&&height<.0001))fail('plan',lane,spans[0].a)
}
const table=new Map()
for(const p of ascending){
 const a=Math.floor(p.x/24),b=Math.floor(p.z/24),key=a*8192+b
 for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++)for(const q of table.get(key+8192*x+z)??[]){
   const step=Math.abs(p.s-q.s)
   if(q.lane===p.lane&&Math.min(step,p.length-step)<110)continue
   if(Math.abs(p.y-q.y)<24&&Math.hypot(p.x-q.x,p.z-q.z)<17)fail('crossing',p.i,p,p.y-q.y)
 }
 if(!table.has(key))table.set(key,[])
 table.get(key).push(p)
}
console.log('samples',ascending.length,'boxes',rings.length,'faults',failures)
assert.equal(layout.loops.length,2)
assert(!failures.length)
