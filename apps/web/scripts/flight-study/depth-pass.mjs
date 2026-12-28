// Includes the extra traversal, draw calls and depth fill in the measured
// sample. Only the instrumented tab has this branch. All samples share the
// exact vertex shader, offsets, aperture test and main material program.
export function installPrepass(scope){
  const need=(ok,why)=>{if(!ok)throw Error(why)}
  need(['ground','contact','tiles'].includes(scope),'Unknown depth pass')
  function variant(s){
    if(!s.includes('vec3 p=landPoint;')||!s.includes('lumenNormal')||
       !/^#define\s+(?:TILED|CONTACT_GROUND)\b/m.test(s))return
    const first=s.match(/\b(\w+)\s*=\s*glimpse\.a>0\.\?seenAround\(\):vec4\(0\.\);/)
    const anchor='sown=uint(landed);'
    need(first&&s.split(anchor).length===2&&s.split('vec2 lots(ivec2 c){').length===2&&
      !s.slice(s.indexOf(anchor)).includes('discard;')&&!s.includes('gl_FragDepth='),'Unrecognized ground output or discard')
    return s.replace('vec2 lots(ivec2 c){','uniform highp int prefillStudy;\nvec2 lots(ivec2 c){')
      .replace(anchor,'if(prefillStudy!=0){lumenNormal=vec4(0.);lumenBase=vec4(0.);lumenMeta=vec4(0.);'+first[1]+'=vec4(0.);return;}\n  '+anchor)
  }
  if(typeof window==='undefined')return variant
  const proto=WebGL2RenderingContext.prototype
  const source=proto.shaderSource,attach=proto.attachShader
  const patches=new WeakSet(),programs=new WeakSet()
  proto.shaderSource=function(shader,text){
    const code=variant(text)
    if(code)patches.add(shader)
    return source.call(this,shader,code??text)
  }
  proto.attachShader=function(program,shader){
    if(patches.has(shader))programs.add(program)
    return attach.call(this,program,shader)
  }
  window.__terrainDepth=({scene,group,engine,gl,report})=>{
    const stats=report.prepass={scope,samples:[]}
    const uniforms=new Map(),used=new Set()
    const use=gl.useProgram
    let pass,active
    gl.useProgram=function(p){
      use.call(gl,p)
      active=p
      if(pass&&p&&programs.has(p)&&!used.has(p)){
        if(!uniforms.has(p))uniforms.set(p,gl.getUniformLocation(p,'prefillStudy'))
        need(uniforms.get(p),'No prepass uniform')
        gl.uniform1i(uniforms.get(p),1)
        used.add(p)
      }
    }
    const draw=gl.drawElements
    gl.drawElements=function(...args){
      if(pass){
        need(used.has(active)&&args[0]===gl.TRIANGLES,'Unexpected draw in terrain prepass')
        pass.calls++
        pass.indices+=args[1]
      }
      return draw.apply(gl,args)
    }
    return ()=>{
      const start=performance.now(),q=group._opaqueSubMeshes
      pass={calls:0,indices:0,parts:0,programs:0}
      stats.samples.push(pass)
      engine.setColorWrite(false)
      engine.applyStates()
      try{
        for(let i=0;i<q.length;i++){
          const part=q.data[i],m=part.getMesh(),tile=m.name.startsWith('Ground '),contact=m.name==='Contact surface'
          if(!(tile&&scope!=='contact'||contact&&scope!=='tiles'))continue
          need(!part.getMaterial().disableDepthWrite,'Non-writing terrain')
          pass.parts++
          part.render(false)
        }
        need(pass.calls===pass.parts&&pass.indices>0&&used.size>0,'Missing terrain draw')
      }finally{
        pass.programs=used.size
        for(const program of used){
          use.call(gl,program)
          gl.uniform1i(uniforms.get(program),0)
        }
        used.clear()
        engine.setColorWrite(true)
        engine.applyStates()
        scene.resetCachedMaterial()
        engine.wipeCaches(true)
        pass.submitMs=performance.now()-start
        pass=undefined
      }
    }
  }
}
export function verifyDepth({prepass:p,rounds,samples},scope){
  if(!p||p.scope!==scope||p.samples.length!==1+2*rounds||
     p.samples.length!==samples.filter(s=>s.arm==='primed').length||
     p.samples.some(s=>s.calls!==s.parts||s.calls!==p.samples[0].calls||!(s.calls>0)||
      !(s.indices>0)||s.indices!==p.samples[0].indices||!(s.programs>0&&s.submitMs>=0)))
    throw Error('Incomplete depth prepass')
}
