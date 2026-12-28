// Always recompute the CPU data from nested Chromium events. CI 42 stored
// preliminary per-thread sums without removing the duplicate stream.
import {readFileSync,writeFileSync,readdirSync,mkdirSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {pressureSummary} from './pressure.mjs'
import {liveEvidence,pilotEvidence} from './wall-live.mjs'
import {courseEvidence,checkEntry} from './native-entry.mjs'
import assert from 'node:assert/strict'

const read=file=>JSON.parse(readFileSync(file))
const fmt=(v,d=1)=>Number.isFinite(v)?Number(v.toFixed(d)):'—'
export function workerResult(q,device,tasks){
  const {log:l,entry,workers,arm,viewport,gpu,blocked,origin}=q
  const errors=[...l.errors],row={site:l.site,entry,arm,errors,blocked}
  if(errors.length)return row
  assert.equal(l.mode,entry?'pressure-entry':'pressure')
  assert.equal(l.duration,entry?4000:12000)
  assert.equal(q.version,device.version)
  assert.equal(gpu,device.gl.renderer)
  assert.ok(!/swiftshader|llvmpipe/i.test(gpu))
  assert.equal(blocked,workers.reduce((s,w)=>s+w.blocked,0))
  assert.equal(arm==='stock'||arm==='audio',blocked===0)
  for(const {name,blocked,kinds} of workers)if(blocked&&name==='flight')assert.equal(kinds.plan,blocked)
  if(entry){checkEntry(l);assert.deepEqual(courseEvidence(l),l.course)}
  const w=liveEvidence(l,l.duration,l.launch.mission)
  if(w)w.pilot=pilotEvidence(l,l.duration)
  assert.equal(l.errors.length,0)
  assert.deepEqual(l.wall,w)
  const size=[viewport.width,viewport.height]
  assert.deepEqual(size,[1280,720])
  const active=l.frames.filter(f=>f.ms<=l.start+l.duration)
  for(const f of [l.before,...active]){
    assert.deepEqual(f.output,size)
    assert.deepEqual(f.render,size)
  }
  const n=active.length
  assert.equal(n,w.updates)
  const time=pressureSummary(tasks,(origin*1000+l.start)*1000,l.duration)
  const threads=time.tasks.map(t=>({label:t.role??t.thread,id:t.id,cpu:t.cpu,wall:t.wall,uncertain:t.uncertain}))
  const group=pattern=>threads.filter(t=>pattern.test(t.label)).reduce((s,t)=>s+t.cpu,0)/n
  assert.ok(time.totalMs<=l.duration*device.threads*1.02)
  const sorted=active.map((f,i)=>f.ms-(active[i-1]?.ms??l.start)).sort((a,b)=>a-b)
  return {...row,updates:n,fps:w.updatesPerSecond,new:w.advancingUpdates,pace:w.simPerRealSecond,
    metres:w.displacementM,p95:sorted[Math.ceil(.95*n)-1],pending:w.pending,incomplete:w.incomplete,
    driver:group(/^CrGpuMain$/),page:time.mainMs/n,active:time.mainActiveMs/n,
    work:time.workersMs/n,workers,threads,unused:threads.reduce((s,t)=>s+t.uncertain,0)/n,
    plan:group(/^plan$/),pilot:group(/^pilot$/),landscape:group(/^landscape-/),
    plants:group(/^(pasture|gardener|order|sowing|far|sprigs)-/),total:time.totalMs/l.duration,
    trees:entry&&l.site==='forest'?active.reduce((s,i)=>s+(i.trees??0),0)/n:undefined,
    link:entry&&l.site==='forest'?active.reduce((s,i)=>s+(i.branches??0),0)/n:undefined,
    calls:(active.at(-1).calls-l.before.calls)/n}
}
export function pressureRun(dir){
  const devices=[],groups=[]
  for(const name of readdirSync(dir).filter(f=>/^reports-cpu-(?:forest|dune|city|(?:rev|entry)-(?:forest|city))$/.test(f))){
    const root=join(dir,name),device=read(join(root,'device.json')),rows=[]
    for(const launch of readdirSync(root).filter(k=>/^\d+-/.test(k)).sort()){
      const path=join(root,launch)
      try{
        const q=read(join(path,'pressure.json'))
        if(!launch.endsWith('-'+q.arm))throw Error('Misplaced treatment')
        const r=workerResult(q,device,q.log.errors.length?[]:read(join(path,'tasks.json')))
        rows.push({launch,...r})
      }catch(e){rows.push({launch,errors:['Validation failure '+String(e).slice(0,176)]})}
    }
    const desc=device.cpu+' · '+device.threads+' logical CPUs · '+device.ram/2**30+' GiB RAM · Chrome '+device.version+' · '+device.gl.renderer+' · 1280 × 720'
    if(!devices.includes(desc))devices.push(desc)
    groups.push({name:name.slice(12),device:devices.indexOf(desc),rows})
  }
  return {devices,groups}
}
export function report(r){
  const out=['# Which background work delays a frame?','',
    'All pages run one trial build with the real pilot, camera inputs and renderer. Each group uses a single GitHub Actions macOS 15 machine. Compare only within the group. Rows are in launch order. The groups called entry and rev start at 160 m/s and run for 4 s. The others run for 12 s from spawn. The rev group reverses the order of fast forest treatments on another instance.','',
    'Only stock renders the ordinary workload. Quiet holds new scenery and forecast requests, scenery leaves forecasts running, forecast holds only the next prediction, terrain holds the landscape and shelf workers, plants holds the vegetation workers, and audio disables the AudioContext. The regular pilot is always live. Dropping requests may change which assets are drawn. FPS counts submissions to the graphics API. These diagnostics are intentionally unsuitable as playable results.','',
    'Page measures CPU time on the main game thread per submission. Busy measures elapsed time in its top-level tasks including waits. Driver measures CPU time in Chrome’s GPU process main thread. The remaining CPU columns use directly tagged worker threads. Times overlap. Sum of active CPU divided by elapsed time is the number of cores observed busy inside recorded tasks. Tasks are nested in Chrome traces, so enclosing spans count once. Edge spans are assigned only the CPU time they must have spent inside the measurement window. Missing timers and untraced work count as zero. These are lower bounds. The original per-thread sums in the pressure.json files for run 42 double-counted nested tasks and are superseded here.','']
  for(const group of r.groups){
    out.push('## '+group.name,'',r.devices[group.device],'',
      '| Launch | FPS | New states | Moved m | p95 ms | Page ms | Busy ms | Driver ms | Pilot ms | Plan ms | Land ms | Plants ms | Cores | Trees | Branches | Held |',
      '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|')
    for(const q of group.rows){
      if(q.errors.length){out.push('| '+q.launch+' | failed |'+' — |'.repeat(14));continue}
      out.push('| '+[q.launch,fmt(q.fps,2),q.new,fmt(q.metres,0),fmt(q.p95,0),fmt(q.page),fmt(q.active),fmt(q.driver),fmt(q.pilot),fmt(q.plan),fmt(q.landscape),fmt(q.plants),fmt(q.total,2),fmt(q.trees,0),fmt(q.link,0),q.blocked].join(' | ')+' |')
    }
    out.push('')
    for(const q of group.rows.filter(q=>q.errors.length))out.push('- '+q.launch+' — '+q.errors[0].split('\n')[0].slice(0,175))
    out.push('')
  }
  return out.join('\n')
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [, , root,out]=process.argv
  if(!existsSync(root)||!out)throw Error('Expected input run and report destination')
  const r=pressureRun(root)
  if(!r.groups.length)throw Error('No studies')
  mkdirSync(out,{recursive:true})
  writeFileSync(join(out,'TASKS.md'),report(r))
  writeFileSync(join(out,'tasks.json'),JSON.stringify(r))
  for(const g of r.groups)console.log(g.name,g.rows.length,g.rows.filter(q=>q.errors.length).length,g.rows.filter(q=>q.errors[0]?.startsWith('Validation')).map(q=>q.errors[0].slice(0,75)))
}
