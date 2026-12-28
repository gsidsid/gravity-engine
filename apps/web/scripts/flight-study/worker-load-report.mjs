// A single pasture worker executes jobs in send order, one at a time.
// postedAt is sampled before calling postMessage. data.ms covers only
// the synchronously executed worker body. No callback latency is added.
// Allow 1 ms for each elapsed or absolute clock reading (Chrome).
function waitingAtReassignment(jobs) {
  const finished=new Map(), stale=new Set()
  for(const j of jobs){
    if(!Number.isFinite(j.postedAt)||!Number.isFinite(j.ms))continue
    const earliest=Math.max(j.postedAt-1,finished.get(j.worker)??0)
    if(j.kind==='survey'&&j.superseded&&!j.upload&&j.supersededAt+1<earliest)stale.add(j)
    finished.set(j.worker,earliest+Math.max(0,j.ms-1))
  }
  return stale
}

// Bin by *arrival* interval. Warm-up and post-route callbacks never enter
// per-frame means. An address seen in a different arm is not a first-flight hit.
export function workerReport(data, routes) {
  const reports = []
  const stale=waitingAtReassignment(data.jobs)
  for (const {mode, sequence, steps, timing, frames} of routes) {
    const groups = {}, counters = {}, byScale = {}
    const byFrame = Array.from({length:steps}, () => ({callback:0, worker:0, jobs:0}))
    for (const job of data.jobs) {
      const end = job.end
      if (!end || end[0] !== sequence || !end[1] || end[1] > steps || end[2]) continue
      const n = end[1]-1, f = byFrame[n]
      const key = job.kind, ms = job.ms ?? 0
      f.jobs++
      f.callback += job.callback ?? 0
      f.worker += ms
      const row = groups[key] ??= {jobs:0, ms:0, main:0, roundTrip:0, bytes:0, maxAge:0, framesLate:0}
      row.jobs++
      row.ms += ms
      row.main += job.callback ?? 0
      row.roundTrip += job.trip ?? 0
      row.bytes += job.bytes ?? 0
      const age = job.start[0] === sequence ? end[1]-job.start[1] : end[1]
      row.maxAge = Math.max(row.maxAge, age)
      if (age >= 2) row.framesLate++
      function add(name) {
        const c = counters[key+'.'+name] ??= {jobs:0, ms:0, main:0}
        c.jobs++
        c.ms += ms
        c.main += job.callback ?? 0
      }
      if (job.sameAddress) add('address')
      if (job.sameArm) add('samePassAddress')
      if (job.exact) {
        add('inputHit')
        if (job.samePassHit) add('samePassInputHit')
      }
      if (job.racing) add('overlappingAddress')
      if (job.changed) {
        add('inputChanged')
        if (job.channels===1) add('heightOnly')
      }
      if (job.changed && job.sameOutput) add('changedButSameReply')
      if (job.gardenShape) add('shapeAddress')
      if (job.kind === 'survey') {
        const level = byScale[job.scale] ??= {jobs:0, ms:0, stale:0, obsolete:0, hits:0}
        level.jobs++
        level.ms += ms
        if (job.samePassHit) level.hits++
        if (!job.upload) {
          level.stale++
          add('noUpload')
          if (job.superseded) {
            level.obsolete++
            add('slotReassigned')
            if(stale.has(job))add('reassignedBeforeWorkerStart')
          }
        }
      }
      if (key === 'order' && job.bytes && !job.upload) add('noListUpload')
      if (key === 'far') {
        for (const k of ['trees','cached','repacked','localRepacked','generated'])
          row[k] = (row[k] ?? 0) + job[k]
        // Mixed packets have one aggregate clock. Never assume that two
        // different kinds of tree cost the same.
        if (job.generated && job.repacked === job.generated) add('allGeneratedRepeated')
        if (job.generated && job.localRepacked === job.generated) add('allGeneratedRepeatedSamePass')
        if (job.repacked) add('anyGeneratedRepeated')
        if (!job.generated) add('allCached')
      }
    }
    const mean = sum => Math.round(1000*sum/steps)/1000
    const totals = byFrame.reduce((t,f) => ({main:t.main+f.callback, worker:t.worker+f.worker}),{main:0,worker:0})
    for (const row of [...Object.values(groups),...Object.values(counters),...Object.values(byScale)]) {
      row.ms = mean(row.ms)
      if (row.main != null) row.main = mean(row.main)
      if (row.roundTrip != null) row.roundTrip = Math.round(100*row.roundTrip/row.jobs)/100
    }
    reports.push({mode, sequence, steps, elapsedPerFrame:timing && mean(timing.elapsed),
      submittedCPU:frames && mean(frames.slice(1).reduce((t,f)=>t+f.cpu,0)),
      callback:mean(totals.main), worker:mean(totals.worker), groups, counters, byScale})
  }
  return {reports, errors:data.errors,
    notes:'ms is worker-reported elapsed per flight interval, and main is handler elapsed per interval including any nested posts. Worker clocks overlap one another, main and GPU. order/floor have only post-to-reply roundTrip averaged per job. Counts and bytes are totals. Counters overlap. Address-only evidence never qualifies as an exact hit. No upload can include a late or disposed tile. slotReassigned records a different owner. reassignedBeforeWorkerStart requires the same worker, no upload and an earlier reassignment than the FIFO lower bound on compute start. Reused far packets already cost no generation. Mixed batches give bounds only. No FPS or pixel equivalence inference.'}
}

// Bounds for profile.mjs --lawn before exact input instrumentation.
// The observed address, owner and timing are known, the ground samples are not.
export function priorLawn(log, routes) {
  const history = new Map(), owners = new Map()
  const phase = stamp => [routes.find(r => r.mode === stamp[0])?.sequence ?? -1,stamp[1],stamp[2]]
  const jobs = log.jobs.map(j=>{
    const {kind,i,j:z,scale,workerMs:ms,slot}=j
    const key = [kind,i,z,scale].join('/')
    const start=phase(j.start), end=j.end&&phase(j.end)
    const old = history.get(key)
    const job = {kind,scale,start,end,ms,upload:slot!=null,
      sameAddress:!!old,sameArm:!!old && old.start[0]===start[0]}
    history.set(key,job)
    if (kind==='survey') {
      const k=[scale,(i%8+8)%8,(z%8+8)%8].join('/')
      const before=owners.get(k)
      // Order is only known to the enclosing interval in old traces.
      if (before?.end && before.end[0]===start[0] && before.end[1]>start[1] &&
          !before.end[2] && !before.upload && before.key!==key) before.superseded=true
      job.key=key
      owners.set(k,job)
    }
    return job
  })
  return {...workerReport({...log,jobs},routes),prior:'Only address repetition is available. Same-interval reassignments and exact repeats are unknown.'}
}

if (process.argv[1]?.endsWith('worker-load-report.mjs')) {
  const {readFileSync} = await import('node:fs')
  const read = name=>JSON.parse(readFileSync(process.argv[2]+'/'+name+'.json','utf8'))
  const report=priorLawn(read('lawn'),[read('timed'),read('zoom')])
  console.log(JSON.stringify(report,null,2))
}
