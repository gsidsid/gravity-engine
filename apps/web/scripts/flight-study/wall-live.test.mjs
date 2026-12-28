import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { observePilot, pilotEvidence, runLive } from './wall-live.mjs'

test('a context loss while opening aborts before sending play or waiting on the timeout',async()=>{
  const room={window:{__live:{armed:false,errors:['WebGL context lost'],frames:[]}}}
  let waited=0
  const page={
    on(){},addInitScript(){},goto(){},
    waitForFunction(fn,key){waited++;assert.equal(!!runInNewContext('('+fn+')(key)',{...room,key}),true)},
    async evaluate(fn,key){return runInNewContext('('+fn+')(key)',{...room,key})}
  }
  const result=await runLive({page,url:'fixture',site:'forest',duration:4000,timeout:600000,warm:16})
  assert.equal(waited,1)
  assert.match(result.errors.join(' '),/Failed before armed.*WebGL context lost/)
})

function trace() {
  return { start:100, before:{t:0}, errors:[],
    frames:[{ms:140,t:0},{ms:200,t:0},{ms:280,t:.125},{ms:410,t:.325},{ms:530,t:.325}],
    pilot:[
      {sentMs:110,frame:0,dt:.125,replyMs:220,nextFrame:2,t:.125},
      {sentMs:230,frame:2,dt:.2,replyMs:351,nextFrame:3,t:.325},
      {sentMs:415,frame:4,dt:.2},
    ] }
}

test('native pilot timing counts elapsed pending time separately at the deadline',()=>{
  const log=trace()
  const stats=pilotEvidence(log,400)
  assert.deepEqual(log.errors,[])
  assert.deepEqual(stats,{posted:3,completed:2,pending:1,pendingMs:85,firstPostMs:10,
    simSecondsDelivered:.325,roundTripMs:{mean:115.5,p50:110,p95:121,max:121},
    inFlightMs:316,laterFramesWaiting:1})
  // Delivered in the interval but not submitted before its deadline.
  const midway=pilotEvidence(log,255)
  assert.equal(midway.completed,2)
  assert.equal(midway.posted,2)
  assert.equal(midway.pendingMs,0)
  assert.deepEqual(log.errors,[])
})

test('missing posts, overlapping calls, late or stale ticks and a stale display fail closed',()=>{
  for(const alter of [
    l=>l.pilot=[],
    l=>l.pilot.shift(),
    l=>l.pilot[1].sentMs=210,
    l=>l.pilot[1].dt=.12,
    l=>l.pilot[0].nextFrame=1,
    l=>l.pilot[0].replyMs=290,
    l=>delete l.pilot[0].replyMs,
    l=>l.pilot[1].t=.125,
    l=>l.frames[3].t=.125,
    l=>l.frames[4].t=.525,
  ]) {
    const log=trace()
    alter(log)
    assert.equal(pilotEvidence(log,400),undefined)
    assert.ok(log.errors.length, String(alter))
  }
})

test('browser tap forwards payloads verbatim and ignores tree, landing and predictor traffic',()=>{
  const sent=[]
  class FakeWorker {
    postMessage(...args){ sent.push([this,...args]);return 42 }
    addEventListener(kind,fn,capture){ assert.equal(kind,'message');assert.equal(capture,true);this.receive=fn }
  }
  let now=101
  const p={frames:[],pilot:[],errors:[]}
  runInNewContext('('+observePilot.toString()+')()',{
    Worker:FakeWorker,window:{__live:p},performance:{now:()=>now},
  })
  const worker=new FakeWorker(),other=new FakeWorker()
  const pulse={kind:'pilot',dt:.125},transfer=[]
  worker.postMessage(pulse)
  p.start=100
  other.postMessage({kind:'plan'})
  worker.postMessage({kind:'pilot',dt:0})
  assert.equal(worker.postMessage(pulse,transfer),42)
  assert.equal(sent.at(-1)[0],worker)
  assert.equal(sent.at(-1)[1],pulse)
  assert.equal(sent.at(-1)[2],transfer)
  assert.equal(other.receive,undefined)
  worker.postMessage({kind:'trees'})
  worker.receive({data:{kind:'landing'}})
  assert.equal(p.pilot[0].replyMs,undefined)
  p.frames.push({ms:150,t:0})
  now=200
  const tick={data:{kind:'tick',tick:{craft:{state:{time_s:.125}}}}}
  worker.receive(tick)
  worker.postMessage({kind:'systems'})
  now=201
  worker.receive(tick)
  p.done=true
  worker.postMessage(pulse)
  assert.deepEqual(JSON.parse(JSON.stringify(p.pilot)),[
    {dt:.125,frame:0,sentMs:101,replyMs:200,nextFrame:1,t:.125},
  ])
  assert.deepEqual(p.errors,[])
})
