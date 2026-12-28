// Partition complete paired comparisons, never the A and B halves. Each
// machine runs one page at a time. Every missing lane or scene is a result.
// node scripts/flight-study/suite-grid.mjs plan core --suite smoke --lanes 2
// node scripts/flight-study/suite-grid.mjs run A core out1 --trial B --headed --suite smoke --lane 1/2
// node scripts/flight-study/suite-grid.mjs report out1 out2 --out combined
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs,isDeepStrictEqual as equal} from 'node:util'
import {pathToFileURL} from 'node:url'
import {options,plan,record} from './suite.mjs'
import {scorerIdentity,buildIdentity} from './suite-identity.mjs'
import {suiteReport,markdown} from './suite-report.mjs'
import {boardHTML} from './suite-board.mjs'
const need=(ok,msg)=>{if(!ok)throw Error(msg)}
const read=(dir,name)=>JSON.parse(readFileSync(join(dir,name+'.json'),'utf8'))
const save=(dir,name,x)=>writeFileSync(join(dir,name+'.json'),JSON.stringify(x))
const count=(list,key)=>list.reduce((out,x)=>{const k=key(x);out[k]=(out[k]??0)+1;return out},{})
const positive=n=>Number.isSafeInteger(n)&&n>=1
const fields={...options,lanes:{type:'string'},lane:{type:'string'},size:{type:'string'},
  out:{type:'string'},strict:{type:'boolean'}}
const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)

// Use one page per world by default. With --size keep each camera's
// speed sweep intact. Reversed passes always revisit exactly the group
// they first saw, including any explicitly selected cases.
export function split(opts,size=0,lanes=1){
  need(positive(lanes)&&lanes<=64&&Number.isSafeInteger(size)&&(size===0||size>=3),'Bad lane count or page size')
  const groups=[]
  for(const o of opts){
    const cases=o.schedule.filter(c=>c.pass===0)
    const packages=new Map()
    for(const c of cases){
      const key=c.route+'-'+c.view
      if(!packages.has(key))packages.set(key,[])
      packages.get(key).push(c.id)
    }
    let part=0,ids=[]
    function finish(){
      if(!ids.length)return
      const include=new Set(ids)
      const schedule=o.schedule.filter(c=>include.has(c.id))
      // The weight only assigns work. It never weights a measurement.
      const weight=(o.mission.port?10:o.mission.space?3:6)+schedule.length
      groups.push({key:o.site+'-'+(++part),o:{...o,schedule},weight})
      ids=[]
    }
    if(size){
      for(const names of packages.values()){
        if(ids.length+names.length>size)finish()
        ids.push(...names)
      }
    }else ids=cases.map(c=>c.id)
    finish()
  }
  need(lanes<=groups.length,'More lanes than independent groups')
  const load=Array(lanes).fill(0)
  for(const g of groups.toSorted((a,b)=>b.weight-a.weight)){
    const index=load.indexOf(Math.min(...load))
    g.lane=index+1
    load[index]+=g.weight
  }
  return groups
}
export function design(config,size,lanes){
  const {opts,rounds,arms}=config
  const groups=split(opts,size,lanes)
  return {version:1,lanes,size,opts,arms,rounds,
    groups:groups.map(({key,o,lane})=>({key,site:o.site,lane,cases:o.schedule.length}))}
}
function validate(grid){
  need(grid?.version===1&&positive(grid.rounds)&&grid.rounds<=12&&Array.isArray(grid.opts)&&grid.opts.length&&
    new Set(grid.opts.map(o=>o.site)).size===grid.opts.length&&['A','ABBA','BAAB'].includes(grid.arms?.join('')),
    'Invalid grid design')
  for(const o of grid.opts)need(/^[a-z0-9-]+$/.test(o.site)&&o.schema===2&&o.schedule?.length&&
    o.schedule.every(c=>/^[a-z0-9-]+$/.test(c.id)&&Number.isSafeInteger(c.pass)&&c.pass>=0)&&
    new Set(o.schedule.map(c=>c.id+'/'+c.pass)).size===o.schedule.length,'Invalid grid cases')
  need(equal(design(grid,grid.size,grid.lanes),grid),'Modified or incomplete partition')
  const groups=split(grid.opts,grid.size,grid.lanes)
  need(groups.reduce((a,g)=>a+g.o.schedule.length,0)===grid.opts.reduce((a,g)=>a+g.schedule.length,0),'Missing scheduled cases')
  return groups
}
export function layout({groups,arms,rounds,opts}){
  const cases=groups.reduce((n,g)=>n+g.cases,0),runs=arms.length*rounds
  return {worlds:opts.length,cases,pages:groups.length*runs,
    timedIntervals:opts.reduce((n,o)=>n+(!o.work&&!o.film?o.schedule.length*o.steps*runs:0),0),
    poses:opts.reduce((n,o)=>n+o.schedule.length*(o.steps+1)*runs,0),
    captures:opts.reduce((n,o)=>n+(o.film?o.schedule.length*(Math.ceil(o.steps/o.film)+1)*runs:0),0),groups}
}

export async function lane(config,size,part,lanes){
  const grid=design(config,size,lanes)
  const groups=validate(grid)
  need(positive(part)&&part<=lanes,'Invalid lane index')
  const builds={A:buildIdentity(config.build)}
  if(config.trial)builds.B=buildIdentity(config.trial)
  mkdirSync(config.out)
  const meta={grid,part,builds,scorerId:scorerIdentity()}
  save(config.out,'grid',meta)
  let complete=true
  for(const {lane:oLane,key,o} of groups){
    if(oLane!==part)continue
    const out=join(config.out,key)
    try{
      const ok=await record({...config,opts:[o],out})
      const score=suiteReport(out)
      save(out,'score',score)
      writeFileSync(join(out,'score.md'),markdown(score))
      console.log(key,score.counts)
      if(!ok||score.counts.invalid)complete=false
    }catch(error){
      complete=false
      console.error(key,String(error).slice(0,350))
    }
  }
  return complete
}

// An unavailable group stays on the dashboard, with no direction or
// timing claim. All comparisons in a group are invalid on a lost launch.
export function missing(g,reason){
  const rows=g.o.schedule.map(c=>({site:g.o.site,...c,blocks:[],status:'invalid',errors:[reason]}))
  return {schema:2,rows,launches:[],counts:{invalid:rows.length},complete:false,ratio:null}
}

export function readGrid(roots){
  need(roots.length,'Supply at least one lane')
  const sources=new Map(),ids=new Set(),pages=[]
  let grid,groups,builds,scorerId
  for(const root of roots){
    const m=read(root,'grid')
    if(!grid){
      grid=m.grid;groups=validate(grid);builds=m.builds;scorerId=m.scorerId
      need(digest(scorerId)&&digest(builds?.A)&&(grid.arms.length===1||digest(builds.B)),'Unidentified campaign')
    }
    need(equal(grid,m.grid)&&equal(builds,m.builds)&&scorerId===m.scorerId,'Incompatible builds, scorer or plan')
    need(positive(m.part)&&m.part<=grid.lanes&&!sources.has(m.part),'Duplicate or unexpected lane')
    sources.set(m.part,root)
  }
  for(const g of groups){
    const root=sources.get(g.lane)
    let result,fault,byBuild
    try{
      need(root,'Missing lane '+g.lane)
      const path=join(root,g.key)
      const m=read(path,'manifest')
      // A manifest is JSON. In-memory default boolean properties must
      // survive that round trip as well as the exact case sequence.
      need(equal(m.opts,[g.o])&&equal(m.arms,grid.arms)&&m.rounds===grid.rounds&&m.schema===2&&m.scorerId===scorerId,
        'Different case or run order')
      need(m.runId&&!ids.has(m.runId),'Duplicate recording')
      ids.add(m.runId)
      const actual=suiteReport(path)
      need(actual.launches.every(l=>!l.buildId||l.buildId===builds[l.arm]),'Changed build in group')
      byBuild=[...new Set(grid.arms)].map(arm=>availability(suiteReport(path,{isolate:arm}),arm,
        grid.arms.filter(a=>a===arm).length*grid.rounds))
      result=actual
    }catch(e){
      fault=String(e.message).split('\n')[0].slice(0,180)
      result=missing(g,fault)
    }
    pages.push({group:g.key,lane:g.lane,fault,result,byBuild})
  }
  return {grid,builds,scorerId,reader:scorerIdentity(),pages}
}

// A broken reference launch must veto its whole comparison. The trial
// still has a measurable failure rate and an absolute performance target.
// Report every scheduled repeat or none. Do not compute an improvement
// from these independent numbers, even if both arms completed.
export function availability(score,arm,expected){
  const {launches,rows}=score
  const ok=launches.length===expected&&launches.every(l=>l.arm===arm&&!l.errors.length)
  const cases=rows.map(r=>{
    const metrics=ok&&r.status==='isolated'&&r.blocks.length===expected&&r.blocks.every(b=>
      b.eligible&&b.arm===arm&&!b.errors.length&&b.costs?.n>0&&Number.isFinite(b.costs.fps)&&
      b.costs.fps>0&&Number.isFinite(b.costs.p95)&&b.costs.p95>0&&
      Number.isFinite(b.costs.max)&&b.costs.max>=b.costs.p95)
    const repeats=metrics?r.blocks.map(({costs:c})=>({fps:c.fps,p95:c.p95,max:c.max,late:c.at30.fractionLate})):[]
    return {id:r.id,pass:r.pass,status:metrics?'measured':ok?r.status==='isolated'?'invalid':r.status:'unavailable',repeats}
  })
  const complete=launches.filter(l=>!l.errors.length)
  return {arm,expected,complete:complete.length,readyMs:complete.map(l=>l.ready),
    failedContexts:launches.filter(l=>l.errors.some(e=>/context lost|context_lost_webgl/i.test(e))).length,
    measured:cases.filter(x=>x.repeats.length).length,
    at30:cases.filter(x=>x.repeats.length&&x.repeats.every(r=>r.p95<=1000/30&&r.max<=100)).length,
    at60:cases.filter(x=>x.repeats.length&&x.repeats.every(r=>r.p95<=1000/60&&r.max<=100)).length,cases}
}

export function coverage(pages){
  const rows=pages.flatMap(({result})=>result.rows)
  // Cross-hardware reporting uses counts only. A scenario can meet a
  // target only if each repeat of the tested arm meets it, with ready
  // imagery. Neither mean FPS nor a pooled mean hides a slow camera.
  const usable=rows.filter(r=>['baseline','control','slower','faster','mixed','inconclusive'].includes(r.status))
  const reaches=(r,hz)=>{
    const arms=r.status==='control'?['A','B']:r.status==='baseline'?['A']:['B']
    return arms.every(arm=>{
      const repeat=r.blocks.filter(b=>b.arm===arm)
      return repeat.length>0&&repeat.every(({eligible,costs:c})=>eligible&&
        Number.isFinite(c?.p95)&&c.p95>0&&c.p95<=1000/hz&&Number.isFinite(c.max)&&c.max>=c.p95&&c.max<=100)
    })
  }
  return {scheduled:rows.length,usable:usable.length,counts:count(rows,r=>r.status),
    meets30:usable.filter(r=>reaches(r,30)).length,meets60:usable.filter(r=>reaches(r,60)).length,
    groups:pages.map(({group,lane,fault,result})=>({group,lane,fault,counts:result.counts,launches:result.launches.length,
      surveyed:result.rows.length,issues:result.launches.filter(l=>l.errors.length>0).length}))}
}

export function publish(data,out){
  const {pages,grid,builds,reader,scorerId}=data
  const report={grid,builds,reader,scorerId,coverage:coverage(pages),
    availability:pages.map(({group,byBuild})=>({group,byBuild}))}
  const totals=report.coverage
  mkdirSync(out)
  save(out,'coverage',report)
  const scores=pages.map(({result,byBuild})=>({...result,byBuild}))
  writeFileSync(join(out,'index.html'),boardHTML(scores,{together:true}))
  const lines=['# Flight coverage','',
    '[Inspect cameras, speeds and loading](index.html) · [Machine-readable coverage](coverage.json)','',
    totals.usable+' usable timing cases out of '+totals.scheduled+' scheduled. Each pass counts separately.',
    totals.meets30+' meet the 30 Hz screen and '+totals.meets60+' meet 60 Hz. Every trial repeat must have a 95th percentile at or below the frame allowance and no interval over 100 ms. A baseline uses its own repeats. Same-build controls require both arms to pass. Missing, failed, unready and instrumented cases cannot pass.','',
    'These are submissions on fixed paths. A timing signal still needs repeated visual qualification and live controls. Jobs on different hosts are kept separate.','',
    '| Job | Lane | World and group | Cases | Launches | Withheld or failed |','|---:|---:|---|---:|---:|---:|']
  for(const [i,g] of totals.groups.entries())lines.push('| '+[i+1,g.lane,g.group,g.surveyed,g.launches,(g.counts.invalid??0)+(g.counts.review??0)].join(' | ')+' |')
  for(const arm of new Set(grid.arms)){
    const planned=grid.rounds*grid.arms.filter(a=>a===arm).length
    const list=pages.map(p=>p.byBuild?.find(r=>r.arm===arm))
    const sum=key=>list.reduce((n,x)=>n+(x?.[key]??0),0)
    const times=values=>values.map(x=>x.toFixed(1)).join(' / ')||'—'
    lines.push('','## '+arm+' alone · '+builds[arm].slice(0,12),'',
      sum('complete')+' of '+planned*pages.length+' launches completed cleanly. '+sum('failedContexts')+' recorded graphics '+(sum('failedContexts')===1?'loss. ':'losses. ')+
      sum('measured')+' cases have every repeat ready. '+sum('at30')+' meet 30 Hz and '+sum('at60')+' meet 60 Hz.','',
      'These figures describe this build alone. Only the paired screen can compare builds. Each group lists time to control for clean launches. A failed launch withholds every case in that group.','',
      '| Group | Clean launches | Ready seconds | Measured cases | 30 Hz | 60 Hz |','|---|---:|---|---:|---:|---:|')
    for(const [i,a] of list.entries())lines.push('| '+[pages[i].group,(a?.complete??0)+' / '+planned,
      a?times(a.readyMs.map(n=>n/1000)):'—',a?.measured??0,a?.at30??0,a?.at60??0].join(' | ')+' |')
    lines.push('','| Group | Case | Pass | FPS in order | p95 ms | Worst ms |','|---|---|---:|---|---|---|')
    for(const [i,a] of list.entries())if(a)for(const c of a.cases)if(c.repeats.length)
      lines.push('| '+[pages[i].group,c.id,c.pass+1,...['fps','p95','max'].map(k=>times(c.repeats.map(r=>r[k])))].join(' | ')+' |')
  }
  if(reader!==scorerId)lines.push('','Scoring code differs from the recorded version. This is a historical reanalysis.')
  writeFileSync(join(out,'coverage.md'),lines.join('\n')+'\n')
  return report
}
export async function main(argv=process.argv.slice(2)){
  const {positionals:[cmd,...args],values:v}=parseArgs({args:argv,allowPositionals:true,options:fields})
  if(cmd==='report'){
    need(v.out,'Provide a new --out directory')
    const report=publish(readGrid(args),v.out)
    const {counts,usable,scheduled,meets30,meets60}=report.coverage
    console.log({counts,usable,scheduled,meets30,meets60})
    if(counts.invalid||v.strict&&(report.scorerId!==report.reader||counts.review||counts.slower||counts.mixed))process.exitCode=1
    return
  }
  need(['plan','run'].includes(cmd)&&args.length===(cmd==='plan'?1:3),'Expected plan SITES, run BUILD SITES NEW_DIR, or report DIR... --out NEW_DIR')
  const [part,lanes]=v.lane?v.lane.split('/').map(Number):[1,+(v.lanes??1)]
  need(v.lane==null||/^[1-9]\d*\/[1-9]\d*$/.test(v.lane)&&v.lanes==null,'Use --lane 1/2 or --lanes 2')
  const size=+(v.size??0),config=cmd==='plan'?plan('A',args[0],'preview',v):plan(...args,v)
  if(cmd==='plan'){
    console.log(JSON.stringify(layout(design(config,size,lanes)),null,2))
    return
  }
  need(!v.lanes,'Use --lane INDEX/TOTAL when running a subset')
  if(!await lane(config,size,part,lanes))process.exitCode=1
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await main()
