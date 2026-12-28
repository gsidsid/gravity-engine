// node scripts/flight-study/experience.mjs ROOT OUT ci-15 ci-16
// Paired live trials start at the same spawn. They never inject poses.
// The short clock route instead holds elapsed time and trajectory fixed.
// A submitted frame is an upper bound on images reaching the display.
import {readdirSync, readFileSync, writeFileSync, mkdirSync} from 'node:fs'
import {join, basename} from 'node:path'
import {pathToFileURL} from 'node:url'
import {isDeepStrictEqual as same} from 'node:util'
import {liveEvidence,pilotEvidence} from './wall-live.mjs'
import {summarizeWall} from './wall-clock.mjs'

const output=[1280,720]
const read=(root,file)=>JSON.parse(readFileSync(join(root,file+'.json'),'utf8'))
const bad=(label)=>{throw Error(label)}
const validArray=(arr,n)=>arr?.length===n&&arr.every(Number.isFinite)
const trail=(f)=>[f.t,...f.focus,...f.eye,f.range,f.fov,f.level]
const near=(a,b)=>a.length===b.length&&a.every((x,i)=>Math.abs(x-b[i])<1e-4)
const first=a=>a?.slice(0,130).replace(/\s+/g,' ')
const required={live:12,timed:4,zoom:4}

export function audit(host,log,side,site,mode,street=false){
  const {build,...device}=host
  const live=mode==='live',seconds=required[mode]
  if(!seconds||!host.cores||!host.ram||!host.cpu||!host.version||!host.platform||
    !Array.isArray(host.args)||!host.args.includes('--use-angle=metal')||host.options?.software||
    host.options?.channel!=='chrome'||host.site!==site||basename(build)!==side||
    seconds!==host.seconds||!!host.options.lowStreet!==street||!same(host.viewport,{width:1280,height:720})||
    !same(host.modes,live?['live']:['timed','zoom'])||host.warm!==(live?27:30))bad('Unexpected device, release or protocol')
  const {frames,query,launch,gpu,wall}=log
  const start=live?log.start:log.wallStart
  if(!log.done||!launch||!Array.isArray(frames)||!frames.length||log.mode!==mode||
    log.site!==site||!query||!gpu||!gpu.includes('Metal')||!Number.isFinite(start)||
    !Number.isFinite(launch.seed)||!validArray(launch.place,2)||
    launch.mission!==query.split('&')[0]||!Array.isArray(log.errors)||log.errors.length)
    bad(first(log.errors?.[0])||'Invalid flight or renderer')
  if(frames.some((r,i)=>!same(r.render,output)||!Number.isFinite(r.ms)||
      !(r.ms>(frames[i-1]?.ms??start))||!(r.calls>0))||
      frames.at(-1).ms<start+seconds*1000)bad('Incomplete motion, render size or draw record')
  const proof={...log,errors:[]}
  let recomputed,identity
  if(live){
    if(log.duration!==seconds*1000||log.events?.[1]?.dy!==160||log.events?.[2]?.dy!==-160||
       frames.some(f=>!same(f.output,output))||!validArray(log.before?.eye,3)||
       !validArray(log.before?.focus,2))bad('Unexpected native controls, output or origin')
    recomputed=liveEvidence(proof,seconds*1000,launch.mission)
    if(recomputed)recomputed.pilot=pilotEvidence(proof,seconds*1000)
    if(recomputed?.incomplete)bad('Missing terrain or lighting')
    identity=trail(log.before)
  }else{
    if(!host.options.settle||!log.settle||!same(launch.output,output)||
       !log.origin||log.route?.points?.length!==121||!log.route?.length||
       log.steps!==120||log.rate!==30||log.speed!==160||log.warm!==30||
       !!log.lowStreet!==street||log.sequence!==(mode==='timed'?0:1))bad('Unexpected elapsed trajectory')
    recomputed=summarizeWall(proof)
    // JSON omits the undefined zoom range on a straight course.
    if(mode==='timed'&&recomputed?.zoomLevels===undefined&&recomputed)delete recomputed.zoomLevels
    identity=[log.origin,log.route.points,log.route.yaw,log.route.pitch]
  }
  if(proof.errors.length||!recomputed||!same(recomputed,wall))
    bad(proof.errors[0]||'Recomputed evidence differs')
  return {device,query,launch,gpu,identity,wall}
}

export function pair(a,b,mode){
  if(!same(a.device,b.device)||a.gpu!==b.gpu)bad('Different machine or settings')
  if(a.query!==b.query||!same(a.launch,b.launch))bad('Different launch')
  if(!(mode==='live'?near(a.identity,b.identity):same(a.identity,b.identity)))bad('Different origin or trajectory')
  return {control:a.wall,trial:b.wall}
}
export function collect(root,runs){
  const out=[]
  for(const run of runs){
    if(!/^ci-\d+$/.test(run))bad('Use numbered runs')
    for(const job of readdirSync(join(root,run)).sort()){
      const match=job.match(/^reports-(pilot|clock|street-clock)-(city|dune|forest)$/)
      if(!match)continue
      const [,kind,site]=match,folder=join(root,run,job),street=kind==='street-clock'
      for(const block of [1,2])for(const mode of kind==='pilot'?['live']:['timed','zoom']){
        const errors=[],entry={run,job,block,mode,site:street?'street':site,errors}
        const retained={}
        for(const side of ['staged','trial']){
          const dir=join(folder,block+'-'+side)
          try{
            const host=read(dir,'host'),log=read(dir,mode)
            const {cpu,cores,version,ram}=host
            entry.device??={cpu,cores,version,ram,gpu:log.gpu}
            if(!entry.device.gpu)entry.device.gpu=log.gpu
            // Retain partial samples but never put them into a valid pair.
            entry[side]={rate:log.wall?.updatesPerSecond??null,errors:log.errors?.map(first)}
            retained[side]=audit(host,log,side,site,mode,street)
          }catch(e){errors.push(side+' '+(e.code==='ENOENT'?'missing recording':first(e.message)))}
        }
        if(!errors.length)try{entry.result=pair(retained.staged,retained.trial,mode)}catch(e){errors.push(e.message)}
        out.push(entry)
      }
    }
  }
  if(!out.length)bad('No wall-time jobs')
  return out
}
const format=(v,d=2)=>Number.isFinite(v)?v.toFixed(d):'—'
export function markdown(rows){
  const doc=['# Flight at wall-clock speed','',
    'Each comparison uses fresh browsers on one runner. The control adds the same hidden startup rehearsal to the pinned main revision. Columns show staged main → trial. Failed attempts stay in the last table.','',
    'The rate counts submissions by the deadline. GPU presentation can lag them. Misses count empty 33.33 ms slots. A later frame never repairs a missed slot.','']
  const devices=new Set()
  for(const {device:d} of rows)if(d?.gpu)devices.add([d.cpu,d.cores+' logical CPUs',format(d.ram/2**30,1)+' GiB','Chrome '+d.version,d.gpu,'1280 × 720'].join(' · '))
  doc.push(...devices,'')
  for(const native of [true,false]){
    doc.push(native?'## Native pilot over 12 seconds':'## Surveyed course over 4 seconds','',
      native?'Physics runs at the spawn. The browser sends play and two wheel inputs. Wheel latency includes event queue time and time to the first submitted change. The two wheel events are shown separately.':
        'The route covers 640 m at 160 m/s or follows the same four zoom legs. Physics stays paused. The position is sampled from elapsed time at each update.','','| Run and pair | Scene | Mode | Submissions/s | Missed at 30 Hz | Longest gap, ms |'+
        (native?' Simulated s/s | Pilot replies | Median reply, ms | Out / back, ms |':''),
      '|---|---|---|---:|---:|---:|'+(native?'---:|---:|---:|---:|':''))
    for(const {run,block,site,mode,result:r} of rows)if(r&&(mode==='live')===native){
      const both=(get,d=2)=>[r.control,r.trial].map(v=>format(get(v),d)).join(' → ')
      const rates=[run+' / '+block,site,mode,both(w=>w.updatesPerSecond),both(w=>w.deadline30.missed,0),both(w=>w.maxGapMs,0)]
      if(native)rates.push(both(w=>w.simPerRealSecond,3),both(w=>w.pilot.completed,0),both(w=>w.pilot.roundTripMs.p50,1),
        [r.control,r.trial].map(w=>w.wheel.map(e=>format(e.queueMs+e.responseMs,0)).join(' / ')).join(' → '))
      doc.push('| '+rates.join(' | ')+' |')
    }
    doc.push('')
  }
  doc.push('## Excluded attempts','','| Run and pair | Scene | Mode | Reason |','|---|---|---|---|')
  for(const x of rows)if(!x.result)doc.push('| '+[x.run+' / '+x.block,x.site,x.mode,x.errors.join(' · ').replaceAll('|','/')].join(' | ')+' |')
  return doc.join('\n')+'\n'
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [root,out,...runs]=process.argv.slice(2)
  const rows=collect(root,runs)
  mkdirSync(out,{recursive:true})
  writeFileSync(join(out,'experience.json'),JSON.stringify(rows))
  writeFileSync(join(out,'EXPERIENCE.md'),markdown(rows))
  console.log(rows.filter(r=>r.result).length,'of',rows.length,'comparisons verified')
}
