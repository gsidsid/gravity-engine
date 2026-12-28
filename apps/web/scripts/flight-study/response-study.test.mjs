import {test} from 'node:test'
import assert from 'node:assert/strict'
import {design,brackets,verify} from './response-study.mjs'
import {installResponse} from './response-page.mjs'

test('both orders have a repeated negative control beside every added load',()=>{
  for (const flip of [false,true]) {
    const plan=design('timed',flip)
    const tests=plan.filter(a=>a.key!=='plain'&&a.key!=='first')
    assert.deepEqual(tests.slice(0,4),tests.slice(4).reverse())
    const rows=plan.map((t,i)=>({...t,misses:[],ms:t.key==='plain'?80+i:125}))
    const outcome=brackets(rows)
    assert.equal(outcome.length,8)
    assert.ok(outcome.every(t=>t.valid&&t.excess&&t.drift===2))
    rows[1].misses.push('failed')
    assert.equal(brackets(rows)[0].valid,false)
    rows[1]={...rows[1],ms:126,misses:[]}
    assert.equal(brackets(rows)[0].excess,false)
    assert.throws(()=>brackets(rows.slice(2)))
  }
})

test('an actual submit is required for every repeat and fence samples do not imply a completion',()=>{
  const arm=design().find(r=>r.key==='light')
  const stages=Object.fromEntries(['trace','gather','smooth','shade'].map(k=>{
    const n=k==='smooth'?4:1
    return [k,{invocations:n,calls:n*2}]
  }))
  const q={key:arm.key,index:12,delay:0,copies:1,at:1,drawn:3,stages}
  assert.ok(verify(q,12,arm))
  assert.ok(!verify(q,11,arm))
  assert.ok(!verify({...q,previous:{pending:0}},12,arm))
  q.stages.trace.calls=1
  assert.ok(!verify(q,12,arm))
  assert.ok(!verify({...q,key:'delay'},12,design().find(r=>r.key==='delay')))
})

test('the page wraps only measured draws, restores extras and retires fences without waiting',t=>{
  const previous=globalThis.window
  t.after(()=>{if(previous===undefined)delete globalThis.window;else globalThis.window=previous})
  const win=globalThis.window={}
  const plan=design(), arm=plan.find(x=>x.key==='light')
  const log=win.__routeLog={frames:[],sequence:plan.indexOf(arm),steps:2}
  installResponse(plan)
  win.__beforeFlightFrame=()=>true
  win.__afterFlightFrame=()=>{log.frames.push({});log.done=log.frames.length>log.steps}
  let calls=0,references=0
  const gl={SYNC_GPU_COMMANDS_COMPLETE:1,CONDITION_SATISFIED:2,TIMEOUT_EXPIRED:3,
    fenceSync(){references++;return {}},clientWaitSync(_,flags,limit){assert.deepEqual([flags,limit],[0,0]);return 3},
    deleteSync(){references--}}
  const lumen={extra:{stage:'',times:0},drawn_:{target:{}},submit(){calls++},draw(){
    this.submit()
    if(this.extra.stage===this.drawn_.name)for(let n=0;n<this.extra.times;n++)this.submit()
  }}
  const tick=()=>{
    win.__beforeFlightFrame()
    for(const name of ['trace','gather','smooth','smooth','smooth','smooth','shade','resolve']) {
      lumen.drawn_.name=name
      lumen.draw()
    }
    win.__afterFlightFrame({scene:{getEngine:()=>({_gl:gl})},canvas:{dataset:{state:'ready'}},surface:{},lumen})
  }
  tick();tick();tick()
  assert.equal(calls,8+2*15)
  assert.equal(log.frames[0].response,undefined)
  assert.ok(verify(log.frames[1].response,1,arm))
  assert.ok(verify(log.frames[2].response,2,arm))
  assert.deepEqual(lumen.extra,{stage:'',times:0})
  log.sequence=plan.findIndex(a=>a.fence);log.frames=[];log.done=false
  tick();tick()
  assert.equal(references,1)
  tick()
  assert.equal(log.frames[2].response.previous.pending,1)
  assert.equal(references,0)
})
