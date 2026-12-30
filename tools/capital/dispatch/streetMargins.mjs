// Hosted Node 24. Compare bounded alternatives on the frozen headway overlay.
// THEMES=alpine node tools/capital/dispatch/streetMargins.mjs seatplan/live.json
// Counterfactuals are in memory only. No renderer or altered fixtures.
import {readFileSync,writeFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import assert from 'node:assert/strict'
import {root,library} from '../terrace/load.mjs'
const {sills}=await library('../urban/terraces.ts')
const {openSills,connections}=await library('connectors/survey.ts')
const {inventory,furnish}=await library('../urban/fittings.ts')

const {corridors,carriageway,lane}=await library('../urban/carriageways/plan.ts')
const {drive,timetable}=await library('../urban/carriageways/timetable.ts')

const cycleAPI=await library('../urban/signals/cycle.ts')
const {green,amber,cycle,walkTime,phase}=cycleAPI
const {spec,axles,family}=await library('../urban/fleet/schedule.ts')
const {random}=await library('../land/field.ts')
const {coachSlot,coachworks}=await library('mobility/workshop/identity.ts')
const data=JSON.parse(readFileSync(process.argv[2]??'seatplan/live.json','utf8'))
const city=data.capital??data.site?.capital??data
const {wards}=city
const theme=['alpine','badlands','ice'][city.gate[6]]
if(process.env.THEMES)assert(process.env.THEMES.split(',').includes(theme))
const code=['riva','sweeper','tractor','shuttle','ordo','reefer',...coachworks]
const read=path=>readFileSync(new URL(path+'.ts',root),'utf8')
const compile=(source,deps,returns)=>{
  const body=stripTypeScriptTypes(source.replace(/^export /gm,''))
  return Function(...Object.keys(deps),body+'\nreturn '+returns)(...Object.values(deps))
}
function drain(work){
  let value
  do{value=work.next()}while(!value.done)
  return value.value
}
const rnd=n=>Number.isFinite(n)?+n.toFixed(3):null
const {abs,min,max,hypot}=Math
const hist=()=>Object.create(null)
const bump=(h,k,n=1)=>{h[k]=(h[k]||0)+n}
const flags=[]
function flag(reason,...facts){
  if(flags.length<48)flags.push([reason,...facts])
}
function insert(s,k,b){
  assert.equal(s.split(k).length,2,k)
  return s.replace(k,b)
}

const masks=sills(city)
openSills(connections(city),masks)
const network=drain(corridors(city,masks))
const kit=inventory(theme)
const focus={alpine:[1052,1361,1094,194,202],badlands:[931,424,1798,425],ice:[81,1326,201,298]}[theme]
const named=new Set(focus)
const sample=process.env.FULL==='1'?1:max(1,Math.floor(network.length/(+process.env.ROUTES||192)))
const source=read('urban/carriageways/timetable')
const body=source.slice(source.indexOf('const tau ='),source.indexOf('function pavement(')).replace(/^export /gm,'')
const offer='yield* relief(drivers, count, roads, courses, clocks, line.seed)'
assert(body.includes(offer))

const mean=a=>a.reduce((v,w)=>v+w,0)/max(1,a.length)
const extra="\n// Crossing clocks repeat every 67 s. A second run of the same duty can\n// therefore serve a missed signal cycle without resampling the road or\n// changing the phase of any crossing. Give each vehicle its own registration\n// and prove both neighbouring reservations, including the last turn.\nfunction* extraDuty(drivers: Driver[], count: number, seed: number) {\n  if (!drivers.length || drivers.length >= count) return\n  const period = drivers[0].period\n  if (drivers.length * cycle >= period) return\n  const rnd = random(seed ^ Math.imul(drivers[0].trip.number, 0x4a6f35))\n  const used = new Set<Float32Array>()\n  for (let i = drivers.length - 1; i >= 0 && drivers.length < count && drivers.length * cycle < period; i--) {\n    const a = drivers[i], b = drivers[i + 1] ?? drivers[0]\n    const end = b.time + (i + 1 === drivers.length ? period : 0)\n    const gap = end - a.time\n    if (gap < cycle + 24) continue\n    const lag = cycle * Math.round(gap / (2 * cycle))\n    const first = a.trip.longest < b.trip.longest ? 0 : 1\n    for (const edge of [first, 1 - first]) {\n      const duty = edge ? b.trip : a.trip\n      if (duty.longest > 50 || used.has(duty.speed)) continue\n      const time = edge ? end - lag : a.time + lag\n      let number = 1 + Math.floor(rnd() * 230)\n      while (drivers.some(d => d.trip.number === number)) number = 1 + (number % 230)\n      const trip = { ...duty, number }\n      yield\n      if (time < a.time + separation(a.trip, trip) || time + separation(trip, b.trip) > end) continue\n      drivers.splice(i + 1, 0, { time, trip, period })\n      used.add(trip.speed)\n      break\n    }\n  }\n}\n"
const promoted=body.includes('function* extraDuty(')
const duty=promoted?'yield* extraDuty(drivers, count, clocks, line.seed)':'yield* extraDuty(drivers, count, line.seed)'
const choices=promoted?{base:'',fresh:offer,periodic:duty,freshFirst:offer+';'+duty}:
  {base:'',headway:offer,limited:offer,periodic:duty,periodicFirst:duty+';'+offer,freshFirst:offer+';'+duty}
function clock(key,work){
 let s=insert(promoted?insert(body,duty,''):body,offer,work)
 const limit=!promoted&&['limited','periodicFirst','freshFirst'].includes(key)
 if(limit) {
   s=insert(s,'const farClaim = roads[0].length * 2',
      'if (drivers.length * cycle >= period) return; const farClaim = roads[0].length * 2')
   s=insert(s,'const home = turnSlot(a, b, next, homeClaim)',
      'if (next - a.time < cycle * 1.21) return; const home = turnSlot(a, b, next, homeClaim)')
   s=insert(s,'Math.min(18, 4 + Math.ceil(count * .7))','Math.min(10, 2 + Math.ceil(count * .5))')
   s=insert(s,'while (free.length && drivers.length < count && budget > 0)','while (free.length && drivers.length < count && drivers.length * cycle < period && budget > 0)')
 }
 s=insert(s,'const epoch = rnd() * cycle','const epoch = rnd() * cycle;note.target=count')
 s=insert(s,'const { track, id, number, pull, brake, reaction } = plan',
   'const { track, id, number, pull, brake, reaction } = plan;note.calls++;note.steps+=track.mode.length')
 s=insert(s,'const rnd = random(seed)','note.profiles+=track.mode.length;const rnd = random(seed)')
 s=insert(s,'const points: Waypoint[] = [],','note.courses+=roads[0].length+roads[1].length;const points: Waypoint[] = [],')
 s=insert(s,'let gap = 0','note.pairs+=a.track.claims.length/2; let gap = 0')
 return compile('function meter(note){'+(promoted?'':extra)+s+';return timetable}',
   {lane,spec,family,axles,random,cycle,green,amber,phase,walkTime},'(note,wards,line,roads)=>meter(note)(wards,line,roads)')
}
const modes=Object.keys(choices)
const functions=Object.fromEntries(Object.entries(choices).map(([name,work])=>[name,clock(name,work)]))
const sets=Object.fromEntries(modes.map(name=>[name,{n:0,lines:0,drivers:0,changed:0,steps:0,calls:0,profiles:0,courses:0,pairs:0,
  cycles:0,added:0,filled:0,bunched:0,double:0,peak:0,stops:0,crossings:0,closest:Infinity,worst:0,
  recurring:0,timings:[],yields:0,meanWorst:0,minMargin:Infinity,nearestTurn:Infinity,spots:[]}]))

function check(key,line,sites,note,rows,old,steps,elapsed){
 const r=sets[key],ward=line.blocks[0].ward
 const err=(name,...facts)=>flag(name,key,ward,...facts)
 for(const k of ['steps','calls','profiles','courses','pairs'])r[k]+=note[k]
 r.n++
 r.timings.push(elapsed)
 r.yields+=steps
 r.drivers+=rows.length
 if(rows.length!==old.length)r.changed++
 if(rows.length>note.target||rows.length<old.length||rows.length===0)err('invalid count',rows.length,old.length)
 r.recurring+=rows.length-new Set(rows.map(d=>d.trip.speed)).size
 for(const original of old){
   const d=rows.find(x=>x.time===original.time)
   if(!d||d.trip.number!==original.trip.number||d.trip.id!==original.trip.id||d.period!==original.period)err('missing incumbent')
   else if((sites.length||rows.length>old.length)&&key!=='base'){
     for(const p of ['arrival','dwell','speed'])assert.deepEqual(d.trip[p],original.trip[p])
   }
 }
 const period=rows[0].period
 const blocks=line.blocks.concat([...line.blocks].reverse())
 const calls=blocks.map(()=>[]),pockets=blocks.map(()=>new Uint8Array(period/cycle))
 for(let n=0;n<rows.length;n++){
   const {time,trip:t}=rows[n],next=rows[n+1]??rows[0]
   const end=next.time+(n+1===rows.length?period:0),q=next.trip
   if(t.duration!==period)err('duration mismatch')
   if(!old.some(d=>d.time===time)){
     r.added++
     if(t.longest>50||rows.some(d=>d.time!==time&&d.trip.number===t.number))err('added duty invalid')
   }
   const head=.91+.032*(q.number%19)
   if(end<time+head)err('driver order')
   const a=t.track.claims,b=q.track.claims
   for(let i=0;i<a.length;i+=2){
     const j=a[i+1]
     const leave=time+t.arrival[j]+t.dwell[j]+(j<a[i]?period:0)
     const gap=end+q.arrival[b[i]]-leave-head
     if(!(gap>=-1e-6))err('claim overlap',n,i,gap)
     r.minMargin=min(r.minMargin,gap)
     if(j<a[i])r.nearestTurn=min(r.nearestTurn,gap)
   }
   let k=0
   for(let j=0;j<t.track.mode.length;j++)if(t.track.mode[j]===1){
     const release=time+t.arrival[j]+t.dwell[j],at=walkTime(wards[blocks[k].ward],release)
     const tick=phase(at),bin=Math.floor(at/cycle)
     if(!(tick>=green-1e-5&&tick<amber-.53999))err('red release',n,k,tick)
     r.crossings++
     if(t.dwell[j]>.001)r.stops++
     const slots=pockets[k]
     slots[(bin%slots.length+slots.length)%slots.length]++
     calls[k++].push(release%period)
   }
   if(k!==blocks.length)err('no crossing')
 }
 let worst=0,short=Infinity,addedPeak=0
 for(let i=0;i<blocks.length;i++){
   r.lines++
   const wave=pockets[i]
   for(const v of wave){
     r.cycles++
     if(v)r.filled++
     if(v===2)r.double++
     if(v>2)r.bunched++
     r.peak=max(v,r.peak);addedPeak=max(v,addedPeak)
   }
   const a=calls[i].sort((u,v)=>u-v)
   let hi=0
   for(let j=0;j<a.length;j++){
     const gap=(a[j+1]??a[0]+period)-a[j]
     hi=max(hi,gap)
     short=min(short,gap)
   }
   worst=max(worst,hi)
   r.meanWorst+=hi
 }
 r.worst=max(r.worst,worst)
 r.closest=min(r.closest,short)
 if(sites.length)r.spots.push([sites[0],rows.length,rnd(worst),rnd(short),addedPeak,note.calls,note.pairs])
}
for(let i=0;i<network.length;i++){
 const line=network[i],sites=line.blocks.map(b=>b.ward).filter(w=>named.has(w))
 if(!sites.length&&i%sample)continue
 const stops=new Map()
 for(const {ward} of line.blocks)if(wards[ward][11]&2)
   stops.set(ward,furnish(wards[ward],city,kit,true).filter(s=>s.piece.id.startsWith('shelter ')).map(s=>({at:s.x,side:Math.sign(s.z)})))
 const roads=[false,true].map(back=>carriageway(wards,line,stops,back))
 const runs={}
 for(let j=0;j<modes.length;j++){
   const key=modes[(j+sets.base.n)%modes.length]
   const note={steps:0,calls:0,profiles:0,courses:0,pairs:0}
   const g=functions[key](note,wards,line,roads)
   let steps=0,rows
   const time=performance.now()
   for(;;){
     const r=g.next()
     if(r.done){rows=r.value;break}
     steps++
   }
   runs[key]={note,rows,steps,ms:performance.now()-time}
 }
 if(sites.length){
   const describe=drivers=>drivers.map(d=>[d.time,d.period,d.trip.id,d.trip.number,d.trip.duration,d.trip.longest])
   assert.deepEqual(describe(drain(timetable(wards,line,roads))),describe(runs[promoted?'freshFirst':'headway'].rows))
 }
 for(const key of modes){
   const {note,rows,steps,ms}=runs[key]
   check(key,line,sites,note,rows,runs.base.rows,steps,ms)
 }
}
for(const key of modes){
 const r=sets[key],ms=r.timings.sort((a,b)=>a-b)
 delete r.timings
 r.ms=[mean(ms),ms[Math.floor(ms.length*.5)],ms[Math.floor(ms.length*.95)]].map(rnd)
 r.minMargin=rnd(r.minMargin);r.nearestTurn=rnd(r.nearestTurn)
 r.meanWorst=rnd(r.meanWorst/r.lines)
 r.worst=rnd(r.worst);r.closest=rnd(r.closest)
 console.log(key,JSON.stringify(r))
}
writeFileSync('streetMargins-'+theme+'.json',JSON.stringify({theme,sets,flags},null,2))
console.log('issues',flags.length,JSON.stringify(flags.slice(0,8)))
if(flags.length)process.exitCode=1
