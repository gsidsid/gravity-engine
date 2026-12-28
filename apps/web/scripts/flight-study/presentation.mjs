// Match game frames to Chrome's renderer frame sequences, not all swaps.
// This is a separate diagnostic. Do not substitute its rate for plain runs.
// Do not read Chrome's surface_frame_trace_id through Number. Those IDs
// can be wider than 53 bits and adjacent events can collapse to one key.
// Keep local report tracks, the renderer sequence and layer tree instead.
export function retain(e){
  const {pid,tid,name,ts,ph,dur,tdur,args,id2}=e
  const x={pid,tid,name,ts,ph,dur,tdur}
  if(name==='thread_name')return {...x,thread:args.name}
  if(name==='PipelineReporter'&&(ph==='b'||ph==='e')){
    const f=args?.frame_reporter
    return {...x,track:id2?.local,sequence:f?.frame_sequence,tree:f?.layer_tree_host_id,
      status:f?.state,main:f?.has_main_animation,missing:f?.has_missing_content}
  }
  if(/^flight-submission-\d+$/.test(name)&&ph==='I')
    return {...x,at:args?.data?.startTime}
  if(ph!=='X')return
  if(name==='ProxyMain::BeginMainFrame')return {...x,sequence:args?.begin_frame_id}
  if(name==='Commit')return {...x,sequence:args?.frameSeqId,tree:args?.layerTreeId}
  if(name==='GPUTask')return {...x,page:args?.data?.renderer_pid,bytes:args?.data?.used_bytes}
  if(/^(?:ThreadControllerImpl::)?RunTask$/.test(name)||
      dur>500&&/CommandBuffer|GpuChannel|WaitFor|SwapBuffers|Flush|Fence|SyncToken|WebGL|SharedImage/.test(name))
    return x
}

export async function traceFrames(browser){
  const c=await browser.newBrowserCDPSession()
  const rows=[]
  const complete=new Promise(resolve=>c.on('Tracing.tracingComplete',resolve))
  c.on('Tracing.dataCollected',({value})=>{
    for(const e of value){const keep=retain(e);if(keep)rows.push(keep)}
  })
  await c.send('Tracing.start',{transferMode:'ReportEvents',
    categories:'-*,blink.user_timing,cc,benchmark,gpu,toplevel,disabled-by-default-devtools.timeline'})
  return async()=>{
    await c.send('Tracing.end')
    let timer
    try{
      const status=await Promise.race([complete,new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(Error('Trace collection timeout')),30000)})])
      if(status.dataLossOccurred)throw Error('Browser dropped trace events')
      return rows
    }finally{clearTimeout(timer);await c.detach()}
  }
}

export function spans(events,pid){
  const live=new Map(),rows=[]
  // Track IDs are reused. Never pair a new frame with an earlier end.
  for(const e of events.filter(e=>e.pid===pid&&e.name==='PipelineReporter').sort((a,b)=>a.ts-b.ts)){
    if(e.track==null)throw Error('No local track')
    if(e.ph==='b'){
      if(live.has(e.track))throw Error('Overlapping frames on one report track')
      live.set(e.track,e)
    }else if(e.ph==='e'){
      const b=live.get(e.track)
      if(b)rows.push({...b,end:e.ts})
      live.delete(e.track)
    }
  }
  return rows
}
const quantiles=values=>{
  if(!values.length)return null
  const a=values.toSorted((x,y)=>x-y)
  return {n:a.length,mean:a.reduce((x,y)=>x+y,0)/a.length,p50:a[Math.ceil(a.length/2)-1],
    p95:a[Math.ceil(a.length*.95)-1],max:a.at(-1)}
}
const match=(rows,test)=>rows.filter(test)
const contains=(x,t)=>x.ts<=t&&t<x.ts+x.dur
export function presentation(events,log) {
  const {frames,start,duration}=log
  const marks=events.filter(e=>e.name.startsWith('flight-submission-'))
  if(!marks.length||marks.length!==frames.length||!log.done||!Number.isFinite(start)||!(duration>0))
    throw Error('Incomplete submission record')
  const {pid,tid}=marks[0]
  const local=events.filter(e=>e.pid===pid&&e.tid===tid)
  if(!local.some(e=>e.thread==='CrRendererMain'))throw Error('Missing renderer thread')
  const reports=spans(events,pid)
  const tasks=local.filter(e=>/^(?:ThreadControllerImpl::)?RunTask$/.test(e.name))
  const callbacks=local.filter(e=>e.name==='ProxyMain::BeginMainFrame')
  const commits=local.filter(e=>e.name==='Commit')
  const seen=new Set()
  const samples=frames.map(({ms,t,submitted},i)=>{
    const mark=match(marks,m=>m.name==='flight-submission-'+i)
    if(mark.length!==1||mark[0].pid!==pid||mark[0].tid!==tid||!(submitted>=ms&&
        Math.abs(submitted-mark[0].at)<.2))throw Error('Invalid frame clock or viewer')
    const at=mark[0].ts,origin=at-submitted*1000
    const s={i,ms,t,origin,submitted,status:'unmatched'}
    const owner=match(callbacks,r=>contains(r,at))
    if(owner.length!==1||!Number.isSafeInteger(owner[0].sequence))return s
    const [o]=owner
    s.sequence=o.sequence
    s.callback=o.dur/1000
    if(o.tdur!=null)s.cpu=o.tdur/1000
    const localTasks=match(tasks,e=>contains(e,at))
    if(localTasks.length===1){
      const [q]=localTasks
      s.task=q.dur/1000
      if(q.tdur!=null)s.taskCPU=q.tdur/1000
    }
    const batch=commits.filter(e=>e.sequence===s.sequence&&e.ts>=at&&contains(o,e.ts))
    if(batch.length!==1)return s
    const tree=batch[0].tree
    if(!Number.isSafeInteger(tree))return s
    const key=tree+'/'+s.sequence
    if(seen.has(key))throw Error('Multiple submissions per main frame')
    seen.add(key)
    const options=reports.filter(r=>r.tree===tree&&r.sequence===s.sequence&&r.end>=at)
    // Under load Chrome may report a partial compositor-only update
    // followed by a complete main frame for the same begin-frame ID.
    // Only accept the unique full report. Never count both or use the
    // earlier partial timestamp as presentation of the new canvas.
    const full=options.filter(f=>f.status==='STATE_PRESENTED_ALL')
    if(options.length!==1){
      s.alternatives=options.map(f=>f.status)
      if(full.length!==1||options.some(f=>!['STATE_PRESENTED_ALL','STATE_PRESENTED_PARTIAL'].includes(f.status)))
        return s
    }
    const f=full[0]??options[0]
    s.status=f.status??'unmatched'
    s.missing=f.missing
    s.main=f.main
    if(s.status==='STATE_PRESENTED_ALL'){
      s.presented=(f.end-origin)/1000
      s.tail=(f.end-at)/1000
      s.age=(f.end-f.ts)/1000
      s.eventUs=f.end
    }
    return s
  })
  const zero=samples[0].origin
  if(samples.some(s=>Math.abs(s.origin-zero)>500))throw Error('Inconsistent renderer clock')
  const active=samples.filter(s=>s.ms>=start&&s.ms<=start+duration)
  const shown=active.filter(s=>s.presented!=null)
  const unique=shown.filter((s,i)=>!i||s.eventUs!==shown[i-1].eventUs)
  if(shown.some((s,i)=>i&&s.eventUs<shown[i-1].eventUs))throw Error('Out of order presentation')
  const during=unique.filter(s=>s.presented<=start+duration)
  const count=fn=>active.filter(fn).length
  const waits=local.filter(e=>e.ts>=zero+start*1000&&e.ts<zero+(start+duration)*1000&&e.dur>500&&
    /CommandBuffer|GpuChannel|WaitFor|SwapBuffers|Flush|Fence|SyncToken|WebGL|SharedImage/.test(e.name))
  const gpu=events.filter(e=>e.name==='GPUTask'&&e.page===pid&&e.ts>=zero+start*1000&&e.ts<zero+(start+duration)*1000)
  const summary={n:active.length,unmatched:count(s=>s.status==='unmatched'),shown:shown.length,
    states:Object.fromEntries([...new Set(active.map(s=>s.status))].map(k=>[k,count(s=>s.status===k)])),
    distinct:unique.length,inWindow:during.length,advancing:during.filter((s,i)=>s.t>(during[i-1]?.t??log.before.t)).length,
    incomplete:count(s=>s.missing),callback:quantiles(active.map(s=>s.callback).filter(Number.isFinite)),
    callbackCpu:quantiles(active.map(s=>s.cpu).filter(Number.isFinite)),
    tail:quantiles(shown.map(s=>s.tail)),age:quantiles(shown.map(s=>s.age)),
    gap:quantiles(unique.slice(1).map((s,i)=>(s.eventUs-unique[i].eventUs)/1000)),
    waits:Object.fromEntries([...new Set(waits.map(s=>s.name))].map(name=>[name,
      quantiles(waits.filter(e=>e.name===name).map(e=>e.dur/1000))])),
    service:quantiles(gpu.map(e=>e.dur/1000))}
  return {summary,samples}
}
