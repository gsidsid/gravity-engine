// Browser-only treatment. Both replacement programs use the original
// vertex shader, attribute locations, textures and bound mesh VAO. Snapshot
// ordinary uniforms in the warm-up only and feed both arms the same values.
export function selectVariant(p,mode){
  if(mode==='dry')return !p.contact&&Number.isFinite(p.pool)&&p.pool>=0&&p.pool<=5
  if(mode==='near')return Number.isFinite(p.farthest)&&p.farthest>=0&&p.farthest<319
  if(mode==='far')return p.charted&&Number.isFinite(p.nearest)&&p.nearest>421
  if(mode==='mild')return Number.isFinite(p.lowK)&&p.lowK>=277.5
  if(mode==='frost-bounds')return p.variant==='ALPINE_TILE'
  return true
}

export function variantSource(s,mode,flags=[]){
  const once=(from,to)=>{
    if(s.split(from).length!==2)throw Error('Unknown shader near '+from)
    s=s.replace(from,()=>to)
  }
  if(mode==='census'){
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
    after('float footing=max(min(length(px),length(py)),.4*max(length(px),length(py)));',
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
    s+='\nvoid main(){observeTerrain_();lumenMeta=vec4(uvec4(observed_,observed_>>8,observed_>>16,observed_>>24)&255u)/255.;}\n'
  }
  else if(mode==='dry')once('if(pooled>-.45){','if(false){')
  else if(mode==='near')once('if(woods>.015){','if(false){')
  else if(mode==='far'){
    once('float close=1.-smoothstep(110.,420.,range);','const float close=0.;')
    once('if(range<290.&&pebbledFrame.w>0.){','if(false){')
    once('if(shown_>0.){','if(false){')
  }else if(mode==='mild')once('float yearly(){return 200.+127.5*lasting.w;}','float yearly(){return 277.5;}')
  else if(mode==='frost-bounds'){
    // ALPINE_TILE proves snow and cracks are zero. Moss heights are then
    // always non-positive and cannot be lower than -.3*mound*full. At
    // px>=1.5 all gap tests hit, over stays zero and meet returns p.
    once('if(form.full>0.){','if(form.full>0.&&footing<1.5){')
    once('float h=reliefAt(p,r,px),climb=dot(sun,n)/n.y,dark=0.;',
      'float climb=dot(sun,n)/n.y,dark=0.;')
    once('if(climb<.02)return 1.;',`if(climb<.02||.309*climb+.011>.301*r.mound*r.full)return 1.;
  float h=reliefAt(p,r,px);`)
    once('float t=.26*float(i*i)+.05;',`float t=.26*float(i*i)+.05;
    if(h+climb*t+.011>0.)break;`)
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
  else if(mode==='no-frost'){
    once('float yearly(){return 200.+127.5*lasting.w;}','float yearly(){return 277.5;}')
  }else if(mode==='no-chart')once('if(shown_>0.){','if(false){')
  else if(mode==='no-noise')once('float seen=1.-smoothstep(.3,.75,tread/cell);','float seen=0.;')
  else if(mode==='no-rock')once('face=rockAt(p,n,v,ddx,ddy,range,bare,broad,mid);','face=Rock(vec3(0.),0.,0.,.5,0.);')
  else if(mode==='no-roof')once('if(woods>.015){','if(false){')
  else if(mode==='control')once('sown=uint(landed);','sown=uint(landed);\n')
  else throw Error('Unknown diagnostic '+mode)
  return s
}

export function installVariant(mode,target,selectVariant,variantSource){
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
    const log=stats.shader={mode,target,strict:mode!=='census'&&!mode.startsWith('no-'),programs:[],packets:[],calls:0,samples:[]}
    const pairs=new Map(),snapshots=[]
    const uniform=new Map([[gl.FLOAT,'1f'],[gl.FLOAT_VEC2,'2fv'],[gl.FLOAT_VEC3,'3fv'],[gl.FLOAT_VEC4,'4fv'],
      [gl.INT,'1i'],[gl.BOOL,'1i'],[gl.FLOAT_MAT3,'Matrix3fv'],[gl.FLOAT_MAT4,'Matrix4fv'],
      [gl.SAMPLER_2D,'1i'],[gl.UNSIGNED_INT_SAMPLER_2D,'1i'],[gl.SAMPLER_2D_ARRAY,'1i'],[gl.SAMPLER_3D,'1i']])
    function build(stock){
      const input=programs.get(stock)
      need(input?.vs&&input?.fs,'No captured terrain program')
      const {vs,fs}=input
      const flags=[],alternate=variantSource(fs,mode,flags),start=performance.now()
      if(flags.length)log.flags=flags
      const attrs=[]
      for(let j=0;j<gl.getProgramParameter(stock,gl.ACTIVE_ATTRIBUTES);j++){
        const {name}=gl.getActiveAttrib(stock,j)
        attrs.push([name,gl.getAttribLocation(stock,name)])
      }
      function link(fragment){
        const next=gl.createProgram()
        for(const [type,text] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fragment]]){
          const shader=gl.createShader(type)
          send.call(gl,shader,text)
          gl.compileShader(shader)
          need(gl.getShaderParameter(shader,gl.COMPILE_STATUS),gl.getShaderInfoLog(shader))
          attach.call(gl,next,shader)
          gl.deleteShader(shader)
        }
        for(const [name,i] of attrs)if(i>=0)gl.bindAttribLocation(next,i,name)
        gl.linkProgram(next)
        need(gl.getProgramParameter(next,gl.LINK_STATUS),gl.getProgramInfoLog(next))
        need(!gl.getProgramParameter(next,gl.ACTIVE_UNIFORM_BLOCKS),'Requires UBO mirroring')
        for(let j=0;j<gl.getProgramParameter(next,gl.ACTIVE_ATTRIBUTES);j++){
          const {name}=gl.getActiveAttrib(next,j)
          need(gl.getAttribLocation(next,name)===gl.getAttribLocation(stock,name),'Changed input '+name)
        }
        return next
      }
      const copies=[link(fs),link(alternate)],bindings=[]
      for(let j=0;j<gl.getProgramParameter(stock,gl.ACTIVE_UNIFORMS);j++){
        const {name,size,type}=gl.getActiveUniform(stock,j),kind=uniform.get(type)
        need(kind,'Unsupported uniform '+name)
        for(let k=0;k<size;k++){
          const n=name.replace('[0]','['+k+']'),from=gl.getUniformLocation(stock,n)
          const to=copies.map(p=>gl.getUniformLocation(p,n))
          need(from&&to[0],'Lost control uniform '+n)
          const set=gl['uniform'+kind].bind(gl)
          bindings.push({from,to,n,set,matrix:kind.startsWith('Matrix')})
        }
      }
      for(const p of copies)for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
        const {name}=gl.getActiveUniform(p,i)
        need(gl.getUniformLocation(stock,name),'Unbound new uniform '+name)
      }
      log.programs.push({bytes:fs.length,linkMs:performance.now()-start,attrs,uniforms:bindings.length,
        omitted:bindings.filter(b=>!b.to[1]).map(b=>b.n)})
      return {stock,copies,bindings}
    }
    return {
      log,
      scan(k,p){
        const selected=target==='ALPINE_CONTACT'?p.contact&&p.variant==='ALPINE_TILE':
          target==='all'||p.variant===target
        if(!selected||!selectVariant(p,mode))return
        const stock=gl.getParameter(gl.CURRENT_PROGRAM)
        if(!pairs.has(stock))pairs.set(stock,build(stock))
        const pair=pairs.get(stock)
        const values=pair.bindings.map(b=>gl.getUniform(stock,b.from))
        snapshots[k]={pair,values}
        log.calls++
        if(!log.packets.includes(p.id))log.packets.push(p.id)
      },
      draw(k,arm,call,args){
        const found=snapshots[k]
        if(!found||arm<0)return call.apply(gl,args)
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
