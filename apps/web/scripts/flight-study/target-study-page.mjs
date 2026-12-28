// Inject before the first route. Never use the readback study as a timer.
export function targetStudy({plan,at,timers},terrainTargets) {
  const data=window.__targetStudy={frames:[],errors:[],timer:false,pending:0}
  terrainTargets(({gl,lumen,load})=>{
    const ext=timers&&gl.getExtension('EXT_disjoint_timer_query_webgl2')
    data.timer=!!ext
    const draw=lumen.draw,pending=[]
    if(typeof draw!=='function')throw Error('No release Pipeline.draw')
    let row,job,query
    function start(){
      if(!ext)return
      if(query)throw Error('Overlapping target timers')
      query=gl.createQuery()
      if(!query)throw Error('No GPU query')
      gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
    }
    function finish(field){
      if(!ext)return
      if(!query)throw Error('Missing target timer')
      gl.endQuery(ext.TIME_ELAPSED_EXT)
      pending.push({query,row,field})
      query=null
    }
    // The route is held after its last frame. Poll between passes only.
    window.__targetsPoll=async()=>{
      if(ext){
        const until=performance.now()+30000
        gl.flush()
        while(pending.length&&!gl.isContextLost()){
          if(gl.getParameter(ext.GPU_DISJOINT_EXT))data.disjoint=true
          const sample=pending[0]
          if(!gl.getQueryParameter(sample.query,gl.QUERY_RESULT_AVAILABLE)){
            if(performance.now()>=until)break
            await new Promise(resolve=>setTimeout(resolve,20))
            continue
          }
          sample.row[sample.field]=gl.getQueryParameter(sample.query,gl.QUERY_RESULT)*1e-6
          gl.deleteQuery(sample.query)
          pending.shift()
        }
        if(gl.getParameter(ext.GPU_DISJOINT_EXT))data.disjoint=true
      }
      data.pending=pending.length+Number(!!query)
      if(gl.isContextLost())data.errors.push('Lost context')
      const error=gl.getError()
      if(error!==gl.NO_ERROR)data.errors.push('WebGL '+error)
    }
    function compare({name,w,h,count},replay){
      const target=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)
      const previous=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
      if(!target||[gl.SCISSOR_TEST,gl.BLEND,gl.STENCIL_TEST,gl.RASTERIZER_DISCARD].some(x=>gl.isEnabled(x))||
          gl.getParameter(gl.VIEWPORT).join()!==[0,0,w,h].join()||
          !gl.getParameter(gl.COLOR_WRITEMASK).every(Boolean))throw Error('Unsupported draw state '+name)
      const attachments=Array.from({length:count},(_,i)=>gl.COLOR_ATTACHMENT0+i)
      for(const [i,a] of attachments.entries()){
        const get=p=>gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER,a,p)
        if(gl.getParameter(gl.DRAW_BUFFER0+i)!==a||
           get(gl.FRAMEBUFFER_ATTACHMENT_COMPONENT_TYPE)!==gl.FLOAT||
           [gl.FRAMEBUFFER_ATTACHMENT_RED_SIZE,gl.FRAMEBUFFER_ATTACHMENT_GREEN_SIZE,
            gl.FRAMEBUFFER_ATTACHMENT_BLUE_SIZE,gl.FRAMEBUFFER_ATTACHMENT_ALPHA_SIZE].some(p=>get(p)!==16))
          throw Error('Expected RGBA16F attachment '+i+' at '+name)
      }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,target)
      const buffer=gl.getParameter(gl.READ_BUFFER)
      const check={name,components:w*h*4*count,markers:0,differences:{}}
      try{
        const read=(a,pixels)=>{
          gl.readBuffer(a)
          gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,pixels)
          return new Uint32Array(pixels.buffer)
        }
        const scratch=new Float32Array(w*h*4),sample=new Float32Array(4)
        const reference=attachments.map(a=>read(a,new Float32Array(scratch.length)))
        for(const action of ['poison','other','invalidate','clear']){
          load(action,count)
          if(action==='poison'||action==='other'){
            const colour=action==='poison'?[8,0,8,1]:[-3,5,3,-1]
            for(const a of attachments){
              gl.readBuffer(a)
              gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,sample)
              if(!sample.every((x,i)=>x===colour[i]))throw Error('Missing '+action+' witness at '+name)
              check.markers++
            }
          }
          replay()
          let different=0
          for(const [i,a] of attachments.entries()){
            const current=read(a,scratch),expected=reference[i]
            for(let j=0;j<current.length;j++)if(current[j]!==expected[j])different++
          }
          check.differences[action]=different
          if(different)throw Error(action+' changed '+different+' components of '+name)
        }
        if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('Readback failed at '+name)
      }finally{
        gl.readBuffer(buffer)
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER,previous)
        // Restore a natural draw even when a proof fails. A mismatch
        // invalidates the route, so no later comparison can use its history.
        replay()
      }
      return check
    }
    lumen.draw=function(...args){
      const active=job
      job=null
      const result=draw.apply(this,args)
      if(!active)return result
      if(row.arm==='proof')row.checks.push(compare(active,()=>draw.apply(this,args)))
      else if(active.name==='shade')finish('lightMs')
      if(active.name==='meter'){
        if(row.arm!=='proof')finish('postMs')
        row.complete=true
        row=null
      }
      return result
    }
    return (name,target,count)=>{
      const log=window.__routeLog,arm=plan[log?.sequence]
      if(!arm||log.done||log.intervention!==arm.name)return 'baseline'
      const index=log.frames.length
      if(!index||arm.name==='proof'&&!at.includes(index))return arm.action
      if(job)throw Error('Missed draw after '+job.name)
      if(name==='trace'){
        if(row)throw Error('Unfinished target sequence')
        row={sequence:log.sequence,index,phase:lumen.count%32,arm:arm.name,action:arm.action,
          mode:log.mode,draws:[],bytes:0,checks:[]}
        data.frames.push(row)
      }
      if(!row||index!==row.index)throw Error('Unexpected target '+name)
      const {width:w,height:h}=target
      job={name,w,h,count}
      row.draws.push([name,w,h,count])
      row.bytes+=w*h*count*8
      if(arm.name!=='proof'&&(name==='trace'||name==='resolve'))start()
      return arm.action
    }
  })
}
