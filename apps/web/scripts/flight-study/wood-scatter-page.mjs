// Serialized into a disposable production-fixture tab. Use the same GL
// shadows on every arm. No GL getters while timing. Private draws go below
// the recordCuts hook so only the game's own submissions are matched.
export function recordScatter({arms,verify},woodStaging){
  const check=(value,why)=>{if(!value)throw Error('Atlas replay: '+why)}
  const names=['Woods • bodies','Woods • branches']
  let gl,engine,scene,trace,api,pass,turn,inside=false,first,last
  const queue=[[],[]],pitch=512,capacity=1024
  const words=new Uint32Array(pitch*capacity*4)
  const bytes=new Uint8Array(words.buffer)
  let end=0
  const row=()=>({writes:[0,0],bytes:[0,0],gap:0,flushes:0,uploads:0,subimages:0,
    staging:0,draws:0,copyMs:0,flushMs:0,consumers:[],checked:0})
  function active(i){
    const matches=scene.textures.filter(t=>t.name===names[i])
    check(matches.length===1,'bad chart count '+names[i])
    const t=matches[0].getInternalTexture()
    check(t?._hardwareTexture?.underlyingResource&&t.width>0&&t.height>0&&
      t.width<=65535&&t.height<=65535&&!t.invertY&&!t.isCube&&!t.generateMipMaps,'unexpected texture')
    return t
  }
  function install(context){
    gl=context
    check(new Uint8Array(Uint32Array.of(1).buffer)[0]===1,'requires little endian')
    function healthy(){
      const code=gl.getError()
      check(!gl.isContextLost()&&!code,'GL error '+code)
    }
    if(!verify&&arms.every(arm=>arm==='stock'||arm==='early')){
      api={healthy,attach(){}}
      return
    }
    const T=gl.TEXTURE_2D,D=gl.DRAW_FRAMEBUFFER,U=gl.PIXEL_UNPACK_BUFFER
    const get=p=>gl.getParameter(p)
    const flags=[gl.DITHER,gl.BLEND,gl.CULL_FACE,gl.DEPTH_TEST,gl.SCISSOR_TEST,
      gl.STENCIL_TEST,gl.RASTERIZER_DISCARD,gl.SAMPLE_COVERAGE,gl.SAMPLE_ALPHA_TO_COVERAGE]
    const stores=[gl.UNPACK_ALIGNMENT,gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,
      gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS]
    let unit=get(gl.ACTIVE_TEXTURE),dest=get(gl.DRAW_FRAMEBUFFER_BINDING),
      program=get(gl.CURRENT_PROGRAM),vao=get(gl.VERTEX_ARRAY_BINDING),pbo=get(gl.PIXEL_UNPACK_BUFFER_BINDING)
    const viewport=[...get(gl.VIEWPORT)],mask=[...get(gl.COLOR_WRITEMASK)]
    const enabled=new Set(flags.filter(f=>gl.isEnabled(f))),unpack=stores.map(get)
    const textures=Array(get(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS))
    for(let i=0;i<textures.length;i++){
      gl.activeTexture(gl.TEXTURE0+i)
      textures[i]=get(gl.TEXTURE_BINDING_2D)
    }
    gl.activeTexture(gl.TEXTURE0)
    let sampler=get(gl.SAMPLER_BINDING)
    gl.activeTexture(unit)
    // Bind through unwrapped methods during the intervention. Never borrow
    // Babylon's current texture, VAO or program cache to restore actual GL.
    const raw={}
    function shadow(name,note){
      const call=raw[name]=gl[name].bind(gl)
      gl[name]=function(...args){note(...args);return call(...args)}
    }
    shadow('activeTexture',v=>unit=v)
    shadow('bindTexture',(t,v)=>{if(t===T)textures[unit-gl.TEXTURE0]=v})
    shadow('deleteTexture',v=>{for(let i=0;i<textures.length;i++)if(textures[i]===v)textures[i]=null})
    shadow('bindSampler',(index,v)=>{if(!index)sampler=v})
    shadow('deleteSampler',v=>{if(v===sampler)sampler=null})
    shadow('bindBuffer',(t,v)=>{if(t===U)pbo=v})
    shadow('deleteBuffer',v=>{if(v===pbo)pbo=null})
    shadow('bindFramebuffer',(t,v)=>{if(t===D||t===gl.FRAMEBUFFER)dest=v})
    shadow('deleteFramebuffer',v=>{if(v===dest)dest=null})
    shadow('useProgram',v=>program=v)
    shadow('bindVertexArray',v=>vao=v)
    shadow('deleteVertexArray',v=>{if(v===vao)vao=null})
    shadow('viewport',(x,y,w,h)=>{viewport[0]=x;viewport[1]=y;viewport[2]=w;viewport[3]=h})
    shadow('colorMask',(a,b,c,d)=>{mask[0]=a;mask[1]=b;mask[2]=c;mask[3]=d})
    shadow('enable',v=>{if(flags.includes(v))enabled.add(v)})
    shadow('disable',v=>enabled.delete(v))
    shadow('pixelStorei',(k,v)=>{const i=stores.indexOf(k);if(i>=0)unpack[i]=v})
    const draw=gl.drawArraysInstanced.bind(gl)
    const buffer=gl.createBuffer(),stage=gl.createTexture(),empty=gl.createVertexArray()
    const scatter=arms.includes('scatter')
    const fb=[gl.createFramebuffer(),gl.createFramebuffer()]
    function link(i){
      const common=`#version 300 es
precision highp int;
precision highp float;
uniform highp usampler2D atlas;
uvec4 loadAt(uint p){return texelFetch(atlas,ivec2(int(p%512u),int(p/512u)),0);}
`
      const p=gl.createProgram()
      function add(type,body){
        const shader=gl.createShader(type)
        gl.shaderSource(shader,common+body);gl.compileShader(shader)
        check(gl.getShaderParameter(shader,gl.COMPILE_STATUS),gl.getShaderInfoLog(shader))
        gl.attachShader(p,shader);gl.deleteShader(shader)
      }
      add(gl.VERTEX_SHADER,`
uniform uint first;
uniform vec2 size;
flat out uvec4 rect;
void main(){
  rect=loadAt(first+uint(gl_InstanceID));
  uvec2 corner=uvec2(gl_VertexID&1,gl_VertexID>>1);
  uvec2 xy=uvec2(rect.x&65535u,rect.x>>16u)+corner*uvec2(rect.y&65535u,rect.y>>16u);
  gl_Position=vec4(vec2(xy)*2.0/size-1.0,0.,1.);
}`)
      add(gl.FRAGMENT_SHADER,`
flat in uvec4 rect;
out ${i?'uvec4':'vec4'} result;
void main(){
  uvec2 p=uvec2(gl_FragCoord.xy)-uvec2(rect.x&65535u,rect.x>>16u);
  uint at=p.y*(rect.y&65535u)+p.x;
  ${i?'result=loadAt(rect.z+at);':`
  uvec4 raw=loadAt(rect.z+at/8u);
  uint rg=raw[int(at/2u%4u)]>>(16u*(at%2u));
  result=vec4(vec2(rg&255u,(rg>>8u)&255u)/255.,0.,1.);`}
}`)
      gl.linkProgram(p)
      check(gl.getProgramParameter(p,gl.LINK_STATUS),gl.getProgramInfoLog(p))
      return {p,size:gl.getUniformLocation(p,'size'),first:gl.getUniformLocation(p,'first')}
    }
    const programs=scatter?[link(0),link(1)]:[]
    if(scatter){
      raw.activeTexture(gl.TEXTURE0)
      raw.bindTexture(T,stage)
      gl.texStorage2D(T,1,gl.RGBA32UI,pitch,capacity)
      gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
      gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
      raw.bindTexture(T,textures[0])
      raw.activeTexture(unit)
    }
    function attach(){
      if(!verify&&!scatter)return
      try{
        for(const [i,t] of pass.tex.entries()){
          raw.bindFramebuffer(D,fb[i])
          gl.framebufferTexture2D(D,gl.COLOR_ATTACHMENT0,T,t._hardwareTexture.underlyingResource,0)
          check(gl.checkFramebufferStatus(D)===gl.FRAMEBUFFER_COMPLETE,'incomplete '+names[i])
        }
      }finally{raw.bindFramebuffer(D,dest)}
    }
    function read(i){
      const {width:w,height:h}=pass.tex[i],read=gl.READ_FRAMEBUFFER,old=get(gl.READ_FRAMEBUFFER_BINDING)
      check(!get(gl.PIXEL_PACK_BUFFER_BINDING)&&!get(gl.PACK_SKIP_ROWS)&&!get(gl.PACK_SKIP_PIXELS)&&
        !get(gl.PACK_ROW_LENGTH)&&get(gl.PACK_ALIGNMENT)<=4,'unexpected pack state')
      const out=i?new Uint32Array(w*h*4):new Uint8Array(w*h*4)
      try{
        raw.bindFramebuffer(read,fb[i])
        gl.readPixels(0,0,w,h,i?gl.RGBA_INTEGER:gl.RGBA,i?gl.UNSIGNED_INT:gl.UNSIGNED_BYTE,out)
        healthy()
        return out
      }finally{raw.bindFramebuffer(read,old)}
    }
    function verifyState(){
      check(unit===get(gl.ACTIVE_TEXTURE)&&dest===get(gl.DRAW_FRAMEBUFFER_BINDING)&&program===get(gl.CURRENT_PROGRAM)&&
        vao===get(gl.VERTEX_ARRAY_BINDING)&&pbo===get(gl.PIXEL_UNPACK_BUFFER_BINDING)&&
        flags.every(f=>enabled.has(f)===gl.isEnabled(f))&&
        stores.every((v,i)=>Number(unpack[i])===Number(get(v)))&&
        viewport.every((v,i)=>v===get(gl.VIEWPORT)[i])&&mask.every((v,i)=>!!v===get(gl.COLOR_WRITEMASK)[i]),'GL state mismatch')
      raw.activeTexture(gl.TEXTURE0)
      try{check(sampler===get(gl.SAMPLER_BINDING)&&textures[0]===get(gl.TEXTURE_BINDING_2D),'sampler state')}
      finally{raw.activeTexture(unit)}
      healthy()
    }
    function submit(arm){
      const gpu=arm==='scatter',offsets=arm==='pbo'
      const target=pass.tex.map(t=>t._hardwareTexture.underlyingResource)
      check(target.every((t,i)=>t===pass.handle[i]),'resident handle changed')
      raw.activeTexture(gl.TEXTURE0)
      for(let i=0;i<stores.length;i++)raw.pixelStorei(stores[i],i?0:4)
      raw.bindBuffer(U,offsets?buffer:null)
      try{
        if(offsets){
          gl.bufferData(U,bytes.subarray(0,end),gl.STREAM_DRAW)
          turn.uploads++;turn.staging+=end
        }
        if(!gpu){
          for(const [i,batch] of queue.entries())if(batch.length){
            raw.bindTexture(T,target[i])
            for(const {x,y,w,h,at,n} of batch){
              const src=offsets?at:i?words.subarray(at/4,(at+n)/4):bytes.subarray(at,at+n)
              gl.texSubImage2D(T,0,x,y,w,h,i?gl.RGBA_INTEGER:gl.RG,i?gl.UNSIGNED_INT:gl.UNSIGNED_BYTE,src)
              turn.subimages++
              if(!offsets)turn.uploads++
            }
          }
          return
        }
        // Adjacent headers describe independent rectangles. The original
        // order within each texture is also the primitive order for ties.
        let k=end/4
        const first=[]
        for(const batch of queue){
          first.push(k/4)
          for(const {x,y,w,h,at} of batch){
            words[k++]=x|(y<<16);words[k++]=w|(h<<16)
            words[k++]=at/16;words[k++]=0
          }
        }
        const rows=Math.ceil(k/(pitch*4))
        raw.bindTexture(T,stage)
        gl.texSubImage2D(T,0,0,0,pitch,rows,gl.RGBA_INTEGER,gl.UNSIGNED_INT,words.subarray(0,pitch*rows*4))
        turn.uploads++;turn.staging+=pitch*rows*16
        for(const f of enabled)raw.disable(f)
        raw.colorMask(true,true,true,true)
        raw.bindSampler(0,null)
        raw.bindVertexArray(empty)
        for(const [i,batch] of queue.entries())if(batch.length){
          const {width,height}=pass.tex[i],{p,size,first:loc}=programs[i]
          raw.bindFramebuffer(D,fb[i]);raw.viewport(0,0,width,height)
          raw.useProgram(p);gl.uniform2f(size,width,height);gl.uniform1ui(loc,first[i])
          draw(gl.TRIANGLE_STRIP,0,4,batch.length)
          turn.draws++
        }
      }finally{
        if(gpu){
          raw.bindFramebuffer(D,dest);raw.viewport(...viewport)
          raw.useProgram(program);raw.bindVertexArray(vao);raw.bindSampler(0,sampler)
          raw.colorMask(...mask)
          for(const f of enabled)raw.enable(f)
        }
        raw.bindBuffer(U,pbo)
        for(let i=0;i<stores.length;i++)raw.pixelStorei(stores[i],unpack[i])
        raw.bindTexture(T,textures[0]);raw.activeTexture(unit)
      }
    }
    api={healthy,attach,read,verifyState,submit,textures}
  }
  function flush(reason){
    if(!end)return
    const t=performance.now()
    api.submit(pass.arm)
    turn.flushes++
    turn.consumers.push(reason)
    end=queue[0].length=queue[1].length=0
    turn.flushMs+=performance.now()-t
    if(verify)api.verifyState()
  }
  function proof(){
    for(const [i,want] of pass.reference.entries()){
      const result=api.read(i)
      for(let k=0;k<want.length;k++)if(result[k]!==want[k])
        throw Error(names[i]+' mismatch at component '+k+' got '+result[k]+' expected '+want[k])
      turn.checked+=want.byteLength
    }
  }
  function observe(f,t){
    if(trace)return
    trace=t;trace.scatter=[]
    scene=f.scene;engine=scene.getEngine()
    check(engine._gl===gl,'engine mismatch')
    const original=engine.updateTextureData
    engine.updateTextureData=function(tex,data,x,y,w,h,...rest){
      const i=pass?.tex.indexOf(tex)??-1
      if(i<0||inside&&first||pass?.bypass)return original.apply(this,arguments)
      const start=performance.now()
      const n=data.byteLength,Type=i?Uint32Array:Uint8Array
      check(data instanceof Type&&w*h*(i?16:2)===n&&n>0&&!(n%4)&&
        [x,y,w,h].every(k=>Number.isInteger(k)&&k>=0)&&x+w<=tex.width&&y+h<=tex.height&&
        (i||!(w%2))&&!rest.some(Boolean),'bad upload')
      if(verify){
        const target=pass.reference[i]
        for(let j=0;j<h;j++){
          const offset=4*((y+j)*tex.width+x)
          if(i)target.set(data.subarray(j*w*4,(j+1)*w*4),offset)
          else for(let u=0;u<w;u++){
            target[offset+u*4]=data[(j*w+u)*2]
            target[offset+u*4+1]=data[(j*w+u)*2+1]
          }
        }
      }
      turn.writes[i]++;turn.bytes[i]+=n
      if(!inside)turn.gap++
      if(pass.stage){
        check(!inside,'unexpected mid-frame worker write')
        pass.bypass=true
        try{pass.stage.write(i,data,x,y,w,h)}finally{pass.bypass=false}
      }else if(pass.arm==='stock'){
        original.apply(this,arguments)
        turn.subimages++;turn.uploads++
      }else{
        const next=(end+n+15)&~15
        check(next+16*(queue[0].length+queue[1].length+1)<=bytes.length,'8 MiB capacity exceeded')
        bytes.set(new Uint8Array(data.buffer,data.byteOffset,n),end)
        queue[i].push({x,y,w,h,at:end,n})
        end=next
      }
      turn.copyMs+=performance.now()-start
    }
  }
  // A worker can reply on any turn. Preserve its data immediately, flush
  // before the earliest draw that can sample either atlas (also in probes).
  // The binding check deliberately includes stale units as a safe fallback.
  window.__isolateFlight={install,launch(){},submitted(){},intercept(stage,kind){
    if(end&&(kind==='canopy'||kind==='layers'||pass.handle.some(t=>api.textures.includes(t))))
      flush(stage+'/'+kind)
    return false
  }}
  window.__regions={observe,begin(log,cut){
    if(!log.startup?.warm)return
    const n=log.frames.length
    first=n===0;last=n===log.steps;inside=true
    if(first){
      check(!pass&&!end&&trace.scatter.length===log.sequence,'overlapping passes')
      const arm=arms[log.sequence],tex=names.map((_,i)=>active(i))
      pass={arm,tex,handle:tex.map(t=>t._hardwareTexture.underlyingResource)}
      if(arm==='early'){
        pass.stage=woodStaging(engine,tex,(count,bytes,staged)=>{
          check(staged,'PBO unavailable')
          turn.flushes++;turn.uploads++;turn.subimages+=count;turn.staging+=bytes
          turn.consumers.push(inside?'entry':'capacity')
        })
        check(pass.stage,'Requires WebGL2')
      }
      trace.scatter.push({arm,shapes:tex.map(t=>[t.width,t.height])})
      api.attach()
    }else{
      check(pass?.arm===arms[log.sequence],'missing pass')
      cut.atlas=turn
      if(pass.stage){
        const start=performance.now()
        pass.bypass=true
        try{pass.stage.flush()}finally{pass.bypass=false}
        turn.flushMs+=performance.now()-start
        if(verify)api.verifyState()
      }
    }
  },end(){
    if(!inside)return
    inside=false
    if(first){
      if(verify)pass.reference=[api.read(0),api.read(1)]
      api.healthy()
    }else{
      flush('end')
      if(verify)proof()
    }
    turn=row()
    if(last){
      for(const [i,t] of pass.tex.entries())check(t===active(i)&&t._hardwareTexture.underlyingResource===pass.handle[i],'chart swap')
      pass.stage?.dispose()
      pass=undefined
      // The final route timestamp precedes this boundary check.
      queueMicrotask(()=>{try{api.healthy()}catch(e){trace.errors.push(String(e))}})
    }
  }}
}
