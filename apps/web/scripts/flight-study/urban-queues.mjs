// profile.mjs --queues records only accepted worker posts. The worker
// itself, the cache path, the normal clocks and the queue stay unchanged.
// node scripts/flight-study/urban-queues.mjs path/to/queues.json
import { readFileSync } from 'node:fs'

export function recordQueues() {
  const log=window.__urbanQueues={worlds:[],jobs:[]}
  const workers=new WeakMap(), worlds=new WeakMap()
  let nextWorker=0
  const now=()=>performance.now()
  const proto=Worker.prototype, post=proto.postMessage, stop=proto.terminate
  const handler=Object.getOwnPropertyDescriptor(proto,'onmessage')
  const stone=q=>q.kind==='rubble'||q.kind==='gravel'
  const address=q=>q.kind==='rubble'?[q.tile.level,q.tile.x,q.tile.z]:[q.x,q.z]
  function world(q) {
    if(!worlds.has(q))worlds.set(q,log.worlds.push(q)-1)
    return worlds.get(q)
  }
  function size(data) {
    const buffers=new Set()
    function walk(v) {
      if(ArrayBuffer.isView(v))buffers.add(v.buffer)
      else if(v && typeof v==='object')for(const x of Object.values(v))walk(x)
    }
    walk(data)
    let bytes=0
    for(const buffer of buffers)bytes+=buffer.byteLength
    return bytes
  }
  function observe(worker,live) {
    const waiting=new Set()
    waiting.worker=++nextWorker
    workers.set(worker,waiting)
    worker.addEventListener('message',({data})=>{
      for(const j of waiting) {
        if(j.end!=null)continue
        if(j.kind!=='workshop' && (data.kind!==j.kind || (data.to??0)!==j.to ||
          !address(data).every((a,i)=>a===j.address[i])))continue
        j.end=now()
        j.bytes=size(data)
        if(j.kind!=='workshop')waiting.delete(j)
        break
      }
    })
    // Workshop clears the reply handler on normal consumption. On
    // cancellation close() clears it and terminates in that same turn.
    if(live)Object.defineProperty(worker,'onmessage',{
      configurable:true,get(){return handler.get.call(this)},
      set(fn){
        handler.set.call(this,fn)
        if(fn!=null)return
        const job=[...waiting].find(j=>j.end!=null)
        if(job)queueMicrotask(()=>{
          if(waiting.delete(job))job.accepted=now()
        })
      }
    })
    return waiting
  }
  proto.postMessage=function(q,...args) {
    if(q && typeof q==='object'){
      const live=!q.kind && !('id' in q) && (Array.isArray(q.paving) || q.theme && q.level!=null &&
        (q.section!=null || q.family!=null))
      if(live || stone(q)){
        const waiting=workers.get(this)??observe(this,live)
        const route=window.__routeLog
        const j=live?{kind:'workshop',design:q}:
          {kind:q.kind,world:world(q.world),address:address(q),to:q.to??0}
        Object.assign(j,{start:now(),worker:waiting.worker,mode:route?.mode,frame:route?.frames.length??0})
        waiting.add(j)
        log.jobs.push(j)
      }
    }
    return post.call(this,q,...args)
  }
  proto.terminate=function(){
    const waiting=workers.get(this)
    if(waiting){
      for(const j of waiting)j.stopped=now()
      waiting.clear()
    }
    return stop.call(this)
  }
}

export function classify(log) {
  const last=new Map()
  return log.jobs.map(j=>{
    const key=JSON.stringify(j.design??[j.kind,j.world,j.address])
    const before=last.get(key)
    last.set(key,j)
    const status=!before?'new':j.kind==='workshop'?
      (before.stopped!=null && before.stopped<=j.start ? 'restart':'repeat'):
      before.to===j.to?'revisit':
      before.end!=null && before.end<=j.start?'priorWindow':'overlap'
    return {j,key,status,before}
  })
}

export function countQueues(log) {
  const counts={}
  for(const {j,status,before} of classify(log)){
    const r=counts[j.kind]??={jobs:0,completed:0,bytes:0}
    ++r.jobs
    const add=k=>r[k]=(r[k]??0)+1
    add(status)
    if(j.end!=null){
      ++r.completed
      r.bytes+=j.bytes
    }
    if(j.stopped!=null)add(j.end!=null?'cancelReady':'cancelPending')
    if(j.accepted!=null)add('accepted')
    if(status==='restart'){
      const age=j.start-before.stopped
      if(age<=2000)add('within2s')
      if(before.end!=null)add('restartedReady')
    }
  }
  return counts
}

if(import.meta.main)for(const file of process.argv.slice(2)){
  const data=JSON.parse(readFileSync(file,'utf8'))
  console.log(file,JSON.stringify(countQueues(data)))
}
