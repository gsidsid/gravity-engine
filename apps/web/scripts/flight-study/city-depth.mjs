// Optional treatment for hidden-cost.mjs. Runs in a terminal renderer page.
// Render exactly the opaque parts from this camera. Keep their actual vertex
// shader, world transforms, instance streams, curvature and depth state, but
// replace all material work with a constant fragment and mask colour writes.
export function installCityDepth(scope,depthReader){
  const need=(ok,message)=>{if(!ok)throw Error(message)}
  const scopes={walls:['WALL_PANES'],profiles:['WALL_PANES','PROFILE_PANES'],
    opaqueCity:['WALL_PANES','PROFILE_PANES','other'],skyline:['CITY_SHAPES']}
  need(Object.hasOwn(scopes,scope),'Unknown city prepass')
  const flag=(text,key)=>new RegExp('^\\s*#define[ \\t]+'+key+'(?:[ \\t]+1)?[ \\t]*\\r?$','m').test(text)
  function select(vs,fs){
    if(!['CITY_OPAQUE','CITY_COVER','THIN_INSTANCES','LUMEN'].every(k=>flag(fs,k)&&flag(vs,k)))return
    if(/\b(discard|gl_FragDepth\w*|gl_SampleMask\w*)\b/.test(fs)||
      /^\s*#define\s+(?:MULTIVIEW|MOTOR_TRACTION|CLIPPLANE\d*|LOGARITHMICDEPTH|ALPHATEST|MORPHTARGETS)\b/m.test(vs+'\n'+fs))return
    const kinds=['WALL_PANES','PROFILE_PANES','CITY_SHAPES'].filter(k=>flag(fs,k)||flag(vs,k))
    const kind=kinds[0]??'other'
    if(kinds.length>1||kinds.length&&!(flag(fs,kind)&&flag(vs,kind))||!scopes[scope].includes(kind))return
    need(/worldPos\.y\s*-=\s*fall\s*\(/.test(vs)&&/\bgl_Position\s*=/.test(vs),'Missing city projection')
    return kind
  }
  function eligible(mesh,kind){
    const m=mesh.metadata
    return !!(kind&&m?.city&&m.streetInstances&&m.daylight&&!m.cityEntry&&
      (!!m.cityShapes===(kind==='CITY_SHAPES'))&&(kind!=='WALL_PANES'||m.streetWall)&&
      mesh.hasThinInstances&&mesh.isVisible&&mesh.isEnabled()&&mesh.visibility===1)
  }
  const blank='#version 300 es\nprecision highp float;\n'+
    [0,1,2,3].map(i=>'layout(location='+i+') out vec4 target'+i+';').join('\n')+
    '\nvoid main(){target0=target1=target2=target3=vec4(0.);}\n'
  function compare(a,b){
    need(a.byteLength===b.byteLength&&a.byteLength&&a.byteLength%4===0,'Wrong depth dimensions')
    const before=new Uint32Array(a.buffer,a.byteOffset,a.byteLength/4)
    const after=new Uint32Array(b.buffer,b.byteOffset,b.byteLength/4)
    const z=new Float32Array(a.buffer,a.byteOffset,before.length)
    let covered=0,changed=0
    for(let i=0;i<before.length;i++){
      need(z[i]>=0&&z[i]<=1,'Invalid city depth')
      if(z[i]<1)covered++
      if(before[i]!==after[i])changed++
    }
    return {covered,changed}
  }
  if(typeof window==='undefined')return {select,eligible,blank,compare}
  // Babylon deletes the attached shaders after linking. Save only the
  // sources of eligible programs, without changing a byte at launch.
  const proto=WebGL2RenderingContext.prototype,source=proto.shaderSource,attach=proto.attachShader
  const sources=new WeakMap(),linked=new WeakMap()
  proto.shaderSource=function(shader,text){
    if(flag(text,'CITY_OPAQUE'))sources.set(shader,text)
    return source.call(this,shader,text)
  }
  proto.attachShader=function(program,shader){
    const code=sources.get(shader)
    if(code){
      const pair=linked.get(program)??{}
      pair[code.includes('gl_Position')?'vs':'fs']=code
      linked.set(program,pair)
    }
    return attach.call(this,program,shader)
  }

  window.__terrainDepth=({scene,lumen,group,engine,gl,report})=>{
    const stats=report.prepass={scope,programs:[],samples:[]}
    const stock=gl.getParameter(gl.CURRENT_PROGRAM)
    const read=depthReader(gl,lumen.targets.w,lumen.targets.h)
    const programs=new Map(),parts=[],locations=new WeakMap()
    const use=gl.useProgram.bind(gl)
    let active=stock
    // Link once outside the timed loop. Nothing extends the lifetime of
    // this diagnostic page beyond the sampled camera and its replays.
    function twin(p,{vs},kind){
      const next=gl.createProgram()
      for(const [type,code] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,blank]]){
        const shader=gl.createShader(type)
        source.call(gl,shader,code)
        gl.compileShader(shader)
        need(gl.getShaderParameter(shader,gl.COMPILE_STATUS),gl.getShaderInfoLog(shader))
        attach.call(gl,next,shader)
        gl.deleteShader(shader)
      }
      for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_ATTRIBUTES);i++){
        const {name}=gl.getActiveAttrib(p,i)
        gl.bindAttribLocation(next,gl.getAttribLocation(p,name),name)
      }
      gl.linkProgram(next)
      need(gl.getProgramParameter(next,gl.LINK_STATUS),gl.getProgramInfoLog(next))
      for(let i=0;i<gl.getProgramParameter(next,gl.ACTIVE_ATTRIBUTES);i++){
        const {name}=gl.getActiveAttrib(next,i)
        need(gl.getAttribLocation(p,name)===gl.getAttribLocation(next,name),'Different VAO input '+name)
      }
      for(let i=0;i<gl.getProgramParameter(next,gl.ACTIVE_UNIFORM_BLOCKS);i++){
        const name=gl.getActiveUniformBlockName(next,i),prior=gl.getUniformBlockIndex(p,name)
        const size=(program,index)=>gl.getActiveUniformBlockParameter(program,index,gl.UNIFORM_BLOCK_DATA_SIZE)
        need(prior!==gl.INVALID_INDEX&&size(p,prior)>=size(next,i),'Different uniform block '+name)
        gl.uniformBlockBinding(next,i,gl.getActiveUniformBlockParameter(p,prior,gl.UNIFORM_BLOCK_BINDING))
      }
      const slots=[]
      for(let i=0;i<gl.getProgramParameter(next,gl.ACTIVE_UNIFORMS);i++){
        const {name,size,type}=gl.getActiveUniform(next,i)
        const to=gl.getUniformLocation(next,name)
        if(!to)continue // UBO
        const from=gl.getUniformLocation(p,name)
        need(from&&size===1,'Unknown vertex uniform '+name)
        const value=gl.getUniform(p,from)
        const key=type===gl.FLOAT_MAT4?'uniformMatrix4fv':type===gl.FLOAT?'uniform1f':
          type===gl.FLOAT_VEC4?'uniform4fv':type===gl.FLOAT_VEC3?'uniform3fv':type===gl.FLOAT_VEC2?'uniform2fv':
          type===gl.SAMPLER_2D||type===gl.INT?'uniform1i':null
        need(key,'Unexpected uniform type '+name+'/'+type)
        slots.push({name,to,write:[gl[key],type===gl.FLOAT_MAT4?[false,value]:[value]]})
      }
      const index=programs.size
      stats.programs.push({kind,uniforms:slots.map(s=>s.name),vs:vs.length,fs:blank.length})
      return {next,slots,index}
    }
    const queue=group._opaqueSubMeshes
    for(let i=0;i<queue.length;i++){
      const part=queue.data[i],effect=part.effect,p=effect?.getPipelineContext()?.program
      const pair=linked.get(p)
      if(!pair?.vs||!pair?.fs)continue
      if(!pair.checked){
        pair.kind=select(pair.vs,pair.fs)
        pair.checked=true
      }
      const mesh=part.getMesh(),kind=pair.kind
      if(!eligible(mesh,kind))continue
      const material=part.getMaterial()
      need(material&&!material.disableDepthWrite&&!material.disableColorWrite&&part.indexCount>0&&
        !material.needAlphaBlendingForMesh(mesh)&&part.getRenderingMesh()===mesh,'Unsafe city draw '+mesh.name)
      const copy=programs.get(p)??twin(p,pair,kind)
      programs.set(p,copy)
      for(const slot of copy.slots){
        const location=effect.getUniform(slot.name)
        need(location,'Missing live Babylon uniform '+slot.name)
        locations.set(location,slot)
      }
      parts.push({p,part,copy,kind,mesh})
    }
    need(parts.length,'No eligible opaque city draws for '+scope)
    // Current Babylon effects write ordinary uniforms as well as UBOs.
    // A cached material need not write every uniform on every bind. Keep
    // the latest value across *both* arms and transfer changes on demand.
    for(const key of ['uniformMatrix4fv','uniform1f','uniform1i','uniform1iv','uniform1fv',
      'uniform2f','uniform2fv','uniform3f','uniform3fv','uniform4f','uniform4fv']){
      const raw=gl[key]
      gl[key]=function(loc,...args){
        const slot=locations.get(loc)
        if(slot)slot.write=[raw,args.map(v=>v?.slice?v.slice():v)]
        return raw.call(this,loc,...args)
      }
    }
    gl.useProgram=function(p){active=p;return use(p)}
    let pass,item,minimal=false
    const mask=gl.colorMask.bind(gl)
    let masked=false
    gl.colorMask=function(...values){
      masked=values.every(v=>!v)
      return mask(...values)
    }
    const original=gl.drawElementsInstanced.bind(gl)
    for(const name of ['drawElements','drawArrays','drawArraysInstanced','drawRangeElements']){
      const raw=gl[name]
      gl[name]=function(...args){
        need(!pass,'Unexpected city prepass entry point '+name)
        return raw.apply(this,args)
      }
    }
    gl.drawElementsInstanced=function(...args){
      if(!pass)return original(...args)
      const [mode,count,,offset,copies]=args
      need(item&&active===item.p&&lumen.drawing&&lumen.wide&&masked&&engine.getColorWrite()&&
        engine._currentRenderTarget===lumen.targets.main&&mode===gl.TRIANGLES&&count>0&&
        copies>0&&copies===item.mesh.thinInstanceCount,'Unexpected city seed draw')
      pass.calls++
      pass.indices+=count*copies
      pass.copies+=copies
      const family=pass.families[item.kind]??={calls:0,copies:0,indices:0}
      family.calls++
      family.copies+=copies
      family.indices+=count*copies
      pass.sequence.push([item.mesh.uniqueId,item.copy.index,count,args[2],offset,copies])
      if(!minimal)return original(...args)
      const {next,slots}=item.copy
      use(next)
      try{
        for(const slot of slots)if(slot.write){
          const [write,values]=slot.write
          write.call(gl,slot.to,...values)
          slot.write=undefined
        }
        return original(...args)
      }finally{use(active)}
    }
    const render=lean=>{
      const start=performance.now()
      minimal=lean
      pass={calls:0,copies:0,indices:0,parts:parts.length,programs:programs.size,families:{},sequence:[]}
      // StandardMaterial recompiles and changes DEPTHPREPASS when Babylon's
      // logical color-write flag is false. Retain the production draw and
      // change only the physical mask, checking it at each submission.
      need(engine.getColorWrite(),'Unexpected logical color mask')
      engine.applyStates()
      gl.colorMask(false,false,false,false)
      try{
        for(item of parts){
          const before=pass.calls
          item.part.render(false)
          need(pass.calls===before+1,'Expected one draw per opaque street part')
        }
        return pass
      }finally{
        item=undefined
        gl.colorMask(true,true,true,true)
        scene.resetCachedMaterial()
        engine.wipeCaches(true)
        pass.submitMs=performance.now()-start
        pass=undefined
      }
    }
    // Confirm that the treatment seeds precisely the same depth as its
    // selected stock surfaces, even where the rest of the city will later
    // hide mistakes. The outer harness independently checks all 5 outputs.
    const capture=lean=>{
      scene.resetCachedMaterial()
      engine.wipeCaches(true)
      gl.depthMask(true)
      gl.clearBufferfv(gl.DEPTH,0,[1])
      const run=render(lean)
      const image=new Uint8Array(lumen.targets.w*lumen.targets.h*4)
      read(image)
      need(!gl.isContextLost()&&!gl.getError(),'City proof GL error')
      return {run,image}
    }
    const full=capture(false),seed=capture(true)
    const proof=compare(full.image,seed.image)
    stats.reference=full.run
    stats.seed=seed.run
    stats.depth=proof
    need(proof.covered>0&&!proof.changed,'Empty or different isolated city depth')
    need(JSON.stringify(full.run.sequence)===JSON.stringify(seed.run.sequence),'Different seed draws')
    return ()=>{stats.samples.push(render(true))}
  }
}

export function verifyCityDepth({prepass:p,rounds,samples},scope){
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
  const bad=()=>{throw Error('Unverified city prepass')}
  if(!p||p.scope!==scope||!(p.depth?.covered>0)||p.depth.changed!==0||
     !p.programs?.length||p.samples?.length!==1+2*rounds||
     p.samples.length!==samples.filter(s=>s.arm==='primed').length)bad()
  for(const s of [p.reference,p.seed,...p.samples]){
    if(!s?.calls||s.parts!==s.calls||s.calls!==s.sequence?.length||s.programs!==p.programs.length||
      !Number.isFinite(s.submitMs)||s.submitMs<0||!equal(s.sequence,p.reference.sequence)||
      !equal(s.families,p.reference.families))bad()
    let indices=0,copies=0
    for(const [id,i,n,,offset,k] of s.sequence){
      if(!(Number.isInteger(id)&&p.programs[i]&&n>0&&n%3===0&&k>0&&offset>=0))bad()
      indices+=n*k
      copies+=k
    }
    if(s.indices!==indices||s.copies!==copies)bad()
  }
}
