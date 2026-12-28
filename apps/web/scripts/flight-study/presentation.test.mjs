import {test} from 'node:test'
import assert from 'node:assert/strict'
import {presentation,retain} from './presentation.mjs'

function sample(){
  const t=(name,ts,extra)=>({pid:11,tid:11,name,ts,...extra})
  const events=[t('thread_name',0,{thread:'CrRendererMain'})]
  const frames=[]
  const report=(seq,ts,track,ph,status)=>events.push(t('PipelineReporter',ts,{tid:12,ph,track,
    ...(ph==='b'?{status,sequence:seq,tree:2}:{})}))
  for(let i=0;i<4;i++){
    const at=1500000+i*50000
    const ms=at/1000-10
    frames.push({ms,t:[0,.05,.05,.1][i],submitted:ms+1})
    events.push(t('flight-submission-'+i,at-9000,{at:ms+1}),
      t('ProxyMain::BeginMainFrame',at-12000,{sequence:13+i,dur:5500,tdur:1300}),
      t('Commit',at-7400,{sequence:13+i,tree:2,dur:500}))
    report(13+i,at-16000,'0x3','b','STATE_PRESENTED_ALL')
    report(13+i,at,'0x3','e')
  }
  const log={frames,start:1480,duration:161,before:{t:0},done:true}
  return {events,log,report}
}

test('frame sequence follows a committed main animation, with reused local track IDs',()=>{
  const {events,log,report}=sample()
  report(14,1534000,'0x4','b','STATE_PRESENTED_PARTIAL')
  report(14,1546000,'0x4','e')
  const {summary}=presentation(events.reverse(),log)
  assert.equal(summary.n,4)
  assert.equal(summary.shown,4)
  assert.equal(summary.distinct,4)
  assert.equal(summary.inWindow,3)
  assert.equal(summary.advancing,1)
  assert.equal(summary.tail.mean,9)
  assert.equal(summary.callbackCpu.mean,1.3)
  assert.equal(summary.gap.max,50)
})

test('unrelated, absent, duplicate and partial reports cannot inflate frame counts',()=>{
  const {events,log,report}=sample()
  report(14,1534000,'0x4','b','STATE_PRESENTED_ALL')
  report(14,1546000,'0x4','e')
  events.find(e=>e.sequence===15&&e.ph==='b').tree=21
  events.find(e=>e.sequence===16&&e.ph==='b').status='STATE_PRESENTED_PARTIAL'
  const {summary}=presentation(events,log)
  assert.equal(summary.shown,1)
  assert.equal(summary.unmatched,2)
  assert.equal(summary.states.STATE_PRESENTED_PARTIAL,1)
})

test('refuse a different frame clock, duplicate mark or unrelated page',()=>{
  for(let i=0;i<3;i++){
    const {events,log}=sample()
    switch(i){
      case 0:log.frames[2].submitted+=20;break
      case 1:events.push(events.find(e=>e.name==='flight-submission-0'));break
      case 2:events.find(e=>e.name==='flight-submission-1').pid=12;break
    }
    assert.throws(()=>presentation(events,log),/Invalid|Incomplete/)
  }
})

test('retain only the coarse trace fields used for correlation',()=>{
  const row=retain({name:'Commit',pid:5,tid:5,ts:1,dur:2,ph:'X',args:{frameSeqId:5,layerTreeId:7,url:'unused'}})
  assert.equal(row.tree,7)
  assert.equal(row.sequence,5)
  assert.equal(row.args,undefined)
  assert.equal(retain({name:'other',ph:'X',dur:1000}),undefined)
})
