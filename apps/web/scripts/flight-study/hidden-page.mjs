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

// Use the camera in the same translated chart as the world tile bounds. The
// Babylon box alone uses the maximum curvature drop over the whole planet.
export function tileNear(eye,bounds){
  const {minimumWorld:a,maximumWorld:b}=bounds.boundingBox
  const low=bounds.terrainFloor
  if(!(a.x<=b.x&&low<=b.y&&a.z<=b.z))throw Error('Missing or inverted GroundBounds')
  const near=Math.hypot(Math.max(a.x-eye.x,eye.x-b.x,0),
    Math.max(low-eye.y,eye.y-b.y,0),Math.max(a.z-eye.z,eye.z-b.z,0))
  if(!Number.isFinite(near))throw Error('Invalid tile distance')
  return near
}

// Stock already groups plants ahead of expensive terrain. Reverse that one
// decision as a separate treatment to test rejection by hills. Preserve the
// relative order of all remaining draws, including contact versus tiles.
export function orderPlan(order,stock){
  if(!['tiles','canopy','foliage','mixed'].includes(order))throw Error('Unknown order')
  const tiles=stock.filter(p=>p.kind==='tile')
  if(!tiles.length||tiles.some(p=>!Number.isFinite(p.near)))throw Error('Missing tile ranges')
  let ranked=stock
  if(order==='tiles'||order==='mixed'){
    // Stable ties fall back to *observed* stock order, including painter keys.
    tiles.sort((a,b)=>a.near-b.near)
    let index=0
    ranked=stock.map(p=>p.kind==='tile'?tiles[index++]:p)
  }
  if(order!=='tiles'){
    const plant=p=>p.kind==='canopy'||(order!=='canopy'&&p.kind==='foliage')
    const plants=ranked.filter(plant)
    if(!plants.length)throw Error('No eligible vegetation')
    ranked=ranked.filter(p=>!plant(p))
    const last=ranked.findLastIndex(p=>p.kind==='tile'||p.kind==='contact')
    ranked.splice(last+1,0,...plants)
  }
  return ranked.map(p=>p.id)
}

// At the selected pose only, run the main camera's real rendering group.
// Neither material uploads nor any other mutated state escape this page.
// Nothing follows the experiment except the fixture's route telemetry.
export function hiddenPage({at,rounds,site,order,liveWalls},depthReader,compareSurfaces,orderPlan,tileNear){
  const report=window.__hidden={at,rounds,samples:[],errors:[]}
  const check=(ok,s)=>{if(!ok)throw Error(s)}
  const stop={}
  let installed=false,cohort
  // The normal group can finish linking or binding a wall that was not
  // ready for the real depth pass. Observe eligibility before that draw,
  // without asking Babylon to bind anything or changing its decision.
  function observeWalls(scene,lumen,engine,gl){
    const helper=lumen.wallDepth,seed=helper?.seed,eligible=helper?.eligible
    check(typeof seed==='function'&&typeof eligible==='function','Missing production wall helper')
    const source=new Map(),selected=new Set(),actual=new Map(),calls=[]
    const shape=p=>{
      const mesh=p.getMesh(),thin=mesh._thinInstanceDataStorage,count=mesh.thinInstanceCount
      const matrices=thin?.matrixData
      if(!thin?.matrixBuffer||!mesh.geometry||!(count>0)||!(matrices?.length>=count*16))return
      const streams=['position','world0','world1','world2','world3'].map(name=>mesh.getVertexBuffer(name))
      if(streams.some(v=>!v))return
      return [mesh,mesh.geometry,mesh.geometry.getIndexBuffer(),...streams,
        thin.matrixBuffer,p.indexStart,p.indexCount,count,...mesh.getWorldMatrix().m,...scene.getTransformMatrix().m,
        ...matrices.subarray(0,count*16)]
    }
    const same=(a,b)=>a&&b&&a.length===b.length&&a.every((v,i)=>Object.is(v,b[i]))
    const stats=report.wallAdmission={initial:[],instances:0,rejected:[]}
    helper.seed=function(s,e,queue){
      if(window.__routeLog?.frames.length!==at||!lumen.drawing||engine._currentRenderTarget!==lumen.targets?.main)
        return seed.call(this,s,e,queue)
      // Observe just this seed. All subsequent samples call the original.
      helper.seed=seed
      const raw=gl.drawElementsInstanced
      gl.drawElementsInstanced=function(...args){
        calls.push(args)
        return raw.apply(this,args)
      }
      helper.eligible=function(part,coefficient){
        const ready=eligible.call(this,part,coefficient)
        if(part.getMesh().metadata?.streetWall){
          const id=source.size
          check(!source.has(part),'Duplicate wall part')
          source.set(part,{id,shape:shape(part)})
          if(ready){
            selected.add(part)
            stats.initial.push(id)
            stats.instances+=part.getMesh().thinInstanceCount
          }else{
            const w=part._getDrawWrapper?.()
            stats.rejected.push({id,mesh:part.getMesh().name,effect:!!part.effect,dirty:!!part.materialDefines?.isDirty,
              bound:!!w?._wasPreviouslyReady,instances:!!w?._wasPreviouslyUsingInstances,rebind:!!w?._forceRebindOnNextCall})
          }
        }
        return ready
      }
      try{return seed.call(this,s,e,queue)}
      finally{
        helper.eligible=eligible
        gl.drawElementsInstanced=raw
        let i=0
        for(const p of selected)actual.set(p,calls[i++])
      }
    }
    return {
      confirm(n){
        check(selected.size===n&&calls.length===n,'Unobserved release wall draw')
      },
      replay(queue,full,proof){
        const submitted=[],ready=new Set()
        helper.eligible=function(part,coefficient){
          if(!eligible.call(this,part,coefficient))return false
          check(source.has(part)&&!ready.has(part),'Changed wall part')
          ready.add(part)
          if(!selected.has(part)){
            proof.newlyReady.push(source.get(part).id)
            if(!full)return false
          }
          submitted.push(part)
          return true
        }
        try{seed.call(helper,scene,engine,queue)}
        finally{helper.eligible=eligible}
        for(const p of selected)if(!ready.has(p))proof.missing.push(source.get(p).id)
        return submitted
      },
      verify(submitted,glCalls,proof,full){
        proof.newlyReady.sort((a,b)=>a-b)
        proof.submitted=submitted.map(p=>source.get(p).id).sort((a,b)=>a-b)
        check(!proof.missing.length&&glCalls.length===submitted.length&&
          submitted.length===selected.size+(full?proof.newlyReady.length:0),'Different live seed count')
        for(const [i,p] of submitted.entries()){
          const args=glCalls[i]
          check(same(source.get(p).shape,shape(p)),'Wall geometry, transform or active instance stream changed')
          check((!selected.has(p)||same(actual.get(p),args))&&args[1]===p.indexCount&&
            args[4]===p.getMesh().thinInstanceCount,'Changed submitted wall geometry')
        }
      }
    }
  }
  const after=window.__afterFlightFrame
  window.__afterFlightFrame=f=>{
    after(f)
    if(installed||f.canvas.dataset.state!=='ready')return
    installed=true
    const {scene,lumen,camera}=f,engine=scene.getEngine(),gl=engine._gl
    const group=scene.renderingManager.getRenderingGroup(0)
    check(group&&typeof group.render==='function','Missing default rendering group')
    const render=group.render,frame=scene.render
    if(liveWalls)cohort=observeWalls(scene,lumen,engine,gl)
    let wallStart=0,contactStart=0
    scene.render=function(...args){
      if(report.done)return
      wallStart=lumen.wallDepth?.draws??0
      contactStart=lumen.contactDepth?.draws??0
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
        // Count the unaltered release path, before any replay, readback,
        // shader substitution or mask change in this terminal group.
        const walls=(lumen.wallDepth?.draws??0)-wallStart,contact=(lumen.contactDepth?.draws??0)-contactStart
        report.productionSeeds={walls,contact}
        check(!(walls&&contact),'Overlapping depth seeds')
        if(liveWalls){
          report.liveWalls=true
          check(site==='city'&&!order&&!window.__terrainDepth&&!window.__cityMaterialStudy,'Combined wall depth study')
          check(walls>0&&!contact,'No live wall draws in the release frame')
          cohort.confirm(walls)
        }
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
    let stream=signature,owner=-1,cursor=0,resetOrder
    if(order){
      check(typeof window.__terrainDepth!=='function','Cannot combine order and prepass')
      report.order=order
      const queues=[group._opaqueSubMeshes,group._alphaTestSubMeshes]
      const input=queues.map(q=>q.data.slice(0,q.length)),parts=input.flat()
      const opaque=input[0].length,stockCompare=group._opaqueSortCompareFn
      check(typeof stockCompare==='function'&&new Set(parts).size===parts.length,'Ambiguous queue')
      const sequence=[],rows=parts.map(()=>[])
      let expected
      // GL arguments alone cannot distinguish equal-sized tile draws. Attach
      // each draw to its actual Babylon submesh, even for multi-draw parts.
      parts.forEach((part,id)=>{
        const render=part.render
        part.render=function(...args){
          if(!tracking)return render.apply(this,args)
          if(reference)sequence.push(id)
          else if(expected[cursor]!==id&&mismatch<0)mismatch=count
          cursor++
          const previous=owner
          owner=id
          try{return render.apply(this,args)}finally{owner=previous}
        }
      })
      resetOrder=()=>{
        check(sequence.length===parts.length&&new Set(sequence).size===parts.length&&
          sequence.every((id,j)=>(id<opaque)===(j<opaque)),'Unexpected stock queue visits')
        for(const row of signature)rows[row.at(-1)].push(row)
        const eye=scene.activeCamera.globalPosition
        const stock=sequence.map(id=>{
          const mesh=parts[id].getMesh(),name=mesh.name,calls=rows[id].length
          const entry={id,name,calls,kind:'fixed'}
          if(id>=opaque||!calls||rows[id].some(r=>r[2]!==gl.LEQUAL||!r[3]||!r[4]||!r[5]))return entry
          if(/^Ground -?\d+:-?\d+:-?\d+$/.test(name)){
            entry.kind='tile'
            entry.near=tileNear(eye,mesh.getBoundingInfo())
          }else if(name==='Contact surface')entry.kind='contact'
          else if(name==='Canopy')entry.kind='canopy'
          else if(/^(Understory|Branch layers|Woods|Grown (trees|plants)|Spruce|Fir|Larch|Aspen|Juniper|Sagebrush|Lawn|Fallen wood|Dead wood|Distant dead wood|Meadow|Sward|Close tussocks|Grass blades|Wildflower colonies|Sedge and sage)\b/.test(name))entry.kind='foliage'
          return entry
        })
        report.ordering={stock,eye:[eye.x,eye.y,eye.z]}
        const trial=orderPlan(order,stock)
        const movedDraws=stock.reduce((n,p,i)=>n+(trial[i]===p.id?0:p.calls),0)
        Object.assign(report.ordering,{trial,movedDraws})
        check(movedDraws>0,'Order treatment did not move any draws')
        const ranks=new Map(trial.map((id,i)=>[parts[id],i]))
        const orderedCompare=(a,b)=>ranks.get(a)-ranks.get(b)
        const ordered=trial.flatMap(id=>rows[id])
        check(sequence.flatMap(id=>rows[id]).every((r,i)=>r===signature[i]),'Nested draws')
        return arm=>{
          // Babylon sorts queue.data in place when length equals capacity.
          // Restore the same unsorted input on both arms, including ties.
          queues.forEach((q,i)=>{
            const before=input[i],actual=new Set(q.data.slice(0,q.length))
            check(q.length===before.length&&before.every(p=>actual.has(p)),'Queue changed')
            for(let j=0;j<before.length;j++)q.data[j]=before[j]
          })
          group._opaqueSortCompareFn=arm==='ordered'?orderedCompare:stockCompare
          expected=arm==='ordered'?trial:sequence
          stream=arm==='ordered'?ordered:signature
          cursor=0
        }
      }
    }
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
    let seedCalls,masked=false
    if(liveWalls)tap('colorMask',(...values)=>masked=values.every(v=>!v))
    for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
      tap(name,(...args)=>{
        if(seedCalls){
          check(name==='drawElementsInstanced'&&args[0]===gl.TRIANGLES&&args[1]>0&&args[4]>0&&
            depth===gl.LEQUAL&&test&&write&&masked&&!engine.getColorWrite()&&!lumen.wide,'Invalid live seed draw')
          seedCalls.push(args)
        }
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
        if(order){
          check(owner>=0,'Draw outside submesh')
          row.push(owner)
        }
        if(reference){
          signature.push(row)
          families[label]=(families[label]||0)+1
        }else{
          const expected=stream[count]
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
    const prepass=typeof window.__terrainDepth==='function'
      ?window.__terrainDepth({scene,lumen,group,engine,gl,report,draw}):null
    if(typeof window.__terrainDepth==='function')check(!order&&typeof prepass==='function','Invalid or combined prepass')
    report.calls=count
    report.families=families
    const depthValues=new Float32Array(original[4].buffer)
    let covered=0,nearest=1,farthest=0,materials=0
    for(let i=0;i<depthValues.length;i++){
      const z=depthValues[i]
      check(z>=0&&z<=1,'Invalid scene depth')
      if(z<1){
        covered++
        nearest=Math.min(nearest,z)
        farthest=Math.max(farthest,z)
        if(original[3][4*i+3])materials++
      }
    }
    report.covered=covered
    report.depth={nearest,farthest,materials}
    report.lequal=signature.filter(row=>row[2]===gl.LEQUAL&&row[3]).length
    check(nearest<farthest&&materials,'Empty or constant depth/material proof')
    check(covered&&report.lequal&&count&&families.TILED,'Missing ground, depth or LEQUAL evidence')
    if(site==='city')check(families.CITY_OPAQUE||families.WALL_PANES||families.CITY_SHAPES,'No city draws')
    // The real group may sort its queue in place. Compare the multiset of
    // seed draws with the original wall arguments, without requiring order.
    const walls=liveWalls?signature.filter(row=>row[0]==='drawElementsInstanced'&&
      row[2]===gl.LEQUAL&&row[3]&&row[4]&&row[5]&&
      Array.from(ids.values())[row[1]].label==='WALL_PANES').map(row=>row.slice(6).join()):[]
    if(typeof window.__cityMaterialStudy==='function'){
      check(!order&&!prepass&&site==='city'&&families.WALL_PANES,'Missing or combined wall study')
      const capture=()=>{
        clear(false)
        healthy()
        count=0
        const start=performance.now()
        tracking=true
        draw()
        tracking=false
        const sent=performance.now()
        gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,endPixel)
        const end=performance.now()
        healthy()
        check(count===signature.length&&mismatch===-1,'Changed wall study draw stream at '+mismatch)
        read(next)
        return {elapsedMs:end-start,submitMs:sent-start,calls:count}
      }
      return window.__cityMaterialStudy({gl,group,report,rounds,original,next,capture,compare:compareSurfaces})
    }
    const prepare=resetOrder?.(),trial=order?'ordered':'primed'
    function sample(arm,warm=false,full=false){
      // Only the depth oracle may reuse the previous, verified depth.
      clear(!prepass&&!liveWalls&&arm==='primed')
      prepare?.(arm)
      healthy()
      count=0
      const paid=liveWalls&&arm==='primed'
      const calls=paid?[]:undefined,prior=liveWalls&&lumen.wallDepth.draws,contact=liveWalls&&lumen.contactDepth.draws
      const proof=paid?{newlyReady:[],missing:[]}:undefined
      let submitted
      if(paid)report.checking=proof
      const start=performance.now()
      if(prepass&&arm==='primed')prepass()
      if(paid){
        seedCalls=calls
        submitted=cohort.replay(group._opaqueSubMeshes,full,proof)
        seedCalls=undefined
        check(!masked&&engine.getColorWrite(),'Seed left color writes off')
      }
      tracking=true
      draw()
      const sent=performance.now()
      tracking=false
      gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,endPixel)
      const end=performance.now()
      healthy()
      read(next)
      if(liveWalls){
        check(lumen.contactDepth.draws===contact&&lumen.wallDepth.draws-prior===(calls?.length??0),'Changed helper counts')
        if(paid)cohort.verify(submitted,calls,proof,full)
        const stock=walls.slice()
        for(const args of calls??[]){
          const index=stock.indexOf(args.join())
          check(index>=0,'Live seed outside ordinary wall geometry')
          stock.splice(index,1)
        }
      }
      const differing=compareSurfaces(original,next)
      const result={arm,warm,calls:count,parts:order?cursor:undefined,elapsedMs:end-start,submitMs:sent-start,differing,mismatch,
        wallSeeds:liveWalls?calls?.length??0:undefined,proof}
      if(full)report.wallAdmission.full=result
      else report.samples.push(result)
      delete report.checking
      if(order)check(cursor===report.ordering.stock.length,'Submesh invocation count changed')
      check(count===signature.length&&mismatch===-1,'Draw stream changed at '+mismatch+' ('+count+'/'+signature.length+')')
      check(!differing.some(Boolean),'Attachment mismatch '+differing.join(','))
    }
    sample('clear',true)
    // Prove the now-ready full candidate too. Only the exact original
    // subset enters the measured bracket. Never force a failed guard true.
    if(liveWalls)sample('primed',true,true)
    sample(trial,true)
    for(let i=0;i<rounds;i++){
      for(const arm of ['clear',trial,trial,'clear'])sample(arm)
    }
    report.exact=true
  }
}
