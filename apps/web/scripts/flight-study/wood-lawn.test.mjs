import test from 'node:test'
import assert from 'node:assert/strict'
import { recordLawn, lawnSummary } from './wood-lawn-capture.mjs'
import { observedLawn } from './wood-lawn-observed.mjs'

test('pasture observation retains unmatched, late, written and unrelated messages', t => {
  const before = { window:globalThis.window, Worker:globalThis.Worker, WebGL2RenderingContext:globalThis.WebGL2RenderingContext }
  t.after(() => Object.assign(globalThis,before))
  const route = { mode:'timed',frames:[{}] }
  globalThis.window = { __routeLog:route }
  globalThis.Worker = class { postMessage(p) { return p } }
  globalThis.WebGL2RenderingContext = class { texSubImage2D() { return 7 } }
  const gl = new WebGL2RenderingContext(), worker = new Worker()
  let replies = 0
  worker.onmessage = e => {
    replies++
    if (e.data.chart.id === 1) return gl.texSubImage2D(1,0,112,256,16,16,0,0,new Uint8Array(1024))
  }
  recordLawn()
  const unrelated = { survey:{ part:27 } }
  assert.equal(worker.postMessage(unrelated),unrelated)
  const ask = id => worker.postMessage({ survey:{ world:71,id,i:-1,j:8,scale:2,ground:new Float32Array(375) } })
  const done = id => worker.onmessage({ data:{ chart:{ id },ms:3 } })
  ask(1); ask(2); ask(3)
  assert.equal(done(1),7)
  done(2)
  const rises = new Uint8Array(16384)
  // Scale 2 starts 64 rise texels down. The signed square (-1,8)
  // wraps to column 7, row 0 of that scale.
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) rises[((64+j)*32+28+i)*4+1] = 217
  gl.texSubImage2D(1,0,0,512,32,128,0,0,rises)
  const log = window.__lawnEvidence
  assert.deepEqual(log.errors,[])
  const r = lawnSummary(log).timed
  assert.deepEqual([r.sent,r.returned,r.discarded,r.rises,r.workerMs],[3,2,1,1,6])
  assert.deepEqual(r.written,[0,0,1,0])
  assert.equal(log.rises[0].share[135],217)
  assert.equal(log.rises[0].owners[135],0)
  assert.equal(log.jobs[2].end,undefined)
  done(9)
  assert.equal(replies,3)
  assert.equal(log.errors.length,1)
})

test('observed demand separates absent, still arriving, coarser and unfilled chart weight', () => {
  const share = new Array(256).fill(0), owners = new Array(256).fill(-1)
  share[0] = 85
  owners[0] = 0
  const records = {
    host:{ site:'forest',values:{ lawn:true,modes:'timed' } }, failures:[],
    lawn:{ version:1,errors:[],jobs:[{ row:0,slot:0,start:['timed',0],end:['timed',0],
      workerMs:1,i:0,j:0,scale:0,kind:'survey' }],rises:[{ at:['timed',0],owners,share }] },
    timed:{ query:'forest&day=7',errors:[],steps:1,frames:[0,1].map(index => ({ index,survey:0,active:true,cameraHeight:48 })) },
  }
  const args = [key => records[key],(_,p) => { p.covered = 3; return [3,1] },
    () => [{ index:0,key:'0 0 0' },{ index:1,key:'0 1 0' }]]
  assert.deepEqual(observedLawn(...args).routes.timed.summary,
    { frames:1,absent:.25,missing:.75,coarser:.5,uncovered:.25 })
  // Same wrapped slot, different physical square.
  records.lawn.jobs[0].j = 8
  assert.throws(() => observedLawn(...args), /Unexpected owner/)
})
