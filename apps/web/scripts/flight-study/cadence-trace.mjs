import {pressureSummary,outerTasks} from './pressure.mjs'
import {retain,presentation} from './presentation.mjs'

// Chrome's task wall time includes driver waits and descheduling. Keep
// thread-clock bounds for a task cut by the wall measurement window.
export function phases(events,log,origin,rows){
  const start=(origin+log.start)*1000,end=start+log.duration*1000
  const totals=pressureSummary(events,start,log.duration)
  const page=events.find(e=>e.name==='flight-cpu-start')
  const marks=new Map()
  for(const e of events)if(e.name.startsWith('flight-matrix-')){
    if(marks.has(e.name))throw Error('Duplicate phase '+e.name)
    marks.set(e.name,e)
  }
  const main=outerTasks(events.filter(e=>e.pid===page.pid&&e.tid===page.tid))
  const intervals=[]
  let prior=start
  for(const {id} of rows){
    let previous
    for(const name of ['begin','prepare','draw','drawn','submit','end']){
      const e=marks.get('flight-matrix-cadence-'+id+'-'+name)
      if(!e||e.pid!==page.pid||e.tid!==page.tid||e.ts<prior)throw Error('Missing page phase '+id+' '+name)
      const stage={begin:'between',prepare:'controls',draw:'world',drawn:'render',submit:'afterDraw',end:'tail'}[name]
      const a=Math.max(start,prior),b=Math.min(end,e.ts)
      if(b>a){
        let active=0,low=0,high=0
        for(const t of main){
          const inside=Math.min(b,t.ts+t.dur)-Math.max(a,t.ts)
          if(inside<=0)continue
          active+=inside
          const used=t.tdur>=0?Math.min(t.tdur,t.dur):undefined
          low+=used==null?0:Math.max(0,used+inside-t.dur)
          high+=used==null?inside:Math.min(inside,used)
        }
        // Chromium versions exposing thread clocks on user timing marks
        // provide a much tighter within-frame estimate for complete phases.
        const delta=e.tts-previous?.tts
        const cpu=b===e.ts&&a===prior&&previous?.tts>0&&delta>=0&&delta<=b-a+10?delta:undefined
        intervals.push({stage,id,wall:(b-a)/1000,active:active/1000,
          low:(cpu??low)/1000,high:(cpu??high)/1000,threadClock:cpu!=null})
      }
      prior=e.ts
      previous=e
    }
  }
  if(prior<end)throw Error('Task trace ends too early')
  const byPhase={}
  for(const i of intervals){
    const r=byPhase[i.stage]??={n:0,threadClock:0,wall:0,active:0,low:0,high:0}
    r.n++
    r.threadClock+=+i.threadClock
    for(const k of ['wall','active','low','high'])r[k]+=i[k]/log.wall.updates
  }
  return {byPhase,intervals,totals,marks,page}
}

function summarize(events,log,origin,rows){
  const {byPhase,intervals,totals,marks,page}=phases(events,log,origin,rows)
  const pilot=[]
  const role=events.filter(e=>e.name==='flight-worker-pilot')
  if(role.length!==1||role[0].pid!==page.pid||role[0].tid===page.tid)throw Error('Expected one dedicated pilot worker')
  for(const [i,q] of log.pilot.entries()){
    if(q.replyMs==null||q.sentMs>log.start+log.duration)continue
    const a=marks.get('flight-matrix-pilot-'+i+'-begin'),b=marks.get('flight-matrix-pilot-'+i+'-end')
    if(!a||!b||a.pid!==b.pid||a.tid!==b.tid||a.pid!==role[0].pid||a.tid!==role[0].tid||
       !(b.ts>=a.ts&&a.ts>=role[0].ts))
      throw Error('Missing or misattributed pilot turn '+i)
    const timing={i,receiveMs:a.ts/1000-origin-q.sentMs,workerMs:(b.ts-a.ts)/1000,
      dispatchMs:q.replyMs-(b.ts/1000-origin)}
    if(!(timing.receiveMs>=-1&&timing.dispatchMs>=-1))
      throw Error('Pilot timestamps disagree at '+i+': '+JSON.stringify(timing))
    if(a.tts>0&&b.tts>=a.tts)timing.threadMs=(b.tts-a.tts)/1000
    pilot.push(timing)
  }
  if(!pilot.length)throw Error('No worker service observation')
  return {scope:'Page wall, active task and CPU bounds in ms per submitted update. Partial phases bounded by enclosing task CPU. Thread mark pairs used only on full phases where available. Spans include descheduling and native waits. Worker post-to-reply timings are elapsed, not CPU.',byPhase,intervals,pilot,totals}
}

export function insideWorker({name,serial},scope=self,mark=key=>performance.mark(key)){
  mark('flight-worker-'+name+'-'+serial)
  if(name!=='flight')return
  let n=0,pilot=false,plan=false,open
  // DedicatedWorkerGlobalScope already has an onmessage handler. A second
  // listener can run *after* the handler and its microtasks have posted the
  // tick. Wrap the actual entry, preserving its return value and receiver.
  const run=scope.onmessage
  if(typeof run!=='function')throw Error('Missing flight worker handler')
  scope.onmessage=function(event){
    const q=event.data
    if(q?.kind==='plan'&&!plan){
      plan=true
      mark('flight-worker-plan')
    }
    if(q?.kind==='pilot'&&q.dt>0){
      if(!pilot){
        pilot=true
        mark('flight-worker-pilot')
      }
      open=n++
      mark('flight-matrix-pilot-'+open+'-begin')
    }
    return run.call(this,event)
  }
  const post=scope.postMessage
  scope.postMessage=function(q,...rest){
    if(open!=null&&q?.kind==='tick'){
      mark('flight-matrix-pilot-'+open+'-end')
      open=undefined
    }
    return post.call(this,q,...rest)
  }
}

export function traceCadence(browser,page){
  let session,serial=0,dropped=false,complete,anchor
  const events=[],display=[]
  const label=w=>{
    const name=/\/([A-Za-z0-9_-]+)\.worker[-.]/.exec(w.url())?.[1]??'unknown'
    const job=w.evaluate(insideWorker,{name,serial:serial++})
    if(name==='flight')return job
    void job.catch(()=>{})
  }
  return {
    async onArmed(){
      session=await browser.newBrowserCDPSession()
      complete=new Promise(resolve=>session.on('Tracing.tracingComplete',e=>{
        dropped=!!e.dataLossOccurred;resolve()
      }))
      session.on('Tracing.dataCollected',({value})=>{
        for(const e of value){
          const {name,ph,pid,tid,ts,tts,dur,tdur}=e
          const end=/^flight-matrix-cadence-(\d+)-end$/.exec(name)
          const selected=retain(end?{...e,name:'flight-submission-'+end[1]}:e)
          if(selected)display.push(selected)
          if(name==='thread_name')events.push({name,pid,tid,thread:e.args.name})
          else if(/^flight-(?:cpu|worker|matrix)-/.test(name)||ph==='X'&&/^(?:ThreadControllerImpl::)?RunTask$/.test(name))
            events.push({name,pid,tid,ts,tts,dur,tdur})
        }
      })
      await session.send('Tracing.start',{transferMode:'ReportEvents',
        categories:'-*,cc,benchmark,gpu,toplevel,disabled-by-default-devtools.timeline,blink.user_timing'})
      await Promise.all(page.workers().map(label))
      anchor=await page.evaluate(()=>performance.mark('flight-cpu-start').startTime)
    },
    async onDone(){
      // Collect the late presentation feedback outside the scored window.
      await page.evaluate(async()=>{
        performance.mark('flight-cpu-stop')
        for(let i=0;i<5;i++)await new Promise(r=>requestAnimationFrame(r))
      })
    },
    async report(save,log,rows){
      if(!session)throw Error('No task trace')
      await session.send('Tracing.end')
      let timer
      try{
        await Promise.race([complete,new Promise((_,reject)=>{
          timer=setTimeout(()=>reject(Error('Timed out draining renderer trace')),30000)
        })])
      }finally{clearTimeout(timer);await session.detach()}
      save('tasks',{events,anchor,pilotHook:'handler',dropped})
      save('display',display)
      if(dropped)throw Error('Lost trace events')
      const origin=events.find(e=>e.name==='flight-cpu-start').ts/1000-anchor
      const report=presentation(display,{...log,frames:log.frames.map((f,i)=>({...f,submitted:rows[i]?.mark}))})
      save('presentation',report)
      if(!log.wall?.updates)throw Error('Missing native movement during trace')
      return {...summarize(events,log,origin,rows),presentation:report.summary}
    }
  }
}
export {summarize as traceSummary}
