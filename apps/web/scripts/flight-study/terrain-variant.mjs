// Browser-only treatment. Both replacement programs use the original
// vertex shader, attribute locations, textures and bound mesh VAO. Snapshot
// ordinary uniforms in the warm-up only and feed both arms the same values.
export function selectVariant(p,mode){
  if(mode==='prune')return ['ALPINE_TILE','WARM_TILE','DUNE_TILE'].includes(p.variant)
  // WARM_TILE (also defined for DUNE_TILE) already fixes yearly to 277.5.
  // Count these pixels, but never credit an inactive cut with their work.
  if((p.variant==='WARM_TILE'||p.variant==='DUNE_TILE')&&
    ['no-frost','no-meet','no-mounds','no-heath','no-silt'].includes(mode))return false
  if(mode==='dry')return !p.contact&&Number.isFinite(p.pool)&&p.pool>=0&&p.pool<=5
  if(mode==='near')return Number.isFinite(p.farthest)&&p.farthest>=0&&p.farthest<319
  if(mode==='far')return p.charted&&Number.isFinite(p.nearest)&&p.nearest>421
  if(mode==='mild')return Number.isFinite(p.lowK)&&p.lowK>=277.5
  if(mode==='frost-bounds'||mode==='moss-sun')return p.variant==='ALPINE_TILE'
  return true
}

export function variantSource(s,mode,flags=[]){
  const once=(from,to)=>{
    if(s.split(from).length!==2)throw Error('Unknown shader near '+from)
    s=s.replace(from,()=>to)
  }
  const footing='float footing=max(min(length(px),length(py)),.4*max(length(px),length(py)));'
  if(mode==='census'||mode==='frost-census'){
    // One bit for each path actually reached in this fragment. Retain all
    // shading, replace only metadata, and set a high bit on every return.
    const hit=(label,when)=>{
      if(flags.length===31)throw Error('Too many diagnostic bits')
      const bit=2**flags.length
      flags.push(label)
      return (when?'if('+when+')':'')+'observed_|='+bit+'u;'
    }
    const after=(marker,...bits)=>once(marker,marker+' '+bits.join(' '))
    once('void main(){','highp uint observed_=2147483648u;void observeTerrain_(){')
    const finish=()=>s+'\nvoid main(){observeTerrain_();lumenMeta=vec4(uvec4(observed_,observed_>>8,observed_>>16,observed_>>24)&255u)/255.;}\n'
    if(mode==='frost-census'){
      // All signatures below occur outside the optional chart, shoreline,
      // polar and dune defines. Do not infer actual execution from a
      // range bin, a single mesh climate or a contact-only sample.
      after(footing,hit('year below 277K','yearly()<277.'),
        hit('footing under 1cm','footing<.01'),hit('footing under 3cm','footing<.03'),
        hit('footing under 10cm','footing<.10'),hit('footing under 35cm','footing<.35'),
        hit('footing under 1.5m','footing<1.5'),hit('footing under 2m','footing<2.'))
      after('if(form.full>0.){',hit('relief ray'),hit('moss ray','form.mound>0.&&footing<1.5'))
      after('if(form.mound>.01&&footing<1.5){',hit('mound gradient'))
      after('if(cold*living>.01){',hit('cold soil'),hit('cold soil over 2m','footing>=2.'))
      const tint='low_=mix(low_,vec3(.215,.19,.15)'
      once(tint,hit('bare silt','bare>.02')+tint)
      after('if(grown>.02){',hit('heath'))
      after('if(bare>.02){',hit('heaved soil'))
      return finish()
    }
    after(footing,
      hit('year below 277K','yearly()<277.'),hit('footing under 1cm','footing<.01'),
      hit('footing under 3cm','footing<.03'),hit('footing under 10cm','footing<.1'),
      hit('footing under 35cm','footing<.35'),hit('fine leaf visible','leafVisible(range)>0.'))
    after('if(form.full>0.){',hit('relief ray'),
      hit('sun ray removable','.309*dot(sun,n)/n.y+.011>.301*form.mound*form.full'))
    after('if(tilt>0.){',hit('furrows'))
    after('if(close>0.&&wall<1.){',hit('high grain'))
    after('face=rockAt(p,n,v,ddx,ddy,range,bare,broad,mid);',hit('rock'),hit('rock depth','face.deep>0.'))
    after('if(sere_>.03&&footing<1.2){',hit('dry tufts'))
    after('if(!hidden){',hit('soil'))
    after('float seen=(1.-smoothstep(.12,.4,footing/1.4))*rich*sunny*smoothstep(12.,50.,range);',hit('small clumps','seen>0.'))
    after('seen=(1.-smoothstep(.12,.4,footing/7.3))*rich*sunny*smoothstep(50.,150.,range);',hit('wide clumps','seen>0.'))
    after('if(form.mound>.01&&footing<1.5){',hit('mound'))
    after('if(cold*living>.01){',hit('cold soil'),hit('silt removable','footing>=2.01||1.-n.y>=.101||trough==1.'))
    after('if(grown>.02){',hit('heath'))
    after('float inside=boils(home.p);',hit('heaved soil'))
    after('if(sandy>.001){',hit('sandy shore'))
    after('if(share>.01){',hit('gravel'))
    after('if(woods>.015){',hit('crown relief'))
    after('if(pooled>-.45){',hit('pond'))
    after('if(shown_>0.){',hit('chart'))
    after('float stands=smoothstep(3.,9.,range)*rich,turfy=1.;',
      hit('turf','low.a>0.'),hit('tufts','low.a>0.&&stands<1.&&rich>0.'),
      hit('upright layers','low.a>0.&&stands>0.&&chartHeight>=.01&&narrow<.16'))
    after('if(low.a>0.&&biome.w>.01){',hit('litter'))
    after('if(mere.water>.5){',hit('open water'))
    return finish()
  }
  else if(mode==='noise-packed'||mode==='no-hash'){
    // Same four corner products as the isolated terrain-noise study. Check
    // the actual hash before inlining it into *every* swell call. Babylon
    // may insert line endings after any of the original semicolons.
    const body=s.match(/vec2\s+lots\s*\(\s*ivec2\s+c\s*\)\s*\{[^{}]*\}/g)
    const compact=t=>t.replace(/\s+/g,'')
    if(body?.length!==1||compact(body[0])!==compact(`vec2 lots(ivec2 c){
      uvec2 q=uvec2(c)*uvec2(1597334673u,3812015801u);
      uint h=(q.x^q.y^sown)*1597334673u;
      h^=h>>15;h*=2246822519u;h^=h>>13;
      return vec2(h&65535u,h>>16)/65535.-.5;
    }`))throw Error('Unknown shader near lots')
    if(mode==='no-hash'){
      // Broken-image control. Removing the random field also changes work
      // downstream, including the number of clumps and frost samples.
      once(body[0],'vec2 lots(ivec2 c){return vec2(0.);}')
    }else{
      once('vec2 a=lots(c),b=lots(c+ivec2(1,0)),g=lots(c+ivec2(0,1)),h=lots(c+1);',
        `const uvec2 stride_=uvec2(1597334673u,3812015801u);
  uvec2 lo_=uvec2(c)*stride_,hi_=lo_+stride_;
  uvec2 xx_=uvec2(lo_.x,hi_.x)^sown;
  uvec4 h=(xx_.xyxy^uvec4(lo_.yy,hi_.yy))*1597334673u;
  h^=h>>15;h*=2246822519u;h^=h>>13;`)
      once('gx=vec4(a.x,b.x,g.x,h.x),gy=vec4(a.y,b.y,g.y,h.y);',
        'gx=vec4(h&65535u)/65535.-.5,gy=vec4(h>>16)/65535.-.5;')
    }
  }
  else if(mode==='clump-bounds'||mode==='no-clumps'){
    // A cell can win only when |d|<1. For either component and r=.2… .7,
    // |f-.5+.7*ragged-o| <= .45 + r + (.7-r)*|ragged|.
    // Round out by .01, intersect with the original 3 x 4 window and
    // retain row-major ordering. No displaced candidate enters the search.
    const start=s.indexOf('vec4 clumps('),end=s.indexOf('return top;',start)
    if(start<0||end<0)throw Error('Unknown shader near clumps')
    const old=s.slice(start,end)
    const loop=old.slice(old.indexOf('for('),old.indexOf('vec2 h=lots(c+o);'))
    const compact=old.replace(/\s/g,'')
    if(loop.replace(/\s/g,'')!=='for(intk=0;k<12;k++){ivec2o=ivec2(k%3-1,k/3-1);'||
      !compact.includes('floatr=fract(h.x*7.9);r=.2+.5*r*r;vec2d=(f-vec2(o)-.5-h*.9)/r+ragged;')||
      !compact.includes('floatrise=1.-dot(d,d);if(rise<=0.)continue;'))
      throw Error('Unexpected clump support '+old.slice(0,600))
    const next=mode==='no-clumps'?old.slice(0,old.indexOf('{')+1)+'vec4 top=vec4(0.);':
      old.replace(loop,`vec2 center_=f-.5+.7*ragged;
  vec2 reach_=1.16+.5*max(abs(ragged)-1.,vec2(0.));
  ivec2 lo_=clamp(ivec2(ceil(center_-reach_)),ivec2(-1),ivec2(1,2));
  ivec2 hi_=clamp(ivec2(floor(center_+reach_)),ivec2(-1),ivec2(1,2));
  for(int oy=lo_.y;oy<=hi_.y;oy++)for(int ox=lo_.x;ox<=hi_.x;ox++){
    ivec2 o=ivec2(ox,oy);
    `)
    once(old,next)
  }
  else if(mode==='footing-3cm'){
    // A strict, terminal-pose compiler probe only. A new pose can expose
    // finer footprints. Census reports that support independently.
    once(footing,'float footing=max(.03,max(min(length(px),length(py)),.4*max(length(px),length(py))));')
  }
  else if(mode==='dry')once('if(pooled>-.45){','if(false){')
  else if(mode==='near')once('if(woods>.015){','if(false){')
  else if(mode==='far'){
    once('float close=1.-smoothstep(110.,420.,range);','const float close=0.;')
    once('if(range<290.&&pebbledFrame.w>0.){','if(false){')
    once('if(shown_>0.){','if(false){')
  }else if(mode==='mild'||mode==='no-frost'){
    // Babylon may start a new line after the semicolon. Match only the
    // cold implementation and leave every other use of lasting.w intact.
    const raw=s.match(/float\s+yearly\s*\(\s*(?:void)?\s*\)\s*\{\s*return\s+200\.\s*\+\s*127\.5\s*\*\s*lasting\.w\s*;\s*\}/g)
    if(raw?.length!==1)throw Error('Unknown shader near yearly: '+s.match(/yearly\s*\([\s\S]{0,90}/)?.[0])
    once(raw[0],'float yearly(){return 277.5;}')
  }
  else if(mode==='frost-bounds'||mode==='moss-sun'){
    // ALPINE_TILE proves snow and cracks are zero. Moss heights are then
    // always non-positive and cannot be lower than -.3*mound*full. At
    // px>=1.5 all gap tests hit, over stays zero and meet returns p.
    once('float h=reliefAt(p,r,px),climb=dot(sun,n)/n.y,dark=0.;',
      'float climb=dot(sun,n)/n.y,dark=0.;')
    once('if(climb<.02)return 1.;',`if(climb<.02||.309*climb+.011>.301*r.mound*r.full)return 1.;
  float h=reliefAt(p,r,px);`)
    once('float t=.26*float(i*i)+.05;',`float t=.26*float(i*i)+.05;
    if(h+climb*t+.011>0.)break;`)
    if(mode==='moss-sun')return s
    once('if(form.full>0.){','if(form.full>0.&&footing<1.5){')
    // Keep the product order and the zero seed used by boils, including
    // when the second caller is evaluating the station's local material.
    once('float bare=smoothstep(-.03,.05,boils(home.p)+',
      `float dirt=0.,bare=0.;
    if(footing<2.01&&1.-n.y<.101&&pond!=1.&&trough!=1.){
      dirt=boils(home.p);
      bare=smoothstep(-.03,.05,dirt+`)
    once('low_=mix(low_,vec3(.215,.19,.15)',`}
    low_=mix(low_,vec3(.215,.19,.15)`)
    once('float inside=boils(home.p);','float inside=dirt;')
  }
  // Diagnostic cuts below intentionally change the image. These are
  // estimates of cost, not visually equivalent or shippable alternatives.
  else if(mode==='no-material'){
    // Keep all varyings live with a runtime uniform that is positive on the
    // study camera. Early out after coverage and optional depth-only tests.
    const color=s.match(/(\w+)\s*=\s*glimpse\.a>0\.\?seenAround\(/)?.[1]
    if(!color)throw Error('Unknown shader colour output')
    once('sown=uint(landed);',`sown=uint(landed);
  if(detailGrain>0.){
    lumenNormal=vec4(0.);lumenBase=vec4(0.);lumenMeta=vec4(1.);
    ${color}=vec4(0.);return;
  }`)
  }
  else if(mode==='no-meet')once('p.xz=meet(p.xz,v,n,form,footing);',';')
  // Keep the intersection and sun rays. Remove the surface gradient
  // and its hollows after intersection, not the separate wetland mounds.
  else if(mode==='no-mounds')once('if(form.mound>.01&&footing<1.5){','if(false){')
  else if(mode==='no-heath')once('if(grown>.02){','if(false){')
  else if(mode==='no-silt'){
    // Removing the bare spots also admits more heath. Leave tundra and
    // the rest of the frost mix intact. Costs of these cuts overlap.
    once('float bare=smoothstep(-.03,.05,boils(home.p)+(footing<.2?.16*swell(home.p/.29).x+.09*swell(home.p/.083).x:0.))*(1.-smoothstep(.5,2.,footing))*(1.-pond)*(1.-trough)*cold*(1.-smoothstep(.02,.1,1.-n.y))*(1.-smoothstep(-2.5,-1.,shore));','float bare=0.;')
    once('if(bare>.02){','if(false){')
  }
  else if(mode==='no-chart')once('if(shown_>0.){','if(false){')
  else if(mode==='no-noise')once('float seen=1.-smoothstep(.3,.75,tread/cell);','float seen=0.;')
  else if(mode==='no-rock')once('face=rockAt(p,n,v,ddx,ddy,range,bare,broad,mid);','face=Rock(vec3(0.),0.,0.,.5,0.);')
  else if(mode==='no-roof')once('if(woods>.015){','if(false){')
  else if(mode==='control')once('sown=uint(landed);','sown=uint(landed);\n')
  else throw Error('Unknown diagnostic '+mode)
  return s
}

export function installVariant(mode,target,selectVariant,variantSource,pruneTerrain,terrainReuse){
  const api=WebGL2RenderingContext.prototype,send=api.shaderSource,attach=api.attachShader
  const source=new WeakMap(),programs=new WeakMap()
  api.shaderSource=function(shader,text){
    if(text.includes('landPoint=vertex;')||text.includes('vec3 p=landPoint;')||
      /#define\s+(?:TILED|CONTACT_GROUND)\b/.test(text))source.set(shader,text)
    return send.call(this,shader,text)
  }
  api.attachShader=function(program,shader){
    const text=source.get(shader)
    if(text){
      const pair=programs.get(program)??{}
      pair[text.includes('vec3 p=landPoint;')?'fs':'vs']=text
      programs.set(program,pair)
    }
    return attach.call(this,program,shader)
  }
  window.__terrainSwap=(gl,stats)=>{
    const need=(v,why)=>{if(!v)throw Error(why)}
    const trials=mode.split(',').map(mode=>({mode,target,strict:!mode.endsWith('census')&&!mode.startsWith('no-'),
      programs:[],packets:[],calls:0,samples:[]}))
    if(trials.length===1)stats.shader=trials[0]
    else stats.shaders=trials
    const translate=trials.some(t=>t.mode==='prune')&&gl.getExtension('WEBGL_debug_shaders')
    const pairs=new Map(),snapshots=[],lattice=terrainReuse?.(gl)
    const uniform=new Map([[gl.FLOAT,'1f'],[gl.FLOAT_VEC2,'2fv'],[gl.FLOAT_VEC3,'3fv'],[gl.FLOAT_VEC4,'4fv'],
      [gl.INT,'1i'],[gl.BOOL,'1i'],[gl.FLOAT_MAT3,'Matrix3fv'],[gl.FLOAT_MAT4,'Matrix4fv'],
      [gl.SAMPLER_2D,'1i'],[gl.UNSIGNED_INT_SAMPLER_2D,'1i'],[gl.SAMPLER_2D_ARRAY,'1i'],[gl.SAMPLER_3D,'1i']])
    function build(stock){
      const input=programs.get(stock)
      need(input?.vs&&input?.fs,'No captured terrain program')
      const {vs,fs}=input
      const start=performance.now()
      const attrs=[]
      for(let j=0;j<gl.getProgramParameter(stock,gl.ACTIVE_ATTRIBUTES);j++){
        const {name}=gl.getActiveAttrib(stock,j)
        attrs.push([name,gl.getAttribLocation(stock,name)])
      }
      function link(fragment,probe){
        const next=gl.createProgram()
        let pending
        try{
          for(const [type,text] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fragment]]){
            const shader=gl.createShader(type)
            try{
              send.call(gl,shader,text)
              gl.compileShader(shader)
              need(gl.getShaderParameter(shader,gl.COMPILE_STATUS),gl.getShaderInfoLog(shader))
              attach.call(gl,next,shader)
              if(probe&&translate&&type===gl.FRAGMENT_SHADER)pending=shader
            }finally{if(shader!==pending)gl.deleteShader(shader)}
          }
          for(const [name,i] of attrs)if(i>=0)gl.bindAttribLocation(next,i,name)
          gl.linkProgram(next)
          need(gl.getProgramParameter(next,gl.LINK_STATUS),gl.getProgramInfoLog(next))
          need(!gl.getProgramParameter(next,gl.ACTIVE_UNIFORM_BLOCKS),'Requires UBO mirroring')
          for(let j=0;j<gl.getProgramParameter(next,gl.ACTIVE_ATTRIBUTES);j++){
            const {name}=gl.getActiveAttrib(next,j)
            need(gl.getAttribLocation(next,name)===gl.getAttribLocation(stock,name),'Changed input '+name)
          }
          for(let i=0;i<gl.getProgramParameter(next,gl.ACTIVE_UNIFORMS);i++){
            const {name}=gl.getActiveUniform(next,i)
            need(gl.getUniformLocation(stock,name)||lattice?.allow(name),'Unbound new uniform '+name)
          }
          // Available only on some browsers. This is ANGLE's translation,
          // not final Metal instructions. Never inspect a live game shader,
          // a deleted handle, the cold launch, or a timed replay draw.
          if(pending){
            const at=performance.now()
            try{
              const translated=translate.getTranslatedShaderSource(pending)
              if(translated)probe.bytes=new TextEncoder().encode(translated).byteLength
            }catch(e){probe.error=String(e.message??e)}
            probe.ms=performance.now()-at
          }
          return next
        }catch(e){gl.deleteProgram(next);throw e}
        finally{if(pending)gl.deleteShader(pending)}
      }
      const baseline={bytes:null,ms:0}
      const copies=[link(fs,baseline)],bindings=[]
      for(let j=0;j<gl.getProgramParameter(stock,gl.ACTIVE_UNIFORMS);j++){
        const {name,size,type}=gl.getActiveUniform(stock,j),kind=uniform.get(type)
        need(kind,'Unsupported uniform '+name)
        for(let k=0;k<size;k++){
          const n=name.replace('[0]','['+k+']'),from=gl.getUniformLocation(stock,n)
          const to=copies.map(p=>gl.getUniformLocation(p,n))
          need(from&&to[0],'Lost control uniform '+n)
          const set=gl['uniform'+kind].bind(gl)
          bindings.push({from,to,n,set,matrix:kind.startsWith('Matrix'),sampler:kind==='1i'&&type!==gl.INT&&type!==gl.BOOL})
        }
      }
      const controlMs=performance.now()-start-baseline.ms
      function prepare(log){
        if(copies.length>1)return
        const flags=[],alternate=lattice?.active()?lattice.source(fs,flags):
          log.mode==='prune'?pruneTerrain(fs,log.prune??={}):variantSource(fs,log.mode,flags)
        if(log.mode==='prune')need(alternate!==fs&&!log.prune.errors.length,
          'No verified climate replacement: '+JSON.stringify(log.prune.errors))
        const then=performance.now()
        if(flags.length)log.flags=flags
        const after=log.mode==='prune'?{bytes:null,ms:0}:undefined
        copies.push(link(alternate,after))
        lattice?.bind(copies[1])
        if(after)log.prune.programs.at(-1).translation={before:baseline,after}
        for(const b of bindings)b.to[1]=gl.getUniformLocation(copies[1],b.n)
        log.programs.push({bytes:fs.length,controlMs,linkMs:performance.now()-then-(after?.ms??0),attrs,uniforms:bindings.length,
          omitted:bindings.filter(b=>!b.to[1]).map(b=>b.n)})
      }
      return {stock,copies,bindings,prepare}
    }
    return {
      trials,
      scan(k,p){
        const selected=target==='ALPINE_CONTACT'?p.contact&&p.variant==='ALPINE_TILE':
          target==='all'||p.variant===target
        if(!selected||!trials.some(t=>selectVariant(p,t.mode)))return
        const stock=gl.getParameter(gl.CURRENT_PROGRAM)
        if(!pairs.has(stock))pairs.set(stock,build(stock))
        const pair=pairs.get(stock)
        const values=pair.bindings.map(b=>gl.getUniform(stock,b.from))
        snapshots[k]={pair,values,p,active:false}
      },
      begin(log){
        lattice?.begin(log,snapshots)
        for(const entry of snapshots){
          if(!entry||!selectVariant(entry.p,log.mode))continue
          log.calls++
          if(!log.packets.includes(entry.p.id))log.packets.push(entry.p.id)
          entry.pair.prepare(log)
          entry.active=true
        }
      },
      end(){
        for(const entry of snapshots)if(entry)entry.active=false
        for(const pair of pairs.values())if(pair.copies.length>1){
          gl.deleteProgram(pair.copies.pop())
          for(const b of pair.bindings)b.to.length=1
        }
        lattice?.end()
      },
      draw(k,arm,call,args){
        const found=snapshots[k]
        if(!found?.active||arm<0)return call.apply(gl,args)
        const {pair:{stock,copies,bindings},values}=found
        gl.useProgram(copies[arm])
        try{
          for(let i=0;i<bindings.length;i++){
            const b=bindings[i],location=b.to[arm]
            if(location){
              if(b.matrix)b.set(location,false,values[i])
              else b.set(location,values[i])
            }
          }
          return call.apply(gl,args)
        }finally{gl.useProgram(stock)}
      },
    }
  }
}
