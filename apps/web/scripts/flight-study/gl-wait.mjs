// Diagnostic only. Both arms wrap the same methods, including the two state
// setters. Durations include any queue drain, driver IPC, GC or descheduling
// inside the JS call. Never insert a query or poll to force completion.
export function waitInit(shadow=false){
  return {content:'window.__shadowWait='+JSON.stringify(!!shadow)+';('+recordWait.toString()+')()'}
}

export function recordWait(){
  const proto=WebGL2RenderingContext.prototype,now=()=>performance.now()
  const bucket=()=>({n:0,ms:0,max:0})
  const row=()=>({...bucket(),calls:{}})
  const evidence=window.__waitEvidence={shadow:!!window.__shadowWait,opening:row(),frames:[],
    state:{checked:0,mismatches:0,hits:0,unknown:0},nulls:[],errors:[]}
  let frame=evidence.opening,phase='opening',owner,states=new WeakMap()
  const lost=proto.isContextLost
  const event=extra=>({at:now(),frame:frame.frame,phase,mode:frame.mode,index:frame.index,...extra})
  function error(extra){
    if(evidence.errors.length<48)evidence.errors.push(event(extra))
  }
  addEventListener('error',e=>error({kind:'error',message:e.message,file:e.filename,line:e.lineno,column:e.colno,
    stack:e.error?.stack,lost:owner&&lost.call(owner)}),true)
  addEventListener('unhandledrejection',e=>error({kind:'rejection',message:String(e.reason),stack:e.reason?.stack}))
  for(const kind of ['webglcontextlost','webglcontextrestored'])addEventListener(kind,e=>{
    states=new WeakMap()
    error({kind,message:e.statusMessage})
  },true)
  const state=gl=>{
    let s=states.get(gl)
    if(!s){s={};states.set(gl,s)}
    return s
  }
  const {viewport,bindFramebuffer,deleteFramebuffer}=proto
  proto.viewport=function(x,y,w,h){
    viewport.call(this,x,y,w,h)
    if(w>=0&&h>=0)state(this).view=[x|0,y|0,w|0,h|0]
  }
  proto.bindFramebuffer=function(target,fb){
    bindFramebuffer.call(this,target,fb)
    if(target===this.FRAMEBUFFER||target===this.DRAW_FRAMEBUFFER)state(this).fb=fb
  }
  proto.deleteFramebuffer=function(fb){
    deleteFramebuffer.call(this,fb)
    if(state(this).fb===fb)state(this).fb=null
  }
  const labels={0x91b1:'COMPLETION_STATUS_KHR'}
  for(const name of ['VIEWPORT','FRAMEBUFFER_BINDING','READ_FRAMEBUFFER_BINDING','SCISSOR_BOX','COLOR_WRITEMASK',
    'CURRENT_PROGRAM','ACTIVE_TEXTURE','LINK_STATUS','COMPILE_STATUS','ACTIVE_UNIFORMS','ACTIVE_ATTRIBUTES',
    'QUERY_RESULT','QUERY_RESULT_AVAILABLE','RENDERER','VENDOR','VERSION']){
    if(typeof proto[name]==='number')labels[proto[name]]=name
  }
  function charge(stats,ms){
    stats.n++
    stats.ms+=ms
    stats.max=Math.max(ms,stats.max)
  }
  for(const name of ['getParameter','getError','getProgramParameter','getShaderParameter','getActiveUniform','getActiveAttrib',
    'getProgramInfoLog','getShaderInfoLog','getUniformLocation','getAttribLocation','getUniform','getQueryParameter',
    'getBufferParameter','getFramebufferAttachmentParameter','getRenderbufferParameter','getTexParameter','getVertexAttrib',
    'checkFramebufferStatus','clientWaitSync','finish','flush','readPixels','getBufferSubData','isEnabled','isContextLost']){
    const raw=proto[name]
    if(!raw)continue
    proto[name]=function(...args){
      const getter=name==='getParameter',p=getter?args[0]:
        ['getProgramParameter','getShaderParameter','getQueryParameter'].includes(name)?args[1]:undefined
      const key=phase+'/'+name+(p===undefined?'':'/'+(labels[p]??p))
      const totals=frame.calls[key]??=bucket()
      const field=getter&&(p===this.VIEWPORT?'view':p===this.FRAMEBUFFER_BINDING?'fb':null)
      const tracked=field&&state(this),expected=tracked&&tracked[field]
      const compare=field&&owner===this&&phase==='before'&&frame.measured
      const shadow=compare&&evidence.shadow&&!evidence.state.mismatches&&expected!==undefined&&!lost.call(this)
      let value,ok=false
      const start=now()
      try{
        value=shadow?(field==='view'?new Int32Array(expected):expected):raw.apply(this,args)
        ok=true
        return value
      }finally{
        const ms=now()-start
        charge(frame,ms)
        charge(totals,ms)
        if(!ok)error({kind:'throw',key})
        else if(shadow){
          evidence.state.hits++
          totals.shadow=(totals.shadow??0)+1
        }else if(field){
          // Plain and warm-up reads cross-check the cache. An observed
          // mismatch disables all substitution for this page.
          if(expected!==undefined&&owner===this){
            evidence.state.checked++
            if(field==='fb'?value!==expected:!value||expected.some((n,i)=>value[i]!==n)){
              evidence.state.mismatches++
              error({kind:'state mismatch',key})
            }
          }else if(compare)evidence.state.unknown++
          if(field==='fb'||value)tracked[field]=field==='fb'?value:Array.from(value)
        }
        if(value===null){
          totals.nulls=(totals.nulls??0)+1
          // Default framebuffer, optimized-out uniforms and unbound
          // textures may legitimately be null. Count them without stacks.
          if(evidence.nulls.length<16&&getter&&[this.VIEWPORT,this.COLOR_WRITEMASK,this.SCISSOR_BOX].includes(p))
            evidence.nulls.push(event({key,stack:new Error().stack,lost:lost.call(this)}))
        }
        if(name==='getError'&&value)error({kind:'getError',value})
        if(name==='clientWaitSync'&&value===this.WAIT_FAILED)error({kind:'WAIT_FAILED'})
      }
    }
  }

  // Install after all Playwright init scripts, wrapping the existing
  // route and probe chain without replacing their property setters.
  addEventListener('DOMContentLoaded',()=>{
    const before=window.__beforeFlightFrame,after=window.__afterFlightFrame,seen=new WeakSet()
    if(!before||!after)throw Error('Wait profiler requires the route fixture')
    Object.defineProperty(window,'__beforeFlightFrame',{configurable:true,writable:true,value(sample,ctx){
      const log=window.__routeLog,scene=ctx.camera.getScene()
      owner=scene.getEngine()._gl
      frame={...row(),frame:evidence.frames.length,began:now(),mode:log?.mode,index:log?.frames.length,
        measured:!!(log?.timed&&log.startup?.warm&&!log.done),launch:!log?.ready}
      evidence.frames.push(frame)
      phase='before'
      if(!seen.has(scene)){
        seen.add(scene)
        const render=scene.render
        scene.render=function(...args){
          phase='render'
          frame.draw=now()
          try{return render.apply(this,args)}
          finally{frame.end=now();phase='after'}
        }
      }
      return before(sample,ctx)
    }})
    Object.defineProperty(window,'__afterFlightFrame',{configurable:true,writable:true,value(f){
      frame.at=now()
      try{return after(f)}
      finally{
        if(frame.measured)frame.submitted=window.__routeLog?.frames.length===frame.index+1
        phase='between'
      }
    }})
  },{once:true})
}
