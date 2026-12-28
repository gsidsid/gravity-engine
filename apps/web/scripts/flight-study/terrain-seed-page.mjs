// Study only. Preserve the launch programs unless explicitly measuring the
// cost of the tiles with a (deliberately wrong) flat material.
export function seedShader(fs,tiles=false){
  if(!fs.includes('vec3 p=landPoint;')||!fs.includes('void lumenSurface('))return
  const has=name=>new RegExp('^\\s*#define\\s+'+name+'\\b','m').test(fs)
  if(!has(tiles?'TILED':'CONTACT_GROUND'))return
  const main=/\bvoid\s+main\s*\(\s*(?:void)?\s*\)\s*\{/g
  const marker='sown=uint(landed);',parts=fs.split(marker)
  const color=fs.match(/(\w+)\s*=\s*glimpse\.a>0\.\?seenAround\(/)?.[1]
  const hole='if(p.x>aperture.x&&p.x<aperture.z&&p.z>aperture.y&&p.z<aperture.w)discard;'
  if(!color||parts.length!==2||parts[0].match(main)?.length!==1||
      /\bdiscard\b/.test((tiles?parts[0].replace(hole,''):parts[0])+parts[1])||
      /\b(gl_FragDepth\w*|gl_SampleMask\w*|trialSeed_)\b/.test(fs)||!tiles&&has('CUT'))
    throw Error('Unproven terrain coverage')
  const paint=tiles?'lumenBase=vec4(1.,0.,1.,1.);lumenMeta=vec4(0.,1.,1.,1.);':'lumenBase=vec4(0.);lumenMeta=vec4(0.);'
  return parts[0].replace(main,'uniform highp int trialSeed_;\n$&')+
    'if(trialSeed_!=0){lumenNormal=vec4(0.);'+paint+color+'=vec4(0.);return;}\n'+marker+parts[1]
}

export function captureSeed(shader,tiles){
  const proto=WebGL2RenderingContext.prototype,source=proto.shaderSource,attach=proto.attachShader
  const shaders=new WeakMap(),programs=new WeakMap()
  proto.shaderSource=function(s,text){
    if(/^\s*#define\s+CONTACT_GROUND\b/m.test(text))shaders.set(s,text)
    return source.call(this,s,tiles?shader(text,true)??text:text)
  }
  proto.attachShader=function(p,s){
    const text=shaders.get(s)
    if(text){
      const pair=programs.get(p)??{}
      pair[text.includes('vec3 p=landPoint;')?'fs':'vs']=text
      programs.set(p,pair)
    }
    return attach.call(this,p,s)
  }
  window.__seedProgram=p=>programs.get(p)
}

// Build programs only after the unmodified camera has rendered. The exact
// position code, current contact grid and height texture must be retained.
// The dynamic variant is the shape of the existing forest contact seed.
// The short variant lets the linker drop all unrelated vertex outputs.
export function linkSeed(gl,stock,shader,check){
  const {vs,fs}=window.__seedProgram(stock)??{}
  check(vs&&fs,'No captured ground pair')
  const branch=shader(fs)
  check(branch,'Missing verified contact shader')
  const flat='#version 300 es\nprecision highp float;\n'+
    [0,1,2,3].map(i=>'layout(location='+i+') out vec4 colour'+i+'_;').join('\n')+
    '\nvoid main(){colour0_=vec4(0.);colour1_=vec4(0.);colour2_=vec4(0.);colour3_=vec4(0.);}'
  const attr=new Map(),bindings=new Map()
  const kind=new Map([[gl.FLOAT,'1f'],[gl.FLOAT_VEC2,'2fv'],[gl.FLOAT_VEC3,'3fv'],[gl.FLOAT_VEC4,'4fv'],
    [gl.INT,'1i'],[gl.BOOL,'1i'],[gl.FLOAT_MAT3,'Matrix3fv'],[gl.FLOAT_MAT4,'Matrix4fv'],
    [gl.SAMPLER_2D,'1i'],[gl.UNSIGNED_INT_SAMPLER_2D,'1i'],[gl.SAMPLER_2D_ARRAY,'1i'],[gl.SAMPLER_3D,'1i']])
  const prev=gl.getParameter(gl.CURRENT_PROGRAM)
  for(let i=0;i<gl.getProgramParameter(stock,gl.ACTIVE_ATTRIBUTES);i++){
    const {name}=gl.getActiveAttrib(stock,i)
    if(!name.startsWith('gl_'))attr.set(name,gl.getAttribLocation(stock,name))
  }
  for(let i=0;i<gl.getProgramParameter(stock,gl.ACTIVE_UNIFORMS);i++){
    const {name,size,type}=gl.getActiveUniform(stock,i)
    check(kind.has(type),'Unsupported uniform '+name)
    for(let j=0;j<size;j++){
      const key=name.replace('[0]','['+j+']')
      const value=gl.getUniform(stock,gl.getUniformLocation(stock,key))
      bindings.set(key,{kind:kind.get(type),value})
    }
  }
  check(bindings.get('glimpse')?.value[3]===0&&!bindings.get('contactDepthOnly')?.value,'Wrong contact view')
  const info=[]
  function link(key,fragment){
    const began=performance.now(),p=gl.createProgram(),active=[]
    for(const [type,text] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fragment]]){
      const stage=gl.createShader(type)
      gl.shaderSource(stage,text)
      gl.compileShader(stage)
      check(gl.getShaderParameter(stage,gl.COMPILE_STATUS),key+' compile '+gl.getShaderInfoLog(stage))
      gl.attachShader(p,stage)
      gl.deleteShader(stage)
    }
    for(const [name,slot] of attr)gl.bindAttribLocation(p,slot,name)
    gl.linkProgram(p)
    check(gl.getProgramParameter(p,gl.LINK_STATUS),key+' link '+gl.getProgramInfoLog(p))
    check(!gl.getProgramParameter(p,gl.ACTIVE_UNIFORM_BLOCKS),'Unexpected uniform block')
    for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_ATTRIBUTES);i++){
      const {name}=gl.getActiveAttrib(p,i)
      if(!name.startsWith('gl_'))check(gl.getAttribLocation(p,name)===attr.get(name),'New attribute '+name)
    }
    gl.useProgram(p)
    for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
      const {name,size,type}=gl.getActiveUniform(p,i)
      active.push(name)
      for(let j=0;j<size;j++){
        const key=name.replace('[0]','['+j+']'),loc=gl.getUniformLocation(p,key)
        if(key==='trialSeed_'){gl.uniform1i(loc,1);continue}
        const b=bindings.get(key)
        check(b&&b.kind===kind.get(type),'Unbound '+key)
        if(b.kind.startsWith('Matrix'))gl['uniform'+b.kind](loc,false,b.value)
        else gl['uniform'+b.kind](loc,b.value)
      }
    }
    check(active.includes('terrain')&&active.includes('worldViewProjection')&&active.includes('contactShare')&&
       active.includes('contactBounds')&&active.includes('trialSeed_')===(key==='branch'),'Changed contact inputs '+active)
    info.push({key,active,ms:performance.now()-began})
    gl.useProgram(prev)
    return p
  }
  return {branch:link('branch',branch),short:link('short',flat),info}
}

export function seedHeld({scene,group,engine,lumen,gl,w,h,ids,report,healthy,check,clear,read,original,next,pack,
  signature,draw,compareSurfaces},shader,link,rounds,tiles){
  const contacts=[...ids.entries()].filter(([,x])=>x.label==='CONTACT_GROUND')
  check(contacts.length===1&&!report.productionSeeds.walls,'Expected one contact program and no wall seed')
  const [[stock,{id}]]=contacts,calls=signature.filter(r=>r[1]===id)
  const opaque=group._opaqueSubMeshes
  const parts=opaque.data.slice(0,opaque.length).filter(s=>s.getMesh().name==='Contact surface'&&s.indexCount)
  check(parts.length===1&&!parts[0].getMaterial().disableDepthWrite&&calls.length===1&&calls[0][0]==='drawElements'&&
    calls[0][2]===gl.LEQUAL&&calls[0][3]&&calls[0][4]&&calls[0][5],'Unsupported contact draw')
  const expected=calls[0].slice(6)
  const tileSwitch=[]
  for(const [p,{label}] of ids)if(tiles&&label==='TILED'){
    const loc=gl.getUniformLocation(p,'trialSeed_')
    check(loc&&gl.getUniform(p,loc)===0,'Missing tile switch')
    tileSwitch.push([p,loc])
  }
  check(!tiles||tileSwitch.length,'No tile programs')
  const programs=link(gl,stock,shader,check)
  const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const state=report.seed={timer:!!ext,contact:expected,programs:programs.info,tilePrograms:tileSwitch.length,
    beforeContact:signature.slice(0,signature.indexOf(calls[0])).filter(r=>[...ids.values()][r[1]].label==='TILED').length,
    samples:[],arms:[],pending:0}
  const queries=[],endpoint=new Float32Array(4)
  if(ext){
    check(!gl.getQuery(ext.TIME_ELAPSED_EXT,gl.CURRENT_QUERY),'Nested timer')
    gl.getParameter(ext.GPU_DISJOINT_EXT)
  }
  window.__seedDrain=async()=>{
    const end=performance.now()+30000
    while(queries.length&&performance.now()<end){
      await new Promise(resolve=>setTimeout(resolve,20))
      if(gl.isContextLost()||gl.getParameter(ext.GPU_DISJOINT_EXT)){state.disjoint=true;break}
      while(queries.length&&gl.getQueryParameter(queries[0].query,gl.QUERY_RESULT_AVAILABLE)){
        const {query,s}=queries.shift()
        s.gpu=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6
        gl.deleteQuery(query)
      }
    }
    state.pending=queries.length
    if(gl.isContextLost()||gl.getError())report.errors.push('GL error draining timers')
  }
  const originalDraw=gl.drawElements,originalUse=gl.useProgram,raw=WebGL2RenderingContext.prototype
  let active=null,selected=null,seen=0,calibrating=false
  gl.useProgram=function(p){selected=p;return originalUse.call(this,p)}
  gl.drawElements=function(...args){
    if(!active)return originalDraw.apply(this,args)
    check(selected===stock&&args.length===expected.length&&args.every((x,i)=>x===expected[i])&&!engine.getColorWrite(),'Changed depth mesh')
    seen++
    if(calibrating){
      const state={depth:gl.getParameter(gl.DEPTH_FUNC),test:gl.isEnabled(gl.DEPTH_TEST),
        mask:gl.getParameter(gl.DEPTH_WRITEMASK),offset:gl.getParameter(gl.POLYGON_OFFSET_UNITS),
        cull:gl.isEnabled(gl.CULL_FACE),blend:gl.isEnabled(gl.BLEND)}
      check(state.depth===gl.LEQUAL&&state.test&&state.mask&&!state.cull&&!state.blend&&
        gl.getParameter(gl.COLOR_WRITEMASK).every(x=>!x),'Bad depth state '+JSON.stringify(state))
    }
    raw.useProgram.call(gl,programs[active])
    try{return originalDraw.apply(this,args)}finally{raw.useProgram.call(gl,stock)}
  }
  function prime(which){
    seen=0
    scene.resetCachedMaterial()
    engine.setColorWrite(false)
    engine.applyStates()
    active=which
    try{parts[0].render(false)}finally{
      active=null
      engine.setColorWrite(true)
      engine.applyStates()
      scene.resetCachedMaterial()
      engine.wipeCaches(true)
    }
    if(lumen.wide){
      gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.NONE,gl.NONE,gl.NONE])
      lumen.wide=false
    }
    check(seen===1,'Missing contact depth draw')
  }
  // Verify the paid depth is present and identical on its own, before
  // allowing it to reject anything in a full material comparison.
  let reference=null
  calibrating=true
  for(const key of ['branch','short']){
    clear(false);prime(key);pack(next[4]);healthy()
    const rawZ=new Uint32Array(next[4].buffer),z=new Float32Array(next[4].buffer)
    const sceneZ=new Float32Array(original[4].buffer)
    let covered=0,tied=0
    for(let i=0;i<rawZ.length;i++){
      check(z[i]>=0&&z[i]<=1&&z[i]>=sceneZ[i],'Invalid seed depth at '+i)
      if(z[i]<1){covered++;if(z[i]===sceneZ[i])tied++}
      if(reference&&reference[i]!==rawZ[i])throw Error('Depth program mismatch at '+i)
    }
    check(covered&&tied,'No visible contact depth')
    if(!reference)reference=rawZ.slice()
    state[key]={covered,tied}
  }
  calibrating=false
  let marks=null
  function replay(key,timed=false){
    const cut=key==='tiles'||key==='primedTiles'
    if(tileSwitch.length){
      const prev=gl.getParameter(gl.CURRENT_PROGRAM)
      for(const [p,loc] of tileSwitch){gl.useProgram(p);gl.uniform1i(loc,Number(cut))}
      gl.useProgram(prev)
    }
    clear(false)
    healthy()
    const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,endpoint)
    sync()
    const query=timed&&ext?gl.createQuery():null
    const began=performance.now()
    if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
    try{
      if(key==='branch'||key==='short'||key==='primedTiles')prime(key==='primedTiles'?'short':key)
      draw()
    }finally{if(query)gl.endQuery(ext.TIME_ELAPSED_EXT)}
    const sent=performance.now()
    sync()
    const s={key,wall:performance.now()-began,submit:sent-began}
    if(query)queries.push({query,s})
    healthy()
    read(next)
    if(!cut){
      const delta=compareSurfaces(original,next)
      if(delta.some(Boolean))throw Error(key+' changed outputs '+delta)
    }else if(!marks){
      let n=0
      const before=new Uint32Array(original[3].buffer),after=new Uint32Array(next[3].buffer)
      for(let i=0;i<before.length;i++)if(before[i]!==after[i]){
        const k=i*4
        check(next[3][k+3]===255&&next[3][k+2]===255&&next[2][k]===255&&next[2][k+1]===0&&
          next[2][k+2]===255&&[1,5].includes(original[3][k+3]),'Unrecognized flat tile')
        n++
      }
      check(n&&compareSurfaces(original,next)[4]===0,'Missing tile response or changed depth')
      state.tiles=n
      marks=next.map(a=>a.slice())
    }else check(!compareSurfaces(marks,next).some(Boolean),'Flat tiles changed')
    return s
  }
  const arms=['noop','branch','short',...(tiles?['tiles','primedTiles']:[])]
  state.samples=['stock',...arms,'stock'].map(key=>replay(key))
  state.arms=arms.map(key=>({key,pairs:[]}))
  for(let i=0;i<rounds;i++){
    const order=state.arms.slice()
    if(i&1)order.reverse()
    for(const a of order){
      const rev=(i+state.arms.indexOf(a))&1
      a.pairs.push((rev?[a.key,'stock','stock',a.key]:['stock',a.key,a.key,'stock']).map(key=>replay(key,true)))
    }
  }
  replay('stock')
  gl.drawElements=originalDraw;gl.useProgram=originalUse
  gl.deleteProgram(programs.branch)
  gl.deleteProgram(programs.short)
  healthy()
  state.pending=queries.length
  state.restored=true
}
