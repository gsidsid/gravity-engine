// The probe stores film-encoded radiance. Integrate decoded and clamped
// radiance, not the six averaged face colours. One common set of weighted
// directions avoids basis changes at the edges of the octahedral map.
export function irradianceSource(text){
  function body(name){
    const i=text.indexOf(name)
    if(i<0)throw Error('Unknown probe shader near '+name)
    const a=text.indexOf('{',i)
    let depth=1
    for(let j=a+1;j<text.length;j++){
      if(text[j]==='{')depth++
      if(text[j]==='}'&&!--depth)return text.slice(i,j+1)
    }
    throw Error('Incomplete '+name)
  }
  const gain=text.match(/const float skyGain\s*=\s*[^;]+;/)?.[0]
  if(!gain)throw Error('Missing physical sky gain')
  const decode=['vec3 octDecode(','vec3 toneInverse(','vec3 pack(','vec3 unpack(',
    'vec3 adopt(','float luminance(','vec3 skyward('].map(body).join('\n')
  return `#version 300 es
precision highp float;
precision highp int;
layout(location=0) out vec4 light;
uniform float skyMips,shown;
uniform samplerCube sky;
${gain}
${decode}
void main(){
  vec3 n=octDecode((gl_FragCoord.xy-.5)/8.-1.);
  vec3 energy=vec3(0.);
  float total=0.;
  for(int i=0;i<192;i++){
    float y=1.-2.*(float(i)+.5)/192.;
    float angle=2.39996322973*float(i);
    vec2 xz=sqrt(max(0.,1.-y*y))*vec2(cos(angle),sin(angle));
    vec3 d=vec3(xz.x,y,xz.y);
    float weight=max(0.,dot(n,d));
    vec3 seen=max(vec3(0.),skyward(d,skyMips*.62)*skyGain);
    energy+=weight*seen*min(1.,6./max(.001,luminance(seen)));
    total+=weight;
  }
  light=vec4(energy/total,1.);
}`
}

// Untimed image experiment. Reuse the bound screen quad and its winding.
// A cube publishes only after all faces complete, alternating two textures.
export function irradiancePair(gl,program,cache){
  const D=gl.DRAW_FRAMEBUFFER,T=gl.TEXTURE_2D,at=gl.COLOR_ATTACHMENT0
  const out=gl.createTexture(),fbo=gl.createFramebuffer()
  const bound=gl.getParameter(gl.TEXTURE_BINDING_2D),prev=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)
  gl.bindTexture(T,out)
  gl.texStorage2D(T,1,gl.RGBA16F,17,17)
  gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texParameteri(T,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
  gl.texParameteri(T,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.bindFramebuffer(D,fbo)
  gl.framebufferTexture2D(D,at,T,out,0)
  if(gl.checkFramebufferStatus(D)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete irradiance map')
  gl.bindFramebuffer(D,prev)
  gl.bindTexture(T,bound)
  let energy
  const data=new Float32Array(4*17*17)
  return function use(trial,frame,draw){
    const active=gl.getParameter(gl.ACTIVE_TEXTURE)
    const read=k=>gl.getUniform(trial,gl.getUniformLocation(trial,k))
    const sky=read('sky'),mips=read('skyMips'),shown=read('shown'),slot=read('bouncePast')
    gl.activeTexture(gl.TEXTURE0+sky)
    const current=gl.getParameter(gl.TEXTURE_BINDING_CUBE_MAP)
    if(!current||!(mips>0))throw Error('No published radiance cube')
    const audit=cache(current,mips,shown)
    if(audit.changed){
      const target=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)
      const before=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
      const viewport=gl.getParameter(gl.VIEWPORT)
      try{
        gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
        gl.viewport(0,0,17,17)
        gl.useProgram(program)
        gl.uniform1i(gl.getUniformLocation(program,'sky'),sky)
        gl.uniform1f(gl.getUniformLocation(program,'skyMips'),mips)
        gl.uniform1f(gl.getUniformLocation(program,'shown'),shown)
        draw()
        gl.readPixels(0,0,17,17,gl.RGBA,gl.FLOAT,data)
        energy=0
        for(let i=0;i<data.length;i+=4){
          if(data[i+3]!==1)throw Error('Missing irradiance sample')
          energy+=data[i]+data[i+1]+data[i+2]
        }
        energy/=17*17*3
        if(!Number.isFinite(energy)||energy<=0)throw Error('Invalid irradiance map')
      }finally{
        gl.bindFramebuffer(D,target)
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER,before)
        gl.viewport(...viewport)
        gl.useProgram(trial)
      }
    }
    frame.probe={...audit,energy}
    gl.activeTexture(gl.TEXTURE0+slot)
    const input=gl.getParameter(gl.TEXTURE_BINDING_2D)
    gl.bindTexture(T,out)
    gl.activeTexture(active)
    try{draw()}
    finally{
      gl.activeTexture(gl.TEXTURE0+slot)
      gl.bindTexture(T,input)
      gl.activeTexture(active)
    }
  }
}

// Two alternating targets publish complete observations. Track the actual
// WebGL texture, including replacement after allocation. A return to an old
// id must recompute because that texture now contains a different chart.
export function probeCache(){
  let last,writes=0,hits=0,next=0
  const ids=new WeakMap()
  return function sample(cube,levels,shown){
    if(!cube||!Number.isFinite(levels+shown)||levels<0)throw Error('Invalid observation')
    if(!ids.has(cube))ids.set(cube,++next)
    const id=ids.get(cube)
    // Only skyward's no-cube fallback uses display gain. The published
    // ReflectionProbe is UNORM8, so its samples are finite. Camera-local
    // exposure can change every frame without changing the irradiance.
    const changed=id!==last?.id||levels!==last.levels||levels===0&&shown!==last.shown
    if(changed)writes++
    else hits++
    return last={id,writes,hits,levels,shown,changed}
  }
}

export function checkCache(rows){
  let changes=0,reuses=0
  for(let i=0;i<rows.length;i++){
    const p=rows[i].probe,a=rows[i-1]?.probe
    if(!p||!(p.writes>0&&p.hits>=0&&p.id>0&&p.levels>0&&Number.isFinite(p.shown)))
      throw Error('Missing published probe '+i)
    if(!a)continue
    const update=a.id!==p.id||a.levels!==p.levels
    if(p.changed!==update||p.writes!==a.writes+Number(update)||p.hits!==a.hits+Number(!update))
      throw Error('Skipped or repeated irradiance update '+i)
    if(update)changes++
    else reuses++
  }
  return {initial:rows[0]?.probe,final:rows.at(-1)?.probe,changes,reuses}
}

// Timed path. Build the auxiliary program once, using the actual vertex
// shader and screen quad. No pixel reads. Verify Babylon's slot assignments
// on the first stationary warm-up. Changes of the published cube trigger
// one small draw before normal tracing, with all surface inputs still bound.
export function timedProbe({lumen,scene},texts,convolve,cache,source,attach){
  const engine=scene.getEngine(),gl=engine._gl,fx=lumen.stages.trace.effect
  const p=fx.getPipelineContext().program,{vs,fs}=texts.get(p)??{}
  if(!vs||!fs)throw Error('Missing captured hot path')
  const program=gl.createProgram()
  for(const [kind,text] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,convolve(fs)]]){
    const s=gl.createShader(kind)
    source.call(gl,s,text)
    gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
    attach.call(gl,program,s)
    gl.deleteShader(s)
  }
  for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_ATTRIBUTES);i++){
    const {name}=gl.getActiveAttrib(p,i)
    if(!name.startsWith('gl_'))gl.bindAttribLocation(program,gl.getAttribLocation(p,name),name)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  const uniform=k=>gl.getUniformLocation(program,k)
  const sky=uniform('sky'),skyMips=uniform('skyMips'),display=uniform('shown')
  const {type,format}=lumen.targets.glow[0].texture
  const out=engine.createRenderTargetTexture({width:17,height:17},{
    label:'Irradiance trial',type,format,samplingMode:2,generateDepthBuffer:false,generateMipMaps:false})
  const raw=t=>t._hardwareTexture.underlyingResource
  if(!out._framebuffer||!out.texture)throw Error('Missing probe framebuffer')
  let bound,mips,shown,cube,unit
  const bind=fx._bindTexture,set=fx.setFloat
  fx.setFloat=function(name,value){
    if(name==='skyMips')mips=value
    if(name==='shown')shown=value
    return set.call(this,name,value)
  }
  fx._bindTexture=function(name,value){
    if(name==='sky')cube=raw(value)
    if(name==='bouncePast'){
      value=out.texture
      bound=true
    }
    return bind.call(this,name,value)
  }
  function prepare(t){
    const read=k=>gl.getUniform(p,gl.getUniformLocation(p,k))
    const active=gl.getParameter(gl.ACTIVE_TEXTURE)
    if(gl.getParameter(gl.CURRENT_PROGRAM)!==p||gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)!==t._framebuffer)
      throw Error('Unexpected light framebuffer or program')
    unit=read('sky')
    gl.activeTexture(gl.TEXTURE0+unit)
    if(gl.getParameter(gl.TEXTURE_BINDING_CUBE_MAP)!==cube)throw Error('Wrong cube slot')
    gl.activeTexture(gl.TEXTURE0+read('bouncePast'))
    if(gl.getParameter(gl.TEXTURE_BINDING_2D)!==raw(out.texture))throw Error('Wrong irradiance slot')
    gl.activeTexture(active)
  }
  return function update(frame){
    const t=lumen.targets.paths
    if(!bound||!t._framebuffer||fx.getPipelineContext().program!==p||engine._currentRenderTarget!==t)
      throw Error('Missing active irradiance program or binding')
    if(unit===undefined)prepare(t)
    if(mips>0&&raw(lumen.frame.sky.getInternalTexture())!==cube)throw Error('Stale published cube')
    const audit=frame.probe=cache(cube,mips,shown)
    if(audit.changed){
      try{
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,out._framebuffer)
        gl.viewport(0,0,17,17)
        gl.useProgram(program)
        gl.uniform1i(sky,unit)
        gl.uniform1f(skyMips,mips)
        gl.uniform1f(display,shown)
        lumen.quad.draw()
      }finally{
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,t._framebuffer)
        gl.viewport(0,0,t.width,t.height)
        gl.useProgram(p)
      }
    }
    bound=mips=shown=cube=undefined
  }
}
