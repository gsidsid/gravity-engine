// Browser-only diagnostic. Let the pipeline's own allocator rebuild all
// five private path targets. No copy, scaling or rewinding of either history.
export function installPathGrid(arms,timers,transform){
  const check=(ok,msg)=>{if(!ok)throw Error(msg)}
  const api=WebGL2RenderingContext.prototype,source=api.shaderSource,attach=api.attachShader
  const shaders=new WeakMap(),programs=new WeakMap()
  const kinds=['trace','gather','smooth','shade']
  const linked={}
  api.shaderSource=function(shader,text){
    const edit=transform(text)
    if(edit)shaders.set(shader,edit.pass)
    return source.call(this,shader,edit?.text??text)
  }
  api.attachShader=function(program,shader){
    const pass=shaders.get(shader)
    if(pass){
      programs.set(program,pass)
      linked[pass]=(linked[pass]??0)+1
    }
    return attach.call(this,program,shader)
  }
  const log=()=>window.__routeLog
  let sequence=-1,stats,frame
  function install({lumen,scene}){
    const engine=scene.getEngine(),gl=engine._gl
    const ext=timers&&gl.getExtension('EXT_disjoint_timer_query_webgl2')
    check(!timers||ext,'GPU clock not available')
    check(kinds.every(k=>linked[k]>0),'Unpatched lighting shader '+JSON.stringify(linked))
    const {budget,allocate,bind,draw}=lumen,update=budget.update
    check([update,allocate,bind,draw].every(x=>typeof x==='function'),'Lighting hooks missing')
    let arm,active,stage,current
    const queue=[]
    budget.update=function(...args){
      const changed=update.apply(this,args)
      if(log().sequence===sequence)return changed
      check(!current&&!queue.length,'Previous timers not collected')
      sequence=log().sequence
      arm=arms[sequence]
      stats={sequence,linked:{...linked},grid:arm.grid,allocations:0,verified:[],gpu:[]}
      if(ext)gl.getParameter(ext.GPU_DISJOINT_EXT)
      // Force an equivalent rebuild and warm-up even on both 2x2 controls.
      // The ordinary inner-resize path resets the ray history.
      return true
    }
    lumen.allocate=function(...args){
      const create=engine.createMultipleRenderTarget
      let calls=0
      engine.createMultipleRenderTarget=function(size,o,...rest){
        if(['paths','path history','wavelet'].includes(o.label)){
          check(2*size.width===arm.inner[0]&&2*size.height===arm.inner[1],'Unexpected input path target')
          size={width:arm.paths[0],height:arm.paths[1]}
          calls++
        }
        return create.call(this,size,o,...rest)
      }
      try{
        const t=allocate.apply(this,args)
        check(calls===5&&[t.paths,...t.past,...t.wave].every((p,i)=>
          p.width===arm.paths[0]&&p.height===arm.paths[1]&&p.textures?.length===(i<3?3:2)),
          'Unexpected path target set')
        stats.allocations++
        return t
      }finally{engine.createMultipleRenderTarget=create}
    }
    function start(name){
      if(!active)return
      check(!current,'Nested timing')
      const q=gl.createQuery()
      check(q,'Missing GPU query')
      gl.beginQuery(ext.TIME_ELAPSED_EXT,q)
      current={q,name,index:log().frames.length}
    }
    function end(){
      if(!active)return
      check(current,'Missing GPU query start')
      gl.endQuery(ext.TIME_ELAPSED_EXT)
      queue.push(current)
      current=undefined
    }
    lumen.bind=function(name,target,...args){
      if(name==='trace'){
        frame={sequence,grid:arm.grid,trace:0,gather:0,smooth:0,shade:0,resolve:0,film:0,shrink:0,grow:0,meter:0}
        active=!!ext&&log().frames.length>0&&!log().done
        start('paths')
      }else if(name==='shade'||name==='resolve')start(name)
      else if(name==='shrink'&&!frame.shrink)start('finish')
      const result=bind.call(this,name,target,...args)
      stage=name
      if(frame&&Object.hasOwn(frame,name)){
        frame[name]++
        if(kinds.includes(name)){
          const size=name==='shade'?arm.inner:arm.paths
          check(target.width===size[0]&&target.height===size[1]&&target===engine._currentRenderTarget,
            'Wrong active target at '+name)
          if(!stats.verified.includes(name)){
            const p=lumen.stages[name].effect.getPipelineContext()?.program
            check(p&&programs.get(p)===name&&gl.getProgramParameter(p,gl.LINK_STATUS)&&
              gl.getParameter(gl.VIEWPORT).join()===[0,0,...size].join(),'Wrong program or viewport at '+name)
            stats.verified.push(name)
          }
        }
      }
      return result
    }
    lumen.draw=function(...args){
      const result=draw.apply(this,args)
      if(current&&(stage==='smooth'&&frame.smooth===4||stage==='shade'||stage==='resolve'||stage==='film'))end()
      return result
    }
    window.__pathGridDrain=async()=>{
      check(!current,'Incomplete timing')
      const until=performance.now()+30000
      while(queue.length){
        check(!gl.isContextLost()&&performance.now()<until,'GPU clock timeout')
        check(!gl.getParameter(ext.GPU_DISJOINT_EXT),'Disjoint GPU clock')
        const {q,index,name}=queue[0]
        if(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)){
          await new Promise(r=>setTimeout(r,20))
          continue
        }
        stats.gpu.push([index,name,gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6])
        gl.deleteQuery(q)
        queue.shift()
      }
      check(!gl.isContextLost()&&!gl.getError(),'GL failure after path replay')
      return stats
    }
  }
  return {install,observe(f,row){
    check(frame?.sequence===log().sequence,'No current lighting frame')
    row.transport=frame
    frame=undefined
  }}
}
