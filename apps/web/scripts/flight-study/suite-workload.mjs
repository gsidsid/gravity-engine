// Node 24. Retain the measured frame rate. A correction is diagnostic,
// requires a separate placebo campaign and cannot change a timing verdict.
// node scripts/flight-study/suite-workload.mjs DIR [--control AAAA] --out NEW
// or ... --live A1 B1 B2 A2 --out NEW
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs,isDeepStrictEqual as same} from 'node:util'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {suiteReport} from './suite-report.mjs'
import {scorerIdentity} from './suite-identity.mjs'
import {clockRange,version} from './suite-capacity.mjs'
import {median,mean} from './suite-score.mjs'

const need=(v,m)=>{if(!v)throw Error(m)}
const read=(dir,key)=>JSON.parse(readFileSync(join(dir,key+'.json'),'utf8'))
const finite=Number.isFinite
const positive=x=>finite(x)&&x>0
const fmt=(v,d=2)=>finite(v)?v.toFixed(d):'—'
const ratio=(a,b)=>Math.max(a,b)/Math.min(a,b)
const span=a=>[Math.min(...a),Math.max(...a)]
const pct=x=>finite(x)?fmt(x*100,1)+'%':'—'
const geo=a=>Math.exp(mean(a.map(x=>Math.log(x))))
const high=x=>Math.max(...x)
const needsCPU='Uncalibrated or invalid CPU reference'
export const analysisId=createHash('sha256').update(readFileSync(new URL(import.meta.url))).digest('hex')

// Use deltas only for matching, visible process identities. A measurement
// narrower than a sample gets its overlap weight, never an invented value
// for a missing counter. Integrated process times can exceed a frame's wall
// time because many threads and cores contribute. Not a GPU time estimate.
export function observed(watch,from,to,n){
  if(!watch?.samples?.length||!positive(to-from)||!positive(n))return null
  const chrome=watch.schema===2
  const roles={renderer:0,browser:0,graphics:0,other:0,node:0}
  let suspect=false,longestMs=0,lost=0,sourceBusy=0,sourceAll=0,joining=0
  let cores,lower=0,upper=0
  let covered=0,runner=0,outside=0,checked=0,knownBusy=0,knownMs=0,turnover=0,border=0,quality=true
  let last=-Infinity
  for(const s of watch.samples){
    const {fromEpochMs:a,toEpochMs:b,elapsedMs:dt,runnerCpuMs:r,externalCpuMs:e,system,coverage:c}=s
    if(!finite(a)||!finite(b)||!positive(b-a)||a<last||!positive(dt)||Math.abs(b-a-dt)>Math.max(8,.03*dt))return null
    last=b
    const overlap=Math.min(to,b)-Math.max(from,a)
    if(overlap<=0)continue
    const weight=overlap/(b-a)
    if(weight<1)border+=overlap
    const total=system?.busyMs+system?.idleMs
    const valid=positive(system?.cpus)&&finite(total)&&system.busyMs>=0&&system.idleMs>=0&&
        Math.abs(total/(dt*system.cpus)-1)<=.25
    if(valid){
      knownMs+=overlap
      knownBusy+=system.busyMs*weight
    }
    const late=!s.probeMs?.length||!s.probeMs.every(t=>finite(t)&&t>=0)||high(s.probeMs)>.25*dt
    if(!late)longestMs=Math.max(longestMs,...s.probeMs)
    const missing=chrome?s.issue||c?.method!=='chromium'||!c.stableRenderer||!c.stableBrowser||
       !c.stableGraphics||c.exits||(c.joins&&(!finite(c.joinedMs)||c.joinedMs<0||c.joinedMs>.10*total))||
       !s.parts||!finite(s.residualMs)||
       Object.keys(roles).some(k=>!finite(s.parts[k])||s.parts[k]<0)||
       Math.abs(Object.keys(roles).reduce((x,k)=>x+s.parts[k],0)-r)>.001||
       Math.abs(s.residualMs-(system?.busyMs-r))>.001||Math.abs(e-Math.max(0,s.residualMs))>.001:
       !c?.external||!c.rootSeen?.every(Boolean)||!positive(c.quantumMs)||c.quantumMs>20||
       c.malformed?.some(Boolean)||s.warnings?.some(Boolean)
    if(!valid||!finite(r)||r<0||!finite(e)||e<0||!c||c.runner<2||missing||
       c.resets||c.reparents||c.unassigned||late){
      quality=false;lost+=overlap;continue
    }
    if(chrome)for(const k of Object.keys(roles))roles[k]+=s.parts[k]*weight
    if(chrome&&c.joins)joining+=c.joinedMs
    // Keep the proportional point estimate for the table. The counters
    // don't say *where* within the delta the residual ran. It could all
    // fall on either side of a case boundary, up to the CPU time available
    // there. Allow the larger of reported ticks and nominal capacity.
    cores??=system.cpus
    if(cores!==system.cpus)quality=false
    const capacity=Math.max(total,cores*(b-a),e)
    lower+=Math.max(0,e-(1-weight)*capacity)
    upper+=Math.min(e,weight*capacity)
    const residual=Math.abs(system.busyMs-r-e)
    if(overlap>=500&&residual>.2*total)suspect=true
    sourceBusy+=residual*weight
    sourceAll+=total*weight
    turnover+=c.joins+c.exits+c.reparents+c.unassigned
    checked++
    covered+=overlap
    runner+=r*weight
    outside+=e*weight
  }
  const gap=sourceAll>0?sourceBusy/sourceAll:null
  const partial=covered/(to-from)<.95||!quality||suspect||gap>.10||joining>.02*sourceAll
  const coarse=checked<4||border>.5*(to-from)||longestMs>100
  const roleCores=chrome&&!partial?Object.fromEntries(Object.entries(roles).map(([k,v])=>[k,v/covered])):null
  const duration=to-from,unseen=Math.max(0,duration-covered)
  return {checked,partial,cores,coverage:covered/duration,boundaryFraction:border/duration,turnover,
    method:chrome?'chromium':'process-table',coarse,longestMs,lost,gap,roleCores,
    unallocatedMs:joining,otherMinimum:partial?null:Math.max(0,(lower-joining)/duration),
    otherMaximum:partial?null:Math.min(cores,(upper+unseen*cores)/duration),
    sampleCores:covered?{runner:runner/covered,other:outside/covered}:null,
    busyCores:knownMs>=.95*(to-from)?knownBusy/knownMs:null,
    runnerCores:partial?null:runner/covered,otherCores:partial?null:outside/covered,
    processMsPerFrame:partial?null:runner/n}
}

function anchor(x,n){
  const p=x?.points
  if(!Array.isArray(p)||p.length!==7||!p.every(q=>positive(q.wallMs)&&positive(q.threadMs))||
      !positive(x.rate)||!positive(x.scheduledRate)||x.cores!==n||!positive(x.schedulingRatio)||
      !positive(x.ms)||x.end<x.start||Math.abs(x.end-x.start-x.ms)>15)return null
  const sorted=p.map(q=>q.wallMs).toSorted((a,b)=>a-b)
  if(Math.abs(x.rate*mean(sorted.slice(1,-1))-1000)>1e-3)return null
  const v=x.available
  if(!v||!finite(v.busyFraction)||v.busyFraction<0||v.busyFraction>1||
     Math.abs(v.otherCores/n-v.busyFraction)>1e-5||!finite(v.otherCores)||!positive(v.coverage))return null
  return {busy:v.busyFraction,rate:x.rate,scheduledRate:x.scheduledRate,scheduling:x.schedulingRatio}
}
export function browserSignal(v,checksum,renderer){
  if(v?.status!=='ok'||v.closeIssue||v.cpu?.checksum!==checksum||v.cpu?.status!=='ok'||
      v.gpu?.status!=='ok'||!renderer||v.gpu.renderer!==renderer||
      v.cpu.visibility!=='visible'||v.gpu.visibility!=='visible'||v.version!=='browser-v1')return null
  const points=v.cpu.points,g=v.gpu
  if(!Array.isArray(points)||points.length!==7||!points.every(p=>positive(p.wallMs))||
     !Array.isArray(g.points)||g.width!==640||g.height!==384||g.passes!==8||g.rounds!==48||g.grid!==128)return null
  const ref={cpu:median(points.map(p=>p.wallMs))}
  for(const kind of ['light','fragment','vertex']){
    const subset=g.points.filter(p=>p.kind===kind)
    if(subset.length!==6||!subset.every(p=>positive(p.wallMs)&&!p.error&&!p.actual))return null
    ref[kind]=median(subset.map(p=>p.wallMs))
  }
  return ref
}
// Match CPU work to browser frames with the two monotonic clocks. Wall
// timestamps remain useful to audit order and VM clock adjustments.
export function alignedObservation(x,origin,from,to,n){
  const range=clockRange(x,origin,from,to)
  const {radius}=range
  let largestStepMs=0,previous
  need(x.watch?.schema===2&&x.watch.samples?.length,needsCPU)
  const samples=x.watch.samples.map(s=>{
    const {fromMonoMs:a,toMonoMs:b}=s
    need([a,b,s.fromEpochMs,s.toEpochMs,s.elapsedMs].every(finite)&&b>a&&
      Math.abs(b-a-s.elapsedMs)<.001&&(previous===undefined||previous===a),needsCPU)
    largestStepMs=Math.max(largestStepMs,Math.abs(s.toEpochMs-s.fromEpochMs-s.elapsedMs))
    previous=b
    return {...s,fromEpochMs:a,toEpochMs:b}
  })
  const w={schema:2,samples}
  const result=observed(w,range.from,range.to,n)
  const outer=observed(w,range.from-radius,range.to+radius,n)
  need(result&&outer,needsCPU)
  if(outer.partial||outer.coverage<.999999){
    result.partial=true
    for(const k of ['otherCores','runnerCores','otherMinimum','otherMaximum','processMsPerFrame','roleCores'])result[k]=null
  }
  // Both endpoints can be off by radius. Charge every core for both
  // edges, and never let this extra uncertainty qualify a launch.
  if(!result.partial){
    const margin=result.cores*2*radius/(to-from)
    result.otherMinimum=Math.max(0,result.otherMinimum-margin)
    result.otherMaximum=Math.min(result.cores,result.otherMaximum+margin)
  }
  return {...result,clock:{radiusMs:radius,largestStepMs}}
}
export function capture(x,host,from,to,n,renderer,origin){
  const cores=host.cpus??host.cores
  need(([version,'cpu-v3','cpu-v2'].includes(x?.version)&&x.watch?.schema===2||x?.version==='cpu-v1'&&x.watch?.schema!==2)&&x.node&&x.runId&&x.runId===host.runId&&x.buildId===host.buildId&&
    x.scorerId===host.scorerId&&x.entry===(host.started??host.startedAt)&&!x.issue&&positive(cores),needsCPU)
  const before=anchor(x.before,cores),after=anchor(x.after,cores)
  if([version,'cpu-v3'].includes(x.version))need(x.end<=x.closed&&x.closed<=x.after?.start&&
    (!x.reference||x.after.end<=x.reference.start),needsCPU)
  need(before&&after&&x.before.checksum===x.after.checksum&&same(x.before,x.attempts?.at(-1))&&
    x.entry<=x.before.start&&x.before.end<=x.begin&&x.begin<x.end&&from<to&&x.end<=x.after.start&&
    (x.version===version||x.begin<=from+2&&to<=x.end+2),needsCPU)
  const during=x.version===version?alignedObservation(x,origin,from,to,n):observed(x.watch,from,to,n)
  return {version:x.version,node:x.node,cores,checksum:x.before.checksum,retries:x.attempts.length-1,
    before,after,during,waitMs:x.begin-x.entry,durationMs:to-from,
    drift:ratio(before.rate,after.rate)-1,loadShift:Math.abs(before.busy-after.busy),
    overhead:x.watch?.overhead,reference:browserSignal(x.reference,x.before.checksum,renderer),
    referenceStatus:x.reference?.status??'absent'}
}

// Predeclare both predictors. Positive means more load. Never fit against
// the build difference, game CPU consumption or concurrent frame times.
// Negative responses can arise from a scheduler putting the independent
// probe on an efficiency core. They are not evidence for a correction.
const predictors={
  baseline:{x:v=>v.before.busy,minSpan:.08,limit:3},
  probe:{x:v=>Math.log(1000/v.before.rate),minSpan:Math.log(1.08),limit:1}
}
function fit(rows,predictor){
  const {x,minSpan,limit}=predictors[predictor]
  const input=rows.map(r=>x(r.load))
  const [lo,hi]=span(input)
  if(!input.every(finite)||hi-lo<minSpan)return null
  const slopes=[]
  for(let i=0;i<rows.length;i++)for(let j=0;j<i;j++){
    const dx=input[i]-input[j]
    if(Math.abs(dx)<minSpan/2)continue
    slopes.push(Math.log(rows[i].ms/rows[j].ms)/dx)
  }
  if(slopes.length<4)return null
  const beta=Math.min(limit,Math.max(0,median(slopes)))
  if(!(beta>0))return null
  return {predictor,beta,center:median(input),lo,hi}
}
function adjust(row,model,inside=true){
  const x=predictors[model.predictor].x(row.load)
  if(inside&&(x<model.lo-1e-8||x>model.hi+1e-8))return null
  return row.ms*Math.exp(model.beta*(model.center-x))
}
const errors=values=>values.flatMap((t,i)=>i%2?[Math.abs(Math.log(t/values[i-1]))]:[])
const spread=list=>({medianGap:Math.expm1(median(list)),worstGap:Math.expm1(high(list))})

// Whole quartets stay together. Predict each untouched quartet with models
// trained on all the other quartets. Nothing can earn a promotion here.
export function calibrateModel(rows){
  if(rows.length<12||rows.length%4||new Set(rows.map(r=>r.key)).size!==rows.length||
      rows.some(r=>!r.load||!positive(r.ms))||new Set(rows.map(r=>r.buildId)).size!==1)
    return {reason:'Need at least three complete independent rounds of one build'}
  const values=rows.map(r=>r.ms)
  const raw=errors(values)
  const naive=errors(rows.map(r=>r.ms*r.load.before.rate))
  const results=[]
  for(const key of Object.keys(predictors)){
    const train=fit(rows,key)
    const corrected=[],folds=[]
    for(let start=0;start<rows.length;start+=4){
      const fold=fit(rows.filter((_,i)=>i<start||i>=start+4),key)
      if(!fold)break
      const test=rows.slice(start,start+4)
      // Keep extrapolation in the test error, forbid it on actual A/B data.
      const err=errors(test.map(r=>adjust(r,fold,false)))
      folds.push({start,beta:fold.beta,before:raw.slice(start/2,start/2+2),after:err})
      corrected.push(...err)
    }
    const complete=train&&corrected.length===raw.length
    const pass=!!complete&&median(corrected)<.8*median(raw)&&high(corrected)<=high(raw)&&
      folds.every(f=>mean(f.after)<=mean(f.before))&&corrected.every((v,i)=>v<=raw[i]+Math.log(1.02))
    results.push({key,model:train,folds,pass,heldOut:complete?spread(corrected):null})
  }
  const result=results.find(t=>t.pass)
  return {raw:spread(raw),naive:spread(naive),results,model:result?.model??null,
    reason:result?'Passed held-out control rule':'No predictor reliably reduced held-out error'}
}

// The primary normalized number uses each adjacent reference as 100. Equal
// weight per order avoids bias from a slow machine contributing more seconds.
// Keep the distribution of launch loads and every failed case in the report.
export function compareLoads(rows,calibration=null){
  const pairs=[]
  for(let i=0;i<rows.length;i+=2){
    const group=rows.slice(i,i+2)
    const a=group.find(x=>x.arm==='A'),b=group.find(x=>x.arm==='B')
    need(a&&b&&positive(a.ms)&&positive(b.ms),'Missing ordered pair')
    const x=a.load,y=b.load
    const delta=(f)=>x&&y?f(y)-f(x):null
    const before=delta(v=>v.before.busy),after=delta(v=>v.after.busy)
    const outside=x?.during&&y?.during&&[x.during.otherCores,y.during.otherCores].every(finite)?
      (y.during.otherCores/y.cores-x.during.otherCores/x.cores):null
    const matched=pressureGate([x,y,y,x]).length===0
    const model=calibration?.model
    const m=model&&x&&y?adjust(a,model):null,n=model&&x&&y?adjust(b,model):null
    pairs.push({first:group[0].arm,before,after,outside,matched,raw:b.ms/a.ms,
      moving:positive(a.moving)&&positive(b.moving)?a.moving/b.moving:null,
      adjusted:m&&n?n/m:null,baselineMs:m,trialMs:n,changeMs:b.ms-a.ms})
  }
  const balanced=pairs.length>=2&&pairs.length%2===0&&pairs.every((p,i)=>p.first!==pairs[i^1].first)
  const paired=balanced&&pressureRounds(rows).every(g=>!g.reasons.length)
  const adjusted=balanced&&pairs.every(p=>positive(p.adjusted))
  return {pairs,balanced,paired,
    relative:balanced?geo(pairs.map(p=>p.raw)):null,
    movement:balanced&&pairs.every(p=>positive(p.moving))?geo(pairs.map(p=>p.moving)):null,
    adjusted:adjusted?geo(pairs.map(p=>p.adjusted)):null,
    referenceMs:adjusted?mean(pairs.map(p=>p.baselineMs)):null,trialMs:adjusted?mean(pairs.map(p=>p.trialMs)):null,
    note:paired?'Comparable observed load':'Unmatched or incomplete pressure measurements'}
}

const working=v=>['control','inconclusive','mixed','slower','faster'].includes(v)
export const uncertainPressure='uncertain CPU load at sample boundaries or service joins'
// Decide before looking at elapsed times, FPS or which arm won. Discarding
// just one order would make a warm second launch look like an improvement.
// The raw observations, including every failed or slower launch, are kept.
export function pressureGate(loads){
  if(loads.length!==4||loads.some(v=>!v?.before||!v.after||!v.during||
     !positive(v.cores)||v.during.partial||!finite(v.during.otherCores)))
    return ['missing pressure sample']
  const reasons=[]
  const s=loads.flatMap(v=>[v.before,v.after])
  const ranges=loads.map(({during:v,cores:n})=>[(v.otherMinimum??v.otherCores)/n,(v.otherMaximum??v.otherCores)/n])
  if(s.some(v=>!finite(v.busy)||v.busy<0||v.busy>1||!positive(v.scheduling)||!positive(v.rate))||
    new Set(loads.map(v=>v.version)).size!==1||new Set(loads.map(v=>v.cores)).size!==1||
    new Set(loads.map(v=>v.node)).size!==1||new Set(loads.map(v=>v.checksum)).size!==1||
    loads.some(({during:v,cores:n},i)=>v.otherCores<0||v.otherCores>n||v.cores!=null&&v.cores!==n||
      !ranges[i].every(finite)||ranges[i][0]<0||ranges[i][1]>1||
      ranges[i][0]>v.otherCores/n+1e-9||ranges[i][1]<v.otherCores/n-1e-9))
    return ['invalid CPU baseline']
  if(s.some(v=>v.busy>=.35)||ranges.some(([low])=>low>=.35))
    reasons.push('high competing load')
  if(s.some(v=>v.scheduling<.9))reasons.push('CPU probe descheduled')
  if(loads.some(v=>Math.abs(v.before.busy-v.after.busy)>.15))reasons.push('load changed within launch')
  for(const field of ['before','after']){
    const rates=loads.map(v=>v[field].rate)
    if(ratio(...span(rates))>1.5)reasons.push('different '+field+' CPU rates')
  }
  // A pair fails for measured imbalance only if its closest possible
  // endpoints fail. Matching requires even the farthest endpoints to pass.
  let uncertain=ranges.some(([low,high])=>low<.35&&high>=.35),different=false
  for(const i of [0,2]){
    const [a,b]=ranges[i],[c,d]=ranges[i+1]
    if(Math.max(a-d,c-b)>.1)different=true
    else if(Math.max(b-c,d-a)>.1)uncertain=true
    for(const k of ['before','after'])if(Math.abs(loads[i][k].busy-loads[i+1][k].busy)>.1)different=true
  }
  if(different)reasons.push('different load in paired orders')
  if(uncertain)reasons.push(uncertainPressure)
  return reasons
}
export function pressureRounds(rows){
  const rounds=[]
  for(let i=0;i<rows.length;i+=4){
    const batch=rows.slice(i,i+4)
    const order=batch.map(r=>r.arm).join('')
    const reasons=['ABBA','BAAB'].includes(order)?pressureGate(batch.map(r=>r.load)):['incomplete order']
    rounds.push({index:i/4,order,reasons})
  }
  return rounds
}
function matched(rows){
  const rounds=pressureRounds(rows)
  const kept=rounds.filter(r=>!r.reasons.length).flatMap(r=>rows.slice(r.index*4,r.index*4+4))
  if(!kept.length)return {rounds}
  const rate=arm=>1000/mean(kept.filter(r=>r.arm===arm).map(r=>r.ms))
  const gap=spread(errors(kept.map(r=>r.ms)))
  return {rounds,pairs:kept.length/2,referenceFps:rate('A'),trialFps:rate('B'),
    relative:compareLoads(kept).relative,gap}
}
function matrix(dir){
  const s=suiteReport(dir),manifest=read(dir,'manifest')
  need(manifest.capacity&&manifest.schema===2&&manifest.arms.length===4,'Record paired timing with --capacity')
  need(manifest.opts.every(o=>!o.film&&!o.work),'Timing recordings only')
  const hosts=new Map()
  for(const launch of s.launches){
    if(launch.errors.length)continue
    const path=join(dir,launch.key)
    try{
      const host=read(path,'host'),log=read(path,'run'),x=read(path,'capacity')
      const validation=host.capacity&&x.end<=log.end&&x.after.end<=log.end+2
      need(validation,'Incomplete CPU measurement protocol')
      hosts.set(launch.key,{path,host,log,x,profile:launch.identity})
    }catch{}
  }
  const cells=s.rows.map(c=>{
    const {site,id,status,pass}=c
    const opt=manifest.opts.find(o=>o.site===site)
    const rows=c.blocks.map(b=>{
      const {key,arm}=b,g=hosts.get(key)
      const raw={key,arm,ms:b.costs?.ms,fps:b.costs?.fps,p95:b.costs?.p95,eligible:b.eligible,calls:b.meanCalls,cpu:b.meanCpuMs}
      if(!g||!b.costs)return raw
      try{
        const {path,host,log,x}=g
        const {frames}=read(path,id+'-'+pass)
        const from=log.origin+frames[0].ms,to=log.origin+frames.at(-1).ms
        const load=capture(x,host,from,to,b.costs.n,log.device?.renderer,log.origin)
        return {...raw,buildId:host.buildId,load}
      }catch{return raw}
    })
    const info={site,id,status,pass,rows,profile:hosts.get(rows[0]?.key)?.profile,
      schedule:opt,score:s.scorerId,runId:s.runId,errors:c.errors}
    return info
  })
  return {current:s.scorerId===scorerIdentity(),cells}
}

function compatible(a,b){
  if(!b||b.status!=='control'||a.score!==b.score||a.runId===b.runId||!same(a.schedule,b.schedule)||
    !a.profile||!same(a.profile,b.profile)||a.pass!==b.pass||a.site!==b.site||a.id!==b.id)return false
  const id=b.rows[0]?.buildId
  if(!id||!b.rows[0]?.load||!a.rows.some(r=>r.buildId===id))return false
  return [...a.rows,...b.rows].every(r=>r.load&&r.load.node===b.rows[0].load.node&&
    r.load.checksum===b.rows[0].load.checksum)
}
export function workload(dir,control){
  const target=matrix(dir),model=control?matrix(control):null
  const current=target.current&&(!model||model.current)
  const cells=target.cells.map(c=>{
    const {site,id,pass,status,rows,errors}=c
    const out={site,id,pass,status,rows,errors}
    if(!working(status)||!rows.every(r=>r.eligible))return {...out,withheld:'Original readiness or validity gate'}
    const base=model?.cells.find(x=>x.site===site&&x.id===id&&x.pass===pass)
    const chosen=compatible(c,base)?base:c.status==='control'?c:null
    const calibration=current&&chosen?calibrateModel(chosen.rows):{reason:!current?'Historical scorer':
      model?'Different or unavailable reference control':'No independent placebo run'}
    return {...out,calibration,pairing:compareLoads(rows,chosen===c?null:calibration),matched:matched(rows)}
  })
  return {kind:'replay',current,analysisId,runId:target.cells[0]?.runId,scorerId:target.cells[0]?.score,
    device:target.cells.find(v=>v.profile)?.profile,cells}
}

export async function liveWorkload(paths){
  const {reportLive}=await import('./suite-live.mjs')
  const m=reportLive(paths)
  const status=m.result.status
  const current=!!m.result.provenance
  const rows=m.rows.map((r,i)=>{
    const arm='ABBA'[i],key=arm+(i<2?1:2)
    if(!r.summary)return {key,arm,error:r.failure?.slice(0,160)}
    const {submissionsPerSecond:fps,movingPerSecond:moving,pace,p95Ms:p95}=r.summary
    const {buildId,runId,session,startedAt,endedAt,launchKey,foreground,foregroundIssue,window,summary}=r
    const row={key,arm,ms:1000/fps,fps,moving,pace,p95,buildId,runId,session,startedAt,endedAt,
      launchKey,foreground,foregroundIssue,window,summary}
    try{
      const dir=paths[i],host=read(dir,'host')
      const log=read(dir,existsSync(join(dir,'entry.json'))?'entry':'live')
      const evidence=read(dir,'capacity')
      need(host.options.capacity&&evidence.after.end>=host.endedAt-2&&
        (i===paths.length-1||evidence.after.end<=m.rows[i+1]?.startedAt),'Incomplete CPU recording')
      const load=capture(evidence,host,log.origin+log.start,log.origin+log.start+log.duration,r.summary.updates,log.gpu,log.origin)
      return {...row,load}
    }catch{return row}
  })
  const complete=current&&rows.every(r=>positive(r.ms))&&
    !['trajectory mismatch','near-stationary','incomplete zoom return'].includes(status)
  const d=m.rows.find(r=>r.device)?.device
  const key=m.rows.find(r=>r.launchKey)?.launchKey
  return {kind:'live',current,analysisId,scorerId:m.scorerId,comparison:m.result,
    device:d&&[d.platform,null,null,d.cpu,d.cores,d.ram,d.version,d.args,d.headed,false,d.gpu],
    cells:[{site:key?.site??'unavailable',id:key?.mode??'unknown',pass:0,status,rows,
      pairing:complete?compareLoads(rows):null,matched:complete?matched(rows):null,
      withheld:!complete?'Original live integrity gate':undefined}]}
}

export function report(data){
  const d=data.device
  const lines=['# Flight time and CPU load','',d?d[3]+' · '+d[4]+' logical CPUs · '+fmt(d[5]/2**30,1)+' GiB · '+d[6]+' · '+d[10]:'Missing device','',
    'Frame time index sets each adjacent reference to 100. Below 100 is faster. A 90 means 10% less time per submission. Pairs in the two launch orders receive equal weight. Submitted FPS and p95 stay raw. No model can promote a result or exclude a slow run.','',
    'Before and after exclude the Node process. During play, Runner combines Chromium and the test process. Other estimates remaining system work from CPU ticks. Legacy process tables instead sum other visible processes. CPU ms/frame sums work across cores. Short windows, other virtual machines and GPU contention limit attribution. A dash means incomplete observation.','',
    'Comparable load requires both orders, no missing observations, at most 10 percentage points of difference at each checkpoint, at most 15 points of drift within a launch, load below 35%, at least 90% scheduling of each CPU probe and at most a 1.5× range in preflight and postflight CPU probe rates across all four launches. These thresholds are diagnostic. Every scheduled run remains in the table.','']
  if(!data.current)lines.push('Historical or incomplete recording. No modeled timing claim.','')
  for(const c of data.cells){
    const {pairing:p,calibration:k}=c
    lines.push('## '+c.site+' / '+c.id+' / pass '+(c.pass+1),'',c.status+' · '+(c.withheld??p.note)+
      (p?' · Submission index '+fmt(p.relative*100,1):'')+(p?.movement?' · Motion interval index '+fmt(p.movement*100,1):'')+
      (p?.adjusted?' · Adjusted index '+fmt(p.adjusted*100,1):''),'')
    if(c.matched){
      const a=c.matched
      if(a.pairs)lines.push('Load-matched screen across '+a.pairs+' adjacent pairs, both orders. '+fmt(a.referenceFps)+
        ' → '+fmt(a.trialFps)+' FPS. Submission index '+fmt(a.relative*100,1)+'.','')
      else lines.push('No complete four-run block passed the load check.','')
      for(const g of a.rounds)if(g.reasons.length)lines.push('Block '+(g.index+1)+' kept in raw totals only ('+g.reasons.join(', ')+').','')
    }
    if(k?.raw)lines.push('Identical builds had a median paired gap of '+pct(k.raw.medianGap)+
      ' and a worst gap of '+pct(k.raw.worstGap)+'. Scaling solely by the CPU probe would give a median of '+pct(k.naive.medianGap)+'. '+k.reason+'.','')
    if(k?.raw&&c.status==='control'&&c.matched?.gap)lines.push('Matched controls had a median gap of '+pct(c.matched.gap.medianGap)+' and a worst gap of '+pct(c.matched.gap.worstGap)+'.','')
    if(k&&!k.raw)lines.push(k.reason+'.','')
    if(p?.adjusted)lines.push('Diagnostic only. The '+k.model.predictor+' control estimates '+fmt(p.referenceMs)+' → '+
      fmt(p.trialMs)+' ms at the median reference load.','')
    lines.push('| Run | FPS | Moving/s | p95 ms | Before | After | Probe/s | Other cores | Runner cores | CPU ms/frame |',
      '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|')
    for(const r of c.rows){
      const l=r.load,y=l?.during
      lines.push('| '+[r.key,fmt(r.fps),fmt(r.moving),fmt(r.p95,1),pct(l?.before.busy),pct(l?.after.busy),
        fmt(l?.before.rate,1),fmt(y?.otherCores),fmt(y?.runnerCores),fmt(y?.processMsPerFrame,1)].join(' | ')+' |')
    }
    const clocks=c.rows.map(r=>r.load?.during?.clock).filter(Boolean)
    if(clocks.length)lines.push('','Matched '+clocks.length+' of '+c.rows.length+' browser and host monotonic clocks. Maximum alignment uncertainty ±'+
      fmt(Math.max(...clocks.map(c=>c.radiusMs)),2)+' ms. Largest difference between wall and monotonic intervals was '+
      fmt(Math.max(...clocks.map(c=>c.largestStepMs)),2)+' ms. CPU bounds include alignment uncertainty. Frame rates remain raw.')
    if(c.rows.some(r=>r.load?.during?.method==='chromium')){
      lines.push('','Estimated CPU cores per Chromium role. Graphics measures CPU use by the GPU process. The Other range allows for partial intervals, newly joined services and uncovered time, assuming the recorded counters. Other can include work the game caused in the OS. Both extremes must pass the load check. Coarse means fewer than four deltas, over half the time at boundaries, or a query longer than 100 ms.','',
        '| Run | Renderer | Graphics | Browser | Utility | Node | Deltas | New ms | Other range | Observation |',
        '|---|---:|---:|---:|---:|---:|---:|---:|---:|---|')
      for(const r of c.rows){
        const v=r.load?.during,parts=v?.roleCores
        lines.push('| '+[r.key,...['renderer','graphics','browser','other','node'].map(k=>fmt(parts?.[k])),
          v?.checked??'—',fmt(v?.unallocatedMs,1),parts?fmt(v.otherMinimum)+'–'+fmt(v.otherMaximum):'—',
          !parts?'Incomplete':v.coarse?'Coarse':'Complete'].join(' | ')+' |')
      }
    }
    if(c.rows.some(r=>r.summary)){
      lines.push('','Live pilot. The camera columns show event to first changed submission. Each course lasts a fixed wall time. Distance and pace can change the amount of new scenery requested.','',
        '| Run | Metres | Simulation pace | Wheel out ms | Wheel in ms | Missed at 30 Hz | Missed at 60 Hz |',
        '|---|---:|---:|---:|---:|---:|---:|')
      for(const r of c.rows){
        const s=r.summary
        lines.push('| '+[r.key,fmt(s?.metres,1),pct(s?.pace),fmt(s?.wheel[0]?.eventToSubmitMs,1),
          fmt(s?.wheel[1]?.eventToSubmitMs,1),s?.at30.missed??'—',s?.at60.missed??'—'].join(' | ')+' |')
      }
    }
    if(c.rows.some(r=>r.load?.reference)){
      lines.push('','Browser work after closing the game. Each column gives the median time in ms for a fixed batch. GPU batches include a pixel check and driver waits.','',
        '| Run | Browser CPU | Light | Fragment | Vertex |','|---|---:|---:|---:|---:|')
      for(const r of c.rows)lines.push('| '+r.key+' | '+['cpu','light','fragment','vertex'].map(k=>fmt(r.load?.reference?.[k])).join(' | ')+' |')
    }
    lines.push('')
  }
  return lines.join('\n')
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const {values:v,positionals:p}=parseArgs({allowPositionals:true,options:{live:{type:'boolean'},out:{type:'string'},control:{type:'string'}}})
  need(v.out&&(v.live?p.length===4&&!v.control:p.length===1),'Use TIMING [--control AAAA] --out NEW or --live A1 B1 B2 A2 --out NEW')
  const result=v.live?await liveWorkload(p):workload(p[0],v.control)
  mkdirSync(v.out)
  writeFileSync(join(v.out,'load.json'),JSON.stringify(result,null,2))
  writeFileSync(join(v.out,'load.md'),report(result))
  console.log(JSON.stringify(result.cells.map(c=>[c.id,c.status,c.pairing?.note??c.withheld,c.calibration?.reason])))
  if(!result.current||result.cells.some(c=>c.withheld||!c.rows.length||c.rows.some(x=>!x.load)))process.exitCode=1
}
