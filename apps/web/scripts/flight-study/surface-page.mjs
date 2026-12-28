// Run one warmed tab with a fixed external viewport. Values other than
// 100 change only Pipeline's existing internal budget. Shader treatments
// are diagnostics, never valid images or playable FPS. All share the same
// linked shaders, including their control, to avoid compile between arms.
export function surfaceSource(source){
  if(!source.includes('vec4 swell(vec2 q)')||!source.includes('vec2 lots(ivec2 c)')||
    !source.includes('lumenNormal')||!source.includes('vec3 p=landPoint;'))return
  const hit=source.match(/(\w+)\s*=\s*glimpse\.a>0\.\?seenAround\(\):vec4\(0\.\);/)
  if(!hit)throw Error('Unexpected terrain emission output')
  const change=(a,b)=>{
    if(source.split(a).length!==2)throw Error('Missing or duplicate terrain step '+a)
    source=source.replace(a,b)
  }
  const declaration='uniform highp int studyTerrain;'
  change('vec2 lots(ivec2 c){',declaration+'\nvec2 lots(ivec2 c){\n  if(studyTerrain==4)return vec2(.12,-.13);')
  change('vec4 swell(vec2 q){','vec4 swell(vec2 q){\n  if(studyTerrain==5)return vec4(0.);')
  // The tile excavation discard above this anchor, vertex projections,
  // contact shape, target layouts, and all subsequent lighting remain live.
  change('sown=uint(landed);',[
    'if(studyTerrain==1||(studyTerrain==2&&glimpse.a<=0.)||(studyTerrain==3&&glimpse.a>0.)){',
    '  gN=normalize(side.xyz);gTone=vec3(.17,.15,.11);',
    '  grow();'+hit[1]+'=glimpse.a>0.?seenAround():vec4(0.);return;',
    '}',
    'sown=uint(landed);',
  ].join('\n'))
  change('float seen=1.-smoothstep(.3,.75,tread/cell);',
    'if(studyTerrain==6 || (studyTerrain==7&&k>=4))break;\n    float seen=1.-smoothstep(.3,.75,tread/cell);')
  change('if(form.snow+form.cracked+form.mound>.01){',
    'if(studyTerrain!=8 && form.snow+form.cracked+form.mound>.01){')
  return source
}

export function surveySurface({variants,inject},patch){
  const result=window.__surfaceStudy={variants,inject,programs:[],errors:[]}
  const p=WebGL2RenderingContext.prototype
  let active,row,wanted=0,installed=false,scale=1,scene
  if(inject){
    const shaders=new WeakMap(),programs=new WeakMap()
    const source=p.shaderSource,attach=p.attachShader,use=p.useProgram
    p.shaderSource=function(shader,text){
      const altered=patch(text)
      if(altered){
        const meta={id:result.programs.length,defines:[...text.matchAll(/#define (TILED|CONTACT_GROUND|ALPINE_TILE|WARM_TILE|NO_DESERT_TILE|DUNE_TILE|SURVEY_AXIS)\b/g)].map(m=>m[1]),draws:0}
        result.programs.push(meta)
        shaders.set(shader,meta)
        text=altered
      }
      return source.call(this,shader,text)
    }
    p.attachShader=function(program,shader){
      if(shaders.has(shader))programs.set(program,{meta:shaders.get(shader)})
      return attach.call(this,program,shader)
    }
    p.useProgram=function(program){
      const out=use.call(this,program)
      active=programs.get(program)
      if(active&&!active.location){
        active.location=this.getUniformLocation(program,'studyTerrain')
        if(!active.location)throw Error('Missing terrain switch')
      }
      return out
    }
    for(const method of ['drawArrays','drawArraysInstanced','drawElements','drawElementsInstanced']){
      const original=p[method]
      p[method]=function(...args){
        if(active){
          if(active.value!==wanted){
            this.uniform1i(active.location,wanted)
            active.value=wanted
          }
          active.meta.draws++
          if(row){
            const key=active.meta.id
            row.ids[key]=(row.ids[key]||0)+1
            row.draws++
            if(scene?.metadata?.portCapture||scene?.getEngine()._currentRenderTarget?.isCube)row.cube++
          }
        }
        return original.apply(this,args)
      }
    }
  }
  const install=f=>{
    const budget=f.lumen.budget
    const update=budget.update
    scene=f.scene
    // Never change the canvas, the camera inputs, the lens-dependent
    // selector or final resolve size. Record any resulting work change.
    budget.update=function(w,h,ms){
      return update.call(this,Math.round(w*scale),Math.round(h*scale),ms,false,false)
    }
    installed=true
  }
  let before=window.__beforeFlightFrame,after=window.__afterFlightFrame
  function enter(...args){
    const sample=before?.(...args)
    if(sample&&installed){
      const v=variants[window.__routeLog.sequence]
      scale=v.scale
      wanted=v.knob
      row={wanted,scale,ids:{},draws:0,cube:0}
    }
    return sample
  }
  function leave(f){
    if(!installed&&f.canvas.dataset.state==='ready')install(f)
    const log=window.__routeLog,at=log?.frames.length
    const out=after?.(f)
    if(log?.frames.length>at)log.frames[at].treatment=row
    row=undefined
    return out
  }
  Object.defineProperty(window,'__beforeFlightFrame',{configurable:true,get:()=>enter,set:fn=>{before=fn}})
  Object.defineProperty(window,'__afterFlightFrame',{configurable:true,get:()=>leave,set:fn=>{after=fn}})
  addEventListener('webglcontextlost',()=>result.errors.push('Lost WebGL'),true)
}

export function choice(key){
  const [name,s='100',...rest]=key.split('-')
  const labels=['full','flat','primary','cube','hash','noise','octaves','four','relief']
  const scale=Number(s)/100,knob=labels.indexOf(name)
  if(rest.length||knob<0||!(scale>=.25&&scale<=1))throw Error('No arm '+key)
  return {key,knob,scale}
}
