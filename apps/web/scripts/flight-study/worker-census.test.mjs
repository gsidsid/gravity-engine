import assert from 'node:assert/strict'
import test from 'node:test'
import {inputIdentity,installWork,summarizeWork} from './worker-census.mjs'

test('address, world data, exact numbers and every typed byte distinguish work',()=>{
  const r=inputIdentity()
  const q={level:1,world:{x:17},bytes:new Uint8Array([1,2,3]).subarray(1),extra:[-0]}
  assert.equal(r.identify('plot',q),1)
  assert.equal(r.identify('plot',structuredClone(q)),1)
  assert.equal(r.identify('other',q),2)
  q.bytes[1]++
  assert.equal(r.identify('plot',q),3)
  assert.equal(r.identify('plot',{...q,extra:[0]}),4)
  assert.equal(r.identify('plot',{...q,world:{x:16}}),5)
  assert.equal(r.identify('plot',{...q,bytes:new Int8Array(q.bytes)}),6)
  const capped=inputIdentity(1)
  assert.equal(capped.identify('',q),null)
  assert.equal(capped.stats().overflow,1)
})

test('actual requests arrive untouched and out-of-order completions match addresses',t=>{
  const window=globalThis.window={__routeLog:{frames:[{}],sequence:0},Worker:class{
    posts=[]
    postMessage(...values){this.posts.push(values)}
    addEventListener(k,fn){this.answer=data=>fn({data})}
  }}
  t.after(()=>{delete globalThis.window})
  installWork(inputIdentity,true)
  const w=new window.Worker('origin/landscape.worker-42.js')
  const p=new window.Worker('origin/pasture.worker-42.js')
  const q={kind:'rubble',world:{a:1},tile:{level:3,x:6,z:7}},other={...q,tile:{...q.tile,x:88}}
  w.postMessage(q)
  w.postMessage(other)
  w.answer({...other,data:{stones:new Uint8Array(1)}})
  w.answer({...q,data:{stones:new Uint8Array(0)}})
  assert.deepEqual(w.posts,[[q],[other]])
  const plot={world:4,scale:0,i:1,j:1,ground:new Float32Array(3)}
  for(const id of [1,2]){
    p.postMessage({survey:{id,...plot}})
    p.answer({chart:{id,pixels:new Uint8Array([0,0,0,128]),heights:new Float32Array(3)},ms:.125})
  }
  window.__routeLog.sequence++
  w.postMessage({...q,to:4})
  w.answer({...q,to:4,data:{stones:new Uint8Array()}})
  window.__routeLog.done=true
  w.postMessage(q)
  const info=window.__flightWork()
  assert.deepEqual(info.errors,[])
  const passes=summarizeWork(info,2)
  assert.equal(passes[0]['rubble/3'].empty,1)
  assert.equal(passes[1]['rubble/3'].repeatedEmpty,1)
  assert.equal(passes[0]['survey/0'].within,1)
  assert.equal(passes[0]['survey/0'].workerMs,.25)
  assert.equal(info.rows.length,5)
})
