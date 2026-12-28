// Existing cadence captures only. No new browser or GPU timing.
// node scripts/flight-study/scenery-slices.mjs NEW.json .../fast-forest/{stock,one,two}
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {outerTasks} from './pressure.mjs'
import {phases} from './cadence-trace.mjs'

const id=e=>e.pid+'/'+e.tid
const sum=(r,k,n)=>r[k]=(r[k]??0)+n
const span=(t,a,b)=>Math.max(0,Math.min(b,t.ts+t.dur)-Math.max(a,t.ts))
function union(events,a,b){
  let end=a,total=0
  for(const t of events){
    const lo=Math.max(t.ts,end),hi=Math.min(t.ts+t.dur,b)
    if(hi>lo){total+=hi-lo;end=hi}
  }
  return total
}

// Count enclosing worker tasks once. CPU inside partial tasks unknown,
// bounded using their thread clocks. Wall overlap does not prove preemption.
export function loadSlices(tasks,gpu,a,b){
  const starts=[],r={wall:b-a,graphics:union(gpu,a,b),
    waits:union(gpu.filter(t=>/WaitFor|Finish|Fence/.test(t.name)),a,b),
    flushes:union(gpu.filter(t=>/Flush/.test(t.name)),a,b),scenery:0,plan:0,pilot:0,
    sceneLow:0,sceneHigh:0,atLeastTwo:0,atLeastFour:0,none:0}
  for(const t of tasks){
    const inside=span(t,a,b)
    if(!inside)continue
    if(t.kind==='pilot'||t.kind==='plan'){r[t.kind]+=inside;continue}
    r.scenery+=inside
    starts.push([Math.max(t.ts,a),1],[Math.min(t.ts+t.dur,b),-1])
    const cpu=t.tdur>=0?Math.min(t.tdur,t.dur):undefined
    r.sceneLow+=cpu==null?0:Math.max(0,cpu+inside-t.dur)
    r.sceneHigh+=cpu==null?inside:Math.min(cpu,inside)
  }
  starts.sort((x,y)=>x[0]-y[0])
  let n=0,last=a
  for(const [ts,d] of [...starts,[b,0]]){
    if(!n)r.none+=ts-last
    if(n>=2)r.atLeastTwo+=ts-last
    if(n>=4)r.atLeastFour+=ts-last
    n+=d
    last=ts
  }
  return r
}

export function analyze(events,display,anchor,log,rows){
  const origin=events.find(e=>e.name==='flight-cpu-start').ts/1000-anchor
  const {marks,intervals,totals,page}=phases(events,log,origin,rows)
  const roles=new Map(totals.tasks.filter(t=>t.page&&t.role).map(t=>[t.id,t.role]))
  const workers=outerTasks(events.filter(t=>roles.has(id(t)))).map(t=>({...t,kind:roles.get(id(t))}))
    .filter(t=>/^(?:plan|pilot|landscape|gardener|pasture|far|order|driftwood|sowing|sprigs|shelf)(-|$)/.test(t.kind))
  const graphics=display.filter(e=>id(e)===id(page)&&e.dur>0&&
    /CommandBuffer|GpuChannel|WaitFor|SwapBuffers|Flush|Fence|SyncToken|WebGL|SharedImage/.test(e.name)).sort((x,y)=>x.ts-y.ts)
  assert(workers.length&&display.some(e=>id(e)===id(page)&&e.name==='ProxyMain::BeginMainFrame'))
  const count=log.wall.updates
  const end=(origin+log.start+log.duration)*1000
  let start=(origin+log.start)*1000,i=0
  const parts=[],phasesMs={}
  for(const {id} of rows)for(const name of ['begin','prepare','draw','drawn','submit','end']){
    const stop=Math.min(end,marks.get('flight-matrix-cadence-'+id+'-'+name).ts)
    if(stop<=start)continue
    const p=intervals[i++]
    assert(p.id===id&&Math.abs(p.wall*1000-(stop-start))<.05)
    const r=loadSlices(workers,graphics,start,stop)
    for(const k of Object.keys(r))r[k]/=1000
    r.mainLow=p.low;r.mainHigh=p.high;r.active=p.active
    // A named span may itself include CPU, preemption or unrelated work.
    r.unattributed=Math.max(0,r.active-r.mainHigh-r.graphics)
    const row=phasesMs[p.stage]??={}
    for(const [k,v] of Object.entries(r))sum(row,k,v/count)
    parts.push({id,stage:p.stage,...r})
    start=stop
  }
  assert.equal(i,intervals.length)
  return {phasesMs,parts}
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [out,...dirs]=process.argv.slice(2)
  assert(dirs.length,'Supply NEW.json followed by one or more cadence arm folders')
  const results=[]
  for(const dir of dirs){
    const read=k=>JSON.parse(readFileSync(join(dir,k+'.json'),'utf8'))
    try{
      const {log,data,errors}=read('cadence')
      assert(!errors.length||errors.length===1&&errors[0]==='Error: Pilot timestamps disagree')
      const {events,anchor}=read('tasks')
      const r=analyze(events,read('display'),anchor,log,data.rows)
      results.push({dir,originalErrors:errors,...r})
      for(const [k,p] of Object.entries(r.phasesMs))if(['world','render','between'].includes(k))
        console.log(dir,k,Object.fromEntries(Object.entries(p).map(([k,v])=>[k,+v.toFixed(2)])))
    }catch(e){
      results.push({dir,error:String(e)})
      console.error(dir,String(e))
      process.exitCode=1
    }
  }
  const scope='Milliseconds per in-window submission. Graphics is the union of captured named Chrome spans over 0.5 ms, including CPU and descheduling. Waits and flushes can overlap. Unattributed is main active wall less CPU upper bound and captured graphics. It can contain untraced blocking, preemption, and virtualization. Scenery is summed worker task wall, sceneLow/high bound worker CPU. Counts of active tasks overlap and do not prove CPU contention.'
  writeFileSync(out,JSON.stringify({scope,results}),{flag:'wx'})
}
