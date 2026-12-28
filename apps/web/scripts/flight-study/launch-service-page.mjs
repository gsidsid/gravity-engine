// Serialized before navigation. Observe the existing launch gates without
// issuing extra draws, waits, fences or readbacks. Wall intervals may nest.
export function launchPage(){
  const now=()=>performance.now()
  const log=window.__launchService={status:'opening',turns:[],build:[],fences:[],spans:[],
    start:performance.mark('flight-cpu-start').startTime,hidden:document.hidden}
  let turn,web,active=false,draws=0
  const opening=()=>log.status==='opening'
  const end=status=>{
    if(!opening())return
    log.stop=performance.mark('flight-cpu-stop').startTime
    log.status=status
  }
  document.addEventListener('visibilitychange',()=>{if(opening()&&document.hidden)log.hidden=true})
  const readLand=land=>{
    const t=land?.auditTiles
    if(!land)return
    Object.assign(turn,{whole:land.whole,port:land.litPort,standing:land.ready,covered:t?.covered,
      focused:t?.focused,lens:t?.lensReady,missing:t?.departureMissing,tileQueue:t?.waiting,kept:t?.kept})
  }
  const installed=new WeakSet()
  function time(target,key,name,after){
    const original=target?.[key]
    if(typeof original!=='function'||installed.has(original))return
    const observed=function(...args){
      if(!active||!turn||!opening())return original.apply(this,args)
      const start=now()
      let value
      try{return value=original.apply(this,args)}
      finally{
        const stop=now()
        log.spans.push({start,end:stop,name,turn:turn.id})
        turn[name]=(turn[name]??0)+stop-start
        after?.(value)
      }
    }
    target[key]=observed
    installed.add(observed)
  }
  function terrain(land){
    readLand(land)
    time(land,'assemble','assemble')
  }
  window.__buildStep=step=>{
    if(opening())log.build.push({...step,turn:active?turn?.id:null})
  }
  // Record each animation callback that actually advances scene.ts. Work
  // borrowed by reveal.ts between turns has an independent time interval.
  const request=window.requestAnimationFrame
  window.requestAnimationFrame=function(fn){
    return request.call(this,function(stamp){
      if(!opening())return fn.call(this,stamp)
      const prev=turn,start=now()
      active=true
      try{return fn.call(this,stamp)}
      finally{
        active=false
        if(turn!==prev){
          Object.assign(turn,{start,end:now(),stamp})
          if(web)Object.assign(turn,{waiting:web.waiting?.size,late:web.late?.size,
            prepared:web.prepared?.size,arrived:web.arrived?.size,revision:web.revision,
            usable:web.usable,complete:web.complete,triangles:web.triangles})
          if(turn.ready)end('ready')
        }
      }
    })
  }
  let afterRender=false
  window.__beforeFlightFrame=(_,env)=>{
    if(!opening())return
    turn={id:log.turns.length+1,before:now()}
    log.turns.push(turn)
    time(env.camera.getScene(),'render','render',()=>{afterRender=true})
  }
  window.__probeLand=()=>{if(opening())turn.submit=now()}
  window.__afterFlightFrame=({canvas,planetScene,surface,lumen,scene})=>{
    afterRender=false
    if(!opening())return
    const d=canvas.dataset
    Object.assign(turn,{draw:++draws,after:now(),cockpit:d.cockpit==='ready',
      ready:d.state==='ready',shadows:d.shadows==='ready',sunTile:lumen.sunTile,
      presented:lumen.presented,meshes:scene.meshes.length,calls:scene.getEngine()._drawCalls?.current})
    readLand(planetScene)
    web=lumen.web
    time(surface,'update','surface',terrain)
    time(web,'stageForLaunch','service')
    time(web,'update','light')
    time(web,'pack','pack')
  }
  const context=HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext=function(...args){
    const gl=context.apply(this,args)
    if(!gl||args[0]!=='webgl2'||this.id!=='space'||log.context!=null)return gl
    log.context=now()
    this.addEventListener('webglcontextlost',()=>end('lost'),true)
    const ext=gl.getExtension('WEBGL_debug_renderer_info')
    log.renderer=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
    const ids=new WeakMap(),issue=gl.fenceSync,poll=gl.clientWaitSync
    // Only launch.submitted uses a fence between render() returning and
    // __afterFlightFrame. Ignore e.g. the sky baker's separate fence.
    if(issue&&poll){
      gl.fenceSync=function(...a){
        const ticket=issue.apply(this,a)
        if(ticket&&active&&afterRender&&opening()){
          const item={turn:turn.id,issued:now(),polls:0}
          ids.set(ticket,item)
          log.fences.push(item)
        }
        return ticket
      }
      gl.clientWaitSync=function(...a){
        const result=poll.apply(this,a),ticket=ids.get(a[0])
        if(ticket&&opening()){
          ticket.polls++
          ticket.firstPoll??=now()
          if(result===gl.TIMEOUT_EXPIRED)turn.held=ticket.turn
          else{
            ticket.observed=now()
            ticket.failed=result===gl.WAIT_FAILED
            ids.delete(a[0])
          }
        }
        return result
      }
    }
    return gl
  }
}
