// Re-read CI64 captures without modifying or validating their broken pilot
// intervals. Only reconstruct independent page phases and worker task bounds.
// node scripts/flight-study/cadence-recheck.mjs NEW.json REPORT_ROOT [...]
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {basename,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {cadence} from './cadence.mjs'
import {phases} from './cadence-trace.mjs'
import {outerTasks} from './pressure.mjs'
import {presentation} from './presentation.mjs'
import {auditEntry} from './native-rate.mjs'
import {liveEvidence,pilotEvidence} from './wall-live.mjs'

const read=(dir,k)=>JSON.parse(readFileSync(join(dir,k+'.json'),'utf8'))
const same=(a,b)=>assert.deepEqual(JSON.parse(JSON.stringify(a)),b)
function stats(list){
  if(!list.length)return null
  const x=list.slice().sort((a,b)=>a-b)
  return {n:x.length,mean:x.reduce((a,b)=>a+b,0)/x.length,p50:x[Math.ceil(.5*x.length)-1],p95:x[Math.ceil(.95*x.length)-1]}
}

// The old second listener ran at the tail of the message event. The
// request's handler could already have posted a reply before that point.
// A raw mark from a *different task* is never shifted to fit the request.
export function workerTasks(events,log,origin){
  const main=events.find(e=>e.name==='flight-cpu-start')
  const roles=events.filter(e=>e.name==='flight-worker-pilot')
  assert(roles.length===1&&roles[0].pid===main.pid&&roles[0].tid!==main.tid,'Wrong pilot thread')
  const worker=e=>e.pid===roles[0].pid&&e.tid===roles[0].tid
  const tasks=outerTasks(events.filter(worker))
  const marks=new Map()
  for(const e of events)if(e.name.startsWith('flight-matrix-pilot-')){
    assert(worker(e)&&!marks.has(e.name),'Ambiguous pilot mark')
    marks.set(e.name,e)
  }
  const rows=[]
  let last=-Infinity
  for(const [i,q] of log.pilot.entries()){
    if(q.replyMs==null||q.sentMs>log.start+log.duration)continue
    const seen=marks.get('flight-matrix-pilot-'+i+'-begin')
    assert(seen&&seen.ts>=roles[0].ts,'Missing request listener '+i)
    const task=tasks.find(t=>t.ts<=seen.ts&&seen.ts<t.ts+t.dur)
    assert(task&&task.ts>=last,'Missing or overlapping worker task '+i)
    last=task.ts+task.dur
    const started=task.ts/1000-origin
    assert(started>=q.sentMs-1&&started<=q.replyMs+1,'Worker task outside request '+i)
    const row={i,taskUs:task.ts,taskMs:task.dur/1000,taskCpuMs:task.tdur==null?undefined:task.tdur/1000,
      roundTripMs:q.replyMs-q.sentMs,untilTaskMs:started-q.sentMs}
    // The first reply normally has no post mark. A systems refresh can
    // also close the observer early. Do not impute those missing posts.
    const ends=[...marks.values()].filter(e=>e.name.endsWith('-end')&&task.ts<=e.ts&&e.ts<last)
    const post=marks.get('flight-matrix-pilot-'+(i-1)+'-end')
    if(ends.length===1&&post===ends[0]&&post.ts<=seen.ts){
      const at=post.ts/1000-origin
      assert(at>=q.sentMs-1&&at<=q.replyMs+1,'Worker post outside request '+i)
      row.observedPost=post.name
      row.taskToPostMs=(post.ts-task.ts)/1000
      row.dispatchMs=q.replyMs-at
    }else row.noPost='No unique earlier reply marker in this request task'
    rows.push(row)
  }
  const matched=rows.filter(x=>x.observedPost)
  assert(matched.length,'No independently matched worker posts')
  return {rows,observed:rows.length,matched:matched.length,
    taskMs:stats(rows.map(x=>x.taskMs)),taskCpuMs:stats(rows.map(x=>x.taskCpuMs).filter(Number.isFinite)),
    untilTaskMs:stats(rows.map(x=>x.untilTaskMs)),taskToPostMs:stats(matched.map(x=>x.taskToPostMs)),
    dispatchMs:stats(matched.map(x=>x.dispatchMs))}
}

export function recheck(dir,record){
  const {host,log,data,errors}=record
  assert.deepEqual(errors,['Error: Pilot timestamps disagree'],'Only the original pilot observation may have failed')
  assert.deepEqual(host,read(dir,'host'))
  assert(host.options.trace&&host.duration===log.duration&&host.site===log.site)
  if(host.entry)auditEntry(host,log,basename(host.build),host.site)
  else{
    const copy=structuredClone(log)
    const wall=liveEvidence(copy,host.duration,host.site==='city'?'spaceport':host.site)
    wall.pilot=pilotEvidence(copy,host.duration)
    assert.deepEqual(copy.errors,[])
    same(wall,log.wall)
  }
  const summary=cadence(log,data,host)
  same(summary,record.summary)
  const {events,anchor,pilotHook,dropped}=read(dir,'tasks')
  assert(!pilotHook&&!dropped&&Number.isFinite(anchor),'Expected original listener trace')
  const origin=events.find(e=>e.name==='flight-cpu-start').ts/1000-anchor
  const report=presentation(read(dir,'display'),{...log,
    frames:log.frames.map((f,i)=>({...f,submitted:data.rows[i].mark}))})
  same(report,read(dir,'presentation'))
  const {byPhase,totals,marks}=phases(events,log,origin,data.rows)
  for(const row of data.rows){
    const mark=marks.get('flight-matrix-cadence-'+row.id+'-end')
    assert(Math.abs(mark.ts/1000-origin-row.mark)<.5,'Page trace and presentation clocks differ')
  }
  const result={dir,originalErrors:errors,originalPilotValid:false,summary,byPhase,totals,
    presentation:report.summary,worker:workerTasks(events,log,origin)}
  return result
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [out,...roots]=process.argv.slice(2)
  assert(roots.length,'Supply NEW.json and one or more report or arm directories')
  const results=[]
  for(const root of roots){
    const dirs=existsSync(join(root,'cadence.json'))?[root]:['stock','observe','two','one'].map(a=>join(root,a))
    for(const dir of dirs){
      let record
      try{
        record=read(dir,'cadence')
        const result=recheck(dir,record)
        results.push(result)
        const {rows,...worker}=result.worker
        console.log(JSON.stringify({dir,originalErrors:record.errors,worker,byPhase:result.byPhase}))
      }catch(e){
        const invalid={dir,originalErrors:record?.errors,originalPilotValid:false,error:String(e).slice(0,350)}
        results.push(invalid)
        console.error(invalid)
        process.exitCode=1
      }
    }
  }
  const scope='Original pilot splits remain rejected. Independent page phases and enclosing worker tasks only. The worker request handler starts inside its task. Task-to-post bounds its synchronous time from above. Dispatch is observed from the actual post mark, only where uniquely matched. No missing posts are imputed. No new graphics run.'
  writeFileSync(out,JSON.stringify({scope,results}),{flag:'wx'})
}
