// node scripts/flight-study/suite-qualify.mjs TIMING_DIR FILM_DIR [--out NEW_DIR] [--strict | --inspect]
// Compare fresh scores from the two artifact sets. Never qualify a speed
// change from filenames, repurposed score.json files or nearby camera poses.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {isDeepStrictEqual as same,parseArgs} from 'node:util'
import {suiteFilm} from './suite-film.mjs'
import {suiteReport} from './suite-report.mjs'
import {identity,matchCell} from './suite-score.mjs'
import {scorerIdentity} from './suite-identity.mjs'

const check=(ok,msg)=>{if(!ok)throw Error(msg)}
const read=(root,name)=>JSON.parse(readFileSync(join(root,name+'.json'),'utf8'))
const close=(x,y,d)=>Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x-y)<=d
const vector=(x,y,d)=>x==null&&y==null||Array.isArray(x)&&x.length===y?.length&&x.every((v,i)=>close(v,y[i],d))
const digest=id=>typeof id==='string'&&/^[0-9a-f]{64}$/.test(id)
function common(o){
  const {work,screen,film,aligned,...scene}=o
  return scene
}
export function pairPlans(timing,film){
  check(['ABBA','BAAB'].includes(timing.arms?.join(''))&&timing.trial&&film.trial,'Paired baseline and trial builds are required')
  check([timing,film].every(m=>m.schema===2&&m.runId&&digest(m.scorerId)),
    'Missing recording provenance. Use --inspect for legacy runs or recapture with schema 2')
  check(timing.runId!==film.runId&&timing.scorerId===film.scorerId,'Duplicate recording or different scorer identities')
  check(same(timing.arms,film.arms)&&same(timing.entries,film.entries)&&timing.rounds===film.rounds&&
    Number.isSafeInteger(timing.rounds)&&timing.rounds>0,'Mismatched run order, entries or repetitions')
  check(timing.opts?.length&&timing.opts.length===film.opts?.length&&
    new Set(timing.opts.map(o=>o.site)).size===timing.opts.length,'Mismatched or duplicate sites')
  const wanted=[]
  for(const [index,o] of timing.opts.entries()){
    const f=film.opts[index]
    check(o.schema===2&&f.schema===2,'Expected two canonical schema 2 surveys')
    check(!o.work&&!o.screen&&!o.film&&!o.aligned,'Expected uninstrumented timing workload')
    check(f.aligned===true&&Number.isSafeInteger(f.film)&&f.film>0&&f.film<=f.steps,'Expected phase-aligned film')
    check(/^[a-z0-9-]+$/.test(o.site)&&o.schedule?.length&&o.schedule.every(c=>
      /^[a-z0-9-]+$/.test(c.id)&&Number.isSafeInteger(c.pass)&&c.pass>=0)&&
      new Set(o.schedule.map(c=>c.id+'-'+c.pass)).size===o.schedule.length,'Invalid or duplicate scenarios')
    check(same(o.schedule,f.schedule),'Mismatched selected cases, passes or schedule at '+o.site)
    check(o.steps===f.steps&&o.warm===f.warm,'Mismatched steps or warm-up at '+o.site)
    check(same(common(o),common(f)),'Mismatched scene, dimensions, rate or camera plan at '+o.site)
    for(let round=0;round<timing.rounds;round++)for(const [i,arm] of timing.arms.entries())
      wanted.push({site:o.site,round,index:i,arm,key:[o.site,round,i,arm].join('-')})
  }
  check(same(wanted,timing.entries),'Noncanonical entry schedule')
}

// Timing can start on any phase. The unjittered camera, launch, frozen
// spatial trajectory, actual scene lens and every intervening pose must match.
export function pairFrames(timing,film,steps){
  check(timing.frames?.length===steps+1&&film.frames?.length===steps+1,'Incomplete matched trajectory')
  const issue=matchCell(timing,film)
  check(!issue,issue)
  for(const [i,a] of timing.frames.entries()){
    const b=film.frames[i]
    check(a.i===i&&b.i===i&&close(a.seconds,b.seconds,1e-6)&&close(a.expected,b.expected,1e-5)&&
      close(a.time,a.expected,1e-5)&&close(b.time,b.expected,1e-5),'Mismatched sample clock at '+i)
    check(['band','mode','deck','scene'].every(key=>same(a[key],b[key]))&&
      ['level','requested','seat','orbit'].every(key=>close(a[key],b[key],1e-6))&&
      vector(a.projection,b.projection,1e-6)&&vector(a.view,b.view,1e-5)&&
      vector(a.eye,b.eye,.001)&&vector(a.pose,b.pose,.001)&&vector(a.observer,b.observer,.001)&&
      vector(a.position,b.position,.001)&&vector(a.sun,b.sun,1e-5),'Mismatched registered frame at '+i)
    check(b.phase===i%32,'Unexpected film phase at '+i)
  }
}

function pairRuns(timingRoot,filmRoot,timing,film,ids){
  const problems=new Map()
  for(const {key,site,arm} of timing.entries){
    const issues=problems.get(site)??[]
    problems.set(site,issues)
    try{
      const pair=[[timingRoot,timing],[filmRoot,film]].map(([root,m])=>{
        const dir=join(root,key),host=read(dir,'host'),run=read(dir,'run')
        check(host.runId===m.runId&&host.scorerId===m.scorerId,'Recording or scorer identity differs from manifest')
        check(host.build===(arm==='A'?m.build:m.trial),'Wrong build path for arm '+arm)
        check(digest(host.buildId)&&digest(host.scorerId),'Missing buildId or scorerId. Recapture with an identified fixture')
        ids[arm]??=host.buildId
        ids.scorer??=host.scorerId
        check(host.buildId===ids[arm],'Build content differs for arm '+arm)
        check(host.scorerId===ids.scorer,'Scorer content differs')
        check(host.scorerId===ids.current,'Current scorer does not match the captured scorer')
        return {run,hardware:identity(host,run)}
      })
      const [a,b]=pair
      check(same(a.hardware,b.hardware),'Different GPU, host or browser')
      check(['mission','world','seed','place','time','output'].every(k=>same(a.run.launch?.[k],b.run.launch?.[k])),
        'Mismatched launch')
      check(same(a.run.paths,b.run.paths),'Mismatched physical surveys')
    }catch(e){issues.push(key+' '+e.message)}
  }
  return problems
}

// Each recording is already checked for serial execution. Check the actual
// launch windows across recordings too, including different rounds and sites.
// Back-to-back or interleaved but disjoint launches are fine.
function checkOverlap(timed,film,problems){
  const windows=records=>records.filter(r=>{
    if(Number.isFinite(r.started)&&Number.isFinite(r.end)&&r.end>r.started)return true
    problems.get(r.site).push('Invalid launch window '+r.key)
    return false
  }).sort((a,b)=>a.started-b.started)
  const photos=windows(film)
  let j=0
  for(const a of windows(timed)){
    while(j<photos.length&&photos[j].end<=a.started)j++
    for(let k=j;k<photos.length&&photos[k].started<a.end;k++){
      const b=photos[k]
      if(b.end<=a.started)continue
      const message='Overlapping timing '+a.key+' and film '+b.key+' launches'
      problems.get(a.site).push(message)
      if(b.site!==a.site)problems.get(b.site).push(message)
    }
  }
}

// Veto rather than explain away an isolated new hitch. A hot average and a
// good p95 can both coexist with a half-second pause in a 64-interval run.
export function tailVeto(blocks){
  check(blocks.length>0&&blocks.length%4===0,'Missing matched tail pairs')
  const reasons=new Set()
  for(let i=0;i<blocks.length;i+=2){
    const [first,last]=blocks.slice(i,i+2)
    check(['AB','BA'].includes(first.arm+last.arm),'Unbalanced tail pair')
    const [a,b]=first.arm==='A'?[first.costs,last.costs]:[last.costs,first.costs]
    check([a,b].every(x=>x&&[x.max,x.p95,x.over100,x.at30?.fractionLate].every(Number.isFinite)),'Missing tail measurements')
    if(b.p95>a.p95*1.1&&b.p95-a.p95>2)reasons.add('p95 rose over 10% and 2 ms')
    if(b.over100>a.over100)reasons.add('More intervals above 100 ms')
    if(b.max>100&&b.max>a.max*1.2&&b.max-a.max>1000/30)reasons.add('New worst hitch')
    if(b.at30.fractionLate>a.at30.fractionLate+.05)reasons.add('30 Hz late time rose over five percentage points')
  }
  return [...reasons]
}

export function qualification({timing,visual,tails,issues=[],warnings=[],dense,control,repeated}){
  if(issues.length||timing==='invalid'||!visual.length||visual.includes('invalid'))return 'invalid'
  if(visual.includes('changed'))return 'visual-change'
  if(tails.length||['mixed','slower'].includes(timing))return 'regression-risk'
  if(warnings.length||timing==='review'||visual.some(s=>s!=='clear'))return 'review'
  if(control)return 'same-build-control'
  if(timing!=='faster')return 'inconclusive'
  if(!dense)return 'sampled-only'
  return repeated?'qualified-faster':'needs-repeat'
}

// Photo readbacks give streaming jobs more time to finish. Check only each
// build against its own timed run. A change to instancing between A and B
// is legitimate. A sustained change for the same build merits inspection.
export function workloadGaps(timed,photos){
  const gaps=[]
  for(const [field,floor] of [['activeMeshes',12],['cards',8192],['branches',64]]){
    let first,peak,affected=0
    for(let i=0;i<timed.length;i++){
      if(field!=='activeMeshes'&&(dormant(timed[i])||dormant(photos[i])))continue
      const a=timed[i][field],b=photos[i][field]
      if(!Number.isFinite(a)||!Number.isFinite(b))continue
      const high=Math.max(a,b),delta=Math.abs(a-b)
      if(delta<floor||delta<.25*high)continue
      first??=i
      affected++
      if(!peak||delta>peak.delta)peak={i,timed:a,film:b,delta}
    }
    if(affected>=Math.ceil(timed.length*.2))gaps.push({field,first,affected,peak,floor})
  }
  return gaps
}

const dormant=f=>f.low===false||f.active===false

// Large, short-lived detail losses can recover in the time spent reading
// back a single picture. These counters signal a mismatch in the workload,
// never a pixel verdict. Do not equate fewer calls or meshes with less detail.
export function detailSpikes(timed,photos){
  const spikes=[]
  for(const [field,floor] of [['cards',8192],['branches',64],['tiles.metres',0]]){
    const spacing=field==='tiles.metres'
    const value=f=>spacing?f.tiles?.metres:f[field]
    const valid=x=>Number.isFinite(x)&&(spacing?x>0:x>=0)
    let first,peak,affected=0,missing
    for(const [i,t] of timed.entries()){
      const p=photos[i]
      // The globe can retain dormant local counters from a previous view.
      if(dormant(t)||dormant(p))continue
      if(spacing&&!(t.low&&p.low&&t.active&&p.active))continue
      const a=value(t),b=value(p)
      if(!valid(a)||!valid(b)){
        // Optional vegetation instrumentation may be absent on both sides.
        if(spacing||valid(a)!==valid(b))missing??={i,timed:a??null,film:b??null}
        continue
      }
      const high=Math.max(a,b),delta=Math.abs(a-b)
      if(delta<floor||delta<high*(spacing ? .75 : .5))continue
      first??=i
      affected++
      if(!peak||delta>peak.delta)peak={i,timed:a,film:b,delta}
    }
    if(affected||missing)spikes.push({field,first,affected,peak,missing})
  }
  return spikes
}

function inspectCell(timingRoot,filmRoot,o,film,entries,c,time,diagnostic,shots,problems,ids){
  const issues=[...problems,...time.errors,...diagnostic.errors],warn=new Set()
  const expected=Math.ceil(o.steps/film.film)+1
  const samples=shots.reduce((n,s)=>n+s.samples.length,0)
  const expectedSamples=expected*entries.length/4
  if(shots.length!==entries.length/4||shots.some((s,i)=>s.round!==i||s.samples.length!==expected))
    issues.push('Incomplete or unregistered image evidence')
  const workload=[]
  for(const {key,arm} of entries){
    try{
      const file=c.id+'-'+c.pass
      const t=read(join(timingRoot,key),file),p=read(join(filmRoot,key),file)
      pairFrames(t,p,o.steps)
      const stale=cell=>cell.frames.filter(f=>f.tiles?.stale).length
      const gaps=workloadGaps(t.frames,p.frames)
      if(t.frames.some((f,i)=>Number.isFinite(f.activeMeshes)!==Number.isFinite(p.frames[i].activeMeshes)))
        warn.add('Incomplete same-build mesh counts')
      for(const {field} of gaps)warn.add('Same-build counts for '+field+' differ by at least 25% on 20% or more poses')
      const spikes=detailSpikes(t.frames,p.frames)
      for(const {field,affected,missing} of spikes){
        if(missing)warn.add('Incomplete same-build '+field+' evidence')
        if(affected)warn.add(field==='tiles.metres'?'Same-build terrain spacing under the camera differs by at least 4× on a pose':
          'Same-build counts for '+field+' differ by at least 50% on a pose')
      }
      workload.push({key,arm,timedStreaming:stale(t),filmStreaming:stale(p),warmTiming:t.warm.frames,warmFilm:p.warm.frames,gaps,spikes})
    }catch(e){issues.push(key+' '+e.message)}
  }
  if(time.blocks.some(b=>!b.eligible)||diagnostic.blocks.some(b=>!b.eligible))
    warn.add('Pending detail, scene or camera checks')
  // Prefetch can stay active for the whole run. A substantial imbalance
  // can also signify that one build is seeing less incoming work.
  if(workload.length===entries.length)for(let i=0;i<workload.length;i+=2){
    const a=workload[i],b=workload[i+1]
    if(Math.abs(a.timedStreaming-b.timedStreaming)>(o.steps+1)*.2||
       [a,b].some(r=>Math.abs(r.timedStreaming-r.filmStreaming)>(o.steps+1)*.2))
      warn.add('Streaming duty differs by over 20 percentage points')
  }
  const tails=!time.errors.length&&time.blocks.every(b=>b.costs)?tailVeto(time.blocks):[]
  const visual=shots.map(s=>s.status)
  for(const s of shots)if(s.errors.length)issues.push(...s.errors)
  const warnings=[...warn],dense=film.film===1
  const status=qualification({timing:time.status,visual,tails,issues,warnings,dense,control:ids.A===ids.B,repeated:entries.length>=8})
  const comp=time.comparison
  return {site:o.site,id:c.id,pass:c.pass,status,timing:time.status,visual,issues:[...new Set(issues)],warnings,tails,
    samples,expectedSamples,frames:(o.steps+1)*entries.length/4,stride:film.film,dense,workload,
    timingEvidence:comp&&{reference:comp.reference,trial:comp.trial,ratio:comp.ratio,worstDrift:comp.worstDrift},
    proof:shots.map(s=>({round:s.round,warnings:s.warnings,
      spatial:s.evidence.spatial?.file,temporal:s.evidence.temporal?.file}))}
}

function markdown(report){
  const lines=['# Paired flight review','',report.scope,'',
    'Qualified cases '+report.coverage.qualified+' of '+report.coverage.scheduled+
      '. Registered image quartets '+report.coverage.samples+' of '+report.coverage.frames+' possible poses, including uncovered intervals.','']
  for(const issue of report.errors)lines.push('- '+issue)
  if(report.inspection){
    lines.push('','## Independent recording inventory','','These recordings are listed independently. Legacy recordings without content IDs cannot qualify.','',
      '| Set | Scene | Cases | Steps | Warm | Film stride | Build IDs | Current scorer |',
      '|---|---|---:|---:|---:|---:|---|---|')
    for(const row of report.inspection)lines.push('| '+[row.kind,row.site,row.cases,row.steps,row.warm,row.film,
      row.identified?'available':'missing',row.current?'matches':'missing or different'].join(' | ')+' |')
    lines.push('','See summary.json for per-recording positions and raw elapsed intervals. No cross-recording comparison is inferred.')
  }
  if(report.rows.length)lines.push('','[Visual evidence](film/index.html) · [Source measurements](summary.json)','',
    '| Scene | Scenario | Pass | Timing | Images | Sampled poses | Decision |',
    '|---|---|---:|---|---|---:|---|')
  for(const r of report.rows){
    const evidence=r.timingEvidence
    const ms=evidence?' ('+evidence.reference.ms.toFixed(2)+' → '+evidence.trial.ms.toFixed(2)+' ms)':''
    lines.push('| '+[r.site,r.id,r.pass,r.timing+ms,r.visual.join(', '),r.samples+'/'+r.frames,r.status].join(' | ')+' |')
  }
  const notes=report.rows.filter(r=>r.issues.length||r.warnings.length||r.tails.length)
  if(notes.length)lines.push('','## Reasons for withholding a result','')
  for(const r of notes)lines.push('- '+r.site+' '+r.id+' pass '+r.pass+' — '+
    [...r.issues,...r.warnings,...r.tails].join(', ').replaceAll('\n',' ').slice(0,800))
  lines.push('','## Coverage limits','',
    'An image quartet compares two baseline and two trial captures. Sampled-only rows skipped intermediate frames. A changed image can reflect streaming or noise, so inspect the saved crops. A review is unresolved. A new severe hitch vetoes a timing win.',
    'Same-build detail warnings compare timing with film at matching poses. A single gap of at least half the larger count and 64 branches or 8,192 cards, or a fourfold terrain spacing change, calls for review. These counters alone cannot establish a visual change.',
    'These recordings drive the camera and scenery at fixed simulation steps. They do not establish display cadence, real pilot responsiveness or equivalence at untested poses.')
  return lines.join('\n')+'\n'
}

// Deliberately separate inventories for archived schemas, e.g. before
// content identities or fixed surveys. Never pair rows by just their names.
function inventory(kind,dir,m,current){
  return m.opts.map(o=>{
    const entries=m.entries.filter(e=>e.site===o.site)
    const runs=entries.map(({key,arm})=>{
      check(/^[a-z0-9-]+$/i.test(key),'Unexpected recording folder')
      const entry={key,arm,recordings:[]}
      const folder=join(dir,key)
      try{
        const {build,buildId,scorerId}=read(folder,'host')
        const {errors,issues,completed,launch}=read(folder,'run')
        Object.assign(entry,{build,buildId,scorerId,errors,issues,completed,launch})
        for(const c of o.schedule){
          check(/^[a-z0-9-]+$/.test(c.id)&&Number.isInteger(c.pass),'Invalid historical scenario')
          const {frames}=read(folder,c.id+'-'+c.pass)
          entry.recordings.push({id:c.id,pass:c.pass,start:frames[0]?.pose,end:frames.at(-1)?.pose,
            poses:frames.length,photos:frames.filter(f=>f.image).length,
            elapsedMs:o.film||o.work?undefined:frames.at(-1)?.ms-frames[0]?.ms})
        }
      }catch(e){entry.incomplete=e.message}
      return entry
    })
    return {kind,site:o.site,cases:o.schedule.length,steps:o.steps,warm:o.warm,film:o.film,runs,
      identified:!!runs.length&&runs.every(r=>digest(r.buildId)),current:!!runs.length&&runs.every(r=>r.scorerId===current)}
  })
}

export async function suiteQualify(timingRoot,filmRoot,{inspect=false,out=join(timingRoot,inspect?'inspection':'qualification')}={}){
  check(![timingRoot,filmRoot].some(r=>resolve(r)===resolve(out)),'Choose a separate qualification output folder')
  mkdirSync(out,{recursive:true})
  const report={schema:1,timingRoot,filmRoot,ids:{current:scorerIdentity()},rows:[],errors:[],counts:{},qualified:false,
    coverage:{scheduled:0,qualified:0,frames:0,samples:0},
    scope:'Qualification requires two or more four-launch timing crossovers, matching builds, scorer, schedule and actual poses, no tail veto, and clear images at every replayed frame.'}
  try{
    const a=read(timingRoot,'manifest'),b=read(filmRoot,'manifest')
    report.coverage.scheduled=a.opts.reduce((n,o)=>n+o.schedule.length,0)
    report.coverage.frames=a.opts.reduce((n,o)=>n+(o.steps+1)*o.schedule.length*a.rounds,0)
    if(inspect){
      report.scope='Inspection only. Historical recordings cannot provide a qualification verdict.'
      report.inspection=[...inventory('timing',timingRoot,a,report.ids.current),...inventory('film',filmRoot,b,report.ids.current)]
      try{pairPlans(a,b)}catch(e){report.scope+=' '+e.message+'.'}
    }else{
      pairPlans(a,b)
      report.ids.timing=a.runId
      report.ids.film=b.runId
      const problems=pairRuns(timingRoot,filmRoot,a,b,report.ids)
      // Regenerate from source PNGs. Any older visual verdict alongside
      // the recordings has no vote in the joint decision.
      const timings=suiteReport(timingRoot),diagnostics=suiteReport(filmRoot)
      checkOverlap(timings.launches,diagnostics.launches,problems)
      const photos=await suiteFilm(filmRoot,{out:join(out,'film')})
      for(const [k,o] of a.opts.entries()){
        const entries=a.entries.filter(e=>e.site===o.site)
        for(const c of o.schedule){
          const select=r=>r.site===o.site&&r.id===c.id&&r.pass===c.pass
          const time=timings.rows.find(select),work=diagnostics.rows.find(select)
          const row=inspectCell(timingRoot,filmRoot,o,b.opts[k],entries,c,time,work,photos.scenarios.filter(select),problems.get(o.site),report.ids)
          report.rows.push(row)
          if(row.status!=='invalid')report.coverage.samples+=row.samples
          if(row.status==='qualified-faster')report.coverage.qualified++
          report.counts[row.status]=(report.counts[row.status]??0)+1
        }
      }
      report.qualified=report.coverage.scheduled>0&&report.coverage.qualified===report.coverage.scheduled
    }
  }catch(e){report.errors.push(String(e?.message??e).slice(0,600))}
  writeFileSync(join(out,'summary.json'),JSON.stringify(report))
  writeFileSync(join(out,'report.md'),markdown(report))
  return report
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const {positionals:[timingRoot,filmRoot],values}=parseArgs({allowPositionals:true,
    options:{out:{type:'string'},strict:{type:'boolean'},inspect:{type:'boolean'}}})
  if(!filmRoot||values.inspect&&values.strict)throw Error('Expected TIMING_DIR FILM_DIR [--out NEW_DIR] [--strict | --inspect]')
  const r=await suiteQualify(timingRoot,filmRoot,values)
  console.log(JSON.stringify({errors:r.errors,qualified:r.qualified,counts:r.counts,coverage:r.coverage}))
  if(r.errors.length||r.counts.invalid||r.counts['visual-change']||r.counts['regression-risk']||values.strict&&!r.qualified)process.exitCode=1
}
