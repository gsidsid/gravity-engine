import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cpuTime,processTable,processDelta,systemDelta,watchPressure} from './suite-pressure.mjs'

// All input is synthetic. No test launches ps or enumerates the local host.
const table=(text,previous)=>processTable(text,{root:20,observer:99,previous})
const ticks=(user,idle)=>[{times:{user,idle,sys:3,nice:4,irq:0}}]

test('Darwin minutes and Linux days carry their own clock precision',()=>{
  assert.deepEqual(cpuTime('75:15.34'),{ms:4515340,quantumMs:10})
  assert.deepEqual(cpuTime('1-02:03:04'),{ms:93784000,quantumMs:1000})
  assert.deepEqual(cpuTime('01:00:00.001'),{ms:3600001,quantumMs:1})
  for(const bad of ['','0','0:60','2:75:09','1:06.','00:00:05 other'])assert.equal(cpuTime(bad),null)
})

test('out-of-order browser descendants stay in runner, ps has its own counters',()=>{
  const a=table('22 21 0:12.00\n21 20 0:15.00\n20 1 0:01.01\n1 0 0:37.01\n30 1 0:01.14\n99 20 0:00.01')
  const b=table('22 21 0:12.12\n21 20 0:15.23\n20 1 0:01.09\n1 0 0:37.02\n30 1 0:01.44\n99 20 0:00.09',a)
  const delta=processDelta(a,b)
  assert.equal(delta.runnerCpuMs,430)
  assert.equal(delta.externalCpuMs,310)
  assert.equal(delta.coverage.runner,3)
  assert.equal(delta.coverage.external,2)
  assert.equal(delta.coverage.quantumMs,10)
  assert.equal(b.observerCpuMs,90)
})

test('churn, resets, adoption, cycles and invisible parents never silently become outside CPU',()=>{
  const a=table('1 0 0:01\n20 1 0:09\n21 20 0:04\n22 21 0:02\n30 1 0:05\n31 1 0:07\n41 42 0:01\n42 41 0:02\n45 77 0:04')
  const b=table('1 0 0:01\n20 1 0:10\n21 1 0:11\n22 21 0:03\n30 1 0:01\n32 1 0:18\n41 42 0:04\n42 41 0:05\n45 77 0:06\nunreadable',a)
  const {coverage,runnerCpuMs,externalCpuMs}=processDelta(a,b)
  assert.equal(runnerCpuMs,1000)
  assert.equal(externalCpuMs,0)
  assert.equal(coverage.runner,1)
  assert.equal(coverage.external,1)
  assert.equal(coverage.joins,1)
  assert.equal(coverage.exits,1)
  assert.equal(coverage.resets,1)
  assert.equal(coverage.reparents,1)
  assert.equal(coverage.unassigned,4)
  assert.deepEqual(coverage.malformed,[0,1])
  const c=table('20 1 0:11\n1 0 0:01\n21 1 0:12\n22 21 0:04',b)
  assert.equal(processDelta(b,c).externalCpuMs,0)
  assert.equal(processDelta(b,c).coverage.unassigned,2)
})

test('insufficient visibility produces null, never manufactured idle',()=>{
  const a=table('20 0 00:00:12')
  assert.equal(processDelta(a,a).externalCpuMs,null)
  const b=table('1 0 00:00:11')
  assert.equal(processDelta(b,b).runnerCpuMs,null)
  assert.equal(processDelta(b,b).externalCpuMs,null)
  assert.equal(processDelta(null,b).externalCpuMs,null)
  assert.equal(systemDelta([],[]),null)
  assert.equal(systemDelta(ticks(3,2),ticks(4,1)),null)
  assert.equal(systemDelta(ticks(3,2),[...ticks(4,2),...ticks(6,5)]),null)
  assert.deepEqual(systemDelta(ticks(1,2),ticks(4,8)),{cpus:1,busyMs:3,idleMs:6})
})

test('start and stop are idempotent, anchored, and expose only aggregate data',async()=>{
  let reads=0
  const read=async()=>({observer:998877665,text:'998877665 112233445 0:00.01\n112233445 1 0:0'+(++reads)+'\n1 0 0:11\nprivate-name raw-command'})
  const watch=watchPressure({read,root:112233445,ticks:()=>ticks(reads*30,10)})
  assert.equal(reads,0)
  await watch.start()
  await watch.start()
  const result=await watch.stop()
  assert.equal(await watch.stop(),result)
  assert.equal(reads,2)
  assert.equal(result.overhead.observerCpuMs,20)
  assert.equal(result.samples.length,1)
  const [sample]=result.samples
  assert.equal(sample.elapsedMs,sample.toMonoMs-sample.fromMonoMs)
  assert.ok(Number.isFinite(sample.toEpochMs)&&Number.isFinite(sample.fromEpochMs))
  assert.equal(sample.system.busyMs,30)
  assert.equal(sample.runnerCpuMs,1000)
  assert.doesNotMatch(JSON.stringify(result),/998877665|112233445|private-name|raw-command/)
})

test('ps failure leaves system ticks intact and never serializes the diagnostic',async()=>{
  let count=0
  const watch=watchPressure({ticks:()=>ticks(++count,1),read:async()=>{throw Error('private-command')}})
  await watch.start()
  const report=await watch.stop()
  const [sample]=report.samples
  assert.deepEqual(sample.warnings,['unavailable','unavailable'])
  assert.equal(sample.externalCpuMs,null)
  assert.equal(sample.system.busyMs,1)
  assert.doesNotMatch(JSON.stringify(report),/private-command/)
})

test('stop drains an outstanding read without starting another one',async()=>{
  const pending=Promise.withResolvers()
  let reads=0
  const watch=watchPressure({read:()=>{reads++;return pending.promise},ticks:()=>[]})
  const first=watch.start(),last=watch.stop()
  pending.resolve({text:''})
  await first
  assert.equal((await last).samples.length,0)
  assert.equal(reads,1)
})

import {browserTable,browserDelta,watchBrowser} from './suite-pressure.mjs'

function chromeSample(start){
  const processInfo=['browser','renderer','GPU','network service'].map((type,i)=>({
    type,id:3346867+i,cpuTime:(start*(i+1))/1000}))
  return {system:[{times:{user:12*start,nice:0,sys:0,irq:0,idle:start}}],self:start,
    table:browserTable(processInfo)}
}
test('Chromium CPU is distinct from graphics time and from other guest work',()=>{
  const a=chromeSample(5),b=chromeSample(15)
  const r=browserDelta(a,b)
  assert.equal(r.issue,null)
  assert.equal(r.parts.graphics,30)
  assert.equal(r.parts.renderer,20)
  assert.equal(r.runnerCpuMs,110)
  assert.equal(r.externalCpuMs,10)
  b.table.set(678,{group:'other',ms:3})
  const joined=browserDelta(a,b)
  assert.equal(joined.issue,null)
  assert.equal(joined.coverage.joinedMs,3)
  assert.equal(joined.externalCpuMs,10)
  b.table.delete(3346867)
  assert.equal(browserDelta(a,b).issue,'unstable Chromium tree')
  assert.equal(browserTable([{id:1,type:'renderer',cpuTime:-1}]),null)
  assert.equal(browserTable([{id:1,type:'renderer',cpuTime:0},{id:1,type:'GPU',cpuTime:0}]),null)
  assert.ok(browserDelta(a,{}).issue)
})
test('the observer stores no private process identifiers or type strings',async()=>{
  let reads=0,detached=0
  const fake={async newBrowserCDPSession(){return {
    async send(name){assert.equal(name,'SystemInfo.getProcessInfo');reads++
      return {processInfo:['browser','renderer','GPU','private process name'].map((type,i)=>({id:3346867+i,type,cpuTime:reads/100}))}},
    async detach(){detached++}
  }}}
  const observer=await watchBrowser(fake,{clock:()=>chromeSample(reads*10).system})
  await new Promise(r=>setTimeout(r,15))
  const v=await observer.stop()
  assert.strictEqual(await observer.stop(),v)
  assert.equal(v.schema,2);assert.equal(v.samples.length,1);assert.equal(detached,1)
  assert.doesNotMatch(JSON.stringify(v),/3346867|private process name/)
})

test('view boundaries move the poll without races, repeated close reads or post-stop work',async()=>{
  let reads=0,hold
  const device={async newBrowserCDPSession(){return {
    async send(){
      if(++reads===2)await new Promise(r=>{hold=r})
      return {processInfo:['browser','renderer','GPU'].map((type,i)=>({id:i+1,type,cpuTime:reads/100}))}
    },async detach(){}
  }}}
  const obs=await watchBrowser(device,{interval:60000,clock:()=>chromeSample(reads*10).system})
  await new Promise(r=>setTimeout(r,170))
  const pulse=obs.boundary()
  assert.equal(reads,2)
  assert.equal(obs.boundary(),undefined)
  hold()
  await pulse
  assert.equal(obs.boundary(),undefined)
  const record=await obs.stop()
  assert.equal(obs.boundary(),undefined)
  assert.equal(record.overhead.boundaries,1)
  assert.equal(record.overhead.probes,reads)
})
