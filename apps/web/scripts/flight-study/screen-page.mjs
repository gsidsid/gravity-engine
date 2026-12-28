// Diagnostic only. gl_Position after all vertex deformation, instancing and
// projection. No graphics calls, profiling counters or budgets enter the game.
export function classifyScreen(buffer, draw) {
  const {indices, base, first, vertices, count, copies, target, width, height, cull, clockwise} = draw
  const sx=width*.5, sy=height*.5
  for(let k=0;k<copies;k++){
    const start=base+4*vertices*k
    for(let i=0;i+2<count;i+=3){
      const a=start+4*(indices?indices[i]-first:i)
      const b=start+4*(indices?indices[i+1]-first:i+1)
      const c=start+4*(indices?indices[i+2]-first:i+2)
      const x=buffer[a],y=buffer[a+1],z=buffer[a+2],w=buffer[a+3]
      const u=buffer[b],v=buffer[b+1],r=buffer[b+2],s=buffer[b+3]
      const l=buffer[c],m=buffer[c+1],p=buffer[c+2],q=buffer[c+3]
      if(!Number.isFinite(x+y+z+w+u+v+r+s+l+m+p+q)){target.unknown++;continue}
      if(x < -w&&u < -s&&l < -q || y < -w&&v < -s&&m < -q || z < -w&&r < -s&&p < -q ||
          x > w&&u > s&&l > q || y > w&&v > s&&m > q || z > w&&r > s&&p > q){
        target.outside++;continue
      }
      // Keep every triangle crossing the clip planes in its own bucket.
      // Its unclipped projection does not bound what the viewer sees tightly.
      if(Math.abs(x)>w||Math.abs(y)>w||Math.abs(z)>w||w<=0||
         Math.abs(u)>s||Math.abs(v)>s||Math.abs(r)>s||s<=0||
         Math.abs(l)>q||Math.abs(m)>q||Math.abs(p)>q||q<=0){target.crossing++;continue}
      const ax=sx*(u/s-x/w),ay=sy*(v/s-y/w),bx=sx*(l/q-x/w),by=sy*(m/q-y/w)
      const area=.5*(ax*by-bx*ay)
      if(area===0){target.flat++;continue}
      const front=clockwise?area<0:area>0
      // WebGL FRONT=1028, BACK=1029 and FRONT_AND_BACK=1032.
      if(cull===1032||cull===(front?1028:1029)){target.culled++;continue}
      const size=Math.abs(area)
      if(size<.25)target.quarter++
      else if(size<1)target.fraction++
      else if(size<4)target.few++
      else target.larger++
      if(Math.max(ax*ax+ay*ay,bx*bx+by*by,(ax-bx)**2+(ay-by)**2)<1)target.short++
      target.area+=size
      const iX=x/w+(ax+bx)/(sx*3),iY=y/w+(ay+by)/(sy*3)
      if(Math.abs(iX)<.5&&Math.abs(iY)<.5)target.central++
    }
  }
}

export function screenBucket() {
  return {outside:0, crossing:0, unknown:0, flat:0, culled:0, quarter:0, fraction:0,
    few:0, larger:0, short:0, area:0, central:0}
}

// Register the built-in varying before linking. Shader source and uniform
// values are unchanged. Leave programs with their own feedback varyings alone.
export function installFeedback(){
  const proto=WebGL2RenderingContext.prototype, managed=new WeakSet(), custom=new WeakSet()
  const link=proto.linkProgram, varyings=proto.transformFeedbackVaryings
  proto.transformFeedbackVaryings=function(program,...args){
    custom.add(program)
    return varyings.call(this,program,...args)
  }
  proto.linkProgram=function(program){
    if(program&&!custom.has(program)){
      varyings.call(this,program,['gl_Position'],this.INTERLEAVED_ATTRIBS)
      managed.add(program)
    }else managed.delete(program)
    return link.call(this,program)
  }
  return managed
}

// Replay the same inputs as POINTS with rasterizer discard, outside the real
// samples query. WebGL prohibits indexed draws while feedback is active. Read
// the actual indices (including offsets) and expand copies after readback.
// Replays never write colour, depth or stencil. Bounded staging per camera.
export function collectFeedback(gl, managed, classify, bucket) {
  const capture=gl.createTransformFeedback(), storage=gl.createBuffer()
  const capacity=4*1024*1024
  let staging,filled=0,queue=[]
  const points=gl.drawArraysInstanced
  if(!capture||!storage)throw Error('No feedback buffer')
  function clean(){
    if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error('Invalid GL state in screen measurement')
  }
  function flush(){
    if(!filled)return
    const old=gl.getParameter(gl.TRANSFORM_FEEDBACK_BUFFER_BINDING)
    gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,storage)
    gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,staging,0,filled)
    gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,old)
    clean()
    for(const d of queue)classify(staging,d)
    filled=0;queue=[]
  }
  function record(group,name,args,triangles,count,copies){
    const target=group.screen??=bucket()
    const prog=gl.getParameter(gl.CURRENT_PROGRAM)
    if(args[0]!==gl.TRIANGLES||!managed.has(prog)||gl.getParameter(gl.TRANSFORM_FEEDBACK_ACTIVE)||
        gl.isEnabled(gl.RASTERIZER_DISCARD)||!copies||!count){target.unknown+=triangles;return}
    const arrays=name.startsWith('drawArrays'),offset=name==='drawRangeElements'?2:0
    let first=arrays?args[1]:Infinity,vertices=count,indices
    if(!arrays){
      const type=args[2+offset]
      const Type=type===gl.UNSIGNED_SHORT?Uint16Array:type===gl.UNSIGNED_INT?Uint32Array:Uint8Array
      indices=new Type(count)
      gl.getBufferSubData(gl.ELEMENT_ARRAY_BUFFER,args[3+offset],indices)
      let end=-1
      for(let i=0;i<count;i++){first=Math.min(indices[i],first);end=Math.max(indices[i],end)}
      // Fixed primitive restart would change the triangle count. Never
      // silently reinterpret it as a regular index.
      if(end===2**(8*Type.BYTES_PER_ELEMENT)-1)throw Error('Primitive restart in measurement')
      vertices=end-first+1
    }
    const floats=4*vertices*copies
    if(floats>capacity*4){target.unknown+=triangles;return}
    if(filled+floats>capacity*4)flush()
    const old=gl.getParameter(gl.TRANSFORM_FEEDBACK_BINDING)
    const buffer=gl.getParameter(gl.TRANSFORM_FEEDBACK_BUFFER_BINDING)
    const dims=gl.getParameter(gl.VIEWPORT)
    const cull=gl.isEnabled(gl.CULL_FACE)?gl.getParameter(gl.CULL_FACE_MODE):0
    const clockwise=gl.getParameter(gl.FRONT_FACE)===gl.CW
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,capture)
    if(!staging){
      staging=new Float32Array(capacity*4)
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,storage)
      gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,staging.byteLength,gl.STREAM_READ)
    }
    gl.bindBufferRange(gl.TRANSFORM_FEEDBACK_BUFFER,0,storage,4*filled,4*floats)
    gl.enable(gl.RASTERIZER_DISCARD)
    gl.beginTransformFeedback(gl.POINTS)
    points.call(gl,gl.POINTS,first,vertices,copies)
    gl.endTransformFeedback()
    gl.disable(gl.RASTERIZER_DISCARD)
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null)
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,old)
    gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,buffer)
    clean()
    queue.push({indices,base:filled,first,vertices,count,copies,target,width:dims[2],height:dims[3],cull,clockwise})
    filled+=floats
  }
  return {record,flush}
}
