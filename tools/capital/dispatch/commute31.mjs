import { readFileSync, writeFileSync } from 'node:fs'
import { library } from '../terrace/load.mjs'
const {clients,estateIndex,familyLimit}=await library('../urban/estates/ledger.ts')
const {decodeSite}=await library('../simulation/sites.ts')
const {commuter}=await library('mobility/journey.ts')
const {address}=await library('../urban/chart.ts')
const {location}=await library('mobility/interchanges.ts')
const {relative}=await library('mobility/doorways.ts')
const {duration,length}=await library('mobility/footsteps.ts')
const gap=(a,b)=>Math.hypot(...a.map((n,i)=>n-b[i]))
const key=r=>r==null?'none':r
const strict=process.env.STRICT==='1'
for(const file of process.argv.slice(2)){
 const raw=decodeSite(readFileSync(file,'utf8')).capital
 const plan=commuter(raw)
 const {city,rail}=plan
 const theme=['alpine','badlands','ice'][city.gate[6]]
 const stats={theme,total:0,errors:0,port:0,job:0,within:0,inbound:0,tram:0,regional:0,lines:0,p1:0,segments:0,turns:0,street:0,invalid:0,discontinuity:0}
 const checks=[],examples={},modes={},times=[],distances=[],sectors=new Map()
 const homes=[],jobs=[],retired=[]
 for(const [i,w] of city.wards.entries()){
  const region=rail.walks.region[i]
  if(!sectors.has(region))sectors.set(region,{living:[],rest:[]})
  const {living,rest}=sectors.get(region)
  for(let j=w[8];j<w[8]+w[9];j++){
   const [,,,,h,f]=address(city,j)
   if(!h){retired.push(j);continue}
   const home=f<3||((f>=16&&f<46||f>=124&&f<familyLimit)&&clients[estateIndex(f)]?.use===0)
   if(home){homes.push(j);living.push(j)}
   else{jobs.push(j);rest.push(j)}
  }
 }
 function flag(msg,...context){
  if(stats.errors<15)console.log('FAIL',msg,...context)
  stats.errors++
 }
 function at(x){
  if(x==='port')return rail.stops[0].at
  const d=plan.door(x)
  return location(d.block.w,...d.at.point)
 }
 function capture(k,trip){
  if(examples[k])return
  const house=trip.from==='port'?trip.to:trip.from
  const {block:q}=plan.door(house)
  const b=trip.legs.find(a=>a.ward===q.ward)
  if(!b)return
  const houses=[]
  for(let j=q.w[8];j<q.w[8]+q.w[9];j++)houses.push([j,...address(city,j)])
  examples[k]={trip,home:house,id:q.ward,ward:q.w,region:rail.walks.region[q.ward],obstacles:q.area.barriers,
   houses,path:b.path.map(p=>relative(q.w,p)),entry:q.entry?.point,sills:[...q.sills.values()].map(s=>s.point)}
 }
 function verify(start,finish,kind){
  stats.total++;stats[kind]++
  const trip=plan.journey(start,finish)
  if(!trip){flag('no journey',start,finish,kind);return}
  if(!Number.isFinite(trip.seconds+trip.metres)||trip.seconds<0||trip.metres<0||
     Math.abs(trip.seconds-duration(trip.legs))>1e-6)flag('cost',start,finish)
  let prior=at(start),p1=false,ride=false,transfer=false,prevLine='',walks=0
  for(const leg of trip.legs){
   const {mode,geometry,path,ward,stops,line}=leg
   modes[mode]=(modes[mode]??0)+1
   const error=gap(prior,path[0])
   stats.discontinuity=Math.max(stats.discontinuity,error)
   if(error>1e-4)flag('gap',error,start,finish,mode,prior,path[0])
   if(geometry!=='reservation'&&Math.abs(length(path)-leg.metres)>1e-5)flag('metres',mode)
   if(!path.every(p=>p.length===3&&p.every(Number.isFinite)))flag('bad point',mode)
   if(mode==='lift'&&Math.hypot(path.at(-1)[0]-path[0][0],path.at(-1)[2]-path[0][2])>1e-5)flag('tilt',start)
   if(mode==='tram')stats.tram++
   if(ward!==undefined){
    const q=plan.block(ward)
    const local=path.map(p=>relative(q.w,p))
    for(let i=1;i<local.length;i++){
     if(!q.area.clear(local[i-1],local[i]))flag('pavement obstructed',ward,start,local[i-1],local[i])
     if(q.area.room(local[i])<0)flag('invalid corner',ward,local[i])
    }
    stats.street+=path.length-1
    walks+=path.length-1
   }
   if(stops){
    const [a,b]=stops
    if(!rail.stops[a].services.some(r=>r.to===b&&r.line===line&&r.mode===mode))flag('line mismatch',a,b,line,mode)
    if((!a||!b)&&geometry==='structure'&&line==='P1')p1=true
    if(mode==='regional'||mode==='coach'||mode==='workbus')ride=true
    if(prevLine&&prevLine!==line){
      if(leg.wait!==65)flag('missed transfer',a,b)
      transfer=true
    }
    prevLine=line
   }
   stats.segments+=path.length-1
   prior=path.at(-1)
  }
  if(gap(prior,at(finish))>1e-4)flag('incomplete',start,finish)
  if((finish==='port'||start==='port')&&!p1)flag('missed P1',start,finish)
  if(ride){stats.regional++;capture('regional',trip)}
  if(p1)stats.p1++
  if(transfer)stats.lines++
  if(trip.legs.some(q=>q.mode==='tram'))capture('cable',trip)
  if(trip.legs.some(q=>q.mode==='lift'))capture('lift',trip)
  if(kind==='within'&&trip.lines.length===0&&walks>=4)capture('court',trip)
  if(kind==='job'&&transfer)capture('job',trip)
  if(kind==='port'){
    times.push(trip.seconds);distances.push(trip.walk)
    if(transfer&&walks>=3&&!ride&&trip.legs.some(l=>l.mode==='bridge'))capture('port',trip)
    if(!ride&&trip.legs[0]?.path.length>=5&&trip.legs[0].ward!==undefined&&plan.block(trip.legs[0].ward).entry)capture('door',trip)
  }
 }
 for(const [region,{living,rest}] of sectors){
   if(!region)continue
   const j=living[Math.floor(living.length/2)]??rest[0]
   if(j===undefined){flag('empty district',region);continue}
   const before=stats.regional
   verify(j,'port','port')
   verify('port',j,'inbound')
   if(stats.regional-before!==2)flag('no interurban',region,j)
 }
 const total=+(process.env.N||96)
 for(let i=0;i<total;i++){
  const j=homes[Math.floor((i+.35)*homes.length/total)]
  const k=jobs[((i+13)*7709)%jobs.length]
  verify(j,'port','port')
  verify(j,k,'job')
  if(i%4===0)verify('port',j,'inbound')
  const q=plan.door(j)?.block
  const closest=q&&Array.from(q.doors.keys()).find(x=>x!==j)
  if(closest!==undefined&&i%2===0)verify(j,closest,'within')
 }
 for(const id of [-1,-1.2,Number.NaN,city.houses.length+(city.frontage?.length??0),...retired]){
  if(plan.journey(id)||plan.journey(id,id))flag('invalid door',key(id))
  stats.invalid++
 }
 if(plan.journey('port','port').seconds!==0||plan.journey(homes[0],homes[0]).metres!==0)flag('diagonal')
 function quantiles(a,unit){
  a.sort((a,b)=>a-b)
  return [.5,.9,1].map(p=>Math.round(a[Math.floor((a.length-1)*p)]/unit))
 }
 Object.assign(stats,{modes,times:quantiles(times,60),foot:quantiles(distances,1),views:Object.keys(examples)})
 const out=file.split('/').at(-1).replace('.json','-trip.json')
 if(process.env.SAVE==='1')writeFileSync(out,JSON.stringify({stats,examples}))
 console.log(JSON.stringify(stats))
 if(strict&&stats.errors)process.exitCode=1
}
