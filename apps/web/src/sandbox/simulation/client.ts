import type { Reply, Request } from './schema'
import { keepRoads } from './roadPlan'

// Single-flight steps make resets and restores atomic at the last displayed
// boundary. Only the most recent preview matters while dragging a control.
export function simulator(accept:(reply:Reply)=>void) {
  const worker=new Worker(new URL('./flight.worker.ts',import.meta.url),{type:'module'})
  let busy=false, superseded=false
  let pending:Request|undefined, preview:Request|undefined
  function send(q:Request){
    if(busy){
      if(q.kind==='systems'){
        // A control switch survives an outstanding flight step, even
        // when a second switch or clearance was requested on the same frame.
        if(pending?.kind==='reset'||pending?.kind==='restore')return false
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
      if(q.kind==='reset'||q.kind==='restore'){ pending=q; preview=undefined; superseded=true }
      else preview=q
      return true
    }
    busy=true
    worker.postMessage(q)
    return true
  }
  worker.onmessage=({data}:MessageEvent<Reply>)=>{
    busy=false
    if(data.kind==='tick'&&data.roads)keepRoads(data.roads)
    if(!superseded && !(data.kind==='forecast' && preview))accept(data)
    superseded=false
    if(pending){const q=pending;pending=undefined;send(q)}
    else if(preview){const q=preview;preview=undefined;send(q)}
  }
  worker.onerror=(event)=>{busy=false;accept({kind:'error',message:event.message||'Flight worker unavailable'})}
  return {send,dispose:()=>worker.terminate(),busy:()=>busy}
}
