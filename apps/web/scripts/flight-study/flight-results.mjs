// Node 24. Keep sibling report trees named ci-1, ci-2 etc. Each job has
// independent fresh browsers on ONE machine. Never repair a failed pair
// by borrowing a successful run from another job, order or machine.
// node scripts/flight-study/flight-results.mjs ROOT OUT ci-1 ci-3 ci-4 ci-6
import { existsSync, readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { routeSummary, matchRoutes } from './route.mjs'
import { breakdown } from './breakdown.mjs'

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const read=(path,name)=>JSON.parse(readFileSync(join(path,name+'.json'),'utf8'))
const rounded=x=>Number.isFinite(x)?Math.round(x*1000)/1000:null
const mean=values=>values.length&&values.every(Number.isFinite)?rounded(values.reduce((s,v)=>s+v,0)/values.length):null
const summaryKey=['n','elapsed','fps','p50','p95','p99','max','over50']
const target=[1280,720]
const reasons=list=>[...new Set(list.map(s=>String(s).replace(/\s+/g,' ').slice(0,150)))]
const modes=['timed','zoom']

export function verify(log,site,mode){
  const errors=[...log.errors]
  if(!log.timed||log.site!==site||log.mode!==mode||log.sequence!==modes.indexOf(mode)||
      log.steps!==120||log.speed!==160||log.rate!==30||log.warm!==45)errors.push('Unexpected trajectory or timing protocol')
  if(!log.done||log.frames?.length!==121||!log.timing||log.errors.length){
    if(!errors.length)errors.push('Incomplete trace')
    return errors
  }
  const copy=structuredClone(log)
  try{routeSummary(copy)}catch{errors.push('Invalid route data')}
  errors.push(...copy.errors)
  if(!copy.timing||summaryKey.some(k=>!Number.isFinite(log.timing[k])||
    !Number.isFinite(copy.timing[k])||Math.abs(copy.timing[k]-log.timing[k])>1e-7))
    errors.push('Timings disagree with the recorded clock')
  if(!same(copy.issues,log.issues)||copy.frames.some((f,i)=>!same(f.issues,log.frames[i].issues)))
    errors.push('Inconsistent quality warnings')
  if(!/Apple|AMD|NVIDIA|Intel/i.test(log.gpu)||/SwiftShader|Software|llvmpipe/i.test(log.gpu))
    errors.push('Unverified hardware renderer')
  if(log.frames.some(f=>!same(f.output,target)||!same(f.render,target)))
    errors.push('Output or internal resolution changed')
  if(!(log.ready>0&&log.ready<log.frames[0].ms))errors.push('Invalid launch clock')
  return reasons(errors)
}

function summarize(log) {
  const frames=log.frames, t=log.timing
  const intervals=frames.slice(1)
  const within=hz=>intervals.reduce((n,f)=>n+Number(f.dt<=1000/hz),0)
  const issueFrames=frames.filter(f=>f.issues?.length).length
  const count=k=>mean(frames.map(f=>f.tiles?.[k]))
  return {fps:rounded(t.fps),ms:rounded(t.elapsed/t.n),p50:rounded(t.p50),p95:rounded(t.p95),
    p99:rounded(t.p99),max:rounded(t.max),over50:t.over50,over100:frames.filter(f=>f.dt>100).length,
    issues:log.issues,issueFrames,within30:within(30),within60:within(60),
    branches:mean(intervals.map(f=>f.woods?.branches)),branchTriangles:mean(intervals.map(f=>f.woods?.triangles)),
    calls:mean(frames.map(f=>f.calls)),drawn:count('shown'),fine:count('two'),wanted:count('wanted'),
    city:mean(frames.map(f=>f.cityInstances).filter(Number.isFinite)),
    initial:log.startup?.warm?.tiles?.shown,held:log.startup?.residence?.frames??log.warm,
    frames:frames.map(f=>[rounded(f.dt),f.tiles?.metres,f.requiredMetres,f.tiles?.shown,f.calls,
      rounded(f.range),rounded(f.cameraHeight),f.issues])}
}

export function loadSide(job,side,site,diag) {
  const path=join(job,side),errors=[],logs={},record={side,errors,files:[]}
  if(!existsSync(path))return {record:{side,errors:['Missing capture directory']},logs}
  const get=name=>{try{return read(path,name)}catch{errors.push('Missing or corrupt '+name+'.json')}}
  const host=get('host'),failures=get('failures')
  if(host){
    const opts=host.values??{}
    const {cpu,cores,ram,platform='darwin',browser='chromium',version,args}=host
    const keys=new Set(['webkit','channel','plain','lowStreet','settle','timeout','warm','steps','rate','speed','width','openGL'])
    if(diag){keys.add('monitor');keys.add('probe');keys.add('cpu');keys.add('axis')}
    if(!!opts.plain===diag||!args||!cpu||!version||!cores||!ram||host.site!==site||
        Object.keys(opts).some(k=>!keys.has(k)))errors.push('Unrecognized instrumentation or browser')
    const build=basename(host.build||'')
    if(build!==side.split('-').at(-1))errors.push('Wrong build in capture')
    record.host={cpu,cores,ram,platform,browser,version,args,options:Object.entries(opts).sort()}
  }
  if(!Array.isArray(failures)||failures.length)errors.push(failures?.[0]||'Invalid browser event log')
  for(const mode of modes){
    const log=get(mode)
    if(!log)continue
    record.files.push(mode)
    logs[mode]=log
    if(mode==='timed'){
      record.gpu=log.gpu
      record.ready=rounded(log.ready/1000)||null
      record.street=!!log.lowStreet
      record.settle=!!log.settle
    }else if(log.gpu!==record.gpu||log.ready!==logs.timed?.ready||!!log.settle!==record.settle||
        !!log.lowStreet!==record.street)errors.push('Launch changed during capture')
    let issues
    try{issues=verify(log,site,mode)}catch{issues=['Malformed '+mode+' recording']}
    if(issues.length)errors.push(...issues)
    else record[mode]=summarize(log)
  }
  if(diag&&!errors.length){
    try{
      const summary=breakdown(path)
      for(const mode of modes){
        const s=summary[mode]
        record[mode].gpu=Object.fromEntries(Object.entries(s.gpu).map(([k,v])=>[k,{samples:v?.n,median:v?.median}]))
        record[mode].work={evaluate:s.evaluate?.median,draw:s.draw?.median,scene:s.scene?.median,
          calls:s.draws?.mean,indices:s.verticesOrIndices?.mean,programs:s.programs.slice(0,8)}
      }
    }catch{record.profileWarning='Detailed phase timings unavailable'}
  }
  record.errors=reasons(errors)
  return {record,logs}
}

export function pairErrors(left,right) {
  const errors=[]
  for(const {record} of [left,right])if(record.errors.length)errors.push(record.side+' failed')
  if(errors.length)return errors
  if(!same(left.record.host,right.record.host)||left.record.gpu!==right.record.gpu)errors.push('Different hardware, settings or engine')
  for(const mode of modes){
    const a=left.logs[mode],b=right.logs[mode]
    errors.push(...matchRoutes(a,b))
    // Exclude differences in perspective and clip distances. Temporal
    // jitter offsets are measured in the separate photography experiment.
    if(a.frames.some((f,i)=>[0,5,10,11,14,15].some(k=>Math.abs(f.projection[k]-b.frames[i]?.projection?.[k])>1e-5)))
      errors.push('Different projection')
  }
  return reasons(errors)
}

export function results(root,series) {
  const pairs=[]
  for(const run of series){
    if(!/^ci-\d+$/.test(run))throw Error('Expected a numbered run')
    const base=join(root,run)
    for(const job of readdirSync(base)){
      // Native input, elapsed time and isolated component comparisons
      // each have a different control. Never mix them into full releases.
      if(/^reports-(?:pilot|(?:street-)?clock|packets|isolation-cold|component|ceiling|matched)-/.test(job))continue
      const found=/^reports-(?:[a-z0-9-]+-)?(city|forest|dune|street)$/.exec(job)
      if(!found)continue
      const site=found[1]==='street'?'city':found[1],folder=join(base,job)
      const names=readdirSync(folder)
      for(const label of ['clean','1','2','3','4','diag']){
        const has=side=>names.some(n=>n===label+'-'+side||n===label+'-'+side+'.err')
        if(!['base','trial','staged'].some(has))continue
        if(has('base')&&has('staged'))throw Error('Ambiguous baseline '+folder+' '+label)
        const control=has('staged')?'staged':'base'
        const diag=label==='diag'
        const left=loadSide(folder,label+'-'+control,site,diag),right=loadSide(folder,label+'-trial',site,diag)
        const a=left.record,b=right.record,errors=pairErrors(left,right)
        const warning=!![a,b].some(r=>modes.some(m=>r[m]?.issueFrames))
        pairs.push({run,job,label,site,street:!!(a.street||b.street||job.includes('street')),diag,control,
          settle:!!(a.settle||b.settle),a,b,errors,warning,valid:!errors.length})
      }
    }
  }
  if(!pairs.length)throw Error('No paired experiments')
  return {pairs}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [root,out,...series]=process.argv.slice(2)
  if(!root||!out||!series.length)throw Error('Use ROOT OUT ci-N [ci-N ...]')
  const data=results(root,series)
  mkdirSync(out,{recursive:true})
  writeFileSync(join(out,'results.json'),JSON.stringify(data))
  for(const p of data.pairs){
    const detail=r=>[r.ready,r.timed?.fps,r.zoom?.fps,r.timed?.issueFrames,r.zoom?.issueFrames].join('/')
    console.log(p.run,p.job,p.label,p.control,p.valid?'matched':p.errors.join(', '),detail(p.a),detail(p.b))
    if(!p.valid)for(const r of [p.a,p.b])if(r.errors.length)console.log(' ',r.side,r.errors[0].slice(0,86))
  }
  if(existsSync(new URL('./flight-viewer.mjs',import.meta.url))){
    const {viewer}=await import('./flight-viewer.mjs')
    writeFileSync(join(out,'index.html'),viewer(data))
  }
}
