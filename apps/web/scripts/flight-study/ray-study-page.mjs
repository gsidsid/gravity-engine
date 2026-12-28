// Compare raw float readbacks, retaining signed zero as a mismatch. Summaries
// distinguish visibility and path-length errors from colour rounding.
export function rayDifference(reference,result,width,details) {
  return result.map((r,j)=>{
    const a=new Uint32Array(r.buffer,r.byteOffset,r.length)
    const b=new Uint32Array(reference[j].buffer,reference[j].byteOffset,reference[j].length)
    let n=0
    const info=details&&{channels:[0,0,0,0],ship:0,zeroSign:0,max:0,nonFinite:0,examples:[]}
    for(let k=0;k<a.length;k++)if(a[k]!==b[k]){
      n++
      if(!info)continue
      const i=k>>2,c=k&3,x=i%width,y=Math.floor(i/width)
      const old=reference[j][k],now=r[k],d=Math.abs(old-now)
      info.channels[c]++
      if(reference[2][i*4+2]<0)info.ship++
      if(old===0&&now===0)info.zeroSign++
      if(!Number.isFinite(d))info.nonFinite++
      if(n<=3||d>info.max){
        const sample={x,y,c,old,now,bits:[b[k],a[k]],depth:reference[2][4*i+2]}
        if(n<=3)info.examples.push(sample)
        if(d>info.max){info.max=d;info.worst=sample}
      }
    }
    if(info&&n)details[j]=info
    return n
  })
}

// Replay only the trace draw inside real submitted frames. Restoring the
// stock output before gather keeps later reprojection and denoising clean.
export function studyRays(options, raySource, rayDifference) {
  const api = WebGL2RenderingContext.prototype
  const shaderSource = api.shaderSource, attach = api.attachShader, use = api.useProgram
  const linkProgram=api.linkProgram,deleteProgram=api.deleteProgram
  const sources = new WeakMap(), programs = new WeakMap(), active = new WeakMap()
  const data = window.__rayStudy = {frames:[],errors:[],matched:0}
  const check = (condition, why) => { if (!condition) throw Error(why) }
  const message = e => String(e.stack ?? e).slice(0,1600)
  const queries = []
  let ext, device
  window.__rayRead = async () => {
    const end = performance.now()+30000
    while (queries.length && !data.disjoint && performance.now() < end) {
      await new Promise(resolve=>setTimeout(resolve,30))
      if (device.isContextLost() || device.getParameter(ext.GPU_DISJOINT_EXT)) data.disjoint=true
      while (queries.length && device.getQueryParameter(queries[0].query,device.QUERY_RESULT_AVAILABLE)) {
        const {query,sample}=queries.shift()
        sample.gpuMs=device.getQueryParameter(query,device.QUERY_RESULT)/1e6
        device.deleteQuery(query)
      }
    }
    data.pending=queries.length
    return data
  }
  addEventListener('webglcontextlost',()=>data.errors.push('Lost context'),true)
  api.shaderSource = function(shader, text) {
    if (text.includes('gl_Position') || text.includes('bouncePast') && text.includes('bool nearby('))
      sources.set(shader,text)
    return shaderSource.call(this,shader,text)
  }
  api.attachShader = function(program, shader) {
    const text=sources.get(shader)
    if (text) {
      const item = programs.get(program) ?? {}
      if (text.includes('bool nearby(')) { item.fs=text;data.matched++ }
      else item.vs=text
      programs.set(program,item)
    }
    return attach.call(this,program,shader)
  }
  // Babylon can delete both shaders immediately after linking. Retain a
  // second attachment while the handles are live. Don't link the sibling
  // until the first held pose, outside the launch and measured intervals.
  api.linkProgram = function(program) {
    const item=programs.get(program)
    if(item?.fs&&item.vs){
      if(item.sibling)deleteProgram.call(this,item.sibling)
      const shaders=this.getAttachedShaders(program)
      item.sibling=this.createProgram()
      item.linked=false
      item.sameSources=shaders.length===2&&shaders.every(s=>this.getShaderSource(s)===sources.get(s))
      for(const shader of shaders)attach.call(this,item.sibling,shader)
    }
    return linkProgram.call(this,program)
  }
  api.deleteProgram = function(program) {
    const item=programs.get(program)
    if(item?.sibling){
      deleteProgram.call(this,item.sibling)
      item.sibling=null
    }
    return deleteProgram.call(this,program)
  }
  api.useProgram = function(program) {
    active.set(this,programs.get(program)?.fs?program:null)
    return use.call(this,program)
  }
  function replay(gl, stock, draw, frame) {
    const programInfo=programs.get(stock)
    const {fs,vs}=programInfo
    check(fs && vs && gl.getParameter(gl.CURRENT_PROGRAM)===stock,'Unmatched trace')
    const target=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)
    const viewport=Array.from(gl.getParameter(gl.VIEWPORT)), [x,y,w,h]=viewport
    frame.size=[w,h]
    check(target && x===0 && y===0 && w>0 && h>0 && !gl.isEnabled(gl.BLEND) &&
      !gl.isEnabled(gl.SCISSOR_TEST) && gl.getParameter(gl.COLOR_WRITEMASK).every(Boolean),'Partial trace')
    for(let i=0;i<3;i++){
      const a=gl.COLOR_ATTACHMENT0+i
      const property=k=>gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER,a,k)
      check(gl.getParameter(gl.DRAW_BUFFER0+i)===a && property(gl.FRAMEBUFFER_ATTACHMENT_COMPONENT_TYPE)===gl.FLOAT &&
        property(gl.FRAMEBUFFER_ATTACHMENT_RED_SIZE)===16,'Unexpected ray format')
    }
    if(!device){
      device=gl
      ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
      data.timer=!!ext
    }
    check(device===gl,'Changed device')
    if(ext) {
      check(!gl.getQuery(ext.TIME_ELAPSED_EXT,gl.CURRENT_QUERY),'Nested GPU timer')
      if (gl.getParameter(ext.GPU_DISJOINT_EXT)) data.disjoint=true
    }
    const health=()=>check(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,'Trace GL error')
    health()
    const units = new Map([[gl.FLOAT,'1f'],[gl.FLOAT_VEC2,'2fv'],[gl.FLOAT_VEC3,'3fv'],[gl.FLOAT_VEC4,'4fv'],
      [gl.INT,'1i'],[gl.BOOL,'1i'],[gl.SAMPLER_CUBE,'1i'],[gl.SAMPLER_2D,'1i'],
      [gl.FLOAT_MAT3,'Matrix3fv'],[gl.FLOAT_MAT4,'Matrix4fv']])
    const attrs=[], inputs=new Map()
    for(let i=0;i<gl.getProgramParameter(stock,gl.ACTIVE_ATTRIBUTES);i++){
      const {name}=gl.getActiveAttrib(stock,i)
      attrs.push([name,gl.getAttribLocation(stock,name)])
    }
    for(let i=0;i<gl.getProgramParameter(stock,gl.ACTIVE_UNIFORMS);i++){
      const {name,type,size}=gl.getActiveUniform(stock,i)
      check(units.has(type)&&size===1,'Unsupported ray uniform '+name)
      inputs.set(name,{type,value:gl.getUniform(stock,gl.getUniformLocation(stock,name))})
    }
    frame.roots=Array.from(inputs.get('roots').value)
    frame.number=inputs.get('frame').value
    frame.phase=frame.number%4
    frame.sparing=inputs.get('sparing')?.value
    frame.mapped=inputs.get('sunMapped')?.value
    check(frame.roots[3]===1 && frame.roots[2]>0 && Number.isInteger(frame.phase),'Incomplete ray scene')
    const made=[]
    function link(source,audit,shared=false) {
      const p=shared?programInfo.sibling:gl.createProgram()
      check(p,'Missing trace program')
      if(!shared){
        made.push(p)
        for(const [type,text] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,source]]){
          const s=gl.createShader(type)
          try {
            shaderSource.call(gl,s,text)
            gl.compileShader(s)
            check(gl.getShaderParameter(s,gl.COMPILE_STATUS),gl.getShaderInfoLog(s))
            attach.call(gl,p,s)
          } finally {gl.deleteShader(s)}
        }
      }
      if(!shared||!programInfo.linked){
        for(const [name,loc] of attrs)gl.bindAttribLocation(p,loc,name)
        linkProgram.call(gl,p)
        if(shared)programInfo.linked=true
      }
      check(gl.getProgramParameter(p,gl.LINK_STATUS),gl.getProgramInfoLog(p))
      check(!gl.getProgramParameter(p,gl.ACTIVE_UNIFORM_BLOCKS),'Unexpected uniform block')
      for(const [name,loc] of attrs)check(gl.getAttribLocation(p,name)===loc,'Unmatched vertex '+name)
      use.call(gl,p)
      const count=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)
      if(audit){
        audit.count=count
        audit.mismatches=[]
        check(count===inputs.size,'Different uniform count')
      }
      for(let i=0;i<count;i++){
        const {name,type}=gl.getActiveUniform(p,i),input=inputs.get(name),kind=units.get(type)
        check(kind && input?.type===type,'Unmatched input '+name)
        const loc=gl.getUniformLocation(p,name)
        if(kind.startsWith('Matrix'))gl['uniform'+kind](loc,false,input.value)
        else gl['uniform'+kind](loc,input.value)
        if(audit){
          const values=a=>ArrayBuffer.isView(a)?Array.from(a):[a]
          const before=values(input.value),after=values(gl.getUniform(p,loc))
          if(before.length!==after.length||before.some((v,k)=>!Object.is(v,after[k])))
            audit.mismatches.push({name,before,after})
        }
      }
      health()
      return p
    }
    const oldRead=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,target)
    const oldBuffer=gl.getParameter(gl.READ_BUFFER)
    const make=()=>Array.from({length:3},()=>new Float32Array(w*h*4))
    const reference=make(), result=make(), endpoint=new Float32Array(4)
    function read(arrays) {
      for(const [i,a] of arrays.entries()){
        gl.readBuffer(gl.COLOR_ATTACHMENT0+i)
        gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,a)
      }
      gl.readBuffer(gl.COLOR_ATTACHMENT0)
      health()
    }
    function diff(details) {
      read(result)
      return rayDifference(reference,result,w,details)
    }
    function run(program,sample,details) {
      use.call(gl,program)
      const query=sample&&ext&&gl.createQuery()
      if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
      const start=performance.now()
      draw()
      if(query)gl.endQuery(ext.TIME_ELAPSED_EXT)
      const sent=performance.now()
      gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,endpoint)
      if(sample) {
        sample.wallMs=performance.now()-start
        sample.submitMs=sent-start
        if(query)queries.push({query,sample})
      }
      // Avoid a full readback between the timed samples. The source,
      // uniforms, textures, phase and VAO remain fixed synchronously.
      if (!sample) return diff(details)
    }
    try {
      read(reference)
      let valid=0, ship=0
      for(let i=2;i<reference[2].length;i+=4) {
        if(reference[2][i])valid++
        if(reference[2][i]<0)ship++
      }
      check(valid>0&&reference.every(r=>r.every(Number.isFinite)),'Invalid stock paths')
      Object.assign(frame,{valid,ship})
      const controls=frame.controls={sameSources:programInfo.sameSources,uniforms:inputs.size}
      check(controls.sameSources,'Original shaders do not match captured sources')
      for(const key of ['stock','shared','fresh']){
        const witness=controls[key]={details:{}}
        const p=key==='stock'?stock:link(fs,witness,key==='shared')
        witness.delta=run(p,null,witness.details)
        witness.repeat=run(p)
        witness.exact=!witness.delta.some(Boolean)&&!witness.repeat.some(Boolean)&&!witness.mismatches?.length
        if(!witness.exact){
          data.errors.push(frame.mode+' '+frame.index+' '+key+' mismatch '+witness.delta+' repeat '+witness.repeat)
          check(key!=='stock','Unstable original trace')
        }
        use.call(gl,stock)
        while(made.length)gl.deleteProgram(made.pop())
      }
      // Use the actual game program in timing pairs, never a rebuilt
      // reference. Retain ceiling evidence even if a link control fails.
      for(const [i,mode] of options.arms.entries()){
        if(mode==='open' && !(frame.roots[0]<0))continue
        const arm={mode,rounds:[]}
        frame.arms.push(arm)
        const strict=['control','gate','reuse','open'].includes(mode)
        try {
          const start=performance.now()
          const alt=link(raySource(fs,mode))
          arm.linkMs=performance.now()-start
          arm.delta=run(alt,null,strict?(arm.details={}):undefined)
          if(mode==='census'){
            const counts=arm.counts={walks:0,misses:0,sunSkipped:0,taps:0,reused:0}
            for(let j=0;j<result[0].length;j+=4){
              counts.walks+=result[0][j];counts.misses+=result[0][j+1]
              counts.sunSkipped+=result[0][j+2];counts.taps+=result[0][j+3];counts.reused+=result[1][j]
            }
            check(!arm.delta[2]&&counts.walks>0&&counts.misses<=counts.walks&&counts.reused<=counts.taps,'Invalid trace census')
          }else if(mode==='broken')check(arm.delta.every(n=>n>0),'Failed sensitivity control')
          else {
            if(strict)check(!arm.delta.some(Boolean),'Changed ray output '+arm.delta)
            for(let round=0;round<options.rounds;round++){
              const samples=[]
              arm.rounds.push(samples)
              const flip=(i+round+frame.phase)&1
              for(const trial of flip?[1,0,0,1]:[0,1,1,0]){
                const s={trial}
                samples.push(s)
                run(trial?alt:stock,s)
              }
            }
            arm.repeat=run(alt)
            check(arm.repeat.every((v,k)=>v===arm.delta[k]),'Nonrepeatable ray pass')
            check(!run(stock).some(Boolean),'Stock changed after trials')
          }
        } catch(e) {arm.error=message(e);data.errors.push(mode+' '+arm.error)}
        finally {
          use.call(gl,stock)
          while(made.length)gl.deleteProgram(made.pop())
        }
      }
    } finally {
      try {
        frame.restored=!run(stock).some(Boolean)
        check(frame.restored,'Unrestored trace')
      } finally {
        gl.readBuffer(oldBuffer)
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER,oldRead)
        for(const program of made)gl.deleteProgram(program)
      }
    }
  }
  for (const method of ['drawElements','drawArrays']) {
    const original=api[method]
    api[method]=function(...args) {
      const out=original.apply(this,args)
      const stock=active.get(this)
      if(!stock)return out
      const log=window.__routeLog, index=log?.frames?.length
      if(!log||log.done||!options.at.includes(index))return out
      const frame={mode:log.mode,index,arms:[]}
      data.frames.push(frame)
      try{replay(this,stock,()=>original.apply(this,args),frame)}
      catch(e){data.errors.push(message(e))}
      return out
    }
  }
}
