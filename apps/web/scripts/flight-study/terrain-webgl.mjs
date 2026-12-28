// Serialized by Playwright. Match the WebGL2 conversion in scripts/shaders.mjs.
export function installTerrain(data) {
  const { width, height, source, quads, axis } = data
  const canvas = document.createElement('canvas')
  canvas.width=width; canvas.height=height
  const gl = canvas.getContext('webgl2',{antialias:false})
  if (!gl?.getExtension('EXT_color_buffer_float')) throw Error('Need WebGL2 float render targets')
  const check = where => {
    const code = gl.getError()
    if (code || gl.isContextLost()) throw Error(where+' GL error '+code)
  }
  const u8 = s => Uint8Array.from(atob(s), c=>c.charCodeAt(0))
  const f32 = s => new Float32Array(u8(s).buffer)
  const fbo = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
  const channels = [0,1,2,3].map(i=>gl.COLOR_ATTACHMENT0+i)
  for (const [i,attachment] of channels.entries()) {
    const t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D,t)
    gl.texStorage2D(gl.TEXTURE_2D,1,i||data.faces ? gl.RGBA8 : gl.RGBA16F,width,height)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,attachment,gl.TEXTURE_2D,t,0)
  }
  gl.drawBuffers(channels)
  const depth = gl.createRenderbuffer()
  gl.bindRenderbuffer(gl.RENDERBUFFER,depth)
  gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT32F,width,height)
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth)
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error('Incomplete MRT')
  gl.enable(gl.DEPTH_TEST)
  gl.depthFunc(gl.LEQUAL)
  gl.disable(gl.CULL_FACE)
  gl.disable(gl.DITHER)
  // Keep the true full-resolution projection and partial derivatives
  // while restricting storage and shading to the centre of the frame.
  const [w,h] = data.viewport ?? [width,height]
  gl.viewport((width-w)/2,(height-h)/2,w,h)

  const tex = (unit, target=gl.TEXTURE_2D) => {
    gl.activeTexture(gl.TEXTURE0+unit)
    gl.bindTexture(target,gl.createTexture())
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
  }
  const rgba = (size,pixels) => {
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  }
  const side = quads+1, axisData=f32(axis.data)
  tex(0)
  rgba(1,new Uint8Array(4))
  tex(1)
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.R32F,data.contact?.width??(axis.x+axis.width),
    data.contact?.height??(axis.z+axisData.length/axis.width))
  const heights = (x,z,w,h,a)=>gl.texSubImage2D(gl.TEXTURE_2D,0,x,z,w,h,gl.RED,gl.FLOAT,a)
  heights(axis.x,axis.z,axis.width,axisData.length/axis.width,axisData)
  for (const [i,tile] of data.tiles.entries()) heights(i*side,0,side,side,f32(tile.heights))
  for (const [x,z,w,h,s] of data.contact?.writes??[]) heights(x,z,w,h,f32(s))
  tex(2)
  rgba(data.reliefSize,u8(data.skin))
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  const ext = gl.getExtension('EXT_texture_filter_anisotropic')
  if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
  tex(3,gl.TEXTURE_2D_ARRAY)
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY,1,gl.RGBA8,1,1,2)
  for(const [i,light] of data.lights.entries()){
    tex(4+i)
    rgba(data.size,u8(light.exposure))
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
  }
  check('textures')

  const buffers = (value, target=gl.ARRAY_BUFFER) => {
    const b = gl.createBuffer()
    gl.bindBuffer(target,b)
    gl.bufferData(target,value,gl.STATIC_DRAW)
    return b
  }
  const indices = new Uint16Array(u8(data.indices).buffer)
  const elements=buffers(indices,gl.ELEMENT_ARRAY_BUFFER)
  const position = buffers(f32(data.positions))
  const tiles = data.tiles.map(tile=>({flood:tile.flood&&buffers(u8(tile.flood)),
    fields:{position,...Object.fromEntries(Object.entries(tile.columns).map(([k,v])=>[k,buffers(u8(v))]))}}))
  const full=data.contact&&new Uint32Array(u8(data.contact.indices).buffer)
  const patch=data.contact&&{
    elements:buffers(full,gl.ELEMENT_ARRAY_BUFFER),
    count:full.length,
    fields:Object.fromEntries(Object.entries(data.contact.columns).map(([k,v])=>[k,buffers(f32(v))])),
  }
  const wedges=Object.fromEntries(Object.entries(data.contact?.wedges??{}).map(([k,v])=>
    [k,buffers(u8(v.indices),gl.ELEMENT_ARRAY_BUFFER)]))
  // Copy complete triangles from the contact mesh. Omitting a triangle
  // only forfeits its early rejection. Both colour draws stay untouched.
  const rings=(data.contact?.rings??[]).map(({cells,side,triangles})=>{
    const subset=new Uint32Array(3*triangles)
    let count=0
    for(let z=0;z<side;z++)for(let x=0;x<side;x++){
      const k=6*(x+side*z)
      if(full[k]!==x+(side+1)*z)throw Error('Unexpected contact grid order')
      if(Math.min(x,z,side-1-x,side-1-z)>=cells)continue
      subset.set(full.subarray(k,k+6),count)
      count+=6
    }
    if(count!==subset.length||full.length!==side*side*6)throw Error('Invalid ring')
    return {key:'ring'+cells,count,elements:buffers(subset,gl.ELEMENT_ARRAY_BUFFER)}
  })
  const probe=data.contact?.probe
  const planted=probe&&buffers(f32(probe.grass))
  const pages=writes=>writes.map(([x,z,w,h,s])=>[x,z,w,h,f32(s)])
  const real=probe&&pages(data.contact.writes.slice(2)),wet=probe&&pages(probe.wet)
  const compile={}
  function link(variant) {
    const start=performance.now()
    const p=gl.createProgram()
    const flags=variant==='contact'||variant==='sand'
      ? [...data.define.filter(s=>!/#define (TILED|SURVEY_AXIS|WARM_TILE)$/.test(s)),'#define CONTACT_GROUND']
      : data.define
    if(variant==='sand')flags.push('#define DUNE_TILE','#define WARM_TILE')
    for(const fragment of [false,true]){
      const shader=gl.createShader(fragment ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER)
      const code=fragment?source.fragmentSource:source.vertexSource
      const text=['#version 300 es',...flags,variant==='dune'?'#define DUNE_TILE':'',
        'precision highp float; precision highp int; precision highp sampler3D;',
        fragment?'layout(location=0) out vec4 glFragColor;':'',
        code.replace(/\battribute\b/g,'in')
          .replace(/\bvarying\b/g,fragment?'in':'out').replace(/gl_FragColor/g,'glFragColor').replace(/texture2D/g,'texture')
      ].join('\n')
      gl.shaderSource(shader,text)
      gl.compileShader(shader)
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(variant+': '+gl.getShaderInfoLog(shader))
      gl.attachShader(p,shader)
    }
    gl.linkProgram(p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(variant+': '+gl.getProgramInfoLog(p))
    const uniforms = []
    for(let i=0; i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
      const {name,type}=gl.getActiveUniform(p,i)
      uniforms.push({key:name.replace(/\[0\]$/,''),type,loc:gl.getUniformLocation(p,name)})
    }
    compile[variant]={syncLinkMs:performance.now()-start,attributes:gl.getProgramParameter(p,gl.ACTIVE_ATTRIBUTES),
      uniforms:uniforms.map(u=>u.key)}
    return {p,uniforms}
  }
  const programs = probe?{contact:link('contact'),sand:link('sand')}:
    patch?{warm:link('warm'),contact:link('contact')}:{warm:link('warm'),dune:link('dune')}
  function submit(variant,shot,flood=false,slice=patch) {
    const {p,uniforms}=programs[variant]
    gl.useProgram(p)
    const contact=variant==='contact'||variant==='sand'
    const {index=0,light}=shot, tile=contact?patch:tiles[index]
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,contact?slice.elements:elements)
    for(const [name,b] of Object.entries(tile.fields)){
      const loc=gl.getAttribLocation(p,name)
      if(loc<0)continue
      gl.bindBuffer(gl.ARRAY_BUFFER,flood&&name==='shape'?tile.flood:probe&&flood&&name==='pasture'?planted:b)
      gl.enableVertexAttribArray(loc)
      const type=contact||name==='position'?gl.FLOAT:name==='normal'||name==='farNormal'?gl.BYTE:gl.UNSIGNED_BYTE
      const count=name==='uv'?2:name==='position'||(contact&&name==='normal')?3:4
      gl.vertexAttribPointer(loc,count,type,type!==gl.FLOAT,0,0)
    }
    const params={depthOnly:0,...data.uniforms,...shot,...data.lights[light],terrain:1,skin:2,crags:3,
      exposure:4+light,surfaceAt:[index*side,0],tileAt:data.tiles[index].tileAt}
    for(const {key,type,loc} of uniforms){
      const v=params[key]
      if(type===gl.SAMPLER_2D||type===gl.SAMPLER_2D_ARRAY)gl.uniform1i(loc,v??0)
      else if(v!=null){
        if(type===gl.INT)gl.uniform1i(loc,v)
        else if(type===gl.FLOAT)gl.uniform1f(loc,v)
        else if(type===gl.FLOAT_MAT4)gl.uniformMatrix4fv(loc,false,v)
        else if(type===gl.FLOAT_VEC4)gl.uniform4fv(loc,v)
        else if(type===gl.FLOAT_VEC3)gl.uniform3fv(loc,v)
        else if(type===gl.FLOAT_VEC2)gl.uniform2fv(loc,v)
        else throw Error('Unexpected uniform '+key)
      }
    }
    if(contact){
      gl.enable(gl.POLYGON_OFFSET_FILL)
      gl.polygonOffset(0,-2)
      gl.drawElements(gl.TRIANGLES,slice.count,gl.UNSIGNED_INT,4*(slice.start??0))
      gl.disable(gl.POLYGON_OFFSET_FILL)
    }else gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0)
    check(variant+' draw')
  }
  function read(variant) {
    return channels.map((c,i)=>{
      gl.readBuffer(c)
      const byte=i||data.faces
      const a=new (byte?Uint8Array:Float32Array)(width*height*4)
      gl.readPixels(0,0,width,height,gl.RGBA,byte?gl.UNSIGNED_BYTE:gl.FLOAT,a)
      check(variant+' read '+i)
      return a
    })
  }
  function draw(variant,shot,flood=false) {
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    submit(variant,shot,flood)
    return read(variant)
  }
  function diff(a,b) {
    const max=[0,0,0,0], changed=[0,0,0,0]
    let pixels=0
    for(let n=0;n<width*height;n++){
      let any=false
      for(let j=0;j<4;j++){
        let d=0
        for(let c=4*n;c<4*n+4;c++)d=Math.max(d,Math.abs(a[j][c]-b[j][c]))
        if(!Number.isFinite(d))throw Error('Non-finite attachment')
        if(d){any=true;changed[j]++;max[j]=Math.max(max[j],d)}
      }
      if(any)pixels++
    }
    return {pixels,max,changed}
  }
  // Report the physical meaning of mismatches *after* the strict comparison.
  // Mirrors lumenSurface/normalOf in light/glsl.ts and light/passes.ts. The
  // first target is RGBA16F. The other three are RGBA8, including alpha.
  function contactDifferences(a,b,clear,width,height,reflection,strictPixels) {
    const metric=()=>({pixels:0,max:0})
    const rgb=()=>({...metric(),channels:[0,0,0]})
    const presence={reference:0,candidate:0,appeared:0,disappeared:0}
    const meta={packedAlpha:metric(),kindChanges:0,frameChanges:0,transitions:{}}
    const first={role:reflection?'reflectedColor':'emission',rgb:rgb(),alpha:metric(),linearEmission:rgb()}
    const material={common:0,deferred:0,normalDegrees:metric(),albedo:rgb(),
      storedRoughness:metric(),shadeRoughness:metric(),metal:metric(),sun:metric(),ao:metric()}
    const report={presence,first,meta,material,examples:[],omitted:0}
    // Report a change in the pixels above clear, independently of a zero
    // emission value. The harness has no separate fragment coverage mask.
    const present=(image,i)=>{
      for(let j=0;j<4;j++)for(let k=i;k<i+4;k++)if(image[j][k]!==clear[j][k])return true
      return false
    }
    const normal=(v,i)=>{
      const x=(256*v[i]+v[i+2])/65535*2-1,y=(256*v[i+1]+v[i+3])/65535*2-1
      const z=1-Math.abs(x)-Math.abs(y),t=Math.max(-z,0)
      const u=x+(x>=0?-t:t),w=y+(y>=0?-t:t)
      const r=Math.hypot(u,w,z)
      return [u/r,w/r,z/r]
    }
    function angle([x,y,z],[u,v,w]){
      // atan2 resolves sub-degree changes and remains stable at the fold.
      return Math.atan2(Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u),x*u+y*v+z*w)*180/Math.PI
    }
    function record(m,d,x,y){
      if(!Number.isFinite(d))throw Error('Non-finite decoded contact delta')
      if(d>0)m.pixels++
      if(d>m.max){m.max=d;m.at=[x,y]}
    }
    function color(m,u,v,i,x,y,decode){
      let delta=0
      for(let k=0;k<3;k++){
        const d=Math.abs(decode(u[i+k])-decode(v[i+k]))
        m.channels[k]=Math.max(m.channels[k],d)
        delta=Math.max(delta,d)
      }
      record(m,delta,x,y)
    }
    const raw=v=>v,base=v=>(v/255)**2,linear=v=>Math.max(v,0)**2.2
    let differences=0
    for(let i=0;i<4*width*height;i+=4){
      const pa=present(a,i),pb=present(b,i)
      if(pa)presence.reference++
      if(pb)presence.candidate++
      if(!pa&&pb)presence.appeared++
      if(pa&&!pb)presence.disappeared++
      const code=a[3][i+3],next=b[3][i+3]
      const both=(code&7)!==0&&(next&7)!==0
      const deferred=both&&!reflection&&a[0][i+3]<=.5&&b[0][i+3]<=.5
      if(both)material.common++
      if(deferred)material.deferred++
      let changed=false
      for(let j=0;j<4&&!changed;j++)for(let k=i;k<i+4;k++)if(a[j][k]!==b[j][k]){changed=true;break}
      if(!changed)continue
      differences++
      // Coordinates are top-left in the readback crop, matching the PNG.
      const x=(i/4)%width,y=height-1-Math.floor(i/(4*width))
      const degrees=both?angle(normal(a[1],i),normal(b[1],i)):null
      if(report.examples.length<64){
        const pixel=image=>image.map(t=>Array.from(t.subarray(i,i+4)))
        report.examples.push({x,y,reference:pixel(a),candidate:pixel(b),normalDegrees:degrees})
      }else report.omitted++
      color(first.rgb,a[0],b[0],i,x,y,raw)
      record(first.alpha,Math.abs(a[0][i+3]-b[0][i+3]),x,y)
      if(deferred)color(first.linearEmission,a[0],b[0],i,x,y,linear)
      if(code!==next){
        record(meta.packedAlpha,Math.abs(code-next),x,y)
        if((code&7)!==(next&7))meta.kindChanges++
        if((code>>3)!==(next>>3))meta.frameChanges++
        const key=code+'>'+next
        meta.transitions[key]=(meta.transitions[key]??0)+1
      }
      // Never compare an absent surface's cleared normal against a real
      // one. Reflected shots can carry valid, unused surface payloads.
      if(!both)continue
      record(material.normalDegrees,degrees,x,y)
      color(material.albedo,a[2],b[2],i,x,y,base)
      const ra=a[2][i+3]/255,rb=b[2][i+3]/255
      record(material.storedRoughness,Math.abs(ra-rb),x,y)
      record(material.shadeRoughness,Math.abs(Math.max(.03,ra)-Math.max(.03,rb)),x,y)
      record(material.metal,Math.abs(a[3][i]-b[3][i])/255,x,y)
      record(material.sun,Math.abs(a[3][i+1]-b[3][i+1])/255,x,y)
      record(material.ao,Math.abs(a[3][i+2]-b[3][i+2])/255,x,y)
    }
    if(differences!==strictPixels)throw Error('Contact diagnostics disagree with raw pixel comparison')
    return report
  }
  function preview(images) {
    const out=document.createElement('canvas')
    out.width=4*width;out.height=images.length*height
    const ctx=out.getContext('2d'),im=ctx.createImageData(width,height)
    for(const [row,targets] of images.entries())for(const [j,t] of targets.entries()){
      for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        const u=4*(x+y*width),v=4*(x+(height-1-y)*width)
        for(let k=0;k<3;k++)im.data[v+k]=t[u+k]*(j||data.faces?1:255)
        im.data[v+3]=255
      }
      ctx.putImageData(im,j*width,row*height)
    }
    return out.toDataURL()
  }
  window.terrainLab={
    addNoise(){programs.noise=link('noise');return window.__terrainNoise},
    material(shot){
      // Synchronised readback includes vertex processing and the full
      // attachment transfer. Keep cold uses separate from warm pairs.
      const samples={}
      const run=key=>{
        const start=performance.now(),image=draw(key,shot)
        samples[key]=performance.now()-start
        return image
      }
      const images={}
      for(const k of shot.reverse?['sand','contact']:['contact','sand'])images[k]=run(k)
      const a=images.contact,b=images.sand
      const result={repeat:diff(a,draw('contact',shot)),sand:diff(a,b)}
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      const empty=read('empty'),covered=diff(a,empty).pixels
      const invalid=draw('contact',shot,true),forced=draw('sand',shot,true)
      result.planted=diff(invalid,forced)
      const write=writes=>{
        gl.activeTexture(gl.TEXTURE1)
        for(const args of writes)heights(...args)
      }
      write(wet)
      const c=draw('contact',shot),d=draw('sand',shot)
      result.wet=diff(c,d)
      result.flood=diff(a,c)
      write(real)
      const reflection=shot.glimpse?.[3]>0
      result.sand.physical=contactDifferences(a,b,empty,width,height,reflection,result.sand.pixels)
      result.wet.physical=contactDifferences(c,d,empty,width,height,reflection,result.wet.pixels)
      return {covered,samples,diff:result,png:preview([a,b,c,d,invalid,forced])}
    },
    faces(shot){
      const a=draw('contact',shot)
      const result={repeat:diff(a,draw('contact',shot))}
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      result.omitContact=diff(a,read('empty'))
      const work={baseline:patch.count/3},images=[a],cache=new Map()
      for(const [key,s] of Object.entries(shot.variants)){
        const id=[s.key,s.start,s.count].join('/')
        if(!cache.has(id)){
          gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
          if(s.count)submit('contact',shot,false,{...s,elements:s.key?wedges[s.key]:patch.elements})
          cache.set(id,read(key))
        }
        result[key]=diff(a,cache.get(id))
        work[key]=s.count/3
        images.push(cache.get(id))
      }
      return {covered:result.omitContact.pixels,diff:result,work,png:preview(images)}
    },
    contact(shot){
      const mask = img => img[3]
      const count = img => {
        let sum=0
        for(let i=3;i<mask(img).length;i+=4)sum+=Number(mask(img)[i]>0)
        return sum
      }
      const base=()=>{for(const index of shot.order)submit('warm',{...shot,index})}
      const fine=()=>submit('contact',shot)
      function compareOrder(first,second){
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
        first()
        const bottom=read('bottom')
        // Keep depth. Only fragments that would have passed on the
        // second draw now write the marker in the material channel.
        gl.clear(gl.COLOR_BUFFER_BIT)
        second()
        const top=read('top')
        const result=bottom.map(a=>a.slice())
        for(let i=0;i<mask(top).length;i+=4)if(mask(top)[i+3])
          for(let j=0;j<4;j++)for(let k=i;k<i+4;k++)result[j][k]=top[j][k]
        return {bottom,top,result,cost:count(bottom)+count(top)}
      }
      const a=compareOrder(base,fine),b=compareOrder(fine,base)
      let ties=0
      for(let i=3;i<mask(a.top).length;i+=4)ties+=Number(!!mask(a.top)[i]&&!!mask(b.top)[i])
      const actual=(first,second)=>{
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
        first();second()
        return read('direct')
      }
      const current=actual(base,fine),reverse=actual(fine,base)
      const work={tilesFirst:a.cost,contactFirst:b.cost,tilesOnly:count(a.bottom),contactOnly:count(b.bottom),
        tileHidden:count(a.bottom)-count(b.top),contactHidden:count(b.bottom)-count(a.top),ties}
      const result={covered:count(current),work,diff:{repeat:diff(current,a.result),reverseCheck:diff(reverse,b.result),
        order:diff(current,reverse),omitContact:diff(current,a.bottom)}}
      const images=[current,reverse,a.bottom,b.bottom,a.top,b.top]
      if(data.prepass){
        // Preserve rasterization, vertex arithmetic, polygon offset and
        // LEQUAL. Only the first contact draw has colour writes disabled.
        function candidate(mode,prior=false,ring=null){
          gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
          if(prior){
            base()
            gl.clearBufferfv(gl.COLOR,2,new Float32Array([1,0,1,1]))
          }
          if(mode==='prepass'){
            gl.colorMask(false,false,false,false)
            submit('contact',{...shot,depthOnly:1},false,ring??patch)
            gl.colorMask(true,true,true,true)
          }
          if(mode==='strict'){
            fine()
            gl.depthFunc(gl.LESS)
            base()
            gl.depthFunc(gl.LEQUAL)
          }else{
            base()
            if(mode==='prepass'&&!prior){
              // Verify the masked pass actually rejected tile samples.
              // A skipped draw also matches the reference colours.
              const survivors=read('tiles after depth')
              if(!ring&&diff(survivors,b.top).pixels)throw Error('Inactive or changed depth draw')
              work[ring?.key??'prepassColour']=count(survivors)+count(a.top)
            }
            fine()
          }
          return read(mode)
        }
        const pre=candidate('prepass'), strict=candidate('strict')
        result.diff.prepass=diff(current,pre)
        result.diff.strict=diff(current,strict)
        images.push(pre,strict)
        let previous=work.tilesFirst
        for(const ring of rings){
          const drawn=candidate('prepass',false,ring)
          result.diff[ring.key]=diff(current,drawn)
          if(work[ring.key]>previous||work[ring.key]<work.prepassColour)throw Error('Invalid depth coverage')
          previous=work[ring.key]
          images.push(drawn)
        }
        if(shot.label==='rim'){
          const prior=candidate('reference',true)
          result.prior={prepass:diff(prior,candidate('prepass',true)),strict:diff(prior,candidate('strict',true))}
        }
      }
      return {...result,png:preview(images)}
    },
    compare(shot){
      const a=draw('warm',shot), b=draw('dune',shot)
      const changed=draw('warm',shot,true),forced=draw('dune',shot,true)
      const metrics={repeat:diff(a,draw('warm',shot)),dune:diff(a,b),flood:diff(changed,forced)}
      const images=[a,b]
      if(programs.noise){
        const noise=draw('noise',shot)
        metrics.noise=diff(a,noise)
        images.push(noise)
      }
      let covered=0
      for(let i=3;i<a[3].length;i+=4)covered+=Number(a[3][i]>0)
      if(!a[2].some((v,i)=>i%4!==3&&v>0))throw Error('No mineral colour in '+shot.label)
      return {covered,diff:metrics,png:preview([...images,changed,forced])}
    },
  }
  const debug=gl.getExtension('WEBGL_debug_renderer_info')
  return {renderer:gl.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:gl.RENDERER),
    width,height,viewport:Array.from(gl.getParameter(gl.VIEWPORT)),...(probe?{compile}:{})}
}
