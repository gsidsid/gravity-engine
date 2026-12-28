// Node 24, from apps/web, with the matching release WASM. No rendering.
// node scripts/flight-study/city-drift-worker.mjs reports-fast-city OUT.json
import {readFileSync,writeFileSync} from 'node:fs'
import {basename,join} from 'node:path'
import {registerHooks} from 'node:module'
import {pathToFileURL} from 'node:url'
import {isDeepStrictEqual as same} from 'node:util'
import {checkpoint} from './native-entry.mjs'
import {analyze,trajectory,limits} from './city-drift.mjs'
import {launchParameters} from '../../src/sandbox/simulation/launch.ts'
import {nextPulse} from '../../src/sandbox/simulation/guidance.ts'
import {offsetOn,seatOf} from '../../src/sandbox/simulation/stations.ts'
import {saveFrame} from '../../src/sandbox/simulation/schema.ts'
import {spin,RADIUS} from '../../src/sandbox/simulation/body.ts'
import {surfaceVelocity,dot,sub} from '../../src/sandbox/simulation/frames.ts'

const need=(ok,why)=>{if(!ok)throw Error(why)}
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
const max=(list,fn)=>Math.max(...list.map(fn))
const min=(list,fn)=>Math.min(...list.map(fn))

// One predeclared coast, from the physical checkpoint at fixed 1/30 s.
// Compare at each real physics time, never by distance to the closest part
// of a curve. A delayed or accelerated vehicle must also stay in the tube.
export function predictedPath(reference,rows) {
  need(reference.length===121&&reference.every((p,i)=>Math.abs(p.t-i/30)<1e-7&&
    Number.isFinite(p.along+p.across+p.altitude)&&p.clearance>0&&!p.impact&&
    (!i||p.along>reference[i-1].along)),'Invalid reference')
  need(rows.length>=2&&rows[0].t===0,'No coast')
  const errors=[]
  const deviations=rows.map((p,i)=>{
    need(p.t>=0&&p.t<=4+1e-7&&(!i||p.t>=rows[i-1].t)&&Number.isFinite(p.along+p.across+p.altitude),
      'Outside predicted time span')
    const idx=Math.min(119,Math.floor(p.t*30))
    const a=reference[idx],b=reference[idx+1],w=Math.min(1,Math.max(0,(p.t-a.t)/(b.t-a.t)))
    const delta=k=>p[k]-(a[k]+(b[k]-a[k])*w)
    const along=delta('along'),across=delta('across'),altitude=delta('altitude')
    const horizontal=Math.hypot(along,across),spatial=Math.hypot(horizontal,altitude)
    if(!(p.clearance>0&&!p.impact&&p.along<=640.1&&(!i||p.along>=rows[i-1].along-.01)))
      errors.push('Unsafe observation at '+p.t)
    if(spatial>limits.corridorM)errors.push('Outside independent 10 m tube at '+p.t)
    return {t:p.t,along,across,altitude,horizontal,spatial}
  })
  if(rows.at(-1).t<limits.minSimS||rows.at(-1).along<limits.minTravelM||
    new Set(rows.map(p=>p.t)).size-1<limits.minStates)errors.push('Insufficient progress')
  return {errors,inside:!errors.length,maxM:max(deviations,d=>d.spatial),
    maxAcrossM:max(deviations,d=>Math.abs(d.across)),deviations}
}

async function install() {
  const {initSync}=await import('../../src/pkg/gravity.js')
  initSync({module:readFileSync(new URL('../../src/pkg/gravity_bg.wasm',import.meta.url))})
  const replies=[]
  globalThis.self={postMessage:r=>{if(r.kind!=='landing')replies.push(r)}}
  // As in pilot-cost.mjs, use the native fallback local city planner. No
  // baked URL fetch. Check actual restored state and replay discrepancies.
  const hooks=registerHooks({load(url,ctx,next){
    if(url.endsWith('/simulation/releasePlans.ts'))return {shortCircuit:true,format:'module',source:'export default {}'}
    return next(url,ctx)
  }})
  try{await import('../../src/sandbox/simulation/flight.worker.ts')}finally{hooks.deregister()}
  return async data=>{
    await self.onmessage({data})
    need(replies.length===1,'Unexpected worker reply count')
    const r=replies.pop()
    need(r.kind==='tick',r.message??'No worker tick')
    return r.tick
  }
}

// Differentiate the exact offsetOn() chart mapping. Project relative air
// and surface velocity onto the same rotating, fixed course axes.
function reading(tick,route){
  const state=tick.craft.state,air=tick.air,env=air?.environment
  const {place}=tick.setup,t=state.time_s
  need(env&&Number.isFinite(air.ground_m),'Missing atmosphere')
  const [x,z]=offsetOn(place,state)
  const dx=Math.cos(route.yaw),dz=Math.sin(route.yaw)
  const c=Math.cos(spin*t),s=Math.sin(spin*t)
  const seat=seatOf(place),turn=([x,y,z])=>[x*c-y*s,x*s+y*c,z]
  const east=turn(seat.east),up=turn(seat.up),north=turn(seat.north)
  const h=dot(state.position_m,up)
  function lateral(v){
    const vh=dot(v,up)
    const vx=(RADIUS*dot(v,east)-x*vh)/h
    const vz=(-RADIUS*dot(v,north)-z*vh)/h
    return vz*dx-vx*dz
  }
  const surface=surfaceVelocity(state)
  const row={t,along:(x-route.x)*dx+(z-route.z)*dz,across:(z-route.z)*dx-(x-route.x)*dz,
    altitude:tick.craft.altitude_m,clearance:tick.craft.altitude_m-air.ground_m,
    impact:!!(tick.craft.impact||air.landed||air.crashed||air.failed||tick.hardware?.failed),
    velocity:state.velocity_m_s,lateralMS:lateral(surface),windMS:lateral(sub(surface,env.relative_air_m_s)),
    airSlipRad:air.airframe?.angle_rad?.[1],dragN:air.airframe?.drag_n,liftN:air.airframe?.lift_n,
    trim:tick.actuators?.trim,brake:tick.systems?.switches?.brake,heading:tick.pose.attitude_xyzw}
  need(Number.isFinite(row.windMS+row.lateralMS+row.clearance)&&row.clearance>0&&!row.impact,'Unsafe pilot state')
  return row
}

async function fly(send,initial,route,steps){
  let tick=await send({kind:'restore',save:structuredClone(initial)})
  const rows=[reading(tick,route)]
  const controls={rate:1,assist:true,steering:false,throttle:1,manual:false}
  for(const dt of steps){
    const {request}=nextPulse(tick,controls,dt,[0,0,0])
    need(Math.abs(request.dt-dt)<1e-8,'Changed pilot command')
    tick=await send(request)
    const row=reading(tick,route)
    need(Math.abs(row.t-rows.at(-1).t-dt)<1e-7,'Partial pilot interval')
    rows.push(row)
  }
  return {rows,final:rows.at(-1),maxAcrossM:max(rows,p=>Math.abs(p.across)),
    minClearanceM:min(rows,p=>p.clearance),windRangeMS:[min(rows,p=>p.windMS),max(rows,p=>p.windMS)],
    firstBreachS:rows.find(p=>Math.abs(p.across)>limits.corridorM)?.t??null}
}

async function study(root,control,trial){
  const initial=analyze(root,control,trial),logs=[]
  for(const {key,diagnostic} of initial.rows){
    if(diagnostic.failure)continue
    const read=name=>JSON.parse(readFileSync(join(root,key,name+'.json')))
    const host=read('host'),l=read('entry')
    const d=trajectory(host,l,basename(host.build))
    logs.push({key,l,d})
  }
  need(logs.length,'No eligible launch')
  const {launch}=logs[0].d
  const {route}=launch
  const send=await install()
  const {setup}=launchParameters('?flight=spaceport','kestrel')
  const tick=await send({kind:'reset',setup})
  need(same(tick.setup.place,launch.launch.place)&&tick.setup.seed===launch.launch.seed,'Wrong planet')
  const initialSave=JSON.parse(JSON.stringify(saveFrame(tick)))
  const {save}=checkpoint(initialSave,'city',route,undefined,!!launch.crosswindDeg)
  const steps=hz=>Array(4*hz).fill(1/hz)
  const natural=await fly(send,save,route,steps(30))
  const course=(flight)=>predictedPath(natural.rows,flight.rows)
  const runs=[]
  for(const {key,l,d} of logs){
    try{
      need(same(d.launch,launch)&&same(d.device,logs[0].d.device),'Different launch or device')
      const posted=l.pilot.filter(q=>q.nextFrame!=null&&l.frames[q.nextFrame].ms<=l.start+l.duration)
      const replay=await fly(send,save,route,posted.map(q=>q.dt))
      need(replay.rows.length===d.states.length,'Missing reply')
      const deltas=replay.rows.map((p,i)=>{
        const f=d.states[i]
        need(Math.abs(p.t-f.t)<1e-7,'Different physics clock')
        return {t:p.t,positionM:Math.hypot(p.along-f.along,p.across-f.across,p.altitude-f.altitude),
          velocityMS:distance(p.velocity,f.velocity),groundM:Math.abs(p.clearance-f.clearance)}
      })
      const positionM=max(deltas,p=>p.positionM),velocityMS=max(deltas,p=>p.velocityMS),groundM=max(deltas,p=>p.groundM)
      const errors=[]
      if(positionM>.001||velocityMS>.001||groundM>.001)errors.push('Replay differs from recorded poses or surfaces by >1 mm or mm/s')
      const tube=predictedPath(natural.rows,d.actual)
      runs.push({key,originalErrors:l.errors,replay,errors,deltas,positionM,velocityMS,groundM,tube})
    }catch(e){runs.push({key,errors:[e.message]})}
  }
  const variants={}
  const alternate=checkpoint(initialSave,'city',route,undefined,!launch.crosswindDeg).save
  const turn=launch.crosswindDeg?'straight':'aim'
  for(const [name,entry,hz] of [['slow',save,5],['mid',save,8],['calm',{...save,weather:0},30],
    [turn+'30',alternate,30],[turn+'5',alternate,5]]){
    try{
      const f=await fly(send,entry,route,steps(hz))
      variants[name]=f
      if(entry===save)f.tube=course(f)
    }catch(e){variants[name]={errors:[e.message]}}
  }
  return {scope:'Independent worker replay. Recorded pilot steps, no graphics, no city package or browser dispatch. The natural reference is fixed 30 Hz from the native survey and recorded initial heading. Calm weather changes the weather column. The alternate heading control switches between 0° (straight) and +2° (aim) from the surveyed line. Neither is a recorded flight. Original failures always stand.',
    crosswindDeg:launch.crosswindDeg,
    strict:initial.strict,original:initial.rows.map(r=>({key:r.key,errors:r.errors,failure:r.diagnostic.failure})),
    limits,natural,runs,variants}
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [root,out,control,trial]=process.argv.slice(2)
  const report=await study(root,control,trial)
  writeFileSync(out,JSON.stringify(report,null,2),{flag:'wx'})
  console.log('Initial heading +'+report.crosswindDeg+'°')
  for(const [k,v] of Object.entries({natural:report.natural,...report.variants}))console.log(k,
    v.errors||{end:v.final.across,peak:v.maxAcrossM,clearance:v.minClearanceM,wind:v.windRangeMS,breach:v.firstBreachS,tube:v.tube?.maxM})
  for(const r of report.runs)console.log(r.key,r.originalErrors,r.errors,r.positionM,r.velocityMS,r.groundM,r.tube?.maxM,r.tube?.errors)
  if(report.runs.some(r=>r.errors.length||r.tube?.errors.length)||Object.values(report.variants).some(v=>v.errors||v.tube?.errors.length))
    process.exitCode=1
}
