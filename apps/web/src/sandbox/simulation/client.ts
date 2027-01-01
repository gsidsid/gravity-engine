import type { Reply, Request } from './schema'
import { keepRoads } from './roadPlan'
import { watchTrees } from './trees'

// Single-flight steps make resets and restores atomic at the last displayed
// boundary. Only the most recent preview matters while dragging a control.
// `lands` is for the flight itself, which suggests where to land between trees.
export function simulator(accept:(reply:Reply)=>void, lands=false) {
  const worker=new Worker(new URL('./flight.worker.ts',import.meta.url),{type:'module'})
  let busy=false, superseded=false, started=false
  let pending:Request|undefined, preview:Request|undefined
  function send(q:Request){
    if(busy){
      if(q.kind==='settle')return false
      if(q.kind==='depart'){
        if(pending?.kind==='reset'||pending?.kind==='restore')return false
        pending=q;return true
      }
      if(q.kind==='systems'){
        // A control switch survives an outstanding flight step, even
        // when a second switch or clearance was requested on the same frame.
        if(pending?.kind==='reset'||pending?.kind==='restore')return false
        if(pending?.kind==='depart')return false
        pending=pending?.kind==='systems'?{...pending,...q}:q
        return true
      }
      if(q.kind==='step'||q.kind==='pilot'){
        if(q.dt!==0)return false
        // Resampling the live orbit is allowed while paused. A restore or
        // reset already returns fresh samples and takes priority.
        if(!pending)pending=q
        return true
      }
      if(q.kind==='reset'||q.kind==='restore'){
        // The old reply is already superseded. Interrupt only a package
        // transfer. Keep the normal one-reply queue and atomic reset.
        if(!superseded)worker.postMessage({kind:'cancel-load'})
        pending=q; preview=undefined; superseded=true
      }
      else preview=q
      return true
    }
    busy=true
    worker.postMessage(q)
    return true
  }
  worker.onmessage=({data}:MessageEvent<Reply>)=>{
    // Not an answer: a search between the steps has found where to land. The
    // next tick shows it, and a paused flight has to ask for that.
    if(data.kind==='landing'){send({kind:'systems'});return}
    busy=false
    if(data.kind==='tick'){
      started=true
      if(data.roads)keepRoads(data.roads)
    }
    if(!superseded && !(data.kind==='forecast' && preview))accept(data)
    superseded=false
    if(pending){const q=pending;pending=undefined;send(q)}
    else if(preview){const q=preview;preview=undefined;send(q)}
  }
  worker.onerror=(event)=>{busy=false;accept({kind:'error',message:event.message||'Flight worker unavailable'})}
  const unwatch=lands?watchTrees(trees=>{
    worker.postMessage({kind:'trees',...trees} satisfies Request)
    // A paused flight asks for nothing by itself and would not look again.
    if(started)send({kind:'systems'})
  }):undefined
  return {send,dispose:()=>{unwatch?.();worker.terminate()},busy:()=>busy}
}
