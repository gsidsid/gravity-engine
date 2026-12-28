// Select the most visually exposed neighbourhoods, including shoulders
// of the main station and less-frequented suburbs. Measure separately
// when a shell, a silhouette, or a complete mesh repeats at one address.
import {readFileSync,writeFileSync} from 'node:fs'
import {library} from '../terrace/load.mjs'
const {address,building}=await library('../urban/chart.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {clients,estateIndex}=await library('../urban/estates/ledger.ts')
const native=JSON.parse(readFileSync(process.argv[2])).capital
const city=streetPlan(native)
const {commissionsForStreet}=await library('../urban/commons/commission.ts')
const {constructionPlan}=await library('buildsites/survey.ts')
const {showroomPlan}=await library('showrooms/survey.ts')
const select=commissionsForStreet(),worksites=constructionPlan(native),halls=showroomPlan(native)
const editions=[0,0,0,0],threshold=[]
const [gx,gz,gy,_,gc,gs,climate]=city.gate
const tag=['range','copper','frost'][climate]
// PLAN cameras take absolute signed chart metres, independent of gate heading.
const local=([x,y,z])=>[x,y,z].map(v=>+v.toFixed(4))
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const bucket=350
const cell=(x,z)=>Math.floor(x/bucket)+'/'+Math.floor(z/bucket)
const places=new Map(),records=[],clusters=[]
const pop=new Map()
const name=f=>f>=16&&f<46||f>=124?clients[estateIndex(f)].name:'type '+f
for(const [id,w]of city.wards.entries()){
 const group=[]
 for(let i=w[8];i<w[8]+w[9];i++){
   const a=address(city,i),[x,z,u,v,y,h,c,s,f]=building(w,a)
   if(!h)continue
   const k=halls.orders.get(i)??(worksites.has(i)?1:select(w,a))
   if(f>=82&&f<90)editions[k]++
   const p={x,z,u,v,y,h,c,s,f,k,top:y+h,id,i,range:Math.hypot(x-gx,z-gz)}
   const b=cell(x,z)
   if(!places.has(b))places.set(b,[])
   places.get(b).push(p)
   group.push(p);records.push(p);pop.set(f,(pop.get(f)||0)+1)
 }
 if(group.length)clusters.push({id,group})
}
const collisions=new Map(),similar=[],facades=new Map(),pairs=new Map()
const summary={buildings:records.length,neighbours:0,identical:0,shells:0,touching:0,nearest:0,silhouette:0}
function nearby(p){
 const out=[]
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   const set=places.get(cell(p.x+i*bucket,p.z+j*bucket))
   if(set)for(const q of set)if(p.i!==q.i&&distance(p,q)<=bucket)out.push(q)
 }
 return out
}
function radius(p,x,z){return Math.abs(x*p.c-z*p.s)*p.u+Math.abs(x*p.s+z*p.c)*p.v}
for(const p of records){
 const close=nearby(p)
 let gap=Infinity,twin=false,mesh=0,shape=0,total=0,front=0
 for(const q of close){
   let length=distance(p,q)
   const a=(q.x-p.x)/length,b=(q.z-p.z)/length
   const span=Math.max(0,length-radius(p,a,b)-radius(q,a,b))
   if(span>82||p.y>=q.top+6||q.y>=p.top+6)continue
   const same=p.f===q.f&&p.k===q.k
   const x=Math.abs(p.s*q.s+p.c*q.c)>.92
   const likeness=Math.max(Math.abs(p.u-(x?q.u:q.v))/p.u,Math.abs(p.v-(x?q.v:q.u))/p.v,Math.abs(p.h-q.h)/p.h)
   if(length<gap){gap=length;twin=same}
   if(p.i<q.i){
     summary.neighbours++
     if(likeness<.13)summary.silhouette++
     if(p.f===q.f)summary.shells++
     if(same){
       summary.identical++
       if(span<25){summary.touching++;threshold.push([p.f,p.k,p.id,p.i,q.i,Math.round(span),Math.round(p.range),name(p.f),p.y===q.y])}
       pairs.set(p.f,(pairs.get(p.f)||0)+1)
     }
   }
   if(same)mesh++
   if(likeness<.13)shape++
   if(likeness<.28&&p.f!==q.f&&x)front++
   total++
 }
 if(twin)summary.nearest++
 if(mesh||shape>1||front>2)similar.push({...p,mesh,shape,front,total,rank:mesh*2+shape+front*.73+.06*Math.min(230,p.h)**.7})
}
const sorted=m=>[...m].sort((a,b)=>b[1]-a[1]).slice(0,18).map(([f,n])=>[f,name(f),n,pop.get(f)])
console.log('plan',tag,JSON.stringify(summary),'most repeated',JSON.stringify(sorted(pairs)),'most present',JSON.stringify(sorted(pop)))
const list=[],used=[],notes=[]
function pose(label,from,at,fov){
 if(from.concat(at).some(x=>!Number.isFinite(x)))throw Error(label)
 list.push({name:tag+'-'+label,from,at,fov,metric:true,wait:48})
}
function inspect(label,candidates,choice){
 const p=candidates.find(v=>choice(v)&&!used.some(k=>distance(k,v)<450))
 if(!p)return console.log('none for',label)
 const around=nearby(p)
 const top=Math.max(p.top,...around.filter(q=>distance(p,q)<255).map(q=>q.top))
 const reach=Math.max(78,Math.max(p.u,p.v)*1.9)
 const height=Math.max(p.top+reach,top+25)
 const coord=(x,y,z)=>local([p.x+p.c*x+p.s*z,y,p.z-p.s*x+p.c*z])
 const eye=coord(-reach*.93,height,reach*1.43)
 pose(label+'-aerial',eye,coord(0,p.top-11,0),.991)
 const handed=p.u>p.v
 // Detail altitude over the roof rather than outside the building, where
 // neighbouring taller towers would block the central bay.
 const r=Math.max(22,Math.min(72,(handed?p.v:p.u)*1.14))
 const e=coord(handed?-p.u*.64:-p.u*.88,p.top+.61*r+2,handed?p.v*.91:p.v*.65)
 pose(label+'-roof',e,coord(0,p.top-3,0),.998)
 notes.push([label,p.id,p.i,p.f,name(p.f),p.k,Math.round(p.range),p.u,p.v,p.h,p.mesh,p.shape,p.total,around.length])
 used.push(p)
}
similar.sort((a,b)=>b.rank-a.rank)
const sizeSorted=records.slice().sort((a,b)=>b.u*b.v-a.u*a.v)
inspect('twins',similar,p=>p.range<10000&&p.mesh>0)
inspect('housing',similar,p=>p.f>=16&&p.range<12000&&p.h<164)
inspect('docks',sizeSorted,p=>p.range<4700)
inspect('district',similar,p=>p.range>(climate===2?8000:14500)&&p.h<112)
inspect('flying',sizeSorted,p=>p.h>320&&p.range<10200)
console.log('focus',JSON.stringify(notes))
writeFileSync('flight.json',JSON.stringify(list))
writeFileSync('near.json',JSON.stringify({editions,threshold}))
writeFileSync('records.json',JSON.stringify({tag,summary,notes,pairs:sorted(pairs),top:sorted(pop),examples:similar.slice(0,24)}))
