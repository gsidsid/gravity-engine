// Installed on existing workers at the end of warm-up, before the play key.
// No handler or message is moved to a different worker. A lock covers the
// *service*, not a post on the main thread or a pending page callback.
export function sceneryWorker({name,index,arm},worker=self,mark=k=>performance.mark(k),locks=navigator.locks){
  const terrain=name==='landscape'
  if(!terrain&&!['gardener','pasture','far'].includes(name))throw Error('Unrecognized scenery worker')
  const receive=worker.onmessage,post=worker.postMessage
  if(typeof receive!=='function'||!locks?.request)throw Error('Expected loaded module worker with Web Locks')
  const group=arm==='single'?'all':arm==='split'?(terrain?'terrain':'plant'):'worker'+index
  const base='flight-matrix-work-'+name+'-'+index+'-'
  let n=0,line=Promise.resolve(),active
  // Landscape queues its asynchronous make() and the handler promise can
  // resolve before the WASM work even starts. Release at its real reply.
  // crew.ts dispatches non-tile jobs only to idle hands. Never wrap tiles,
  // contact detail, roads, transfer channels, retirement or save operations.
  if(terrain)worker.postMessage=function(q,...args){
    const slot=active
    if(!slot||q.kind!==slot.kind&&q.kind!=='failure')return post.call(this,q,...args)
    const result=post.call(this,q,...args)
    active=undefined
    slot.finish()
    return result
  }
  worker.onmessage=function(event){
    const q=event.data
    const kind=terrain?q.kind:name==='pasture'?['survey','sow','afar','strew'].find(k=>q[k]):name
    if(terrain&&!['rubble','gravel','seat','rocks'].includes(kind)||name==='far'&&!q.trees?.length)
      return receive.call(this,event)
    const tag=base+(n++)+'-'+kind+'-'
    mark(tag+'ask')
    const execute=()=>{
      mark(tag+'run')
      if(!terrain){
        const result=receive.call(this,event)
        mark(tag+'out')
        return result
      }
      if(active)throw Error('Unexpected overlapping terrain requests')
      const complete=new Promise(resolve=>{
        active={kind,finish(){mark(tag+'out');resolve()}}
      })
      const result=receive.call(this,event)
      return Promise.all([complete,result])
    }
    if(arm==='stock')return execute()
    // One local waiter per worker. Preserve ordering and avoid convoying a
    // long pasture backlog ahead of new hand-offs from other workers.
    line=line.then(()=>locks.request('flight-study-'+group,execute))
    return line
  }
}

// Always take the same counts after the native observer has submitted.
// Count proxies and streaming separately from moving frames.
export function sceneryCoverage(){
  const descriptor=Object.getOwnPropertyDescriptor(window,'__afterFlightFrame')
  const leave=descriptor.get(),coverage=window.__sceneryCoverage=[]
  const numbers=x=>Object.fromEntries(Object.entries(x??{}).filter(([,v])=>
    typeof v==='number'&&Number.isFinite(v)||typeof v==='boolean'))
  function take(f){
    const prev=window.__live?.frames.length
    const result=leave(f)
    if(window.__live?.frames.length===prev+1){
      const land=f.planetScene
      coverage.push({i:prev,tiles:numbers(land?.auditTiles),rubble:numbers(land?.auditRubble),
        grove:numbers(window.__grove),woods:numbers(window.__woods)})
    }
    return result
  }
  Object.defineProperty(window,'__afterFlightFrame',{...descriptor,get:()=>take})
}
