// Offline companion to cold-launch --capacity. Supply the runner's UTC
// /usr/bin/log show --style compact output from a single serial campaign.
// node scripts/flight-study/cold-pressure.mjs METAL.log OUT.json RUN_DIR...
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {basename,join} from 'node:path'
import {pathToFileURL} from 'node:url'

// Ignore the diagnostic command's own predicate, other apps and later
// calibration pages. A Metal timeout marks detection, not submission.
export function timeoutTimes(text){
  const times=new Set()
  for(const line of text.split('\n')){
    const m=line.match(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d\.\d+)\s+\S+\s+(?:Google Chrome|Chromium).*\(Metal\).*?(?:GPU Timeout Error|kIOGPUCommandBufferCallbackErrorTimeout)/i)
    if(!m)continue
    const epoch=Date.parse(m[1]+'T'+m[2]+'Z')
    if(Number.isFinite(epoch))times.add(epoch)
  }
  return [...times].sort((a,b)=>a-b)
}

const round=x=>Number.isFinite(x)?Math.round(x*100)/100:null
const sum=(a,fn)=>a.reduce((s,x)=>s+fn(x),0)
export function pressure(samples,from,to){
  // Whole observed samples only. Include all valid system ticks but require
  // a stable tree to partition CPU between Chromium, Node and residual.
  const rows=samples.filter(s=>s.fromEpochMs>=from&&s.toEpochMs<=to&&s.elapsedMs>0)
  const system=rows.filter(s=>s.system)
  const stable=system.filter(s=>!s.issue&&s.parts&&Number.isFinite(s.residualMs))
  const elapsed=list=>sum(list,s=>s.elapsedMs)
  const cores=(list,fn)=>round(sum(list,fn)/elapsed(list))
  return {windowMs:round(to-from),samples:rows.length,systemMs:round(elapsed(system)),stableMs:round(elapsed(stable)),
    gapToCutMs:round(to-rows.at(-1)?.toEpochMs),busy:cores(system,s=>s.system.busyMs),idle:cores(system,s=>s.system.idleMs),
    renderer:cores(stable,s=>s.parts.renderer),graphics:cores(stable,s=>s.parts.graphics),
    runner:cores(stable,s=>s.runnerCpuMs),residual:cores(stable,s=>s.residualMs)}
}

function describe(t,row){
  if(!row)return null
  const {op,frame,turn,name,count,copies,bytes,target,scissor,viewport,outputs,side,texture,buffer,args,first}=row
  const shaders=t.programs[row.program]?.shaders??(row.shader?[row.shader]:undefined)
  const source=name==='generateMipmap'&&texture?t.uploads?.findLast(a=>a.op<op&&a.texture===texture&&a.bytes):null
  return {op,frame,turn,name,ms:row.entered??row.ms,callMs:round(row.returned-row.entered),
    target,count,copies,first,outputs,viewport,side,scissor,shaders,bytes,texture,buffer,args,
    source:source?{op:source.op,bytes:source.bytes,args:source.args}:undefined}
}

// Only exclude work whose covering fence was observed complete BEFORE
// detection. Loss can arrive long after a misleading successful JS poll.
export function queue(t,cut,slack=2){
  const before=cut-slack,after=cut+slack
  const passed=t.gates.filter(g=>g.completed<before)
  const retired=Math.max(0,...passed.map(g=>g.op))
  const waiting=t.gates.filter(g=>g.ms<=after&&!(g.completed<before))
  const tail=t.ring.filter(Boolean).sort((a,b)=>a.op-b.op)
  const entered=a=>(a.entered??a.ms)<=after
  const rows=tail.filter(a=>a.op>retired&&entered(a))
  const candidates=[...t.first,...(t.uploads??[])].filter(a=>a.op>retired&&entered(a)).sort((a,b)=>a.op-b.op)
  const frame=t.frames.findLast(f=>f.ms<=after)
  const through=Math.max(retired,frame?.op??0,waiting.at(-1)?.op??0,rows.at(-1)?.op??0,candidates.at(-1)?.op??0)
  const detail=r=>describe(t,r)
  const counts={}
  for(const r of rows)counts[r.name]=(counts[r.name]??0)+1
  const first=rows[0]?.op===retired+1?rows[0]:null
  const afterFence=waiting.length?rows.filter(r=>r.op>waiting[0].op):[]
  return {cutMs:round(cut),slackMs:slack,frame,retired,through,missing:through-retired-rows.length,
    incomplete:!!t.partial||!!(tail[0]?.op>through+1),
    lastObservedPass:passed.at(-1),waiting:waiting.slice(0,4),waitingCount:waiting.length,
    afterFence:{count:afterFence.length,bytes:sum(afterFence,a=>a.bytes??0)},
    counts,bytes:sum(rows,a=>a.bytes??0),firstPending:detail(first),
    lastEntered:detail(rows.at(-1)),nearCut:rows.filter(r=>r.returned==null||r.returned>=before).slice(-6).map(detail),
    firstUsesAndUploads:candidates.map(detail)}
}

// A signature is a comparable program/layout or allocation category. A
// success with the same signature does not prove identical GPU execution.
function signature(d){
  return JSON.stringify([d.name,d.shaders,d.target,d.outputs,d.scissor,d.viewport,d.count,d.copies,d.bytes,d.args,d.source?.bytes])
}
export function compare(runs,times){
  const controls=runs.filter(r=>r.trace?.status==='ready'&&!r.errors?.length&&
    !times.some(e=>e>=r.trace.origin&&e<=r.end))
  const signatures=new Map(controls.map(r=>[r,new Set([...r.trace.first,...(r.trace.uploads??[])].filter(a=>a.op<=r.trace.end.retired)
    .map(a=>signature(describe(r.trace,a))))]))
  return runs.map(r=>{
    const {trace:t,capacity:c,arm,site,buildId}=r
    const start=t?.origin??r.begin,events=times.filter(e=>e>=start&&e<=r.end)
    const drift=t?.end?.epoch-(start+t?.end?.ms)
    const slack=Number.isFinite(drift)?Math.max(2,Math.ceil(Math.abs(drift))):2
    const age=events.length?events[0]-start:t?.end?.ms??r.end-start
    const samples=c?.watch?.samples??[]
    const summary={arm,site,buildId,status:t?.status??'absent',errors:r.errors,origin:start,events,ageMs:round(age),
      clockSkewMs:round(drift),jsEndMs:t?.end?.ms,jsMinusTimeoutMs:events.length?round(t?.end?.ms-age):null,
      preflight:c?.before?.available?.busyFraction,pressure:pressure(samples,Math.max(start,start+age-6000),start+age)}
    if(!t||!Number.isFinite(age))return summary
    const q=summary.queue=events.length?queue(t,age,slack):queue(t,age+.01,0)
    if(!events.length)return summary
    summary.controls=controls.filter(x=>x.site===site).map(x=>{
      const end=x.trace.origin+age,covered=x.trace.end.ms>=age
      return {arm:x.arm,sameBuild:x.buildId===buildId,ageCovered:covered,
        sameAge:covered?pressure(x.capacity?.watch?.samples??[],Math.max(x.trace.origin,end-6000),end):null,
        alsoRetired:q.firstUsesAndUploads.filter(d=>signatures.get(x).has(signature(d))).map(d=>d.op)}
    })
    return summary
  })
}

function read(dir){
  const file=k=>join(dir,k)
  const get=k=>existsSync(file(k))?JSON.parse(readFileSync(file(k),'utf8')):null
  const data=get('cold.json')??{},capacity=get('capacity.json')
  if(data.runId&&capacity&&data.runId!==capacity.runId)throw Error('Mismatched capacity in '+dir)
  if(data.options&&(!data.options.capacity||data.options.mode!=='passive'))throw Error('Expected passive --capacity in '+dir)
  // A renderer crash may leave only durable first-use and fence markers.
  if(!data.trace&&existsSync(file('marks.jsonl'))){
    const marks=readFileSync(file('marks.jsonl'),'utf8').trim().split('\n').flatMap(line=>{try{return [JSON.parse(line)]}catch{return []}})
    const origin=marks.find(a=>a.kind==='context')?.origin
    if(origin)data.trace={origin,status:'partial',partial:true,ring:[],frames:marks.filter(a=>a.kind==='frame').map(a=>a.item),
      first:marks.filter(a=>a.kind==='first').map(a=>a.row),gates:marks.filter(a=>a.kind==='retired').map(a=>a.item),
      programs:Object.fromEntries(marks.filter(a=>a.program).map(a=>[a.program.id,a.program]))}
  }
  return {...data,capacity,arm:basename(dir),begin:data.begin??capacity?.begin,end:data.end??capacity?.end}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [metal,out,...dirs]=process.argv.slice(2)
  if(!dirs.length)throw Error('Expected UTC_METAL.log REPORT.json RUN_DIR...')
  const times=timeoutTimes(readFileSync(metal,'utf8')),runs=compare(dirs.map(read),times)
  const scope='UTC Metal watchdog detections on the same serial runner. No proof of a specific command. CPU in average cores. Graphics is CPU in GPU process. Residual includes OS work and misses other guests. Only whole samples before cutoff. Controls match age and startup operation signatures separately.'
  writeFileSync(out,JSON.stringify({scope,times,runs},null,2))
  for(const r of runs)console.log(JSON.stringify({arm:r.arm,status:r.status,ageMs:r.ageMs,events:r.events.length,
    pressure:r.pressure,retired:r.queue?.retired,through:r.queue?.through,missing:r.queue?.missing,first:r.queue?.firstPending}))
}
