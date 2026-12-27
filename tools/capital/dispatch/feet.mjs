import {readFileSync,writeFileSync} from 'node:fs'
import {library} from '../terrace/load.mjs'
const {streetPlan}=await library('projectors/plan.ts')
const {address}=await library('../urban/chart.ts')
const {inventory,furnish}=await library('../urban/fittings.ts')
const {blockPlan}=await library('mobility/doorways.ts')
const {railway}=await library('mobility/metro.ts')
const half=+(process.env.WIDTH||1.36)
for(const file of process.argv.slice(2)){
 const c=streetPlan(JSON.parse(readFileSync(file)).capital)
 const theme=['alpine','badlands','ice'][c.gate[6]]
 const kit=inventory(theme)
 const transit=railway(c)
 const {nearest,links,toward}=transit.walks
 const stats={theme,width:half,stations:transit.stops.length,blocks:0,addresses:0,homes:0,entry:0,noRoom:0,noSill:0,split:0,lost:0,homeMiss:0}
 const samples=[],counts=new Map(),fam=new Map(),access=[]
 for(const [i,w]of c.wards.entries()){
  const k=w[9]
  if(!k&&!links[i].length)continue
  stats.blocks++
  const seats=furnish(w,c,kit)
  const block=blockPlan(c,i,seats,half)
  const {ground,area,entry,doors,sills}=block
  const station=nearest[i],next=toward[i]
  const towardSill=links[i].find(q=>q.to===next)
  const target=entry??sills.get(towardSill?.walk)
  if(entry?.room<0)stats.entry++
  if(!target&&doors.size)stats.noSill++
  const open=[...sills.values()].concat(entry?[entry]:[])
  const all=new Set(open.map(q=>q.room).filter(r=>r>=0))
  if(all.size>1)stats.split++
  const errors=[]
  for(const [j,d] of doors){
   const a=address(c,j),f=a[5]
   const home=f>=16&&f<24||f>=124&&f<136
   stats.addresses++
   if(home)stats.homes++
   const failure=station<0?'no transit':d.room<0?'blocked':!all.has(d.room)?'orphan':!target?'no sill':
     target.room<0?'target blocked':target.room!==d.room?'split':''
   if(!failure)continue
   if(home)stats.homeMiss++
   if(d.room<0)stats.noRoom++
   stats.lost++
   const type=w[10]+'-'+failure
   counts.set(type,(counts.get(type)??0)+1)
   fam.set(f,(fam.get(f)??0)+1)
   errors.push([j,a,d,failure])
  }
  access.push([i,station,next,entry?.room??null,[...sills].map(([k,s])=>[k,s.room]),[...doors].map(([k,d])=>[k,d.room])])
  if(errors.length&&(samples.length<24||samples.length<50&&errors.some(q=>q[1][5]<24))){
   console.log('example',i,'block',w[2],w[3],w[10],'addresses',k,'target',target,'rooms',area.sizes.map(x=>Math.round(x)).slice(0,6),'miss',errors.length,JSON.stringify(errors[0]))
   samples.push({i,w,ground,entry,target,errors,sills:[...sills],doors:[...doors],blocks:area.barriers,seats:seats.filter(s=>!s.y).map(({x,z,turn,piece:p})=>[p.id,x,z,turn,p.width,p.depth])})
  }
 }
 const order=map=>Object.fromEntries([...map].sort((a,b)=>b[1]-a[1]).slice(0,30))
 console.log('by failure',JSON.stringify(order(counts)))
 console.log('by family',JSON.stringify(order(fam)))
 console.log(JSON.stringify(stats))
 if(process.env.SAVE)writeFileSync(file.split('/').at(-1).replace('.json','-feet.json'),JSON.stringify({stats,samples,access}))
 if(process.env.STRICT==='1'&&stats.lost)process.exitCode=1
}
