// page.addInitScript(recordProbe). Diagnostic only. Do not time this page.
// The before-frame hook leaves the profile's after-frame hook independent.
export function recordProbe() {
  const trace=window.__flightProbe={frames:[],targets:[],pending:0,fences:[]}
  const seen=new WeakSet(),queries=[]
  let row,pass,face,contactDraw
  // A fence bounds when the submitted work retired, not time spent
  // executing on the GPU. A long gap before the first poll can equally
  // be a blocked CPU thread. Do not introduce a flush or a waiting poll.
  const now=()=>performance.now(),tickets=new WeakMap()
  const api=WebGL2RenderingContext.prototype
  const issue=api.fenceSync,wait=api.clientWaitSync
  api.fenceSync=function(...args){
    const start=now(),ticket=issue.apply(this,args),at=now()
    if(row&&ticket){
      const record={frame:row.frame,at,cpuToFence:start-row.began,issueWall:at-start,
        polls:0,pollWall:0,maxPollGap:0}
      trace.fences.push(record)
      tickets.set(ticket,record)
    }
    return ticket
  }
  api.clientWaitSync=function(ticket,...args){
    const start=now(),result=wait.call(this,ticket,...args),at=now()
    const record=tickets.get(ticket)
    if(record){
      record.maxPollGap=Math.max(record.maxPollGap,start-(record.lastPending??record.at))
      record.polls++
      record.pollWall+=at-start
      if(result===this.TIMEOUT_EXPIRED)record.lastPending=at
      else{
        record.end=at
        record.result=result===this.WAIT_FAILED?'failed':'signalled'
      }
    }
    return result
  }
  function submissions(scene){
    const engine=scene.getEngine(),draw=engine.drawElementsType
    engine.drawElementsType=function(mode,start,count,...rest){
      if(contactDraw)contactDraw.submitted+=count
      const defines=this._currentEffect?.defines
      if(!row||!row.launch||!/^#define (TILED|CONTACT_GROUND)\s*$/m.test(defines))return draw.call(this,mode,start,count,...rest)
      const variant=defines.match(/#define (DUNE_TILE|NO_DESERT_TILE|WARM_TILE|CONTACT_GROUND|ALPINE_TILE)\b/g)?.at(-1)??'general'
      const target=pass?'cube':this.currentRenderPassId===row.main?'main':'other'
      const d=row.tiles[target+'/'+variant]??={draws:0,indices:0,tiny:0,wall:0}
      d.draws++
      d.indices+=count
      if(count===3)d.tiny++
      const at=now()
      try{return draw.call(this,mode,start,count,...rest)}
      finally{d.wall+=now()-at}
    }
    scene.onBeforeRenderObservable.add(()=>{if(row)row.start=now()})
    scene.onAfterRenderObservable.add(()=>{if(row)row.end=now()})
  }
  window.__probePoll=()=>{
    while(queries.length){
      const {gl,q,draw}=queries[0]
      if(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))break
      draw.passed=!!gl.getQueryParameter(q,gl.QUERY_RESULT)
      gl.deleteQuery(q)
      queries.shift()
    }
    trace.pending=queries.length
  }

  // Approximate extent of the CPU box on a 90 degree cube face. The
  // shader adjusts height near the patch rim. Never cull based on this.
  function box(mesh,{origin,size},face){
    const {minimumWorld:a,maximumWorld:b}=mesh.getBoundingInfo().boundingBox
    const ranges=[[a.x,b.x],[a.y,b.y],[a.z,b.z]].map(([lo,hi],i)=>[lo-origin[i],hi-origin[i]])
    const [axis,sign]=[[0,1],[0,-1],[1,-1],[1,1],[2,-1],[2,1]][face]
    const [lo,hi]=ranges.splice(axis,1)[0]
    const [near,far]=sign>0?[lo,hi]:[-hi,-lo]
    if(far<=0)return 0
    const low=v=>Math.max(-1,v/(v<0?Math.max(.00001,near):far))
    return ranges.reduce((n,[a,b])=>n*Math.max(0,Math.ceil(size*(-low(-b)-low(a))/2)),1)
  }

  function contact(mesh){
    if(mesh.name!=='Contact surface'||seen.has(mesh))return
    seen.add(mesh)
    const engine=mesh.getScene().getEngine(),gl=engine._gl
    const draw=mesh._draw
    mesh._draw=function(sub,...args){
      if(!row)return draw.call(this,sub,...args)
      const item={pass:engine.currentRenderPassId,indices:sub.indexCount,mesh:this.uniqueId,passed:null}
      if(pass){
        item.cube=pass.id
        item.face=face
        item.boxPixels=box(this,pass,face)
      }
      row.contact.push(item)
      // A false result means no samples passed depth/stencil at this
      // draw. True is not a pixel count or proof of final visibility.
      const q=gl.createQuery()
      if(!q)return draw.call(this,sub,...args)
      gl.beginQuery(gl.ANY_SAMPLES_PASSED,q)
      contactDraw=item
      item.submitted=0
      try{return draw.call(this,sub,...args)}
      finally{
        contactDraw=undefined
        gl.endQuery(gl.ANY_SAMPLES_PASSED)
        queries.push({gl,q,draw:item})
        trace.pending=queries.length
      }
    }
  }

  function watch(scene,target){
    if(target.name!=='Forward observation'||seen.has(target))return
    seen.add(target)
    const id=trace.targets.length,field=target.metadata.observation
    trace.targets.push({id,size:target.getSize().width,passes:target.renderPassIds.slice()})
    const reset=target.resetRefreshCounter,renderer=target._objectRenderer
    const internal=renderer.resetRefreshCounter,ready=renderer.customIsReadyFunction
    let external=false
    target.resetRefreshCounter=function(...args){
      const source=pass?.id===id?'continue':!scene.customRenderTargets.includes(this)?'detach':
        field.instant?'instant':'request'
      row?.resets.push({id,source,origin:field.origin.asArray()})
      external=true
      try{return reset.apply(this,args)}finally{external=false}
    }
    renderer.resetRefreshCounter=function(...args){
      if(!external)row?.resets.push({id,source:'babylon',face})
      return internal.apply(this,args)
    }
    // Mirror ObjectRenderer._checkReadiness and _prepareRenderingManager.
    // Never issue an extra readiness check (it can itself compile shaders).
    renderer.customIsReadyFunction=function(mesh,rate,checking){
      const ok=ready?ready.call(this,mesh,rate,checking):mesh.isReady(checking||rate===0)
      if(pass?.id===id){
        pass.checks[face]++
        if(!ok)pass.unready.push({face,name:mesh.name,id:mesh.uniqueId})
      }
      return ok
    }
    const render=target.render
    target.render=function(...args){
      if(!row)return render.apply(this,args)
      pass={id,size:this.getSize().width,list:this.renderList?.length,instant:field.instant,
        checks:[0,0,0,0,0,0],unready:[],requested:field.origin.asArray()}
      row.captures.push(pass)
      try{return render.apply(this,args)}
      finally{
        pass.pending=field.pending
        pass.published=scene.metadata.gravityRadiance===this
        pass=face=undefined
      }
    }
    target.onBeforeRenderObservable.add(i=>{
      if(pass?.id!==id)return
      face=i
      if(!i)pass.origin=field.origin.asArray()
    })
  }
  function begin(sample,ctx){
    const scene=ctx.camera.getScene(),log=window.__routeLog
    window.__probePoll()
    row={frame:trace.frames.length,began:now(),launch:scene.getEngine().getRenderingCanvas()?.dataset.launch==='preparing',
      mode:log?.mode,index:log?.frames.length,time:sample.craft.state.time_s,tiles:{},
      main:ctx.camera.renderPassId,level:ctx.route?.level,resets:[],captures:[],contact:[]}
    trace.frames.push(row)
    if(!seen.has(scene)){
      seen.add(scene)
      submissions(scene)
      for(const mesh of scene.meshes)contact(mesh)
      scene.onNewMeshAddedObservable.add(contact)
    }
    for(const probe of scene.reflectionProbes??[])watch(scene,probe.cubeTexture)
  }
  let handler=window.__beforeFlightFrame
  function before(sample,ctx){
    const result=handler?.(sample,ctx)
    begin(result??sample,ctx)
    return result
  }
  Object.defineProperty(window,'__beforeFlightFrame',{configurable:true,get:()=>before,set:fn=>{handler=fn}})
}
