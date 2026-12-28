// Passive capture only. The release camera must link the original programs,
// on the ordinary schedule, before any diagnostic program can be constructed.
export function captureContact(){
  const proto=WebGL2RenderingContext.prototype
  const source=proto.shaderSource,attach=proto.attachShader
  const shaders=new WeakMap(),programs=new WeakMap()
  proto.shaderSource=function(shader,text){
    if(/^\s*#define\s+CONTACT_GROUND\b/m.test(text))shaders.set(shader,text)
    return source.call(this,shader,text)
  }
  proto.attachShader=function(program,shader){
    const text=shaders.get(shader)
    if(text){
      const input=programs.get(program)??{}
      input[text.includes('vec3 p=landPoint;')?'fs':'vs']=text
      programs.set(program,input)
    }
    return attach.call(this,program,shader)
  }
  window.__contactSources=program=>programs.get(program)
}

// Only the two already-proven contact climates, main view. No raster grid
// substitution or depth reconstruction. Record both position derivatives
// before interpolation neighbours change. Each slot is float32, including
// the wetness and material predicates, on both sides of the framebuffer.
export function contactPrograms(fs){
  const check=(condition,msg)=>{if(!condition)throw Error(msg)}
  const defined=name=>new RegExp('^\\s*#define\\s+'+name+'\\b','m').test(fs)
  check(defined('CONTACT_GROUND')&&!defined('TILED')&&!defined('CUT')&&
    defined('ALPINE_TILE')!==defined('DUNE_TILE'),'Unproven contact shader')
  const entry=/\bvoid\s+main\s*\(\s*(?:void)?\s*\)\s*\{/g
  check(fs.match(entry)?.length===1,'Unexpected terrain entry')
  const release=fs.replace(entry,'void evaluateContact_(){')
  const color=fs.match(/(\w+)\s*=\s*glimpse\.a>0\.\?seenAround\(/)?.[1]
  check(color&&release.includes('vec3 p=landPoint;'),'Missing contact colour')
  const out=[color,'lumenNormal','lumenBase','lumenMeta']
  const emit=values=>'\nvoid main(){\n'+values.map((v,i)=>out[i]+'='+v+';\n').join('')+'}\n'
  const living='sat(green.x+green.y+green.z+.6*green.w+.35*dry.x)'
  const fields=[
    'vec4(landPoint,biome.z)','vec4(eye,biome.x)',
    'vec4(dFdx(landPoint),biome.w)','vec4(dFdy(landPoint),dry.y)',
    'vec4(side.xyz,dry.w)','soil','vec4(illumination.rg,lasting.zw)',
    'vec4(green.yz,'+living+',max(fired.x,lasting.x))'
  ]
  const store=[release+emit(fields.slice(0,4)),release+emit(fields.slice(4))]
  const mark=release+emit(['vec4(0.)','vec4(0.)','vec4(1.,0.,1.,1.)','vec4(0.,1.,1.,1.)'])
  let load=release
  const replace=(anchor,next)=>{
    check(load.split(anchor).length===2,'Stale resolve anchor '+anchor)
    load=load.replace(anchor,()=>next)
  }
  // Keep the shader as linked by Babylon. The screen draw changes only the
  // source of its inputs. The unlit view's unused veil is zero by construction.
  const missing=new Set('veil illumination transmission landPoint eye side biome green dry soil lasting fired tilePool'.split(' '))
  load=load.replace(/\b(?:varying|in)\s+((?:(?:lowp|mediump|highp)\s+)?(?:vec[234]|float)\s+)([\w,\s]+);/g,(all,type,names)=>{
    const list=names.split(',').map(s=>s.trim())
    if(!list.every(n=>missing.has(n)))return all
    list.forEach(n=>missing.delete(n))
    return type+names+';'
  })
  check(!missing.size,'Missing contact inputs '+[...missing].join()+' / '+JSON.stringify(fs.match(/(?:in|varying)\s+(?:vec[34]|float)\s+[^;]{1,70};/g)))
  replace('vec3 ddx=dFdx(p),ddy=dFdy(p);','vec3 ddx=footX_,ddy=footY_;')
  if(load.includes(living))replace(living,'green.x')
  else check(defined('DUNE_TILE')&&load.includes('float living=0.;'),'Missing growth expression')
  replace('void evaluateContact_(){','uniform highp sampler2DArray record_;\nvec3 footX_,footY_;\nvoid evaluateContact_(){')
  load+='\nvoid main(){\n  ivec2 at_=ivec2(gl_FragCoord.xy);\n'
  for(let i=0;i<8;i++){
    load+='  vec4 rec'+i+'_=texelFetch(record_,ivec3(at_,'+i+'),0);\n'
    if(i===0)load+='  if(rec0_.w==0.)discard;\n'
  }
  load+=[
    '  landPoint=rec0_.xyz;eye=rec1_.xyz;footX_=rec2_.xyz;footY_=rec3_.xyz;',
    '  biome=vec4(rec1_.w,0.,rec0_.w,rec2_.w);dry=vec4(0.,rec3_.w,0.,rec4_.w);',
    '  side=vec4(rec4_.xyz,0.);soil=rec5_;illumination=vec3(rec6_.xy,0.);',
    '  lasting=vec4(rec7_.w,0.,rec6_.zw);green=vec4(rec7_.z,rec7_.xy,0.);',
    '  fired=vec4(0.);tilePool=-.5;veil=vec3(0.);transmission=1.;',
    '  evaluateContact_();','}','',
  ].join('\n')
  return {store,load,mark,screen:'#version 300 es\nvoid main(){gl_Position=vec4(vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.),0.,1.);}'}
}

// Interpret the two 16-bit octahedral components before estimating error.
// A 255-byte jump in a low byte may only be one step across a carry.
export function contactError(original,next,mask){
  const normal=(src,j)=>{
    let x=(src[j]*256+src[j+2])/65535*2-1,y=(src[j+1]*256+src[j+3])/65535*2-1
    const z=1-Math.abs(x)-Math.abs(y),fold=Math.max(-z,0)
    x+=x>=0?-fold:fold
    y+=y>=0?-fold:fold
    const length=Math.sqrt(x*x+y*y+z*z)
    return [x/length,y/length,z/length]
  }
  const [,n,b,m]=original,[,N,B,M]=next
  let count=0,peakDeg=0,degrees=0,overTenth=0,overOne=0,overFive=0
  let albedo=0,peakAlbedo=0,lit=0,peakLit=0,rough=0,peakRough=0
  for(let i=0;i<mask.length;i++)if(mask[i]){
    const j=4*i
    count++
    if(n[j]!==N[j]||n[j+1]!==N[j+1]||n[j+2]!==N[j+2]||n[j+3]!==N[j+3]){
      const [x,y,z]=normal(n,j),[a,c,d]=normal(N,j)
      const angle=Math.acos(Math.min(1,Math.max(-1,x*a+y*c+z*d)))*180/Math.PI
      degrees+=angle*angle
      peakDeg=Math.max(peakDeg,angle)
      if(angle>.1)overTenth++
      if(angle>1)overOne++
      if(angle>5)overFive++
    }
    for(let k=j;k<j+3;k++){
      const linear=Math.abs(b[k]*b[k]-B[k]*B[k])/(255*255)
      albedo+=linear*linear
      peakAlbedo=Math.max(peakAlbedo,linear)
      if(k!==j){
        const shade=Math.abs(m[k]-M[k])/255
        lit+=shade*shade
        peakLit=Math.max(peakLit,shade)
      }
    }
    const r=Math.abs(b[j+3]-B[j+3])/255
    rough+=r*r
    peakRough=Math.max(peakRough,r)
  }
  if(!count)throw Error('Empty material sample')
  return {count,peakDeg,rmsDeg:Math.sqrt(degrees/count),overTenth,overOne,overFive,
    peakAlbedo,rmsAlbedo:Math.sqrt(albedo/(3*count)),peakLit,rmsLit:Math.sqrt(lit/(2*count)),
    peakRough,rmsRough:Math.sqrt(rough/count)}
}

export function resolveContact({gl,w,h,ids,target,report,all,signature,clear,restore,read,original,next,draw,healthy,check,intercept},programs,rounds,materialError){
  const contacts=[...ids.entries()].filter(([,entry])=>entry.label==='CONTACT_GROUND')
  check(contacts.length===1,'Expected exactly one contact program')
  const [[stock,{id}]]=contacts,rows=signature.filter(r=>r[1]===id)
  check(rows.length===1&&rows[0][0]==='drawElements'&&rows[0][2]===gl.LEQUAL&&rows[0][3]&&rows[0][4]&&rows[0][5],'Unsupported contact draw')
  const {vs,fs}=window.__contactSources(stock)??{}
  check(vs&&fs,'No release contact pair')
  const {store,load,mark,screen,packed=false}=programs(fs)
  const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const data=report.resolve={id,draw:rows[0],timer:!!ext,programs:[],packed,width:w,height:h,bytes:64*store.length*w*h,arms:[],pending:0}
  const objects=[],old=gl.getParameter(gl.CURRENT_PROGRAM),unit=gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS)-1
  const attr=new Map(),bindings=new Map()
  for(let i=0;i<gl.getProgramParameter(stock,gl.ACTIVE_ATTRIBUTES);i++){
    const {name}=gl.getActiveAttrib(stock,i)
    attr.set(name,gl.getAttribLocation(stock,name))
  }
  const kind=new Map([[gl.FLOAT,'1f'],[gl.FLOAT_VEC2,'2fv'],[gl.FLOAT_VEC3,'3fv'],[gl.FLOAT_VEC4,'4fv'],
    [gl.INT,'1i'],[gl.BOOL,'1i'],[gl.FLOAT_MAT3,'Matrix3fv'],[gl.FLOAT_MAT4,'Matrix4fv'],
    [gl.SAMPLER_2D,'1i'],[gl.UNSIGNED_INT_SAMPLER_2D,'1i'],[gl.UNSIGNED_INT_SAMPLER_2D_ARRAY,'1i'],[gl.SAMPLER_2D_ARRAY,'1i'],[gl.SAMPLER_3D,'1i']])
  for(let i=0;i<gl.getProgramParameter(stock,gl.ACTIVE_UNIFORMS);i++){
    const {name,size,type}=gl.getActiveUniform(stock,i)
    check(kind.has(type),'Unsupported uniform '+name)
    for(let j=0;j<size;j++){
      const key=name.replace('[0]','['+j+']')
      const value=gl.getUniform(stock,gl.getUniformLocation(stock,key))
      bindings.set(key,{kind:kind.get(type),value})
      if(kind.get(type)==='1i'&&type!==gl.INT&&type!==gl.BOOL)check(value!==unit,'No free terrain sampler')
    }
  }
  check(bindings.get('glimpse')?.value[3]===0&&!bindings.get('contactDepthOnly')?.value,'Wrong contact view')
  function link(key,vertex,fragment){
    const started=performance.now(),p=gl.createProgram()
    objects.push(p)
    for(const [type,text] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type)
      gl.shaderSource(shader,text)
      gl.compileShader(shader)
      check(gl.getShaderParameter(shader,gl.COMPILE_STATUS),key+' compile '+gl.getShaderInfoLog(shader))
      gl.attachShader(p,shader)
      gl.deleteShader(shader)
    }
    if(vertex===vs)for(const [name,slot] of attr)gl.bindAttribLocation(p,slot,name)
    gl.linkProgram(p)
    check(gl.getProgramParameter(p,gl.LINK_STATUS),key+' link '+gl.getProgramInfoLog(p))
    check(!gl.getProgramParameter(p,gl.ACTIVE_UNIFORM_BLOCKS),'Unexpected uniform block')
    for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_ATTRIBUTES);i++){
      const {name}=gl.getActiveAttrib(p,i)
      if(!name.startsWith('gl_'))check(gl.getAttribLocation(p,name)===attr.get(name),'New attribute '+name)
    }
    gl.useProgram(p)
    const samplers=[]
    for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
      const {name,size,type}=gl.getActiveUniform(p,i)
      if(kind.get(type)==='1i'&&type!==gl.INT&&type!==gl.BOOL)samplers.push(name)
      for(let j=0;j<size;j++){
        const key=name.replace('[0]','['+j+']')
        const location=gl.getUniformLocation(p,key)
        if(key==='record_'){gl.uniform1i(location,unit);continue}
        const b=bindings.get(key)
        check(b&&b.kind===kind.get(type),'Uncaptured uniform '+key)
        if(b.kind.startsWith('Matrix'))gl['uniform'+b.kind](location,false,b.value)
        else gl['uniform'+b.kind](location,b.value)
      }
    }
    data.programs.push({key,samplers,linkMs:performance.now()-started})
    return p
  }
  const control=link('clone',vs,fs),witness=link('mark',vs,mark)
  const writers=store.map((s,i)=>link('store'+i,vs,s)),resolve=link('resolve',screen,load)
  gl.useProgram(old)
  healthy()
  const previous=gl.getParameter(gl.ACTIVE_TEXTURE),array=gl.TEXTURE_2D_ARRAY
  gl.activeTexture(gl.TEXTURE0+unit)
  check(!gl.getParameter(gl.TEXTURE_BINDING_2D_ARRAY)&&!gl.getParameter(gl.SAMPLER_BINDING),'Busy resolve sampler')
  const record=gl.createTexture()
  gl.bindTexture(array,record)
  gl.texStorage3D(array,1,packed?gl.RGBA32UI:gl.RGBA32F,w,h,4*store.length)
  gl.texParameteri(array,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
  gl.texParameteri(array,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
  gl.activeTexture(previous)
  const drawTarget=gl.DRAW_FRAMEBUFFER
  const depth=gl.getFramebufferAttachmentParameter(drawTarget,gl.DEPTH_ATTACHMENT,gl.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME)
  check(depth&&gl.isTexture(depth),'Expected scene depth texture')
  const buffers=writers.map((_,i)=>{
    const f=gl.createFramebuffer()
    gl.bindFramebuffer(drawTarget,f)
    gl.framebufferTexture2D(drawTarget,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0)
    all.forEach((a,j)=>gl.framebufferTextureLayer(drawTarget,a,record,0,4*i+j))
    gl.drawBuffers(all)
    const state=gl.checkFramebufferStatus(drawTarget)
    check(state===gl.FRAMEBUFFER_COMPLETE,'Wide payload unavailable '+state)
    return f
  })
  gl.bindFramebuffer(drawTarget,target)
  healthy()
  const raw=WebGL2RenderingContext.prototype
  const zero=new Float32Array(4),bits=new Uint32Array(4),endpoint=new Float32Array(4),screenVAO=gl.createVertexArray()
  let active='stock',contactVAO,seen=0
  intercept((name,call,args,program)=>{
    if(name!=='drawElements'||program!==stock)return false
    seen++
    if(contactVAO===undefined){
      contactVAO=gl.getParameter(gl.VERTEX_ARRAY_BINDING)
      // The default vertex array is null and is also restorable.
      const state=data.state={vao:!!contactVAO,cull:gl.isEnabled(gl.CULL_FACE),blend:gl.isEnabled(gl.BLEND),
        stencil:gl.isEnabled(gl.STENCIL_TEST),scissor:gl.isEnabled(gl.SCISSOR_TEST),write:gl.getParameter(gl.COLOR_WRITEMASK)}
      check(!state.cull&&!state.blend&&!state.stencil&&!state.scissor&&state.write.every(Boolean),
        'Unsupported contact state '+JSON.stringify(state))
    }
    if(active==='stock')return false
    if(active==='live'){
      for(let i=0;i<writers.length;i++){
        gl.bindFramebuffer(drawTarget,buffers[i])
        if(packed)gl.clearBufferuiv(gl.COLOR,3,bits)
        else if(!i)gl.clearBufferfv(gl.COLOR,0,zero)
        raw.useProgram.call(gl,writers[i])
        call.apply(gl,args)
      }
      gl.bindFramebuffer(drawTarget,target)
    }else{
      // The frozen case retains an actual contact draw to pay for and
      // reproduce its ordinary depth. Only its parameter storage is free.
      raw.useProgram.call(gl,active==='clone'?control:witness)
      call.apply(gl,args)
    }
    if(active==='live'||active==='frozen'){
      raw.disable.call(gl,gl.DEPTH_TEST)
      raw.useProgram.call(gl,resolve)
      gl.bindVertexArray(screenVAO)
      raw.drawArrays.call(gl,gl.TRIANGLES,0,3)
      gl.bindVertexArray(contactVAO)
      raw.enable.call(gl,gl.DEPTH_TEST)
    }
    raw.useProgram.call(gl,stock)
    return true
  })
  const queries=[]
  if(ext){
    check(!gl.getQuery(ext.TIME_ELAPSED_EXT,gl.CURRENT_QUERY),'Nested timer')
    gl.getParameter(ext.GPU_DISJOINT_EXT)
  }
  window.__contactDrain=async()=>{
    const end=performance.now()+30000
    while(queries.length&&performance.now()<end){
      await new Promise(resolve=>setTimeout(resolve,20))
      if(gl.isContextLost()||gl.getParameter(ext.GPU_DISJOINT_EXT)){data.disjoint=true;break}
      while(queries.length&&gl.getQueryParameter(queries[0].query,gl.QUERY_RESULT_AVAILABLE)){
        const {query,s}=queries.shift()
        s.gpu=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6
        gl.deleteQuery(query)
      }
    }
    data.pending=queries.length
    if(gl.isContextLost()||gl.getError())report.errors.push('GL error draining timers')
  }
  const mask=new Uint8Array(w*h)
  const bytes=a=>a.map(b=>new Uint32Array(b.buffer,b.byteOffset,b.byteLength/4))
  const [e,n,b,m,z]=bytes(original)
  let saved
  function compare(key){
    const [E,N,B,M,Z]=bytes(next)
    let changed=0,peak=[0,0,0],total=[0,0,0],maxCode=0,large=0
    for(let i=0;i<w*h;i++){
      const j=4*i
      if(z[i]!==Z[i])throw Error(key+' changed depth '+i)
      const equal=n[i]===N[i]&&b[i]===B[i]&&m[i]===M[i]&&
        e[j]===E[j]&&e[j+1]===E[j+1]&&e[j+2]===E[j+2]&&e[j+3]===E[j+3]
      if(key==='mark'){
        if(!equal){
          check(next[3][j]===0&&next[3][j+1]===255&&next[3][j+2]===255&&next[3][j+3]===255&&
            next[2][j]===255&&next[2][j+1]===0&&next[2][j+2]===255&&next[2][j+3]===255&&
            (original[3][j+3]===1||original[3][j+3]===5),'Bad contact witness '+i)
          mask[i]=1;changed++
        }
        continue
      }
      if(saved&&(key==='live'||key==='frozen')){
        if(saved[0][i]!==N[i]||saved[1][i]!==B[i]||saved[2][i]!==M[i])throw Error('Unstable resolved payload '+i)
      }
      if(equal)continue
      if(!mask[i]||key==='stock'||key==='clone')throw Error(key+' changed unrelated output '+i)
      check(e[j]===E[j]&&e[j+1]===E[j+1]&&e[j+2]===E[j+2]&&e[j+3]===E[j+3],'Changed emission')
      changed++
      let greatest=0
      for(let a=1;a<=3;a++)for(let k=j;k<j+4;k++){
        const error=Math.abs(next[a][k]-original[a][k])
        peak[a-1]=Math.max(peak[a-1],error)
        total[a-1]+=error
        greatest=Math.max(greatest,error)
      }
      if(greatest>1)large++
      if(next[3][j+3]!==original[3][j+3])maxCode++
    }
    if(key==='mark'){
      check(changed>0&&(!data.winners||data.winners===changed),'Missing contact winners')
      data.winners=changed
    }
    if(!saved&&key==='live'){
      data.quality=materialError(original,next,mask)
      saved=[N.slice(),B.slice(),M.slice()]
    }
    return {changed,large,peak,total,materialChanges:maxCode}
  }
  const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,endpoint)
  function replay(key,measure=false){
    active=key;seen=0
    clear(false)
    restore()
    healthy()
    sync()
    const query=measure&&ext?gl.createQuery():null
    const start=performance.now()
    if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
    try{draw()}finally{if(query)gl.endQuery(ext.TIME_ELAPSED_EXT)}
    const sent=performance.now()
    sync()
    const s={key,wall:performance.now()-start,submit:sent-start}
    if(query)queries.push({query,s})
    check(seen===1,'Expected one live contact mesh')
    healthy()
    read(next)
    s.error=compare(key)
    return s
  }
  data.warmup=['stock','clone','mark','live','frozen','stock'].map(k=>replay(k))
  data.arms=['clone','mark','frozen','live'].map(key=>({key,pairs:[]}))
  for(let i=0;i<rounds;i++){
    const order=data.arms.slice()
    if(i&1)order.reverse()
    for(const a of order){
      const rev=(i+data.arms.indexOf(a))&1
      a.pairs.push((rev?[a.key,'stock','stock',a.key]:['stock',a.key,a.key,'stock']).map(key=>replay(key,true)))
    }
  }
  replay('stock')
  intercept(null)
  gl.activeTexture(gl.TEXTURE0+unit)
  check(gl.getParameter(gl.TEXTURE_BINDING_2D_ARRAY)===record,'Payload binding lost')
  gl.bindTexture(array,null)
  gl.activeTexture(previous)
  gl.deleteTexture(record)
  gl.deleteVertexArray(screenVAO)
  buffers.forEach(f=>gl.deleteFramebuffer(f))
  objects.forEach(p=>gl.deleteProgram(p))
  healthy()
  data.restored=true
  data.pending=queries.length
}
