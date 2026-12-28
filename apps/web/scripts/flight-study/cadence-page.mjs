// A test-only Babylon frame requester. Only a real animation callback may
// enter the renderer. A poll never advances the pilot, camera or HUD.
export function gateFrames({arm,gl,request,cancel,now,active,submitted,fail,trace}){
  const limit=arm==='one'?1:arm==='two'?2:Infinity
  const syncs=[],rows=[],polls=[]
  let pending,serial=0,failed=false
  const clear=()=>{while(syncs.length)gl.deleteSync(syncs.shift().sync)}
  function fault(message){
    if(!failed)fail(message)
    failed=true
    clear()
  }
  function poll(){
    while(syncs.length){
      const code=gl.clientWaitSync(syncs[0].sync,0,0)
      if(code===gl.TIMEOUT_EXPIRED)return
      if(code!==gl.CONDITION_SATISFIED&&code!==gl.ALREADY_SIGNALED)return fault('Failed GPU poll')
      const {sync,row}=syncs.shift()
      row.observedReady=now()
      gl.deleteSync(sync)
    }
  }
  function requestAnimationFrame(fn){
    if(pending)throw Error('Reentrant Babylon frame')
    const current=pending={id:++serial,skips:0}
    const tryFrame=timestamp=>{
      if(current!==pending)return
      if(!active()){
        pending=undefined
        clear()
        return fn(timestamp)
      }
      const arrived=now()
      if(arm!=='stock'&&!failed){
        poll()
        if(syncs.length>=limit){
          if(arrived-syncs[0].row.end>2000)fault('Fence watchdog exceeded')
          else{
            polls.push({at:arrived,ms:now()-arrived,pending:syncs.length,frame:rows.length})
            current.skips++
            current.handle=request(tryFrame)
            return
          }
        }
      }
      pending=undefined
      const row={id:rows.length,arrived,skips:current.skips,pending:syncs.length,begin:now()}
      rows.push(row)
      trace(row,'begin')
      try{
        fn(timestamp)
      }finally{
        row.end=now()
        trace(row,'end')
      }
      if(!submitted(row))return fault('Babylon turn without matching submission')
      if(arm!=='stock'&&!failed){
        const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
        if(!sync)return fault('Missing WebGL2 fence')
        syncs.push({sync,row})
        if(syncs.length>64)return fault('Fence queue overflow')
        row.issued=now()
        // Leave the normal browser flush at the end of the animation
        // frame alone. Observe and capped arms insert the same fence.
      }
      if(!active())clear()
    }
    current.handle=request(tryFrame)
    return current.id
  }
  function cancelAnimationFrame(id){
    if(!pending||id!==pending.id)return
    cancel(pending.handle)
    pending=undefined
    clear()
  }
  return {rows,polls,requester:{requestAnimationFrame,cancelAnimationFrame}}
}

export function installCadence(options,make){
  let after=window.__afterFlightFrame,before=window.__beforeFlightFrame,installed=false,device
  const data=window.__cadence={arm:options.arm,errors:[]}
  const at=()=>performance.now()
  const active=()=>window.__live?.start!=null&&!window.__live.done
  const fail=reason=>{if(data.errors.length<8)data.errors.push(reason)}
  const trace=(row,key)=>{
    if(options.trace){
      const mark=performance.mark('flight-matrix-cadence-'+row.id+'-'+key)
      if(key==='end')row.mark=mark.startTime
    }
  }
  const stamp=key=>{
    if(!active())return
    const row=data.rows?.at(-1)
    if(!row||row.end||row[key]!=null)return fail('Missing or overlapping stage '+key)
    row[key]=at()
    trace(row,key)
  }
  function install(f){
    const scene=f.scene,engine=scene.getEngine()
    if(engine.customAnimationFrameRequester||!engine._gl?.fenceSync||!engine._boundRenderFunction){
      installed=true
      return fail('Unexpected animation requester or renderer')
    }
    const gate=make({arm:options.arm,gl:engine._gl,request:fn=>requestAnimationFrame(fn),
      cancel:id=>cancelAnimationFrame(id),now:at,active,fail,trace,
      submitted:row=>window.__live.frames.length===row.id+1&&!!row.submit})
    device=engine
    data.rows=gate.rows
    data.polls=gate.polls
    const draw=scene.render
    scene.render=function(...args){
      stamp('draw')
      try{return draw.apply(this,args)}finally{stamp('drawn')}
    }
    engine.customAnimationFrameRequester=gate.requester
    installed=data.installed=true
  }
  const enter=(...args)=>{
    stamp('prepare')
    return before?.(...args)
  }
  const leave=f=>{
    if(!installed&&f.canvas.dataset.state==='ready')install(f)
    if(active()){
      stamp('submit')
      if(device!==f.scene.getEngine()||!f.lumen?.web?.usable||!f.planetScene?.whole||
        f.canvas.dataset.state!=='ready'||!f.planetScene?.auditTiles?.covered||f.sample.craft.impact)
        fail('Incomplete rendering or changed device')
      if(document.hidden||f.canvas.clientWidth<=0||f.canvas.clientHeight<=0||!document.querySelector('main.sandbox'))
        fail('Hidden or unmounted flight')
    }
    return after?.(f)
  }
  for(const [name,get,set] of [['__beforeFlightFrame',()=>enter,v=>{before=v}],
      ['__afterFlightFrame',()=>leave,v=>{after=v}]])Object.defineProperty(window,name,{get,set,configurable:true})
}
