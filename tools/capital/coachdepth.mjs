// Hosted camera diagnostics. Keep the verified live coach route, lens and draw.
// node coachverify.mjs field.mjs coachfield.mjs
// node coachdepth.mjs coachfield.mjs depthfield.mjs
// PICK=coach-door,coach-roof OBSERVER=1 PREFETCH=1 MODEL_LOG=1 SETTLE=1 node depthfield.mjs dustport dustport
// Never executed by the game. A one-pixel sampler and a discard-only replay
// read the current MRT and VAO. Neither draws to, nor clears, the active view.
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const [source,destination]=process.argv.slice(2)
if(!source||!destination||resolve(source)===resolve(destination))throw Error('Expected distinct coachverify output and diagnostic field paths')

function installCoachDepth(){
  const proto=WebGL2RenderingContext.prototype
  const linked=proto.linkProgram, sources=new WeakMap(), copies=new WeakMap(), samplers=new WeakMap()
  proto.linkProgram=function(program){
    // Babylon disposes both shader handles after linking. Remember their
    // submitted source while both are alive, without a second compiler pass.
    const shaders=this.getAttachedShaders(program)
    const vert=shaders.find(s=>this.getShaderParameter(s,this.SHADER_TYPE)===this.VERTEX_SHADER)
    const frag=shaders.find(s=>this.getShaderParameter(s,this.SHADER_TYPE)===this.FRAGMENT_SHADER)
    if(vert&&frag){
      const v=this.getShaderSource(vert)
      if(v.includes('worldPos')&&v.includes('world0'))sources.set(program,{v,f:this.getShaderSource(frag)})
    }
    return linked.call(this,program)
  }
  const errors=gl=>{
    const found=[]
    for(let i=0;i<8;i++){const n=gl.getError();if(!n)break;found.push(n)}
    return found
  }
  function build(gl,vertex,fragment,like){
    const p=gl.createProgram()
    for(const [kind,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(kind)
      gl.shaderSource(shader,code)
      gl.compileShader(shader)
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader).slice(0,320))
      gl.attachShader(p,shader)
      gl.deleteShader(shader)
    }
    if(like){
      for(let i=0;i<gl.getProgramParameter(like,gl.ACTIVE_ATTRIBUTES);i++){
        const {name}=gl.getActiveAttrib(like,i)
        const slot=gl.getAttribLocation(like,name)
        if(slot>=0)gl.bindAttribLocation(p,slot,name)
      }
      gl.transformFeedbackVaryings(p,['gl_Position'],gl.INTERLEAVED_ATTRIBS)
    }
    linked.call(gl,p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p).slice(0,320))
    return p
  }
  // Read the application's sampled DEPTH32_FLOAT via texelFetch, not by
  // readPixels(DEPTH_COMPONENT) which WebGL2 forbids. Pack the exact IEEE bits.
  function sampler(gl){
    if(samplers.has(gl))return samplers.get(gl)
    const p=build(gl,'#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}',
      '#version 300 es\nprecision highp float; precision highp int; uniform highp sampler2D sourceDepth; uniform ivec2 pixel; out vec4 result; void main(){uint q=floatBitsToUint(texelFetch(sourceDepth,pixel,0).x);result=vec4((uvec4(q)>>uvec4(0u,8u,16u,24u))&255u)/255.;}')
    const f=gl.createFramebuffer(),vao=gl.createVertexArray(),tex=gl.createTexture()
    gl.bindFramebuffer(gl.FRAMEBUFFER,f)
    gl.bindTexture(gl.TEXTURE_2D,tex)
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,1,1)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0)
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('depth diagnostic FBO incomplete')
    const s={p,f,vao,at:gl.getUniformLocation(p,'pixel')}
    samplers.set(gl,s)
    return s
  }
  function sample(gl,fbo,dot,project){
    const get=key=>gl.getParameter(key)
    const draw=get(gl.DRAW_FRAMEBUFFER_BINDING),read=get(gl.READ_FRAMEBUFFER_BINDING)
    const active=get(gl.ACTIVE_TEXTURE),program=get(gl.CURRENT_PROGRAM),vao=get(gl.VERTEX_ARRAY_BINDING)
    const box=get(gl.VIEWPORT),mask=get(gl.COLOR_WRITEMASK)
    const flags=[gl.BLEND,gl.CULL_FACE,gl.DEPTH_TEST,gl.DITHER,gl.SCISSOR_TEST,gl.STENCIL_TEST,
      gl.RASTERIZER_DISCARD,gl.SAMPLE_ALPHA_TO_COVERAGE,gl.SAMPLE_COVERAGE].filter(k=>gl.isEnabled(k))
    const pack=[gl.PACK_ALIGNMENT,gl.PACK_ROW_LENGTH,gl.PACK_SKIP_PIXELS,gl.PACK_SKIP_ROWS],prior=pack.map(get)
    const pbo=get(gl.PIXEL_PACK_BUFFER_BINDING),result={}
    gl.activeTexture(gl.TEXTURE0)
    const texture=get(gl.TEXTURE_BINDING_2D),unit=get(gl.SAMPLER_BINDING)
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
    const selector=get(gl.READ_BUFFER)
    try{
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
      pack.forEach((k,i)=>gl.pixelStorei(k,i===0?1:0))
      const rgba=new Uint8Array(4)
      for(const index of [1,2,3]){
        gl.readBuffer(gl.COLOR_ATTACHMENT0+index)
        gl.readPixels(...dot,1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
        result[['','normal','base','meta'][index]]=Array.from(rgba)
      }
      const att=field=>gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER,gl.DEPTH_ATTACHMENT,field)
      if(att(gl.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE)!==gl.TEXTURE)return {...result,depth:'no texture'}
      const depth=att(gl.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME)
      const {p,f,at,vao:empty}=sampler(gl)
      gl.bindFramebuffer(gl.FRAMEBUFFER,f)
      gl.useProgram(p)
      gl.bindVertexArray(empty)
      gl.bindSampler(0,null)
      gl.bindTexture(gl.TEXTURE_2D,depth)
      gl.uniform2i(at,...dot)
      gl.viewport(0,0,1,1)
      for(const k of flags)gl.disable(k)
      gl.colorMask(true,true,true,true)
      gl.drawArrays(gl.TRIANGLES,0,3)
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
      const z=new DataView(rgba.buffer).getFloat32(0,true)
      result.depth=z
      // Along one ray, clip z = A w + B. The same viewProjection yields
      // both coefficients and the inverse in real, camera-forward metres.
      result.metres=project.B/(2*z-1-project.A)
      return result
    }finally{
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fbo)
      gl.readBuffer(selector)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,read)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,draw)
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pbo)
      pack.forEach((k,i)=>gl.pixelStorei(k,prior[i]))
      gl.useProgram(program)
      gl.bindVertexArray(vao)
      gl.bindTexture(gl.TEXTURE_2D,texture)
      gl.bindSampler(0,unit)
      gl.activeTexture(active)
      gl.viewport(...box)
      gl.colorMask(...mask)
      for(const k of flags)gl.enable(k)
    }
  }
  function mirrorUniforms(gl,program,copy){
    for(let i=0;i<gl.getProgramParameter(copy,gl.ACTIVE_UNIFORM_BLOCKS);i++){
      const name=gl.getActiveUniformBlockName(copy,i)
      const block=gl.getUniformBlockIndex(program,name)
      if(block===gl.INVALID_INDEX)throw Error('Unshared block '+name)
      gl.uniformBlockBinding(copy,i,gl.getActiveUniformBlockParameter(program,block,gl.UNIFORM_BLOCK_BINDING))
    }
    const byType={
      [gl.FLOAT]:'uniform1f',[gl.FLOAT_VEC2]:'uniform2fv',[gl.FLOAT_VEC3]:'uniform3fv',[gl.FLOAT_VEC4]:'uniform4fv',
      [gl.INT]:'uniform1i',[gl.UNSIGNED_INT]:'uniform1ui',[gl.BOOL]:'uniform1i',[gl.SAMPLER_2D]:'uniform1i',
      [gl.SAMPLER_2D_ARRAY]:'uniform1i',[gl.SAMPLER_CUBE]:'uniform1i',
      [gl.INT_VEC2]:'uniform2iv',[gl.INT_VEC3]:'uniform3iv',[gl.INT_VEC4]:'uniform4iv',
      [gl.FLOAT_MAT2]:'uniformMatrix2fv',[gl.FLOAT_MAT3]:'uniformMatrix3fv',[gl.FLOAT_MAT4]:'uniformMatrix4fv',
    }
    for(let i=0;i<gl.getProgramParameter(copy,gl.ACTIVE_UNIFORMS);i++){
      const {name,type,size}=gl.getActiveUniform(copy,i)
      if(gl.getUniformLocation(copy,name)===null)continue
      const fn=byType[type]
      if(!fn)throw Error('Unsupported VS uniform '+name+' type '+type)
      for(let j=0;j<size;j++){
        const field=j?name.replace('[0]','['+j+']'):name
        const src=gl.getUniformLocation(program,field)
        if(!src)throw Error('Unshared VS variable '+field)
        const target=gl.getUniformLocation(copy,field),value=gl.getUniform(program,src)
        if(fn.includes('Matrix'))gl[fn](target,false,value)
        else gl[fn](target,value)
      }
    }
  }
  // Replay ONE indexed triangle as three points on a private feedback object.
  // Reuse the live VAO, all per-instance divisors and all bound scene blocks.
  // This tests the actual submitted shader's output, including every position
  // plugin, without touching its attributes or any of its uniform values.
  function replay(gl,program,proof,vertices){
    const code=sources.get(program)
    if(!code)throw Error('Current program was not a captured instance shader')
    const draw=proof.gpu.draw
    const count=draw+1
    if(count<1||count>256)throw Error('Unexpected instance index '+draw)
    let copy=copies.get(program)
    if(!copy){
      copy=build(gl,code.v,'#version 300 es\nprecision highp float; out vec4 color; void main(){color=vec4(0.);}',program)
      copies.set(program,copy)
    }
    if(gl.getParameter(gl.TRANSFORM_FEEDBACK_ACTIVE))throw Error('Feedback already active')
    const prior=gl.getParameter(gl.TRANSFORM_FEEDBACK_BINDING)
    const old=gl.getParameter(gl.TRANSFORM_FEEDBACK_BUFFER_BINDING)
    const discard=gl.isEnabled(gl.RASTERIZER_DISCARD)
    const object=gl.createTransformFeedback(),buffer=gl.createBuffer()
    try{
      gl.useProgram(copy)
      mirrorUniforms(gl,program,copy)
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,object)
      const feedback=gl.TRANSFORM_FEEDBACK_BUFFER
      gl.bindBuffer(feedback,buffer)
      gl.bufferData(feedback,count*16*3,gl.STREAM_READ)
      gl.bindBufferBase(feedback,0,buffer)
      gl.enable(gl.RASTERIZER_DISCARD)
      gl.beginTransformFeedback(gl.POINTS)
      for(const v of vertices)gl.drawArraysInstanced(gl.POINTS,v.id,1,count)
      gl.endTransformFeedback()
      const out=new Float32Array(count*3*4)
      gl.getBufferSubData(feedback,0,out)
      return vertices.map((v,i)=>{
        const first=(count*i+draw)*4
        const clip=Array.from(out.slice(first,first+4))
        const error=v.bends.map(expected=>Math.hypot(...expected.map((p,k)=>p-clip[k])))
        return {id:v.id,clip,error}
      })
    }finally{
      if(gl.getParameter(gl.TRANSFORM_FEEDBACK_ACTIVE))gl.endTransformFeedback()
      if(!discard)gl.disable(gl.RASTERIZER_DISCARD)
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,prior)
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,old)
      gl.deleteTransformFeedback(object)
      gl.deleteBuffer(buffer)
      gl.useProgram(program)
    }
  }
  function arrayAt(gl,target,buffer,offset,type,count){
    const binding=gl.getParameter(gl.COPY_READ_BUFFER_BINDING)
    try{
      gl.bindBuffer(gl.COPY_READ_BUFFER,buffer)
      const data=new type(count)
      if(offset<0||offset+data.byteLength>gl.getBufferParameter(gl.COPY_READ_BUFFER,gl.BUFFER_SIZE))throw Error('Out of range '+target+' read')
      gl.getBufferSubData(gl.COPY_READ_BUFFER,offset,data)
      return Array.from(data)
    }finally{gl.bindBuffer(gl.COPY_READ_BUFFER,binding)}
  }
  function scalar(gl,program,suffix){
    for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++){
      const {name,type}=gl.getActiveUniform(program,i)
      if(type!==gl.FLOAT||name!==suffix&&!name.endsWith('.'+suffix))continue
      const location=gl.getUniformLocation(program,name)
      if(location)return gl.getUniform(program,location)
      const block=gl.getActiveUniforms(program,[i],gl.UNIFORM_BLOCK_INDEX)[0]
      const slot=gl.getActiveUniformBlockParameter(program,block,gl.UNIFORM_BLOCK_BINDING)
      const start=gl.getIndexedParameter(gl.UNIFORM_BUFFER_START,slot)
      const offset=gl.getActiveUniforms(program,[i],gl.UNIFORM_OFFSET)[0]
      const buffer=gl.getIndexedParameter(gl.UNIFORM_BUFFER_BINDING,slot)
      return arrayAt(gl,name,buffer,start+offset,Float32Array,1)[0]
    }
    return null
  }
  function attribute(gl,program,name,count){
    const index=gl.getAttribLocation(program,name)
    if(index<0)throw Error('Missing '+name)
    const get=k=>gl.getVertexAttrib(index,k)
    if(!get(gl.VERTEX_ATTRIB_ARRAY_ENABLED)||get(gl.VERTEX_ATTRIB_ARRAY_TYPE)!==gl.FLOAT)throw Error('Not bound as float '+name)
    const stride=get(gl.VERTEX_ATTRIB_ARRAY_STRIDE)||get(gl.VERTEX_ATTRIB_ARRAY_SIZE)*4
    const base=gl.getVertexAttribOffset(index,gl.VERTEX_ATTRIB_ARRAY_POINTER)
    const buffer=get(gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING)
    return id=>arrayAt(gl,name,buffer,base+id*stride,Float32Array,count)
  }
  function locate(proof,points){
    const {gpu}=proof,m=gpu.viewProjection
    const [x,y,w,h]=gpu.viewport
    const mul=(a,[u,v,t])=>[0,1,2,3].map(k=>a[k]*u+a[4+k]*v+a[8+k]*t+a[12+k])
    const bends=p=>{
      const q=mul(gpu.world,mul(gpu.instance,p))
      const fall=(q[0]*q[0]+q[2]*q[2])*.5/proof.radius
      return [0,1,2].map(n=>mul(m,[q[0],q[1]-n*fall,q[2]]))
    }
    const A=(m[2]*m[3]+m[6]*m[7]+m[10]*m[11])/(m[3]**2+m[7]**2+m[11]**2)
    const B=m[14]-A*m[15]
    let choice
    for(const {point,zone,tri} of points){
      if(proof.id===0?zone!==4:zone!==0||point[0]*proof.eye[0]<=0||proof.id===2&&point[2]<=2.3)continue
      const [u,v,q,t]=bends(point)[1]
      if(!(t>0)||Math.max(Math.abs(u),Math.abs(v),Math.abs(q))>=t)continue
      const score=Math.hypot(u,v)/t
      if(choice&&score>=choice.score)continue
      const dot=[Math.floor(x+w*.5*(1+u/t)),Math.floor(y+h*.5*(1+v/t))]
      choice={point,zone,tri,dot,depth:.5*(1+q/t),metres:t,score,A,B}
    }
    return {choice,bends}
  }
  function pipeline(gl,program){
    const code=sources.get(program),get=k=>gl.getParameter(k)
    const diagnostic=s=>s?.split('\n').filter(l=>l.includes('fall(')||l.includes('gl_Position=')||
      l.includes('define BEND')||l.includes('define THIN')||l.includes('portShare<')||
      l.includes('gl_FragDepth=')||l.includes('define MOTOR_TRACTION')||l.includes('define CITY_SHAPES'))
      .map(l=>l.trim().slice(0,160)).slice(0,18)
    return {portShare:scalar(gl,program,'portShare'),frontFace:get(gl.FRONT_FACE),
      culling:gl.isEnabled(gl.CULL_FACE)?get(gl.CULL_FACE_MODE):false,range:Array.from(get(gl.DEPTH_RANGE)),
      mask:get(gl.DEPTH_WRITEMASK),test:gl.isEnabled(gl.DEPTH_TEST)?get(gl.DEPTH_FUNC):false,
      discard:gl.isEnabled(gl.RASTERIZER_DISCARD),colour:get(gl.COLOR_WRITEMASK),
      clip:gl.isEnabled(gl.SCISSOR_TEST)?Array.from(get(gl.SCISSOR_BOX)):false,
      stencil:gl.isEnabled(gl.STENCIL_TEST),offset:gl.isEnabled(gl.POLYGON_OFFSET_FILL),
      vertex:diagnostic(code?.v),fragment:diagnostic(code?.f)}
  }
  function triangle(gl,program,chosen,args,choice,bends){
    const [,count,format,offset]=args
    const type=format===gl.UNSIGNED_INT?Uint32Array:format===gl.UNSIGNED_SHORT?Uint16Array:Uint8Array
    const base=choice.tri*type.BYTES_PER_ELEMENT
    const indices=arrayAt(gl,'indices',gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING),base,type,3)
    const pos=attribute(gl,program,'position',3),uv=attribute(gl,program,'uv',2)
    const expected=chosen.getVerticesData('position'),ids=chosen.getIndices()
    const vertices=indices.map((id,j)=>{
      const p=pos(id),ideal=ids[choice.tri+j]
      return {id,ideal,p,uv:uv(id),bends:bends(p),positionError:Math.hypot(...p.map((q,i)=>q-expected[ideal*3+i]))}
    })
    const p=vertices.map(q=>q.bends[1].map(t=>t/q.bends[1][3]))
    const [a,b,c]=p
    const area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    return {inRange:base>=offset&&base+3*type.BYTES_PER_ELEMENT<=offset+count*type.BYTES_PER_ELEMENT,
      winding:area>0?'ccw':'cw',area,vertices}
  }
  globalThis.__coachDepth=(draw,chosen,program)=>{
    if(!globalThis.__photoPass)return
    const {gl,fbo,proof,points}=draw
    const depth=proof.depthProbe={pending:true}
    const {choice,bends}=locate(proof,points)
    if(!choice){depth.reason='No visible projected glass';return}
    depth.selection=choice
    const original=gl.drawElementsInstanced
    const own=Object.hasOwn(gl,'drawElementsInstanced')
    const restore=()=>{
      if(gl.drawElementsInstanced!==issue)return
      if(own)gl.drawElementsInstanced=original
      else delete gl.drawElementsInstanced
    }
    function stage(label,fn){
      try{depth[label]=fn()}catch(e){depth[label]={issue:String(e)}}
      const flags=errors(gl)
      if(flags.length)(depth.errors??={})[label]=flags
    }
    const inspect=()=>sample(gl,fbo,choice.dot,choice)
    function issue(...args){
      restore()
      depth.pending=false
      depth.args=args
      depth.previousErrors=errors(gl)
      depth.sameProgram=program===gl.getParameter(gl.CURRENT_PROGRAM)
      depth.sameTarget=fbo===gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)
      depth.instanceInRange=proof.gpu.draw<args[4]
      if(!depth.sameProgram||!depth.sameTarget)return original.call(this,...args)
      stage('pipeline',()=>pipeline(gl,program))
      stage('triangle',()=>triangle(gl,program,chosen,args,choice,bends))
      stage('before',inspect)
      const result=original.call(this,...args)
      depth.issueErrors=errors(gl)
      stage('after',inspect)
      if(depth.triangle?.vertices)stage('feedback',()=>replay(gl,program,proof,depth.triangle.vertices))
      return result
    }
    gl.drawElementsInstanced=issue
    draw.afterDepth=()=>{
      restore()
      if(!depth.pending)stage('completed',inspect)
    }
  }
}
let script=readFileSync(source,'utf8')
function replace(anchor,replacement){
  if(script.split(anchor).length!==2)throw Error('Expected one coachverify anchor '+anchor)
  script=script.replace(anchor,()=>replacement)
}
function after(anchor,code){replace(anchor,anchor+'\n  '+code)}
after('globalThis.__cityReview=cam',';('+installCoachDepth.toString()+')()')
replace('points.push({point,zone})','points.push({point,zone,tri:i})')
// Visibility may have compacted the raw three-car stream to one. Look
// up that exact pose in the VAO. Never silently substitute a different car.
replace('const actual=[]','const rows=Array.from({length:chosen.thinInstanceCount},()=>[])')
replace(`      const row=fromBuffer(buffer,base+Math.floor(draw/divisor)*stride,4)
      if(!row){gpu.issue='missing row '+k;return}
      actual.push(...row)
    }
    gpu.instance=actual`,`      for(let j=0;j<rows.length;j++){
        const row=fromBuffer(buffer,base+Math.floor(j/divisor)*stride,4)
        if(!row){gpu.issue='missing row '+j+' column '+k;return}
        rows[j].push(...row)
      }
    }
    gpu.rawDraw=draw
    gpu.count=rows.length
    gpu.indices=chosen.subMeshes[0]?.indexCount
    gpu.draw=rows.findIndex(q=>q.every((x,k)=>Math.abs(x-proof.matrix[k])<.004))
    if(gpu.draw<0){gpu.issue='selected car absent from compact camera stream';return}
    const actual=rows[gpu.draw]
    gpu.instance=actual`)
after('state.draw={gl,fbo,proof,points}','globalThis.__coachDepth(state.draw,chosen,program)')
after('const {gl,fbo,points,proof}=draw','draw.afterDepth?.()')
after("log('Rail lens',cam.name,JSON.stringify(proof))",
  "writeFileSync(folder+'/'+cam.name+'-depth.json',JSON.stringify([...(proof?.misses??[]),proof].map(item=>({key:item?.key,name:item?.name,detail:item?.detail,station:item?.station,confirmed:item?.confirmed,histogram:item?.gpu?.histogram,probe:item?.depthProbe})),null,2))")
writeFileSync(destination,script)
