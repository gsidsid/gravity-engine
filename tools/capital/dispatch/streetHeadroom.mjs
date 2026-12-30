// Hosted Node 24. Compare all incumbents before and after the optional
// gap offers, audit lane and pad claims including the periodic seam, and
// sweep continuous vehicle poses on the exact #336/#337/#338/#339 routes.
// THEMES=ice node tools/capital/dispatch/streetHeadroom.mjs seatplan/live.json
// FULL=1 audits every route. By default sample an even cross-section of 192.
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
const duty='yield* extraDuty(drivers, count, clocks, line.seed)'
assert(body.includes(offer))
function clock(relief){
 let s=relief?body:insert(body,offer,'')
 if(!relief && s.includes(duty))s=insert(s,duty,'')
 s=insert(s,'const epoch = rnd() * cycle','const epoch = rnd() * cycle;note.target=count')
 s=insert(s,'const { track, id, number, pull, brake, reaction } = plan',
   'const { track, id, number, pull, brake, reaction } = plan;note.calls++;note.steps+=track.mode.length')
 s=insert(s,'let run = schedule(plan, clocks, time, period, share)',
   'note.home++;let run = schedule(plan, clocks, time, period, share)')
 s=insert(s,'if (run.duration > period) continue','if (run.duration > period){note.long++;continue}')
 return compile('function meter(note){'+s+';return timetable}',
   {lane,spec,family,axles,random,cycle,green,amber,phase,walkTime},'(note,wards,line,roads)=>meter(note)(wards,line,roads)')
}
const before=clock(false),after=clock(true)
const describe=drivers=>drivers.map(d=>[d.time,d.period,d.trip.id,d.trip.number,d.trip.duration,d.trip.longest])
const measure=(gen,line,roads)=>{
 const note={steps:0,calls:0,home:0,long:0}
 const g=gen(note,wards,line,roads)
 let yields=0
 const start=performance.now()
 for(;;){
  const turn=g.next()
  if(turn.done)return {rows:turn.value,note,yields,ms:performance.now()-start}
  yields++
 }
}
function separation(a,b) {
 const A=a.p,B=b.p
 const [la,wa,ha]=spec[a.id],[lb,wb,hb]=spec[b.id]
 const x=B.x-A.x,z=B.z-A.z
 if(abs(x)>13||abs(z)>13||B.y>A.y+ha+.48||A.y>B.y+hb+.48)return Infinity
 let gap=-Infinity
 for(const p of [A,B])for(const sign of [0,1]){
   const u=sign?p.dz:p.dx,v=sign?-p.dx:p.dz
   const reach=(body,l,w)=>.5*(l*abs(body.dx*u+body.dz*v)+w*abs(body.dx*v-body.dz*u))
   gap=max(gap,abs(x*u+z*v)-reach(A,la,wa)-reach(B,lb,wb))
 }
 return gap
}
const minAll=a=>a.reduce((v,w)=>min(v,w),Infinity)
const maxAll=a=>a.reduce((v,w)=>max(v,w),-Infinity)
const mean=a=>a.reduce((v,w)=>v+w,0)/max(1,a.length)
const report={theme,routes:0,hot:0,changed:0,hotChanged:0,candidates:0,long:0,lines:network.length,plates:hist(),
 target:0,before:0,after:0,newPeak:0,release:0,paired:0,pads:0,poses:0,near:0,
 poseMinimum:Infinity,minMargin:Infinity,padMargin:Infinity,stopMargin:Infinity,newMargin:Infinity}
const examples=[]
const stats=[]
function gap(drivers,blocks,ward){
 const lanes=[[],[]],order=blocks.concat([...blocks].reverse())
 for(const {time,period,trip:t} of drivers){
   let count=0
   for(let k=0;k<t.track.mode.length;k++)if(t.track.mode[k]===1){
     if(order[count].ward===ward)lanes[Number(count>=blocks.length)].push((time+t.arrival[k]+t.dwell[k])%period)
     count++
   }
 }
 return lanes.map(a=>{
   a.sort((a,b)=>a-b)
   return rnd(maxAll(a.map((t,j)=>(a[j+1]??(a[0]+drivers[0].period))-t)))
 })
}
function inspect(line,index,sites){
 const key=line.blocks[0].ward
 const fail=(reason,...facts)=>flag(reason,key,...facts)
 const stops=new Map()
 for(const {ward} of line.blocks)if(wards[ward][11]&2)
   stops.set(ward,furnish(wards[ward],city,kit,true).filter(s=>s.piece.id.startsWith('shelter ')).map(s=>({at:s.x,side:Math.sign(s.z)})))
 const roads=[false,true].map(back=>carriageway(wards,line,stops,back))
 const [old,now]=index%2?[measure(before,line,roads),measure(after,line,roads)]:[measure(after,line,roads),measure(before,line,roads)].reverse()
 const current=drain(timetable(wards,line,roads))
 assert.deepEqual(describe(now.rows),describe(current))
 assert.deepEqual(describe(current.filter(d=>old.rows.some(v=>v.time===d.time))),describe(old.rows))
 if(!current.length||now.rows.length>now.note.target||current.length<old.rows.length)fail('invalid count')
 if(!current.length)return
 const period=current[0].period
 const hot=sites.length>0
 const fresh=current.filter(d=>!old.rows.some(v=>v.time===d.time))
 if(hot)report.hot++
 if(fresh.length){
   report.changed++
   if(hot)report.hotChanged++
 }
 report.routes++
 report.before+=old.rows.length
 report.after+=current.length
 report.target+=now.note.target
 report.candidates+=now.note.home
 report.long+=now.note.long
 report.newPeak=max(report.newPeak,fresh.length)
 stats.push([old.note.steps,now.note.steps,old.yields,now.yields,old.ms,now.ms,old.note.calls,now.note.calls])
 let margin=Infinity,pad=Infinity,rejected=0
 const order=line.blocks.concat([...line.blocks].reverse())
 const openings=[],passes=order.map(()=>[])
 for(let n=0;n<current.length;n++){
   const driver=current[n],a=driver.trip
   const previous=old.rows.find(v=>v.time===driver.time)
   if(!previous){
     const booked=current.find(d=>d!==driver&&d.trip.speed===a.speed)
     if(a.longest>50)fail('excessive new terminal recovery')
     if(booked){
       if(booked.trip.id!==a.id||booked.trip.track!==a.track||booked.trip.dwell!==a.dwell||
         booked.trip.arrival!==a.arrival||abs((driver.time-booked.time)/cycle-Math.round((driver.time-booked.time)/cycle))>1e-8)
         fail('altered repeat service')
     }else if(![0,4].includes(a.id)||a.track.mode.includes(2))fail('invalid relief duty')
     if(current.some(d=>d!==driver&&d.trip.number===a.number))fail('registration repeated')
     bump(report.plates,code[coachSlot(a.id,a.number,false)])
   }else if(hot||fresh.length){
     for(const k of ['arrival','dwell','speed'])assert.deepEqual(a[k],previous.trip[k])
     if(hot)for(const k of ['x','y','z','dx','dz','distance','mode','gear','claims','wheel'])assert.deepEqual(a.track[k],previous.trip.track[k])
   }
   if(a.duration!==period||driver.period!==period||!(period>0&&period%cycle===0))fail('period mismatch',a.duration,period)
   let crossing=0
   for(let i=0;i<a.track.mode.length;i++){
     if(a.track.mode[i]!==1)continue
     const release=driver.time+a.arrival[i]+a.dwell[i]
     const tick=phase(walkTime(wards[order[crossing++].ward],release))
     passes[crossing-1].push({new:!previous,release,wave:Math.floor(walkTime(wards[order[crossing-1].ward],release)/cycle)})
     report.release++
     if(!(tick>=green-1e-5&&tick<amber-.53999))fail('red release',n,tick)
   }
   if(crossing!==order.length)fail('crossing count',crossing,order.length)
   const next=current[(n+1)%current.length],b=next.trip
   const at=next.time+(n+1===current.length?period:0)
   const head=.91+.032*(b.number%19)
   const slots=[]
   let critical=Infinity,where=''
   if(!(at>driver.time+head))fail('departure order')
   for(let j=0;j<a.track.claims.length;j+=2){
     const end=a.track.claims[j+1],start=b.track.claims[j]
     const leave=driver.time+a.arrival[end]+a.dwell[end]+(a.track.claims[j]>end?period:0)
     const reserve=at+b.arrival[start]-leave
     const slack=reserve-head
     report.paired++
     const turn=j===roads[0].length*2||j+2===a.track.claims.length
     const road=j<roads[0].length*2?roads[0][j/2]:roads[1][j/2-roads[0].length-1]
     if(turn){report.pads++;slots.push(rnd(reserve));pad=min(pad,slack)}
     else if(road?.halt)report.stopMargin=min(report.stopMargin,slack)
     if(fresh.includes(driver)||fresh.includes(next))report.newMargin=min(report.newMargin,slack)
     if(slack<critical){critical=slack;where=turn?'pad':road?.halt??'road'}
     margin=min(margin,slack)
     if(!(slack>=-1e-6))fail('claim',n,j,slack)
   }
   if(Math.min(...slots)<22.5)rejected++
   if(hot)openings.push({plate:a.number,added:!previous,at:rnd(driver.time),hold:rnd(a.longest),gap:rnd(at-driver.time),slots,where,critical:rnd(critical)})
 }
 for(const seq of passes)for(const p of seq)if(p.new){
   let nearby=0
   for(const q of seq)if(q!==p){
     const d=abs(p.release-q.release)%period,gap=min(d,period-d)
     if(gap<12-1e-6&&body.includes(duty))fail('release pressure',gap)
     if((p.wave-q.wave)%(period/cycle)===0)nearby++
     report.closestNew=min(report.closestNew??Infinity,gap)
   }
   if(nearby>=2&&body.includes(duty))fail('platoon on green',nearby+1)
   report.peakNew=max(report.peakNew??0,nearby+1)
 }
 report.minMargin=min(report.minMargin,margin);report.padMargin=min(report.padMargin,pad)
 let clearance=Infinity
 if(hot||fresh.length&&(index%13===0||process.env.SWEEP==='1')){
   const units=current.map(d=>({id:d.trip.id}))
   for(let frame=0;frame<period*8;frame++){
     for(let i=0;i<current.length;i++){
       const unit=units[i]
       const p=unit.p=drive(current[i],frame/8)
       report.poses++
       if(!Number.isFinite(p.x+p.y+p.z+p.dx+p.dz+p.airSpeed+p.wheel+p.grade))fail('travel',frame,i)
       for(let j=0;j<i;j++){
         const d=separation(unit,units[j])
         if(!Number.isFinite(d))continue
         clearance=min(clearance,d)
         report.near++
         if(d<-.001)fail('nominal contact',frame,i,j,d)
       }
     }
   }
   report.poseMinimum=min(report.poseMinimum,clearance)
 }
 if(hot){
   const row={sites,period,obtained:[old.rows.length,current.length,now.note.target],
     calls:[old.note.calls,now.note.calls],attempted:now.note.home,overrun:now.note.long,padsTooTight:rejected,
     margin:rnd(margin),pad:rnd(pad),closest:rnd(clearance),
     gap:sites.map(w=>[gap(old.rows,line.blocks,w),gap(current,line.blocks,w)]),openings}
   examples.push(row)
   console.log('detail',sites,JSON.stringify(row))
 }
}
for(let i=0;i<network.length;i++){
 const line=network[i],sites=line.blocks.map(b=>b.ward).filter(w=>named.has(w))
 if(!sites.length&&i%sample)continue
 inspect(line,i,sites)
}
for(const w of focus)if(!examples.some(s=>s.sites.includes(w)))flag('missing photo',w)
for(const [k,i] of [['waypoints',0],['yields',2],['ms',4],['schedules',6]]){
 const aggregate=j=>{
   const a=stats.map(r=>r[j]).sort((a,b)=>a-b)
   return [rnd(mean(a)),rnd(a[Math.floor(a.length*.5)]),rnd(a[Math.floor(a.length*.95)]),rnd(a.at(-1))]
 }
 report[k]=[aggregate(i),aggregate(i+1)]
}
console.log('sample',JSON.stringify(report))
writeFileSync('streetHeadroom-'+theme+'.json',JSON.stringify({report,examples,flags},null,2))
console.log('issues',flags.length,JSON.stringify(flags.slice(0,8)))
if(flags.length)process.exitCode=1
