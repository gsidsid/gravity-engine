// Install before the first WebGL program is linked. Time the actual draw
// consumed by the rest of the renderer, only once per displayed frame.
// Repeating opaque writes to one tile can give unrealistically cheap times.
// No readPixels, gl.finish, alternate targets or extra draws.
export function watchResolve() {
  const proto=WebGL2RenderingContext.prototype
  const link=proto.linkProgram, bind=proto.useProgram
  const programs=new WeakMap(), active=new WeakMap()
  const timers=[],seen=new Set()
  let gl,ext
  const state=window.aaCost={samples:[]}
  proto.linkProgram=function(program){
    const result=link.call(this,program)
    const source=this.getAttachedShaders(program)?.find(s=>this.getShaderParameter(s,this.SHADER_TYPE)===this.FRAGMENT_SHADER)
    if(!source)return result
    const text=this.getShaderSource(source)
    const name=text.includes('pastAt(')&&text.includes('foliage=0.')?'temporal'
      :text.includes('fxaaQualitySubpix')&&text.includes('vec2 texelSize=1./full;')?'fxaa'
      :text.includes('void main(){outColor=textureLod(lit,vUV,0.);}')?'linear'
      :text.includes('ivec2 p=2*ivec2(gl_FragCoord.xy);')&&text.includes('pow(sum*.25')?'ssaa':''
    if(name)programs.set(program,name)
    return result
  }
  proto.useProgram=function(program){
    active.set(this,programs.get(program))
    return bind.call(this,program)
  }
  for(const name of ['drawElements','drawArrays']){
    const draw=proto[name]
    proto[name]=function(...args){
      const arm=active.get(this), index=window.__flightPhase-34
      if(!arm||!(index>=23 && index<=126)||this.canvas.dataset?.state!=='ready')return draw.apply(this,args)
      if(!gl){
        gl=this
        ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
        if(!ext)throw Error('No GPU timer support')
        gl.getParameter(ext.GPU_DISJOINT_EXT)
        state.viewport=[...gl.getParameter(gl.VIEWPORT)]
        state.method=arm
      }
      if(this!==gl||arm!==state.method||seen.has(index))throw Error('Multiple resolves on frame '+index)
      const query=gl.createQuery()
      gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
      const result=draw.apply(gl,args)
      gl.endQuery(ext.TIME_ELAPSED_EXT)
      timers.push({index,query})
      seen.add(index)
      return result
    }
  }
  window.collectCost=async()=>{
    if(!gl)throw Error('Resolve was never timed')
    const until=performance.now()+5000
    while(timers.some(r=>!gl.getQueryParameter(r.query,gl.QUERY_RESULT_AVAILABLE))){
      if(gl.isContextLost()||performance.now()>until)throw Error('Missing or interrupted GPU timestamps')
      await new Promise(r=>setTimeout(r,10))
    }
    if(gl.getParameter(ext.GPU_DISJOINT_EXT))throw Error('Disjoint GPU clock')
    for(const {index,query} of timers){
      const ms=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6
      state.samples.push({index,ms})
      gl.deleteQuery(query)
    }
    if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL timing error')
    return state
  }
}
