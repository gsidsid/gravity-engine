// In-situ geometry and catchment proof. The alternative spacings are
// replays of the same physical walk graph; they do not install new models.
import {readFileSync} from 'node:fs'
import {library} from '../terrace/load.mjs'
import {strict as assert} from 'node:assert'
const {decodeSite}=await library('../simulation/sites.ts')
const {commuter}=await library('mobility/journey.ts')
const {inventory,furnish}=await library('../urban/fittings.ts')
const {ruralBoarding,Queue}=await library('mobility/interchanges.ts')
const {location}=await library('mobility/interchanges.ts')
const {acrossCourt}=await library('mobility/footsteps.ts')
const {round,hypot,max,min}=Math
const finish=(generator)=>{
  for(;;){const s=generator.next();if(s.done)return s.value}
}
const arrivals=(city,links,seeds)=>{
  const best=new Float64Array(city.wards.length).fill(Infinity),heap=new Queue()
  const enter=(i,m)=>{if(m<best[i]){best[i]=m;heap.add(m,i)}}
  for(const {ward,x,z} of seeds)enter(ward,hypot(x,z))
  while(heap.list.length){
    const [cost,i]=heap.pop()
    if(cost!==best[i])continue
    for(const {to,metres} of links[i])enter(to,cost+metres)
  }
  return best
}
const gap=(p,q)=>hypot(...p.map((x,j)=>x-q[j]))
for(const file of process.argv.slice(2)){
 const plan=commuter(decodeSite(readFileSync(file,'utf8')).capital)
 const {city,rail}=plan,{walks,board,minutes}=rail
 const theme=['alpine','badlands','ice'][city.gate[6]]
 const rural=new Set(city.districts?.filter(d=>d[5]===3).map(d=>d[0]))
 const residents=city.wards.map((w,i)=>i).filter(i=>rural.has(walks.region[i])&&city.wards[i][9])
 const old=[],add=[]
 let adding=false
 for(const s of walks.entrances.values()){
   if(!s.hall&&rural.has(walks.region[s.ward])){adding=true;add.push(s)}
   else {assert.ok(!adding,'renumbered city entrance');old.push(s)}
 }
 const base=arrivals(city,walks.links,old.filter(q=>rural.has(walks.region[q.ward])))
 const measure=(reach,extra)=>{
   const seeds=old.filter(q=>rural.has(walks.region[q.ward])).concat(extra)
   const v=arrivals(city,walks.links,seeds)
   const cells=residents.slice().sort((a,b)=>v[a]-v[b])
   const count=j=>city.wards[j][9]
   let n=0,sum=0,out=0,overs=0
   for(const j of cells){
     n+=count(j);sum+=count(j)*v[j]
     if(v[j]>2000)out+=count(j)
     if(v[j]>reach)overs+=count(j)
   }
   const at=q=>{
     let end=0
     for(const j of cells)if((end+=count(j))>=q*n)return round(v[j])
     return 0
   }
   console.log(theme,'spacing estimate',JSON.stringify({reach,halls:seeds.length-extra.length,
      additions:extra.length,wards:cells.length,leases:n,mean:round(sum/(n||1)),above2000:out,missed:overs,
      percentiles:[.5,.9,.95,.99,1].map(at),worstWard:cells.at(-1)}))
 }
 measure(Infinity,[])
 const choose=(reach)=>finish(ruralBoarding(city,walks.links,base,reach))
 for(const reach of [1120,1280,1360,1460,1580,1720,1860,2050,2300])measure(reach,choose(reach))
 assert.deepEqual(add,choose(undefined),'lifts must be produced by the published policy')
 const kit=inventory(theme)
 const expected=arrivals(city,walks.links,old.concat(add))
 const errors=[]
 const expect=(cond,...issue)=>{if(!cond)errors.push(issue)}
 let landings=0,homes=0,lines=0
 for(const i of residents){
   expect(Math.abs(expected[i]-walks.distance[i])<1e-4,'flood',i)
   expect(walks.distance[i]<=base[i]+1e-5,'loss',i)
 }
 for(const {ward:i,x,z,turn,at} of add){
   const w=city.wards[i],block=plan.block(i),entry=block.entry,id=board[i],stop=rail.stops[id]
   const lift=furnish(w,city,kit).filter(s=>s.piece.id==='metro street lift')
   expect(lift.length===1&&lift[0].x===x&&lift[0].z===z&&lift[0].turn===turn&&lift[0].y===0,
     'missing lift',i,x,z,turn,lift.length)
   expect(entry&&entry.room>=0&&gap(at,location(w,...entry.point))<.0001,'landing',i,entry)
   expect(stop&&stop.ward===i&&gap(at,stop.at)<.0001&&minutes[id]<Infinity,'unserved',i)
   const service=stop?.services.filter(a=>a.mode==='branch')??[]
   expect(service.length>0&&service.every(q=>rail.stops[q.to].region===stop.region),'branch',i)
   if(!entry||entry.room<0)continue
   const accesses=Array.from(block.sills.values()).filter(s=>s.room===entry.room&&acrossCourt(block,entry,s))
   const addresses=Array.from(block.doors.values()).filter(s=>s.room===entry.room&&acrossCourt(block,entry,s))
   expect(accesses.length&&addresses.length,'isolated',i,accesses.length,addresses.length)
   landings+=accesses.length;homes+=addresses.length;lines+=service.length
 }
 const test=new Set()
 for(const r of rural){
   const ids=residents.filter(i=>walks.region[i]===r)
   if(!ids.length)continue
   for(const values of [walks.distance,base]){
     const peak=ids.reduce((a,b)=>values[a]>values[b]?a:b)
     const home=plan.block(peak).doors.keys().next().value
     if(home!==undefined)test.add(home)
   }
 }
 if(theme==='badlands'&&plan.door(137988)?.block.ward===12244)test.add(137988)
 for(const id of test){
   const trip=plan.journey(id,'port'),q=plan.door(id).block.ward
   expect(trip&&trip.legs.some(l=>l.line==='P1'),'failed trip',id)
   if(trip)console.log('journey',id,'region',walks.region[q],'estimate',round(walks.distance[q]),
     'walk',round(trip.walk),'minutes',round(trip.seconds/60),trip.lines.join('/'))
 }
 console.log({theme,added:add.length,landings,homes,lines,checks:test.size,errors:errors.length})
 for(const item of errors.slice(0,20))console.log('FAIL',...item)
 if(errors.length)process.exitCode=1
}
