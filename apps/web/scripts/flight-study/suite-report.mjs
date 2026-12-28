// Run on the same machine or an artifact reader. No dependency on WebGL.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {auditLaunch,scoreCell,identity,crossover,matchCell,mean} from './suite-score.mjs'
const equal=(x,y)=>JSON.stringify(x)===JSON.stringify(y)
function read(dir,key){return JSON.parse(readFileSync(join(dir,key+'.json'),'utf8'))}
function tally(list){
  const counts={}
  for(const key of list)counts[key]=(counts[key]??0)+1
  return counts
}
export function suiteReport(root,{isolate}={}) {
  const manifest=read(root,'manifest')
  const {entries,opts,arms,rounds}=manifest
  if(isolate!==undefined&&(!['A','B'].includes(isolate)||!arms.includes(isolate)||manifest.schema!==2))
    throw Error('Expected a recorded schema 2 arm')
  if(![1,2].includes(manifest.schema)||!['A','ABBA','BAAB'].includes(arms.join(''))||!Number.isSafeInteger(rounds)||rounds<=0||!opts.length||
    new Set(opts.map(o=>o.site)).size!==opts.length||
    opts.some(o=>!/^[a-z0-9-]+$/.test(o.site)||!o.schedule?.length||
      o.schedule.some(c=>!/^[a-z0-9-]+$/.test(c.id)||!Number.isInteger(c.pass)||c.pass<0)||
      new Set(o.schedule.map(c=>c.id+'-'+c.pass)).size!==o.schedule.length)||
    entries.length!==opts.length*arms.length*rounds)throw Error('Invalid schedule')
  const launches=[],rows=[]
  const identified=manifest.schema===2,builds={}
  const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)
  let previousEnd
  const film=existsSync(join(root,'film','summary.json'))?read(join(root,'film'),'summary'):null
  for(const o of opts){
    const batch=entries.filter(e=>e.site===o.site)
    if(!batch.length||batch.length!==rounds*arms.length||batch.some((e,i)=>e.index!==i%arms.length||
      e.round!==Math.floor(i/arms.length)||e.arm!==arms[e.index]||e.key!==[e.site,e.round,e.index,e.arm].join('-')))
      throw Error('Unbalanced schedule for '+o.site)
    const all=batch.map(e=>{
      const dir=join(root,e.key)
      try{
        const host=read(dir,'host'),run=read(dir,'run')
        const errors=auditLaunch(o,host,run)
        if(identified){
          if(!manifest.runId||host.runId!==manifest.runId||!digest(manifest.scorerId)||host.scorerId!==manifest.scorerId)
            errors.push('Recording or scorer identity mismatch')
          if(!!host.capacity!==!!manifest.capacity)errors.push('Mismatched CPU measurement protocol')
          if(!digest(host.buildId)||host.build!==(e.arm==='A'?manifest.build:manifest.trial))
            errors.push('Wrong or unidentified build')
          builds[e.arm]??=host.buildId
          if(builds[e.arm]!==host.buildId)errors.push('Build changed during the comparison')
          if(!Number.isFinite(host.started)||!(run.end>host.started)||previousEnd>host.started)
            errors.push('Overlapping or out of order launches')
          previousEnd=run.end
        }
        const machine=identity(host,run)
        const launch={key:e.key,site:e.site,arm:e.arm,started:host.started,end:run.end,first:run.firstDraw,scenery:run.whole,port:run.port,
          output:run.launch?.output,buildId:host.buildId,ready:run.ready,readyView:run.launch?.ms,plan:run.planningMs,identity:machine,build:host.build,cases:run.completed,errors}
        launches.push(launch)
        return {...e,dir,host,run,errors,machine}
      }catch(e2){
        const errors=[String(e2)]
        launches.push({key:e.key,site:e.site,arm:e.arm,errors})
        return {...e,errors,dir}
      }
    })
    // Keep each arm's own launch history and pose checks, even when the
    // other build failed. An isolated analysis never generates a ratio.
    const info=isolate?all.filter(e=>e.arm===isolate):all
    const first=info[0]
    const mismatches=[]
    for(const [i,b] of info.entries()) {
      if(!equal(first.machine,b.machine))mismatches.push('Different machines or browsers')
      if(i&&info[i-1].run?.end>b.host?.started)mismatches.push('Overlapping renders')
      if(!first.run||!b.run)continue
      for(const k of ['mission','world','seed','place','time','output'])
        if(!equal(first.run.launch?.[k],b.run.launch?.[k]))mismatches.push('Different launch '+k)
      if(!equal(first.run.paths,b.run.paths))mismatches.push('Different surveys')
    }
    for(const c of o.schedule){
      const errs=[...mismatches],blocks=[]
      let ref
      for(const v of info){
        if(v.errors.length)errs.push('Incomplete run '+v.key)
        try{
          const cell=read(v.dir,c.id+'-'+c.pass)
          const assessment=scoreCell(o,c,cell,v.run)
          if(!ref)ref=cell
          const issue=matchCell(ref,cell)
          if(issue)errs.push(issue)
          errs.push(...assessment.errors)
          const speeds=cell.frames.map(f=>f.airSpeed)
          const air=speeds.length&&speeds.every(s=>Number.isFinite(s)&&s>=0)?
            [Math.min(...speeds),Math.max(...speeds)]:undefined
          blocks.push({key:v.key,arm:v.arm,air,...assessment})
        }catch(e){errs.push(v.key+': '+String(e).slice(0,200))}
      }
      const errors=Array.from(new Set(errs))
      const visual=film?.scenarios?.filter(s=>s.id===c.id&&s.pass===c.pass&&s.site===o.site).map(s=>s.status)
      let comparison,status='baseline'
      if(errors.length)status='invalid'
      else if(o.film||o.work)status='diagnostic'
      else if(!blocks.every(v=>v.eligible))status='review'
      else if(isolate)status='isolated'
      else if(arms.length>1){
        comparison=crossover(blocks)
        // Same build in both slots is a calibration, even if a noisy
        // timing pair would otherwise pass the directional screen.
        if(identified&&builds.A===builds.B){
          comparison.signal=comparison.status
          comparison.status='control'
        }
        status=comparison.status
      }
      rows.push({site:o.site,...c,errors,blocks,status,comparison,visual})
    }
  }
  const counts=tally(rows.map(r=>r.status))
  const eligible=rows.filter(r=>r.comparison)
  // One vote per camera/speed at each site, then one vote per site. Gaps
  // never disappear into a headline. All types of timing require valid data.
  const complete=eligible.length>0&&eligible.length===rows.length&&eligible.every(r=>r.status!=='control'&&!r.comparison.noisy)
  const ratio=complete?Math.exp(mean(opts.map(o=>mean(rows.filter(r=>r.site===o.site).map(r=>Math.log(r.comparison.ratio)))))):null
  return {schema:manifest.schema,runId:manifest.runId,scorerId:manifest.scorerId,builds,root,counts,complete,ratio,
    launches:isolate?launches.filter(l=>l.arm===isolate):launches,rows}
}

const fmt=n=>Number.isFinite(n)?Number(n.toFixed(2)):'—'
export function markdown(report){
  const lines=['# Camera and flight workload report','',
    'FPS counts renderer submissions in a deterministic replay. Physics and player input require a separate live check. Blank measurements and failed launches cannot count as wins.','',
    'The 30 Hz delay is the fraction of elapsed time beyond the 33.33 ms allowance per interval. A higher value means more stutter or slower frames. The 95th percentile and maximum expose hitches.','']
  if(report.counts.control)lines.push('Both columns use identical builds. '+report.rows.filter(r=>r.status==='control'&&r.comparison.signal==='faster').length+
    ' apparent gains would have passed the timing screen in this control.','')
  for(const m of [...new Set(report.launches.map(l=>JSON.stringify(l.identity)))]){
    if(!m)continue
    const [os,release,arch,cpu,n,mem,browser,,,sw,gpu]=JSON.parse(m)
    lines.push(os+' '+release+' '+arch+', '+cpu+', '+n+' logical CPUs, '+fmt(mem/2**30)+' GiB, Chromium '+browser+', '+gpu+(sw?' (software)':'')+'.','')
  }
  lines.push('| Scene | View | Speed (m/s) | Status | A → B FPS | A → B p95 (ms) | A → B 30 Hz delay | Worst (ms) |','|---|---|---:|---|---:|---:|---:|---:|')
  for(const r of report.rows){
    const p=r.comparison,base=r.blocks[0]?.costs
    const side=(k,first,scale=1)=>p?fmt(p.reference[k]*scale)+' → '+fmt(p.trial[k]*scale):r.status==='baseline'&&base?fmt(first*scale):'—'
    const worst=p?Math.max(p.reference.worst,p.trial.worst):r.status==='baseline'?base?.max:null
    lines.push('| '+[r.site,r.route+' '+r.view,['launch','space'].includes(r.route)?'frozen':r.speed,r.status,side('fps',base?.fps),side('p95',base?.p95),
      side('late30',base?.at30.fractionLate,100)+(p||r.status==='baseline'?'%':''),fmt(worst)].join(' | ')+' |')
  }
  lines.push('','## Startup','','Times are seconds since navigation. Survey planning and per-view warm-up are separate.','',
    '| Run | First submission | Port available | Scenery available | Ready | Replay start | Cases |','|---|---:|---:|---:|---:|---:|---:|')
  for(const l of report.launches)lines.push('| '+[l.key,...[l.first,l.port,l.scenery,l.ready,l.readyView].map(v=>fmt(v/1000)),l.cases??0].join(' | ')+' |')
  const checks=report.rows.flatMap(r=>r.blocks.map(b=>({run:b.key,id:r.id,pass:r.pass,e:b.evidence})))
    .filter(b=>b.e&&(b.e.offscreen.length||b.e.traced.length||b.e.unresolved.length))
  if(checks.length){
    lines.push('','## Visibility evidence','','Counts include the first pose. An unresolved tile requires review. Direct shadows require an active occlusion tree and a matching trace path. Offscreen counts require conservative projected bounds for every coarse tile.','',
      '| Run | Case | Offscreen only | Unresolved | Direct shadows |','|---|---|---:|---:|---:|')
    for(const {run,id,pass,e} of checks)lines.push('| '+[run,id+' / '+(pass+1),e.offscreen.length,e.unresolved.length,e.traced.length].join(' | ')+' |')
  }
  const issues=report.rows.filter(r=>r.errors.length||r.status==='review')
  if(issues.length)lines.push('','## Withheld comparisons','',...issues.map(r=>'- '+r.site+' '+r.id+' — '+(
    r.errors.slice(0,3).join(', ')||[...new Set(r.blocks.flatMap(b=>Object.keys(b.notes)))].join(', '))))
  return lines.join('\n')+'\n'
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const {positionals,values}=parseArgs({allowPositionals:true,options:{strict:{type:'boolean'}}})
  if(!positionals.length)throw Error('Expected one or more suite output directories')
  for(const dir of positionals){
    const r=suiteReport(dir)
    writeFileSync(join(dir,'score.json'),JSON.stringify(r))
    writeFileSync(join(dir,'score.md'),markdown(r))
    console.log(dir,JSON.stringify({counts:r.counts,ratio:r.ratio,errors:tally(r.rows.flatMap(v=>v.errors.slice(0,1)))}))
    if(r.counts.invalid||values.strict&&(r.counts.review||r.counts.slower||r.counts.mixed))process.exitCode=1
  }
}
