// Two shadow render graphs consume the very same live draw inputs. One is
// the mandatory same-size control. Nothing below measures performance.
export function stageDifference(a,b,w,h,meta,byte=false){
  if(!a||a.length!==4*w*h||a.length!==b.length||a.constructor!==b.constructor||meta.length!==a.length)
    throw Error('Different paired image sizes')
  const kind=['skyOrForward','solid','glass','vegetation','lit','water','foam','other']
  const scale=byte?255:1,classes={},tw=Math.ceil(w/16),cells=new Float64Array(tw*Math.ceil(h/16))
  let changed=0,alpha=0,peak=0,sum=0
  for(let j=0;j<a.length;j+=4){
    const i=j>>2,code=meta[j+3],label=(code>>3)===1?'ship':kind[code&7]
    const row=classes[label]??={pixels:0,changed:0,mae:0,peak:0}
    row.pixels++
    if(!Object.is(a[j+3],b[j+3]))alpha++
    const d=(Math.abs(a[j]-b[j])+Math.abs(a[j+1]-b[j+1])+Math.abs(a[j+2]-b[j+2]))/(3*scale)
    if(!Number.isFinite(d+a[j+3]+b[j+3]))throw Error('Non-finite paired image')
    if(d===0)continue
    row.changed++
    row.mae+=d
    row.peak=Math.max(d,row.peak)
    changed++
    sum+=d
    peak=Math.max(peak,d)
    cells[Math.floor(i/(w*16))*tw+((i%w)>>4)]+=d
  }
  for(const c of Object.values(classes))c.mae/=c.pixels
  let hot={mae:0}
  for(let j=0;j<cells.length;j++){
    const x=j%tw*16,y=Math.floor(j/tw)*16,mae=cells[j]/(Math.min(w-x,16)*Math.min(h-y,16))
    if(mae>hot.mae)hot={x,y,mae}
  }
  return {changed,alpha,mae:sum/(w*h),peak,hot,classes}
}

export function identical(a,b,stage){
  if(a.byteLength!==b.byteLength||a.constructor!==b.constructor)throw Error('Changed control format '+stage)
  const words=v=>new Uint32Array(v.buffer,v.byteOffset,v.byteLength/4)
  const x=words(a),y=words(b)
  for(let i=0;i<x.length;i++)if(x[i]!==y[i])throw Error('Control mismatch '+stage+' word '+i+' '+x[i]+' vs '+y[i])
}

export function installPair(options,transform,depthReader,identical,difference,experiment){
  const check=(ok,msg)=>{if(!ok)throw Error(msg)}
  const api=WebGL2RenderingContext.prototype,source=api.shaderSource,attach=api.attachShader
  const shaders=new WeakMap(),programs=new WeakMap()
  api.shaderSource=function(shader,text){
    const change=transform(text)
    experiment?.source(shader,text,change?.pass)
    if(change)shaders.set(shader,change.pass)
    return source.call(this,shader,change?.text??text)
  }
  api.attachShader=function(p,s){
    if(shaders.has(s))programs.set(p,shaders.get(s))
    experiment?.attach(p,s)
    return attach.call(this,p,s)
  }
  const {width:w,height:h,grid}=options
  let installed,after=window.__afterFlightFrame,payload
  const log=()=>window.__routeLog
  window.__takePair=index=>{
    check(payload?.row.index===index,'Missing paired picture '+index)
    const value=payload
    payload=undefined
    return value
  }
  Object.defineProperty(window,'__afterFlightFrame',{configurable:true,get:()=>leave,set:v=>after=v})
  function leave(f){
    if(!installed&&f.canvas.dataset.state==='ready'&&f.lumen){
      installed=true
      install(f)
    }
    return after?.(f)
  }

  function install({scene,lumen,canvas,camera}){
    const engine=scene.getEngine(),gl=engine._gl
    const D=gl.DRAW_FRAMEBUFFER,R=gl.READ_FRAMEBUFFER,T=gl.TEXTURE_2D,C=gl.COLOR_ATTACHMENT0
    const db=()=>gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING),rb=()=>gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
    const getTex=t=>t?._hardwareTexture?.underlyingResource
    const planes=new Map(),samplers=new Map(),controls=[2,grid]
    const litBuffers=[new Float32Array(4*w*h),new Float32Array(4*w*h)]
    const bytes=[new Uint8Array(4*w*h),new Uint8Array(4*w*h)]
    const meta=new Uint8Array(w*h*4)
    let targets,active,record,frame,stage,selection,copyDepth,sharedDepth,step=0,internal=false
    let inBlend=false,images
    const layers=[]
    const good=label=>{const err=gl.getError();check(!err&&!gl.isContextLost(),'WebGL '+label+' '+err)}
    function texture(width,height,depth,stock){
      const next=gl.createTexture()
      gl.bindTexture(T,next)
      gl.texStorage2D(T,1,depth?gl.DEPTH_COMPONENT32F:gl.RGBA16F,width,height)
      for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER,gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]){
        gl.bindTexture(T,stock)
        const v=gl.getTexParameter(T,k)
        gl.bindTexture(T,next)
        gl.texParameteri(T,k,v)
      }
      return next
    }
    function allocate(t){
      const saved=db(),bound=gl.getParameter(gl.TEXTURE_BINDING_2D)
      const rows=[
        [t.paths,'trace',3],[t.past[0],'gather',3],[t.past[1],'gather',3],
        [t.wave[0],'smooth',2],[t.wave[1],'smooth',2],
        [t.lit,'lit'],[t.hazy,'hazy'],...t.image.map(x=>[x,'resolve']),
        ...t.glow.map(x=>[x,'shrink']),...t.wide.map(x=>[x,'grow']),[t.meter,'meter'],
      ]
      for(const [target,name,n=1] of rows){
        check(target&&target.textures?.length===n&&!planes.has(target),'Unexpected target '+name)
        planes.set(target,{name,stock:target.textures.map(getTex),copies:[]})
      }
      for(const rate of controls){
        const layer={rate,depth:texture(w,h,true,getTex(t.depth)),textures:new Map()}
        layers.push(layer)
        for(const [target,{stock,copies}] of planes){
          const transport=stock.length>1
          const width=transport?Math.ceil(w/rate):target.width,height=transport?Math.ceil(h/rate):target.height
          const fb=gl.createFramebuffer()
          gl.bindFramebuffer(D,fb)
          stock.forEach((s,i)=>{
            check(s&&!layer.textures.has(s),'Missing or aliased source texture')
            const dst=texture(width,height,false,s)
            gl.framebufferTexture2D(D,C+i,T,dst,0)
            layer.textures.set(s,dst)
          })
          gl.drawBuffers(stock.map((s,i)=>C+i))
          check(gl.checkFramebufferStatus(D)===gl.FRAMEBUFFER_COMPLETE,'Incomplete paired target')
          copies.push({fb,width,height})
        }
      }
      gl.bindFramebuffer(D,saved)
      gl.bindTexture(T,bound)
      good('allocate')
    }
    function read(fbo,dst,location=C,width=w,height=h){
      const prev=rb()
      gl.bindFramebuffer(R,fbo)
      const before=gl.getParameter(gl.READ_BUFFER)
      if(fbo)gl.readBuffer(location)
      gl.readPixels(0,0,width,height,gl.RGBA,dst instanceof Float32Array?gl.FLOAT:gl.UNSIGNED_BYTE,dst)
      if(fbo)gl.readBuffer(before)
      gl.bindFramebuffer(R,prev)
      good('readback')
    }
    function pairDepth(on){
      const {copies}=planes.get(targets.lit)
      const live=db(),previous=rb()
      check(live&&gl.getFramebufferAttachmentParameter(D,gl.DEPTH_ATTACHMENT,
        gl.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME)===getTex(targets.depth)&&!gl.isEnabled(gl.SCISSOR_TEST),
        'Unexpected transparent depth state')
      internal=true
      try{
        gl.bindFramebuffer(R,live)
        if(!on&&record){
          sharedDepth??=depthReader(gl,w,h)
          sharedDepth(bytes[0])
        }
        for(const [i,{fb}] of copies.entries()){
          gl.bindFramebuffer(D,fb)
          if(on){
            gl.framebufferTexture2D(D,gl.DEPTH_ATTACHMENT,T,layers[i].depth,0)
            gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.DEPTH_BUFFER_BIT,gl.NEAREST)
          }else{
            if(record){
              copyDepth=layers[i].pack??=depthReader(gl,w,h)
              copyDepth(bytes[1])
              identical(...bytes,'depth '+i)
              frame.depthChecks++
            }
            gl.framebufferTexture2D(D,gl.DEPTH_ATTACHMENT,T,null,0)
          }
        }
      }finally{
        gl.bindFramebuffer(D,live)
        gl.bindFramebuffer(R,previous)
        internal=false
      }
      good('transparent depth')
      inBlend=on
    }
    // Enumerate actual sampler bindings, including Babylon's private slots.
    // Only the private colour/history textures differ between invocations.
    function inputs(p){
      if(!samplers.has(p)){
        const locations=[]
        for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
          const u=gl.getActiveUniform(p,i)
          if(u.type===gl.SAMPLER_2D){
            for(let j=0;j<u.size;j++)locations.push(gl.getUniformLocation(p,u.name.replace('[0]','['+j+']')))
          }
        }
        samplers.set(p,locations)
      }
      const bindings=new Map(),unit=gl.getParameter(gl.ACTIVE_TEXTURE)
      for(const loc of samplers.get(p)){
        const index=gl.getUniform(p,loc)
        gl.activeTexture(gl.TEXTURE0+index)
        const original=gl.getParameter(gl.TEXTURE_BINDING_2D)
        if(layers[0].textures.has(original))bindings.set(gl.TEXTURE0+index,original)
      }
      gl.activeTexture(unit)
      return bindings
    }
    function inspect(target,copies,key){
      read(target,litBuffers[0])
      read(copies[0].fb,litBuffers[1])
      identical(...litBuffers,key)
      read(copies[1].fb,litBuffers[1])
      frame[key]=difference(...litBuffers,w,h,meta)
      if(key==='resolve')check(frame[key].alpha===0,'Time history signed depth changed')
    }
    // Use the same default framebuffer for all film draws, then leave the
    // ordinary result on it for any final unpaired particles and overlays.
    function replay(fn,args,pass,film){
      const live=db(),prev=gl.getParameter(gl.ACTIVE_TEXTURE)
      const vp=gl.getParameter(gl.VIEWPORT),p=gl.getParameter(gl.CURRENT_PROGRAM)
      if(film)check(!live&&!gl.isEnabled(gl.BLEND)&&!gl.isEnabled(gl.DEPTH_TEST)&&!gl.isEnabled(gl.SCISSOR_TEST),
        'Unsupported film target')
      else check(live&&gl.getFramebufferAttachmentParameter(D,C,gl.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME)===
        pass.stock[0],'Unexpected destination for '+pass.name)
      if(!film&&pass.stock.length>1)check(!gl.isEnabled(gl.SCISSOR_TEST),'Partial light grid')
      const src=inputs(p)
      if(stage&&['trace','gather','smooth','shade','resolve','film','shrink','grow','meter'].includes(stage)){
        check(p===lumen.stages[stage].effect.getPipelineContext().program,'Wrong live stage '+stage)
        if(['trace','gather','smooth','shade'].includes(stage))check(programs.get(p)===stage,'Unpatched '+stage)
        const min={trace:2,gather:6,smooth:3,shade:3,resolve:2,film:3,shrink:1,grow:2,meter:1}[stage]
        check(src.size>=min,'Missing paired inputs for '+stage+' ('+src.size+')')
        frame.calls[stage]=(frame.calls[stage]??0)+1
      }else if(inBlend)frame.transparent++
      const bind=layer=>{
        for(const [unit,tex] of src){
          gl.activeTexture(unit)
          const input=layer===layers[1]&&experiment?experiment.remap(stage,tex,targets,frame):tex
          if(layer&&experiment)check(layer.textures.has(input),'Missing private input '+stage)
          gl.bindTexture(T,layer?layer.textures.get(input):tex)
        }
        gl.activeTexture(prev)
      }
      try{
        // Trial first, byte-identical control second, real draw last.
        for(const i of [1,0]){
          if(i===1&&experiment?.skip(stage,frame))continue
          if(!film){
            const {fb,width,height}=pass.copies[i]
            gl.bindFramebuffer(D,fb)
            if(pass.stock.length>1)gl.viewport(0,0,width,height)
          }
          bind(layers[i])
          if(i===1&&experiment)experiment.draw(gl,p,stage,frame,()=>fn.apply(gl,args))
          else fn.apply(gl,args)
          if(film&&record){
            read(null,bytes[i])
            if(i===1)images.trial=canvas.toDataURL('image/png').split(',')[1]
          }
        }
      }finally{
        gl.bindFramebuffer(D,live)
        gl.viewport(...vp)
        bind(null)
      }
      const value=fn.apply(gl,args)
      if(record){
        if(film){
          const base=new Uint8Array(bytes[0].length)
          read(null,base)
          identical(base,bytes[0],'film')
          frame.film=difference(base,bytes[1],w,h,meta,true)
          images.base=canvas.toDataURL('image/png').split(',')[1]
        }else{
          if(stage==='shade'||stage==='resolve')inspect(live,pass.copies,stage)
          experiment?.inspect?.({stage,gl,frame,live,pass,src,targets,planes,w,h,read,meta,
            identical,difference,litBuffers,draw:()=>fn.apply(gl,args)})
        }
      }
      if(film){
        good('film')
        if(record)payload={row:frame,images}
        active=false
      }
      return value
    }
    for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
      const fn=gl[name]
      gl[name]=function(...args){
        if(!active||internal)return fn.apply(this,args)
        const pass=planes.get(engine._currentRenderTarget),film=stage==='film'
        if(!pass&&!film)return fn.apply(this,args)
        return replay(fn,args,pass,film)
      }
    }
    const {light,bind,draw,depthTest}=lumen
    lumen.bind=function(name,...args){
      selection=name
      return bind.call(this,name,...args)
    }
    lumen.draw=function(...args){
      stage=selection
      selection=undefined
      try{return draw.apply(this,args)}
      finally{stage=undefined}
    }
    lumen.depthTest=function(on){
      if(active&&!on)pairDepth(false)
      const value=depthTest.call(this,on)
      if(active&&on)pairDepth(true)
      return value
    }
    lumen.light=function(...args){
      const r=log()
      if(r?.route&&!r.done&&this.drawing&&!this.lit&&scene.activeCamera===camera){
        check(!active&&!payload&&!inBlend,'Incomplete previous pair')
        const t=this.targets
        check(engine._currentRenderTarget===t.main&&t.w===w&&t.h===h&&t.width===w&&t.height===h&&
            !gl.getParameter(gl.SAMPLES)&&!gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING),'Unexpected primary surface')
        if(!targets){
          targets=t
          allocate(t)
          // One common reset before the stationary warm-up. Neither arm
          // can borrow a sample from the pre-experiment history.
          this.freshPaths=this.reset=true
        }
        check(targets===t,'Resized paired frame')
        record=!!r.startup.warm
        frame={index:r.frames.length,count:this.count,warm:step++,transparent:0,depthChecks:0,calls:{}}
        if(record){
          images={}
          read(db(),meta,C+3)
        }
        active=true
      }
      return light.apply(this,args)
    }
  }
}
