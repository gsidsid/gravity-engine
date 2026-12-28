// Serialized into a disposable renderer fixture. No player code imports this.
// WebGL has no depth readPixels. Sample the real DEPTH_COMPONENT32F texture
// with texelFetch and preserve all 32 bits in an integer attachment.
export function depthReader(gl,w,h){
  const drawing=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)
  const texture=gl.getParameter(gl.TEXTURE_BINDING_2D)
  const attachment=gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER,gl.DEPTH_ATTACHMENT,
    gl.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME)
  if(!gl.isTexture(attachment)||gl.getParameter(gl.DEPTH_BITS)!==32||
    gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER,gl.DEPTH_ATTACHMENT,
      gl.FRAMEBUFFER_ATTACHMENT_COMPONENT_TYPE)!==gl.FLOAT)throw Error('Expected sampled depth32f')
  const fbo=gl.createFramebuffer()
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fbo)
  const target=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,target)
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8UI,w,h)
  gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target,0)
  if(gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete depth proof target')
  gl.bindTexture(gl.TEXTURE_2D,texture)
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,drawing)
  const program=gl.createProgram()
  function stage(type,source){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,'#version 300 es\n'+source)
    gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program,shader)
  }
  stage(gl.VERTEX_SHADER,'void main(){gl_Position=vec4(float((gl_VertexID<<1)&2)*2.-1.,float(gl_VertexID&2)*2.-1.,0.,1.);}')
  stage(gl.FRAGMENT_SHADER,'precision highp float;precision highp int;uniform highp sampler2D imageZ;layout(location=0) out uvec4 bytes;\n'+
    'void main(){uint x=floatBitsToUint(texelFetch(imageZ,ivec2(gl_FragCoord.xy),0).r);bytes=uvec4(x,x>>8,x>>16,x>>24)&uvec4(255u);}')
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  const samplerLoc=gl.getUniformLocation(program,'imageZ')
  return out=>{
    const current=gl.getParameter(gl.CURRENT_PROGRAM),unit=gl.getParameter(gl.ACTIVE_TEXTURE)-gl.TEXTURE0
    const prior=gl.getParameter(gl.TEXTURE_BINDING_2D),sampler=gl.getParameter(gl.SAMPLER_BINDING)
    const reading=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),vao=gl.getParameter(gl.VERTEX_ARRAY_BINDING)
    const viewport=gl.getParameter(gl.VIEWPORT),mask=gl.getParameter(gl.COLOR_WRITEMASK)
    const paused=[gl.CULL_FACE,gl.BLEND,gl.SCISSOR_TEST,gl.DEPTH_TEST,gl.STENCIL_TEST].filter(k=>gl.isEnabled(k))
    try{
      for(const k of paused)gl.disable(k)
      gl.colorMask(true,true,true,true)
      gl.viewport(0,0,w,h)
      gl.bindVertexArray(null)
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
      gl.bindSampler(unit,null)
      gl.useProgram(program)
      gl.uniform1i(samplerLoc,unit)
      gl.bindTexture(gl.TEXTURE_2D,attachment)
      gl.drawArrays(gl.TRIANGLES,0,3)
      gl.readPixels(0,0,w,h,gl.RGBA_INTEGER,gl.UNSIGNED_BYTE,out)
    }finally{
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,drawing)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,reading)
      gl.bindTexture(gl.TEXTURE_2D,prior)
      gl.bindSampler(unit,sampler)
      gl.useProgram(current)
      gl.bindVertexArray(vao)
      gl.viewport(...viewport)
      gl.colorMask(...mask)
      for(const k of paused)gl.enable(k)
    }
  }
}

// Exact mismatch counts per pixel for RGBA16F (read as float32), RGBA8 x 3
// and packed depth32f. Use integer views so even signed-zero differences count.
export function compareSurfaces(original,sample){
  if(original.length!==5||sample.length!==5)throw Error('Missing proof attachment')
  const n=original[4].byteLength/4
  return original.map((src,i)=>{
    const stride=i===0?4:1,other=sample[i]
    if(!n||src.byteLength!==n*stride*4||other.byteLength!==src.byteLength)throw Error('Invalid proof dimensions')
    const a=new Uint32Array(src.buffer,src.byteOffset,n*stride)
    const b=new Uint32Array(other.buffer,other.byteOffset,n*stride)
    let pixels=0
    for(let k=0;k<a.length;k+=stride){
      if(a[k]!==b[k]||stride===4&&(a[k+1]!==b[k+1]||a[k+2]!==b[k+2]||a[k+3]!==b[k+3]))pixels++
    }
    return pixels
  })
}

// At the selected pose only, run the main camera's real rendering group.
// Neither material uploads nor any other mutated state escape this page.
// Nothing follows the experiment except the fixture's route telemetry.
export function hiddenPage({at,rounds,site},depthReader,compareSurfaces){
  const report=window.__hidden={at,rounds,samples:[],errors:[]}
  const check=(ok,s)=>{if(!ok)throw Error(s)}
  const stop={}
  let installed=false
  const after=window.__afterFlightFrame
  window.__afterFlightFrame=f=>{
    after(f)
    if(installed||f.canvas.dataset.state!=='ready')return
    installed=true
    const {scene,lumen,camera}=f,engine=scene.getEngine(),gl=engine._gl
    const group=scene.renderingManager.getRenderingGroup(0)
    check(group&&typeof group.render==='function','Missing default rendering group')
    const render=group.render,frame=scene.render
    scene.render=function(...args){
      if(report.done)return
      try{return frame.apply(this,args)}
      catch(e){
        if(e!==stop)throw e
        // Never resume this frame, lighting or the next frame. In particular
        // a consumed thin-instance upload must never leak into a later pose.
        window.__holdFlight=true
        engine.stopRenderLoop()
        report.done=true
      }
    }
    group.render=function(...args){
      if(window.__routeLog?.frames.length!==at||!lumen.drawing||scene.activeCamera!==camera||
        engine._currentRenderTarget!==lumen.targets?.main)return render.apply(this,args)
      window.__holdFlight=true
      try{
        check(!args[0]&&args[5]!==false&&args[6]!==false,'Unexpected custom or partial group')
        check(group._opaqueSubMeshes.length&&group._depthOnlySubMeshes.length===0,'Unexpected opaque/depth-only queue')
        run(scene,lumen,group,engine,gl)
      }catch(e){report.errors.push(e.stack||String(e))}
      throw stop
    }
  }
  function run(scene,lumen,group,engine,gl){
    const {w,h,main}=lumen.targets
    const all=[0,1,2,3].map(i=>gl.COLOR_ATTACHMENT0+i),one=[all[0],gl.NONE,gl.NONE,gl.NONE]
    const target=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)
    check(target&&gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)===target&&
      !gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING)&&!gl.getParameter(gl.SAMPLES)&&
      !gl.isEnabled(gl.SCISSOR_TEST)&&!lumen.wide,'Unsupported main target state')
    check(Array.from(gl.getParameter(gl.VIEWPORT)).join()=== [0,0,w,h].join(),'Unexpected main viewport')
    for(const [i,a] of all.entries()){
      const get=k=>gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER,a,k)
      check(get(gl.FRAMEBUFFER_ATTACHMENT_COMPONENT_TYPE)===(i===0?gl.FLOAT:gl.UNSIGNED_NORMALIZED)&&
        get(gl.FRAMEBUFFER_ATTACHMENT_RED_SIZE)===(i===0?16:8),'Unexpected MRT format '+i)
    }
    const healthy=()=>{
      const error=gl.getError()
      check(!gl.isContextLost()&&!error,'GL failure '+error)
      check(lumen.drawing&&engine._currentRenderTarget===main&&gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)===target&&
        gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)===target,'Lost main target')
    }
    healthy()
    report.size=[w,h]
    report.queues={opaque:group._opaqueSubMeshes.length,alpha:group._alphaTestSubMeshes.length}
    const draw=()=>{
      group._renderOpaque(group._opaqueSubMeshes)
      if(group._alphaTestSubMeshes.length)group._renderAlphaTest(group._alphaTestSubMeshes)
    }
    // The first, untimed pass starts from the actual production clear. All
    // subsequent passes use the same four clears, MRT transitions and caches.
    const clear=prime=>{
      check(!gl.isEnabled(gl.SCISSOR_TEST),'Unexpected scissor')
      scene.resetCachedMaterial()
      gl.drawBuffers(all)
      engine.setColorWrite(true)
      engine.applyStates()
      gl.colorMask(true,true,true,true)
      gl.depthMask(true)
      gl.depthRange(0,1)
      const c=scene.clearColor
      gl.clearBufferfv(gl.COLOR,0,[c.r,c.g,c.b,1])
      for(let i=1;i<4;i++)gl.clearBufferfv(gl.COLOR,i,[0,0,0,0])
      if(!prime)gl.clearBufferfv(gl.DEPTH,0,[1])
      gl.drawBuffers(one)
      engine.wipeCaches(true)
      lumen.wide=false
    }
    // No getParameter or readbacks inside draw loops. Validate all actual
    // programs, draw arguments, depth state and MRT widths in submission order.
    const ids=new Map(),families={},signature=[]
    let tracking=false,reference=true,count=0,mismatch=-1
    let program=gl.getParameter(gl.CURRENT_PROGRAM),depth=gl.getParameter(gl.DEPTH_FUNC)
    let test=gl.isEnabled(gl.DEPTH_TEST),write=gl.getParameter(gl.DEPTH_WRITEMASK)
    const tap=(name,observe)=>{
      const original=gl[name]
      gl[name]=function(...args){observe(...args);return original.apply(this,args)}
    }
    tap('useProgram',value=>program=value)
    tap('depthFunc',value=>depth=value)
    tap('depthMask',value=>write=value)
    tap('enable',value=>{if(value===gl.DEPTH_TEST)test=true})
    tap('disable',value=>{if(value===gl.DEPTH_TEST)test=false})
    for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
      tap(name,(...args)=>{
        if(!tracking)return
        if(!ids.has(program)){
          const effect=engine._currentEffect
          const source=effect?.defines||effect?.fragmentSourceCode||''
          const label=['WALL_PANES','PROFILE_PANES','CITY_SHAPES','CITY_OPAQUE','TILED','CONTACT_GROUND']
            .find(word=>new RegExp('^\\s*#define\\s+'+word+'\\b','m').test(source))??'other'
          ids.set(program,{id:ids.size,label})
        }
        const {id,label}=ids.get(program)
        const row=[name,id,depth,test,write,lumen.wide,...args]
        if(reference){
          signature.push(row)
          families[label]=(families[label]||0)+1
        }else{
          const expected=signature[count]
          if(mismatch<0&&(!expected||row.length!==expected.length||row.some((v,j)=>v!==expected[j])))mismatch=count
        }
        count++
      })
    }
    const pack=depthReader(gl,w,h)
    const allocate=()=>[new Float32Array(w*h*4),...Array.from({length:4},()=>new Uint8Array(w*h*4))]
    const original=allocate(),next=allocate(),endPixel=new Float32Array(4)
    function read(into){
      for(let i=0;i<4;i++){
        gl.readBuffer(all[i])
        gl.readPixels(0,0,w,h,gl.RGBA,i?gl.UNSIGNED_BYTE:gl.FLOAT,into[i])
      }
      gl.readBuffer(all[0])
      pack(into[4])
      healthy()
    }
    tracking=true
    draw()
    tracking=reference=false
    read(original)
    report.calls=count
    report.families=families
    const depthValues=new Float32Array(original[4].buffer)
    let covered=0
    for(let i=0;i<depthValues.length;i++){
      const z=depthValues[i]
      check(z>=0&&z<=1,'Invalid scene depth')
      if(z<1)covered++
    }
    report.covered=covered
    report.lequal=signature.filter(row=>row[2]===gl.LEQUAL&&row[3]).length
    check(covered&&report.lequal&&count&&families.TILED,'Missing ground, depth or LEQUAL evidence')
    if(site==='city')check(families.CITY_OPAQUE||families.WALL_PANES||families.CITY_SHAPES,'No city draws')
    function sample(arm,warm=false){
      // Preceding pass proved it leaves exactly the original depth, including
      // holes from discarded fragments. Only the depth clear changes here.
      clear(arm==='primed')
      healthy()
      count=0
      tracking=true
      const start=performance.now()
      draw()
      const sent=performance.now()
      tracking=false
      gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,endPixel)
      const end=performance.now()
      healthy()
      read(next)
      const differing=compareSurfaces(original,next)
      report.samples.push({arm,warm,calls:count,elapsedMs:end-start,submitMs:sent-start,differing,mismatch})
      check(count===signature.length&&mismatch===-1,'Draw stream changed at '+mismatch+' ('+count+'/'+signature.length+')')
      check(!differing.some(Boolean),'Attachment mismatch '+differing.join(','))
    }
    sample('clear',true)
    sample('primed',true)
    for(let i=0;i<rounds;i++){
      for(const arm of ['clear','primed','primed','clear'])sample(arm)
    }
    report.exact=true
  }
}
