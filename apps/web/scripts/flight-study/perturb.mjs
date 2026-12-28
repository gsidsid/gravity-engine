// Diagnostic perturbations. Never use these results as player FPS.
export function perturb(kind){
  const glp=WebGL2RenderingContext.prototype
  const facts=window.__startup={kind,draws:0,changed:0,programs:[],shaders:[],events:[],losses:[]}
  const now=()=>Math.round(performance.now())
  const sources=new WeakMap(),known=new WeakMap(),faces=new WeakMap()
  let current,fb=null,armed=false
  const wrap=(method,fn)=>{const real=glp[method];glp[method]=function(...a){return fn(this,real,a)}}
  const stamp=(...ev)=>{if(facts.events.length<650)facts.events.push([now(),...ev])}
  function state(){
    const el=document.querySelector('#space')
    return [el?.dataset?.launch,el?.dataset?.scenery,window.__flightStudy?.frames?.length]
  }
  window.addEventListener('webglcontextlost',e=>facts.losses.push([now(),e.statusMessage,...state()]),true)
  wrap('shaderSource',(gl,fn,[s,src])=>{
    const tile=/^#define TILED\b/m.test(src)
    const contact=/^#define CONTACT_GROUND\b/m.test(src)
    if(tile||contact){
      const type=tile?'tile':'contact'
      const id=type+(src.includes('#define DUNE_TILE')?' sand':src.includes('#define NO_DESERT_TILE')?' dry':src.includes('#define WARM_TILE')?' hot':'')
      sources.set(s,id)
      facts.shaders.push([id,src.length,now()])
      if(kind==='trivial'&&src.length>100000){
        const k=src.lastIndexOf('void main(')
        if(k<0)throw Error('Missing shader main')
        src=src.slice(0,k)+'void main(){discard;}'
        facts.changed++
      }
    }
    return fn.call(gl,s,src)
  })
  wrap('attachShader',(gl,fn,[p,s])=>{
    const meta=sources.get(s)
    if(meta&&!known.has(p)){
      const entry={name:meta,index:facts.programs.length,calls:0}
      known.set(p,entry)
      facts.programs.push(entry)
    }
    return fn.call(gl,p,s)
  })
  wrap('useProgram',(gl,fn,[p])=>{current=known.get(p);return fn.call(gl,p)})
  wrap('bindFramebuffer',(gl,fn,[point,f])=>{if(point!==gl.READ_FRAMEBUFFER)fb=f;return fn.call(gl,point,f)})
  wrap('framebufferTexture2D',(gl,fn,a)=>{
    if(fb&&a[0]!==gl.READ_FRAMEBUFFER&&a[1]===gl.COLOR_ATTACHMENT0)
      faces.set(fb,a[2]>=gl.TEXTURE_CUBE_MAP_POSITIVE_X&&a[2]<=gl.TEXTURE_CUBE_MAP_NEGATIVE_Z)
    return fn.apply(gl,a)
  })
  for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
    wrap(name,(gl,fn,a)=>{
      const cube=!!faces.get(fb)
      facts.draws++
      if(current){
        const key=cube?'cube':'screen'
        if(!current[key]){
          current[key]=now();stamp('first',current.index,key,...state())
        }
        current.calls++
      }
      if(!window.__routeLog?.ready){
        // Vary only the initial draw costs, retain normal KHR linking and all allocations.
        if((kind==='nocube'&&cube)||(kind==='nodraw'&&current)){
          facts.changed++
          return
        }
        if(kind==='tiny'&&current){
          const saved=gl.isEnabled(gl.SCISSOR_TEST)
          const rect=saved&&gl.getParameter(gl.SCISSOR_BOX)
          gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,1,1)
          const result=fn.apply(gl,a)
          if(rect)gl.scissor(...rect)
          else gl.disable(gl.SCISSOR_TEST)
          facts.changed++
          return result
        }
      }else if(!armed){
        armed=true
        stamp('restored full draw path',facts.changed)
      }
      return fn.apply(gl,a)
    })
  }
  if(kind==='serial'){
    const ext=glp.getExtension
    glp.getExtension=function(name){return name==='KHR_parallel_shader_compile'?null:ext.call(this,name)}
  }
  if(kind==='flush'){
    let recent
    wrap('drawElements',(gl,fn,a)=>{
      const result=fn.apply(gl,a)
      if(current&&!window.__routeLog?.ready&&recent!==current){
        recent=current
        gl.finish()
        stamp('finish',current.index)
        facts.changed++
      }
      return result
    })
  }
}
