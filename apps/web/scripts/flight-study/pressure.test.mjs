import {test} from 'node:test'
import assert from 'node:assert/strict'
import {workerGate,pressureSummary,outerTasks} from './pressure.mjs'

test('the flight worker remains live with every gate, even unknown flight commands',()=>{
  for(const arm of ['forecast','terrain','plants','scenery','quiet','stock','audio']){
    for(const kind of ['pilot','restore','systems','landing','other','reset'])assert.equal(workerGate(arm,'flight',kind),false)
    assert.equal(workerGate(arm,'flight','plan'),arm==='quiet'||arm==='forecast')
    assert.equal(workerGate(arm,'unknown','plan'),false)
    assert.equal(workerGate(arm,'landscape','other'),['terrain','scenery','quiet'].includes(arm))
    assert.equal(workerGate(arm,'order','other'),['plants','scenery','quiet'].includes(arm))
    assert.equal(workerGate(arm,'skyline','other'),['scenery','quiet'].includes(arm))
  }
})

const ev=(name,ts,tid=1,pid=2)=>({name,pid,tid,ts})
const task=(ts,dur,tdur,tid,pid)=>({...ev('RunTask',ts,tid,pid),dur,tdur})
const marks=[ev('flight-cpu-start',100),ev('flight-cpu-stop',1100000),
  {...ev('thread_name',0),thread:'CrRendererMain'},ev('flight-worker-flight-3',150,6),ev('flight-worker-plan',150,6)]
test('reports conservative bounds for straddling jobs and separate browser CPU',()=>{
  const events=[...marks,task(999,100,81),task(100000,400000,100000),
    task(900000,500000,480000,6),task(0,1000,1000,2),task(1000,10000,9000,6,4),
    task(4000,1000,undefined,8)]
  const r=pressureSummary(events,1000,1000)
  assert.equal(r.mainMs,100.08)
  assert.ok(Math.abs(r.pageMs-181.08)<1e-8)
  assert.equal(r.workersMs,81)
  assert.equal(r.tasks.find(t=>t.role==='plan').uncertain,20)
  assert.equal(r.tasks.find(t=>t.noCpu).uncertain,1)
  assert.equal(r.totalMs-r.pageMs,9)
})

test('rejects clock mismatch, missing main or nonunique trace marks',()=>{
  assert.throws(()=>pressureSummary(marks,1000,1500),/bracketed/)
  assert.throws(()=>pressureSummary(marks,1000,1000),/CPU clock/)
  assert.throws(()=>pressureSummary([...marks,marks[0]],1000,1000),/one start/)
})

test('do not bill nested instrumentation or a nested event loop to one worker twice',()=>{
  const outer={...task(1000,200000,120000,6),name:'ThreadControllerImpl::RunTask'}
  const events=[...marks,task(1002,199995,119998,6),task(4000,80000,50000,6),
    task(1000,150000,120000),outer,task(201000,50000,14000,6)]
  const r=pressureSummary(events,1000,1000)
  assert.equal(r.mainMs,120)
  assert.equal(r.workersMs,134)
  assert.equal(r.pageMs,254)
  assert.equal(r.tasks.find(t=>t.role==='plan').n,2)
  assert.throws(()=>outerTasks([outer,task(200000,9000,4000,6)]),/overlap/)
})
