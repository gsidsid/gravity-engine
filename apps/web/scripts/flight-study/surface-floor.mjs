// Diagnostic only. Keep the live vertex shaders, alpha tests, clip hole,
// depth, material binding, workers and full screen pipeline. Exchange
// colour and surface responses for a constant in eligible MRT programs.
// Later lighting can respond differently. Never credit this as an FPS win.
export function installSurfaceFloor(){
  const name='studyFlatSurface38'
  function transform(text){
    if(!text.includes('#define SHADER_NAME fragment:')||
       !['lumenNormal','lumenMeta','lumenBase','lumenSurface'].every(k=>text.includes(k)))return
    const defined=k=>new RegExp('^\\s*#define[ \\t]+'+k+'\\b','m').test(text)
    const land=text.includes('vec3 p=landPoint;')&&(defined('TILED')||defined('CONTACT_GROUND'))
    const wall=['CITY_OPAQUE','CITY_COVER','WALL_PANES','LUMEN','THIN_INSTANCES','PORT_FACE'].every(defined)
    const marker=text.match(/\bvoid\s+main\s*\(\s*(?:void\s*)?\)\s*\{/g)
    if(marker?.length!==1||/\b(gl_FragDepth\w*|gl_SampleMask\w*)\b/.test(text))return
    const entry=land?'sown=uint(landed);':marker[0]
    const parts=text.split(entry)
    if(parts.length!==2||/\bdiscard\b/.test(parts[1])||!land&&/\bdiscard\b/.test(parts[0]))return
    if(land&&/\bdiscard\b/.test(parts[0])){
      // Only the known aperture is permitted. A helper containing discard
      // might be called later in the shader. Reject any ambiguity.
      const aperture='if(p.x>aperture.x&&p.x<aperture.z&&p.z>aperture.y&&p.z<aperture.w)discard;'
      if(/\bdiscard\b/.test(parts[0].replace(aperture,'')))return
    }
    const color=land?text.match(/(\w+)\s*=\s*glimpse\.a>0\.\?seenAround\(/)?.[1]:
      /\bglFragColor\s*=/.test(text)?'glFragColor':undefined
    if(!color||text.includes(name)||!text.includes('void lumenSurface('))return
    const kind=land?'earth':wall?'walls':'other'
    // Surface response still goes through the ordinary opaque lighting path.
    // No front-facing, coverage or depth special case is removed.
    const simple='if('+name+'!=0){lumenSurface(vec3(0.,1.,0.),vec3(.25),.9,0.,1.,1.,1.,0.);'+color+'=vec4(0.);return;}'
    const code=text.replace(entry,entry+'\n'+simple+'\n').replace(marker[0],'uniform highp int '+name+';\n'+marker[0])
    return {kind,code}
  }
  if(typeof window==='undefined')return {transform}
  const proto=WebGL2RenderingContext.prototype,material=new WeakMap(),targets=new WeakMap(),contexts=new WeakMap()
  const source=proto.shaderSource,attach=proto.attachShader,use=proto.useProgram,mask=proto.colorMask
  const data=window.__surfaceFloor={programs:[],errors:[]}
  const state=gl=>{
    if(!contexts.has(gl))contexts.set(gl,{color:true})
    return contexts.get(gl)
  }
  proto.shaderSource=function(shader,text){
    const result=transform(text)
    if(result){
      data.programs.push({kind:result.kind,length:text.length})
      material.set(shader,result.kind)
    }
    return source.call(this,shader,result?.code??text)
  }
  proto.attachShader=function(p,s){
    if(material.has(s))targets.set(p,{kind:material.get(s),mode:0})
    return attach.call(this,p,s)
  }
  proto.colorMask=function(r,g,b,a){
    state(this).color=r||g||b||a
    return mask.call(this,r,g,b,a)
  }
  proto.useProgram=function(program){
    const r=use.call(this,program)
    const p=state(this).p=targets.get(program)
    if(p&&p.slot===undefined){
      // Only after the engine has already linked and used this program.
      p.slot=this.getUniformLocation(program,name)
      if(!p.slot)data.errors.push('Missing '+p.kind+' treatment')
      if(window.__flightTest)window.__flightTest.stats.newLinks++
    }
    return r
  }
  for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
    const orig=proto[k]
    proto[k]=function(...args){
      const {color,p}=state(this),arm=window.__flightTest
      if(p?.slot&&arm){
        const enabled=Number(arm.flat==='all'||arm.flat===p.kind)
        if(enabled!==p.mode){
          this.uniform1i(p.slot,enabled)
          p.mode=enabled
        }
        // Do not count colour-masked depth seeds as material draws.
        if(color){
          arm.stats[p.kind+'Draws']++
          if(enabled)arm.stats[p.kind+'Flat']++
        }
      }
      return orig.apply(this,args)
    }
  }
}
