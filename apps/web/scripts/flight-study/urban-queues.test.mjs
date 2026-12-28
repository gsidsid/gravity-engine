import { test } from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { recordQueues, countQueues, classify } from './urban-queues.mjs'

function capture(){
  class Worker extends EventTarget {
    get onmessage(){return this.fn}
    set onmessage(fn){this.fn=fn}
    postMessage(data){this.last=data}
    deliver(data){
      const e=new MessageEvent('message',{data})
      this.dispatchEvent(e)
      this.onmessage?.(e)
    }
    terminate(){this.stopped=true}
  }
  let t=0
  const window={}
  runInNewContext('('+recordQueues.toString()+')()',{
    Worker,window,performance:{now:()=>++t},queueMicrotask,ArrayBuffer,
  })
  return {Worker,log:window.__urbanQueues}
}
test('street probe separates cancelled in flight, discarded reply and completed use',async()=>{
  const {Worker,log}=capture()
  const design={theme:'ice',family:20,variant:0,level:2}
  const start=()=>{
    const w=new Worker()
    w.onmessage=e=>{w.result=e.data}
    w.postMessage(design)
    assert.equal(w.last,design)
    return w
  }
  new Worker().postMessage({id:1,design})
  const a=start()
  a.onmessage=null
  a.terminate()
  const b=start()
  const v=new Uint16Array(4)
  const part={data:{indices:v,alias:v.subarray(1)}}
  b.deliver(part)
  assert.equal(b.result,part)
  b.onmessage=null
  b.terminate()
  const c=start()
  c.deliver(part)
  c.onmessage=null
  await Promise.resolve()
  c.terminate()
  assert.deepEqual(countQueues(log),{workshop:{
    jobs:3,completed:2,bytes:16,new:1,cancelPending:1,restart:2,
    within2s:2,cancelReady:1,restartedReady:1,accepted:1,
  }})
})
test('match exact rock keys and route IDs even on out-of-order delivery',()=>{
  const {Worker,log}=capture()
  const w=new Worker(), world={theme:'badlands',seed:5}
  const q={kind:'rubble',tile:{x:4,z:-2,level:3},world}
  w.postMessage({...q,kind:'tile'})
  w.postMessage(q)
  w.postMessage({...q,to:1})
  w.deliver({...q,to:1,data:new Uint8Array(4)})
  w.deliver({...q,data:new Uint8Array(10)})
  w.postMessage({...q,to:1})
  w.postMessage({...q,to:2})
  w.deliver({...q,to:2})
  w.postMessage({...q,to:3})
  w.postMessage({...q,world:{...world}})
  w.postMessage({...q,tile:{...q.tile,level:2}})
  w.postMessage({world,kind:'gravel',x:4,z:-2})
  assert.deepEqual(classify(JSON.parse(JSON.stringify(log))).map(e=>e.status),
    ['new','overlap','revisit','overlap','priorWindow','new','new','new'])
  assert.equal(log.jobs[0].bytes,10)
  assert.equal(log.jobs[1].bytes,4)
  assert.equal(countQueues(log).gravel.new,1)
})
