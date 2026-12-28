import test from 'node:test'
import assert from 'node:assert/strict'
import {actions} from './native-camera.mjs'
import {presentation} from './presentation.mjs'
import {schedule,gateEvidence,endpointEvidence,analyze,comparison,siblingEvidence,separateOrders} from './native-response.mjs'

function example(arm='two'){
  const start=100
  const rows=actions.map((_,id)=>{
    const t=start+id*40
    return {id,arrived:t,begin:t+1,prepare:t+2,draw:t+4,drawn:t+8,submit:t+9,end:t+12,
      issued:arm==='stock'?undefined:t+13,skips:arm==='two'&&id===2?1:0,
      pending:arm==='stock'?0:arm==='observe'?id:Math.min(id,1)}
  })
  const gate={arm,installed:true,rows,errors:[],polls:arm==='two'?[{frame:2,at:160,pending:2,ms:0}]:[]}
  const frames=rows.map(r=>({running:true,ms:r.submit+1,submitted:r.submit+2,calls:2,
    active:true,whole:true,focused:true,covered:true,lensReady:true,lighting:true,render:[1280,720],output:[1280,720]}))
  const events=actions.map(({dy},i)=>({kind:dy?'wheel':'pointermove',stamp:rows[i].arrived-5}))
  const log={frames,events,site:'dune',start,seed:77,gpu:'Metal',done:true,errors:[],
    foreground:{focused:true,checked:frames.length}}
  const host={arm,site:'dune',headed:true,width:1280,height:720,version:'161'}
  const display={samples:rows.map((r,i)=>({i,status:'STATE_PRESENTED_ALL',main:true,missing:false,presented:r.arrived+63})),
    summary:{n:6,distinct:6,unmatched:0,incomplete:0,tail:{p50:53},gap:{p95:40}}}
  const summary={pilot:{completed:5},simPerWall:.96,simulation:.2,metres:15,reversalsInMotion:2,
    samples:actions.map((a,i)=>({name:a.name,reversedInMotion:i===3||i===4,queueMs:3,fromLevel:2,
      submitted:{change:{i,fromDispatchMs:12,fromStampMs:15,after:1}},
      presented:{change:{i,fromStampMs:68,beforeNext:false}}}))}
  return {host,log,gate,display,summary}
}
function read({host,log,gate,display,summary}){
  return analyze(host,log,gate,display,summary)
}

test('orders bracket the identical observer and the two-ticket cap in both directions',()=>{
  assert.deepEqual(schedule(),['stock','observe','two','stock','two','observe','stock'])
  assert.deepEqual(schedule('reverse'),schedule('forward').toReversed())
  assert.deepEqual(schedule(undefined,'two'),['two'])
  assert.throws(()=>schedule('forward','two'))
  assert.throws(()=>schedule(undefined,'one'))
})

test('a deferred turn does not inflate real frame or camera counts',()=>{
  const c=example()
  const result=read(c)
  assert.equal(result.queue.turns,7)
  assert.equal(result.queue.deferred,1)
  assert.equal(result.submissions,6)
  assert.equal(result.samples[0].stampToFull,68)
  assert.equal(result.samples[0].submitToFull,53)
  assert.equal(result.samples[0].beforeNextStamp,false)
  assert.equal(result.samples[5].beforeNextStamp,null)
  assert.equal(read(example('observe')).queue.blockedAtTwo,4)
  assert.equal(read(example('stock')).queue.blockedAtTwo,0)
  c.gate.polls=[]
  assert.throws(()=>gateEvidence(c.log,c.gate,'two'),/deferred turn/)
})

test('a later full update cannot stand in for an unconfirmed first changed submission',()=>{
  const {summary,log,display}=example()
  summary.samples[0].presented.change.i=1
  display.samples[2].main=false
  const rows=endpointEvidence(summary.samples,log.events,display)
  assert.equal(rows[0].stampToFull,null)
  assert.equal(rows[2].stampToFull,null)
  assert.equal(rows[3].stampToFull,68)
})

test('lost focus, no worker delivery, missing terrain and invalid queue observations fail closed',()=>{
  for(const alter of [
    c=>{c.log.foreground.focused=false},c=>{c.log.foreground.checked--},c=>{c.summary.pilot.completed=0},
    c=>{c.log.frames[1].render=[960,540]},c=>{c.log.frames[3].whole=false},c=>{c.gate.rows[1].pending=2},
    c=>{c.gate.errors.push('invalid')},c=>{c.gate.rows[0].issued=0},c=>{c.gate.rows.pop()},
    c=>{c.log.frames[1].submitted=c.log.frames[1].ms-2},c=>{c.gate.polls[0].pending=1}
  ]){
    const c=example()
    alter(c)
    assert.throws(()=>read(c))
  }
})

test('reversed brackets preserve control drift, incomplete endpoints withhold comparisons',()=>{
  const rows=schedule().map(arm=>read(example(arm)))
  rows[0].wheel.p50=80
  rows[1].wheel.p50=75
  rows[3].wheel.p50=55
  const {brackets,issues}=comparison(rows)
  assert.deepEqual(issues,[])
  assert.equal(brackets.length,2)
  assert.equal(brackets[0].twoMinusFirstStock.wheelP50,-12)
  assert.equal(brackets[0].twoMinusObserve.wheelP50,-7)
  assert.equal(brackets[0].twoMinusLastStock.wheelP50,13)
  assert.equal(brackets[1].twoMinusFirstStock.wheelP50,13)
  for(const alter of [
    c=>{c.display.summary.unmatched=1},c=>{c.summary.samples[0].presented.change.i=1},
    c=>{c.host.software=true},c=>{c.host.headed=false},c=>{c.summary.reversalsInMotion=1},
    c=>{c.log.seed++},c=>{c.gate.rows[2].skips=0;c.gate.polls=[]}
  ]){
    const c=example()
    alter(c)
    rows[2]=read(c)
    const report=comparison(rows)
    assert.ok(report.issues.length)
    assert.deepEqual(report.brackets,[])
  }
})

// One sequence has two Chrome report tracks, both tagged as main. Only
// one track reports a display at a time between its neighbours' displays.
function trace(){
  const events=[{pid:44,tid:9,name:'thread_name',thread:'CrRendererMain'}],frames=[]
  const add=(name,ts,o)=>{const e={pid:44,tid:9,name,ts,...o};events.push(e);return e}
  const report=(sequence,t,track,status,end)=>[
    add('PipelineReporter',t-1500,{ph:'b',tid:11,track,sequence,tree:5,status,main:true,missing:false}),
    add('PipelineReporter',end,{ph:'e',tid:11,track})]
  let dropped,full
  for(let i=0;i<3;i++){
    const sequence=20+i,t=1000000+i*20000
    frames.push({ms:t/1000,t:i/50,submitted:t/1000})
    add('flight-submission-'+i,t,{at:t/1000})
    add('ProxyMain::BeginMainFrame',t-1000,{dur:4000,sequence})
    add('Commit',t+200,{sequence,tree:5,dur:300})
    const pair=report(sequence,t,'main'+i,'STATE_PRESENTED_ALL',t+40000)
    if(i===1){
      full=pair
      dropped=report(sequence,t,'sibling','STATE_DROPPED',t+1000)
    }
  }
  return {events,full,dropped,log:{frames,start:990,duration:100,before:{t:0},done:true}}
}

test('strict record remains unchanged when a dropped sibling precedes even the previous display',()=>{
  const {events,log}=trace()
  const original=structuredClone(events),strict=presentation(events,log)
  const {associations,display}=siblingEvidence(events,log,strict)
  assert.equal(associations.length,1)
  assert.equal(associations[0].dropped.end,1021000)
  assert.equal(display.samples[1].eventUs,1060000)
  assert.equal(display.samples[1].tail,40)
  assert.equal(strict.samples[1].status,'unmatched')
  assert.deepEqual(events,original)
  assert.deepEqual(strict,presentation(events,log))
})

test('no fallback for missing content, duplicate full reports, time ties or dissimilar starts',()=>{
  for(const alter of [
    c=>{c.full[0].missing=true},c=>{c.full[0].main=false},c=>{c.dropped[0].ts--},
    c=>{c.dropped[0].status='STATE_PRESENTED_ALL'},c=>{c.dropped[1].ts=1040000},
    c=>{c.full[1].ts=1080000},c=>{c.full[0].tid++},c=>{c.dropped[0].tree++},
    c=>{c.events.push(...c.full.map(e=>({...e,track:'third'})))}
  ]){
    const c=trace()
    alter(c)
    assert.equal(siblingEvidence(c.events,c.log).associations.length,0)
  }
})

test('a compromised bracket stays excluded and a shared control vetoes both orders',()=>{
  const rows=schedule().map(arm=>read(example(arm)))
  rows[0].issues.push('Coalesced timestamp')
  rows[4].associations=[{i:44}]
  const orders=separateOrders(rows)
  assert.equal(orders[0].latencyOnly,undefined)
  assert.ok(orders[1].usedFallback&&orders[1].latencyOnly)
  assert.deepEqual(comparison(rows).brackets,[])
  rows[3].errors=['Bad profile']
  assert.ok(separateOrders(rows).every(o=>!o.latencyOnly))
})
