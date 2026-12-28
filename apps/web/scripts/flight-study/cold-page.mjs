// Inject into a renderer fixture before navigation. Passive uses only launch.ts's
// own fences. Never call a last-issued command the culprit after an async loss.
export function coldPage({mode,from,to,post,threshold,keep,capacity},gpuCheckpoint,prune){
  let frame=1,turn=0,serial=0,op=0,retired=0,ready=0,covered=false,whole=false
  let gl,active=null,fbo=null,vao=null,scissor=false,rect=[],viewport=[],blend=false
  const log=window.__cold={status:'opening',origin:performance.timeOrigin,frames:[],programs:{},gates:[],slow:[],checkpoints:0,first:[],ring:[]}
  const clock=()=>Math.round(performance.now()*10)/10
  if(capacity)log.uploads=[]
  const send=(kind,item)=>window.__coldMark?.({kind,ms:clock(),frame,turn,op,retired,...item})
  const ids=new WeakMap(),programs=new WeakMap(),shaders=new WeakMap(),faces=new WeakMap(),fences=new WeakMap()
  const id=v=>{if(!v)return 0;if(!ids.has(v))ids.set(v,++serial);return ids.get(v)}
  const opened=new Set(),buffers=new Map(),textures=new Map(),masks=new WeakMap()
  const cubeStudy=mode==='cube-before'||mode==='cube-after'
  let batch={draws:[],links:0,compiles:0},part,owner,watching=false
  // Only in the two matched arms. Record Babylon material identities
  // separately from programs. One material may select multiple programs.
  function watch(scene){
    if(!scene||watching)return
    const mesh=scene.meshes.find(m=>m.getClassName()==='Mesh')
    if(!mesh)return
    const proto=Object.getPrototypeOf(mesh),draw=proto._draw
    if(typeof draw!=='function')return
    proto._draw=function(sub,...args){
      const previous=part,lastOwner=owner
      part=sub
      owner=this
      try{return draw.call(this,sub,...args)}
      finally{part=previous;owner=lastOwner}
    }
    watching=true
  }
  let unit=0,last=null,atStart=0,draws=0,bytes=0,checkpoint
  const end=(status,detail)=>{
    if(log.status!=='opening')return
    log.status=status
    window.__holdFlight=true
    log.end={ms:clock(),frame,turn,op,retired,last,detail,...(capacity?{epoch:Date.now()}:{})}
    send(status,{last,detail})
  }
  window.__beforeFlightFrame=()=>{turn++}
  window.__afterFlightFrame=f=>{
    if(log.status!=='opening')return
    const {canvas,planetScene:land,lumen}=f
    if(cubeStudy){
      if(!log.burst)watch(f.scene)
      if(log.burst?.frame===frame){
        log.burst.submitted=clock()
        send('burst',{count:batch.draws.length,compiles:batch.compiles,links:batch.links})
      }
      batch={draws:[],links:0,compiles:0}
    }
    covered||=!!land?.auditTiles?.covered
    whole||=!!land?.whole
    const item={frame,turn,ms:clock(),op,retired,draws,bytes,covered,whole,
      state:canvas.dataset.state,scene:canvas.dataset.scenery,shadows:canvas.dataset.shadows,
      size:[lumen?.targets?.w,lumen?.targets?.h],span:op-atStart}
    log.frames.push(item)
    send('frame',{item,last})
    frame++;draws=bytes=0;atStart=op
    if(canvas.dataset.state==='ready'&&++ready>=post){
      // The exposed frame is not covered by launch.ts. Require its fence
      // to retire before declaring success, then discard this page.
      window.__holdFlight=true
      const ticket=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
      if(!ticket)return end('failed','final fence')
      gl.flush()
      const poll=()=>{
        if(log.status!=='opening')return
        const code=gl.clientWaitSync(ticket,0,0)
        if(code===gl.TIMEOUT_EXPIRED)return setTimeout(poll,10)
        gl.deleteSync(ticket)
        if(code===gl.WAIT_FAILED||gl.isContextLost())return end('lost','final wait')
        end('ready','retired')
      }
      setTimeout(poll,10)
    }
  }
  const context=HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext=function(...args){
    const result=context.apply(this,args)
    if(gl||!result||args[0]!=='webgl2'||this.id!=='space')return result
    gl=result
    unit=gl.TEXTURE0
    this.addEventListener('webglcontextlost',e=>end('lost',e.statusMessage||'event'),true)
    const ext=gl.getExtension('WEBGL_debug_renderer_info')
    log.renderer=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
    send('context',{renderer:log.renderer,...(capacity?{origin:log.origin}:{})})
    if(mode!=='passive')checkpoint=gpuCheckpoint(gl)
    const wrap=(name,observe)=>{
      const original=gl[name]
      if(!original)return
      gl[name]=function(...a){
        const r=original.apply(this,a)
        if(log.status==='opening')observe(a,r)
        return r
      }
    }
    wrap('shaderSource',([shader,text])=>{
      const name=text.match(/#define SHADER_NAME\s+([^\n]+)/)?.[1]?.trim()
      const flags=[...text.matchAll(/^\s*#define\s+([A-Z_0-9]+)(?:[ \t]+(\d+))?[ \t]*$/gm)]
        .filter(x=>/^(TILED|CONTACT_GROUND|ALPINE_TILE|DUNE_TILE|NO_DESERT_TILE|CUT|GLOBE|WALL_\w+|CITY_\w+|PROFILE_PANES|PORT_\w+|LUMEN|SURVEY_AXIS|INSTANCES|THIN_INSTANCES)$/.test(x[1]))
        .map(x=>x[1]+(x[2]?'='+x[2]:''))
      shaders.set(shader,{name,length:text.length,flags})
    })
    if(prune){
      const sendSource=gl.shaderSource
      log.prune??={}
      gl.shaderSource=function(shader,text){
        // Feed the observer the source actually received by ANGLE.
        return sendSource.call(this,shader,prune(text,log.prune))
      }
    }
    wrap('createProgram',(_,p)=>{
      if(p)programs.set(p,log.programs[id(p)]={id:id(p),created:frame,shaders:[]})
    })
    wrap('attachShader',([p,s])=>programs.get(p)?.shaders.push(shaders.get(s)))
    wrap('useProgram',([p])=>active=p)
    wrap('bindVertexArray',([v])=>vao=v)
    wrap('bindFramebuffer',([target,t])=>{if(target!==gl.READ_FRAMEBUFFER)fbo=t})
    wrap('framebufferTexture2D',([target,slot,face,t])=>{
      if(!fbo||target===gl.READ_FRAMEBUFFER||slot!==gl.COLOR_ATTACHMENT0)return
      const side=face-gl.TEXTURE_CUBE_MAP_POSITIVE_X
      if(t&&side>=0&&side<6)faces.set(fbo,side)
      else faces.delete(fbo)
    })
    wrap('drawBuffers',([a])=>{if(fbo)masks.set(fbo,Array.from(a).filter(Boolean).length)})
    wrap('viewport',a=>viewport=a)
    wrap('scissor',a=>rect=a)
    for(const key of ['enable','disable'])wrap(key,([cap])=>{
      if(cap===gl.SCISSOR_TEST)scissor=key==='enable'
      if(cap===gl.BLEND)blend=key==='enable'
    })
    wrap('activeTexture',([v])=>unit=v)
    wrap('bindTexture',([target,t])=>textures.set(unit+'/'+target,id(t)))
    wrap('bindBuffer',([target,t])=>buffers.set(target,id(t)))
    wrap('fenceSync',(_,ticket)=>{
      if(!ticket)return
      const item={op,frame,turn,ms:clock()}
      log.gates.push(item)
      fences.set(ticket,item)
    })
    wrap('clientWaitSync',([ticket],code)=>{
      const item=fences.get(ticket)
      if(!item||code===gl.TIMEOUT_EXPIRED)return
      if(code===gl.ALREADY_SIGNALED||code===gl.CONDITION_SATISFIED){
        retired=Math.max(retired,item.op)
        item.completed=clock()
        item.waitMs=item.completed-item.ms
        send('retired',{item})
      }else if(code===gl.WAIT_FAILED)end(gl.isContextLost()?'lost':'failed','fence wait '+item.op)
    })
    function gate(stage,row){
      const since=clock()
      if(stage==='after'||cubeStudy)log.checkpoints++
      try{
        checkpoint()
      }catch(e){
        end(gl.isContextLost()?'lost':'failed',{stage,row,error:String(e)})
        return false
      }
      retired=op
      const ms=clock()-since
      if(ms>=30){
        const item={stage,row,ms}
        log.slow.push(item)
        send('stall',{item})
      }
      return true
    }
    function boundary(stage,row){
      const at=clock(),prior=op
      send('probe',{stage,row})
      const passed=gate(stage,row)
      const record={stage,through:prior,at,ms:clock()-at,passed}
      log.burst.checks.push(record)
      send('probe-result',record)
      return passed
    }
    const drawNames=['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements']
    const operations=drawNames.concat(['compileShader','linkProgram','bufferData','bufferSubData','copyBufferSubData',
      'texImage2D','texSubImage2D','texStorage2D','texImage3D','texSubImage3D','texStorage3D',
      'compressedTexImage2D','compressedTexSubImage2D','compressedTexImage3D','compressedTexSubImage3D',
      'copyTexImage2D','copyTexSubImage2D','copyTexSubImage3D','generateMipmap','blitFramebuffer',
      'renderbufferStorage','renderbufferStorageMultisample','clear','clearBufferfv','clearBufferiv','clearBufferuiv','clearBufferfi','readPixels'])
    for(const name of operations){
      const original=gl[name],draw=drawNames.includes(name),texture=/[tT]ex|generateMipmap/.test(name)
      if(!original)continue
      gl[name]=function(...a){
        if(log.status!=='opening')return original.apply(this,a)
        const row={op:op+1,frame,turn,ms:clock(),name}
        let candidate=false,trigger=false
        if(draw){
          draws++
          const side=faces.get(fbo)
          const count=a[name==='drawRangeElements'?3:name.startsWith('drawArrays')?2:1]
          const copies=name.endsWith('Instanced')?a.at(-1):1
          const outputs=masks.get(fbo)??1
          const target=!fbo?'screen':side!==undefined?'cube':outputs>=4?'mrt':'offscreen'
          const small=count<=3||scissor&&rect[2]*rect[3]<=1
          const key=[id(active),target,outputs,blend,small,name].join('/')
          Object.assign(row,{program:id(active),vao:id(vao),target,outputs,fbo:id(fbo),side,viewport,blend,count,copies,
            ...(scissor?{scissor:rect}:{}),first:!opened.has(key)})
          if(cubeStudy&&(!log.burst||frame===log.burst.frame)){
            const material=part?.getMaterial?.()??owner?.material
            if(material){
              row.material=material.uniqueId
              row.paint=material.name
            }
            if(!log.burst&&target==='cube'&&count>0&&copies>0&&
              programs.get(active)?.shaders.some(s=>s?.flags.includes('TILED'))){
              // Never hunt for a later, friendlier sample if the actual
              // first reflected terrain draw did not use this rehearsal.
              log.burst={frame,mode,trigger:row,checks:[],batch,watching}
              if(count!==3||copies!==1||!scissor||rect.join()!=='0,0,1,1'||!row.first){
                end('failed','First reflected tile was not a scissored rehearsal')
                return original.apply(this,a)
              }
              trigger=true
            }
            batch.draws.push(row)
          }
          if(row.first){
            opened.add(key)
            candidate=true
          }
        }else if(name==='linkProgram'){
          row.program=id(a[0])
          batch.links++
        }else if(name==='compileShader'){
          row.shader=shaders.get(a[0])
          batch.compiles++
        }
        else{
          row.args=a.map(v=>typeof v==='number'?v:v?.constructor?.name??null)
          const i=a.findIndex(v=>v!=null&&typeof v.byteLength==='number')
          let n=i>=0&&(texture||name.startsWith('buffer'))?a[i].byteLength:name==='bufferData'?a[1]:0
          if(name==='bufferData'||name==='bufferSubData')row.buffer=buffers.get(a[0])
          if((name==='bufferData'||name==='bufferSubData')&&i>=0){
            const b=a[i].BYTES_PER_ELEMENT||1
            const start=a[3]||0
            n=a[4]?a[4]*b:n-start*b
          }
          if(texture){
            const target=a[0]>=gl.TEXTURE_CUBE_MAP_POSITIVE_X&&a[0]<gl.TEXTURE_CUBE_MAP_POSITIVE_X+6?gl.TEXTURE_CUBE_MAP:a[0]
            row.texture=textures.get(unit+'/'+target)
            const image=a.find(v=>v?.width&&v?.height)
            if(image){row.image=[image.width,image.height];n=image.width*image.height*4}
          }
          if(n>0){row.bytes=n;bytes+=n}
          candidate=n>=threshold||name.startsWith('texStorage')||name==='generateMipmap'
        }
        const bounded=frame<=to&&(from==='covered'?covered:from==='whole'?whole:frame>=from)
        const probe=bounded&&(mode==='strict'||mode==='cold'&&candidate)
        if(probe&&(retired<op||!last||frame!==last.frame||turn!==last.turn)&&!gate('before',row))return original.apply(this,a)
        if(gl.isContextLost()){
          end('lost','context was already lost before '+name)
          return original.apply(this,a)
        }
        if(trigger){
          // Both arms drain earlier work. The sham spends its second drain
          // before the triangle. Only the treatment separates first use
          // of the cube layout from the city's first real material draws.
          if(!boundary('prior',row)||mode==='cube-before'&&!boundary('before',row))
            return original.apply(this,a)
          row.issued=clock()
        }
        if(probe){
          row.probed=true
          row.issued=clock()
          send('armed',{row})
        }
        op++
        log.ring[(op-1)%keep]=last=row
        if(row.first){
          log.first.push(row)
          send('first',{row,program:programs.get(active)})
        }
        if(name==='linkProgram')send('link',{row,program:programs.get(a[0])})
        if(capacity){
          // Keep major upload signatures even when the tail ring has rolled over.
          if(candidate&&!draw)log.uploads.push(row)
          row.entered=clock()
        }
        let result
        try{result=original.apply(this,a)}
        catch(e){end('failed',{name,error:String(e)});throw e}
        if(capacity)row.returned=clock()
        if(trigger&&mode==='cube-after')boundary('after',row)
        if(probe)gate('after',row)
        if(gl.isContextLost())end('lost','during '+name)
        return result
      }
    }
    return result
  }
}

// A sync object cannot be polled to completion during the same JS turn in
// WebGL. Only the deliberately intrusive arms synchronously drain with a
// private 1x1 integer nonce. Use untouched GL entry points to avoid recursion.
export function gpuCheckpoint(gl){
  const raw={}
  for(const key of ['bindFramebuffer','bindBuffer','enable','disable','clearBufferuiv','readPixels'])
    raw[key]=gl[key].bind(gl)
  const framebuffer=gl.createFramebuffer(),surface=gl.createRenderbuffer()
  const prior=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING),buffer=gl.getParameter(gl.RENDERBUFFER_BINDING)
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,framebuffer)
  gl.bindRenderbuffer(gl.RENDERBUFFER,surface)
  gl.renderbufferStorage(gl.RENDERBUFFER,gl.RGBA8UI,1,1)
  gl.framebufferRenderbuffer(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,surface)
  if(gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Cold proof target incomplete')
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,prior)
  gl.bindRenderbuffer(gl.RENDERBUFFER,buffer)
  const expected=new Uint32Array(4),actual=new Uint8Array(4)
  let counter=0
  return ()=>{
    const draw=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING),read=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
    const pack=gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING),clip=gl.isEnabled(gl.SCISSOR_TEST)
    const mask=gl.getParameter(gl.COLOR_WRITEMASK)
    const keys=[gl.PACK_ROW_LENGTH,gl.PACK_SKIP_PIXELS,gl.PACK_SKIP_ROWS,gl.PACK_ALIGNMENT]
    const values=keys.map(k=>gl.getParameter(k))
    if(gl.isContextLost())throw Error('Lost while draining previous commands')
    try{
      raw.bindFramebuffer(gl.FRAMEBUFFER,framebuffer)
      if(clip)raw.disable(gl.SCISSOR_TEST)
      if(pack)raw.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
      keys.forEach((k,i)=>gl.pixelStorei(k,i===3?1:0))
      gl.colorMask(true,true,true,true)
      const n=++counter
      expected.set([n&255,(n>>>8)&255,(n>>>16)&255,217])
      actual.fill(0)
      raw.clearBufferuiv(gl.COLOR,0,expected)
      gl.finish()
      raw.readPixels(0,0,1,1,gl.RGBA_INTEGER,gl.UNSIGNED_BYTE,actual)
      if(actual.some((v,i)=>v!==expected[i])||gl.isContextLost())throw Error('GPU nonce did not return')
    }finally{
      raw.bindFramebuffer(gl.DRAW_FRAMEBUFFER,draw)
      raw.bindFramebuffer(gl.READ_FRAMEBUFFER,read)
      if(clip)raw.enable(gl.SCISSOR_TEST)
      if(pack)raw.bindBuffer(gl.PIXEL_PACK_BUFFER,pack)
      keys.forEach((k,i)=>gl.pixelStorei(k,values[i]))
      if(mask)gl.colorMask(...mask)
    }
  }
}
