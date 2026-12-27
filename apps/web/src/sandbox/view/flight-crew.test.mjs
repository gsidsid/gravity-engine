import assert from 'node:assert/strict'
import {test} from 'node:test'
import {emptySeat,seating} from '../simulation/survey.ts'
import {keepRoads} from '../simulation/roadPlan.ts'
import {crew} from './crew.ts'

function flight(t,cores,seed=701,preparing=false,port=true) {
  const before=globalThis.Worker, workers=[], jobs=[], replies=[]
  const world={theme:'ice',seed,port}
  let now=0,peak=0
  t.mock.timers.enable({apis:['setTimeout']})
  t.mock.method(performance,'now',()=>now)
  Object.defineProperty(navigator,'hardwareConcurrency',{configurable:true,value:cores})
  const active=()=>workers.filter(w=>!w.gone)
  globalThis.Worker=class {
    constructor(){workers.push(this);peak=Math.max(peak,active().length)}
    postMessage(job){
      assert.ok(!this.gone)
      if(job.kind==='retire')this.gone=true
      else if(job.kind==='roads')this.plan=job.plan
      else jobs.push({worker:this,job})
    }
    terminate(){this.gone=true}
  }
  const team=crew(world,r=>replies.push(r),assert.fail,undefined,true,[0,0])
  t.after(()=>{
    team.dispose()
    globalThis.Worker=before
    delete navigator.hardwareConcurrency
  })
  const plan=Float64Array.of(104)
  if(port)keepRoads({world,numbers:plan})
  team.meet()
  team.departure(preparing)
  function finish(){
    while(jobs.length){
      const {worker,job:q}=jobs.shift()
      assert.ok(!worker.gone)
      const data=q.kind==='terrain'?{kind:q.kind,part:q.part,data:{
        east:new Float64Array(),vertices:new Float32Array(),biomes:new Float32Array(),soils:new Uint8Array(),
      }}:q.kind==='seat'?{kind:q.kind,from:q.from,strip:q.strip,...emptySeat((q.end-q.from)*(q.strip?.[1]??seating.rows))}
        :{kind:q.kind,tile:q.tile,to:q.to,geometry:{},paint:{}}
      worker.onmessage({data})
    }
  }
  finish()
  return {
    team,active,finish,replies,plan,peak:()=>peak,
    queued:()=>active().map(w=>jobs.filter(({worker})=>worker===w).length),
    ask:x=>team.ask({world,kind:'tile',tile:{level:0,x,z:2},to:1}),
    tick(ms){now+=ms;t.mock.timers.tick(ms)},
  }
}

test('a brief gap between opening tile families keeps the non-port crew until continuous idle',t=>{
  const f=flight(t,8,708,false,false)
  const opening=f.active()
  assert.equal(opening.length,6)
  f.tick(80)
  for(let i=0;i<8;i++)f.ask(i)
  assert.equal(f.queued().filter(Boolean).length,6)
  f.tick(220)
  assert.deepEqual(f.active(),opening)
  f.finish()
  f.tick(100)
  for(let i=8;i<16;i++)f.ask(i)
  f.finish()
  f.tick(100)
  assert.deepEqual(f.active(),opening)
  assert.equal(f.replies.filter(r=>r.kind==='tile'&&r.to===1).length,16)
  f.tick(80)
  assert.equal(f.active().length,3)
  assert.equal(f.peak(),6)
})

test('a returning flight can reclaim the opening crew with the same roads and no duplicate jobs', t=>{
  const f=flight(t,12)
  assert.equal(f.active().length,3)
  f.tick(180000)
  f.team.travel(535)
  assert.equal(f.active().length,3)
  const accelerate=()=>{
    for(let i=0;i<6;i++){f.team.travel(2140);f.tick(130)}
    assert.equal(f.active().length,7)
    for(const w of f.active())assert.equal(w.plan,f.plan)
  }
  accelerate()
  for(let i=0;i<14;i++)f.ask(i)
  // A stop lets the excess hands leave, but only after their last replies.
  f.tick(3000)
  f.team.travel(2140)
  f.finish()
  assert.equal(f.replies.filter(r=>r.kind==='tile'&&r.to===1).length,14)
  assert.equal(f.active().length,3)
  f.tick(180000)
  accelerate()
  f.tick(3000)
  assert.equal(f.active().length,3)
  assert.equal(f.peak(),7)
  f.team.dispose()
  f.team.travel(2140)
  assert.equal(f.active().length,0)
})

test('a one-core fallback never creates additional workers on a fast pass',t=>{
  const f=flight(t,1)
  for(let i=0;i<60;i++){f.team.travel(2140);f.tick(100)}
  assert.equal(f.peak(),3)
  assert.equal(f.active().length,3)
})

test('a moving survey keeps the same city workers across a pitched turn and releases them after landing',t=>{
  const f=flight(t,12,702)
  f.team.travel(535)
  assert.equal(f.active().length,3)
  f.team.move([384,-5120])
  for(let i=0;i<7;i++){f.team.travel(535);f.tick(130)}
  f.finish()
  const active=f.active()
  assert.equal(active.length,7)
  for(const worker of active)assert.equal(worker.plan,f.plan)
  for(let i=0;i<24;i++){f.team.travel(394);f.tick(130)}
  assert.deepEqual(f.active(),active)
  f.team.travel(94)
  f.tick(3000)
  assert.equal(f.active().length,3)
  assert.equal(f.peak(),7)
})

test('failure to restart an extra worker leaves the current three answering the flight',t=>{
  const f=flight(t,9), Worker=globalThis.Worker
  let starts=0
  globalThis.Worker=class {constructor(){starts++;throw Error('worker limit')}}
  for(let i=0;i<10;i++){f.team.travel(2140);f.tick(120)}
  assert.equal(starts,1)
  f.ask(135)
  f.finish()
  assert.equal(f.replies.at(-1).tile.x,135)
  assert.equal(f.active().length,3)
  globalThis.Worker=Worker
  f.tick(2500)
  f.team.travel(2140)
  assert.equal(f.active().length,4)
})

test('retain the same workers for port departure even if a long GPU upload drains all queues',t=>{
  const f=flight(t,10,706,true)
  const opening=f.active()
  assert.equal(opening.length,7)
  f.tick(5200)
  for(let j=0;j<450;j++)f.ask(j)
  f.finish()
  assert.deepEqual(f.active(),opening)
  assert.equal(f.replies.filter(r=>r.kind==='tile'&&r.to===1).length,450)
  f.team.departure(false)
  f.tick(1300)
  f.team.departure(false)
  f.tick(800)
  assert.equal(f.active().length,3)
  assert.equal(f.peak(),7)
})

test('an opaque port launch keeps one tile in reserve per worker only until controls open',t=>{
  const f=flight(t,5,707,true)
  for(let i=0;i<8;i++)f.ask(i)
  assert.deepEqual(f.queued(),[2,2,2])
  f.finish()
  f.team.departure(false)
  for(let i=8;i<16;i++)f.ask(i)
  assert.deepEqual(f.queued(),[1,1,1])
  f.finish()
  const keys=f.replies.filter(r=>r.kind==='tile'&&r.to===1).map(r=>r.tile.x)
  assert.deepEqual(keys.sort((a,b)=>a-b),Array.from({length:16},(_,i)=>i))
})
