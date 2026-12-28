// Lab only. Install with page.addInitScript(recordReflection, treatment).
// Freeze is a deliberately stale cost bound. Split only changes instant
// captures at two camera thresholds during the paused zoom course.
export function recordReflection(treatment){
  if(!['stock','freeze','split'].includes(treatment))throw Error('Unknown reflection treatment')
  const log=window.__reflectionStudy={treatment,frames:[],errors:[]}
  const seen=new WeakSet(),ids=new WeakMap()
  let serial=0,row
  function id(target){
    if(!target)return null
    if(!ids.has(target))ids.set(target,serial++)
    return ids.get(target)
  }
  function watch(scene,target){
    if(seen.has(target))return
    seen.add(target)
    const render=target.render
    target.render=function(...args){
      const route=window.__routeLog,field=this.metadata?.observation
      if(!row||!field||scene._viewHistoryIsReadOnly)return render.apply(this,args)
      const prev=route.frames[row.index-1],origin=field.origin.asArray()
      const pass=row.capture={target:id(this),instant:field.instant,requested:origin,
        size:this.getSize().width,list:this.renderList?.length,mask:0,meshes:[]}
      const front=scene.metadata.gravityRadiance
      if(prev&&front&&front!==this){
        if(treatment==='freeze'){
          pass.frozen=true
          return
        }
        // These courses hold the vessel, world and time fixed during zoom.
        // A camera crossing 94m moves the capture between vessel and lens.
        // An inactive view drops the target at 600m and resets on return.
        if(field.instant&&route.mode.startsWith('zoom')&&route.frames[0].t===prev.t){
          const close=Math.hypot(...prev.eye)<=94
          if(prev.range>=600)pass.crossing='resume'
          else if(close&&Math.hypot(...origin)>94)pass.crossing='out'
          else if(!close&&Math.hypot(...origin)===0)pass.crossing='in'
          // A request can preempt an older partial capture. Do not turn
          // that reset into a continuation of the old list and origin.
          if(treatment==='split'&&pass.crossing&&!log.frames.at(-1)?.capture?.pending&&
            this.getCustomRenderList&&pass.list>=36){
            field.instant=false
            pass.split=true
          }
        }
      }
      // Inspect exactly the lists and clear decisions made by the real
      // adapter. Babylon invokes all six face callbacks even on pair turns.
      const select=this.getCustomRenderList
      if(select)this.getCustomRenderList=function(face,...rest){
        const list=select.call(this,face,...rest)
        if(!target.skipInitialClear)pass.mask|=1<<face
        pass.meshes[face]=list?.length??null
        pass.anchor??=field.origin.asArray()
        return list
      }
      const start=performance.now()
      try{return render.apply(this,args)}
      finally{
        pass.submitMs=performance.now()-start
        if(select)this.getCustomRenderList=select
        pass.pending=field.pending
      }
    }
  }
  function install(scene){
    if(seen.has(scene))return
    seen.add(scene)
    scene.onBeforeRenderObservable.add(()=>{
      const route=window.__routeLog
      if(!route?.startup?.warm||route.done)return
      const targets=scene.customRenderTargets.filter(t=>t.isCube&&t.name==='Forward observation')
      row={mode:route.mode,index:route.frames.length,front:id(scene.metadata.gravityRadiance),
        active:scene.metadata.gravityRadianceTarget==='vessel',targets:targets.length}
      for(const target of targets)watch(scene,target)
    })
    scene.onAfterRenderObservable.add(()=>{
      if(!row)return
      row.after=id(scene.metadata.gravityRadiance)
      log.frames.push(row)
      row=undefined
    })
  }
  let next=window.__beforeFlightFrame
  function before(sample,ctx){
    if(ctx?.camera)install(ctx.camera.getScene())
    return next?.(sample,ctx)
  }
  Object.defineProperty(window,'__beforeFlightFrame',{configurable:true,get:()=>before,set:fn=>{next=fn}})
  addEventListener('webglcontextlost',()=>log.errors.push('WebGL context lost'),true)
}
