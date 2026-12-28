import test from 'node:test'
import assert from 'node:assert/strict'
import {gateFrames} from './cadence-page.mjs'
import {cadence} from './cadence.mjs'
import {traceSummary} from './cadence-trace.mjs'

// Drive the same nested request Babylon makes before returning from its
// render callback, with a fence that can only signal on another turn.
function machine(arm){
  const queue=new Map(),syncs=new Set(),errors=[],calls=[]
  let now=0,serial=0,active=true,submitted=true
  const gl={ALREADY_SIGNALED:1,TIMEOUT_EXPIRED:2,CONDITION_SATISFIED:3,SYNC_GPU_COMMANDS_COMPLETE:4,
    fenceSync(mode,flags){
      assert.equal(mode,4);assert.equal(flags,0)
      const ticket={status:2}
      syncs.add(ticket)
      return ticket
    },
    clientWaitSync(ticket,flags,timeout){
      assert.ok(syncs.has(ticket));assert.equal(flags,0);assert.equal(timeout,0)
      return ticket.status
    },
    deleteSync(ticket){assert.ok(syncs.delete(ticket))}}
  const gate=gateFrames({arm,gl,now:()=>now,active:()=>active,
    request(fn){queue.set(++serial,fn);return serial},cancel:id=>queue.delete(id),
    submitted:()=>submitted,trace(){},fail:msg=>errors.push(msg)})
  let token
  const request=()=>{token=gate.requester.requestAnimationFrame(t=>{calls.push(t);now+=2;request()})}
  request()
  return {...gate,calls,errors,syncs,
    signal(status=3){syncs.values().next().value.status=status},
    tick(n=16){assert.equal(queue.size,1);now+=n;const [fn]=queue.values();queue.clear();fn(now)},
    stop(){gate.requester.cancelAnimationFrame(token);assert.equal(queue.size,0);assert.equal(syncs.size,0)},
    pause(){active=false},miss(){submitted=false}}
}

test('one pending picture yields to the event loop without additional deliveries',()=>{
  const m=machine('one')
  m.tick();m.tick();m.tick()
  assert.deepEqual(m.calls,[16])
  assert.deepEqual(m.polls.map(p=>p.frame),[1,1])
  m.signal();m.tick()
  assert.deepEqual(m.calls,[16,66])
  assert.equal(m.rows[0].observedReady,66)
  assert.equal(m.rows[1].skips,2)
  assert.deepEqual(m.errors,[])
  m.tick();m.stop()
})

test('two tolerates one pending ticket, drops none and cancels the rescheduled rAF',()=>{
  const m=machine('two')
  m.tick();m.tick();m.tick()
  assert.deepEqual(m.calls,[16,34])
  m.signal(1);m.tick();m.tick()
  assert.deepEqual(m.rows.map(r=>r.pending),[0,1,1])
  assert.equal(m.syncs.size,2)
  assert.deepEqual(m.errors,[])
  m.stop()
})

test('stock and observation have identical callback cadence, stock uses no syncs',()=>{
  for(const arm of ['stock','observe']){
    const m=machine(arm)
    m.tick();m.tick();m.tick()
    assert.deepEqual(m.calls,[16,34,52])
    assert.equal(m.polls.length,0)
    assert.equal(m.syncs.size,arm==='stock'?0:3)
    m.pause();m.tick()
    assert.equal(m.syncs.size,0)
    assert.equal(m.rows.length,3)
    m.stop()
  }
})

test('failure to retire or submit invalidates the trial and resumes unthrottled callbacks',()=>{
  for(const fault of ['wait','timeout','submission']){
    const m=machine('one')
    if(fault==='submission')m.miss()
    m.tick()
    if(fault==='wait')m.signal(99)
    m.tick(fault==='timeout'?2001:16)
    m.tick()
    assert.equal(m.errors.length,1)
    assert.equal(m.calls.length,3)
    assert.equal(m.syncs.size,0)
    m.stop()
  }
})

function fixture(){
  const rows=[0,1,2].map(id=>{
    const t=40*id
    return {id,pending:0,skips:id===1?1:0,arrived:t+5,begin:t+6,prepare:t+7,draw:t+9,
      drawn:t+20,submit:t+21,end:t+24,issued:t+25}
  })
  const frames=rows.map(r=>({ms:r.submit+1,output:[1280,720],render:[1280,720],whole:true,covered:true,
    lighting:true,port:true,running:true,calls:20}))
  const wall={updates:2,updatesPerSecond:20,incomplete:0,advancingUpdates:1,deadline30:{missed:1},
    wheel:[{queueMs:4,responseMs:5}],pilot:{completed:1,roundTripMs:{p50:30},laterFramesWaiting:0}}
  return {host:{viewport:{width:1280,height:720},site:'city',arm:'one'},
    log:{errors:[],done:true,start:0,duration:100,frames,wall},data:{rows,installed:true,arm:'one',
      polls:[{at:36,frame:1,pending:1}],errors:[]}}
}

test('only submitted in-window frames count, no polls or trailing overrun',()=>{
  const {host,log,data}=fixture()
  const result=cadence(log,data,host)
  assert.equal(result.intervals.n,2)
  assert.equal(result.fps,20)
  assert.equal(result.newStates,1)
  assert.equal(result.deferred,1)
  assert.equal(result.wall.render.mean,11)
  for(const edit of [
    ({data})=>data.rows.pop(),
    ({data})=>data.rows[1].skips++,
    ({data})=>data.rows[1].pending++,
    ({data})=>delete data.rows[0].draw,
    ({log})=>log.frames[1].render[1]--,
    ({log})=>log.frames[1].port=false,
    ({log})=>log.frames[0].whole=false,
    ({log})=>log.wall.updates++,
    ({log})=>log.errors.push('Failed entry')
  ]){
    const other=fixture()
    edit(other)
    assert.throws(()=>cadence(other.log,other.data,other.host))
  }
})

test('trace separates worker service from reply delivery, brackets partial task CPU',()=>{
  const ev=(name,ts,tid=1)=>({pid:1,tid,name,ts})
  const events=[{...ev('thread_name',0),thread:'CrRendererMain'},ev('flight-cpu-start',9500),
    ev('flight-cpu-stop',111000),{...ev('RunTask',15000),dur:94000,tdur:50000},
    ev('flight-worker-pilot',15000,2),ev('flight-matrix-pilot-0-begin',16000,2),
    ev('flight-matrix-pilot-0-end',38000,2)]
  const time={begin:15000,prepare:20000,draw:30000,drawn:92000,submit:96000,end:111000}
  for(const [name,t] of Object.entries(time))events.push(ev('flight-matrix-cadence-0-'+name,t))
  const log={start:0,duration:100,pilot:[{sentMs:5,replyMs:80}],wall:{updates:1}}
  const run=()=>traceSummary(events,log,10,[{id:0}])
  const result=run()
  assert.deepEqual(result.pilot,[{i:0,receiveMs:1,workerMs:22,dispatchMs:52}])
  assert.equal(result.totals.mainMs,50)
  assert.equal(result.byPhase.render.active,62)
  assert.equal(result.byPhase.render.low,18)
  assert.equal(result.byPhase.render.high,50)
  assert.equal(Object.values(result.byPhase).reduce((n,p)=>n+p.wall,0),100)
  events.at(-1).tid=2
  assert.throws(run,/page phase/)
  events.at(-1).tid=1
  events.push(events.at(-1))
  assert.throws(run,/Duplicate phase/)
})
