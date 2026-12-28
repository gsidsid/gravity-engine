import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compare,timeoutTimes,pressure,queue} from './cold-pressure.mjs'

test('reads only Chrome/Chromium compact UTC Metal timeouts, ignoring the command echo',()=>{
  const prefix='2026-12-28 23:20:01.418 E  '
  const timeout=' Helper (Aperitif GPU)[6459:4840] (Metal) Execution of the command buffer was aborted. Caused GPU Timeout Error (00000002:kIOGPUCommandBufferCallbackErrorTimeout)'
  const lines=['Google Chrome','Chromium','log','Finder'].map(a=>prefix+a+timeout)
  lines.push(prefix+'Chromium Helper (Metal) compile failed')
  assert.deepEqual(timeoutTimes(lines.join('\n')),[Date.parse('2026-12-28T23:20:01.418Z')])
})

function trace(origin,status='lost'){
  const ring=[
    {op:1,entered:15,returned:17,name:'clear'},
    {op:2,entered:30,returned:31,name:'drawElements',program:5,target:'mrt',count:3,first:true},
    {op:3,entered:45,returned:95,name:'bufferData',bytes:2000000},
    {op:4,entered:100,returned:105,name:'drawElements',program:6,target:'cube',count:999,first:true},
  ]
  return {origin,status,ring,frames:[],first:[ring[1],ring[3]],uploads:[ring[2]],programs:{5:{shaders:[{flags:['TILED']}] }},
    gates:[{op:1,ms:18,completed:20},{op:2,ms:32,completed:98},{op:4,ms:110,completed:130}],
    end:{ms:140,retired:4,epoch:origin+140}}
}
test('late completion cannot clear earlier pending work and later first uses are excluded',()=>{
  const q=queue(trace(1000),70)
  assert.equal(q.retired,1)
  assert.equal(q.through,3)
  assert.equal(q.firstPending.op,2)
  assert.deepEqual(q.firstPending.shaders[0].flags,['TILED'])
  assert.equal(q.waiting[0].completed,98)
  assert.deepEqual(q.afterFence,{count:1,bytes:2000000})
  assert.deepEqual(q.firstUsesAndUploads.map(d=>d.op),[2,3])
  assert.equal(q.nearCut[0].op,3)
  assert.equal(q.nearCut[0].callMs,50)
})
test('missing ring history cannot promote another command to first',()=>{
  const t=trace(1000)
  t.ring=t.ring.slice(2)
  const q=queue(t,70)
  assert.equal(q.missing,1)
  assert.equal(q.firstPending,null)
  assert.equal(q.firstUsesAndUploads[0].op,2)
})
test('successful controls are compared separately and post-run calibration errors excluded',()=>{
  const runs=['A','B'].map((arm,i)=>({arm,site:'city',buildId:arm,end:(i+1)*1000+180,trace:trace((i+1)*1000,i?'ready':'lost')}))
  const [loss,ready]=compare(runs,[1070,1200,2220])
  assert.deepEqual(loss.events,[1070])
  assert.equal(loss.jsMinusTimeoutMs,70)
  assert.deepEqual(loss.controls[0].alsoRetired,[2,3])
  assert.equal(loss.controls[0].sameBuild,false)
  assert.equal(ready.queue.retired,4)
  assert.deepEqual(ready.events,[])
})
test('no CPU attribution across joins or partial sample windows',()=>{
  const sample={fromEpochMs:900,toEpochMs:1000,elapsedMs:100,system:{busyMs:240,idleMs:60},
    parts:{renderer:80,graphics:35},runnerCpuMs:190,residualMs:50}
  const s=pressure([sample,{...sample,fromEpochMs:1000,toEpochMs:1100,issue:'join'}],900,1150)
  assert.equal(s.busy,2.4)
  assert.equal(s.stableMs,100)
  assert.equal(s.systemMs,200)
  assert.equal(s.residual,.5)
  assert.equal(s.gapToCutMs,50)
  assert.equal(pressure([sample],900,990).idle,null)
  assert.equal(pressure([{...sample,issue:'join'}],900,1150).runner,null)
})
