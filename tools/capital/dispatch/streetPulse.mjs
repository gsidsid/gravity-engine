// Hosted, Node 24. No renderer, no edits. Several real street cameras at
// their recorded frame, then four complete 67 s crossing cycles per eye.
// THEMES=ice node tools/capital/dispatch/streetPulse.mjs seatplan/live.json
// Includes city, motorway and orbital drivers. Visibility is a conservative
// multi-ray survey against existing geometry, not a colour/depth render.
import {readFileSync,writeFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import assert from 'node:assert/strict'
import {root,library} from '../terrace/load.mjs'
const {sills}=await library('../urban/terraces.ts')
const {openSills,connections}=await library('connectors/survey.ts')
const {inventory,furnish}=await library('../urban/fittings.ts')
const {capitalBoxes}=await library('../urban/chart.ts')
const {corridors,carriageway,lane}=await library('../urban/carriageways/plan.ts')
const {drive,timetable}=await library('../urban/carriageways/timetable.ts')
const {streetBed}=await library('../urban/carriageways/dispatch.ts')
const cycleAPI=await library('../urban/signals/cycle.ts')
const {green,amber,cycle,walkTime,phase}=cycleAPI
const {spec,axles,family}=await library('../urban/fleet/schedule.ts')
const {random}=await library('../land/field.ts')
const {coachSlot,coachworks}=await library('mobility/workshop/identity.ts')
const {route,departures,registration}=await library('../urban/motorways/timetable.ts')
const {sections,circulate}=await library('orbits/traffic.ts')
const {orbits}=await library('orbits/survey.ts')
const {interchange}=await library('orbits/interchange.ts')
const {ramps}=await library('../urban/fleet/ramp.ts')
const {fall}=await library('../land/curve.ts')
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
// Body-lens moved the first two missions a long way from their initial
// itinerary. These are the final fleet-*-road.json positions in chart
// metres, with proof of the target vehicle at the recorded time.
const photos={
 alpine:[
 ['336-riva',[6305.40121,409.347242,-2055.561821],[6299.891857,408.70424,-2058.272888],.661605,1052,0,40],
 ['337-vesper',[2226.763085,432.6784586,6004.725744],[2228.228825,432.70424,6000.205317],.88537158,1361,10,198],
 ['337-nami',[7303.970926,385.384868,-389.164921],[7298.933678,384.88436,-389.228497],.82191256,1094,11,172],
 ['338-terrace',[-4631.356,361.716,-382.1578],[-4642.97658,362.776,-365.486804],1.018],
 ['339-avenue',[-3472.12342,361.65,2582.94616],[-3466.35071,364.17,2602.5806],1.018]],
 badlands:[
 ['337-vesper',[869.390744,432.6784586,-6017.715643],[865.529866,432.70424,-6014.945033],.88537158,931,10,149],
 ['337-nami',[627.657397,361.384868,5722.558587],[628.074436,360.88436,5727.578943],.82191256,424,11,41],
 ['338-terrace',[7039.5293,409.716,650.1208],[7026.749557,410.776,665.920742],1.018],
 ['339-avenue',[1072.8922,361.65,5514.84349],[1091.42705,364.17,5506.16623],1.018]],
 ice:[
 ['336-riva',[4453.815019,481.347242,-2016.621814],[4456.858539,480.70424,-2011.288912],.661605,81,0,95],
 ['336-ordo',[-897.813527,361.049352,-6199.57918],[-899.642774,360.88436,-6205.476175],.6645385,1326,4,155],
 ['338-terrace',[-3955.7316,337.716,1278.9108],[-3974.720859,338.776,1286.147376],1.018],
 ['339-avenue',[-1590.25115,481.65,-3794.69197],[-1600.89839,484.17,-3812.16972],1.018]],
}[theme]
const masks=sills(city)
const loops=sections(orbits(city).loops)
openSills(connections(city),masks)
const all=drain(corridors(city,masks))
const owner=new Map()
for(const line of all)for(const block of line.blocks)owner.set(block.ward,line)
const paths=(city.motorways??[]).map(road=>route(city,road))
const links=interchange(paths,loops,registration),service=ramps(city,loops,links)
const kit=inventory(theme)
const toLocal=(w,[x,y,z])=>[(x-w[0])*w[6]-(z-w[1])*w[7],y-w[4],(x-w[0])*w[7]+(z-w[1])*w[6]]
const world=(w,x,y,z)=>[w[0]+x*w[6]+z*w[7],w[4]+y,w[1]-x*w[7]+z*w[6]]
const carPoint=p=>[p.x,p.y,p.z]
const eyeWard=from=>{
 let best=Infinity,index=-1
 for(const [i,w] of wards.entries()){
   if(w[10]<4||w[10]>=12)continue
   const [x,y,z]=toLocal(w,from)
   const d=hypot(max(0,abs(x)-w[2]),abs(y-1.65)*5,abs(z))
   if(d<best){best=d;index=i}
 }
 return index
}
const deck=wards.map((w,i)=>i).filter(i=>wards[i][10]>=4&&wards[i][10]<=7)
const missing=deck.filter(i=>!owner.has(i))
console.log({theme,lines:all.length,deck:deck.length,unserved:missing.length})
const span=cycle*4,dt=.5
assert(span>=240)

// Instrument the scheduler, keeping reservation cells, order and random
// stream intact. Compare accepted departures against the public generator.
function annotated(){
  const clock=read('urban/carriageways/timetable')
  let s=clock.slice(clock.indexOf('const tau ='),clock.indexOf('function pavement('))
  s=insert(s,'const epoch = rnd() * cycle','const epoch = rnd() * cycle;note.target=count')
  s=insert(s,'let trip = schedule(plan, clocks, time, period)','note.tries++;let trip = schedule(plan, clocks, time, period)')
  s=insert(s,'if (trip.duration > period) break','if (trip.duration > period){note.longRun++;break}')
  s=insert(s,'if (trip.longest > 50) break','if (trip.longest > 50){note.longHold++;break}')
  s=insert(s,'if (open > time) {','if(open>time){note.follow++;note.shift+=(open-time)')
  s=insert(s,'if (time + separation(trip, drivers[0].trip) > epoch + period) break',
    'if(time + separation(trip,drivers[0].trip)>epoch+period){note.wrap++;break}')
  return compile('function measure(note){'+s.replace(/^export /gm,'')+';return timetable}',
    {lane,spec,family,axles,random,cycle,green,amber,phase,walkTime},'(note,wards,line,roads)=>measure(note)(wards,line,roads)')
}
const noted=annotated()
const book=new Map()
function servicePlan(line){
 const stops=new Map()
 for(const {ward} of line.blocks)if(wards[ward][11]&2)
   stops.set(ward,furnish(wards[ward],city,kit,true).filter(s=>s.piece.id.startsWith('shelter ')).map(s=>({at:s.x,side:Math.sign(s.z)})))
 const roads=[false,true].map(back=>carriageway(wards,line,stops,back))
 const notes={tries:0,longRun:0,longHold:0,follow:0,shift:0,wrap:0}
 const measured=drain(noted(notes,wards,line,roads))
 const actual=drain(timetable(wards,line,roads))
 const describe=list=>list.map(d=>[d.time,d.period,d.trip.number,d.trip.id,d.trip.duration,d.trip.longest])
 assert.deepEqual(describe(measured),describe(actual))
 notes.shift=rnd(notes.shift)
 return {drivers:actual,notes,stops:[...stops]}
}
const heavy=new Set()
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
function roster(ward){
 if(book.has(ward))return book.get(ward)
 const line=owner.get(ward)
 if(!line)return
 const w=wards[ward],{drivers,notes,stops}=servicePlan(line)
 const times=[[],[]],phases=[],plates=[]
 const order=line.blocks.concat([...line.blocks].reverse())
 let waits=0,maxWait=0,bad=0,holds=0,dwell=0,events=0
 for(const {trip,time,period} of drivers){
    const id=coachSlot(trip.id,trip.number,false)
    plates.push([code[id],trip.number,rnd(time),rnd(trip.longest)])
    if(abs(trip.duration-period)>.00001)flag('trip period',ward,time,trip.duration,period)
    let crossing=0
    for(let i=0;i<trip.track.mode.length;i++){
      const duration=trip.dwell[i]
      if(trip.track.mode[i]===3)holds+=duration
      if(trip.track.mode[i]!==1)continue
      const block=order[crossing]
      const index=crossing++<line.blocks.length?0:1
      if(block.ward!==ward)continue
      const drop=time+trip.arrival[i]+duration
      const release=phase(walkTime(w,drop))
      if(release<green-.001||release>amber+.001)bad++
      phases.push(rnd(release));events++
      if(duration>.01){waits++;dwell+=duration;maxWait=max(maxWait,duration)}
      times[index].push((drop%period+period)%period)
    }
    assert.equal(crossing,order.length)
 }
 const period=drivers[0]?.period??0
 const gaps=times.map(a=>{
   a.sort((a,b)=>a-b)
   const v=a.map((t,j)=>(a[j+1]??a[0]+period)-t)
   return {gap:[rnd(minAll(v)),rnd(mean(v)),rnd(maxAll(v))],releases:a.map(rnd)}
 })
 let nearest=Infinity,rear=Infinity,overlaps=0,pairs=0,checks=0,holdCount=0
 const shown=()=>drivers.map(d=>({id:d.trip.id}))
 const cars=shown()
 const testDuration=max(period,span)
 if(!heavy.has(line)){
   heavy.add(line)
   for(let i=0;i<8*testDuration;i++){
     const t=i*.125
     for(let k=0;k<drivers.length;k++)cars[k].p=drive(drivers[k],t)
     for(let k=0;k<cars.length;k++){
       const a=cars[k],p=a.p
       checks++
       if(!Number.isFinite(p.x+p.y+p.z+p.dx+p.dz+p.airSpeed))flag('travel nonfinite',ward,k,t)
       if(abs(p.airSpeed)<.12)holdCount++
       for(let j=0;j<k;j++){
         const b=cars[j],q=b.p
         const clearance=separation(a,b)
         if(!Number.isFinite(clearance))continue
         pairs++;nearest=min(nearest,clearance)
         if(p.dx*q.dx+p.dz*q.dz>.966&&abs(p.dx*(p.z-q.z)-p.dz*(p.x-q.x))<2.2)rear=min(rear,clearance)
         if(clearance<-.01){
            if(overlaps++===0)flag('same-line intersecting nominal boxes',ward,t,k,j,rnd(clearance))
         }
       }
     }
   }
 }
 const result={ward,use:w[10],masks:masks[ward],seed:line.seed,length:rnd(line.length),width:w[3],half:w[2],blocks:line.blocks.length,
   stops:stops.filter(([i])=>i===ward),trunk:line.trunk,period,notes,plates,accepted:drivers.length,
   perLaneHour:rnd(3600*drivers.length/(period||1)),perLaneKm:rnd(500*drivers.length/line.length),
   clocks:{green,amber,events,phases,bad,waits,waitSeconds:rnd(dwell),maxWait:rnd(maxWait),terminalSeconds:rnd(holds),gaps},
   checks,pairs,standstill:rnd(holdCount/max(1,checks)),nearest:rnd(nearest),rear:rnd(rear),overlaps}
 if(bad)flag('release outside green',ward,bad)
 book.set(ward,result)
 return result
}

// Run the actual chart-to-nearest dispatcher. Observe the issue queue
// before the first view and again once every candidate has a timetable.
const stamp=new WeakMap()
const engine=read('urban/carriageways/dispatch')
const raw=engine.slice(engine.indexOf('export function* dispatch('))
const issue=compile(insert(insert(raw,'for (const street of local) {','observe(local,pending);for (const street of local) {'),
     'const p = drive(driver, time)','const p = drive(driver, time);stamp.set(p,street.line)'),
     {inventory,furnish,corridors,carriageway,sills,drive,timetable,streetBed,stamp,observe:(rows,pending)=>monitor(rows,pending)},'dispatch')
let monitor=()=>{}
const batch=read('urban/carriageways')
const excerpt=(a,b)=>{const i=batch.indexOf(a),j=batch.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return batch.slice(i,j)}
const group=compile(excerpt('const limits =','// Stationary vehicles')+
  'function decide(visible,models){'+excerpt('let close = 0','if(standing){')+';return [close,mid,far]}',
  {coachSlot},'decide')
// Fully resident LOD budget. park() appends behind submitted moving
// vehicles. Contact receives only submissions inside the actual 226 m cutoff.
const castMap=new Set(),drawMap=new Map(),casterCounts=code.map(()=>0)
const models=code.map((_,i)=>[0,1,2].map(lod=>({
 cast(v){if(casterCounts[i]++<12)castMap.add(v)},
 submit(v){if(drawMap.has(v))flag('duplicated draw',i);drawMap.set(v,lod)}
})))
function draw(cars){
 castMap.clear();drawMap.clear();casterCounts.fill(0)
 return group(cars,models)
}
// Streets.visible uses the observer frustum expanded by prototype radius,
// 35 m and .055 * camera range. Here the chart tangent falls at the eye.
const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const unit=a=>{const d=hypot(...a);return a.map(e=>e/d)}
const cross=(a,b)=>[a[1]*b[2]-b[1]*a[2],a[2]*b[0]-b[2]*a[0],a[0]*b[1]-b[0]*a[1]]
function camera(from,at,lens){
 const fy=Math.tan(lens*.5),fx=fy*16/9,ex=hypot(1,fx),ey=hypot(1,fy)
 const forward=unit(minus(at,from)),right=unit(cross(forward,[0,1,0])),up=cross(right,forward)
 const clip=(x,y,z,r=0,guard=false)=>{
   const a=x-from[0],b=z-from[2]
   const d=[a,y-from[1]-fall(hypot(a,b)),b],p=dot(d,forward)
   const pad=r+(guard?35+.055*hypot(...d):0)
   return p>max(-pad,.04-pad)&&abs(dot(d,right))<fx*p+ex*pad&&abs(dot(d,up))<fy*p+ey*pad
 }
 return {visible:(x,y,z,r)=>clip(x,y,z,r,true),clip}
}
// StationBox surveys are conservative at street openings. Separate
// survey occlusion and the angular test. Skip a volume enclosing the
// eye, or a service wing's outer rectangle would hide the entire street.
const activeBoxes=(from,ward)=>{
 const x=from[0],z=from[2],w=wards[ward]
 const blocks=[],near=[],items=[],touched=[]
 const add=(box,type,name)=>{
   const [a,b,u,v,h,d,c,s]=box
   if(!(u>0&&v>0&&d>0)||h>from[1]+5||h+d<from[1]-190)return
   if(!Number.isFinite(c+s))return
   const [l,y,q]=toLocal(box,from)
   const dist=hypot(max(0,abs(l)-u),max(0,abs(q)-v))
   if(dist>234)return
   if(abs(l)<u&&abs(q)<v&&y>0&&y<d){touched.push(name);return}
   const row={a,b,u,v,h,d,c,s,l,y,q,dist,name}
   if(type===2)items.push(row)
   else{
     blocks.push(row)
     if(h+d>w[4]+.045&&h<w[4]+4.1)near.push(row)
   }
 }
 for(const {box} of capitalBoxes(city,false,{x,z,radius:248}))add(box,0,box.length>8?'lot'+box[8]:'structure')
 for(const {piece:p,x,y,z,turn} of furnish(w,city,kit)){
   const [u,h,v]=world(w,x,y,z)
   const c=Math.cos(turn*Math.PI*.5),s=Math.sin(turn*Math.PI*.5)
   add([u,v,p.width*.5,p.depth*.5,h,p.height,c*w[6]-s*w[7],c*w[7]+s*w[6]],2,p.id)
 }
 for(const list of [blocks,near,items])list.sort((a,b)=>a.dist-b.dist)
 return {blocks,near,items,touched}
}
function blocked(list,from,to){
 const ax=to[0]-from[0],ay=to[1]-from[1],az=to[2]-from[2],maxD=hypot(ax,az)
 for(const box of list){
   const {l,y,q,c,s,d,dist,u,v}=box
   if(dist>maxD+.01)break
   if(y+max(0,ay)<0||y+min(0,ay)>d)continue
   let lo=.0002,hi=.9995
   const dx=ax*c-az*s,dz=ax*s+az*c
   if(abs(dx)<1e-8){if(abs(l)>u)continue}
   else {const k=-l/dx,e=abs(u/dx);lo=max(lo,k-e);hi=min(hi,k+e)}
   if(hi<lo)continue
   if(abs(dz)<1e-8){if(abs(q)>v)continue}
   else {const k=-q/dz,e=abs(v/dz);lo=max(lo,k-e);hi=min(hi,k+e)}
   if(hi<lo)continue
   if(abs(ay)>1e-8){const k=(d*.5-y)/ay,e=abs(d*.5/ay);lo=max(lo,k-e);hi=min(hi,k+e)}
   if(hi>=lo)return box.name
 }
 return ''
}
function footprint(car,from){
 const {p,id}=car,[l,u,h]=spec[id],box=[p.x,p.z,l*.5,u*.5,p.y,h,p.dx,-p.dz]
 const a=toLocal(box,from)
 return {car,l:a[0],y:a[1],q:a[2],c:p.dx,s:-p.dz,u:box[2],v:box[3],d:h,dist:max(0,Math.sqrt(car.range)-l*.6),name:'vehicle'}
}
function rays(car,from,cam,boxes,others,balanced){
 const {p,id}=car,[l,w,h]=spec[id]
 if(!cam.clip(p.x,p.y+h*.5,p.z,l*.61))return 0
 const stat=balanced?boxes.near:boxes.blocks
 let view=0
 for(const [u,v,y] of [[0,0,.53],[.37,.28,.48],[-.37,.28,.48],[-.37,-.28,.51],[.37,-.28,.51],[0,0,.85],[0,0,.24]]){
   const pt=[p.x+u*l*p.dx+v*w*p.dz,p.y+y*h+u*l*p.grade,p.z+u*l*p.dz-v*w*p.dx]
   if(!cam.clip(...pt))continue
   view=max(view,1)
   if(blocked(stat,from,pt))continue
   view=max(view,2)
   if(blocked(boxes.items,from,pt))continue
   view=max(view,3)
   if(!balanced)return 4
   if(!blocked(others,from,pt))return 4
 }
 return view
}
function onWard(p,w){
 const [x,y,z]=toLocal(w,carPoint(p))
 return abs(x)<w[2]+.5&&abs(y)<.4&&abs(z)<7
}
const crossing=(w,p)=>toLocal(w,carPoint(p))[0]
function longestGap(tally){
 let streak=0,peak=0
 for(const x of tally){streak=x?0:streak+1;peak=max(peak,streak)}
 return rnd(peak*dt)
}
function countStats(series){
 return {mean:rnd(mean(series)),empty:rnd(series.filter(x=>!x).length/series.length),peak:maxAll(series),longestEmpty:longestGap(series)}
}

const cache=new Map()
function snapshot([title,from,at,fov,known,expected,number],ward){
 const w=wards[ward],line=owner.get(ward)
 const cam=camera(from,at,fov),blocks=activeBoxes(from,ward)
 const eye={x:from[0],y:from[1],z:from[2]}
 const express=departures(paths,cam,()=>{},()=>{},links)
 let pool=[],ready=false
 monitor=(rows,pending)=>{pool=rows;ready=!pending&&rows.every(s=>s.drivers)}
 const traffic=drain(issue(city,theme,cam,masks))
 const settle=[]
 for(let i=0;i<6500&&!ready;i++){
   const v=traffic(0,eye)
   const found=pool.find(s=>s.line.blocks.some(b=>b.ward===ward))
   settle.push([v.length,pool.length,pool.filter(s=>s.drivers).length,!!found?.drivers])
 }
 assert(ready,'warm-up starved at '+title)
 const choice=pool.findIndex(s=>s.line.blocks.some(b=>b.ward===ward))
 const nearDrivers=choice>=0?pool[choice].drivers:[]
 const detail=roster(ward)
 if(detail&&choice>=0)assert.equal(detail.accepted,nearDrivers.length)
 const counts={},exposure=hist(),models=hist(),outside=hist(),phases={red:[],green:[]},samples={}
 const capture=(key,n)=>{(counts[key]??=[]).push(n)}
 const view=(key,n)=>{bump(exposure,key,n)}
 let target=expected===undefined,peakQueue=0,totalPairs=0,totalLine=0,rawMin=Infinity,fullMin=Infinity
 let overlap=0,occludedContacts=0,occludedCasts=0,lowerBodies=0,lowerClear=0,hiddenLamps=0,eligibleLamps=0
 const lowSample=[]
 for(let k=0;k<span/dt;k++){
   const time=k*dt
   const local=traffic(time,eye),through=express(time,eye)
   circulate(service?.through??loops,cam,time,eye,through,links)
   service?.update(time,eye,cam,through)
   const ordered=local.concat(through).sort((a,b)=>a.range-b.range)
   const [d2,d1,d0]=draw(ordered)
   const layer=ordered.filter(car=>car.local&&car.range<=196**2&&abs(car.p.y-w[4])<4)
   const moving=layer.filter(v=>abs(v.p.airSpeed)>.2)
   const wardCars=layer.filter(v=>onWard(v.p,w))
   const queued=wardCars.filter(v=>v.p.airSpeed<.15&&abs(abs(crossing(w,v.p))-16.12)<7)
   const laneLine=wardCars.filter(v=>abs(crossing(w,v.p))<44)
   const signal=phase(walkTime(w,time))
   const state=signal>=green&&signal<amber?'green':'red'
   let inFrame=0,unobstructed=0,throughGaps=0,visible=0,visibleMoving=0,front=0,nearby=0,other=0
   peakQueue=max(peakQueue,queued.length)
   const frame=[]
   const bodies=[]
   const near=ordered.filter(v=>v.range<196**2)
   for(const v of near){
     if(!drawMap.has(v))view('culledNearby',1)
     if(v.range<47**2&&drawMap.get(v)===2)view('close',1)
     if(abs(v.p.y-w[4])<4&&cam.clip(v.p.x,v.p.y+1,v.p.z,4.8)&&drawMap.has(v))
       bodies.push(footprint(v,from))
   }
   bodies.sort((a,b)=>a.dist-b.dist)
   for(let i=0;i<near.length;i++){
     const v=near[i],p=v.p
     if(!drawMap.has(v))continue
     for(let j=0;j<i;j++){
       const other=near[j]
       if(!drawMap.has(other))continue
       const q=separation(v,other)
       if(!Number.isFinite(q))continue
       totalPairs++
       rawMin=min(rawMin,q)
       if(abs(p.y-w[4])<4)fullMin=min(fullMin,q)
       if(q<-.01){
         if(overlap++===0)flag('local envelope',title,time,rnd(q),v.id,other.id,carPoint(v.p),carPoint(other.p))
       }
     }
     if(p.y+spec[v.id][2]<w[4]-.1){
       lowerBodies++
       const masked=blocked(blocks.blocks,from,[p.x,p.y+spec[v.id][2]*.6,p.z])
       if(masked){
         occludedContacts++
         if(castMap.has(v))occludedCasts++
         if(i<12&&v.range<156**2)hiddenLamps++
         if(!k&&lowSample.length<3)lowSample.push([rnd(Math.sqrt(v.range)),rnd(p.y-w[4]),masked])
       }else if(cam.clip(p.x,p.y+1,p.z,4.8))lowerClear++
       continue
     }
     if(i<12&&v.range<156**2)eligibleLamps++
     if(abs(p.y-w[4])>=4)continue
     if(!v.local){if(cam.clip(p.x,p.y+1,p.z,4.8))other++;continue}
     const id=coachSlot(v.id,v.number,false)
     const reading=rays(v,from,cam,blocks,bodies.filter(o=>o.car!==v),true)
     const speed=abs(p.airSpeed)
     if(k===0&&id===expected&&number===v.number&&hypot(p.x-at[0],p.z-at[2])<.19&&abs(p.y-at[1])<2)target=true
     if(reading>=1)inFrame++
     if(reading>=2)unobstructed++
     if(reading>=3)throughGaps++
     if(reading>=4){
       visible++
       if(speed>.2)visibleMoving++
       if(v.range<80**2)front++
       bump(models,code[id])
       if(v.range<36**2)nearby++
       const axis=p.dx*w[6]-p.dz*w[7]
       bump(outside,abs(axis)>.89?(axis>0?'+':'-'):'turn')
       if(stamp.get(p)===pool[choice]?.line)totalLine++
     }
     if((k===0||reading===4)&&frame.length<12)frame.push([code[id],v.number,rnd(Math.sqrt(v.range)),rnd(crossing(w,p)),rnd(speed),reading,drawMap.get(v)])
   }
   capture('wardWithin196',wardCars.length);capture('within44',laneLine.length)
   capture('nearLocal',layer.length);capture('moving',moving.length)
   capture('projected',inFrame);capture('surveyClear',unobstructed);capture('furnished',throughGaps)
   capture('visible',visible);capture('movingVisible',visibleMoving);capture('within80',front);capture('within36',nearby)
   capture('parallelExpress',other);capture('queued',queued.length)
   capture('contactEligible',near.length);capture('cast',castMap.size)
   capture('hi',d2);capture('mid',d1);capture('lo',d0)
   phases[state].push(visible)
   if(!k)samples.initial={signal:rnd(signal),state,visible,frame,lowSample}
   if(!samples.next&&visible&&time>0)samples.next={time,state,visible,frame}
   if(!samples.peak||samples.peak.visible<visible)samples.peak={time,state,visible,frame}
 }
 if(!target)flag('unmatched original body',title,expected,number)
 const summary={title,ward,use:w[10],width:w[3],length:w[2]*2,eye:toLocal(w,from).map(rnd),at:toLocal(w,at).map(rnd),fov,
   scheduled:!!line,route:line?.seed,rank:choice,pool:pool.length,drivers:nearDrivers.length,
   blockedByEye:blocks.touched,boxes:blocks.near.length,items:blocks.items.length,
   initialQueue:settle[0],updatesToTarget:settle.findIndex(a=>a[3])+1,readyAt:settle.length,photoMatched:target,
   summary:Object.fromEntries(Object.entries(counts).map(([k,v])=>[k,countStats(v)])),
   signals:{green:countStats(phases.green),red:countStats(phases.red),peakQueue},models,headings:outside,exposure,
   shadowBudget:{lowerBodies,lowerClear,occludedContacts,occludedCasts,hiddenLamps,eligibleLamps},
   collision:{overlap,pairs:totalPairs,allMin:rnd(rawMin),nearMin:rnd(fullMin)},totalLine,samples}
 console.log(title,JSON.stringify({ward,use:w[10],rank:choice,schedule:[nearDrivers.length,detail?.notes.target],
   initial:samples.initial.visible,expected,matched:target,warm:summary.updatesToTarget,eyes:summary.eye,
   projected:summary.summary.projected,visible:summary.summary.visible,main:summary.summary.within80,
   moving:summary.summary.movingVisible,lowerBlocked:occludedContacts,castsBelow:occludedCasts,overlap}))
 cache.set(title,summary)
}
for(const photo of photos){
 const [title,from]=photo
 const i=photo[4]??eyeWard(from)
 const w=wards[i]
 const [u,,v]=toLocal(w,from)
 const ahead=u<0?1:-1
 const bank=v<0?-1:1
 const position=min(w[2]-12,max(12-w[2],u))
 snapshot(photo,i)
 snapshot([title+'-street',world(w,position,1.65,7.1*bank),world(w,position+ahead*56,1.42,0),1.018],i)
}
for(const [ward,r] of book)console.log('service',ward,JSON.stringify({length:r.length,blocks:r.blocks,trunk:r.trunk,period:r.period,
  requested:r.notes,issued:r.accepted,perLaneHour:r.perLaneHour,perLaneKm:r.perLaneKm,stopped:r.standstill,
  gaps:r.clocks.gaps.map(v=>v.gap),bad:r.clocks.bad,nearest:r.nearest,rear:r.rear,overlaps:r.overlaps}))
const result={theme,span,dt,all:all.length,missing,rows:[...book.values()],cameras:[...cache.values()],flags}
writeFileSync('streetPulse-'+theme+'.json',JSON.stringify(result,null,2))
console.log(theme,'samples',cache.size*span/dt,'issues',flags.length,JSON.stringify(flags.slice(0,8)))
if(flags.length&&process.env.STRICT==='1')process.exitCode=1
