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
