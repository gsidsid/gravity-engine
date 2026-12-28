import assert from 'node:assert/strict'
import {test} from 'node:test'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {runInNewContext} from 'node:vm'
import {seedProbe} from './survey-seed.mjs'

function replay(delay){
  const events=[],probe=seedProbe(delay,e=>events.push(e))
  const depth={draws:0,seed(visible){if(visible)this.draws++;return this.draws}}
  return {events,depth,frame(id,call=true,visible=true){
    probe.before(id,0)
    const value=call?depth.seed(visible):null
    probe.after({lumen:{contactDepth:depth}})
    return value
  }}
}

test('zero delay leaves the seed untouched and distinguishes an empty queue from a draw',()=>{
  const {events,frame}=replay(0)
  assert.equal(frame(0),1)
  assert.equal(frame(0),2)
  assert.equal(frame(1,true,false),2)
  assert.equal(frame(1),3)
  assert.equal(frame(1),4)
  assert.deepEqual(events.map(e=>[e.event,e.frame]),[
    ['attached',0],['swap',2],['attempt',2],['allow',2],['draw',3],
  ])
})

test('delay counts pre-render submissions, resets at every swap and never holds ordinary draws',()=>{
  const {events,frame}=replay(3)
  frame(0)
  frame(1,false)
  assert.equal(frame(1),undefined)
  frame(1,false)
  assert.equal(frame(1),2)
  assert.equal(frame(2),undefined)
  assert.equal(frame(3),undefined)
  assert.equal(frame(3),undefined)
  assert.equal(frame(3),undefined)
  assert.equal(frame(3),3)
  assert.equal(frame(3),4)
  assert.deepEqual(events.filter(e=>e.event==='attempt').map(e=>e.offset),[1,0,0])
  assert.deepEqual(events.filter(e=>e.event==='allow').map(e=>[e.survey,e.offset,e.held]),[[1,3,1],[3,3,3]])
})

test('the page script serializes and composes with the two existing diagnostics',async t=>{
  await import('./survey-pressure.mjs')
  await import('./suite-progress.mjs')
  const {inject}=await import('./suite.mjs')
  const code=inject({})
  for(const hook of ['__pressureAfter','__progressAfter','__surveySeed.before','__surveySeed.after'])
    assert.ok(code.includes(hook))
  const out=mkdtempSync(join(tmpdir(),'survey-seed-'))
  t.after(()=>rmSync(out,{recursive:true,force:true}))
  let listener
  const script=globalThis[Symbol.for('flight.survey-seed')]({on(_,fn){listener=fn}},out)
  const window={__matrix:{phase:'launch',completed:0}}
  runInNewContext(script,{window,performance,console:{debug:text=>listener({text:()=>text})}})
  window.__surveySeed.before(0)
  window.__surveySeed.after({lumen:{contactDepth:{draws:0,seed(){}}}})
  assert.equal(JSON.parse(readFileSync(join(out,'seed.jsonl'),'utf8')).event,'attached')
})
