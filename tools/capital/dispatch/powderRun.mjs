// Hosted Node 24 only. Run against seatplan/live.json per capital.
// Air speed must come from the same trajectory as the tyres, including
// during handoff. No estimates from camera deltas or inferred RPM.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {root,library} from '../terrace/load.mjs'
const {streetPlan}=await library('projectors/plan.ts')
const {corridors,carriageway}=await library('../urban/carriageways/plan.ts')
const {drive,timetable}=await library('../urban/carriageways/timetable.ts')
const {inventory,furnish}=await library('../urban/fittings.ts')
const {sills}=await library('../urban/terraces.ts')
const {timetable:regional}=await library('../urban/fleet/servicePath.ts')
const {route,registration,departures}=await library('../urban/motorways/timetable.ts')
const {sections,circulate}=await library('orbits/traffic.ts')
const {orbits}=await library('orbits/survey.ts')
const {interchange}=await library('orbits/interchange.ts')
const raw=JSON.parse(readFileSync(process.argv[2],'utf8'))
const city=streetPlan(raw.capital??raw), {wards}=city
const theme=['alpine','badlands','ice'][city.gate[6]]
const run=f=>{for(;;){const q=f.next();if(q.done)return q.value}}
const modes={},flags=[],dt=.00017
function check(tag,p,before,after){
  const s=modes[tag]??={samples:0,rolling:0,dwell:0,max:0,errors:0,worst:0}
  const speed=p.airSpeed
  const expected=Math.abs(after.wheel-before.wheel)/dt*.5
  const error=Math.abs(speed-expected)
  // The short S-bend samples its true arc with 64 chords. Reject a
  // mismatch larger than 5 cm/s even on the fastest ring transitions.
  if(!(Number.isFinite(speed)&&speed>=-.000001&&speed<65&&error<.05)){
    if(flags.length<15)flags.push({tag,speed,expected,wheel:p.wheel})
    s.errors++
  }
  s.samples++
  if(speed>2)s.rolling++
  if(speed<=.01)s.dwell++
  s.worst=Math.max(error,s.worst)
  s.max=Math.max(speed,s.max)
}
function instant(tag,f,t){check(tag,f(t),f(t-dt),f(t+dt))}
const kit=inventory(theme),list=run(corridors(city,sills(city)))
assert(list.length)
for(let j=0;j<12;j++){
  const line=list[Math.floor((j+.4)*list.length/12)]
  const stops=new Map()
  for(const {ward} of line.blocks)if(wards[ward][11]&2){
    const seats=furnish(wards[ward],city,kit,true)
    stops.set(ward,seats.filter(q=>q.piece.id.startsWith('shelter ')).map(q=>({at:q.x,side:Math.sign(q.z)})))
  }
  const paths=[false,true].map(back=>carriageway(wards,line,stops,back))
  const cars=run(timetable(wards,line,paths))
  for(const driver of cars.slice(0,3)){
    const {time,period}=driver
    for(let i=0;i<121;i++)instant('street',t=>drive(driver,t),time+(i+.667)*period/121)
  }
}
for(const mode of [1,2,3]){
  const line={mode,x:3,z:5,dx:1,dz:0,length:3120,profile:[216,216,234,234,218,216,216],level:[5,14],purpose:mode===3?6:2,from:4,to:8}
  for(const lane of regional(line,2).lanes){
    for(let i=0;i<257;i++){
      const t=-lane.before+(i+.45)*(lane.before+lane.road.duration+lane.after)/257
      instant('regional'+mode,s=>lane.vehicle(3,s),t)
    }
  }
}
function batch(tag,emit,t){
  const key=q=>q.id+'/'+q.number
  const samples=[-dt,0,dt].map(h=>emit(t+h).map(q=>({key:key(q),p:{...q.p}})))
  for(const {key:k,p} of samples[1]){
    function pair(rows){return rows.filter(q=>q.key===k&&Math.hypot(p.x-q.p.x,p.z-q.p.z)<.02)}
    const a=pair(samples[0]),b=pair(samples[2])
    if(a.length===1&&b.length===1)check(tag,p,a[0].p,b[0].p)
  }
}
const paths=(city.motorways??[]).map(r=>route(city,r))
const loops=sections(orbits(city).loops),links=interchange(paths,loops,registration)
const clear={visible:()=>true}
for(const path of paths.slice(0,10)){
  const observe=departures([path],clear,()=>{},()=>{},links)
  for(let i=0;i<6;i++){
    const d=(i/5-.5)*path.length
    const eye={x:path.x+path.c*d,y:path.y,z:path.z-path.s*d}
    batch('express',t=>observe(t,eye),95.44+i*24.226)
  }
}
for(const q of loops.slice(0,12)){
  const eye={x:q.x,z:q.z,y:q.y}
  for(const time of [7.612,94.354,300.18])batch('orbital',t=>{
    const out=[]
    circulate([q],clear,t,eye,out,links)
    return out
  },time)
}
const file=p=>readFileSync(new URL(p+'.ts',root),'utf8')
for(const p of ['urban/carriageways','urban/fleet/service']){
  const code=file(p)
  assert.match(code,/thinInstanceSetBuffer\('motorSpeed',\s*motorSpeed,\s*1,\s*false\)/)
  assert.match(code,/thinInstanceBufferUpdated\('motorSpeed'\)/)
  assert.match(code,/motorSpeed\[\w+\]\s*=\s*p\.airSpeed/)
}
assert.match(file('urban/fleet/service'),/speeds\.set\(motorSpeed\)/)
assert.match(file('urban/carriageways'),/motorSpeed\[k\] = 0/)
console.log({theme,modes,flags})
writeFileSync('powderRun.json',JSON.stringify({theme,modes,flags},null,2))
for(const key of ['street','regional1','regional2','regional3',...(paths.length?['express']:[]),...(loops.length?['orbital']:[])])
  assert.ok(modes[key]?.rolling>0,key+' no rolling samples')
assert.equal(flags.length,0)
