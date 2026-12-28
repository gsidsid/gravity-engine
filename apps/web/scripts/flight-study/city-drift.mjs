// Node 24. node scripts/flight-study/city-drift.mjs reports-fast-city OUT.json [CONTROL [TRIAL]]
// Keep the original straight-line result. A second, separately labelled
// comparison asks whether the same real coast was reached at equal pilot time.
import {readFileSync,writeFileSync} from 'node:fs'
import {join,basename} from 'node:path'
import {pathToFileURL} from 'node:url'
import {isDeepStrictEqual as same} from 'node:util'
import {auditEntry,decision} from './native-rate.mjs'
import {checkEntry,courseEvidence,plansDuring,entryHeading} from './native-entry.mjs'
import {liveEvidence,pilotEvidence} from './wall-live.mjs'

const duration=4000,size=[1280,720]
const need=(ok,msg)=>{if(!ok)throw Error(msg)}
const valid=(a,n)=>a?.length===n&&a.every(Number.isFinite)
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
const angle=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))
// Linear interpolation error for 20 m/s² acceleration over a full 0.2 s
// step can reach 0.1 m. Keep limits explicit. Do not fit a path to the data.
export const limits={corridorM:10,minSimS:1.5,minTravelM:200,minStates:8,maxStepS:.2000001,
  positionM:.5,velocityMS:.5,orientationRad:.001,eyeM:.5,fovRad:.001,level:.002}
const fov=(f)=>Math.abs(f.projection[5]-1/Math.tan(f.fov/2))<.001

// Independently recheck the entirety of each log, including every native
// frame AFTER courseEvidence() stopped annotating. Only a recomputed,
// purely lateral corridor failure can enter this secondary analysis.
export function trajectory(host,source,side) {
  const l=structuredClone(source),{route:r,frames,before:b,start,events,restore,launch,gpu}=l
  const {build,site,warm,options,args,platform,cpu,cores,ram,version,viewport}=host
  need(Array.isArray(l.errors)&&l.done&&l.armed&&l.mode==='native-entry'&&l.duration===duration&&
    l.clock==='wall / native coast / submission'&&l.site==='city'&&l.query==='spaceport'&&
    launch?.mission==='spaceport'&&valid(launch.place,2)&&Number.isInteger(launch.seed),
    l.errors?.join(' | ')||'Incomplete native city trial')
  need(basename(build)===side&&site==='city'&&warm===45&&options?.channel==='chrome'&&
    !options.software&&args?.includes('--use-angle=metal')&&platform==='darwin'&&host.duration===duration&&
    same([viewport.width,viewport.height],size)&&cpu&&cores>0&&ram>0&&version&&
    /Apple.*Metal/i.test(gpu)&&!/SwiftShader|software/i.test(gpu),'Wrong host, build or graphics')
  const end=start+duration
  need(r?.points?.length===121&&r.length===640&&r.evidence?.addresses>0&&valid(r.evidence.ward,2)&&
    Number.isFinite(start)&&restore?.received<=b?.ms&&b.ms<=start&&frames?.length>1&&
    frames.at(-1).ms>=end&&frames.at(-2).ms<=end,'Incomplete surveyed course or wall window')
  const dx=Math.cos(r.yaw),dz=Math.sin(r.yaw)
  need(r.points.every((p,i)=>Math.hypot(p.east-r.x-dx*i*160/30,p.south-r.z-dz*i*160/30)<.001&&
    p.altitude>=Math.max(p.ground,p.roof??-Infinity)+r.margin-1e-5)&&
    restore.altitude===Math.max(...r.points.map(p=>p.altitude)),'Wrong route or restoration height')
  need(events?.length===3&&events[0].ms===start&&events[1].dy===160&&events[2].dy===-160&&
    events.every((e,i)=>e.trusted&&e.ms>=e.stamp&&e.ms<end&&(!i||e.ms>events[i-1].ms)),'Changed input')
  l.errors=[]
  checkEntry(l)
  need(!l.errors.length,l.errors[0])
  const course=courseEvidence(l)
  need(same(l.errors,source.errors)&&same(course,source.course)&&same(l.frames,source.frames)&&
    same(l.before,source.before),'Original course, errors or annotations disagree')
  const wall=liveEvidence(l,duration,launch.mission)
  if(wall)wall.pilot=pilotEvidence(l,duration)
  need(same(l.errors,source.errors)&&same(wall,source.wall)&&same(plansDuring(l),source.planSummary)&&
    wall?.pending===0&&wall.incomplete===0,'Wall, pilot, forecast or readiness mismatch')
  const states=[],actual=[]
  let previous=-.01,breach
  for(const f of [b,...frames]){
    need(same(f.output,size)&&same(f.render,size)&&Number.isFinite(f.ms)&&Number.isFinite(f.t)&&
      f.calls>0&&f.active&&f.whole&&f.covered&&f.lensReady&&f.lighting&&f.port&&
      f.portShare===1&&f.cityExample>0,'Missing active city or rendering at '+f.ms)
    need(valid(f.focus,2)&&valid(f.offset,2)&&valid(f.velocity,3)&&valid(f.eye,3)&&
      valid(f.sight,16)&&valid(f.projection,16)&&fov(f)&&f.fov>0&&f.fov<Math.PI&&
      Number.isFinite(f.level+f.dest+f.range)&&f.range>0&&Math.abs(Math.hypot(...f.eye)-f.range)<.01&&
      angle(f.alpha,b.alpha)<=limits.orientationRad&&Math.abs(f.beta-b.beta)<=limits.orientationRad&&
      f.rate==='1'&&(f===b||f.running),'Invalid or turned camera at '+f.ms)
    const u=f.focus[0]-r.x,v=f.focus[1]-r.z
    const along=u*dx+v*dz,across=v*dx-u*dz
    const p=r.points[Math.max(0,Math.min(120,Math.round(along*120/r.length)))]
    need(along>=previous-.01&&along<=r.length+.1&&!f.impact&&f.altitude>f.ground&&
      distance(f.focus,f.offset)<.1&&Number.isFinite(f.altitude-p.altitude),'Non-lateral course error at '+f.ms)
    previous=along
    if(f.ms>end)continue
    const row={t:f.t,wallMs:f===b?0:f.ms-start,along,across,altitude:f.altitude,
      clearance:f.altitude-f.ground,velocity:f.velocity,eye:f.eye,fov:f.fov,level:f.level,
      status:f.status,city:f.cityExample}
    if(!breach&&Math.abs(across)>limits.corridorM)breach={...row,ms:f.ms}
    actual.push(row)
    const prior=states.at(-1)
    if(prior?.t===row.t){
      need(row.along===prior.along&&row.across===prior.across&&row.altitude===prior.altitude&&
        same(row.velocity,prior.velocity),'Motion without advancing physics')
    }else{
      if(prior)need(row.t>prior.t&&row.t-prior.t<=limits.maxStepS,'Unbounded physics step')
      states.push(row)
    }
  }
  need(same(source.errors,breach?['Invalid or off-course native frame at '+breach.ms]:[]),
    'Failure is not solely the lateral gate')
  need(states.length===wall.advancingUpdates+1,'Physics count mismatch')
  const {focus,offset,altitude,velocity,eye,fov:initialFov,alpha,beta,level,dest,range,sight,projection}=b
  const crosswindDeg=entryHeading(host,l)
  return {device:{cpu,cores,ram,platform,version,gpu,viewport},crosswindDeg,
    launch:{launch,route:r,crosswindDeg,focus,offset,altitude,velocity,eye,initialFov,alpha,beta,level,dest,range,sight,projection},
    states,actual,wall,breach,maxAcrossM:Math.max(...actual.map(s=>Math.abs(s.across))),
    clearanceM:Math.min(...actual.map(s=>s.clearance)),final:states.at(-1)}
}

// Only interpolate geometric coordinates between successive real pilot
// updates. Wall times are reported as observed brackets, never interpolated.
function at(states,t){
  const i=states.findIndex(r=>r.t>=t)
  need(i>=0&&t>=states[0].t,'Extrapolation forbidden')
  const b=states[i],a=states[Math.max(0,i-1)]
  const w=a===b?0:(t-a.t)/(b.t-a.t)
  const mix=(x,y)=>x+(y-x)*w
  return {along:mix(a.along,b.along),across:mix(a.across,b.across),
    altitude:mix(a.altitude,b.altitude),velocity:a.velocity.map((x,j)=>mix(x,b.velocity[j])),
    wallMs:[a.wallMs,b.wallMs]}
}

export function match(a,b){
  need(same(a.launch,b.launch)&&same(a.device,b.device),'Different launch, surveyed course or device')
  const until=Math.min(a.final.t,b.final.t)
  const ta=a.states.filter(s=>s.t<=until),tb=b.states.filter(s=>s.t<=until)
  const times=[...new Set([...ta,...tb].map(s=>s.t))].sort((x,y)=>x-y)
  const samples=times.map(t=>{
    const x=at(a.states,t),y=at(b.states,t)
    const along=x.along-y.along,across=x.across-y.across,altitude=x.altitude-y.altitude
    return {t,x,y,along,across,altitude,position:Math.hypot(along,across,altitude),velocity:distance(x.velocity,y.velocity)}
  })
  // Camera changes are wall-clock events and can straddle a held physics
  // state. Include every observation in both directions. Bound the mismatch
  // using both surrounding actual submissions. Never interpolate a wheel.
  const lens=[]
  for(const [p,q] of [[a,b],[b,a]])for(const r of p.actual){
    if(r.t>until)continue
    const near=q.actual.findLast(s=>s.t<=r.t),far=q.actual.find(s=>s.t>=r.t)
    for(const s of [near,far])lens.push({t:r.t,eye:distance(r.eye,s.eye),level:Math.abs(r.level-s.level),fov:Math.abs(r.fov-s.fov)})
  }
  const max=(rows,k)=>Math.max(...rows.map(s=>Math.abs(s[k])))
  const peak={positionM:max(samples,'position'),velocityMS:max(samples,'velocity'),
    alongM:max(samples,'along'),acrossM:max(samples,'across'),altitudeM:max(samples,'altitude'),
    eyeM:max(lens,'eye'),level:max(lens,'level'),fovRad:max(lens,'fov')}
  const failures=[]
  if(until<limits.minSimS||Math.min(ta.length,tb.length)-1<limits.minStates||
    Math.min(samples.at(-1).x.along,samples.at(-1).y.along)<limits.minTravelM)failures.push('Short overlap')
  if(peak.positionM>limits.positionM||peak.velocityMS>limits.velocityMS)failures.push('Physical path mismatch')
  const matchedTravel=!failures.length
  if(peak.eyeM>limits.eyeM||peak.fovRad>limits.fovRad||peak.level>limits.level)failures.push('Lens disagreement or unresolved wheel timing')
  if(a.breach||b.breach)failures.push('Original lateral gate failed')
  return {until,matchedTravel,failures,peak,samples}
}

export function analyze(root,control='prior',trial='trial'){
  need(control!==trial,'Distinct builds required')
  const work=[]
  const keys=['1-'+control,'1-'+trial,'2-'+trial,'2-'+control]
  const rows=keys.map((key,i)=>{
    const read=name=>JSON.parse(readFileSync(join(root,key,name+'.json'),'utf8'))
    const side=i===0||i===3?control:trial
    let host,source,strict,diagnostic
    try{
      host=read('host');source=read('entry')
      strict=auditEntry(host,source,side,'city')
    }catch(e){strict={failure:e.message}}
    try{
      const d=trajectory(host,source,side)
      need(Boolean(d.breach)===Boolean(strict.failure),'Unexpected strict gate failure')
      work.push({key,d})
      const {launch,device,...report}=d
      diagnostic=report
    }catch(e){diagnostic={failure:e.message}}
    return {key,strict,diagnostic,crosswindDeg:source?.crosswindDeg??0,errors:source?.errors}
  })
  const pairs=[]
  for(let i=0;i<keys.length;i++)for(let j=0;j<i;j++){
    const a=work.find(w=>w.key===keys[j]),b=work.find(w=>w.key===keys[i])
    const label=keys[j]+' vs '+keys[i]
    try{
      need(a&&b,'Missing or invalid observation')
      pairs.push({label,...match(a.d,b.d)})
    }catch(e){pairs.push({label,matchedTravel:false,failures:[e.message]})}
  }
  return {scope:'Diagnostic only. Real submitted frames and worker times. Same-clock positions use bounded linear interpolation. Wall brackets are adjacent distinct submitted states. Wheel timing and framing can differ. An absolute failure always remains a failure. No replacement performance verdict.',
    strict:decision(rows.map(r=>r.strict)),limits,rows,pairs}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [root,out,control,trial]=process.argv.slice(2)
  const result=analyze(root,control,trial)
  writeFileSync(out,JSON.stringify(result,null,2),{flag:'wx'})
  console.log('Original gate:',result.strict)
  for(const {key,strict,diagnostic:d,crosswindDeg} of result.rows)console.log(key,'heading +'+crosswindDeg+'°',strict.failure||'strict pass',d.failure||{
    end:d.final.t,along:d.final.along,maxAcross:d.maxAcrossM,breach:d.breach?.t})
  for(const {label,matchedTravel,failures,peak} of result.pairs)console.log(label,matchedTravel,failures,peak)
}
