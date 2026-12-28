// Serialised into the real renderer fixture before Babylon starts. This is
// a destructive rendering experiment only inside that diagnostic tab.
// The proof pass always leaves the game's drawings on the original target.
export function cityBound({family='WALL_PANES',arms=['proof'],timer=false,references=[]}={},terminal){
  const fabric=family==='WALL_FABRIC'
  const exact=fabric||!!terminal
  const check=(ok,message)=>{if(!ok)throw Error(message)}
  const flag=(source,key)=>new RegExp('^\\s*#define\\s+'+key+'(?:[ \\t]+1)?[ \\t]*\\r?$','m').test(source)
  function selected(source){
    if(terminal)return terminal.selected(source)
    return [fabric?'WALL_PANES':family,'THIN_INSTANCES','LUMEN','CITY_OPAQUE'].every(k=>flag(source,k))
  }
  function variants(vs,fs,outputs){
    check(selected(vs)&&selected(fs),'Wrong city program')
    check(!/^\s*#define\s+(?:MULTIVIEW|MOTOR_TRACTION|CLIPPLANE\d*|LOGARITHMICDEPTH|ALPHATEST|MORPHTARGETS|BAKED_VERTEX_ANIMATION_TEXTURE)\b/m.test(vs+'\n'+fs),'Unsupported transform')
    check(outputs.length===4&&outputs.every(Boolean),'Incomplete MRT layout')
    // Keep the actual UBO definitions including std140 offsets. The
    // unused entry point is dead code. No UV, normal or tint interpolation
    // survives the position-only link. The name "world" is the Babylon
    // mesh transform and viewProjection already includes temporal jitter.
    const main=/\bvoid\s+main\s*\(\s*(?:void)?\s*\)\s*\{/
    check(main.test(vs)&&main.test(fs),'No WebGL2 entry point')
    check(/worldPos\.y\s*-=\s*fall\s*\(/.test(vs),'Expected chart bend')
    const shape=family==='CITY_SHAPES'
    const at=shape?
      'int row=int(cityDrawing+.5);\n'+
      'int strip=textureSize(cityShapes,0).x*2/3;\n'+
      'vec4 secondary=texelFetch(cityShapes,ivec2(gl_VertexID+strip,row),0);\n'+
      'vec2 axis_=world0.xz*normal.x+world2.xz*normal.z;\n'+
      'bool opposite=dot(axis_,cityEye.xy-world3.xz*cityEye.z)<secondary.z*cityEye.z;\n'+
      'vec3 corner=texelFetch(cityShapes,ivec2((gl_VertexID+(opposite?8:0))*2,row),0).xyz;\n':
      'vec3 corner=position;\n'
    const vertex=vs.replace(main,'void unusedBoundVertex(){')+'\nvoid main(){\n'+at+
      'mat4 finalWorld=world*mat4(world0,world1,world2,world3);\n'+
      'vec4 worldPos=finalWorld*vec4(corner,1.0);\n'+
      'worldPos.y-=fall(worldPos.xyz);\n'+
      'gl_Position=viewProjection*worldPos;\n}\n'
    const values=['vec4(0.)','vec4(.5,.5,0.,0.)','vec4(.45,.45,.45,.6)','vec4(0.,1.,1.,1./255.)']
    const write=names=>names.map((n,i)=>n+'='+values[i]+';').join('\n')
    // Dynamic, deliberately NOT a #define. The linker must preserve
    // all original inputs, including the expensive flat pane varyings.
    const flat=fs.replace(main,'uniform bool boundSkip;\nvoid main(){\nif(boundSkip){\n'+write(outputs)+'\nreturn;\n}\n')
    const names=outputs.map((_,i)=>'boundColor'+i)
    const lean='#version 300 es\nprecision highp float;\n'+
      names.map((n,i)=>'layout(location='+i+') out vec4 '+n+';').join('\n')+
      '\nvoid main(){\n'+write(names)+'\n}\n'
    return {flat,vertex,lean}
  }
  function compare(a,b){
    check(a.depth.length===b.depth.length&&a.meta.length===4*a.depth.length&&b.meta.length===a.meta.length,'Extent mismatch')
    let covered=0,missing=0,added=0,depth=0
    for(let i=0;i<a.depth.length;i++){
      const x=!!a.meta[4*i+3],y=!!b.meta[4*i+3]
      if(x)covered++
      if(x&&!y)missing++
      if(!x&&y)added++
      if(a.depth[i]!==b.depth[i])depth++
    }
    if(!exact)return {covered,missing,added,depth}
    const changed=[0,0,0,0],max=[0,0,0,0]
    for(const [j,u] of a.channels.entries()){
      const v=b.channels[j]
      check(u.length===v.length&&u.length===4*a.depth.length,'Incomplete color target')
      for(let i=0;i<u.length;i++){
        check(Number.isFinite(u[i]+v[i]),'Non-finite color data')
        if(!Object.is(u[i],v[i]))changed[j]++
        max[j]=Math.max(max[j],Math.abs(u[i]-v[i]))
      }
    }
    return {covered,missing,added,depth,changed,max}
  }
  if(typeof window==='undefined')return {selected,variants,compare}
  const result=window.__cityBound={family,arms,programs:[],proof:[],errors:[],pending:0,queries:[],disjoint:0}
  const fail=e=>{if(result.errors.length<8)result.errors.push(String(e.stack||e).slice(0,1800))}
  const shaders=new WeakMap(),linked=new WeakMap(),programs=new WeakMap(),types=new WeakMap()
  const fullWalls=new Set()
  const specialized=new WeakSet()
  const api=WebGL2RenderingContext.prototype
  const source=api.shaderSource,attach=api.attachShader
  const create=api.createShader
  api.createShader=function(type){
    const s=create.call(this,type)
    if(s)types.set(s,type)
    return s
  }
  api.shaderSource=function(shader,text){
    if(selected(text))shaders.set(shader,text)
    return source.apply(this,arguments)
  }
  api.attachShader=function(p,s){
    const text=shaders.get(s)
    if(text){
      const pair=linked.get(p)??{}
      pair[types.get(s)===this.VERTEX_SHADER?'vs':'fs']=text
      linked.set(p,pair)
      if(fabric&&pair.vs&&pair.fs){
        if(flag(pair.fs,'WALL_FABRIC'))specialized.add(p)
        else fullWalls.add(pair)
      }
    }
    return attach.apply(this,arguments)
  }

  // Mirror subsequent ordinary-uniform writes without querying GL inside
  // a timed draw. UBOs are shared directly with the live linked program.
  const location=api.getUniformLocation,locations=new WeakMap()
  api.getUniformLocation=function(p,name){
    const loc=location.call(this,p,name)
    if(loc&&linked.has(p))locations.set(loc,{p,name})
    return loc
  }
  const pending=[]
  let current,start,end,poll
  function install({scene,lumen}){
    const engine=scene.getEngine(),gl=engine._gl
    terminal?.install(scene,lumen,gl)
    const ext=timer&&gl.getExtension('EXT_disjoint_timer_query_webgl2')
    result.timer=!!ext
    const debug=gl.getExtension('WEBGL_debug_renderer_info')
    result.renderer=gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)
    const use=gl.useProgram.bind(gl)
    let active=gl.getParameter(gl.CURRENT_PROGRAM)
    gl.useProgram=function(p){active=p;use(p)}
    for(const key of new Set(Object.getOwnPropertyNames(api).concat(Object.getOwnPropertyNames(WebGLRenderingContext.prototype)))){
      if(!/^uniform(?:[1-4](?:f|i|ui)v?|Matrix[2-4](?:x[2-4])?fv)$/.test(key))continue
      const original=api[key]??gl[key]
      if(!original)continue
      gl[key]=function(loc,...values){
        const slot=locations.get(loc),set=slot&&programs.get(slot.p)
        if(set){
          if(terminal&&slot.name==='portShare')terminal.write(set,key,values)
          const copied=values.map(x=>typeof x==='object'&&x?.slice?x.slice():x)
          for(const p of set.choices){
            if(!p.address.has(loc))p.address.set(loc,location.call(gl,p.program,slot.name))
            const dst=p.address.get(loc)
            if(dst)p.dirty.set(loc,[original,dst,copied])
          }
        }
        return original.call(this,loc,...values)
      }
    }
    function compile(vs,fs,bindings=[]){
      const p=gl.createProgram()
      for(const [type,text] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
        const shader=gl.createShader(type)
        source.call(gl,shader,text)
        gl.compileShader(shader)
        check(gl.getShaderParameter(shader,gl.COMPILE_STATUS),gl.getShaderInfoLog(shader))
        attach.call(gl,p,shader)
        gl.deleteShader(shader)
      }
      for(const [name,i] of bindings)gl.bindAttribLocation(p,i,name)
      gl.linkProgram(p)
      check(gl.getProgramParameter(p,gl.LINK_STATUS),gl.getProgramInfoLog(p))
      return p
    }
    function attrs(p){
      const pairs=[]
      for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_ATTRIBUTES);i++){
        const {name}=gl.getActiveAttrib(p,i),at=gl.getAttribLocation(p,name)
        if(at>=0)pairs.push([name,at])
      }
      return pairs.sort((a,b)=>a[1]-b[1])
    }
    function copyUniform(p,dst,name,type){
      const loc=location.call(gl,p,name)
      check(loc,'Missing original ordinary uniform '+name)
      const value=gl.getUniform(p,loc)
      if([gl.FLOAT_MAT4,gl.FLOAT_MAT3,gl.FLOAT_MAT2].includes(type))
        gl['uniformMatrix'+Math.sqrt(value.length)+'fv'](dst,false,value)
      else if(type===gl.FLOAT)gl.uniform1f(dst,value)
      else if(type===gl.UNSIGNED_INT)gl.uniform1ui(dst,value)
      else if(value instanceof Float32Array)gl['uniform'+value.length+'fv'](dst,value)
      else if(value instanceof Uint32Array)gl['uniform'+value.length+'uiv'](dst,value)
      else if(typeof value==='object')gl['uniform'+value.length+'iv'](dst,value)
      else gl.uniform1i(dst,Number(value))
    }
    function twin(stock,vs,fs,flat){
      const original=attrs(stock),program=compile(vs,fs,original)
      const inputs=attrs(program)
      check(inputs.every(([name,at])=>gl.getAttribLocation(stock,name)===at),'Attribute mismatch')
      if(flat)check(JSON.stringify(inputs)===JSON.stringify(original),'Early return dropped attributes')
      for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORM_BLOCKS);i++){
        const name=gl.getActiveUniformBlockName(program,i)
        const old=gl.getUniformBlockIndex(stock,name)
        check(old!==gl.INVALID_INDEX,'Unmatched block '+name)
        const read=(p,id,k)=>gl.getActiveUniformBlockParameter(p,id,k)
        check(read(stock,old,gl.UNIFORM_BLOCK_DATA_SIZE)>=read(program,i,gl.UNIFORM_BLOCK_DATA_SIZE),'Block too short')
        gl.uniformBlockBinding(program,i,read(stock,old,gl.UNIFORM_BLOCK_BINDING))
      }
      use(program)
      for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++){
        const {name,type,size}=gl.getActiveUniform(program,i)
        if(name==='boundSkip'){gl.uniform1i(location.call(gl,program,name),1);continue}
        if(!location.call(gl,program,name))continue
        for(let j=0;j<size;j++){
          const n=name.replace('[0]','['+j+']'),to=location.call(gl,program,n)
          if(to)copyUniform(stock,to,n,type)
        }
      }
      use(stock)
      return {program,inputs,address:new WeakMap(),dirty:new Map()}
    }
    function make(stock){
      const {vs,fs}=linked.get(stock)
      check(vs&&fs,'Missing city shader pair')
      const outputs=Array(4).fill('')
      for(const m of fs.matchAll(/\bout\s+(?:(?:lowp|mediump|highp)\s+)?vec4\s+(\w+)/g)){
        const at=gl.getFragDataLocation(stock,m[1])
        if(at>=0&&at<4)outputs[at]=m[1]
      }
      const info={vs,fs,attributes:attrs(stock),outputs}
      result.programs.push(info)
      if(terminal){
        check(outputs.every(Boolean),'Missing terminal MRT outputs')
        const opaque=terminal.fragment(fs)
        const general=twin(stock,vs,fs,true),candidate=twin(stock,vs,opaque,true)
        const set={general,candidate,choices:[general,candidate]}
        terminal.read(set,stock,info)
        programs.set(stock,set)
        return set
      }
      if(fabric){
        // Both sources are supplied by the running release. The first
        // scratch slot uses the actual bound wall. The others freshly link
        // the general and specialized materials against this exact VAO.
        const canonical=s=>s.replace(/^\s*#define[ \t]+WALL_FABRIC\b[^\n]*/gm,'').replace(/\s+/g,'')
        // The road wrapper aliases its own function inside general fragment
        // code. That local define is absent by construction in the subset.
        const flags=s=>s.split('\n').filter(l=>/^#define /.test(l)&&!/^#define (WALL_FABRIC|CUSTOM_|lumenSkin cityRoadSkin$)/.test(l)).join('\n')
        // The low camera can see only eligible walls. In that case admit
        // a general material captured on the high pass of the exact same
        // release, and only with byte-identical live specialized sources.
        const same=references.find(p=>p.vs===vs&&p.fs===fs&&p.general)
        if(same)fullWalls.add({vs:same.fullVertex,fs:same.general})
        const reference=[...fullWalls].find(p=>p.vs&&canonical(p.vs)===canonical(vs)&&flags(p.fs)===flags(fs))
        if(!reference)info.references=[...fullWalls].map(p=>({vs:p.vs,flags:flags(p.fs)}))
        check(reference&&flag(fs,'WALL_FABRIC')&&reference.fs.length>fs.length,
          'Missing identical vertex shader and full material for the same features')
        info.general=reference.fs
        info.fullVertex=reference.vs
        const general=twin(stock,reference.vs,reference.fs,true)
        const candidate=twin(stock,vs,fs,true)
        const set={general,candidate,choices:[general,candidate]}
        programs.set(stock,set)
        return set
      }
      const {vertex,lean,flat}=variants(vs,fs,outputs)
      const a=twin(stock,vs,flat,true),b=twin(stock,vertex,lean,false)
      info.positionOnly=b.inputs
      const set={flat:a,lean:b,choices:[a,b]}
      programs.set(stock,set)
      return set
    }
    function activate(target){
      use(target.program)
      for(const [setter,loc,values] of target.dirty.values())setter.call(gl,loc,...values)
      target.dirty.clear()
    }
    // Proof and timing are disjoint. For each selected validation frame
    // draw the real family three times into isolated, identical attachments.
    // Copy the scene depth before its first draw or clear it to test the
    // entire family against itself, including normally hidden geometry.
    let scratch
    const attachments=[0,1,2,3].map(i=>gl.COLOR_ATTACHMENT0+i)
    function allocate(w,h){
      const isFloat=gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,
        gl.FRAMEBUFFER_ATTACHMENT_COMPONENT_TYPE)===gl.FLOAT
      const bits=gl.getParameter(gl.DEPTH_BITS)
      check((isFloat&&bits===32)||(!isFloat&&bits===24),'Unsupported depth '+bits)
      const source=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)
      const texture=gl.getParameter(gl.TEXTURE_BINDING_2D)
      function target(formats,depth){
        const fbo=gl.createFramebuffer(),textures=[]
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fbo)
        function add(slot,format){
          const t=gl.createTexture()
          textures.push(t)
          gl.bindTexture(gl.TEXTURE_2D,t)
          gl.texStorage2D(gl.TEXTURE_2D,1,format,w,h)
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
          gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER,slot,gl.TEXTURE_2D,t,0)
          return t
        }
        formats.forEach((format,i)=>add(attachments[i],format))
        const map=depth&&add(gl.DEPTH_ATTACHMENT,isFloat?gl.DEPTH_COMPONENT32F:gl.DEPTH_COMPONENT24)
        gl.drawBuffers(attachments.slice(0,formats.length))
        check(gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,'Incomplete proof target')
        return {fbo,textures,map}
      }
      const slots=[0,1,2].map(()=>target([gl.RGBA16F,gl.RGBA8,gl.RGBA8,gl.RGBA8],true))
      const read=target([gl.RGBA8UI],false)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,source)
      gl.bindTexture(gl.TEXTURE_2D,texture)
      const pack=compile('#version 300 es\nvoid main(){gl_Position=vec4(float((gl_VertexID<<1)&2)*2.-1.,float(gl_VertexID&2)*2.-1.,0.,1.);}',
        '#version 300 es\nprecision highp float;precision highp int;uniform highp sampler2D actual;layout(location=0) out uvec4 bytes;\n'+
        'void main(){uint x=floatBitsToUint(texelFetch(actual,ivec2(gl_FragCoord.xy),0).r);bytes=uvec4(x,x>>8,x>>16,x>>24)&uvec4(255u);}')
      return {w,h,bits,slots,read,pack}
    }
    function clear(w,h,sceneDepth){
      const source=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)
      const prior=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
      if(!scratch)scratch=allocate(w,h)
      check(w===scratch.w&&h===scratch.h,'Changed proof dimensions')
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,source)
      for(const {fbo} of scratch.slots){
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fbo)
        for(let i=0;i<4;i++)gl.clearBufferfv(gl.COLOR,i,[0,0,0,0])
        if(sceneDepth)gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.DEPTH_BUFFER_BIT,gl.NEAREST)
        else gl.clearBufferfv(gl.DEPTH,0,[1])
      }
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,source)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,prior)
    }
    function pixels(){
      const {w,h,slots,read,pack}=scratch
      const drawing=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING),reading=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
      const unit=gl.getParameter(gl.ACTIVE_TEXTURE)-gl.TEXTURE0
      const texture=gl.getParameter(gl.TEXTURE_BINDING_2D),sampler=gl.getParameter(gl.SAMPLER_BINDING)
      const vao=gl.getParameter(gl.VERTEX_ARRAY_BINDING),viewport=gl.getParameter(gl.VIEWPORT)
      const pause=[gl.CULL_FACE,gl.BLEND,gl.SCISSOR_TEST,gl.DEPTH_TEST].filter(k=>gl.isEnabled(k))
      try{
        for(const k of pause)gl.disable(k)
        gl.viewport(0,0,w,h)
        gl.bindVertexArray(null)
        gl.bindSampler(unit,null)
        use(pack)
        gl.uniform1i(location.call(gl,pack,'actual'),unit)
        return slots.map(({fbo,map})=>{
          const meta=new Uint8Array(w*h*4),data=new Uint8Array(w*h*4)
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fbo)
          const channels=[]
          if(exact)for(let i=0;i<3;i++){
            const out=i===0?new Float32Array(w*h*4):new Uint8Array(w*h*4)
            gl.readBuffer(gl.COLOR_ATTACHMENT0+i)
            gl.readPixels(0,0,w,h,gl.RGBA,i===0?gl.FLOAT:gl.UNSIGNED_BYTE,out)
            channels.push(out)
          }
          gl.readBuffer(gl.COLOR_ATTACHMENT3)
          gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,meta)
          if(exact)channels.push(meta)
          gl.bindFramebuffer(gl.FRAMEBUFFER,read.fbo)
          gl.bindTexture(gl.TEXTURE_2D,map)
          gl.drawArrays(gl.TRIANGLES,0,3)
          gl.readPixels(0,0,w,h,gl.RGBA_INTEGER,gl.UNSIGNED_BYTE,data)
          return {meta,depth:new Uint32Array(data.buffer),channels}
        })
      }finally{
        for(const k of pause)gl.enable(k)
        gl.viewport(...viewport)
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,drawing)
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER,reading)
        gl.bindVertexArray(vao)
        gl.bindSampler(unit,sampler)
        gl.bindTexture(gl.TEXTURE_2D,texture)
        use(active)
      }
    }
    function release(){
      if(!scratch)return
      for(const target of [...scratch.slots,scratch.read]){
        target.textures.forEach(t=>gl.deleteTexture(t))
        gl.deleteFramebuffer(target.fbo)
      }
      gl.deleteProgram(scratch.pack)
      scratch=undefined
    }
    function verify(){
      const [a,b,c]=pixels(),flat=compare(a,b),lean=compare(a,c)
      const {w,h,bits}=scratch
      let hitDepth=0
      const depth=new Float32Array(a.depth.buffer)
      for(let j=0;j<depth.length;j++){
        check(depth[j]>=0&&depth[j]<=1,'Invalid sampled depth')
        if(depth[j]<1)hitDepth++
      }
      const summary={index:current.index,mode:current.mode,depth:current.proof,w,h,bits,
        calls:current.calls,indices:current.indices,hitDepth,...(terminal?{relinked:flat,opaque:lean}:fabric?{general:flat,relinked:lean}:{flat,lean})}
      result.proof.push(summary)
      check(!gl.getError(),'GL error during proof')
      if(current.proof==='clear')check(hitDepth>0&&hitDepth===flat.covered,'Clear-depth control failed')
      for(const r of [flat,lean])check(!(r.missing||r.added||r.depth),'Depth or coverage mismatch')
      if(terminal)terminal.verify(summary)
      release()
    }
    const raw=gl.drawElementsInstanced.bind(gl)
    let query
    function close(){
      if(!query)return
      gl.endQuery(ext.TIME_ELAPSED_EXT)
      pending.push(query)
      result.pending=pending.length
      query=undefined
    }
    poll=()=>{
      if(!ext)return
      if(gl.getParameter(ext.GPU_DISJOINT_EXT))result.disjoint++
      while(pending.length&&gl.getQueryParameter(pending[0].q,gl.QUERY_RESULT_AVAILABLE)){
        const {q,sequence,index}=pending.shift()
        result.queries.push([sequence,index,gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6])
        gl.deleteQuery(q)
      }
      result.pending=pending.length
    }
    window.__cityPoll=poll
    // Time whole main-family spans. Other draws close any open query.
    for(const key of ['drawArrays','drawElements','drawArraysInstanced']){
      const original=gl[key]
      gl[key]=function(){close();return original.apply(gl,arguments)}
    }
    gl.drawElementsInstanced=function(...args){
      if(!current||result.errors.length||!lumen.drawing||engine._currentRenderTarget!==lumen.targets?.main||!linked.has(active)||
        fabric&&!specialized.has(active)){
        close()
        return raw(...args)
      }
      const stock=active
      let rendered=false
      try{
        if(terminal&&!terminal.accept(current,programs.get(stock),args))return raw(...args)
        const set=programs.get(stock)??make(stock)
        if(terminal)terminal.guard(set)
        const {arm,proof,sequence,index}=current
        check(args[0]===gl.TRIANGLES&&args[1]>0&&args[4]>0,'Unexpected city draw '+args.join())
        current.calls++
        current.indices+=args[1]*args[4]
        current.copies+=args[4]
        if(proof){
          check(gl.isEnabled(gl.DEPTH_TEST)&&gl.getParameter(gl.DEPTH_WRITEMASK)&&
            !gl.isEnabled(gl.BLEND)&&!gl.isEnabled(gl.SCISSOR_TEST),'Unsupported depth or raster state')
          if(current.calls===1)clear(lumen.targets.w,lumen.targets.h,proof==='prior')
          const dest=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)
          try{
            for(let i=0;i<3;i++){
              gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,scratch.slots[i].fbo)
              if(i)activate(set.choices[i-1])
              raw(...args)
            }
          }finally{use(stock);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,dest)}
        }
        if(arm==='omit')return
        if(ext&&index>0&&arm!=='proof'&&!query){
          const q=gl.createQuery()
          query={q,sequence,index}
          gl.beginQuery(ext.TIME_ELAPSED_EXT,q)
          current.spans++
        }
        if(arm==='flat'||arm==='lean'||arm==='general'||arm==='candidate'){
          activate(set[arm])
          current.switched++
        }else if(arm==='stock')use(stock)
        raw(...args)
        rendered=true
      }catch(e){
        fail(e)
        use(stock)
        if(!rendered)raw(...args)
      }finally{
        if(active===stock&&current.arm!=='proof')use(stock)
      }
    }
    start=log=>{
      if(terminal){current=terminal.begin(log);return}
      const {sequence,mode,steps}=log,index=log.frames.length,arm=arms[sequence]
      poll()
      // First and last route poses, with and without preceding opaque
      // depth. First pose repeats during warmup, so only sample it once.
      const proof=arm==='proof'&&(index===1||index===steps/2||index===steps)
        ?(index===steps/2?'clear':'prior'):null
      current={sequence,index,mode,arm,proof,calls:0,copies:0,indices:0,switched:0,spans:0}
    }
    end=()=>{
      close()
      if(current?.proof&&current.calls&&!result.errors.length)verify()
    }
    // Inspect proof attachments right before the main geometry is lit.
    const original=lumen.light
    lumen.light=function(){
      if(lumen.drawing&&current)try{end()}catch(e){fail(e)}
      return original.apply(this,arguments)
    }
  }
  let before=window.__beforeFlightFrame,after=window.__afterFlightFrame
  function enter(...args){
    const f=before?.(...args)
    if(terminal&&start)start(window.__live)
    else if(f&&start)start(window.__routeLog)
    return f
  }
  function leave(f){
    if(!start&&f.canvas.dataset.state==='ready')try{install(f)}catch(e){fail(e)}
    const log=terminal?window.__live:window.__routeLog,size=log.frames.length
    const row=current
    current=undefined
    const value=after?.(f)
    if(log.frames.length>size)log.frames[size].bound=row
    if(terminal)terminal.record(log,f,row,result)
    return value
  }
  Object.defineProperty(window,'__beforeFlightFrame',{configurable:true,get:()=>enter,set:f=>{before=f}})
  Object.defineProperty(window,'__afterFlightFrame',{configurable:true,get:()=>leave,set:f=>{after=f}})
  addEventListener('webglcontextlost',()=>fail(new Error('Context lost')),true)
}
