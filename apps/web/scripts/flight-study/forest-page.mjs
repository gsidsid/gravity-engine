// Replay selected vegetation draws as points with rasterization disabled.
// Keep the original VAO, uniform values, texture bindings and vertex code.
// Do not time this page. Transform feedback and readback block the CPU.
export function forestProbe({sample,branches}) {
  const trace=window.__forest={rows:[],errors:[],programs:[]}
  const waiting=[]
  window.__forestReview=async()=>{await Promise.all(waiting);return trace}
  const glp=WebGL2RenderingContext.prototype
  const source=new WeakMap(),programs=new WeakMap()
  const shader=glp.shaderSource,attach=glp.attachShader,draw=glp.drawElementsInstanced
  glp.shaderSource=function(s,v){source.set(s,v);return shader.call(this,s,v)}
  glp.attachShader=function(p,s){
    const v=source.get(s)
    if(v?.includes('gl_Position')){
      const category=v.includes('crownTree=crownBare')?'Canopy':
        v.includes('void limb(')&&v.includes('vec4 corner')?'Woods':
        v.includes('bool bankGrass=')&&v.includes('uniform float layer;')?'Cards':null
      if(category)programs.set(p,{v,category})
    }
    return attach.call(this,p,s)
  }
  function setup(gl,p,entry) {
    const {v,category}=entry,probe=gl.createProgram()
    // The two card shaders expose a record as a vertex input or global.
    // For limb rings only the final positions are needed.
    const roots=category==='Canopy'||category==='Cards'
    const vertex=v.replace(/void\s+main\s*\(\s*(?:void)?\s*\)\s*\{/,'void studyMain(){')
    if(v===vertex)throw Error('Missing vertex entry point')
    const fields=roots?['studyPosition','studyRoot']:['studyPosition']
    if(category==='Cards')fields.push('studyDetail')
    if(category==='Early')fields.push('studyReason')
    const add=fields.map(name=>'out highp vec4 '+name+';').join('\n')
    // Reuse an otherwise unused feedback component for the last possible
    // distance of layer zero. Negative distances mark tree portraits.
    const limit=category==='Canopy'?`
      float last=3860.;
      float tag=floor(detail.y*.5);
      if(tag>0.)last=min(last,16.*tag);
      bool tree=kindTree(detail.w,origin.w);
      if(kindGrown(detail.w)&&!tree&&detailGrain>0.)
        last=min(last,max(47.,plantSpan(detail.w,origin.w)/(2.*detailGrain)));
      studyRoot.y=tree?-last:last;
    `:''
    const code=vertex+'\n'+add+'\nvoid main(){studyMain();studyPosition=gl_Position;'+
      (roots?'studyRoot=origin;':'')+(category==='Cards'?'studyDetail=detail;':'')+
      (category==='Early'?'studyReason=vec4(studyExit);':'')+limit+'}'
    for(const [type,text] of [[gl.VERTEX_SHADER,code],[gl.FRAGMENT_SHADER,
      '#version 300 es\nprecision highp float; out vec4 pixel; void main(){pixel=vec4(0.);}']]){
      const s=gl.createShader(type)
      shader.call(gl,s,text)
      gl.compileShader(s)
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
      attach.call(gl,probe,s)
      gl.deleteShader(s)
    }
    const inputs=gl.getProgramParameter(p,gl.ACTIVE_ATTRIBUTES)
    for(let j=0;j<inputs;j++){
      const {name}=gl.getActiveAttrib(p,j)
      if(!name.startsWith('gl_'))gl.bindAttribLocation(probe,gl.getAttribLocation(p,name),name)
    }
    gl.transformFeedbackVaryings(probe,fields,gl.INTERLEAVED_ATTRIBS)
    gl.linkProgram(probe)
    if(!gl.getProgramParameter(probe,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(probe))
    if(gl.getProgramParameter(probe,gl.ACTIVE_UNIFORM_BLOCKS))throw Error('Uniform blocks unsupported')
    for(let j=0;j<gl.getProgramParameter(probe,gl.ACTIVE_ATTRIBUTES);j++){
      const {name}=gl.getActiveAttrib(probe,j)
      if(gl.getAttribLocation(probe,name)!==gl.getAttribLocation(p,name))throw Error('Changed attribute '+name)
    }
    const bindings=[]
    const types=new Map([[gl.FLOAT,'1f'],[gl.FLOAT_VEC2,'2fv'],[gl.FLOAT_VEC3,'3fv'],[gl.FLOAT_VEC4,'4fv'],
      [gl.INT,'1i'],[gl.BOOL,'1i'],[gl.FLOAT_MAT3,'Matrix3fv'],[gl.FLOAT_MAT4,'Matrix4fv'],
      [gl.SAMPLER_2D,'1i'],[gl.UNSIGNED_INT_SAMPLER_2D,'1i'],[gl.SAMPLER_2D_ARRAY,'1i'],[gl.SAMPLER_3D,'1i']])
    for(let j=0;j<gl.getProgramParameter(probe,gl.ACTIVE_UNIFORMS);j++){
      const {name,size,type}=gl.getActiveUniform(probe,j),kind=types.get(type)
      if(!kind)throw Error('Unknown uniform '+name+' / '+type)
      for(let k=0;k<size;k++){
        const key=name.replace('[0]','['+k+']'),a=gl.getUniformLocation(p,key),b=gl.getUniformLocation(probe,key)
        if(!a||!b)throw Error('Missing uniform '+key)
        bindings.push(()=>{const value=gl.getUniform(p,a)
          if(kind.startsWith('Matrix'))gl['uniform'+kind](b,false,value)
          else gl['uniform'+kind](b,value)
        })
      }
    }
    trace.programs.push({category,length:v.length,inputs,uniforms:bindings.length})
    return {probe,bindings,stride:fields.length*4,feedback:gl.createTransformFeedback(),buffer:gl.createBuffer()}
  }
  // Eliminate height between pairs of inward clip planes. Every point
  // inside both planes is inside the resulting vertical half-space.
  function planes(m){
    const all=[],edges=[]
    for(const sign of [1,-1])for(let a=0;a<2;a++)
      all.push([0,4,8,12].map(i=>m[i+3]+sign*m[i+a]))
    for(const p of all)for(const q of all)if(p[1]>=0&&q[1]<0){
      const x=p[1]*q[0]-q[1]*p[0],z=p[1]*q[2]-q[1]*p[2],d=p[1]*q[3]-q[1]*p[3]
      const length=Math.hypot(x,z)
      if(length>1e-6)edges.push([x/length,z/length,d/length])
    }
    return edges
  }
  // A common outside half-space or a collapsed triangle certifies no
  // coverage. Keep inconclusive, edge-on and subpixel triangles.
  function assess(data,copies,quads,kind,s,m,eye) {
    const edges=planes(m)
    const reach={Canopy:3860,'Branch layers':429,Understory:175}[kind]
    // Layer zero also draws low plants with a spread of six heights.
    // Their doubled width is further multiplied by up to 1.356 and
    // shifted towards the ground by up to .579 * .83 of that width.
    const spread={Canopy:20,'Branch layers':4.25,Understory:11}[kind]
    const hash=kind==='Branch layers'?new Uint32Array(data.buffer):null
    let retained=0
    let empty=0,clipped=0,flat=0,tail=0,rejected=0,distance=0,side=0,padded=0,bad=0,refined=0
    const same=(a,b)=>data[a]===data[b]&&data[a+1]===data[b+1]&&data[a+2]===data[b+2]&&data[a+3]===data[b+3]
    for(let i=0;i<copies;i++){
      const start=i*quads*4*s
      let last=0
      for(let q=0;q<quads;q++){
        const a=start+q*4*s
        let mask=63
        for(let j=a;j<a+4*s;j+=s){
          const x=data[j],y=data[j+1],z=data[j+2],w=data[j+3]
          if(!Number.isFinite(x+y+z+w))throw Error('Non-finite clip position')
          const r=w+.00001*Math.max(1,Math.abs(w))
          mask&=(x>r?1:0)|(x< -r?2:0)|(y>r?4:0)|(y< -r?8:0)|(z>r?16:0)|(z< -r?32:0)
        }
        if(mask)clipped++
        else if(same(a,a+s)&&same(a+2*s,a+3*s))flat++
        else last=q+1
      }
      if(!last)empty++
      tail+=quads-last
      if(s===4)continue
      const x=data[start+4],z=data[start+6],h=data[start+7]
      if(!Number.isFinite(x+z+h)||h<0)throw Error('Invalid root')
      const dx=x-eye[0],dz=z-eye[1],d=Math.hypot(dx,dz)
      let gap=-Infinity
      for(const edge of edges)gap=Math.max(gap,-(x*edge[0]+z*edge[1]+edge[2]))
      const beyond=d>reach+2, outside=gap>spread*h+2
      if(beyond)distance++
      if(outside)side++
      if(beyond||outside){
        rejected++
        if(last)bad++
      }
      if(d>reach+10||gap>spread*h+10+.025*d)padded++
      if(kind==='Canopy'){
        const signed=data[start+5]
        if(!Number.isFinite(signed)||!signed)throw Error('Invalid portrait radius')
        // A mature portrait is bounded by its two half-axes. Even a
        // bent trunk adds <0.4 heights to the half-width. In the tilted
        // projection broad <2.39 and tall <=2.41 in units of height.
        if(d>Math.abs(signed)+2||gap>(signed<0?4.25:spread)*h+2){
          refined++
          if(last)bad++
        }
      }else if(beyond||outside)refined++
      // Preserve the entire record and all corners of each potentially
      // visible instance, in the original draw order including duplicates.
      if(hash&&last){
        hash.copyWithin(retained,start,start+quads*4*s)
        retained+=quads*4*s
      }
    }
    const row={copies,quads,empty,clipped,flat,tail,distance,side,rejected,padded,refined,bad,edges:edges.length}
    if(hash)waiting.push(crypto.subtle.digest('SHA-256',hash.subarray(0,retained)).then(bytes=>{
      row.keptHash=Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('')
    }).catch(e=>trace.errors.push(String(e))))
    return row
  }
  // Run the independent selector on the exact same camera, including
  // the same per-frame terrain heights. Vary only the two instanced inputs.
  function referenceDraw(gl,p,saved,vertices,quads,kind,m,eye){
    const reference=window.__referenceBranches
    if(!reference?.length||reference.length%8)throw Error('Missing control stream')
    const bound=gl.getParameter(gl.ARRAY_BUFFER_BINDING)
    const attrs=['origin','detail'].map((name,j)=>{
      const i=gl.getAttribLocation(p,name),read=k=>gl.getVertexAttrib(i,k)
      const offset=gl.getVertexAttribOffset(i,gl.VERTEX_ATTRIB_ARRAY_POINTER)
      if(i<0||offset!==j*16||!read(gl.VERTEX_ATTRIB_ARRAY_ENABLED)||read(gl.VERTEX_ATTRIB_ARRAY_NORMALIZED)||
          read(gl.VERTEX_ATTRIB_ARRAY_STRIDE)!==32||read(gl.VERTEX_ATTRIB_ARRAY_SIZE)!==4||
          read(gl.VERTEX_ATTRIB_ARRAY_TYPE)!==gl.FLOAT||read(gl.VERTEX_ATTRIB_ARRAY_DIVISOR)!==1)
        throw Error('Unrecognized branch input '+name)
      return {i,offset,buffer:read(gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING)}
    })
    const data=gl.createBuffer(),n=reference.length/8
    if(!data)throw Error('Missing reference buffer')
    try{
      gl.bindBuffer(gl.ARRAY_BUFFER,data)
      gl.bufferData(gl.ARRAY_BUFFER,reference,gl.STREAM_DRAW)
      for(const {i,offset} of attrs)gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,offset)
      return assess(replay(gl,saved,vertices,n),n,quads,kind,saved.stride,m,eye)
    }finally{
      for(const {i,offset,buffer} of attrs){
        gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
        gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,offset)
      }
      gl.bindBuffer(gl.ARRAY_BUFFER,bound)
      gl.deleteBuffer(data)
    }
  }
  function replay(gl,{probe,bindings,stride,feedback,buffer},vertices,copies){
    gl.useProgram(probe)
    for(const copy of bindings)copy()
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,feedback)
    gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,buffer)
    const out=new Float32Array(vertices*copies*stride)
    gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,out.byteLength,gl.STREAM_READ)
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,buffer)
    gl.enable(gl.RASTERIZER_DISCARD)
    gl.beginTransformFeedback(gl.POINTS)
    gl.drawArraysInstanced(gl.POINTS,0,vertices,copies)
    gl.endTransformFeedback()
    gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,out)
    const code=gl.getError()
    if(code||gl.isContextLost())throw Error('Feedback error '+code)
    return out
  }
  glp.drawElementsInstanced=function(mode,count,type,offset,copies){
    const gl=this,log=window.__routeLog,index=log?.frames?.length
    const result=draw.apply(gl,arguments)
    if(!index||log.done||!log.whole||index%sample||trace.errors.length)return result
    const p=gl.getParameter(gl.CURRENT_PROGRAM),entry=programs.get(p)
    if(!entry||!count||!copies)return result
    const old=gl.getParameter(gl.TRANSFORM_FEEDBACK_BINDING)
    const before=gl.getParameter(gl.TRANSFORM_FEEDBACK_BUFFER_BINDING)
    const discard=gl.isEnabled(gl.RASTERIZER_DISCARD)
    try{
      if(discard||mode!==gl.TRIANGLES||offset||count%6)throw Error('Unexpected draw '+entry.category)
      const uniform=name=>gl.getUniform(p,gl.getUniformLocation(p,name))
      let kind=entry.category
      if(kind==='Cards'){
        const layer=uniform('layer')
        if(layer!==1&&layer!==2)return result
        kind=layer===1?'Branch layers':'Understory'
      }
      const quads=count/6,vertices=quads*4
      const indices=type===gl.UNSIGNED_SHORT?new Uint16Array(count):new Uint32Array(count)
      gl.getBufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,indices)
      for(let i=0;i<count;i++)if((indices[i]>>2)!==Math.floor(i/6))throw Error('Unexpected quad order')
      const m=uniform('worldViewProjection'),w=uniform('world'),c=uniform('cameraPosition')
      if(!m||!w||!c||w[0]!==1||w[5]!==1||w[10]!==1||w[1]||w[2]||w[4]||w[6]||w[8]||w[9])throw Error('Unexpected chart transform')
      entry.saved??=setup(gl,p,entry)
      const out=replay(gl,entry.saved,vertices,copies)
      const eye=[c[0]-w[12],c[2]-w[14]]
      const row=assess(out,copies,quads,kind,entry.saved.stride,m,eye)
      if(kind==='Branch layers'&&branches)
        row.reference=referenceDraw(gl,p,entry.saved,vertices,quads,kind,m,eye)
      if(kind==='Woods'&&window.__forestLimbs){
        const {trial,compare,original}=window.__forestLimbs
        entry.old??=original(entry.v)
        if(entry.old!==entry.v)entry.control??=setup(gl,p,{category:'Woods',v:entry.old})
        entry.trial??=setup(gl,p,{category:'Early',v:trial(entry.old)})
        const before=entry.control?replay(gl,entry.control,vertices,copies):out
        row.limbs=compare(before,replay(gl,entry.trial,vertices,copies),entry.control&&out)
      }
      // The digest completes asynchronously and writes to this object.
      trace.rows.push(Object.assign(row,{mode:log.mode,index,kind}))
    }catch(e){trace.errors.push(String(e.stack||e))}
    finally{
      if(!discard)gl.disable(gl.RASTERIZER_DISCARD)
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,old)
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,before)
      gl.useProgram(p)
    }
    return result
  }
}
