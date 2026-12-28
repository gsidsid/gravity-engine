import assert from 'node:assert/strict'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { installWorkerLoad } from './worker-load-page.mjs'
import { priorLawn, workerReport } from './worker-load-report.mjs'

function fixture(budget,capture=false,surveyLimit=0) {
  class Worker {
    postMessage(t){this.task=t}
    get onmessage(){return this.fn}
    set onmessage(f){this.fn=f}
    reply(data){this.fn({data})}
  }
  class GL {
    texSubImage2D(...args){this.args=args}
    bufferSubData(...args){this.buffer=args[2]}
  }
  let time=0
  const page={Uint8Array,Float32Array,Worker,WebGL2RenderingContext:GL,btoa,capture,surveyLimit,
    performance:{now:()=>++time},budget}
  page.window=page
  const log=page.__routeLog={sequence:0,frames:[{}]}
  runInNewContext('('+installWorkerLoad.toString()+')({budget,capture,surveyLimit})',page)
  const gl=new GL()
  function worker(type,receive=()=>{}){
    const w=new page.Worker('/assets/'+type+'.worker-1j.js')
    w.onmessage=({data})=>receive(data)
    return w
  }
  const report=()=>workerReport(page.__workerLoad,[{mode:'timed',steps:4,sequence:0}])
  return {page,gl,worker,report,log}
}
const survey=(id,i=1,v=0)=>({survey:{id,i,j:-1,world:4,scale:1,n:4,ground:new Float32Array(375).fill(v)}})
const answer=(id,v=0)=>({ms:8,chart:{id,pixels:new Uint8Array(1024).fill(v),heights:new Float32Array(16)}})
const upload=(gl,c)=>gl.texSubImage2D(0,0,16,240,16,16,0,0,c.pixels)

test('capture keeps complete immutable pairs and does not export a pending request',()=>{
  const {worker,gl,page}=fixture(0,true)
  const w=worker('pasture',({chart})=>upload(gl,chart))
  const q=survey(1), a=answer(1,21)
  q.survey.ground[1]=-0
  w.postMessage(q)
  w.reply(a)
  w.postMessage(survey(2))
  a.chart.pixels.fill(0)
  q.survey.ground.fill(0)
  const pairs=page.__workerLoadSample(0)
  assert.equal(pairs.length,1)
  const sample=pairs[0]
  assert.ok(Object.is(Buffer.from(sample.input,'base64').readFloatLE(4),-0))
  assert.equal(Buffer.from(sample.arrays[0],'base64')[1],21)
  assert.equal(sample.world,4)
  assert.equal(sample.bytes,375*4+1024+64)
})

test('survey matches all ground bits, preserves requests and verifies colour and height replies',()=>{
  const {worker,gl,report}=fixture()
  const w=worker('pasture',({chart})=>upload(gl,chart))
  const q=survey(1)
  w.postMessage(q)
  assert.equal(w.task,q)
  const a=answer(1)
  w.reply(a)
  assert.equal(gl.args[8],a.chart.pixels)
  w.postMessage(survey(2))
  w.reply(answer(2))
  const changed=survey(3)
  changed.survey.ground[15]=-0
  w.postMessage(changed)
  w.reply(answer(3))
  const {reports:[r],errors}=report()
  assert.deepEqual([...errors],[])
  assert.equal(r.groups.survey.jobs,3)
  assert.equal(r.groups.survey.ms,6)
  assert.equal(r.counters['survey.samePassInputHit'].ms,2)
  assert.equal(r.counters['survey.heightOnly'].jobs,1)
  assert.equal(r.counters['survey.changedButSameReply'].jobs,1)
  w.postMessage(changed)
  const bad=answer(3)
  bad.chart.heights[0]=1
  w.reply(bad)
  assert.match(report().errors[0],/different pasture output/)
})

test('long survey capture keeps ordered batches, counts truncation and frees each pass',()=>{
  const {worker,page,log}=fixture(0,true,75)
  const w=worker('pasture')
  for(const sequence of [0,1]){
    log.sequence=sequence
    for(let i=0;i<80;i++){
      w.postMessage(survey(i))
      w.reply(answer(i))
    }
    const meta=page.__workerLoad.captures[sequence]
    assert.equal(meta.accepted,75)
    assert.equal(meta.omitted,5)
    assert.equal(meta.bytes,75*2588)
    const chunk=page.__workerLoadSample(sequence,64,64)
    assert.equal(chunk.length,11)
    assert.equal(chunk[0].id,64)
    assert.equal(chunk.at(-1).id,74)
    page.__workerLoadRelease()
    assert.equal(page.__workerLoadSample(sequence).length,0)
  }
})

test('no phantom reuse when budget cannot retain an entry or a different pass warmed it',()=>{
  for(const [budget,hits] of [[16,0],[4096,1]]){
    const {worker,log,gl,report}=fixture(budget)
    const w=worker('pasture',({chart})=>upload(gl,chart))
    log.frames=[]
    w.postMessage(survey(1))
    w.reply(answer(1))
    log.frames=[{}]
    w.postMessage(survey(2))
    w.reply(answer(2))
    const r=report().reports[0]
    assert.equal(r.groups.survey.jobs,1)
    assert.equal(r.counters['survey.inputHit']?.jobs??0,hits)
    assert.equal(r.counters['survey.samePassInputHit'],undefined)
  }
})

test('reassigned slots are distinguished from other replies with no upload',()=>{
  const {worker,gl,report}=fixture()
  const a=worker('pasture',({chart})=>{if(chart.id===2)upload(gl,chart)})
  a.postMessage(survey(1,-7))
  a.postMessage(survey(2,1))
  a.reply(answer(1))
  a.reply(answer(2))
  a.postMessage(survey(3,2))
  a.reply(answer(3))
  const r=report().reports[0]
  assert.equal(r.counters['survey.noUpload'].jobs,2)
  assert.equal(r.counters['survey.slotReassigned'].jobs,1)
  assert.equal(r.counters['survey.address'],undefined)
})

test('FIFO lower bound charges only superseded work demonstrably queued before execution',()=>{
  const job={kind:'survey',scale:1,worker:3,start:[0,1,false],end:[0,2,false],postedAt:100,ms:15}
  const jobs=[
    {...job,ms:100,upload:true},
    {...job,postedAt:110,superseded:true,supersededAt:141},
    {...job,postedAt:115,superseded:true,supersededAt:217},
    {...job,worker:4,postedAt:115,superseded:true,supersededAt:119},
    {...job,postedAt:121,superseded:true,supersededAt:145,upload:true},
  ]
  const {counters}=workerReport({jobs},[{mode:'timed',steps:4,sequence:0}]).reports[0]
  assert.equal(counters['survey.slotReassigned'].jobs,3)
  assert.equal(counters['survey.reassignedBeforeWorkerStart'].jobs,1)
  assert.equal(counters['survey.reassignedBeforeWorkerStart'].ms,3.75)
})

test('afar matches lens minimum and road samples as well as terrain',()=>{
  const {worker,report}=fixture()
  const w=worker('pasture')
  let id=0
  for(const [minimum,distance] of [[1,2],[1,2],[2,2],[2,1]]){
    w.postMessage({afar:{world:3,id:++id,i:1,j:2,n:4,ring:0,ground:new Float32Array(375),
      room:{m:4,metres:new Float32Array(25).fill(distance)},minimum}})
    w.reply({ms:4,plot:{id,level:0,blades:new ArrayBuffer(16),count:1,ranks:new Uint32Array(33),
      sight:{minimum,counts:new Uint32Array(17)}}})
  }
  const {reports:[r],errors}=report()
  assert.equal(errors.length,0)
  assert.equal(r.counters['afar.samePassInputHit'].jobs,1)
  assert.equal(r.counters['afar.inputChanged'].jobs,2)
  assert.equal(r.counters['afar.changedButSameReply'].jobs,1)
})

test('already cached trees have no regeneration charge and mixed batches give bounds only',()=>{
  const {worker,report}=fixture()
  const w=worker('far')
  const send=items=>{
    w.postMessage({world:1,trees:items.map(([id,cached])=>({id,tree:{x:id,z:3,species:4,height:10,seed:4},cached}))})
    w.reply({ids:items.map(([i])=>i),ms:4,
      grown:items.map(([,cached])=>cached?null:{body:new Uint8Array(2),table:new Uint32Array(5)})})
  }
  send([[1],[2]])
  send([[1],[3]])
  send([[3],[1,true]])
  send([[2,true]])
  const {reports:[r],errors}=report()
  assert.equal(errors.length,0)
  assert.equal(r.groups.far.repacked,2)
  assert.equal(r.groups.far.cached,2)
  assert.equal(r.counters['far.allGeneratedRepeatedSamePass'].jobs,1)
  assert.equal(r.counters['far.anyGeneratedRepeated'].jobs,2)
  assert.equal(r.counters['far.allCached'].jobs,1)
})

test('order branch selection and final upload are separately counted',()=>{
  const {worker,gl,report}=fixture()
  const w=worker('order',d=>{if(d.length)gl.bufferSubData(0,0,d)})
  w.postMessage({eye:{}})
  w.reply({ids:new Uint32Array(5)})
  const out=new Float32Array(10)
  w.reply(out)
  assert.equal(gl.buffer,out)
  const {reports:[r],errors}=report()
  assert.equal(errors.length,0)
  assert.equal(r.groups.order.bytes,40)
  assert.equal(r.groups.selection.bytes,20)
  assert.equal(r.counters['order.noListUpload'],undefined)
})

test('legacy traces bound address reuse without claiming equality',()=>{
  const start=['timed',1,false],entry={kind:'survey',scale:1,i:0,j:4,start,end:start,slot:1,workerMs:8}
  const r=priorLawn({jobs:[entry,entry],errors:[]},[{mode:'timed',steps:4,sequence:0}]).reports[0]
  assert.equal(r.counters['survey.samePassAddress'].jobs,1)
  assert.equal(r.counters['survey.inputHit'],undefined)
})
