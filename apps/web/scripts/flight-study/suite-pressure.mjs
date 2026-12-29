// Optional, host-side evidence only. No browser hooks or processes until
// start(). Only the preceding process table is kept, never written out.
import {execFile} from 'node:child_process'
import {cpus} from 'node:os'

// Darwin displays minutes:seconds.hundredths, procps often shows integer
// seconds with an optional day count. Keep the observed precision.
export function cpuTime(text){
  const m=/^(?:(?:(\d+)-)?(\d+):)?(\d+):(\d\d)(?:\.(\d{1,9}))?$/.exec(text)
  if(!m||+m[4]>59||(m[2]!=null&&+m[3]>59))return null
  const [,days=0,hours=0,minutes,whole,fraction='']=m
  const seconds=days*86400+hours*3600+minutes*60+Number(whole)
  if(!Number.isSafeInteger(seconds*1000))return null
  const quantumMs=1000/10**fraction.length
  return {ms:seconds*1000+Number(fraction)*quantumMs,quantumMs}
}

// Private identifiers live in a Map for lineage matching. Leave descendants
// of missing ancestors unassigned. In particular, a runner child adopted
// by init must not turn into apparent background load on the next sample.
export function processTable(text,{root,observer,previous}){
  const rows=new Map()
  let malformed=0,observerCpuMs=null,quantumMs=0
  for(const line of text.split('\n')){
    if(!line.trim())continue
    const m=/^\s*(\d+)\s+(\d+)\s+(\S+)\s*$/.exec(line)
    const time=m&&cpuTime(m[3])
    if(!time||rows.has(+m[1])){malformed++;continue}
    if(+m[1]===observer){observerCpuMs=time.ms;continue}
    rows.set(+m[1],{parent:+m[2],ms:time.ms})
    quantumMs=Math.max(quantumMs,time.quantumMs)
  }
  function classify(id){
    const r=rows.get(id)
    if(!r)return 'unknown'
    if(r.side)return r.side
    r.side='unknown' // also stops cycles
    const prior=previous?.rows.get(id)
    const side=id===root?'runner':r.parent===0?'external':classify(r.parent)
    r.owned=side==='runner'||!!prior?.owned
    r.side=r.owned&&side!=='runner'?'unknown':side
    return r.side
  }
  let unknown=0
  for(const id of rows.keys())if(classify(id)==='unknown')unknown++
  return {rows,rootSeen:rows.has(root),malformed,unknown,observerCpuMs,quantumMs}
}

// Raw os.cpus() tick deltas summed over logical CPUs. A different number
// of processors or a regressed counter makes the whole interval uncertain.
export function systemDelta(before,after){
  if(!before?.length||before.length!==after?.length)return null
  let busyMs=0,idleMs=0
  for(let i=0;i<before.length;i++){
    for(const key of ['user','nice','sys','irq','idle']){
      const diff=after[i]?.times?.[key]-before[i]?.times?.[key]
      if(!Number.isFinite(diff)||diff<0)return null
      if(key==='idle')idleMs+=diff
      else busyMs+=diff
    }
  }
  return {cpus:before.length,busyMs,idleMs}
}

// Compare only stable, visible identities. A process that arrives or
// leaves mid-interval has no defensible delta, even when it used much CPU.
export function processDelta(a,b){
  const coverage={
    visible:[a?.rows.size??null,b?.rows.size??null],
    unknown:[a?.unknown??null,b?.unknown??null],
    malformed:[a?.malformed??null,b?.malformed??null],
    rootSeen:[a?.rootSeen??false,b?.rootSeen??false],
    observerSeen:[a?.observerCpuMs!=null,b?.observerCpuMs!=null],
  }
  if(!a?.rootSeen||!b?.rootSeen)return {runnerCpuMs:null,externalCpuMs:null,coverage}
  let joins=0,exits=0,reparents=0,resets=0,unassigned=0
  let runner=0,external=0,runnerCpuMs=0,externalCpuMs=0
  for(const [id,r] of b.rows){
    const prev=a.rows.get(id)
    if(!prev){joins++;continue}
    if(r.parent!==prev.parent){reparents++;continue}
    if(r.ms<prev.ms){resets++;continue}
    if(r.side!==prev.side||r.side==='unknown'){unassigned++;continue}
    if(r.side==='runner'){runner++;runnerCpuMs+=r.ms-prev.ms}
    else {external++;externalCpuMs+=r.ms-prev.ms}
  }
  for(const id of a.rows.keys())if(!b.rows.has(id))exits++
  Object.assign(coverage,{joins,exits,reparents,resets,unassigned,runner,external,
    quantumMs:Math.max(a.quantumMs,b.quantumMs)})
  return {runnerCpuMs:runner?runnerCpuMs:null,externalCpuMs:external?externalCpuMs:null,coverage}
}

function readProcesses(){
  return new Promise((resolve,reject)=>{
    const child=execFile('ps',['-A','-o','pid=,ppid=,time='],
      {env:{...process.env,LC_ALL:'C'},timeout:2500,maxBuffer:8*1024*1024},
      (err,text,stderr)=>err?reject(err):resolve({text,observer:child.pid,warning:!!stderr.trim()}))
  })
}

export function watchPressure({interval=1500,read=readProcesses,ticks=cpus,root=process.pid}={}){
  if(!Number.isSafeInteger(interval)||interval<=0)throw Error('Expected a positive sampling interval in ms')
  const samples=[]
  const overhead={probes:0,psWallMs:0,observerSeen:0,observerCpuMs:null,nodeSyncCpuMs:0}
  let prior,timer,started,pending,stopped
  function charge(start){
    const {user,system}=process.cpuUsage(start)
    overhead.nodeSyncCpuMs+=(user+system)/1000
  }
  async function sample(){
    const begin=performance.now()
    let spent=process.cpuUsage(),raw,table,system
    try{
      const job=read()
      charge(spent)
      raw=await job
    }catch{} // Never propagate ps diagnostics or retain a command string.
    spent=process.cpuUsage()
    const mono=performance.now(),epoch=Date.now(),span=mono-begin
    try{system=ticks()}catch{}
    if(raw)try{table=processTable(raw.text,{root,observer:raw.observer,previous:prior?.table})}catch{}
    overhead.probes++
    overhead.psWallMs+=span
    if(table?.observerCpuMs!=null){
      overhead.observerSeen++
      overhead.observerCpuMs=(overhead.observerCpuMs??0)+table.observerCpuMs
    }
    const warning=!table?'unavailable':!table.rootSeen?'missing-runner':raw.warning?'partial':null
    if(prior){
      samples.push({fromEpochMs:prior.epoch,toEpochMs:epoch,fromMonoMs:prior.mono,toMonoMs:mono,
        elapsedMs:mono-prior.mono,probeMs:[prior.span,span],warnings:[prior.warning,warning],
        system:systemDelta(prior.system,system),...processDelta(prior.table,table)})
    }
    prior={mono,epoch,span,warning,system,table}
    charge(spent)
  }
  // At most one ps at a time. Do not replay missed polls after a stall.
  function poll(){
    pending=sample().finally(()=>{
      pending=undefined
      if(stopped)return
      timer=setTimeout(poll,interval)
      timer.unref()
    })
    return pending
  }
  async function start(){
    if(!stopped)await (started??=poll())
  }
  async function finish(){
    clearTimeout(timer)
    if(started)await (pending??sample())
    prior=undefined
    return {schema:1,platform:process.platform,intervalMs:interval,samples,overhead,
      scope:'Matched visible counters only. External includes visible system tasks. Missing processes, PID reuse, namespaces, short jobs and clock quantization can hide work. Zero is not proof of idle. System ticks include the runner and need not match process visibility.',
      timing:'Times mark ps completion. probeMs bounds each asynchronous collection span. Observer CPU is its partial self-report. nodeSyncCpuMs estimates parent CPU during spawn and processing, including concurrent work.'}
  }
  return {start,stop:async()=>stopped??=finish()}
}

// Chromium reports cumulative CPU seconds for its own process tree. This
// avoids starting a new OS process in the timed interval. The GPU process
// counter measures CPU work on its behalf. It cannot time GPU execution.
export function browserTable(processInfo){
  const table=new Map()
  if(!Array.isArray(processInfo)||!processInfo.length)return null
  for(const p of processInfo){
    if(!Number.isSafeInteger(p?.id)||p.id<=0||table.has(p.id)||!p.type||
      !Number.isFinite(p.cpuTime)||p.cpuTime<0)return null
    const group=({browser:'browser',renderer:'renderer',GPU:'graphics'})[p.type]
    table.set(p.id,{group:typeof group==='string'?group:'other',ms:p.cpuTime*1000})
  }
  return table
}
export function browserDelta(a,b){
  const system=systemDelta(a.system,b.system)
  const parts={browser:0,renderer:0,graphics:0,other:0,node:b.self-a.self}
  const coverage={runner:0,joins:0,exits:0,resets:0,reparents:0,unassigned:0,joinedMs:0,
    stableRenderer:0,stableBrowser:0,stableGraphics:0,method:'chromium'}
  if(!a.table||!b.table||!system||!Number.isFinite(parts.node)||parts.node<0)
    return {system,coverage,issue:'missing process or system counter'}
  for(const [id,c] of b.table){
    const prev=a.table.get(id)
    // At the first trusted input Chromium may launch a new service. Its
    // entire lifetime CPU time is an upper bound on work in this delta.
    // Retain the interval of possibilities instead of charging all of it
    // to either the game or the host. Departures have no such bound.
    if(!prev){coverage.joins++;coverage.joinedMs+=c.ms;continue}
    if(prev.group!==c.group||c.ms<prev.ms){coverage.resets++;continue}
    coverage.runner++
    if(c.group==='renderer')coverage.stableRenderer++
    if(c.group==='browser')coverage.stableBrowser++
    if(c.group==='graphics')coverage.stableGraphics++
    parts[c.group]+=c.ms-prev.ms
  }
  for(const id of a.table.keys())if(!b.table.has(id))coverage.exits++
  const runnerCpuMs=Object.values(parts).reduce((x,y)=>x+y,0)
  const residualMs=system.busyMs-runnerCpuMs
  const issue=!coverage.stableBrowser||!coverage.stableRenderer||!coverage.stableGraphics||
    coverage.resets||coverage.exits?'unstable Chromium tree':null
  return {system,coverage,parts,runnerCpuMs,residualMs,externalCpuMs:Math.max(0,residualMs),issue}
}
export async function watchBrowser(browser,{interval=600,clock=cpus}={}){
  if(!Number.isSafeInteger(interval)||interval<=0)throw Error('Expected a positive sampling interval in ms')
  const session=await browser.newBrowserCDPSession()
  const samples=[],overhead={probes:0,queryWallMs:0,longestMs:0}
  let prev,pending,timer,stopped=false
  const sample=async()=>{
    const start=performance.now()
    let table
    try{table=browserTable((await session.send('SystemInfo.getProcessInfo')).processInfo)}catch{}
    const mono=performance.now(),epoch=Date.now(),span=mono-start
    const {user,system:kernel}=process.cpuUsage()
    let system
    try{system=clock()}catch{}
    const now={mono,epoch,span,system,table,self:(user+kernel)/1000}
    overhead.probes++;overhead.queryWallMs+=span;overhead.longestMs=Math.max(overhead.longestMs,span)
    if(prev)samples.push({fromEpochMs:prev.epoch,toEpochMs:epoch,fromMonoMs:prev.mono,toMonoMs:mono,elapsedMs:mono-prev.mono,
      probeMs:[prev.span,span],...browserDelta(prev,now)})
    prev=now
  }
  const poll=()=>{
    pending=sample().finally(()=>{
      pending=undefined
      if(!stopped){timer=setTimeout(poll,interval);timer.unref()}
    })
    return pending
  }
  await poll()
  let ending
  async function finish(){
    stopped=true;clearTimeout(timer)
    if(pending)await pending
    // Even an outstanding request may have sampled before the last game
    // frame. Close the window explicitly while the page is still alive.
    if(performance.now()-prev.mono>=2)await sample()
    await session.detach().catch(()=>{})
    prev=undefined
    return {schema:2,platform:process.platform,intervalMs:interval,samples,overhead,
      scope:'Other is system busy time minus Chrome and the test runner. Includes OS work. Does not include other guests. Graphics means CPU time in the GPU process.',
      timing:'Host intervals end when the process query resolves. Query latency and joins are logged. No names, process IDs or launch arguments are saved.'}
  }
  // A case lasting 800 ms can lie almost entirely between the edges
  // of two ordinary samples. Pull the next query forward at the last
  // warm frame and after final submission. Never stack queries or take
  // a tiny delta that system tick quantization would overwhelm.
  const boundary=()=>{
    if(stopped||pending||!prev||performance.now()-prev.mono<Math.min(interval,140))return
    clearTimeout(timer)
    overhead.boundaries=(overhead.boundaries??0)+1
    return poll()
  }
  return {boundary,stop:()=>ending??=finish()}
}
