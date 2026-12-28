// Diagnostic only. Reuse the original draw and stock appearance in the game.
// All shader substitutions draw into a disposable copy of its depth target.
// Reconstruct the earlier radius path from the live compiled source. Keep
// Babylon conversion, macros and the original vertex shader in every lane.
export function crownControl(source,kind='prior'){
  const once=re=>{
    const matches=[...source.matchAll(re)]
    if(matches.length!==1)throw Error('Changed crown hull source '+re+' '+matches.length)
    return matches[0][0]
  }
  const profile=once(/vec3\s+crownProfile\(float h\)\s*\{[^;]*;\s*\}/g)
  const sample=once(/textureLod\(habits,[^;]*?h\/crownSpan\.x\),0\.\)\.rgb/g)
  const veto=once(/if\(least>reach_\+edge_\+\.001&&bare_>1\.02\*crownTrunk\+\.5\*crownFoot\+\.001\)\s*discard;/g)
  const entry=once(/if\(crownFoot>=\.05&&crownBare==0\.&&crownOwn\.x<\.5\)\s*\{[^}]*\}/g)
  if(kind==='marker')return source.replace(veto,veto.replace('discard;',
    '{gN=vec3(0.,1.,0.);gTone=vec3(.92,.12,.51);return;}'))
  if(kind==='bound')return source.replace(entry,'')
  if(kind!=='prior')throw Error('Unknown canopy control')
  const signature=once(/vec2\s+crownAtSide\(float turn_,float h,vec3 mean\)/g)
  const whorl=once(/float\s+whorl=lumps\(/g)
  const first=once(/float\s+least=length\(here\.xz\),rag=0\.,knot=0\.;[\s\S]*?float\s+side_=turnOf\(here\);/g)
  const found=once(/crownAtSide\(side_,here\.y,mean\)/g)
  const second=once(/vec3\s+profile=crownOwn\.x>[\s\S]*?vec2\s+k=crownAtSide\(turnOf\(p\),p\.y,profile\);/g)
  return source.replace(profile,'').replace(signature,'vec2 crownAtSide(float turn_,float h)')
    .replace(whorl,'vec3 mean='+sample+';\n    '+whorl)
    .replace(first,'float least=length(here.xz),side_=turnOf(here),rag=0.,knot=0.;')
    .replace(found,'crownAtSide(side_,here.y)').replace(second,'vec2 k=crownAtSide(turnOf(p),p.y);')
}
export function entrySource(source,marker=false){
  if(source.includes('crownProfile('))source=crownControl(source)
  const once=pattern=>{
    const all=[...source.matchAll(pattern)]
    if(all.length!==1)throw Error('Changed crown fragment source '+pattern+' '+all.length)
    return all[0][0]
  }
  const tex=once(/textureLod\(habits,[^;]*?h\/crownSpan\.x\),0\.\)\.rgb/g)
  const sample=once(/vec2\s+k\s*=\s*crownAtSide\(turnOf\(p\),p\.y\)\s*;/g)
  const pose=once(/void\s+pose\(\s*\)\s*\{/g)
  const call=once(/if\(crownTree>\.5\)\{\s*pose\(\);/g)
  for(const text of ['if(g>=0.||crownFoot>.03)break;', 'crownFine=1.-smoothstep(.012,.04,crownFoot);',
    '1.-smoothstep(.02,.05,crownFoot);','1.-crownBare*mix(.72,.5,','+.8-.5*sparse)'])
    if(!source.replace(/\s/g,'').includes(text))throw Error('Missing crown predicate '+text)
  // At this footprint the first iteration always exits, rag and mass
  // vanish, and .8-.5*sparse >= .3 so sparse attenuation is exactly one.
  // A bare crown still needs the new radius, a measured one its own texel.
  const body=tex.replace('h/crownSpan.x','p.y/crownSpan.x')
  const trial=source.replace(sample,`
    if(crownFoot>=.05&&crownBare==0.&&crownOwn.x<.5){
      here=p;
      found.y=(${body}).z;
      ${marker?'probeEntered=true;':''}
      break;
    }
    ${sample}`)
  if(!marker)return trial
  // Positive proof only. Remove pixels surviving the optimized path to
  // measure whether it was observable in the selected camera.
  return trial.replace(pose,'bool probeEntered=false;\n'+pose).replace(call,call+'if(probeEntered)discard;')
}

export function replayOrder(arms,ordinal){
  const n=arms.length,begin=Math.floor(ordinal/2)%n
  const rotated=arms.slice(begin).concat(arms.slice(0,begin))
  return ordinal%2?rotated.reverse():rotated
}

export function installCost(options,entrySource,canopyVariant,replayOrder,depthReader,compareSurfaces,crownControl){
  const api=WebGL2RenderingContext.prototype,source=api.shaderSource,attach=api.attachShader
  const draw=api.drawElementsInstanced
  const strings=new WeakMap(),programs=new WeakMap(),compiled=new WeakMap()
  const trace=window.__canopyCost={frames:[],errors:[],pending:0,programs:[],warm:0}
  const check=(ok,s)=>{if(!ok)throw Error(s)}
  let driver,ext,copy,broken=false
  const pending=[]
  api.shaderSource=function(shader,s){
    if(s.includes('crownTree=crownBare')||s.includes('crownAtSide('))strings.set(shader,s)
    return source.call(this,shader,s)
  }
  api.attachShader=function(p,s){
    if(strings.has(s)){
      const text=strings.get(s),pair=programs.get(p)??{}
      pair[text.includes('crownTree=crownBare')?'v':'f']=text
      programs.set(p,pair)
    }
    return attach.call(this,p,s)
  }
  function variants(gl,p,{v,f}){
    check(v&&f,'Missing canopy stage')
    check(!gl.getProgramParameter(p,gl.ACTIVE_UNIFORM_BLOCKS),'Unmirrored uniform block')
    const attributes=[],uniforms=[]
    for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_ATTRIBUTES);i++){
      const {name}=gl.getActiveAttrib(p,i)
      if(!name.startsWith('gl_'))attributes.push([gl.getAttribLocation(p,name),name])
    }
    const kinds=new Map([[gl.FLOAT,'1f'],[gl.FLOAT_VEC2,'2fv'],[gl.FLOAT_VEC3,'3fv'],[gl.FLOAT_VEC4,'4fv'],
      [gl.INT,'1i'],[gl.BOOL,'1i'],[gl.FLOAT_MAT3,'Matrix3fv'],[gl.FLOAT_MAT4,'Matrix4fv'],
      [gl.SAMPLER_2D,'1i'],[gl.SAMPLER_2D_ARRAY,'1i'],[gl.UNSIGNED_INT_SAMPLER_2D,'1i'],[gl.SAMPLER_3D,'1i'],
      [gl.SAMPLER_CUBE,'1i']])
    for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
      const {name,size,type}=gl.getActiveUniform(p,i),kind=kinds.get(type)
      check(kind,'Unknown canopy uniform '+name+' '+type)
      for(let k=0;k<size;k++){
        const key=name.replace('[0]','['+k+']')
        const location=gl.getUniformLocation(p,key)
        check(location,'Missing uniform '+key)
        uniforms.push({key,location,kind})
      }
    }
    const shaders=new Map()
    function stage(type,text){
      if(shaders.has(text))return shaders.get(text)
      const s=gl.createShader(type)
      source.call(gl,s,text)
      gl.compileShader(s)
      check(gl.getShaderParameter(s,gl.COMPILE_STATUS),gl.getShaderInfoLog(s))
      shaders.set(text,s)
      return s
    }
    function program(vertex,fragment){
      const trial=gl.createProgram()
      attach.call(gl,trial,stage(gl.VERTEX_SHADER,vertex))
      attach.call(gl,trial,stage(gl.FRAGMENT_SHADER,fragment))
      for(const [at,name] of attributes)gl.bindAttribLocation(trial,at,name)
      gl.linkProgram(trial)
      check(gl.getProgramParameter(trial,gl.LINK_STATUS),gl.getProgramInfoLog(trial))
      for(const [at,name] of attributes)check(gl.getAttribLocation(trial,name)===at,'Changed attribute '+name)
      const locations=uniforms.map(({key})=>{
        const loc=gl.getUniformLocation(trial,key)
        check(loc,'Lost uniform '+key)
        return loc
      })
      return {trial,locations}
    }
    const prior=f.includes('crownProfile(')?crownControl(f):f
    const foot=options.hull?v:canopyVariant(v,'root'),entry=entrySource(prior)
    const lanes=options.hull?
      {control:program(v,f),prior:program(v,prior),entry:program(v,entry),bound:program(v,crownControl(f,'bound')),repeat:program(v,prior)}:
      {control:program(v,f),root:program(foot,f),entry:program(v,entry),both:program(foot,entry)}
    if(options.proof)lanes.marker=program(v,options.hull?crownControl(f,'marker'):entrySource(prior,true))
    for(const s of shaders.values())gl.deleteShader(s)
    trace.programs.push({attributes,uniforms:uniforms.length,vertex:v.length,fragment:f.length,
      root:foot.length,entry:entry.length})
    return {
      program:name=>lanes[name]?.trial??p,
      bind(){
        const values=uniforms.map(({location})=>gl.getUniform(p,location))
        for(const {trial,locations} of Object.values(lanes)){
          gl.useProgram(trial)
          locations.forEach((loc,i)=>{
            const k=uniforms[i].kind
            if(k.startsWith('Matrix'))gl['uniform'+k](loc,false,values[i])
            else gl['uniform'+k](loc,values[i])
          })
        }
      },
    }
  }
  function receiver(gl,w,h){
    const textures=[],old=gl.getParameter(gl.TEXTURE_BINDING_2D)
    const target=gl.createFramebuffer(),C=gl.COLOR_ATTACHMENT0
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,target)
    for(const [i,type] of [gl.RGBA16F,gl.RGBA8,gl.RGBA8,gl.RGBA8,gl.DEPTH_COMPONENT32F].entries()){
      const t=gl.createTexture()
      textures.push(t)
      gl.bindTexture(gl.TEXTURE_2D,t)
      gl.texStorage2D(gl.TEXTURE_2D,1,type,w,h)
      for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.NEAREST)
      gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER,i===4?gl.DEPTH_ATTACHMENT:C+i,gl.TEXTURE_2D,t,0)
    }
    gl.bindTexture(gl.TEXTURE_2D,old)
    gl.drawBuffers([C,C+1,C+2,C+3])
    check(gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,'Incomplete canopy proof surface')
    const readDepth=options.proof?depthReader(gl,w,h):null
    const colors=new Float32Array(4)
    function buffers(){
      return [new Float32Array(w*h*4),...Array.from({length:4},()=>new Uint8Array(w*h*4))]
    }
    return {target,w,h,images:options.proof?[buffers(),buffers()]:null,
      reset(original){
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER,original)
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,target)
        gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.DEPTH_BUFFER_BIT,gl.NEAREST)
        for(let i=0;i<4;i++)gl.clearBufferfv(gl.COLOR,i,colors)
      },
      read(image){
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER,target)
        for(let i=0;i<4;i++){
          gl.readBuffer(C+i)
          gl.readPixels(0,0,w,h,gl.RGBA,i===0?gl.FLOAT:gl.UNSIGNED_BYTE,image[i])
        }
        readDepth(image[4])
      },
      dispose(){
        for(const t of textures)gl.deleteTexture(t)
        gl.deleteFramebuffer(target)
      },
    }
  }
  window.__pollCanopy=()=>{
    if(!driver||!ext||broken)return
    if(driver.getParameter(ext.GPU_DISJOINT_EXT))trace.errors.push('Disjoint canopy timer')
    while(pending.length){
      const {query,row,name}=pending[0]
      if(!driver.getQueryParameter(query,driver.QUERY_RESULT_AVAILABLE))break
      row.ms[name]=driver.getQueryParameter(query,driver.QUERY_RESULT)/1e6
      driver.deleteQuery(query)
      pending.shift()
    }
    trace.pending=pending.length
  }
  function measure(gl,p,program,args,log,index){
    const [mode,count,type,offset,cards]=args
    check(mode===gl.TRIANGLES&&count===6&&offset===0&&cards>0&&
      (type===gl.UNSIGNED_SHORT||type===gl.UNSIGNED_INT),'Unknown canopy draw')
    const get=k=>gl.getParameter(k),D=gl.DRAW_FRAMEBUFFER,R=gl.READ_FRAMEBUFFER
    const fb=get(gl.DRAW_FRAMEBUFFER_BINDING),read=get(gl.READ_FRAMEBUFFER_BINDING)
    const [x,y,w,h]=get(gl.VIEWPORT),box=get(gl.SCISSOR_BOX)
    check(fb&&!x&&!y&&w&&h&&get(gl.SAMPLES)===0&&get(gl.DEPTH_BITS)===32,'Expected single-sample main target')
    check(gl.isEnabled(gl.DEPTH_TEST)&&get(gl.DEPTH_WRITEMASK)&&get(gl.COLOR_WRITEMASK).every(Boolean)&&
      ![gl.BLEND,gl.STENCIL_TEST,gl.SCISSOR_TEST,gl.RASTERIZER_DISCARD].some(k=>gl.isEnabled(k)),'Unexpected draw state')
    for(let i=0;i<4;i++)check(get(gl.DRAW_BUFFER0+i)===gl.COLOR_ATTACHMENT0+i,'Missing surface '+i)
    if(!driver){
      driver=gl
      if(!options.proof){
        ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
        check(ext,'No GPU timer')
      }
    }
    check(driver===gl,'Changed GL context')
    check(!gl.getError()&&!gl.isContextLost(),'Error before canopy replay')
    const row={index,sequence:log.sequence,mode:log.mode,w,h,cards,ms:{},changed:{}}
    const keys=options.hull?
      (options.proof?['stock','control','prior','entry','bound','marker']:
        replayOrder(['stock','prior','entry','bound','repeat','control'],trace.frames.length)):
      (options.proof?['stock','control','root','entry','both','marker']:
        replayOrder(['stock','onePixel','root','entry','both','control'],trace.frames.length))
    row.order=keys
    try{
      if(!compiled.has(p))compiled.set(p,variants(gl,p,program))
      const arms=compiled.get(p)
      if(!copy||copy.w!==w||copy.h!==h){
        copy?.dispose()
        copy=receiver(gl,w,h)
      }
      arms.bind()
      window.__pollCanopy()
      for(const name of keys){
        copy.reset(fb)
        gl.useProgram(arms.program(name))
        if(name==='onePixel'){
          gl.enable(gl.SCISSOR_TEST)
          gl.scissor(w>>1,h>>1,1,1)
        }
        const query=ext&&index?gl.createQuery():null
        if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
        try{draw.apply(gl,args)}finally{
          if(query){
            gl.endQuery(ext.TIME_ELAPSED_EXT)
            pending.push({query,row,name})
            trace.pending=pending.length
          }
        }
        if(name==='onePixel')gl.disable(gl.SCISSOR_TEST)
        if(options.proof&&index){
          const [ref,next]=copy.images
          copy.read(name==='stock'?ref:next)
          if(name==='stock'){
            let writes=0
            for(const v of new Uint32Array(ref[3].buffer))if(v)writes++
            row.writes=writes
          }else row.changed[name]=compareSurfaces(ref,next)
        }
      }
    }finally{
      gl.disable(gl.SCISSOR_TEST)
      gl.scissor(...box)
      gl.useProgram(p)
      gl.bindFramebuffer(D,fb)
      gl.bindFramebuffer(R,read)
    }
    check(!gl.getError()&&!gl.isContextLost(),'Error during canopy replay')
    if(index)trace.frames.push(row)
    else trace.warm++
  }
  // Babylon owns the active program. Never interpose its uniform uploads
  // or touch a real color/depth attachment. Unmeasured frames still draw.
  const use=api.useProgram,current=new WeakMap()
  api.useProgram=function(p){current.set(this,p);return use.call(this,p)}
  api.drawElementsInstanced=function(...args){
    const gl=this,p=current.get(gl),program=programs.get(p)
    const log=window.__routeLog,index=log?.frames?.length
    if(program&&!broken&&log?.startup?.warm&&!log.done&&index%options.sample===0){
      try{
        check(gl.getParameter(gl.CURRENT_PROGRAM)===p,'Stale program binding')
        measure(gl,p,program,args,log,index)
      }catch(e){
        broken=true
        trace.errors.push(String(e.stack??e))
      }
    }
    return draw.apply(gl,args)
  }
}
