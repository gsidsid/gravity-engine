// Instrument only the hidden launch. This never modifies the GL draw
// stream, dimensions, worker concurrency, camera, assets or shader source.
// Flush separates commands. A fence requests a marker without waiting.
// Keep the monitor out of the main control and leave it off during flight.
export function launchSubmit(mode) {
  const proto = HTMLCanvasElement.prototype
  const original = proto.getContext
  const log = window.__launchSubmit = { mode, draws:0, groups:[], lost:false }
  proto.getContext = function(...args) {
    const gl = original.apply(this,args)
    if(!gl || this.id !== 'space' || args[0]!=='webgl2')return gl
    proto.getContext=original
    const originals=new Map(), fragments=new WeakMap(), names=new WeakMap(), cubes=new WeakMap()
    const seen=new WeakMap(), first=new Set(), at=()=>performance.now()
    let program,target=null,faces=0,stopped=false
    const now=at()
    const stop=()=>{
      if(stopped)return
      stopped=true
      log.end=at()-now
      for(const [key,wrapper] of originals) if(gl[key]===wrapper)delete gl[key]
    }
    this.addEventListener('webglcontextlost',()=>{log.lost=true;stop()},{once:true})
    const instrument=(key,fn)=>{
      const source=gl[key]
      const wrap=function(...a){return fn(source,a)}
      gl[key]=wrap
      originals.set(key,wrap)
    }
    instrument('shaderSource',(fn,a)=>{
      const name=a[1]?.match(/#define SHADER_NAME fragment:([^\n]+)/)?.[1]?.trim()
      if(name)fragments.set(a[0],name)
      return fn.apply(gl,a)
    })
    instrument('attachShader',(fn,a)=>{
      const name=fragments.get(a[1])
      if(name)names.set(a[0],name)
      return fn.apply(gl,a)
    })
    instrument('useProgram',(fn,a)=>{
      program=a[0]
      return fn.apply(gl,a)
    })
    instrument('bindFramebuffer',(fn,a)=>{
      if(a[0]!==gl.READ_FRAMEBUFFER)target=a[1]
      return fn.apply(gl,a)
    })
    instrument('framebufferTexture2D',(fn,a)=>{
      if(target&&a[0]!==gl.READ_FRAMEBUFFER&&a[1]===gl.COLOR_ATTACHMENT0){
        const face=a[2]-gl.TEXTURE_CUBE_MAP_POSITIVE_X
        if(a[3]&&face>=0&&face<6)cubes.set(target,face)
        else cubes.delete(target)
      }
      return fn.apply(gl,a)
    })
    const submit=(label,once=true)=>{
      if(once&&first.has(label))return
      first.add(label)
      const start=at()
      const ticket=mode==='flush'?null:gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
      gl.flush()
      if(ticket)gl.deleteSync(ticket)
      log.groups.push({label,draws:log.draws,at:start-now,ms:at()-start,fence:!!ticket})
    }
    for(const key of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
      instrument(key,(fn,args)=>{
        if(!stopped&&gl.canvas.dataset.state==='ready')stop()
        if(stopped)return fn.apply(gl,args)
        const name=names.get(program)
        if(cubes.has(target))faces|=1<<cubes.get(target)
        else if(faces===63)submit('after-cube')
        if(name==='Light • rain on surfaces')submit('before-soak')
        let fresh=false
        if(mode==='layouts'&&program){
          let set=seen.get(program)
          if(!set)seen.set(program,set=new WeakSet())
          const attachment=target||gl
          fresh=!set.has(attachment)
          set.add(attachment)
        }
        const result=fn.apply(gl,args)
        log.draws++
        if(name==='Light • paths')submit('after-trace')
        else if(fresh)submit('layout '+name,false)
        return result
      })
    }
    return gl
  }
}
