// profile.mjs BUILD city OUT --plain --arcades [--lowStreet]
// Diagnostic only. The extra ID draw and synchronous read invalidate timings.
export function recordArcades() {
  const out = window.__arcades = {frames:[], errors:[], surveys:[], limits:
    'Only submitted arcades within 760m are replayed. Desired form uses the current eye without the 6m survey leash. Depth support is a geometric match, not unique pixel ownership. Runs are [y, x0, x1 exclusive, id] in top-left internal pixels. A depth difference up to 2 float32 steps is counted separately from exact equality.'}
  const fail = e => { if (out.errors.length < 8) out.errors.push(String(e)) }
  const pattern = /^Urban • arcade ([0-3])(?:\/([12]))?(?: • (?:launch facilities|pavement))?$/
  let context, installed, draws, previous, priorMode, wards, addresses, diagnostic
  const key = (x,y,z) => [Math.fround(x),Math.fround(y),Math.fround(z)].join(',')
  // Record actual main-camera index submissions. A prepared but unused mesh
  // in scene.meshes only counts as stock, never as a rendered placement.
  function install(scene) {
    const engine=scene.getEngine(), original=engine.drawElementsType
    let p=Object.getPrototypeOf(scene.meshes.find(m=>m.getClassName()==='Mesh')), active
    while(p && !Object.hasOwn(p,'_draw')) p=Object.getPrototypeOf(p)
    const send=p._draw
    p._draw=function(){
      const old=active
      active=this
      try{return send.apply(this,arguments)}finally{active=old}
    }
    engine.drawElementsType=function(mode,start,count,n){
      const result=original.apply(this,arguments)
      if (draws && active?.metadata?.streetInstances && engine.currentRenderPassId===context.camera.renderPassId &&
          active.getScene()===scene && scene.activeCamera===context.camera) {
        const matched=active.name.match(pattern)
        if(!matched && active.name.startsWith('Urban • arcade '))fail('Unknown arcade form '+active.name)
        if (matched) try {
          const mesh=active, rows=mesh._thinInstanceDataStorage.matrixData
          if(mode!==0 || start!==0 || count!==mesh.getTotalIndices() || n!==mesh.thinInstanceCount || !n ||
             rows.length<16*n || mesh.isVerticesDataPresent('motorPhase')) throw Error('Unexpected arcade draw '+mesh.name)
          draws.push({mesh,count,n,rows:rows.slice(0,16*n),type:+matched[1],lod:+(matched[2]||0),
            world:mesh.worldMatrixFromCache.clone(),vp:scene.getTransformMatrix().clone()})
        } catch(e) { fail(e) }
      }
      return result
    }
  }

  // Read the real resolved depth texture without writing to it. Replay only
  // nearby, rigid arcade positions into an independent RGBA8 ID attachment.
  // Reuse Babylon's actual buffers. Ignore edges with no matching depth.
  function depthReader(gl) {
    const program=gl.createProgram(), vao=gl.createVertexArray(), fbo=gl.createFramebuffer(), target=gl.createTexture()
    function shader(type,source) {
      const s=gl.createShader(type)
      gl.shaderSource(s,'#version 300 es\nprecision highp float; precision highp int;\n'+source)
      gl.compileShader(s)
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
      gl.attachShader(program,s)
      gl.deleteShader(s)
    }
    shader(gl.VERTEX_SHADER,`
      layout(location=0) in vec3 position;
      uniform mat4 world, local, vp;
      uniform float bend;
      void main(){
        vec4 p=(world*local)*vec4(position,1.);
        p.y-=dot(p.xz,p.xz)*bend;
        gl_Position=vp*p;
      }`)
    shader(gl.FRAGMENT_SHADER,`
      uniform highp sampler2D surface;
      uniform uint id;
      uniform vec2 clip;
      out vec4 color;
      void main(){
        float z=texelFetch(surface,ivec2(gl_FragCoord.xy),0).r;
        int delta=abs(floatBitsToInt(z)-floatBitsToInt(gl_FragCoord.z));
        if(z==1. || delta>2)discard;
        float metres=clip.x/(max(0.,1.-z)+z*clip.x/clip.y);
        uint d=uint(min(65535.,round(10.*metres)));
        color=vec4(float(id),float(delta),float(d&255u),float(d>>8))/255.;
      }`)
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
    const loc=name=>gl.getUniformLocation(program,name)
    const u=Object.fromEntries(['world','local','vp','bend','id','surface','clip'].map(k=>[k,loc(k)]))
    let width,height,bytes
    return function read({w,h,depth},list,camera) {
      const get=k=>gl.getParameter(k)
      const prior=[gl.CURRENT_PROGRAM,gl.VERTEX_ARRAY_BINDING,gl.ARRAY_BUFFER_BINDING,gl.READ_FRAMEBUFFER_BINDING,
        gl.DRAW_FRAMEBUFFER_BINDING,gl.VIEWPORT,gl.COLOR_WRITEMASK,gl.ACTIVE_TEXTURE,gl.PIXEL_PACK_BUFFER_BINDING,
        gl.PIXEL_UNPACK_BUFFER_BINDING].map(get)
      const caps=[gl.BLEND,gl.DEPTH_TEST,gl.STENCIL_TEST,gl.CULL_FACE,gl.DITHER,gl.SCISSOR_TEST,
        gl.POLYGON_OFFSET_FILL,gl.RASTERIZER_DISCARD].filter(k=>gl.isEnabled(k))
      gl.activeTexture(gl.TEXTURE0)
      const texture=get(gl.TEXTURE_BINDING_2D),sampler=get(gl.SAMPLER_BINDING)
      try {
        for(const k of caps) gl.disable(k)
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
        gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,null)
        gl.bindSampler(0,null)
        gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
        if(width!==w || height!==h){
          gl.bindTexture(gl.TEXTURE_2D,target)
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
          gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target,0)
          if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Arcade ID framebuffer')
          width=w; height=h; bytes=new Uint8Array(w*h*4)
        }
        gl.bindTexture(gl.TEXTURE_2D,depth._hardwareTexture.underlyingResource)
        gl.viewport(0,0,w,h)
        gl.colorMask(true,true,true,true)
        gl.clearBufferfv(gl.COLOR,0,[0,0,0,0])
        gl.useProgram(program)
        gl.bindVertexArray(vao)
        gl.enableVertexAttribArray(0)
        gl.uniform1i(u.surface,0)
        gl.uniform1f(u.bend,Number((.5/context.radius).toExponential(6)))
        gl.uniform2f(u.clip,camera.minZ,camera.maxZ)
        for(const {draw,part} of list){
          const vertex=draw.mesh.getVertexBuffer('position'), indices=draw.mesh.geometry.getIndexBuffer()
          gl.bindBuffer(gl.ARRAY_BUFFER,vertex.getBuffer().underlyingResource)
          gl.vertexAttribPointer(0,3,vertex.type,vertex.normalized,vertex.byteStride,vertex.byteOffset)
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices.underlyingResource)
          gl.uniformMatrix4fv(u.world,false,draw.world.m)
          gl.uniformMatrix4fv(u.local,false,part.matrix)
          gl.uniformMatrix4fv(u.vp,false,draw.vp.m)
          gl.uniform1ui(u.id,part.id)
          gl.drawElements(gl.TRIANGLES,draw.count,indices.is32Bits?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,0)
        }
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
        return bytes
      } finally {
        gl.bindSampler(0,sampler)
        gl.bindTexture(gl.TEXTURE_2D,texture)
        gl.activeTexture(prior[7])
        gl.useProgram(prior[0])
        gl.bindVertexArray(prior[1])
        gl.bindBuffer(gl.ARRAY_BUFFER,prior[2])
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER,prior[3])
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,prior[4])
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER,prior[8])
        gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,prior[9])
        gl.viewport(...prior[5])
        gl.colorMask(...prior[6])
        for(const k of caps) gl.enable(k)
      }
    }
  }

  function observe(f,log,row) {
    const city=context.sounding?.site?.capital
    if(!city?.wards?.length) throw Error('Missing city survey')
    if(wards!==city.wards || priorMode!==log.mode){
      priorMode=log.mode
      wards=city.wards
      previous=new Map()
      addresses=new Map()
      for(const [i,[x,z,,,y]] of wards.entries()){
        const k=key(x,y,z)
        addresses.set(k,addresses.has(k)?-1:i)
      }
      out.surveys.push({mode:log.mode,chart:row.chart,survey:row.survey,count:wards.length})
    }
    const eye=f.camera.globalPosition, current=new Map(), list=[]
    const parts=[], stock=f.scene.meshes.filter(m=>pattern.test(m.name)).map(m=>m.name)
    const frame={mode:log.mode,index:row.index,phase:row.phase,chart:row.chart,survey:row.survey,
      render:row.render,output:row.output,observer:row.observer,stock,parts,shifts:[],runs:[],samples:[],
      submitted:0,byLod:[0,0,0],nearLod:[0,0,0]}
    for(const draw of draws) {
      const {mesh,rows,world,type,lod,n}=draw
      const inv=world.clone().invert().m
      frame.world??=Array.from(world.m)
      frame.vp??=Array.from(draw.vp.m)
      if(frame.world.some((v,k)=>v!==world.m[k])||frame.vp.some((v,k)=>v!==draw.vp.m[k]))
        throw Error('Unexpected second chart or lens')
      const at=i=>eye.x*inv[i]+eye.y*inv[i+4]+eye.z*inv[i+8]+inv[i+12]
      const ex=at(0),ey=at(1),ez=at(2)
      frame.submitted+=n
      frame.byLod[lod]+=n
      for(let j=0;j<n*16;j+=16) {
        const i=addresses.get(key(rows[j+12],rows[j+13],rows[j+14]))
        if(!(i>=0)) throw Error('Unmatched ward for '+mesh.name)
        const ward=wards[i], [x,z,u,v,y,d,c,s,,,use]=ward
        if(type!==(use===12?1:use-4) || rows[j]!==Math.fround(c*(u/168)) ||
           rows[j+10]!==Math.fround(c*(v/102)))throw Error('Wrong matrix for ward '+i)
        const dx=ex-x,dz=ez-z
        const distance=Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-u),
          Math.max(0,Math.abs(dx*s+dz*c)-v),Math.max(0,ey-y,y-d-ey))
        if(distance>760)continue
        if(current.has(i))throw Error('Duplicate near arcade '+i)
        frame.nearLod[lod]++
        const part={id:parts.length+1,i,ward,matrix:Array.from(rows.subarray(j,j+16)),mesh:mesh.name,
          indices:draw.count,lod,desired:distance<135?2:distance<721?1:0,distance,
          exact:0,adjacent:0,corridor:0}
        if(part.id>255)throw Error('ID range exceeded')
        parts.push(part)
        current.set(i,part)
        list.push({draw,part})
        const old=previous.get(i)
        if(old && old.lod!==lod)frame.shifts.push({i,from:old.lod,to:lod,distance})
      }
    }
    previous=current
    const step=Math.max(1,Math.floor(log.steps/8))
    if(parts.length && (log.steps<=24 || !log.timed && log.shots.at(-1)?.index===row.index || row.index%step===0)) {
      const gl=f.scene.getEngine()._gl
      if(!diagnostic)diagnostic=depthReader(gl)
      const {w,h}=f.lumen.targets
      const pixels=diagnostic(f.lumen.targets,list,f.camera)
      frame.depth=true
      for(let y=0;y<h;y++) {
        let id=0,from=0
        for(let x=0;x<=w;x++){
          const k=4*(x+(h-y-1)*w), value=x===w?0:pixels[k]
          if(value!==id){
            if(id)frame.runs.push([y,from,x,id])
            id=value; from=x
          }
          if(!id)continue
          const part=parts[id-1]
          if(pixels[k+1])part.adjacent++
          else part.exact++
          if(x*480/w>=140 && x*480/w<221 && y*270/h>=145)part.corridor++
        }
      }
      for(const [a,b] of [[190,205],[185,215],[181,234],[170,250],[205,165]]){
        const x=Math.floor(a*w/480), y=Math.floor(b*h/270), k=4*(x+(h-y-1)*w)
        frame.samples.push({x,y,id:pixels[k],ulp:pixels[k+1],metres:pixels[k]?(pixels[k+2]+256*pixels[k+3])/10:null})
      }
    }
    out.frames.push(frame)
  }
  let before=window.__beforeFlightFrame, after=window.__afterFlightFrame
  function start(sample,ctx){
    const result=before?.(sample,ctx)
    context=ctx
    draws=null
    if(window.__routeLog?.ready && !window.__routeLog.done && ctx.camera){
      if(!installed)try{ install(ctx.camera.getScene()); installed=true }catch(e){fail(e)}
      draws=[]
    }
    return result
  }
  function end(f) {
    const log=window.__routeLog, n=log?.frames.length
    const result=after?.(f)
    if(draws && log.frames.length===n+1)try{observe(f,log,log.frames[n])}catch(e){fail(e)}
    draws=null
    return result
  }
  Object.defineProperty(window,'__beforeFlightFrame',{configurable:true,get:()=>start,set:fn=>{before=fn}})
  Object.defineProperty(window,'__afterFlightFrame',{configurable:true,get:()=>end,set:fn=>{after=fn}})
}

export function summarizeArcades(data){
  const result={frames:data.frames.length,sampled:0,exact:0,adjacent:0,shifts:0,
    submitted:0,near:0,byLod:[0,0,0],nearLod:[0,0,0],byForm:{},errors:data.errors}
  for(const frame of data.frames){
    result.sampled+=Number(!!frame.depth)
    result.shifts+=frame.shifts.length
    result.submitted+=frame.submitted
    result.near+=frame.parts.length
    if(!frame.byLod)result.byLod=null
    else if(result.byLod)for(const k of [0,1,2])result.byLod[k]+=frame.byLod[k]
    for(const p of frame.parts){
      result.nearLod[p.lod]++
      const r=result.byForm[p.desired+'→'+p.lod]??={draws:0,visible:0,corridor:0}
      r.draws++
      r.visible+=p.exact+p.adjacent
      r.corridor+=p.corridor
      result.exact+=p.exact
      result.adjacent+=p.adjacent
    }
  }
  return result
}
