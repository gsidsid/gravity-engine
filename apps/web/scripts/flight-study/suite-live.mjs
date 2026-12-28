// Node 24. node scripts/flight-study/suite-live.mjs OUT A1 B1 B2 A2
// Four independent wall-route --modes live or native-entry recordings in
// actual launch order. Re-evaluate the frames. Never pool modes or sites.
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {basename,join,normalize} from 'node:path'
import {pathToFileURL} from 'node:url'
import {isDeepStrictEqual as same} from 'node:util'
import {auditEntry} from './native-rate.mjs'
import {liveScorerIdentity,sessionId} from './native-entry.mjs'
import {liveEvidence,pilotEvidence} from './wall-live.mjs'
import {deadlines} from './wall-clock.mjs'

const names=['A1','B1','B2','A2']
const scorer=liveScorerIdentity()
const need=(ok,msg)=>{if(!ok)throw Error(msg)}
const finite=Number.isFinite,vector=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(finite)
const distance=(x,y)=>Math.hypot(...x.map((v,i)=>v-y[i]))
const size=[1280,720]
const hash=o=>createHash('sha256').update(JSON.stringify(o)).digest('hex')
const p95=a=>a.toSorted((x,y)=>x-y)[Math.ceil(.95*a.length)-1]

// The observer runs from the trusted play event through the boundary frame.
// A focus or visibility change in between inputs leaves an extra record.
function foregroundIssue(l,host){
  if(!host.headed)return 'Missing headed launch'
  const {events,end}=l.foreground??{},last=l.frames.at(-1).ms
  const awake=r=>r?.visible===true&&r.focused===true&&finite(r.ms)
  if(!Array.isArray(events)||!awake(end)||end.ms<last)return 'Missing focused end of flight'
  if(!finite(l.origin)||l.origin<host.startedAt-2||l.origin+end.ms>host.endedAt+2)
    return 'Browser clock outside recorded host window'
  if(events.length!==3||events.some((r,i)=>!awake(r)||r.kind!==l.events[i].kind||
    r.stamp!==l.events[i].stamp||r.ms<r.stamp-.2||r.ms>last||i&&events[i-1].ms>r.ms))
    return 'Visibility or focus changed, or observer disagrees with inputs'
}

// A missed slot waits for its first following submission, even if that
// arrives outside the window. A burst cannot repay a previously missed slot.
export function deadlineLag(frames,start,duration,hz){
  const slots=deadlines(frames,start,duration,hz)
  const lag=[]
  let j=0
  for(let i=1;i<=slots.total;i++){
    const stop=i*1000/hz
    if(frames[j].ms-start>stop)lag.push(frames[j].ms-start-stop)
    else{
      lag.push(0)
      while(j<frames.length&&frames[j].ms-start<=stop)j++
    }
  }
  return {...slots,p95LagMs:p95(lag),worstLagMs:Math.max(...lag)}
}

export function scoreLive(host,raw){
  const l=structuredClone(raw)
  const {cpu,cores,ram,platform,version,viewport,site,options,args,warm,build,buildId}=host
  const {frames,before:b,start,duration,gpu,events,mode,launch,errors}=l
  need(Array.isArray(errors)&&!errors.length,errors?.join(' / ')||'No error record')
  const channel=options?.channel??'chromium',entry=mode==='native-entry'
  const query={city:'spaceport',forest:'forest&day=7',dune:'dune'}[site]
  need(cpu&&cores>0&&ram>0&&version&&platform==='darwin'&&['chrome','chromium'].includes(channel)&&
    options&&!options.software&&!options.probe&&!options.terminal&&!options['restore-only']&&
    same(args,['--enable-gpu','--mute-audio','--use-angle=metal'])&&/Apple.*Metal/i.test(gpu)&&
    !/swiftshader|llvmpipe|software/i.test(gpu)&&same([viewport.width,viewport.height],size),'Wrong hardware or probe')
  need(typeof build==='string'&&build.trim()&&(buildId===undefined||/^[a-f0-9]{64}$/.test(buildId))&&
    query&&site===l.site&&l.query===query&&launch?.mission===query.split('&')[0]&&
    Number.isInteger(launch.seed)&&vector(launch.place,2)&&l.armed&&l.done,'Wrong launch, build or scene')
  const entryKey=entry?auditEntry(host,l,basename(build),site).launchKey:null
  if(!entry)need(mode==='live'&&l.clock==='wall / native physics and browser inputs / submission'&&
    host.modes?.includes('live')&&[4,8,12].includes(host.seconds)&&duration===host.seconds*1000&&
    Number.isSafeInteger(warm)&&warm>0&&l.ready>=warm&&!options.crosswind,'Unexpected live clock or warm-up')
  const end=start+duration
  need(finite(start)&&b.ms<=start&&b.t===0&&b.level===2&&b.dest===2&&frames.length>=2&&
    frames.at(-1).ms>=end&&frames.at(-2).ms<end,'Missing boundary frame or invalid start')
  const {runId,browser,scorerId,startedAt,endedAt,session,headed,preload}=host
  const tagged=[session,headed,preload].some(v=>v!==undefined)
  if(tagged||[l.provenance,runId,scorerId,startedAt,endedAt].some(v=>v!==undefined)){
    const tag=tagged?{session,headed,preload}:{}
    need(same(l.provenance,{runId,browser,scorerId,buildId,startedAt,endedAt,...tag})&&browser===channel&&
      sessionId.test(runId)&&(!tagged||(session===null||sessionId.test(session))&&session===(options.session??null)&&
        typeof headed==='boolean'&&typeof preload==='boolean'&&headed===(options.headed===true||preload))&&
      [scorerId,buildId].every(id=>/^[a-f0-9]{64}$/.test(id)),'Missing or mismatched host and log provenance')
    need([startedAt,endedAt].every(Number.isSafeInteger)&&startedAt>0&&endedAt-startedAt>=frames.at(-1).ms-start,
      'Impossible host interval')
  }
  const wall=liveEvidence(l,duration,launch.mission)
  if(wall)wall.pilot=pilotEvidence(l,duration)
  need(!errors.length,errors.join(' / '))
  need(same(l.wall,wall),'Recorded summary disagrees with frames or pilot')
  const [key,out,back]=events
  need(key.kind==='keydown'&&key.ms===start&&out.dy===160&&back.dy===-160&&
    out.stamp>=start&&back.stamp>out.stamp&&Math.abs(back.dest-(2+160/2190))<1e-6&&
    out.ms>start&&back.ms>out.ms&&back.ms<=end&&events.every(e=>finite(e.stamp)&&e.stamp<=e.ms+.2)&&
    [out,back].every(e=>e.kind==='wheel'&&e.target==='space'),'Unexpected camera inputs')
  const inside=frames.filter(f=>f.ms<=end)
  for(const [i,e] of [out,back].entries()){
    const prior=inside.findLast(f=>f.ms<e.ms)??b
    const changed=inside.find(f=>f.ms>=e.ms&&(f.level-e.level)*e.dy>0&&(f.range-prior.range)*e.dy>0&&
      (f.dest-e.dest)*e.dy>0)
    need(e.level===prior.level&&e.dest===prior.dest&&changed&&distance(changed.eye,prior.eye)>.001&&
      changed.ms-e.ms===wall.wheel[i].responseMs,'Wheel did not change actual lens')
  }
  const gaps=[],states=[{t:0,xyz:[...b.focus,b.altitude]}],moving=[]
  // Reversal uses the current level if the previous gesture is still
  // easing out (navigation.scroll). This can cross below level 2. Keep
  // these measurements for diagnosis without claiming a matched sweep.
  const radius=site==='forest' ? 56 : 61,fov=site==='forest' ? .82 : .75
  const near=Math.max(18,.335*radius),reversed=Math.min(back.level,back.dest)-160/2190
  let prior=start
  for(const [i,f] of [b,...frames].entries()){
    const range=f.level<=2?near*(radius/near)**Math.max(0,(f.level-1.72)/.28):radius*(5800/radius)**(f.level-2)
    const u=Math.max(0,Math.min(1,(f.level-1.21)/.79))
    const expected=f.ms<out.ms?2:f.ms<back.ms?2+160/2190:reversed
    need(f.active&&f.whole&&f.covered&&f.lighting&&f.calls>0&&f.lensReady&&
      f.rate==='1'&&!f.impact&&f.cam==='track'&&f.view==='flight'&&
      (!i||f.running&&f.status!=='Paused')&&(site!=='city'||f.port&&f.portShare>=1)&&
      same(f.output,size)&&same(f.render,size)&&vector(f.focus,2)&&vector(f.eye,3)&&
      [f.t,f.ms,f.altitude,f.level,f.dest,f.range,f.fov].every(finite)&&
      Math.abs(f.fov-(1.08+(fov-1.08)*u*u*(3-2*u)))<1e-5&&Math.abs(f.range-range)<.01&&
      Math.abs(f.dest-expected)<1e-6&&f.level>=reversed-1e-6&&f.level<=2+160/2190+1e-6,
      'Invalid scene, camera or native resolution at frame '+(i-1))
    if(!i)continue
    gaps.push(f.ms-prior)
    prior=f.ms
    if(f.ms>end)continue
    const xyz=[...f.focus,f.altitude],prev=states.at(-1)
    if(f.t===prev.t)need(distance(xyz,prev.xyz)<.001,'Movement without physics')
    else{
      need(f.t>prev.t&&f.t-prev.t<=.200001,'Unexpected physics step')
      if(Math.hypot(f.focus[0]-prev.xyz[0],f.focus[1]-prev.xyz[1])>.001)moving.push(f.ms)
      states.push({t:f.t,xyz})
    }
  }
  const final=inside.at(-1),seconds=duration/1000
  const launchKey={mode,capacity:!!options.capacity,site,query,launch,warm,duration,modes:host.modes,entryKey,
    initial:[b.focus,b.altitude,b.eye,b.range,b.fov,b.velocity],course:entry?hash(l.route.points):null}
  const summary={duration,elapsedMs:prior-start,overrunMs:prior-end,firstMs:gaps[0],
    zoom:{outTarget:back.dest,reached:back.level,returnTarget:reversed,last:final.level,
      complete:Math.abs(back.level-back.dest)<.001&&Math.abs(final.level-2)<.001&&Math.abs(final.dest-2)<.001},
    updates:inside.length,submissionsPerSecond:wall.updatesPerSecond,
    advancingPerSecond:wall.advancingUpdates/seconds,movingPerSecond:moving.length/seconds,
    slowestMotionMs:Math.max(...[...moving,end].map((ms,i)=>ms-(moving[i-1]??start))),
    simSeconds:wall.simSeconds,pace:wall.simPerRealSecond,metres:wall.displacementM,along:l.course?.alongM,
    p95Ms:p95(gaps),maxMs:Math.max(...gaps),over100:gaps.filter(x=>x>100).length,
    at30:deadlineLag(frames,start,duration,30),at60:deadlineLag(frames,start,duration,60),
    pilot:wall.pilot,wheel:wall.wheel.map((w,i)=>({...w,stampMs:events[i+1].stamp-start,eventToSubmitMs:w.queueMs+w.responseMs}))}
  const issue=foregroundIssue(l,host)
  return {build:normalize(build),buildId,runId,scorerId,startedAt,endedAt,session,foreground:!issue,foregroundIssue:issue,
    window:finite(l.origin)?{start:l.origin+start,end:l.origin+end,last:l.origin+prior}:undefined,
    identity:hash(frames.map(f=>[f.ms,f.t])),
    device:{cpu,cores,ram,platform,version,channel,viewport,args,gpu,headed,preload},launchKey,summary,states}
}

// Compare all real pilot update times over the common interval. The pilot
// steps are bounded above by 0.2 s. No extrapolation or fitted alignment.
function drift(rows){
  const until=Math.min(...rows.map(r=>r.states.at(-1).t))
  const times=[...new Set(rows.flatMap(r=>r.states.map(s=>s.t).filter(t=>t<=until)))].sort((a,b)=>a-b)
  const cursor=rows.map(()=>1)
  let maxM=0
  for(const t of times){
    const xyz=rows.map(({states},i)=>{
      while(states[cursor[i]].t<t)cursor[i]++
      const b=states[cursor[i]],a=states[cursor[i]-1],w=(t-a.t)/(b.t-a.t)
      return a.xyz.map((v,k)=>v+w*(b.xyz[k]-v))
    })
    for(const a of xyz)for(const b of xyz)maxM=Math.max(maxM,distance(a,b))
  }
  return {until,maxM}
}

export function pairedLive(rows){
  need(rows.length===4,'Expected A1 B1 B2 A2')
  if(rows.some(r=>r.failure))return {status:'incomplete'}
  const [a,b,c,d]=rows
  if(!rows.every(r=>same(r.device,a.device)&&same(r.launchKey,a.launchKey)))return {status:'unmatched launch or device'}
  if(new Set(rows.map(r=>r.identity)).size!==4)return {status:'duplicate capture'}
  const path=drift(rows)
  if(rows.some(r=>!r.runId||!r.buildId||!scorer||r.scorerId!==scorer))
    return {path,status:'archive only',reason:'Missing run or build provenance, or live scorer differs. Individual metrics only.'}
  if(rows.some(r=>!sessionId.test(r.session)||r.foreground!==true))
    return {path,status:'archive only',reason:'Missing session or unverified browser foreground. Individual metrics only.'}
  if(rows.some(r=>r.session!==a.session))return {path,status:'unmatched recording session'}
  if(new Set(rows.map(r=>r.runId)).size!==4)return {status:'duplicate run ID'}
  if(rows.some((r,i)=>i&&r.startedAt<rows[i-1].endedAt))return {status:'overlapping or out-of-order runs'}
  if(a.buildId!==d.buildId||b.buildId!==c.buildId)return {status:'unmatched builds'}
  const result={path,session:a.session,provenance:'matched build and live scorer digests, declared session, browser visibility and focus, host order and distinct run IDs'}
  if(rows.some(r=>!r.summary.zoom?.complete))return {...result,status:'incomplete zoom return'}
  if(path.maxM>1)return {...result,status:'trajectory mismatch'}
  if(rows.some(r=>r.summary.metres<10))return {...result,status:'near-stationary'}
  if(a.buildId===b.buildId)return {...result,status:'same build control'}
  const spread={}
  for(const key of ['submissionsPerSecond','advancingPerSecond','movingPerSecond']){
    const [p,q,r,s]=rows.map(row=>row.summary[key])
    const lead=Math.min(q,r)-Math.max(p,s),repeat=Math.max(Math.abs(s-p),Math.abs(r-q))
    spread[key]={lead,repeat}
  }
  const pairs=[[a,b],[d,c]].map(([base,trial])=>{
    const x=base.summary,y=trial.summary
    return {p95DeltaMs:y.p95Ms-x.p95Ms,pace:y.pace-x.pace,metres:y.metres-x.metres,
      missed30:y.at30.missed-x.at30.missed,missed60:y.at60.missed-x.at60.missed,
      wheelMs:y.wheel.map((w,i)=>w.eventToSubmitMs-x.wheel[i].eventToSubmitMs)}
  })
  const veto=pairs.some(p=>p.p95DeltaMs>0||p.missed30>0||p.missed60>0||p.pace<-.01||p.metres<-1)
  const status=veto?'paired regression':Object.values(spread).some(s=>s.lead<=s.repeat)?'unresolved':'faster submissions and motion in both orders'
  return {...result,spread,pairs,status}
}

export function reportLive(folders){
  const rows=folders.map((folder,i)=>{
    const read=name=>JSON.parse(readFileSync(join(folder,name+'.json'),'utf8'))
    try{
      const choices=['live','entry'].filter(name=>existsSync(join(folder,name+'.json')))
      need(choices.length===1,'Expected one live or entry recording')
      const raw=read(choices[0])
      need(raw.mode===(choices[0]==='live'?'live':'native-entry'),'Wrong recording mode')
      return {order:names[i],folder,...scoreLive(read('host'),raw)}
    }catch(e){return {order:names[i],folder,failure:String(e.message)}}
  })
  return {scorerId:scorer,scope:'Native pilot, trusted input and renderer submissions. No display timings or image equivalence. ABBA requires a shared runner-declared session, a visible and focused browser and nonoverlapping host time order (epoch ms). The session label cannot establish physical host identity or exclusive access. Legacy or unverified data is archival only. The final gap through the boundary submission counts in p95 and maximum. Rates and progress credit only submissions by the fixed deadline. Missed slots wait until the next real submission.',
    rules:'Require four distinct recordings on matched hardware, browser, scene and route. Both wheel movements must finish within 0.001 lens levels of their intended stops. At equal pilot time the 3D path must stay within 1 m. Runs with less than 10 m net travel are treated as near-stationary. Every trial rate must beat every baseline rate beyond the larger repeat spread. Neither pair may increase p95 or missed slots, lose over 0.01 simulation pace or lose over 1 m travel. Pilot and camera latencies reported separately.',
    result:pairedLive(rows),rows:rows.map(({states,...row})=>row)}
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [out,...folders]=process.argv.slice(2)
  need(out&&folders.length===4,'Use OUT A1 B1 B2 A2')
  const report=reportLive(folders)
  if(!out.endsWith('.json'))mkdirSync(out)
  writeFileSync(out.endsWith('.json')?out:join(out,'live.json'),JSON.stringify(report,null,2),{flag:'wx'})
  console.log(JSON.stringify({result:report.result,rows:report.rows.map(r=>r.failure??r.summary.submissionsPerSecond)}))
}
